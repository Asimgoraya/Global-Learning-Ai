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
