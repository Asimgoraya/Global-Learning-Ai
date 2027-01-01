"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");

test("modified browser assets parse as valid JavaScript",()=>{
 const root=path.join(__dirname,"..");
 for(const file of ["ai.js","ai-learning-suite.js","voice-input.js","auth-client.js","auth.js","i18n.js","lesson-i18n.js","paddle-billing.js","leaderboard-client.js","quiz-submit.js","learning-progress.js","lesson-self-check.js"]){
  const source=fs.readFileSync(path.join(root,file),"utf8");
  assert.doesNotThrow(()=>new vm.Script(source,{filename:file}),file+" must parse");
 }
});
