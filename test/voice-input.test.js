"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");

function loadHallucinationFilter(){
 const source=fs.readFileSync(path.join(__dirname,"..","voice-input.js"),"utf8");
 const start=source.indexOf("function hasObviousWhisperHallucination(text){");
 const end=source.indexOf("async function transcribeLocal",start);
 assert.ok(start>=0&&end>start,"local transcription hallucination filter is present");
 return vm.runInNewContext(source.slice(start,end)+"hasObviousWhisperHallucination;",{});
}

test("local transcription filter normalizes whitespace and keeps ordinary speech",()=>{
 const check=loadHallucinationFilter();
 assert.equal(check("  Please   explain   the water cycle.  "),false);
 assert.equal(check("This is a clear Urdu or English sentence."),false);
 assert.equal(check(""),true);
});

test("local transcription filter rejects repeated characters, phrases and words",()=>{
 const check=loadHallucinationFilter();
 assert.equal(check("aaaaaa"),true);
 assert.equal(check("echoechoechoecho"),true);
 assert.equal(check("hello hello hello hello hello hello"),true);
});

function loadAttachmentMime(){
 const source=fs.readFileSync(path.join(__dirname,"..","voice-input.js"),"utf8");
 const start=source.indexOf("const normalizeAttachmentMime=file=>");
 const end=source.indexOf("\n  const chooseFiles=",start);
 assert.ok(start>=0&&end>start,"chat attachment MIME normalizer is present");
 return vm.runInNewContext(source.slice(start,end).replace(/^\\s*const /,"const ")+";normalizeAttachmentMime;",{});
}

test("chat attachment picker detects supported extensions when the browser MIME is empty or generic",()=>{
 const normalize=loadAttachmentMime();
 for(const [name,expected] of [
  ["worksheet.pdf","application/pdf"],["notes.md","text/plain"],["photo.jpg","image/jpeg"],
  ["photo.heic","image/heic"],["lesson.mp3","audio/mpeg"],["lesson.wav","audio/wav"],
  ["lesson.m4a","audio/mp4"],["lesson.mp4","video/mp4"],["lesson.mov","video/mov"],["lesson.webm","video/webm"]
 ]){
  assert.equal(normalize({name,type:""}),expected,name);
  assert.equal(normalize({name,type:"application/octet-stream"}),expected,name+" generic MIME");
 }
});

test("chat attachment picker normalizes browser MIME aliases and rejects unknown extensions",()=>{
 const normalize=loadAttachmentMime();
 assert.equal(normalize({name:"clip.mov",type:"video/quicktime"}),"video/mov");
 assert.equal(normalize({name:"audio.wav",type:"audio/x-wav"}),"audio/wav");
 assert.equal(normalize({name:"unknown.bin",type:"application/octet-stream"}),"");
});
