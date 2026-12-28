"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.join(__dirname,"..");
const html=fs.readFileSync(path.join(root,"ai-learning-suite.html"),"utf8");
const js=fs.readFileSync(path.join(root,"ai-learning-suite.js"),"utf8");
const build=fs.readFileSync(path.join(root,"scripts","build-public.js"),"utf8");
const services=fs.readFileSync(path.join(root,"ai.html"),"utf8");

test("AI Learning Suite exposes all six feature workspaces",()=>{
 for(const id of ["tutor","voice","quiz","video","teacher","image"])assert.ok(html.includes('data-panel="'+id+'"'));
 for(const id of ["tutor-run","voice-run","quiz-run","video-run","teacher-run","image-run"])assert.ok(js.includes('"'+id+'"'));
});

test("AI suite uses the existing authenticated server endpoint and never embeds provider secrets",()=>{
 assert.ok(js.includes("/.netlify/functions/chat"));
 assert.ok(js.includes("getSession()"));
 assert.ok(js.includes("Authorization"));
 assert.doesNotMatch(js,/GEMINI_API_KEY|FAL_KEY|service_role|sb_secret_/i);
});

test("Voice tools feature-detect browser speech and provide typed fallback",()=>{
 assert.ok(js.includes("window.SpeechRecognition||window.webkitSpeechRecognition"));
 assert.ok(js.includes("speechSynthesis"));
 assert.ok(html.includes('textarea id="voice-question"'));
});

test("Quiz generator is practice-only and does not submit scores to the Leaderboard",()=>{
 assert.ok(html.includes("not submitted to the Leaderboard"));
 assert.ok(js.includes("Practice only; not submitted to Leaderboard"));
 assert.doesNotMatch(js,/gla_submit_quiz_attempt/i);
});

test("Video assistant accepts transcript text only; image generation remains prompt preparation",()=>{
 assert.ok(html.includes("Direct video upload/transcription is not enabled"));
 assert.ok(html.includes("Actual image/animation generation is gated"));
 assert.ok(js.includes("video-transcript"));
 assert.ok(js.includes("do not claim to generate an image"));
});

test("AI Learning Suite page and script are included in the strict public build allowlist and linked from AI Services",()=>{
 assert.ok(build.includes('"ai-learning-suite.html"'));
 assert.ok(build.includes('"ai-learning-suite.js"'));
 assert.ok(services.includes('href="ai-learning-suite.html"'));
});

test("Every learning workspace offers microphone dictation with a typed fallback",()=>{
 for(const id of ["tutor","quiz","video","teacher","image"]){
  assert.ok(html.includes('id="'+id+'-mic"'),id+" microphone button missing");
  assert.ok(html.includes('id="'+id+'-mic-status"'),id+" microphone status missing");
  assert.ok(js.includes('attachMic("'+id+'-mic"'),id+" microphone handler missing");
 }
 assert.ok(js.includes("window.SpeechRecognition||window.webkitSpeechRecognition"));
 assert.ok(js.includes('button.textContent="■ Stop / بند کریں"'));
});

test("Shared microphone input is enabled on suitable AI, creative, education and support text fields",()=>{
 const ai=fs.readFileSync(path.join(root,"ai.html"),"utf8");
 const photo=fs.readFileSync(path.join(root,"photo-studio.html"),"utf8");
 const social=fs.readFileSync(path.join(root,"social-media-studio.html"),"utf8");
 const education=fs.readFileSync(path.join(root,"education.html"),"utf8");
 const home=fs.readFileSync(path.join(root,"index.html"),"utf8");
 for(const id of ["user-question","writing-question","script-topic","technology-question","creative-question"])assert.match(ai,new RegExp('id="'+id+'" data-voice-input'));
 assert.match(photo,/id="prompt" data-voice-input/);
 assert.match(social,/id="topic" data-voice-input/);
 assert.match(education,/id="search" data-voice-input/);
 assert.match(home,/id="contactMessage" data-voice-input/);
 assert.ok(fs.readFileSync(path.join(root,"voice-input.js"),"utf8").includes("SpeechRecognition"));
 assert.ok(fs.readFileSync(path.join(root,"scripts","build-public.js"),"utf8").includes('"voice-input.js"'));
});
test("Pi login, payment and transaction identifiers remain excluded from voice dictation",()=>{
 const home=fs.readFileSync(path.join(root,"index.html"),"utf8");
 assert.doesNotMatch(home,/(id="piLoginButton"[^>]*data-voice-input|id="piPaymentButton"[^>]*data-voice-input)/);
 assert.doesNotMatch(home,/id="contactEmail"[^>]*data-voice-input/);
});

test("Shared voice input reports microphone start and permission errors and has a reliable stop fallback",()=>{
 const voice=fs.readFileSync(path.join(root,"voice-input.js"),"utf8");
 assert.ok(voice.includes('recognition.onstart='));
 assert.ok(voice.includes('recognition.onerror='));
 assert.ok(voice.includes('"not-allowed"'));
 assert.ok(voice.includes('"audio-capture"'));
 assert.ok(voice.includes('recognition.stop()'));
 assert.ok(voice.includes('recognition.abort()'));
 assert.ok(voice.includes('setTimeout(()=>'));
 assert.ok(voice.includes('state="stopping"'));
 assert.ok(voice.includes('recognition.continuous=false'));
 assert.ok(voice.includes("window.isSecureContext"));
});
