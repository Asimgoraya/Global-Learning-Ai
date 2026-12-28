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
