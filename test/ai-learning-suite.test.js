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
 for(const id of ["tutor","voice","quiz","video","teacher","image"])assert.match(html,new RegExp('data-panel="'+id+'"'));
 for(const id of ["tutor-run","voice-run","quiz-run","video-run","teacher-run","image-run"])assert.match(js,new RegExp('getElementById|\\$\\("'+id+'"\\)'));
});

test("AI suite uses the existing authenticated server endpoint and never embeds provider secrets",()=>{
 assert.match(js,/\\.netlify\\/functions\\/chat/);
 assert.match(js,/getSession\\(\\)/);
 assert.match(js,/Authorization/);
 assert.doesNotMatch(js,/GEMINI_API_KEY|FAL_KEY|service_role|sb_secret_/i);
});

test("Voice tools feature-detect browser speech and provide typed fallback",()=>{
 assert.match(js,/window\\.SpeechRecognition\\|\\|window\\.webkitSpeechRecognition/);
 assert.match(js,/speechSynthesis/);
 assert.match(html,/type="textarea"/i.test(html)?"textarea":"textarea/);
});

test("Quiz generator is practice-only and does not submit scores to the Leaderboard",()=>{
 assert.match(html,/not submitted to the Leaderboard/);
 assert.match(js,/Practice only; not submitted to Leaderboard/);
 assert.doesNotMatch(js,/leaderboard|gla_submit_quiz_attempt/i);
});

test("Video assistant accepts transcript text only; image generation remains prompt preparation",()=>{
 assert.match(html,/Direct video upload\\/transcription is not enabled/);
 assert.match(html,/Actual image\\/animation generation is gated/);
 assert.match(js,/video-transcript/);
 assert.match(js,/do not claim to generate an image/i);
});

test("AI Learning Suite page and script are included in the strict public build allowlist and linked from AI Services",()=>{
 assert.match(build,/"ai-learning-suite\\.html"/);
 assert.match(build,/"ai-learning-suite\\.js"/);
 assert.match(services,/href="ai-learning-suite\\.html"/);
});
