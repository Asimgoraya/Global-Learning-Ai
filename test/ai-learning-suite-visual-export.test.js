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
 assert.match(client,/link\.download="global-learning-ai-visual-lesson\.md"/);
 assert.match(client,/actions\.replaceChildren\(pack,htmlPack\)/);
 assert.match(client,/global-learning-ai-visual-lesson\.html/);
});

function loadHtmlBuilder(){
 const source=fs.readFileSync(path.join(__dirname,"..","ai-learning-suite.js"),"utf8");
 const start=source.indexOf("function escapeVisualLessonHtml(value){");
 const end=source.indexOf('$("image-run").addEventListener("click",async()=>{',start);
 assert.ok(start>=0&&end>start,"offline visual lesson HTML builder is present");
 return vm.runInNewContext(source.slice(start,end)+"buildVisualLessonHtml;",{});
}

test("visual lesson HTML export is standalone, responsive and preserves Urdu direction",()=>{
 const build=loadHtmlBuilder();
 const brief={objective:"Explain <water> & cycles",keyConcept:"Water cycle",imagePrompt:"A labelled diagram",scenes:Array.from({length:6},(_,i)=>({number:i+1,duration:"5 seconds",visual:"Scene "+(i+1),narration:"Narration "+(i+1),caption:"Caption "+(i+1),transition:"Fade"})),styleGuide:"High contrast",negativePrompt:"No logos",reviewChecklist:["Check accuracy"],assumptions:"Age 10"};
 const html=build(brief,"ur");
 assert.match(html,/<html lang="ur" dir="rtl">/);
 assert.match(html,/Explain &lt;water&gt; &amp; cycles/);
 assert.match(html,/viewport/);
 assert.match(html,/overflow-x:auto/);
 assert.equal((html.match(/<tr>/g)||[]).length,7);
 assert.match(html,/<title>Global Learning AI — Visual Lesson<\/title>/);
});

test("visual lesson HTML export escapes untrusted storyboard text",()=>{
 const build=loadHtmlBuilder();
 const brief={objective:"<script>alert(1)</script>",keyConcept:"Key",imagePrompt:"Prompt",scenes:[{number:1,duration:"5 sec",visual:"<img src=x onerror=alert(1)>",narration:"Say & explain",caption:"A",transition:"Fade"}],styleGuide:"Style",negativePrompt:"None",reviewChecklist:["<b>Review</b>"]};
 const html=build(brief,"English");
 assert.doesNotMatch(html,/<script>|<img |<b>/);
 assert.match(html,/&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
 assert.match(html,/&lt;img src=x onerror=alert\(1\)&gt;/);
 assert.match(html,/&lt;b&gt;Review&lt;\/b&gt;/);
});
