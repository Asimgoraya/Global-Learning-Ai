(function(){
"use strict";
function languageFor(field){
 const selectors=["#voice-language","#tutor-language","#quiz-language","#video-language","#teacher-language","#image-language","#writing-language","#script-language","#language"];
 for(const selector of selectors){const el=document.querySelector(selector);if(el&&el.value){const v=el.value.toLowerCase();if(v.includes("english")||v==="en-us")return "en-US";if(v.includes("urdu")||v==="ur-pk")return "ur-PK";if(/^[a-z]{2,3}(-[a-z]{2,4})?$/i.test(el.value))return el.value;}}
 return "ur-PK";
}
function attach(field){
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
 const button=document.createElement("button");button.type="button";button.className="gla-voice-input";button.textContent="🎙️ Speak / بول کر لکھیں";button.setAttribute("aria-label","Start voice input");button.setAttribute("aria-pressed","false");
 const status=document.createElement("span");status.className="gla-voice-status";status.setAttribute("aria-live","polite");
 field.insertAdjacentElement("afterend",button);button.insertAdjacentElement("afterend",status);
 button.style.cssText="display:inline-block;margin:8px 8px 12px 0;padding:9px 13px;border:1px solid #cbd9e9;border-radius:10px;background:#e6eef8;color:#173d70;font-weight:700;cursor:pointer";
 status.style.cssText="display:inline-block;color:#526781;font-size:13px";
 if(!window.isSecureContext){status.textContent="For voice input, open the secure HTTPS page. You can also use your device keyboard microphone.";button.addEventListener("click",()=>{field.focus();status.textContent="Tap the microphone on your on-screen keyboard to dictate. If it is missing, enable Voice Typing/Dictation in your keyboard settings.";});return;}
 if(!Speech){
  status.textContent="Browser speech recognition is unavailable. Tap here, then use the microphone on your phone keyboard (Gboard Voice Typing or iPhone Dictation).";
  button.addEventListener("click",()=>{field.focus();status.textContent="Keyboard opened: tap its microphone to speak. Enable Voice Typing/Dictation in keyboard settings if the microphone is not shown.";});
  return;
 }
 let recognition=null,state="idle",stopTimer=null;
 function reset(message){
  if(stopTimer!==null){clearTimeout(stopTimer);stopTimer=null;}
  state="idle";button.disabled=false;button.textContent="🎙️ Speak / بول کر لکھیں";button.setAttribute("aria-label","Start voice input");button.setAttribute("aria-pressed","false");
  if(message)status.textContent=message;
 }
 function stop(){
  if(state!=="starting"&&state!=="listening")return;
  state="stopping";button.disabled=true;button.textContent="Stopping…";status.textContent="Stopping microphone…";
  try{recognition.stop();}catch(error){try{recognition.abort();}catch(ignore){} reset("Voice input stopped.");return;}
  stopTimer=setTimeout(()=>{try{recognition.abort();}catch(error){}reset("Voice input stopped.");},1800);
 }
 button.addEventListener("click",()=>{
  if(state==="starting"||state==="listening"){stop();return;}
  if(state==="stopping")return;
  try{
   recognition=new Speech();recognition.lang=languageFor(field);recognition.interimResults=true;recognition.continuous=false;recognition.maxAlternatives=1;
   recognition.onstart=()=>{if(state==="stopping"){try{recognition.stop();}catch(error){}return;}state="listening";button.disabled=false;button.textContent="■ Stop / بند کریں";button.setAttribute("aria-label","Stop voice input");button.setAttribute("aria-pressed","true");status.textContent="Listening now. Speak clearly…";}
   recognition.onresult=e=>{let finalText="";for(let i=e.resultIndex;i<e.results.length;i++){const item=e.results[i];if(item.isFinal&&item[0])finalText+=item[0].transcript;}if(finalText.trim()){field.value+=(field.value.trim()?" ":"")+finalText.trim();field.dispatchEvent(new Event("input",{bubbles:true}));status.textContent="Voice text added. Tap the microphone to speak again.";}}
   recognition.onerror=e=>{
    const messages={"not-allowed":"Microphone permission denied. Allow microphone access for this site in your browser settings, or use your keyboard microphone.","service-not-allowed":"This browser cannot provide speech recognition. Tap the text box and use your device keyboard microphone (Gboard Voice Typing on Android or Dictation on iPhone). Open the page in a supported browser if needed.","audio-capture":"No working microphone was found.","network":"Speech recognition network service failed. Check internet and try again.","no-speech":"No speech was detected. Tap the microphone and try again.","aborted":"Voice input was cancelled."};
    reset(messages[e.error]||("Voice input error: "+(e.error||"unknown")+". You can type instead."));
   };
   recognition.onend=()=>{if(state==="stopping")reset("Voice input stopped.");else if(state!=="idle")reset("Listening ended. Tap the microphone to speak again.");};
   state="starting";button.disabled=true;button.textContent="Starting microphone…";status.textContent="Requesting microphone access…";
   recognition.start();
  }catch(error){reset("Could not start the microphone. Check browser permissions and try again.");}
 });
}
document.addEventListener("DOMContentLoaded",()=>document.querySelectorAll("[data-voice-input]").forEach(attach));
})();