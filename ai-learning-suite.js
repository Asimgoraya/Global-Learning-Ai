(function(){
"use strict";
const $=id=>document.getElementById(id);
const endpoint="/.netlify/functions/chat";
const tabs=[...document.querySelectorAll("[data-tab]")];
tabs.forEach(tab=>tab.addEventListener("click",()=>{tabs.forEach(t=>t.setAttribute("aria-selected",String(t===tab)));document.querySelectorAll("[data-panel]").forEach(p=>p.hidden=p.dataset.panel!==tab.dataset.tab);}));
function text(id){return $(id).value.trim();}
function set(id,value){$(id).textContent=value;}
async function ask(prompt,outId,buttonId,files=[]){
 const button=$(buttonId),out=$(outId);
 if(button.disabled)return;
 const languageSelectId={"tutor-output":"tutor-language","voice-output":"voice-language","quiz-output":"quiz-language","video-output":"video-language","teacher-output":"teacher-language","image-output":"image-language"}[outId];
 const languageSelect=languageSelectId?$(languageSelectId):null;
 const selectedLanguage=languageSelect?languageSelect.value:"English";
 const isUrdu=/^ur(?:-|$)/i.test(selectedLanguage)||/^urdu$/i.test(selectedLanguage);
 out.setAttribute("lang",isUrdu?"ur":"en");
 out.setAttribute("dir",isUrdu?"rtl":"ltr");
 out.classList.toggle("gla-urdu-output",isUrdu);
 button.disabled=true;set(outId,"Working…");
 try{
  if(!window.glaSupabase||window.glaSupabase.unavailable)throw new Error("Student accounts are unavailable on this deployment.");
  const {data,error}=await window.glaSupabase.auth.getSession();
  const token=data&&data.session&&data.session.access_token;
  if(error||!token)throw new Error("Please sign in to your Global Learning AI account first.");
  const normalizeMediaMime=file=>{const type=String(file.type||"").toLowerCase();const aliases={"video/quicktime":"video/mov","audio/x-wav":"audio/wav","audio/wave":"audio/wav","audio/x-m4a":"audio/mp4"};if(aliases[type])return aliases[type];const supported=["audio/mpeg","audio/wav","audio/ogg","audio/aac","audio/flac","audio/mp4","video/mp4","video/mov","video/webm"];if(supported.includes(type))return type;const name=String(file.name||"");const extension=name.includes(".")?name.split(".").pop().toLowerCase():"";const byExtension={mp3:"audio/mpeg",wav:"audio/wav",ogg:"audio/ogg",aac:"audio/aac",flac:"audio/flac",m4a:"audio/mp4",mp4:"video/mp4",mov:"video/mov",webm:"video/webm"};return byExtension[extension]||"";};
  const attachments=await Promise.all(files.map(file=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(new Error("Could not read the selected media file. Please choose it again."));reader.onload=()=>{const dataUrl=String(reader.result||"");const comma=dataUrl.indexOf(",");if(comma<0)return reject(new Error("Could not prepare the media file for AI transcription."));const mimeType=normalizeMediaMime(file);if(!mimeType) return reject(new Error("This media format is not supported. Please choose MP3, WAV, OGG, AAC, FLAC, M4A, MP4, MOV or WebM."));resolve({name:file.name,mimeType,data:dataUrl.slice(comma+1)});};reader.readAsDataURL(file);})));
  const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token},body:JSON.stringify({message:prompt,attachments})});
  const result=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(result.error||"The AI service could not complete this request.");
  if(typeof result.reply!=="string"||!result.reply.trim())throw new Error("The AI service returned an empty answer.");
  set(outId,result.reply);
  const previous=$(outId+"-actions");
  if(previous)previous.remove();
  const actions=document.createElement("div");
  actions.id=outId+"-actions";
  actions.className="output-actions";
  actions.style.cssText="display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 16px";
  const copy=document.createElement("button");
  copy.type="button";copy.className="secondary";copy.textContent="Copy result / نتیجہ کاپی کریں";
  copy.addEventListener("click",async()=>{
   try{
    if(navigator.clipboard&&window.isSecureContext)await navigator.clipboard.writeText(result.reply);
    else{const field=document.createElement("textarea");field.value=result.reply;field.setAttribute("readonly","");field.style.position="fixed";field.style.opacity="0";document.body.append(field);field.select();const ok=document.execCommand("copy");field.remove();if(!ok)throw new Error("Copy unavailable");}
    copy.textContent="Copied / کاپی ہو گیا";
   }catch{copy.textContent="Copy unavailable / کاپی دستیاب نہیں";}
  });
  const download=document.createElement("button");
  download.type="button";download.className="secondary";download.textContent="Download .txt / فائل محفوظ کریں";
  download.addEventListener("click",()=>{
   const blob=new Blob([result.reply],{type:"text/plain;charset=utf-8"});
   const url=URL.createObjectURL(blob);
   const link=document.createElement("a");
   link.href=url;link.download=outId+".txt";
   document.body.append(link);link.click();link.remove();URL.revokeObjectURL(url);
  });
  actions.append(copy,download);out.insertAdjacentElement("afterend",actions);
  return result.reply;
 }catch(e){set(outId,e.message||"Something went wrong. Please try again.");return null;}
 finally{button.disabled=false;}
}
$("tutor-run").addEventListener("click",()=>{const q=text("tutor-topic");if(!q){set("tutor-output","The question box is empty. The grey example text is only a placeholder. Tap the box and type or use iPhone keyboard Dictation first.");$("tutor-topic").focus();return;}ask("Act as a patient personal tutor. Explain step by step for a "+$("tutor-level").value+" learner. Answer in "+$("tutor-language").value+". Include a simple example, check-for-understanding question, and a short recap. Do not claim access to private learner progress.\n\nQuestion: "+q,"tutor-output","tutor-run");});
$("voice-run").addEventListener("click",()=>{const q=text("voice-question");if(!q){set("voice-output","Please speak or type a question.");return;}ask("You are a voice-first teacher. Respond conversationally, with short spoken sentences and one example. Answer in "+($("voice-language").value==="ur-PK"?"Urdu":"English")+".\nQuestion: "+q,"voice-output","voice-run");});
$("voice-read").addEventListener("click",()=>{if(!("speechSynthesis" in window)){set("voice-status","Speech playback is not supported in this browser.");return;}const content=text("voice-output");if(!content||content==="Your spoken lesson will appear here."){set("voice-status","Ask a question first.");return;}speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(content);u.lang=$("voice-language").value;speechSynthesis.speak(u);set("voice-status","Reading answer aloud.");});
function parseQuiz(raw,expectedCount){
 let cleaned=String(raw||"").trim().replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,"");
 const start=cleaned.indexOf("{"),end=cleaned.lastIndexOf("}");
 if(start<0||end<=start)throw new Error("Quiz format was unclear. Please generate it again.");
 const data=JSON.parse(cleaned.slice(start,end+1));
 if(!Number.isInteger(expectedCount)||expectedCount<1||expectedCount>10||!Array.isArray(data.questions)||data.questions.length!==expectedCount)throw new Error("The quiz did not contain the requested number of questions. Please generate it again.");
 const valid=data.questions.every(q=>q&&typeof q==="object"&&!Array.isArray(q)&&typeof q.question==="string"&&q.question.trim()&&Array.isArray(q.options)&&q.options.length===4&&q.options.every(option=>typeof option==="string"&&option.trim())&&Number.isInteger(q.answerIndex)&&q.answerIndex>=0&&q.answerIndex<4&&(q.explanation===undefined||typeof q.explanation==="string"));
 if(!valid)throw new Error("One or more generated quiz questions were invalid. Please generate the quiz again.");
 return data;
}
$("quiz-run").addEventListener("click",async()=>{const topic=text("quiz-topic");if(!topic){set("quiz-output","Please enter a topic or lesson notes.");return;}const raw=await ask("Create exactly "+$("quiz-count").value+" multiple-choice practice questions from the source below. Output ONLY valid JSON with schema: {\"questions\":[{\"question\":string,\"options\":[string,string,string,string],\"answerIndex\":integer 0-3,\"explanation\":string}]}. Language: "+$("quiz-language").value+". Use only facts supported by the source; if unclear, ask a question about what is stated.\nSOURCE:\n"+topic,"quiz-output","quiz-run");if(!raw)return;try{const quiz=parseQuiz(raw,Number($("quiz-count").value));const host=$("quiz-output");host.textContent="";const form=document.createElement("form");quiz.questions.forEach((q,i)=>{if(!q||typeof q.question!=="string"||!Array.isArray(q.options)||q.options.length!==4||!Number.isInteger(q.answerIndex)||q.answerIndex<0||q.answerIndex>3)throw new Error("A generated question was invalid.");const field=document.createElement("fieldset");field.className="quiz-item";const legend=document.createElement("legend");legend.textContent=(i+1)+". "+q.question;field.append(legend);q.options.forEach((option,j)=>{const label=document.createElement("label"),input=document.createElement("input");input.type="radio";input.name="q"+i;input.value=String(j);input.required=true;label.append(input,document.createTextNode(option));field.append(label);});form.append(field);});const submit=document.createElement("button");submit.type="submit";submit.className="primary";submit.textContent="Check answers";form.append(submit);form.addEventListener("submit",e=>{e.preventDefault();let score=0;const notes=[];quiz.questions.forEach((q,i)=>{const selected=form.querySelector('input[name="q'+i+'"]:checked');const ok=Number(selected.value)===q.answerIndex;if(ok)score++;notes.push((i+1)+". "+(ok?"Correct. ":"Review. ")+(q.explanation||""));});$("quiz-score").textContent="Score: "+score+" / "+quiz.questions.length+" — Practice only; not submitted to Leaderboard. "+notes.join(" ");});host.append(form);$("quiz-score").textContent="";}catch(e){$("quiz-output").textContent=e.message||"Could not display this quiz. Please try again.";}});

const videoMedia=$("video-media");
videoMedia.addEventListener("change",()=>{const file=videoMedia.files&&videoMedia.files[0];const status=$("video-media-status");if(!file){status.textContent="No media file selected.";return;}if(file.size>3.5*1024*1024){status.textContent="This file is larger than 3.5 MB. Please choose a shorter or compressed file.";videoMedia.value="";return;}status.textContent="Selected: "+file.name+" ("+(file.size/1024/1024).toFixed(2)+" MB).";});
$("video-run").addEventListener("click",()=>{const transcript=text("video-transcript");const file=videoMedia.files&&videoMedia.files[0];if(!transcript&&!file){set("video-output","Upload a supported short media file or paste captions/transcript first.");return;}if(file&&file.size>3.5*1024*1024){set("video-output","This file is larger than 3.5 MB. Please choose a shorter or compressed file.");return;}const prompt="You are a video learning assistant. If audio/video is attached, first transcribe audible speech in its original language, adding approximate timestamps where practical. Never invent unclear or inaudible speech. Then provide: concise summary, key points, important terms, and five revision questions. If pasted captions are also supplied, use them as source material and distinguish them from any media transcription. Output language: "+$("video-language").value+".\n"+(transcript?"PASTED TRANSCRIPT/CAPTIONS:\n"+transcript:"");ask(prompt,"video-output","video-run",file?[file]:[]).then(result=>{if(result&&file){videoMedia.value="";$("video-media-status").textContent="Media processed. Select another file to analyze a new clip.";}});});
$("teacher-run").addEventListener("click",()=>{const topic=text("teacher-topic");if(!topic){set("teacher-output","Please enter a subject and topic.");return;}ask("Act as a teacher planning assistant. Create a "+$("teacher-kind").value+" for "+(text("teacher-level")||"the specified learner level")+". Include objectives, materials, clear steps, differentiation, assessment and an answer guide when appropriate. Output language: "+$("teacher-language").value+". Do not request or include identifiable student data.\nTOPIC AND GOALS:\n"+topic,"teacher-output","teacher-run");});
function isValidVisualLessonBrief(brief){
 const requiredText=["objective","keyConcept","imagePrompt","styleGuide","negativePrompt"];
 if(!brief||typeof brief!=="object"||Array.isArray(brief)||!requiredText.every(key=>typeof brief[key]==="string"&&brief[key].trim())||!Array.isArray(brief.scenes)||brief.scenes.length!==6||!Array.isArray(brief.reviewChecklist)||!brief.reviewChecklist.every(item=>typeof item==="string"&&item.trim()))return false;
 return brief.scenes.every((scene,index)=>scene&&typeof scene==="object"&&!Array.isArray(scene)&&Number(scene.number)===index+1&&["duration","visual","narration","caption","transition"].every(key=>typeof scene[key]==="string"&&scene[key].trim()));
}
function buildVisualLessonMarkdown(brief){
 const cell=value=>String(value??"").split("|").join("\\|").split("\n").join(" ");
 const lines=["# AI Image & Animated Lesson","","## Learning objective",String(brief.objective||""),"","## Key concept",String(brief.keyConcept||""),"","## Still-image prompt",String(brief.imagePrompt||""),"","## Six-scene animation storyboard","","| Scene | Duration | Visual action | Narration | Caption | Transition |","|---:|---|---|---|---|---|"];
 brief.scenes.forEach((scene,index)=>lines.push("| "+cell(scene.number??index+1)+" | "+cell(scene.duration)+" | "+cell(scene.visual)+" | "+cell(scene.narration)+" | "+cell(scene.caption)+" | "+cell(scene.transition)+" |"));
 lines.push("","## Consistent visual style",String(brief.styleGuide||""),"","## Negative prompt",String(brief.negativePrompt||""),"","## Teacher review checklist");
 (Array.isArray(brief.reviewChecklist)?brief.reviewChecklist:[]).forEach(item=>lines.push("- "+String(item)));
 if(brief.assumptions)lines.push("","## Assumptions",String(brief.assumptions));
 return lines.join("\n")+"\n";
}

function escapeVisualLessonHtml(value){
 return String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
}
function buildVisualLessonHtml(brief,language){
 const e=escapeVisualLessonHtml;
 const rtl=/^ur(?:-|$)/i.test(String(language||""));
 const rows=brief.scenes.map((scene,index)=>"<tr><th scope=\"row\">"+e(scene.number??index+1)+"</th><td>"+e(scene.duration)+"</td><td>"+e(scene.visual)+"</td><td>"+e(scene.narration)+"</td><td>"+e(scene.caption)+"</td><td>"+e(scene.transition)+"</td></tr>").join("");
 const checklist=brief.reviewChecklist.map(item=>"<li>"+e(item)+"</li>").join("");
 const section=(heading,value)=>"<section><h2>"+e(heading)+"</h2><p>"+e(value)+"</p></section>";
 return "<!doctype html><html lang=\""+(rtl?"ur":"en")+"\" dir=\""+(rtl?"rtl":"ltr")+"\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Global Learning AI — Visual Lesson</title><style>body{font:16px/1.7 system-ui,Arial,sans-serif;max-width:1100px;margin:0 auto;padding:24px;color:#17304d;background:#f3f7fc}header,section{background:white;border:1px solid #d5e1ef;border-radius:14px;padding:20px;margin:14px 0}h1{color:#174d87}h2{font-size:1.15rem;color:#174d87}table{width:100%;border-collapse:collapse;display:block;overflow-x:auto}th,td{border:1px solid #d5e1ef;padding:10px;text-align:start;vertical-align:top;min-width:110px}th{background:#eaf2fb}li{margin:.45em 0}@media(max-width:600px){body{padding:12px}header,section{padding:14px}}</style></head><body><header><h1>AI Image &amp; Animated Lesson</h1><p>Prepared with Global Learning AI</p></header>"+section("Learning objective",brief.objective)+section("Key concept",brief.keyConcept)+section("Still-image generation prompt",brief.imagePrompt)+"<section><h2>Six-scene animation storyboard</h2><table><thead><tr><th>Scene</th><th>Duration</th><th>Visual action</th><th>Narration</th><th>On-screen caption</th><th>Transition</th></tr></thead><tbody>"+rows+"</tbody></table></section>"+section("Consistent visual style",brief.styleGuide)+section("Negative prompt",brief.negativePrompt)+"<section><h2>Teacher review checklist</h2><ul>"+checklist+"</ul></section>"+(brief.assumptions?section("Assumptions",brief.assumptions):"")+"</body></html>";
}

$("image-run").addEventListener("click",async()=>{
 const topic=text("image-topic");
 if(!topic){set("image-output","Please enter a lesson topic.");return;}
 const schema='{"objective":string,"keyConcept":string,"imagePrompt":string,"scenes":[{"number":number,"duration":string,"visual":string,"narration":string,"caption":string,"transition":string}],"styleGuide":string,"negativePrompt":string,"reviewChecklist":[string],"assumptions":string}';
 const prompt="You are an educational visual lesson designer. Do not claim to generate or attach media. Return ONLY valid JSON with this schema: "+schema+". Include exactly six coherent scenes. Every string must be non-empty. Learner age/class: "+(text("image-age")||"general learners")+". Visual style: "+$("image-style").value+". Output language: "+$("image-language").value+". Make the learning objective measurable. The image prompt must specify composition, subject placement, readable text, high contrast, age-appropriate inclusive depiction, factual accuracy, and no copyrighted characters/logos or real-person likenesses. The storyboard must have scene number, duration, visual action, narration, on-screen caption and transition. Include a practical negative prompt and teacher factual-accuracy checklist. Do not invent facts; explain assumptions.\nLESSON TOPIC:\n"+topic;
 const raw=await ask(prompt,"image-output","image-run");
 if(!raw)return;
 try{
  const cleaned=raw.trim().replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,"");
  const start=cleaned.indexOf("{"),end=cleaned.lastIndexOf("}");
  if(start<0||end<=start)throw new Error("Structured visual brief was not returned. Please generate it again.");
  const brief=JSON.parse(cleaned.slice(start,end+1));
  if(!isValidVisualLessonBrief(brief))throw new Error("The visual brief was incomplete. Please generate it again.");
  const host=$("image-output");host.textContent="";
  const section=(heading,value)=>{const h=document.createElement("h3");h.textContent=heading;const p=document.createElement("p");p.textContent=value;host.append(h,p);};
  section("Learning objective",brief.objective);
  section("Key concept",brief.keyConcept);
  section("Still-image generation prompt",brief.imagePrompt);
  const heading=document.createElement("h3");heading.textContent="Six-scene animation storyboard";host.append(heading);
  const table=document.createElement("table");table.className="storyboard-table";
  const headers=["Scene","Duration","Visual action","Narration","On-screen caption","Transition"];
  const thead=document.createElement("thead"),headRow=document.createElement("tr");
  headers.forEach(label=>{const th=document.createElement("th");th.scope="col";th.textContent=label;headRow.append(th);});thead.append(headRow);table.append(thead);
  const tbody=document.createElement("tbody");
  brief.scenes.forEach((scene,index)=>{const row=document.createElement("tr");const values=[scene.number??index+1,scene.duration,scene.visual,scene.narration,scene.caption,scene.transition];values.forEach(value=>{const td=document.createElement("td");td.textContent=String(value??"");row.append(td);});tbody.append(row);});
  table.append(tbody);host.append(table);
  section("Consistent visual style",brief.styleGuide);
  section("Negative prompt",brief.negativePrompt);
  const checklistHeading=document.createElement("h3");checklistHeading.textContent="Teacher review checklist";host.append(checklistHeading);
  const list=document.createElement("ul");brief.reviewChecklist.forEach(item=>{const li=document.createElement("li");li.textContent=String(item);list.append(li);});host.append(list);
  if(brief.assumptions)section("Assumptions",brief.assumptions);
  const actions=$("image-output-actions");
  if(actions){
   const pack=document.createElement("button");
   pack.type="button";pack.className="secondary";pack.textContent="Download lesson pack (.md)";
   pack.addEventListener("click",()=>{
    const blob=new Blob([buildVisualLessonMarkdown(brief)],{type:"text/markdown;charset=utf-8"});
    const url=URL.createObjectURL(blob);
    const link=document.createElement("a");link.href=url;link.download="global-learning-ai-visual-lesson.md";
    document.body.append(link);link.click();link.remove();URL.revokeObjectURL(url);
   });
   const htmlPack=document.createElement("button");
   htmlPack.type="button";htmlPack.className="secondary";htmlPack.textContent="Download offline lesson (.html)";
   htmlPack.addEventListener("click",()=>{
    const blob=new Blob([buildVisualLessonHtml(brief,$("image-language").value)],{type:"text/html;charset=utf-8"});
    const url=URL.createObjectURL(blob);
    const link=document.createElement("a");link.href=url;link.download="global-learning-ai-visual-lesson.html";
    document.body.append(link);link.click();link.remove();URL.revokeObjectURL(url);
   });
   actions.replaceChildren(pack,htmlPack);
  }
 }catch(error){set("image-output",error.message||"Could not display the visual lesson brief. Please try again.");}
});
})();