"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");

function loadBuilder(){
 const source=fs.readFileSync(path.join(__dirname,"..","ai-learning-suite.js"),"utf8");
 const start=source.indexOf("function buildVisualLessonMarkdown(brief){");
 const end=source.indexOf('$("image-run").addEventListener("click",async()=>{',start);
 assert.ok(start>=0&&end>start,"visual lesson Markdown builder is present");
 return vm.runInNewContext(source.slice(start,end)+"buildVisualLessonMarkdown;",{});
}

test("visual lesson export contains the objective, prompt, six storyboard scenes and review checklist",()=>{
 const build=loadBuilder();
 const brief={objective:"Explain the water cycle",keyConcept:"Evaporation and condensation",imagePrompt:"A clear labelled diagram",scenes:Array.from({length:6},(_,i)=>({number:i+1,duration:"5 seconds",visual:"Scene "+(i+1),narration:"Narration "+(i+1),caption:"Caption "+(i+1),transition:"Fade"})),styleGuide:"High contrast",negativePrompt:"No logos",reviewChecklist:["Check science accuracy","Check readable labels"],assumptions:"Age 10"};
 const md=build(brief);
 assert.match(md,/## Learning objective\nExplain the water cycle/);
 assert.match(md,/## Still-image prompt\nA clear labelled diagram/);
 assert.equal((md.match(/\| Scene \|/g)||[]).length,1);
 for(let i=1;i<=6;i++)assert.ok(md.includes("Scene "+i));
 assert.ok(md.includes("- Check science accuracy"));
 assert.match(md,/## Assumptions\nAge 10/);
});

test("visual lesson export escapes Markdown table separators and normalizes line breaks",()=>{
 const build=loadBuilder();
 const brief={objective:"One objective",keyConcept:"Key",imagePrompt:"Prompt",scenes:[{number:1,duration:"5 sec",visual:"left | right",narration:"line one\nline two",caption:"A | B",transition:"Fade"}],styleGuide:"Style",negativePrompt:"None",reviewChecklist:[]};
 const md=build(brief);
 assert.ok(md.includes("left \\| right"));
 assert.ok(md.includes("line one line two"));
 assert.ok(md.includes("A \\| B"));
});


test("visual lesson export has a visible action container wired to the download button",()=>{
 const root=path.join(__dirname,"..");
 const page=fs.readFileSync(path.join(root,"ai-learning-suite.html"),"utf8");
 const client=fs.readFileSync(path.join(root,"ai-learning-suite.js"),"utf8");
 assert.match(page,/id="image-output-actions"/);
 assert.match(client,/const actions=\$\("image-output-actions"\)/);
 assert.match(client,/pack\.download="global-learning-ai-visual-lesson\.md"/);
 assert.match(client,/actions\.replaceChildren\(pack\)/);
});
