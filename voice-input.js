(function(){
"use strict";
function languageFor(){
 const selectors=["#voice-language","#tutor-language","#quiz-language","#video-language","#teacher-language","#image-language","#writing-language","#script-language","#language"];
 for(const selector of selectors){const el=document.querySelector(selector);if(el&&el.value){const v=el.value.toLowerCase();if(v.includes("english")||v==="en-us")return "en-US";if(v.includes("urdu")||v==="ur-pk")return "ur-PK";if(/^[a-z]{2,3}(-[a-z]{2,4})?$/i.test(el.value))return el.value;}}
 return "ur-PK";
}
function attach(field){
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
 const button=document.createElement("button");button.type="button";button.className="gla-voice-input";button.textContent="🎙️ Speak / بول کر لکھیں";button.setAttribute("aria-label","Speak to enter text");
 const status=document.createElement("span");status.className="gla-voice-status";status.setAttribute("aria-live","polite");
 field.insertAdjacentElement("afterend",button);button.insertAdjacentElement("afterend",status);
 button.style.cssText="display:inline-block;margin:8px 8px 12px 0;padding:9px 13px;border:1px solid #cbd9e9;border-radius:10px;background:#e6eef8;color:#173d70;font-weight:700;cursor:pointer";
 status.style.cssText="display:inline-block;color:#526781;font-size:13px";
 if(!Speech){button.disabled=true;button.textContent="🎙️ Microphone unavailable";status.textContent="This browser does not support speech input. You can type instead.";return;}
 let active=false,recognition=null;
 button.addEventListener("click",()=>{
  if(active){recognition.stop();return;}
  recognition=new Speech();recognition.lang=languageFor();recognition.interimResults=true;recognition.continuous=true;
  recognition.onresult=e=>{let finalText="";for(let i=e.resultIndex;i<e.results.length;i++)if(e.results[i].isFinal)finalText+=e.results[i][0].transcript;if(finalText){field.value+=(field.value.trim()?" ":"")+finalText;field.dispatchEvent(new Event("input",{bubbles:true}));}};
  recognition.onerror=e=>{status.textContent=e.error==="not-allowed"?"Microphone permission denied. Allow microphone access in browser.":"Speech input failed. You can type instead.";};
  recognition.onend=()=>{active=false;button.textContent="🎙️ Speak / بول کر لکھیں";button.setAttribute("aria-pressed","false");if(status.textContent==="Listening…")status.textContent="Listening stopped.";};
  try{recognition.start();active=true;button.textContent="■ Stop / بند کریں";button.setAttribute("aria-pressed","true");status.textContent="Listening…";}catch(e){status.textContent="Microphone is unavailable or already active.";}
 });
}
document.addEventListener("DOMContentLoaded",()=>document.querySelectorAll("[data-voice-input]").forEach(attach));
})();