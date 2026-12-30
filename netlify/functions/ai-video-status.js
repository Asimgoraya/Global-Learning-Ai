const { resolveServerSupabase } = require("./_shared/server-supabase");
const TIMEOUT_MS=15000;
function out(statusCode,data){return{statusCode,headers:{"Content-Type":"application/json","Cache-Control":"no-store"},body:JSON.stringify(data)};}
async function timed(url,options={}){return fetch(url,{...options,signal:AbortSignal.timeout(TIMEOUT_MS)});}
function trustedQueueUrl(value){try{const u=new URL(value);return u.protocol==="https:"&&u.hostname==="queue.fal.run"&&!u.username&&!u.password;}catch{return false;}}
exports.handler=async event=>{
 if(event.httpMethod!=="GET")return out(405,{success:false,error:"Method not allowed."});
 if(process.env.PI_VIDEO_STUDIO_ENABLED!=="true")return out(503,{success:false,error:"AI Video Studio is not enabled yet."});
 const db=resolveServerSupabase(),key=db.serviceKey,root=db.url,falKey=process.env.FAL_KEY;if(!db.ok||!falKey)return out(503,{success:false,error:"Video service is not configured."});
 const h=event.headers?.authorization||event.headers?.Authorization||"",m=/^Bearer\s+(.+)$/i.exec(h),token=m?m[1].trim():"";if(!token)return out(401,{success:false,error:"Please sign in to your Global Learning AI account first."});
 let uid;try{const mr=await timed(root.replace(/\/+$/,"")+"/auth/v1/user",{headers:{apikey:key,Authorization:"Bearer "+token}});if(mr.status===401&&mr.headers?.get("sb-error-code")==="UNAUTHORIZED_INVALID_API_KEY")return out(503,{success:false,error:"Account service is temporarily unavailable."});const user=await mr.json().catch(()=>({}));if(!mr.ok||typeof user.id!=="string")return out(401,{success:false,error:"Your Global Learning AI login session is invalid. Please sign in again."});uid="gla:"+user.id;}catch(e){return out(e.name==="TimeoutError"?504:503,{success:false,error:"Could not verify your account."});}
 const id=event.queryStringParameters?.jobId||"";if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return out(400,{success:false,error:"Invalid video job ID."});
 const base=root.replace(/\/$/,"")+"/rest/v1/ai_video_jobs",headers={apikey:key,Authorization:"Bearer "+key};
 try{
  const dr=await timed(base+"?select=id,status,video_url,fal_request_id,status_url,response_url,error_code&id=eq."+id+"&pi_uid=eq."+encodeURIComponent(uid)+"&limit=1",{headers});const rows=await dr.json().catch(()=>[]);if(!dr.ok)return out(502,{success:false,error:"Could not read video job status."});
  const job=rows[0];if(!job)return out(404,{success:false,error:"Video job was not found for your Global Learning AI account."});
  if(job.status==="COMPLETED"&&job.video_url){const fr=await timed(root.replace(/\/$/,"")+"/rest/v1/rpc/finalize_ai_video_credits",{method:"POST",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify({p_job_id:job.id,p_success:true})});if(!fr.ok)return out(502,{success:false,error:"Video is ready, but credit accounting is still syncing. Refresh shortly."});const finalized=await fr.json().catch(()=>false);if(finalized!==true)return out(502,{success:false,error:"Video is ready, but credit accounting needs a retry. Please refresh shortly."});return out(200,{success:true,status:"COMPLETED",videoUrl:job.video_url});}
  if(job.status==="FAILED")return out(200,{success:true,status:"FAILED",error:job.error_code==="INSUFFICIENT_VIDEO_CREDITS"?"Daily video credits are used up.": "This video job could not be completed."});
  if(!job.fal_request_id){if(["CREDIT_RESERVATION_OUTCOME_UNKNOWN","CREDIT_RELEASE_OUTCOME_UNKNOWN","FAL_SUBMISSION_OUTCOME_UNKNOWN"].includes(job.error_code))return out(202,{success:true,status:job.status,message:"The provider or credit reservation response was interrupted. Do not submit again; this job requires support reconciliation."});return out(202,{success:true,status:job.status,message:"Your video is being submitted. Refresh shortly."});}
  if(!trustedQueueUrl(job.status_url)||!trustedQueueUrl(job.response_url))return out(502,{success:false,error:"Video provider job references are invalid."});
  const sr=await timed(job.status_url,{headers:{Authorization:"Key "+falKey}});const state=await sr.json().catch(()=>({}));if(!sr.ok)return out(502,{success:false,error:"Could not retrieve video progress."});
  if(["FAILED","CANCELLED","CANCELED"].includes(String(state.status||"").toUpperCase())){
   const fr=await timed(root.replace(/\/$/,"")+"/rest/v1/rpc/finalize_ai_video_credits",{method:"POST",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify({p_job_id:job.id,p_success:false})});
   if(!fr.ok)return out(502,{success:false,error:"The video provider failed, but credit release is still syncing. Refresh shortly."});
   const released=await fr.json().catch(()=>false);if(released!==true)return out(502,{success:false,error:"The video provider failed, but credit release could not be confirmed. Please contact support before retrying."});
   const savedFailure=await timed(base+"?id=eq."+job.id,{method:"PATCH",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify({status:"FAILED",error_code:"PROVIDER_GENERATION_FAILED",updated_at:new Date().toISOString()})});
   if(!savedFailure.ok)return out(502,{success:false,error:"Credits were released; failure status is still syncing. Refresh shortly."});
   return out(200,{success:true,status:"FAILED",error:"The video provider could not complete this generation. Reserved credits have been released."});
  }
  if(state.status!=="COMPLETED")return out(200,{success:true,status:state.status||job.status,queuePosition:state.queue_position??null});
  const rr=await timed(job.response_url,{headers:{Authorization:"Key "+falKey}});if(!rr.ok)return out(502,{success:false,error:"The video may be ready, but the provider result is temporarily unavailable. Refresh shortly."});const result=await rr.json().catch(()=>({}));
  // fal marks both successful and failed/cancelled jobs as COMPLETED. The result payload decides which occurred.
  const providerFailed=Boolean(state.error||state.error_type||result.error||result.error_type||result.detail);
  if(providerFailed){
   const fr=await timed(root.replace(/\/$/,"")+"/rest/v1/rpc/finalize_ai_video_credits",{method:"POST",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify({p_job_id:job.id,p_success:false})});
   if(!fr.ok)return out(502,{success:false,error:"The video failed, but credit release is still syncing. Refresh shortly."});
   const released=await fr.json().catch(()=>false);if(released!==true)return out(502,{success:false,error:"The video failed, but credit release could not be confirmed. Please contact support before retrying."});
   const savedFailure=await timed(base+"?id=eq."+job.id,{method:"PATCH",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify({status:"FAILED",error_code:"PROVIDER_GENERATION_FAILED",updated_at:new Date().toISOString()})});
   if(!savedFailure.ok)return out(502,{success:false,error:"Credits were released; failure status is still syncing. Refresh shortly."});
   return out(200,{success:true,status:"FAILED",error:"The video provider could not complete this generation. Reserved credits have been released."});
  }
  if(!result.video?.url||typeof result.video.url!=="string"||!result.video.url.startsWith("https://"))return out(502,{success:false,error:"The provider result is not ready or has an unsupported format. Reserved credits remain protected; refresh shortly."});
  const saved=await timed(base+"?id=eq."+job.id,{method:"PATCH",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify({status:"COMPLETED",video_url:result.video.url,updated_at:new Date().toISOString()})});if(!saved.ok)return out(502,{success:false,error:"Video completed but result could not be saved. Refresh."});
  const creditResult=await timed(root.replace(/\/$/,"")+"/rest/v1/rpc/finalize_ai_video_credits",{method:"POST",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify({p_job_id:job.id,p_success:true})});if(!creditResult.ok)return out(502,{success:false,error:"Video is ready, but credit accounting is still syncing. Refresh shortly."});const finalized=await creditResult.json().catch(()=>false);if(finalized!==true)return out(502,{success:false,error:"Video is ready, but credit accounting could not be confirmed. Refresh shortly."});
  return out(200,{success:true,status:"COMPLETED",videoUrl:result.video.url});
 }catch(e){return out(e.name==="TimeoutError"?504:502,{success:false,error:"Video status check timed out. Please refresh."});}
};