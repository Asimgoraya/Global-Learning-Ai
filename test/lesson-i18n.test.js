'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const lessonPages = [
  'Computer-Lesson1.html', 'Computer-Lesson2.html', 'Computer-Lesson3.html',
  'Digital-Lesson1.html', 'Digital-Lesson2.html', 'Digital-Lesson3.html',
  'English-Lesson1.html', 'English-Lesson2.html', 'English-Lesson3.html',
  'lesson1.html', 'Lesson2.html', 'Lesson3.html',
  'Modern-AI-Lesson1.html', 'Modern-AI-Lesson2.html', 'Modern-AI-Lesson3.html',
  'Modern-AI-Lesson4.html', 'Modern-AI-Lesson5.html', 'Modern-AI-Lesson6.html'
];

test('all standalone education lessons load the shared 35-language selector and lesson localization', () => {
  for (const file of lessonPages) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    assert.match(html, /href="i18n\.css"/, file + ' loads shared localization styles');
    assert.match(html, /src="i18n\.js"/, file + ' loads the shared language engine');
    assert.match(html, /src="lesson-i18n\.js"/, file + ' loads lesson translations');
    assert.match(html, /data-gla-language/, file + ' exposes the language selector');
  }
});

test('lesson localization script has valid syntax and Urdu translations for key lesson content', () => {
  const source = fs.readFileSync(path.join(root, 'lesson-i18n.js'), 'utf8');
  assert.doesNotThrow(() => new vm.Script(source, { filename: 'lesson-i18n.js' }));
  for (const phrase of [
    'What is the Internet?',
    '1. What is Graphic Design?',
    '1. What is Video Editing?',
    'What are AI Assistants?',
    'Lesson 1: What is Artificial Intelligence?',
    'Submit Test'
  ]) assert.ok(source.includes('"' + phrase + '"'), 'missing Urdu source mapping: ' + phrase);
  assert.match(source, /gla:languagechange|onChange/);
  assert.match(source, /MutationObserver/);
  assert.match(source, /data-gla-lesson-fallback/);
  assert.equal(source.includes('document.documentElement.setAttribute("dir"'), false);
});

test('Spanish translations cover all six Modern AI lessons while preserving explicit fallback markers', () => {
  const source = fs.readFileSync(path.join(root, 'lesson-i18n.js'), 'utf8');
  for (const phrase of [
    'Agentes de IA y flujos de trabajo basados en agentes',
    'IA multimodal: texto, imágenes, audio y vídeo',
    'Investigación con IA, investigación profunda y verificación de fuentes',
    'RAG: conversa con tus propios documentos',
    'Estudio de creación con IA: imágenes, vídeo y voz',
    'Crea flujos de trabajo, aplicaciones y automatizaciones con IA',
    'La generación aumentada por recuperación (RAG) busca en una colección de documentos fiables',
    'RAG · Recuperación · Fragmento · Índice · Respuesta fundamentada · Control de acceso',
    'Progreso de la lección /',
    'Un agente puede planificar un objetivo de varios pasos',
    'Los modelos multimodales combinan entradas',
    'Define la pregunta, el período, la región y el público',
    'La generación aumentada por recuperación (RAG)',
    'Una buena instrucción creativa describe el tema',
    'Un flujo de trabajo recibe una entrada',
    'Comprobación de conocimientos / سبق کا مختصر امتحان'
  ]) assert.ok(source.includes(phrase), 'missing Spanish lesson translation: ' + phrase);
  assert.match(source, /language === "es"/);
  assert.match(source, /titleSpanish/);
  assert.match(source, /data-gla-lesson-fallback/);
  assert.match(source, /Other selected languages intentionally keep English source text/);
});

test('Spanish quiz questions and answer choices are localized across all six Modern AI lessons', () => {
  const source = fs.readFileSync(path.join(root, 'lesson-i18n.js'), 'utf8');
  for (const phrase of [
    '¿Qué diferencia a un agente de IA de un chatbot básico?',
    '¿Qué combina la IA multimodal?',
    '¿Qué fuente suele ser la más sólida para comprobar una afirmación original?',
    '¿Cuál es el proceso básico de RAG?',
    '¿Cuál es un primer paso útil en una tarea de creación con IA?',
    '¿Cuál es un orden lógico para un flujo de trabajo?',
    'Detenerse de forma segura, informar del problema y solicitar una revisión',
    'Los derechos de autor, la licencia y el permiso',
    'Para evitar trabajo y gastos inesperados'
  ]) assert.ok(source.includes(phrase), 'missing Spanish quiz translation: ' + phrase);
});

test('Spanish quiz submission feedback uses the active lesson language catalog', () => {
  const source = fs.readFileSync(path.join(root, 'quiz-submit.js'), 'utf8');
  assert.doesNotThrow(() => new vm.Script(source, { filename: 'quiz-submit.js' }));
  for (const phrase of [
    'Please answer all three questions.',
    'Checking your answers securely…',
    'Your verified score: ',
    'View leaderboard',
    'window.glaI18n.t'
  ]) assert.ok(source.includes(phrase), 'quiz feedback should use localization: ' + phrase);
  const catalog = fs.readFileSync(path.join(root, 'lesson-i18n.js'), 'utf8');
  for (const phrase of [
    'Responde las tres preguntas.',
    'Comprobando tus respuestas de forma segura…',
    'Tu puntuación verificada: ',
    'Ver la clasificación'
  ]) assert.ok(catalog.includes(phrase), 'missing Spanish quiz feedback: ' + phrase);
});

test('language selector remains the canonical 35-language list', () => {
  const source = fs.readFileSync(path.join(root, 'i18n.js'), 'utf8');
  const list = source.match(/const LANGUAGES = \[([\s\S]*?)\n  \];/);
  assert.ok(list, 'language list exists');
  const count = [...list[1].matchAll(/\{ code:/g)].length;
  assert.equal(count, 35, 'expected exactly 35 selectable interface languages');
});

test('all six Modern AI Skills lessons include structured bilingual learning content and self-review', () => {
  const modernLessons = [
    'Modern-AI-Lesson1.html', 'Modern-AI-Lesson2.html', 'Modern-AI-Lesson3.html',
    'Modern-AI-Lesson4.html', 'Modern-AI-Lesson5.html', 'Modern-AI-Lesson6.html'
  ];
  for (const file of modernLessons) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    for (const section of [
      'What you will learn / اس سبق کے مقاصد',
      'Key ideas / بنیادی باتیں',
      'Worked example / عملی مثال',
      'Practical exercise / عملی مشق · Guided practice',
      'Check your understanding / اپنی سمجھ جانچیں'
    ]) assert.ok(html.includes(section), file + ' includes ' + section);
    assert.match(html, /class="ur" lang="ur" dir="rtl"/, file + ' includes right-to-left Urdu');
    assert.match(html, /class="self-check"/, file + ' includes learner self-review');
    assert.match(html, /This checklist is a self-check/, file + ' keeps the checklist separate from the scored quiz');
    assert.match(html, /id="gla-progress-fallback"/, file + ' retains the progress fallback');
    assert.match(html, /src="learning-progress\.js/, file + ' retains lesson progress tracking');
  }
});

test('Modern AI lesson navigation connects every lesson in sequence and self-checks persist locally', () => {
  const modernLessons = [
    'Modern-AI-Lesson1.html', 'Modern-AI-Lesson2.html', 'Modern-AI-Lesson3.html',
    'Modern-AI-Lesson4.html', 'Modern-AI-Lesson5.html', 'Modern-AI-Lesson6.html'
  ];
  for (let index = 0; index < modernLessons.length; index += 1) {
    const html = fs.readFileSync(path.join(root, modernLessons[index]), 'utf8');
    assert.ok(html.includes('src="lesson-self-check.js'), modernLessons[index] + ' loads self-check persistence');
    assert.ok(html.includes('href="education.html"'), modernLessons[index] + ' links back to Education');
    if (index > 0) assert.ok(html.includes('href="' + modernLessons[index - 1] + '"'), modernLessons[index] + ' links to previous lesson');
    if (index < modernLessons.length - 1) assert.ok(html.includes('href="' + modernLessons[index + 1] + '"'), modernLessons[index] + ' links to next lesson');
  }
  const source = fs.readFileSync(path.join(root, 'lesson-self-check.js'), 'utf8');
  assert.doesNotThrow(() => new vm.Script(source, { filename: 'lesson-self-check.js' }));
  assert.ok(source.includes('localStorage.getItem'));
  assert.ok(source.includes('localStorage.setItem'));
  assert.ok(source.includes("self-review input"));
});

test('Modern AI self-check ticks restore after reload and update on change', () => {
  const source = fs.readFileSync(path.join(root, 'lesson-self-check.js'), 'utf8');
  const storage = new Map();
  const makeBox = () => ({ checked: false, listeners: {}, addEventListener(type, callback) { this.listeners[type] = callback; } });
  const first = [makeBox(), makeBox(), makeBox()];
  const windowMock = {
    location: { pathname: '/Modern-AI-Lesson1.html' },
    localStorage: {
      getItem(key) { return storage.has(key) ? storage.get(key) : null; },
      setItem(key, value) { storage.set(key, value); }
    }
  };
  const run = boxes => vm.runInNewContext(source, {
    window: windowMock,
    document: { querySelectorAll() { return boxes; } },
    JSON,
    Array
  });
  run(first);
  first[1].checked = true;
  first[1].listeners.change();
  assert.equal(storage.get('gla:self-check:Modern-AI-Lesson1.html'), '{"1":true}');
  const afterReload = [makeBox(), makeBox(), makeBox()];
  run(afterReload);
  assert.equal(afterReload[0].checked, false);
  assert.equal(afterReload[1].checked, true);
  assert.equal(afterReload[2].checked, false);
});

test('bilingual progress headings keep Urdu at approved reading size on all six Modern AI lessons', () => {
  const modernLessons = [
    'Modern-AI-Lesson1.html', 'Modern-AI-Lesson2.html', 'Modern-AI-Lesson3.html',
    'Modern-AI-Lesson4.html', 'Modern-AI-Lesson5.html', 'Modern-AI-Lesson6.html'
  ];
  for (const file of modernLessons) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    assert.match(html, /gla-progress-fallback-heading/);
    assert.ok(html.includes('<span class="ur" lang="ur" dir="rtl">سبق کی پیش رفت</span>'));
    assert.match(html, /\.gla-progress-fallback-heading \.ur\{font-size:16px!important/);
    assert.match(html, /html\[lang="ur"\] \.gla-progress-heading\{font-size:16px!important/);
  }
});

test('leaderboard dynamic content uses the shared language catalog for English, Urdu and Spanish', () => {
  const client = fs.readFileSync(path.join(root, 'leaderboard-client.js'), 'utf8');
  assert.doesNotThrow(() => new vm.Script(client, { filename: 'leaderboard-client.js' }));
  for (const key of ['leaderboard.empty', 'leaderboard.student', 'leaderboard.points', 'leaderboard.quizzes', 'leaderboard.publicListed', 'leaderboard.hiddenSaved', 'leaderboard.scoreNote', 'leaderboard.viewNote', 'leaderboard.pageTitle', 'leaderboard.kicker', 'leaderboard.lessons', 'leaderboard.heading', 'leaderboard.intro', 'leaderboard.joinHeading', 'leaderboard.privacy', 'leaderboard.nickname', 'leaderboard.optIn', 'leaderboard.save', 'leaderboard.signIn', 'leaderboard.rankHeading', 'leaderboard.backLessons', 'leaderboard.dashboard']) {
    if (key.startsWith('leaderboard.pageTitle') || ['leaderboard.kicker','leaderboard.lessons','leaderboard.heading','leaderboard.intro','leaderboard.joinHeading','leaderboard.privacy','leaderboard.nickname','leaderboard.optIn','leaderboard.save','leaderboard.signIn','leaderboard.rankHeading','leaderboard.backLessons','leaderboard.dashboard'].includes(key)) { const html = fs.readFileSync(path.join(root, 'leaderboard.html'), 'utf8'); assert.ok(html.includes('data-i18n="' + key + '"'), 'leaderboard page uses ' + key); } else assert.ok(client.includes(key), 'leaderboard client uses ' + key);
  }
  for (const [locale, phrases] of Object.entries({
    en: ['No students have joined yet.', 'Scores use each student’s best result'],
    ur: ['ابھی کسی طالب علم نے حصہ نہیں لیا۔', 'ہر طالب علم کے ہر سبق کا بہترین نتیجہ'],
    es: ['Todavía no se ha unido ningún estudiante.', 'Se utiliza el mejor resultado de cada estudiante']
  })) {
    const catalog = JSON.parse(fs.readFileSync(path.join(root, 'locales', locale + '.json'), 'utf8'));
    for (const phrase of phrases) assert.ok(Object.values(catalog.messages).some(value => value.includes(phrase)), locale + ' contains ' + phrase);
  }
});
