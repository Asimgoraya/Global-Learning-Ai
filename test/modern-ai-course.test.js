'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const {PUBLIC_PAGES}=require('../scripts/build-public');
const root=path.join(__dirname,'..');const read=f=>fs.readFileSync(path.join(root,f),'utf8');
test('Modern AI course publishes six practical bilingual lessons and tracks them',()=>{
 const tracker=read('learning-progress.js'),migration=read('supabase/migrations/20261228045140_add_modern_ai_course_lessons.sql'),education=read('education.html');
 for(let i=1;i<=6;i++){const file='Modern-AI-Lesson'+i+'.html',id='modern-ai-lesson'+i;assert.ok(PUBLIC_PAGES.includes(file));assert.ok(tracker.includes('"'+file+'": { id: "'+id+'"'));assert.ok(migration.includes("'"+id+"'"));const html=read(file);assert.match(html,/data-gla-language/);assert.match(html,/learning-progress\.js\?v=20261229-wrap-mount-fix/);assert.match(html,/Practical exercise/);assert.match(html,/Safety reminder/);assert.match(html,/lang="ur" dir="rtl"/);}
 assert.match(education,/edu\.modernAI/);assert.match(tracker,/key: "progress\.course\.modernAI", total: 6/);assert.match(tracker,/total: 39/);
 const en=JSON.parse(read('locales/en.json')).messages,ur=JSON.parse(read('locales/ur.json')).messages;
 for(const key of ['edu.modernAI','edu.modernAIDesc',...Array.from({length:6},(_,i)=>'edu.lesson.modernAI'+(i+1)),'progress.course.modernAI'])assert.ok(en[key]&&ur[key],key+' is present in English and Urdu');
});
