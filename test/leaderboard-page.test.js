"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

test("public leaderboard page exposes the privacy-first profile and ranking controls",()=>{
 const root=path.join(__dirname,"..");
 const page=fs.readFileSync(path.join(root,"leaderboard.html"),"utf8");
 const client=fs.readFileSync(path.join(root,"leaderboard-client.js"),"utf8");
 for(const id of ["leaderboardStatus","leaderboardList","leaderboardProfileForm","leaderboardNickname","leaderboardEnabled","leaderboardSignIn"]){
  assert.match(page,new RegExp('id="'+id+'"'),"leaderboard page includes "+id);
 }
 assert.match(page,/leaderboard-client\.js/);
 assert.match(page,/leaderboard\.privacy/);
 assert.match(page,/leaderboard\.optIn/);
 assert.match(client,/\.netlify\/functions\/leaderboard/);
 assert.match(page,/<form id="leaderboardProfileForm" hidden>/);
 assert.match(client,/if\(session\)\{form\.hidden=false/);
 assert.match(client,/else\{form\.hidden=true/);
 assert.match(client,/profile/);
 assert.match(client,/const item=document\.createElement\([\x27\"]li[\x27\"]\);item\.className=[\x27\"]leaderboard-empty[\x27\"]/);
 assert.match(client,/Bearer /);
});

test("leaderboard page never asks for or renders an email or real account identifier",()=>{
 const page=fs.readFileSync(path.join(__dirname,"..","leaderboard.html"),"utf8");
 const client=fs.readFileSync(path.join(__dirname,"..","leaderboard-client.js"),"utf8");
 assert.doesNotMatch(page,/type="email"|name="email"|id="accountEmail"/i);
 assert.ok(client.includes("row.nickname"));
 assert.ok(client.includes("row.total_score"));
 assert.ok(!/row\.(?:email|user_id|full_name)/.test(client));
});

test("every lesson quiz is wired to the server scorer with three validated questions",()=>{
 const root=path.join(__dirname,"..");
 const backend=fs.readFileSync(path.join(root,"netlify/functions/leaderboard.js"),"utf8");
 const baseMigration=fs.readFileSync(path.join(root,"supabase/migrations/20261228011059_create_gla_quiz_leaderboard.sql"),"utf8");
 const modernMigration=fs.readFileSync(path.join(root,"supabase/migrations/20261228055804_add_modern_ai_quizzes.sql"),"utf8");
 const pythonMigration=fs.readFileSync(path.join(root,"supabase/migrations/20270102090100_add_python_quizzes.sql"),"utf8");
 const cyberMigration=fs.readFileSync(path.join(root,"supabase/migrations/20270102090300_add_cybersecurity_quizzes.sql"),"utf8");
 const dataMigration=fs.readFileSync(path.join(root,"supabase/migrations/20270102090500_add_data_literacy_quizzes.sql"),"utf8");
 const pythonLesson5Migration=fs.readFileSync(path.join(root,"supabase/migrations/20270102090800_add_python_lesson5_quiz.sql"),"utf8");
 const pythonLesson6Migration=fs.readFileSync(path.join(root,"supabase/migrations/20270102091000_add_python_lesson6_quiz.sql"),"utf8");
 const freeCoursesMigration=fs.readFileSync(path.join(root,"supabase/migrations/20270102091200_add_free_course_quizzes.sql"),"utf8");
 const scorer=baseMigration+"\n"+modernMigration+"\n"+pythonMigration+"\n"+pythonLesson5Migration+"\n"+pythonLesson6Migration+"\n"+freeCoursesMigration+"\n"+cyberMigration+"\n"+dataMigration;
 const allowedBlock=(backend.match(/const ids=\[([^\]]+)\]/)||[])[1];
 assert.ok(allowedBlock,"server quiz allowlist exists");
 const allowed=new Set([...allowedBlock.matchAll(/'([^']+)'/g)].map(match=>match[1]));
 const pages=fs.readdirSync(root).filter(name=>name.endsWith(".html"));
 const quizPages=pages.map(name=>({name,html:fs.readFileSync(path.join(root,name),"utf8")})).filter(item=>/id="gla-quiz"/.test(item.html));
 assert.equal(quizPages.length,38,"all 38 lesson quizzes are included");
 const seen=new Set();
 for(const {name,html} of quizPages){
  const id=(html.match(/data-quiz-id="([^"]+)"/)||[])[1];
  assert.ok(id,name+" declares a quiz id");
  assert.ok(!seen.has(id),name+" uses a unique quiz id");
  seen.add(id);
  assert.ok(allowed.has(id),name+" is accepted by the server");
  assert.match(scorer,new RegExp("WHEN '"+id+"' THEN ARRAY\\[[0-2],[0-2],[0-2]\\]"),name+" has a server-side answer key");
  for(let question=0;question<3;question++){
   const values=[...html.matchAll(new RegExp('name="gla-q'+question+'" value="([0-2])"','g'))].map(match=>Number(match[1]));
   assert.deepEqual(values,[0,1,2],name+" question "+(question+1)+" has exactly three answer choices");
  }
 }
 assert.equal(seen.size,allowed.size,"the server allowlist contains no quiz that is missing a lesson page");
});

test("quiz submissions do not trust client-supplied scores or user identifiers",()=>{
 const root=path.join(__dirname,"..");
 const client=fs.readFileSync(path.join(root,"quiz-submit.js"),"utf8");
 const backend=fs.readFileSync(path.join(root,"netlify/functions/leaderboard.js"),"utf8");
 assert.match(client,/answers:\s*selected\.map/);
 const payload=(client.match(/body:\s*JSON\.stringify\(\{([\s\S]*?)\}\)/)||[])[1];
 assert.ok(payload,"quiz request payload exists");
 assert.doesNotMatch(payload,/\b(?:score|userId)\s*:/);
 assert.match(backend,/userId=await auth\(event,db\)/);
 assert.match(backend,/p_user_id:userId/);
 assert.match(backend,/p_answers:body\.answers/);
});
