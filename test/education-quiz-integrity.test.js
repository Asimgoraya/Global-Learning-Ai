'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const scoredLessons = [
  ['Computer-Lesson2.html', 'computer-lesson2'],
  ['Computer-Lesson3.html', 'computer-lesson3'],
  ['Digital-Lesson1.html', 'digital-lesson1'],
  ['Digital-Lesson2.html', 'digital-lesson2'],
  ['Digital-Lesson3.html', 'digital-lesson3'],
  ['English-Lesson1.html', 'english-lesson1'],
  ['English-Lesson2.html', 'english-lesson2'],
  ['English-Lesson3.html', 'english-lesson3'],
  ['lesson1.html', 'lesson1'],
  ['Lesson2.html', 'lesson2'],
  ['Lesson3.html', 'lesson3'],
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

test('every scored lesson has one complete three-question quiz wired to the secure submit handler', () => {
  const migration = fs.readFileSync(path.join(root, 'supabase/migrations/20261228011059_create_gla_quiz_leaderboard.sql'), 'utf8') + fs.readFileSync(path.join(root, 'supabase/migrations/20261228055804_add_modern_ai_quizzes.sql'), 'utf8') + fs.readFileSync(path.join(root, 'supabase/migrations/20270102090100_add_python_quizzes.sql'), 'utf8') + fs.readFileSync(path.join(root, 'supabase/migrations/20270102090600_add_python_lesson4_quiz.sql'), 'utf8') + fs.readFileSync(path.join(root, 'supabase/migrations/20270102090800_add_python_lesson5_quiz.sql'), 'utf8') + fs.readFileSync(path.join(root, 'supabase/migrations/20270102091000_add_python_lesson6_quiz.sql'), 'utf8') + fs.readFileSync(path.join(root, 'supabase/migrations/20270102091200_add_free_course_quizzes.sql'), 'utf8') + fs.readFileSync(path.join(root, 'supabase/migrations/20270102090300_add_cybersecurity_quizzes.sql'), 'utf8') + fs.readFileSync(path.join(root, 'supabase/migrations/20270102090500_add_data_literacy_quizzes.sql'), 'utf8');
  const backend = fs.readFileSync(path.join(root, 'netlify/functions/leaderboard.js'), 'utf8');
  const submit = fs.readFileSync(path.join(root, 'quiz-submit.js'), 'utf8');
  const migrationIds = [...migration.matchAll(/WHEN '([^']+)' THEN ARRAY\[([0-2],[0-2],[0-2])\]/g)].map((m) => m[1]);
  const backendIds = [...backend.matchAll(/'((?:computer|digital|english|python|cybersecurity|data-literacy|web-development|freelancing|digital-marketing)-lesson[1-6]|lesson[1-3]|modern-ai-lesson[1-6])'/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(migrationIds)].sort(), scoredLessons.map((x) => x[1]).sort(), 'database answer keys cover exactly the scored lessons');
  assert.deepEqual([...new Set(backendIds)].sort(), scoredLessons.map((x) => x[1]).sort(), 'server accepts exactly the scored lessons');
  assert.match(submit, /window\.glaAuth\.client\.auth\.getSession\(\)/);
  assert.match(submit, /Authorization:\s*'Bearer '\s*\+\s*sessionResult\.data\.session\.access_token/);
  assert.match(submit, /answers:\s*selected\.map\(value\s*=>\s*Number\(value\.value\)\)/);

  for (const [file, quizId] of scoredLessons) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    const forms = [...html.matchAll(/<form\b[^>]*id="gla-quiz"[^>]*>([\s\S]*?)<\/form>/gi)];
    assert.equal(forms.length, 1, file + ' has exactly one interactive quiz');
    assert.match(forms[0][0], new RegExp('data-quiz-id="' + quizId + '"'), file + ' quiz ID matches its lesson');
    assert.ok(html.includes('src="quiz-submit.js"') || html.includes('src="quiz-submit.js?'), file + " loads the shared submit handler");
    const groups = [...forms[0][1].matchAll(/<fieldset\b[^>]*>([\s\S]*?)<\/fieldset>/gi)];
    assert.equal(groups.length, 3, file + ' has exactly three questions');
    groups.forEach((group, index) => {
      const radios = [...group[1].matchAll(/<input\b[^>]*type="radio"[^>]*name="(gla-q[0-2])"[^>]*value="[0-2]"[^>]*>/gi)];
      assert.equal(radios.length, 3, file + ' question ' + (index + 1) + ' has three answer choices');
      assert.ok(radios.every((radio) => radio[1] === 'gla-q' + index), file + ' question names are sequential');
      assert.equal(new Set(radios.map((radio) => radio[0].match(/value="([0-2])"/)[1])).size, 3, file + ' answer values are unique');
    });
  }
});

test('Computer Basics Lesson 1 remains an unscored introductory lesson', () => {
  const html = fs.readFileSync(path.join(root, 'Computer-Lesson1.html'), 'utf8');
  assert.doesNotMatch(html, /id="gla-quiz"/);
  assert.doesNotMatch(html, /src="quiz-submit\.js"/);
});
