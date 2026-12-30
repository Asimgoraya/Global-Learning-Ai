(function(){
"use strict";
const MODEL_ID="Xenova/whisper-tiny";
const MAX_RECORD_MS=30000;
let localPipelinePromise=null;
function languageFor(field){
 const explicit=(field.getAttribute("data-voice-language")||"").toLowerCase();
 if(explicit==="ur"||explicit==="urdu"||explicit==="ur-pk")return "urdu";
 if(explicit==="en"||explicit==="english"||explicit==="en-us")return "english";
 const fieldLanguage={ "voice-question":"#voice-language", "tutor-topic":"#tutor-language", "quiz-topic":"#quiz-language", "video-transcript":"#video-language", "teacher-topic":"#teacher-language", "image-topic":"#image-language", "writing-question":"#writing-language", "script-topic":"#script-language" };
 const selectors=fieldLanguage[field.id]?[fieldLanguage[field.id]]:[];
 for(const selector of selectors){const el=document.querySelector(selector);if(el&&el.value){const v=el.value.toLowerCase();if(v.includes("english")||v==="en-us")return "english";if(v.includes("urdu")||v==="ur-pk")return "urdu";if(/^[a-z]{2,3}(-[a-z]{2,4})?$/i.test(el.value))return el.value;}}
 return "urdu";
}
function statusText(status,message){status.textContent=message;}
async function loadLocalWhisper(status,button){
 if(!localPipelinePromise){
  localPipelinePromise=(async()=>{
   statusText(status,"Loading improved Urdu/English on-device speech model (first download is larger)…");
   const mod=await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1");
   return mod.pipeline("automatic-speech-recognition",MODEL_ID,{dtype:"q8"});
  })().catch(error=>{localPipelinePromise=null;throw error;});
 }
 return localPipelinePromise;
}
function downsample(buffer,targetRate){
 const input=buffer.getChannelData(0),ratio=buffer.sampleRate/targetRate;
 const length=Math.ceil(input.length/ratio),output=new Float32Array(length);
 for(let i=0;i<length;i++){const start=Math.floor(i*ratio),end=Math.min(Math.floor((i+1)*ratio),input.length);let sum=0;for(let j=start;j<end;j++)sum+=input[j];output[i]=sum/Math.max(1,end-start);}
 return output;
}
function hasObviousWhisperHallucination(text){
 const value=String(text||"").replace(/\\s+/gu," ").trim();
 if(!value)return true;
 if(/(.)\\1{5,}/u.test(value))return true;
 if(/(.{1,12})\\1{3,}/u.test(value))return true;
 const words=value.split(" ").filter(Boolean);
 if(words.length>=8){
  const counts=new Map();for(const word of words){const key=word.toLocaleLowerCase();counts.set(key,(counts.get(key)||0)+1);}
  if(Math.max(...counts.values())>=6)return true;
 }
 return false;
}
async function transcribeLocal(blob,lang,status,button){
 const AudioContextClass=window.AudioContext||window.webkitAudioContext;
 if(!AudioContextClass)throw new Error("This device cannot decode recorded audio in this browser.");
 statusText(status,"Preparing your recording on this device…");
 const context=new AudioContextClass();
 try{
  const bytes=await blob.arrayBuffer(),decoded=await context.decodeAudioData(bytes);
  const samples=downsample(decoded,16000);
  let energy=0,activeFrames=0,totalFrames=0;
  const frameSize=320;
  for(let offset=0;offset<samples.length;offset+=frameSize){
   const end=Math.min(offset+frameSize,samples.length);let frameEnergy=0;
   for(let i=offset;i<end;i++)frameEnergy+=samples[i]*samples[i];
   const rms=Math.sqrt(frameEnergy/Math.max(1,end-offset));energy+=frameEnergy;totalFrames++;
   if(rms>=0.008)activeFrames++;
  }
  const overallRms=Math.sqrt(energy/Math.max(1,samples.length));
  if(overallRms<0.006||activeFrames<Math.max(3,totalFrames*0.015))throw new Error("آواز واضح نہیں ملی۔ براہِ کرم مائیک کے قریب بولیں اور دوبارہ کوشش کریں۔");
  const transcriber=await loadLocalWhisper(status,button);
  statusText(status,"Converting speech to text on your device…");
  const result=await transcriber(samples,{language:lang, task:"transcribe"});
  const transcript=String(result&&result.text||"").trim();
  if(hasObviousWhisperHallucination(transcript))throw new Error("آڈیو واضح نہیں تھی، اس لیے غلط یا دہرایا ہوا متن شامل نہیں کیا گیا۔ دوبارہ بول کر کوشش کریں۔");
  return transcript;
 }finally{await context.close().catch(()=>{});}
}
function setMicIcon(button){button.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2.5" width="6" height="12" rx="3"></rect><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3.5M9 21.5h6"></path></svg>';}
function attach(field){
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
 const button=document.createElement("button");button.type="button";button.className="gla-voice-input";setMicIcon(button);button.title="Speak / بول کر لکھیں";button.setAttribute("aria-label","Start voice input");button.setAttribute("aria-pressed","false");
 const status=document.createElement("span");status.className="gla-voice-status";status.setAttribute("aria-live","polite");
 const composer=document.createElement("div");composer.className="gla-voice-composer"+(field.id==="user-question"?" gla-chat-composer":"");composer.style.cssText="position:relative;width:100%;";
 if(field.id==="user-question"){document.body.appendChild(composer);}else{field.parentNode.insertBefore(composer,field);}
 composer.appendChild(field);composer.appendChild(button);
 const isChatComposer=field.id==="user-question";
 let plusButton=null;
 if(isChatComposer){
  plusButton=document.createElement("button");plusButton.type="button";plusButton.className="gla-chat-plus";plusButton.textContent="+";plusButton.title="Attach photos or files";plusButton.setAttribute("aria-label","Attach photos or files");plusButton.setAttribute("aria-expanded","false");
  composer.appendChild(plusButton);
  const menu=document.createElement("div");menu.className="gla-attach-menu";menu.hidden=true;menu.setAttribute("role","menu");menu.setAttribute("aria-label","Attachment options");
  const attachmentInput=(accept,capture)=>{const input=document.createElement("input");input.type="file";input.accept=accept;input.multiple=true;input.hidden=true;if(capture)input.setAttribute("capture",capture);composer.appendChild(input);return input;};
  const cameraInput=attachmentInput("image/*","environment");
  const photosInput=attachmentInput("image/*");
  const filesInput=attachmentInput(".pdf,.txt,.md,.csv,.mp3,.wav,.ogg,.aac,.flac,.m4a,.mp4,.mov,.webm,application/pdf,text/plain,image/jpeg,image/png,image/webp,image/heic,image/heif,audio/mpeg,audio/wav,audio/ogg,audio/aac,audio/flac,audio/mp4,video/mp4,video/quicktime,video/mov,video/webm");
  const attachmentList=document.createElement("div");attachmentList.className="gla-chat-attachments";attachmentList.setAttribute("aria-live","polite");composer.insertAdjacentElement("afterend",attachmentList);
  const selected=[];
  window.glaChatAttachments=selected;
  const renderAttachments=()=>{
   attachmentList.replaceChildren();
   selected.forEach((file,index)=>{
    const chip=document.createElement("span");chip.className="gla-attachment-chip";
    const name=document.createElement("span");name.textContent=file.name;name.title=file.name;
    const remove=document.createElement("button");remove.type="button";remove.className="gla-attachment-remove";remove.textContent="×";remove.setAttribute("aria-label","Remove "+file.name);
    remove.addEventListener("click",()=>{selected.splice(index,1);renderAttachments();statusText(status,selected.length?"Attachment removed.":"Attachment removed.");});
    chip.append(name,remove);attachmentList.appendChild(chip);
   });
   attachmentList.hidden=selected.length===0;
   if(typeof window.glaChatSyncSend==="function")window.glaChatSyncSend();
  };
  const normalizeAttachmentMime=file=>{const type=String(file.type||"").toLowerCase();const aliases={"video/quicktime":"video/mov","audio/x-wav":"audio/wav","audio/wave":"audio/wav","audio/x-m4a":"audio/mp4"};if(aliases[type])return aliases[type];if(type)return type;const name=String(file.name||"");return /\.pdf$/i.test(name)?"application/pdf":/\.(txt|md|csv)$/i.test(name)?"text/plain":/\.mp3$/i.test(name)?"audio/mpeg":/\.wav$/i.test(name)?"audio/wav":/\.ogg$/i.test(name)?"audio/ogg":/\.aac$/i.test(name)?"audio/aac":/\.flac$/i.test(name)?"audio/flac":/\.m4a$/i.test(name)?"audio/mp4":/\.mp4$/i.test(name)?"video/mp4":/\.mov$/i.test(name)?"video/mov":/\.webm$/i.test(name)?"video/webm":"";};
  const chooseFiles=input=>{input.addEventListener("change",()=>{for(const file of Array.from(input.files||[])){const mime=normalizeAttachmentMime(file);/\.pdf$/i.test(file.name)?"application/pdf":/\.(txt|md|csv)$/i.test(file.name)?"text/plain":/\.mp3$/i.test(file.name)?"audio/mpeg":/\.wav$/i.test(file.name)?"audio/wav":/\.ogg$/i.test(file.name)?"audio/ogg":/\.aac$/i.test(file.name)?"audio/aac":/\.flac$/i.test(file.name)?"audio/flac":/\.m4a$/i.test(file.name)?"audio/mp4":/\.mp4$/i.test(file.name)?"video/mp4":/\.mov$/i.test(file.name)?"video/mov":/\.webm$/i.test(file.name)?"video/webm":"");if(!["application/pdf","image/jpeg","image/png","image/webp","image/heic","image/heif","text/plain","audio/mpeg","audio/wav","audio/ogg","audio/aac","audio/flac","audio/mp4","video/mp4","video/mov","video/webm"].includes(mime)){statusText(status,file.name+" is not a supported file type. Use MP3, WAV, OGG, AAC, FLAC, M4A, MP4, MOV or WebM for video.");continue;}const total=selected.reduce((sum,item)=>sum+item.size,0);if(file.size>3.5*1024*1024||total+file.size>3.5*1024*1024){statusText(status,"Attachments must total no more than 3.5 MB.");continue;}if(selected.length>=5){statusText(status,"You can select up to 5 attachments.");break;}selected.push(file);}renderAttachments();if(selected.length)statusText(status,"Ready to send. Files are sent to the AI service for analysis; avoid attaching sensitive personal documents.");input.value="";});};
  window.clearGlaChatAttachments=()=>{selected.splice(0,selected.length);renderAttachments();statusText(status,"Attachments sent to AI and cleared from the composer.");};
  [cameraInput,photosInput,filesInput].forEach(chooseFiles);
  const addMenuItem=(english,urdu,icon,handler)=>{const item=document.createElement("button");item.type="button";item.className="gla-attach-option";item.setAttribute("role","menuitem");const symbol=document.createElement("span");symbol.className="gla-attach-symbol";symbol.innerHTML=icon;const caption=document.createElement("span");caption.className="gla-attach-caption";const en=document.createElement("span");en.className="gla-attach-en";en.textContent=english;const ur=document.createElement("span");ur.className="gla-attach-urdu";ur.lang="ur";ur.dir="rtl";ur.textContent=urdu;caption.append(en,document.createTextNode(" / "),ur);item.append(symbol,caption);item.addEventListener("click",()=>{menu.hidden=true;plusButton.setAttribute("aria-expanded","false");handler();});menu.appendChild(item);};
  const attachIcons={
   camera:'<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7.5h3l1.5-2h7l1.5 2h3A1.5 1.5 0 0 1 21.5 9v9A1.5 1.5 0 0 1 20 19.5H4A1.5 1.5 0 0 1 2.5 18V9A1.5 1.5 0 0 1 4 7.5Z"/><circle cx="12" cy="13" r="3.5"/></svg>',
   photos:'<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>',
   files:'<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2.5H6A2.5 2.5 0 0 0 3.5 5v14A2.5 2.5 0 0 0 6 21.5h12a2.5 2.5 0 0 0 2.5-2.5V9Z"/><path d="M13 2.5V9h7.5M8 13h8M8 17h8"/></svg>'
  };
  addMenuItem("Camera","کیمرہ",attachIcons.camera,()=>cameraInput.click());
  addMenuItem("Photos","تصاویر",attachIcons.photos,()=>photosInput.click());
  addMenuItem("Files","فائلیں",attachIcons.files,()=>filesInput.click());
  composer.appendChild(menu);
  const closeMenu=()=>{menu.hidden=true;plusButton.setAttribute("aria-expanded","false");};
  plusButton.addEventListener("click",()=>{menu.hidden=!menu.hidden;plusButton.setAttribute("aria-expanded",String(!menu.hidden));});
  document.addEventListener("click",event=>{if(!composer.contains(event.target))closeMenu();});
  plusButton.addEventListener("keydown",event=>{if(event.key==="Escape")closeMenu();});
 }
 const isMultiline=field.tagName==="TEXTAREA";
 const sendButton=(field.id==="contactMessage"||field.id==="user-question")?document.createElement("button"):null;
 const cancelButton=null;
 if(cancelButton){
  cancelButton.type="button";cancelButton.className="gla-voice-cancel";cancelButton.textContent="×";cancelButton.title="Clear text / منسوخ کریں";cancelButton.setAttribute("aria-label","Clear text");
  composer.appendChild(cancelButton);
  cancelButton.style.cssText="position:absolute;z-index:2;inset-inline-start:10px;bottom:10px;width:34px;height:34px;display:grid;place-items:center;padding:0;border:1px solid #d5dfeb;border-radius:50%;background:#f4f7fb;color:#506176;font-size:23px;line-height:1;cursor:pointer;touch-action:manipulation";
  cancelButton.addEventListener("click",()=>{if(state==="listening"){stop(true);return;}if(field.value){field.value="";field.dispatchEvent(new Event("input",{bubbles:true}));field.focus();}});
 }
 if(sendButton){
  sendButton.type="button";sendButton.className="gla-voice-send";sendButton.textContent="↑";sendButton.title="Send message";sendButton.setAttribute("aria-label","Send message");
  composer.appendChild(sendButton);
  sendButton.style.cssText="position:absolute;z-index:2;inset-inline-end:10px;bottom:10px;width:42px;height:42px;display:grid;place-items:center;padding:0;border:0;border-radius:50%;background:#0878c9;color:#fff;font-size:20px;box-shadow:0 2px 8px rgba(24,65,110,.18);cursor:pointer;touch-action:manipulation";
  const syncSend=()=>{const hasAttachments=field.id==="user-question"&&window.glaChatAttachments&&window.glaChatAttachments.length>0;const busy=field.id==="user-question"&&Boolean(window.glaActiveAIController);sendButton.disabled=!busy&&!field.value.trim()&&!hasAttachments;sendButton.textContent=busy?"■":"↑";sendButton.title=busy?"Stop generating":"Send message";sendButton.setAttribute("aria-label",busy?"Stop generating":"Send message");sendButton.style.background=busy?"#25364d":"#0878c9";sendButton.style.opacity=sendButton.disabled?".45":"1";};
  if(field.id==="user-question")window.glaChatSetSending=syncSend;
  field.addEventListener("input",syncSend);syncSend();
  sendButton.addEventListener("click",()=>{if(field.id==="user-question"&&window.glaActiveAIController){window.glaStopAIRequest?.();return;}if(!field.value.trim()&&!(field.id==="user-question"&&window.glaChatAttachments?.length))return;if(field.id==="user-question"&&typeof window.sendQuestion==="function"){window.sendQuestion();return;}const form=field.form;if(form&&typeof form.requestSubmit==="function")form.requestSubmit();else if(form)form.querySelector('[type="submit"]')?.click();});
 }
 field.style.boxSizing="border-box";field.style.width="100%";
 field.style.paddingInlineStart=cancelButton?"54px":"18px";
 field.style.paddingInlineEnd=sendButton?"106px":"58px";
 if(isMultiline)field.style.paddingBottom="54px";
 if(field.id==="user-question"){field.style.setProperty("padding","12px 88px 12px 50px","important");field.style.setProperty("min-height","56px","important");field.style.setProperty("height","56px","important");field.style.setProperty("max-height","160px","important");field.style.setProperty("resize","none","important");}
 button.style.cssText="position:absolute;z-index:2;inset-inline-end:"+(sendButton?"60px":"10px")+";"+(isMultiline?"bottom:10px;":"top:50%;transform:translateY(-50%);")+"width:34px;height:34px;display:grid;place-items:center;padding:0;border:1px solid #d5dfeb;border-radius:50%;background:#f4f7fb;color:#174b83;font-size:16px;box-shadow:0 1px 4px rgba(24,65,110,.10);cursor:pointer;touch-action:manipulation";
 composer.insertAdjacentElement("afterend",status);
 status.style.cssText="display:block;margin:6px 2px 10px;color:#526781;font-size:13px;min-height:18px";
 if(!window.isSecureContext){button.disabled=true;statusText(status,"Voice recording requires a secure HTTPS page.");return;}
 let recognition=null,recorder=null,stream=null,chunks=[],state="idle",stopTimer=null,recordTimer=null;
 function reset(message){
  if(stopTimer!==null){clearTimeout(stopTimer);stopTimer=null;}
  if(recordTimer!==null){clearTimeout(recordTimer);recordTimer=null;}
  if(stream){stream.getTracks().forEach(track=>track.stop());stream=null;}
  state="idle";button.disabled=false;setMicIcon(button);button.title="Speak / بول کر لکھیں";button.setAttribute("aria-label","Start voice input");button.setAttribute("aria-pressed","false");
  if(message)statusText(status,message);
 }
 function appendText(value){
  if(!value)return;
  field.value+=(field.value.trim()?" ":"")+value;
  field.dispatchEvent(new Event("input",{bubbles:true}));
 }
 async function localStart(){
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||!window.MediaRecorder)throw new Error("This browser does not support secure audio recording. Update the browser or use its keyboard dictation.");
  stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
  const mime=["audio/webm;codecs=opus","audio/webm","audio/mp4","audio/ogg;codecs=opus"].find(type=>MediaRecorder.isTypeSupported(type));
  recorder=mime?new MediaRecorder(stream,{mimeType:mime}):new MediaRecorder(stream);
  chunks=[];recorder.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data);};
  recorder.onerror=()=>reset("Recording failed. Please check microphone permission and try again.");
  recorder.onstop=async()=>{
   const blob=new Blob(chunks,{type:recorder.mimeType||"audio/webm"});chunks=[];
   if(!blob.size){reset("No audio was captured. Please try again.");return;}
   try{const text=await transcribeLocal(blob,languageFor(field),status,button);if(!text)throw new Error("No speech was recognized. Please speak clearly, keep the phone close, and try again.");appendText(text);reset("Speech converted to text on this device. Please review Urdu spelling before submitting.");}
   catch(error){reset((error&&error.message?error.message:"On-device transcription failed. Please retry or use keyboard dictation.")+" Your recording was not uploaded.");}
  };
  recorder.start(250);state="listening";button.disabled=false;button.textContent="■";button.title="Stop recording / ریکارڈنگ بند کریں";button.setAttribute("aria-label","Stop recording");button.setAttribute("aria-pressed","true");statusText(status,"Recording on this device. Tap Stop when finished (maximum 30 seconds).");
  recordTimer=setTimeout(()=>stop(),MAX_RECORD_MS);
 }
 function stop(discard=false){
  if(state!=="listening")return;
  if(discard){
   state="stopping";chunks=[];
   if(recognition){const active=recognition;recognition=null;try{active.abort();}catch(ignore){}reset("Recording cancelled.");return;}
   if(recorder&&recorder.state!=="inactive"){recorder.onstop=()=>reset("Recording cancelled.");try{recorder.stop();}catch(e){reset("Recording cancelled.");}return;}
   reset("Recording cancelled.");return;
  }
  state="stopping";button.disabled=true;button.textContent="…";button.title="Processing speech";button.setAttribute("aria-label","Processing speech");statusText(status,"Finishing recording…");
  if(recognition){try{recognition.stop();}catch(e){try{recognition.abort();}catch(ignore){}reset("Voice input stopped.");}return;}
  if(recorder&&recorder.state!=="inactive"){try{recorder.stop();}catch(e){reset("Could not stop recording.");}}
 }
 button.addEventListener("click",async()=>{
  if(state==="listening"){stop();return;}if(state!=="idle")return;
  state="starting";button.disabled=true;button.textContent="…";button.title="Starting microphone";button.setAttribute("aria-label","Starting microphone");statusText(status,"Checking microphone permission…");
  // Urdu is routed to the multilingual on-device Whisper model first; browser speech services often misrecognize Urdu/Pakistani accents.
  if(languageFor(field)==="urdu"){
   try{await localStart();return;}catch(error){reset((error.message||"Urdu voice input is unavailable on this device.")+" You can use the keyboard microphone as an alternative.");return;}
  }
  if(Speech){
   try{
    recognition=new Speech();const activeRecognition=recognition;recognition.lang=(languageFor(field)==="urdu"?"ur-PK":"en-US");recognition.interimResults=true;recognition.continuous=false;recognition.maxAlternatives=1;
    recognition.onstart=()=>{state="listening";button.disabled=false;button.textContent="■ Stop / بند کریں";button.setAttribute("aria-pressed","true");statusText(status,"Listening…");};
    recognition.onresult=e=>{let finalText="";for(let i=e.resultIndex;i<e.results.length;i++){if(e.results[i].isFinal&&e.results[i][0])finalText+=e.results[i][0].transcript;}if(finalText.trim())appendText(finalText.trim());};
    recognition.onerror=async e=>{
     try{recognition.abort();}catch(ignore){}
     if(state==="idle")return;
     recognition=null;
     if(["service-not-allowed","network","language-not-supported","not-allowed"].includes(e.error)){
      statusText(status,"Browser speech service unavailable. Switching to private on-device transcription…");
      try{state="starting";await localStart();}catch(error){reset((error.message||"Could not start local voice input.")+" Check microphone permission.");}
     }else reset("Voice recognition error: "+(e.error||"unknown")+". Try again.");
    };
    recognition.onend=()=>{if(recognition!==activeRecognition)return;recognition=null;if(state==="stopping"){reset("Voice input stopped.");return;}if(state==="listening")reset("Listening ended. Tap Speak to start again.");};
    recognition.start();return;
   }catch(error){recognition=null;}
  }
  try{await localStart();}catch(error){reset((error.message||"Voice input unavailable.")+" Try updating your browser.");}
 });
}
document.addEventListener("DOMContentLoaded",()=>document.querySelectorAll("[data-voice-input]").forEach(attach));
})();