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
 assert.match(client,/row\.nickname/);
 assert.match(client,/row\.total_score/);
 assert.doesNotMatch(client,/row\.email|row\.user_id|row\.full_name/);
});
