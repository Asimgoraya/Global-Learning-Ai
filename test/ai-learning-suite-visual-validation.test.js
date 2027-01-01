"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");

function loadValidator(){
 const source=fs.readFileSync(path.join(__dirname,"..","ai-learning-suite.js"),"utf8");
 const start=source.indexOf("function isValidVisualLessonBrief(brief){");
 const end=source.indexOf("function buildVisualLessonMarkdown",start);
 assert.ok(start>=0&&end>start,"visual lesson validator is present");
 return vm.runInNewContext(source.slice(start,end)+"isValidVisualLessonBrief;",{});
}
function validBrief(){
 return {objective:"Explain the water cycle",keyConcept:"Evaporation and condensation",imagePrompt:"A clear diagram",styleGuide:"High contrast",negativePrompt:"No logos",reviewChecklist:["Check factual accuracy"],scenes:Array.from({length:6},(_,i)=>({number:i+1,duration:"5 seconds",visual:"Scene "+(i+1),narration:"Narration "+(i+1),caption:"Caption "+(i+1),transition:"Fade"}))};
}

test("visual lesson validator accepts a complete six-scene storyboard",()=>{
 assert.equal(loadValidator()(validBrief()),true);
});

test("visual lesson validator rejects missing fields, malformed scenes and invalid scene order",()=>{
 const validate=loadValidator();
 const missing=validBrief();missing.scenes[2].narration="";assert.equal(validate(missing),false);
 const wrongOrder=validBrief();wrongOrder.scenes[3].number=6;assert.equal(validate(wrongOrder),false);
 const noChecklist=validBrief();noChecklist.reviewChecklist=[null];assert.equal(validate(noChecklist),false);
 const fiveScenes=validBrief();fiveScenes.scenes.pop();assert.equal(validate(fiveScenes),false);
 const emptyObjective=validBrief();emptyObjective.objective="  ";assert.equal(validate(emptyObjective),false);
});
