'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const lessons = [
  'Modern-AI-Lesson1.html','Modern-AI-Lesson2.html','Modern-AI-Lesson3.html',
  'Modern-AI-Lesson4.html','Modern-AI-Lesson5.html','Modern-AI-Lesson6.html',
  'English-Lesson1.html','English-Lesson2.html','English-Lesson3.html',
  'Digital-Lesson1.html','Digital-Lesson2.html','Digital-Lesson3.html',
  'Python-Lesson1.html','Python-Lesson2.html','Python-Lesson3.html',
  'Cybersecurity-Lesson1.html','Cybersecurity-Lesson2.html','Cybersecurity-Lesson3.html',
  'Data-Literacy-Lesson1.html','Data-Literacy-Lesson2.html','Data-Literacy-Lesson3.html'
];
const workbooks = [
  'practice/modern-ai-practice.html','practice/english-practice.html',
  'practice/digital-skills-practice.html','practice/python-practice.html',
  'practice/cybersecurity-practice.html','practice/data-literacy-practice.html'
];

test('all 21 new lessons load the shared practice-workbook linker', () => {
  for (const file of lessons) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    assert.match(html, /lesson-i18n\.js/, file + ' loads lesson-i18n.js');
  }
  const script = fs.readFileSync(path.join(root, 'lesson-i18n.js'), 'utf8');
  for (const file of lessons) assert.ok(script.includes('"' + file + '"'), file + ' is mapped to a practice workbook');
  assert.match(script, /gla-practice-workbook-link/);
});

test('each course practice workbook has editable work and downloadable examples', () => {
  for (const file of workbooks) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    assert.match(html, /downloadExample/ , file + ' has an example download action');
    assert.match(html, /saveFile\(/, file + ' has a file download helper');
    assert.match(html, /id="work"/, file + ' has an editable practice area');
    assert.match(html, /my-practice-work\.txt/, file + ' can save student work');
    assert.match(html, /URL\.createObjectURL/, file + ' creates browser-downloadable files');
  }
});

test('Python and Data Literacy workbooks include usable starter examples', () => {
  const python = fs.readFileSync(path.join(root, 'practice/python-practice.html'), 'utf8');
  const data = fs.readFileSync(path.join(root, 'practice/data-literacy-practice.html'), 'utf8');
  assert.match(python, /print\('Hello, learner!'\)/);
  assert.match(python, /for subject in/);
  assert.match(data, /Student,Hours/);
  assert.match(data, /AVERAGE|average|total/i);
});
