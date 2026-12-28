'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
test('password recovery pages are public, localized, and use the shared single Supabase client',()=>{
 const build=read('scripts/build-public.js');
 assert.match(build,/"forgot-password\.html"/);
 assert.match(build,/"reset-password\.html"/);
 for(const file of ['forgot-password.html','reset-password.html']){
  const html=read(file);
  assert.match(html,/name="viewport"/);
  assert.match(html,/href="i18n\.css"/);
  assert.match(html,/src="i18n\.js"/);
  assert.match(html,/data-gla-language/);
  assert.match(html,/<script src="gla-public-config\.js"><\/script><script src="auth-client\.js"><\/script><script src="auth\.js"><\/script>/);
 }
 assert.match(read('login.html'),/href="forgot-password\.html"/);
});
test('password recovery uses email enumeration-safe responses and verified recovery sessions',()=>{
 const auth=read('auth.js');
 assert.match(auth,/resetPasswordForEmail\(email,\s*\{\s*redirectTo\s*\}\)/);
 assert.match(auth,/new URL\("reset-password\.html"/);
 assert.match(auth,/getSession\(\)/);
 assert.match(auth,/updateUser\(\{ password \}\)/);
 assert.match(auth,/password !== confirm/);
 assert.match(auth,/If an account matches that email/);
});
test('English and Urdu have password recovery messages',()=>{
 for(const code of ['en','ur']){
  const messages=JSON.parse(read('locales/'+code+'.json')).messages;
  for(const key of ['login.forgotPassword','recovery.forgotHeading','recovery.submit','recovery.resetHeading','recovery.newPassword','recovery.confirmPassword','recovery.save','recovery.expired','recovery.updated'])assert.ok(messages[key],code+': '+key);
 }
});
