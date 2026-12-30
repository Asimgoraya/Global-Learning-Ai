const { resolveServerSupabase } = require("./_shared/server-supabase");
const MODEL_TEXT="fal-ai/kling-video/v3/standard/text-to-video";
const MODEL_IMAGE="fal-ai/kling-video/v3/standard/image-to-video";
const MAX_BODY_BYTES=5900000,TIMEOUT_MS=15000;
function out(statusCode,data){return{statusCode,headers:{"Content-Type":"application/json","Cache-Control":"no-store"},body:JSON.stringify(data)};}
async function timed(url,options={}){return fetch(url,{...options,signal:AbortSignal.timeout(TIMEOUT_MS)});}
function trustedQueueUrl(value){try{const u=new URL(value);return u.protocol==="https:"&&u.hostname==="queue.fal.run"&&!u.username&&!u.password;}catch{return false;}}
async function accountUser(event,db){const h=event.headers?.authorization||event.headers?.Authorization||"",m=/^Bearer\s+(.+)$/i.exec(h),token=m?m[1].trim():"";if(!token)return null;const r=await timed(db.url.replace(/\/+$/,"")+"/auth/v1/user",{headers:{apikey:db.serviceKey,Authorization:"Bearer "+token}});if(r.status===401&&r.headers?.get("sb-error-code")==="UNAUTHORIZED_INVALID_API_KEY")throw new Error("supabase-service-key-rejected");const u=await r.json().catch(()=>({}));return r.ok&&typeof u.id==="string"?"gla:"+u.id:null;}
exports.handler=async event=>{
 if(event.httpMethod!=="POST")return out(405,{success:false,error:"Method not allowed."});
 if(process.env.PI_VIDEO_STUDIO_ENABLED!=="true")return out(503,{success:false,error:"AI Video Studio is being prepared. It will open after billing, database and end-to-end checks."});
 const db=resolveServerSupabase(),root=db.url,key=db.serviceKey,falKey=process.env.FAL_KEY;
 if(!db.ok||!falKey)return out(503,{success:false,error:"Video service is not fully configured."});
 let raw=event.body||"";try{if(event.isBase64Encoded)raw=Buffer.from(raw,"base64").toString("utf8");if(Buffer.byteLength(raw,"utf8")>MAX_BODY_BYTES)return out(413,{success:false,error:"Image is too large. Use an image under 4 MB."});}catch{return out(400,{success:false,error:"Invalid request."});}
 let b;try{b=JSON.parse(raw||"{}");}catch{return out(400,{success:false,error:"Invalid JSON."});}
 if(!b||typeof b!=="object"||Array.isArray(b))return out(400,{success:false,error:"Invalid request."});
 const prompt=typeof b.prompt==="string"?b.prompt.trim():"",duration=Number(b.duration),ratio=b.aspect_ratio,image=typeof b.image==="string"?b.image:"";
 if(!prompt||prompt.length>1500)return out(400,{success:false,error:"Write a prompt of up to 1,500 characters."});
 if(![5,10].includes(duration))return out(400,{success:false,error:"Choose 5 or 10 seconds."});
 if(!["9:16","16:9","1:1"].includes(ratio))return out(400,{success:false,error:"Choose a supported video format."});
 if(image&&(!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(image)||image.length>5500000))return out(400,{success:false,error:"Upload a valid PNG, JPG or WebP image under 4 MB."});
 const clientJobId=typeof b.clientJobId==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(b.clientJobId)?b.clientJobId:"";
 if(!clientJobId)return out(400,{success:false,error:"A valid job ID is required."});
 let uid;try{uid=await accountUser(event,db);}catch(e){return out(e.name==="TimeoutError"?504:503,{success:false,error:"Could not verify your Global Learning AI account."});}
 if(!uid)return out(401,{success:false,error:"Please sign in with your Global Learning AI account first."});
 const base=root.replace(/\/$/,"")+"/rest/v1/ai_video_jobs",headers={apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json",Prefer:"return=representation"};
 try{
  const er=await timed(base+"?select=id,status,video_url,error_code&pi_uid=eq."+encodeURIComponent(uid)+"&client_job_id=eq."+clientJobId+"&limit=1",{headers});
  const rows=await er.json().catch(()=>[]);if(!er.ok)return out(502,{success:false,error:"Could not check your video job."});
  if(rows[0]?.error_code==="INSUFFICIENT_VIDEO_CREDITS")return out(429,{success:false,error:"Your daily video credits are used up, or the platform pilot limit has been reached."});
  if(rows[0])return out(202,{success:true,jobId:rows[0].id,status:rows[0].status,videoUrl:rows[0].video_url||null,reused:true,message:["CREDIT_RESERVATION_OUTCOME_UNKNOWN","CREDIT_RELEASE_OUTCOME_UNKNOWN","FAL_SUBMISSION_OUTCOME_UNKNOWN"].includes(rows[0].error_code)?"Submission outcome is uncertain. Do not submit again; support reconciliation is required.":"This request is already reserved or processing."});
 }catch(e){return out(e.name==="TimeoutError"?504:502,{success:false,error:"Video job check timed out."});}
 const model=image?MODEL_IMAGE:MODEL_TEXT;let reservation;
 try{
  const er=await timed(base,{method:"POST",headers,body:JSON.stringify({pi_uid:uid,client_job_id:clientJobId,model_id:model,status:"submitting"})});
  const rows=await er.json().catch(()=>[]);if(er.status===409)return out(409,{success:false,error:"This video request is already being processed."});
  if(!er.ok||!rows[0])return out(502,{success:false,error:"Could not reserve a video job. No video was submitted."});reservation=rows[0];
 }catch(e){return out(e.name==="TimeoutError"?504:502,{success:false,error:"Could not reserve a video job."});}
 const credits=(duration===10||b.generate_audio===true)?2:1;
 try{
  const cr=await timed(root.replace(/\/$/,"")+"/rest/v1/rpc/reserve_ai_video_credits",{method:"POST",headers,body:JSON.stringify({p_pi_uid:uid,p_job_id:reservation.id,p_credits:credits})});
  const creditRows=await cr.json().catch(()=>[]);
  if(!cr.ok||!Array.isArray(creditRows)||!creditRows[0]||typeof creditRows[0].allowed!=="boolean"){
   // A failed or malformed RPC response is ambiguous: the database may have
   // committed the reservation before the response was lost. Never mark it
   // FAILED here, because that could strand already-reserved credits.
   await timed(base+"?id=eq."+reservation.id,{method:"PATCH",headers,body:JSON.stringify({status:"submitting",error_code:"CREDIT_RESERVATION_OUTCOME_UNKNOWN",updated_at:new Date().toISOString()})}).catch(()=>{});
   return out(202,{success:true,jobId:reservation.id,status:"SUBMISSION_UNKNOWN",error:"Credit reservation outcome is uncertain. Do not retry this job; support reconciliation is required."});
  }
  if(creditRows[0].allowed===false){await timed(base+"?id=eq."+reservation.id,{method:"PATCH",headers,body:JSON.stringify({status:"FAILED",error_code:"INSUFFICIENT_VIDEO_CREDITS",updated_at:new Date().toISOString()})}).catch(()=>{});return out(429,{success:false,error:"Your daily video credits are used up, or the platform's daily pilot limit has been reached."});}
 }catch(e){await timed(base+"?id=eq."+reservation.id,{method:"PATCH",headers,body:JSON.stringify({status:"submitting",error_code:"CREDIT_RESERVATION_OUTCOME_UNKNOWN",updated_at:new Date().toISOString()})}).catch(()=>{});return out(202,{success:true,jobId:reservation.id,status:"SUBMISSION_UNKNOWN",error:"Credit reservation outcome is uncertain. Do not retry this job; support reconciliation is required."});}
 const input={prompt,duration:String(duration),aspect_ratio:ratio,generate_audio:b.generate_audio===true,enable_safety_checker:true};if(image)input.start_image_url=image;
 let queued;
 try{
  const qr=await timed("https://queue.fal.run/"+model,{method:"POST",headers:{Authorization:"Key "+falKey,"Content-Type":"application/json"},body:JSON.stringify(input)});
  queued=await qr.json().catch(()=>({}));
  if(!qr.ok||!queued.request_id||!trustedQueueUrl(queued.status_url)||!trustedQueueUrl(queued.response_url)){
   // A definitive queue rejection is refundable, but only mark FAILED after the
   // database confirms the idempotent release. Otherwise preserve the job for
   // reconciliation so reserved credits are never silently stranded.
   let released=false;
   try{const fr=await timed(root.replace(/\/$/,"")+"/rest/v1/rpc/finalize_ai_video_credits",{method:"POST",headers,body:JSON.stringify({p_job_id:reservation.id,p_success:false})});released=fr.ok&&(await fr.json().catch(()=>false))===true;}catch{}
   if(!released){await timed(base+"?id=eq."+reservation.id,{method:"PATCH",headers,body:JSON.stringify({status:"submitting",error_code:"CREDIT_RELEASE_OUTCOME_UNKNOWN",updated_at:new Date().toISOString()})}).catch(()=>{});return out(202,{success:true,jobId:reservation.id,status:"SUBMISSION_UNKNOWN",error:"The provider rejected this request, but credit release could not be confirmed. Do not retry; support reconciliation is required."});}
   const saved=await timed(base+"?id=eq."+reservation.id,{method:"PATCH",headers,body:JSON.stringify({status:"FAILED",error_code:"QUEUE_SUBMIT_FAILED",updated_at:new Date().toISOString()})}).catch(()=>null);
   if(!saved?.ok)return out(202,{success:true,jobId:reservation.id,status:"SUBMISSION_UNKNOWN",error:"Credits were released, but the job status is still syncing. Refresh shortly."});
   return out(qr.status===429?429:502,{success:false,error:queued.detail||queued.message||"Video provider could not accept this request."});
  }
 }catch(e){await timed(base+"?id=eq."+reservation.id,{method:"PATCH",headers,body:JSON.stringify({status:"submitting",error_code:"FAL_SUBMISSION_OUTCOME_UNKNOWN",updated_at:new Date().toISOString()})}).catch(()=>{});return out(202,{success:true,jobId:reservation.id,status:"SUBMISSION_UNKNOWN",error:"Provider submission outcome is uncertain. Do not retry this job; support reconciliation is required."});}
 try{const ur=await timed(base+"?id=eq."+reservation.id,{method:"PATCH",headers,body:JSON.stringify({fal_request_id:queued.request_id,status_url:queued.status_url,response_url:queued.response_url,status:queued.status||"IN_QUEUE",updated_at:new Date().toISOString()})});if(!ur.ok)return out(202,{success:true,jobId:reservation.id,status:"submitting",error_code:"SUBMITTED_SYNC_PENDING"});}catch{return out(202,{success:true,jobId:reservation.id,status:"submitting",error_code:"SUBMITTED_SYNC_PENDING"});}
 return out(202,{success:true,jobId:reservation.id,status:queued.status||"IN_QUEUE",queuePosition:queued.queue_position??null});
};