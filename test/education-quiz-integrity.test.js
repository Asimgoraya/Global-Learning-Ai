'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const root=path.join(__dirname,'..');const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const scoredLessons=[['Computer-Lesson2.html','computer-lesson2'],['Computer-Lesson3.html','computer-lesson3'],['Digital-Lesson1.html','digital-lesson1'],['Digital-Lesson2.html','digital-lesson2'],['Digital-Lesson3.html','digital-lesson3'],['English-Lesson1.html','english-lesson1'],['English-Lesson2.html','english-lesson2'],['English-Lesson3.html','english-lesson3'],['lesson1.html','lesson1'],['Lesson2.html','lesson2'],['Lesson3.html','lesson3'],...Array.from({length:6},(_,i)=>['Modern-AI-Lesson'+(i+1)+'.html','modern-ai-lesson'+(i+1)])];
test('every scored lesson has one complete three-question quiz wired to the secure submit handler',()=>{
 const backend=read('netlify/functions/leaderboard.js'),submit=read('quiz-submit.js');
 const backendIds=[...backend.matchAll(/'((?:computer|digital|english)-lesson[1-3]|lesson[1-3]|modern-ai-lesson[1-6])'/g)].map(m=>m[1]);
 assert.deepEqual([...new Set(backendIds)].sort(),scoredLessons.map(x=>x[1]).sort());
 assert.match(backend,/gla_submit_quiz_attempt/);assert.match(backend,/gla_get_leaderboard/);
 assert.match(submit,/window\.glaAuth\.client\.auth\.getSession\(\)/);
 assert.match(submit,/Authorization:\s*'Bearer '\s*\+\s*sessionResult\.data\.session\.access_token/);
 assert.match(submit,/answers:\s*selected\.map\(value\s*=>\s*Number\(value\.value\)\)/);
 for(const [file,id] of scoredLessons){const html=read(file);const forms=[...html.matchAll(/<form\b[^>]*id="gla-quiz"[^>]*>([\s\S]*?)<\/form>/gi)];assert.equal(forms.length,1,file+' has one quiz');assert.match(forms[0][0],new RegExp('data-quiz-id="'+id+'"'));assert.ok(html.includes('src="quiz-submit.js"')||html.includes('src="quiz-submit.js?'));const groups=[...forms[0][1].matchAll(/<fieldset\b[^>]*>([\s\S]*?)<\/fieldset>/gi)];assert.equal(groups.length,3);groups.forEach((g,i)=>{const radios=[...g[1].matchAll(/<input\b[^>]*type="radio"[^>]*name="(gla-q[0-2])"[^>]*value="[0-2]"[^>]*>/gi)];assert.equal(radios.length,3);assert.ok(radios.every(r=>r[1]==='gla-q'+i));assert.equal(new Set(radios.map(r=>r[0].match(/value="([0-2])"/)[1])).size,3);});}
});
test('Computer Basics Lesson 1 remains an unscored introductory lesson',()=>{const h=read('Computer-Lesson1.html');assert.doesNotMatch(h,/id="gla-quiz"/);assert.doesNotMatch(h,/src="quiz-submit\.js"/);});
