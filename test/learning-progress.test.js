'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const lessons = [
  ['Modern-AI-Lesson1.html', 'modern-ai-lesson1'],
  ['Modern-AI-Lesson2.html', 'modern-ai-lesson2'],
  ['Modern-AI-Lesson3.html', 'modern-ai-lesson3'],
  ['Modern-AI-Lesson4.html', 'modern-ai-lesson4'],
  ['Modern-AI-Lesson5.html', 'modern-ai-lesson5'],
  ['Modern-AI-Lesson6.html', 'modern-ai-lesson6'],
  ['Python-Lesson1.html', 'python-lesson1'],
  ['Python-Lesson2.html', 'python-lesson2'],
  ['Python-Lesson3.html', 'python-lesson3'],
  ['Python-Lesson4.html', 'python-lesson4'],
  ['Python-Lesson5.html', 'python-lesson5'],
  ['Python-Lesson6.html', 'python-lesson6'],
  ['Cybersecurity-Lesson1.html', 'cybersecurity-lesson1'],
  ['Cybersecurity-Lesson2.html', 'cybersecurity-lesson2'],
  ['Cybersecurity-Lesson3.html', 'cybersecurity-lesson3'],
  ['Data-Literacy-Lesson1.html', 'data-literacy-lesson1'],
  ['Data-Literacy-Lesson2.html', 'data-literacy-lesson2'],
  ['Data-Literacy-Lesson3.html', 'data-literacy-lesson3'],
  ['Computer-Lesson1.html', 'computer-lesson1'],
  ['Computer-Lesson2.html', 'computer-lesson2'],
  ['Computer-Lesson3.html', 'computer-lesson3'],
  ['lesson1.html', 'ai-lesson1'],
  ['Lesson2.html', 'ai-lesson2'],
  ['Lesson3.html', 'ai-lesson3'],
  ['English-Lesson1.html', 'english-lesson1'],
  ['English-Lesson2.html', 'english-lesson2'],
  ['English-Lesson3.html', 'english-lesson3'],
  ['Digital-Lesson1.html', 'digital-lesson1'],
  ['Digital-Lesson2.html', 'digital-lesson2'],
  ['Digital-Lesson3.html', 'digital-lesson3'],
  ['Web-Development-Lesson1.html', 'web-development-lesson1'],
  ['Web-Development-Lesson2.html', 'web-development-lesson2'],
  ['Web-Development-Lesson3.html', 'web-development-lesson3'],
  ['Freelancing-Lesson1.html', 'freelancing-lesson1'],
  ['Freelancing-Lesson2.html', 'freelancing-lesson2'],
  ['Freelancing-Lesson3.html', 'freelancing-lesson3'],
  ['Digital-Marketing-Lesson1.html', 'digital-marketing-lesson1'],
  ['Digital-Marketing-Lesson2.html', 'digital-marketing-lesson2'],
  ['Digital-Marketing-Lesson3.html', 'digital-marketing-lesson3']
];

test('all thirty-nine lesson pages map to the same allowlisted progress IDs and load the shared tracker', () => {
  const script = read('learning-progress.js');
  const migration = read('supabase/migrations/20261228033342_create_student_lesson_progress.sql') + read('supabase/migrations/20261228045140_add_modern_ai_course_lessons.sql') + read('supabase/migrations/20270102090000_add_python_lesson_progress.sql') + read('supabase/migrations/20270102090700_add_python_lesson4_progress.sql') + read('supabase/migrations/20270102090900_add_python_lesson5_progress.sql') + read('supabase/migrations/20270102091100_add_python_lesson6_progress.sql') + read('supabase/migrations/20270102091300_add_free_course_progress.sql') + read('supabase/migrations/20270102090200_add_cybersecurity_lesson_progress.sql') + read('supabase/migrations/20270102090400_add_data_literacy_lesson_progress.sql');
  const scriptIds = [...script.matchAll(/id: "(computer|ai|english|digital|modern-ai|python|cybersecurity|data-literacy|web-development|freelancing|digital-marketing)-lesson[1-6]"/g)].map((match) => match[0].match(/"(.*?)"/)[1]);
  const migrationIds = [...migration.matchAll(/'(computer|ai|english|digital|modern-ai|python|cybersecurity|data-literacy|web-development|freelancing|digital-marketing)-lesson[1-6]'/g)].map((match) => match[0].slice(1, -1));
  assert.deepEqual([...new Set(scriptIds)].sort(), lessons.map((item) => item[1]).sort());
  assert.deepEqual([...new Set(migrationIds)].sort(), lessons.map((item) => item[1]).sort());
  for (const [page] of lessons) {
    const html = read(page);
    assert.match(html, /src="learning-progress\.js(?:\?[^"]*)?"/, page + ' loads progress tracking');
    assert.match(html, /src="auth-client\.js"/, page + ' loads the shared auth client');
  }
});

test('lesson progress resolves Netlify clean URLs as well as .html paths', () => {
  const script = read('learning-progress.js');
  assert.ok(script.includes('Object.entries(LESSONS).find'));
  assert.ok(script.includes('filename.toLowerCase().replace(/\\.html$/i, "") === page'));
  const mappedPages = script.split("\n")
    .filter((line) => line.includes('.html": { id:'))
    .map((line) => line.trim().split('"')[1]);
  assert.equal(mappedPages.length, 39);
  for (const filename of mappedPages) {
    const cleanUrl = filename.slice(0, -5).toLowerCase();
    const resolved = mappedPages.find((candidate) =>
      candidate.slice(0, -5).toLowerCase() === cleanUrl
    );
    assert.equal(resolved, filename, cleanUrl + ' clean URL resolves to ' + filename);
  }
});

test('lesson progress is private to the signed-in owner and only exposes required operations', () => {
  const migration = read('supabase/migrations/20261228033342_create_student_lesson_progress.sql');
  assert.match(migration, /ENABLE ROW LEVEL SECURITY/i);
  assert.match(migration, /GRANT SELECT, INSERT, DELETE ON TABLE public\.student_lesson_progress TO authenticated/i);
  assert.match(migration, /FOR SELECT TO authenticated\s+USING \(\(SELECT auth\.uid\(\)\) = user_id\)/i);
  assert.match(migration, /FOR INSERT TO authenticated\s+WITH CHECK \(\(SELECT auth\.uid\(\)\) = user_id\)/i);
  assert.match(migration, /FOR DELETE TO authenticated\s+USING \(\(SELECT auth\.uid\(\)\) = user_id\)/i);
  assert.match(migration, /user_id uuid NOT NULL DEFAULT auth\.uid\(\)/i);
  assert.match(migration, /PRIMARY KEY \(user_id, lesson_id\)/i);
  assert.match(migration, /REVOKE ALL ON TABLE public\.student_lesson_progress FROM PUBLIC, anon, authenticated/i);
  assert.doesNotMatch(migration, /service_role/i);
});

test('progress tracker mounts on the actual .wrap container used by the six Modern AI lesson pages', () => {
  const script = read('learning-progress.js');
  assert.match(script, /document\.querySelector\("\.wrap"\)/, 'tracker supports the real lesson wrapper');
  assert.match(script, /hero\.insertAdjacentElement\("afterend", card\)/, 'progress controls appear after the hero, not inside its heading');
});

test('browser tracker never accepts or sends a client-selected user ID', () => {
  const script = read('learning-progress.js');
  assert.match(script, /auth\.getSession\(\)/);
  assert.match(script, /\.insert\(\{ lesson_id: lesson\.id \}\)/);
  assert.match(script, /\.delete\(\)\.eq\("lesson_id", lesson\.id\)/);
  assert.match(script, /\.select\("lesson_id,completed_at"\)/);
  assert.doesNotMatch(script, /insert\(\{[^}]*user_id/i);
  assert.doesNotMatch(script, /service_role|SUPABASE_SERVICE_ROLE/i);
});

test('dashboard displays eleven course completion bars and an overall thirty-nine-lesson summary', () => {
  const dashboard = read('dashboard.html');
  const script = read('learning-progress.js');
  assert.match(dashboard, /id="learningProgress"/);
  assert.match(dashboard, /id="learningProgressCourses"/);
  assert.match(dashboard, /src="learning-progress\.js"/);
  for (const course of ['computer', 'ai', 'english', 'digital', 'modern-ai', 'python', 'cybersecurity', 'data-literacy', 'web-development', 'freelancing', 'digital-marketing']) {
    assert.match(script, new RegExp('id: "' + course + '"'));
  }
  assert.match(script, /total: 39/);
  assert.match(script, /Math\.round\(\(count \/ course\.total\) \* 100\)/);
  assert.match(script, /el\("progress"/);
});

test('English and Urdu have complete progress UI translations', () => {
  const en = JSON.parse(read('locales/en.json')).messages;
  const ur = JSON.parse(read('locales/ur.json')).messages;
  const keys = [
    'progress.title','progress.lessonTitle','progress.loading','progress.markComplete',
    'progress.markIncomplete','progress.completed','progress.notCompleted','progress.signIn',
    'progress.signedOut','progress.accountsUnavailable','progress.saving','progress.saved',
    'progress.removed','progress.loadError','progress.saveError','progress.dashboardIntro',
    'progress.totalSummary','progress.courseSummary','progress.course.computer',
    'progress.course.ai','progress.course.english','progress.course.digital','progress.course.modernAI','progress.course.python','progress.course.cybersecurity','progress.course.dataLiteracy','progress.course.webDevelopment','progress.course.freelancing','progress.course.digitalMarketing'
  ];
  for (const key of keys) {
    assert.equal(typeof en[key], 'string', 'English source has ' + key);
    assert.equal(typeof ur[key], 'string', 'Urdu catalog has ' + key);
    assert.ok(en[key].trim() && ur[key].trim(), key + ' is not blank');
  }
});


test('all thirty-nine lesson pages show a static bilingual progress fallback and cache-bust the tracker', () => {
  for (const [page] of lessons) {
    const html = read(page);
    assert.match(html, /id="gla-progress-fallback"/, page + ' includes visible fallback');
    assert.match(html, /Checking your account and saved progress/, page + " shows neutral loading state");
    assert.match(html, /gla-progress-fallback-status/, page + " has a readable failure status");
    assert.match(html, page.startsWith("Modern-AI-") ? /learning-progress\.js\?v=20261229-wrap-mount-fix/ : page.startsWith("Python-") ? /learning-progress\.js\?v=20270102-python/ : page.startsWith("Cybersecurity-") ? /learning-progress\.js\?v=20270102-cyber/ : page.startsWith("Data-Literacy-") ? /learning-progress\.js\?v=20270102-data-literacy/ : (page.startsWith("Web-Development-") || page.startsWith("Freelancing-") || page.startsWith("Digital-Marketing-")) ? /learning-progress\.js\?v=20270102-freecourses/ : /learning-progress\.js\?v=20261228-progress-timeout2/, page + " refreshes cached tracker script");
  }
  const script = read('learning-progress.js');
  assert.doesNotMatch(script, /await window\.glaI18n\.ready/);
  assert.match(script, /const withTimeout =/);
  assert.match(script, /Account check/);
  assert.doesNotMatch(script, /await supabase\.auth\.getSession\(\)/, "all session checks have a timeout");
  assert.match(script, /Dashboard progress load/);
  assert.match(script, /getElementById\("gla-progress-fallback"\)/);
  assert.match(script, /fallback\.remove\(\)/);
});
