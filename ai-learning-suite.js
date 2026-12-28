(function(){
"use strict";
const $=id=>document.getElementById(id);
const endpoint="/.netlify/functions/chat";
const tabs=[...document.querySelectorAll("[data-tab]")];
tabs.forEach(tab=>tab.addEventListener("click",()=>{tabs.forEach(t=>t.setAttribute("aria-selected",String(t===tab)));document.querySelectorAll("[data-panel]").forEach(p=>p.hidden=p.dataset.panel!==tab.dataset.tab);}));
function text(id){return $(id).value.trim();}
function set(id,value){$(id).textContent=value;}
async function ask(prompt,outId,buttonId){
 const button=$(buttonId),out=$(outId);
 if(button.disabled)return;
 button.disabled=true;set(outId,"Working…");
 try{
  if(!window.glaSupabase||window.glaSupabase.unavailable)throw new Error("Student accounts are unavailable on this deployment.");
  const {data,error}=await window.glaSupabase.auth.getSession();
  const token=data&&data.session&&data.session.access_token;
  if(error||!token)throw new Error("Please sign in to your Global Learning AI account first.");
  const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token},body:JSON.stringify({message:prompt})});
  const result=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(result.error||"The AI service could not complete this request.");
  if(typeof result.reply!=="string"||!result.reply.trim())throw new Error("The AI service returned an empty answer.");
  set(outId,result.reply);return result.reply;
 }catch(e){set(outId,e.message||"Something went wrong. Please try again.");return null;}
 finally{button.disabled=false;}
}
$("tutor-run").addEventListener("click",()=>{const q=text("tutor-topic");if(!q){set("tutor-output","Please enter a topic or question.");return;}ask("Act as a patient personal tutor. Explain step by step for a "+$("tutor-level").value+" learner. Answer in "+$("tutor-language").value+". Include a simple example, check-for-understanding question, and a short recap. Do not claim access to private learner progress.\n\nQuestion: "+q,"tutor-output","tutor-run");});
let recognition=null;
const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
if(SpeechRecognition){recognition=new SpeechRecognition();recognition.interimResults=true;recognition.continuous=false;recognition.onresult=e=>{let s="";for(let i=e.resultIndex;i<e.results.length;i++)s+=e.results[i][0].transcript;$("voice-question").value=s;};recognition.onerror=()=>set("voice-status","Speech recognition failed. Please type your question.");recognition.onend=()=>set("voice-status","Listening stopped.");}
else{ $("voice-start").disabled=true;set("voice-status","Speech recognition is not supported in this browser. You can type your question.");}
$("voice-start").addEventListener("click",()=>{if(!recognition)return;recognition.lang=$("voice-language").value;try{recognition.start();set("voice-status","Listening…");}catch(e){set("voice-status","Microphone is already active or unavailable.");}});
$("voice-stop").addEventListener("click",()=>{if(recognition)recognition.stop();});
$("voice-run").addEventListener("click",()=>{const q=text("voice-question");if(!q){set("voice-output","Please speak or type a question.");return;}ask("You are a voice-first teacher. Respond conversationally, with short spoken sentences and one example. Answer in "+($("voice-language").value==="ur-PK"?"Urdu":"English")+".\nQuestion: "+q,"voice-output","voice-run");});
$("voice-read").addEventListener("click",()=>{if(!("speechSynthesis" in window)){set("voice-status","Speech playback is not supported in this browser.");return;}const content=text("voice-output");if(!content||content==="Your spoken lesson will appear here."){set("voice-status","Ask a question first.");return;}speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(content);u.lang=$("voice-language").value;speechSynthesis.speak(u);set("voice-status","Reading answer aloud.");});
function attachMic(buttonId,fieldId,languageId){
 const button=$(buttonId),field=$(fieldId),status=$(buttonId.replace("-mic","-mic-status"));
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!Speech){button.disabled=true;status.textContent="Microphone dictation is not supported in this browser. You can type instead.";return;}
 let rec=null,active=false;
 button.addEventListener("click",()=>{
  if(active){if(rec)rec.stop();return;}
  rec=new Speech();rec.interimResults=true;rec.continuous=true;
  const lang=languageId?$(languageId).value:"Urdu";
  rec.lang=lang==="English"||lang==="en-US"?"en-US":lang==="Urdu"||lang==="ur-PK"?"ur-PK":lang;
  rec.onresult=e=>{let finalText="";for(let i=e.resultIndex;i<e.results.length;i++)if(e.results[i].isFinal)finalText+=e.results[i][0].transcript; if(finalText){field.value+=(field.value.trim()?" ":"")+finalText;field.dispatchEvent(new Event("input",{bubbles:true}));}};
  rec.onerror=e=>{status.textContent=e.error==="not-allowed"?"Microphone permission was denied. Allow microphone access in your browser.":"Speech recognition failed. You can type instead.";};
  rec.onend=()=>{active=false;button.setAttribute("aria-pressed","false");button.textContent="🎙️ Speak / بول کر لکھیں";if(!status.textContent||status.textContent==="Listening…")status.textContent="Listening stopped.";};
  try{rec.start();active=true;button.setAttribute("aria-pressed","true");button.textContent="■ Stop / بند کریں";status.textContent="Listening…";}catch(e){status.textContent="Microphone is unavailable or already active.";}
 });
}
attachMic("tutor-mic","tutor-topic","tutor-language");
attachMic("quiz-mic","quiz-topic","quiz-language");
attachMic("video-mic","video-transcript","video-language");
attachMic("teacher-mic","teacher-topic","teacher-language");
attachMic("image-mic","image-topic","image-language");
function parseQuiz(raw){
 let cleaned=raw.trim().replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,"");
 const start=cleaned.indexOf("{"),end=cleaned.lastIndexOf("}");
 if(start<0||end<=start)throw new Error("Quiz format was unclear. Please generate it again.");
 const data=JSON.parse(cleaned.slice(start,end+1));
 if(!Array.isArray(data.questions)||data.questions.length<1||data.questions.length>10)throw new Error("The quiz did not contain a valid question list.");
 return data;
}
$("quiz-run").addEventListener("click",async()=>{const topic=text("quiz-topic");if(!topic){set("quiz-output","Please enter a topic or lesson notes.");return;}const raw=await ask("Create exactly "+$("quiz-count").value+" multiple-choice practice questions from the source below. Output ONLY valid JSON with schema: {\"questions\":[{\"question\":string,\"options\":[string,string,string,string],\"answerIndex\":integer 0-3,\"explanation\":string}]}. Language: "+$("quiz-language").value+". Use only facts supported by the source; if unclear, ask a question about what is stated.\nSOURCE:\n"+topic,"quiz-output","quiz-run");if(!raw)return;try{const quiz=parseQuiz(raw);const host=$("quiz-output");host.textContent="";const form=document.createElement("form");quiz.questions.forEach((q,i)=>{if(!q||typeof q.question!=="string"||!Array.isArray(q.options)||q.options.length!==4||!Number.isInteger(q.answerIndex)||q.answerIndex<0||q.answerIndex>3)throw new Error("A generated question was invalid.");const field=document.createElement("fieldset");field.className="quiz-item";const legend=document.createElement("legend");legend.textContent=(i+1)+". "+q.question;field.append(legend);q.options.forEach((option,j)=>{const label=document.createElement("label"),input=document.createElement("input");input.type="radio";input.name="q"+i;input.value=String(j);input.required=true;label.append(input,document.createTextNode(option));field.append(label);});form.append(field);});const submit=document.createElement("button");submit.type="submit";submit.className="primary";submit.textContent="Check answers";form.append(submit);form.addEventListener("submit",e=>{e.preventDefault();let score=0;const notes=[];quiz.questions.forEach((q,i)=>{const selected=form.querySelector('input[name="q'+i+'"]:checked');const ok=Number(selected.value)===q.answerIndex;if(ok)score++;notes.push((i+1)+". "+(ok?"Correct. ":"Review. ")+(q.explanation||""));});$("quiz-score").textContent="Score: "+score+" / "+quiz.questions.length+" — Practice only; not submitted to Leaderboard. "+notes.join(" ");});host.append(form);$("quiz-score").textContent="";}catch(e){$("quiz-output").textContent=e.message||"Could not display this quiz. Please try again.";}});

$("video-run").addEventListener("click",()=>{const transcript=text("video-transcript");if(!transcript){set("video-output","Please paste the video's captions or transcript.");return;}ask("You are a video learning assistant. Based only on the transcript, provide: concise summary, key points, important terms, and five revision questions. Do not invent details absent from the transcript. Output language: "+$("video-language").value+".\nTRANSCRIPT:\n"+transcript,"video-output","video-run");});
$("teacher-run").addEventListener("click",()=>{const topic=text("teacher-topic");if(!topic){set("teacher-output","Please enter a subject and topic.");return;}ask("Act as a teacher planning assistant. Create a "+$("teacher-kind").value+" for "+(text("teacher-level")||"the specified learner level")+". Include objectives, materials, clear steps, differentiation, assessment and an answer guide when appropriate. Output language: "+$("teacher-language").value+". Do not request or include identifiable student data.\nTOPIC AND GOALS:\n"+topic,"teacher-output","teacher-run");});
$("image-run").addEventListener("click",()=>{const topic=text("image-topic");if(!topic){set("image-output","Please enter a lesson topic.");return;}ask("Create a detailed educational visual-generation prompt (do not claim to generate an image). Age/class: "+(text("image-age")||"general learners")+". Style: "+$("image-style").value+". Output language: "+$("image-language").value+". Include accurate educational concept, composition, labels only if essential, accessible high-contrast design, age-appropriate and non-stereotyped depiction, and a short animation storyboard if useful. Avoid copyrighted characters, logos and real-person likenesses.\nLESSON TOPIC:\n"+topic,"image-output","image-run");});
})();