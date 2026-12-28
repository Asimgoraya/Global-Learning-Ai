(function () {
  'use strict';
  const form = document.getElementById('gla-quiz');
  if (!form) return;
  const t = (key, fallback) => window.glaI18n
    ? window.glaI18n.t(key, null, fallback)
    : fallback;
  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    const out = document.getElementById('gla-result');
    const button = form.querySelector('button[type="submit"]');
    const selected = [0, 1, 2].map(i => form.querySelector('input[name="gla-q' + i + '"]:checked'));
    if (selected.some(value => !value)) {
      out.textContent = t('Please answer all three questions.', 'Please answer all three questions.');
      return;
    }
    if (!window.glaAuth || !window.glaAuth.client) {
      out.textContent = t('Student account service is unavailable. Please refresh and try again.', 'Student account service is unavailable. Please refresh and try again.');
      return;
    }
    const sessionResult = await window.glaAuth.client.auth.getSession();
    if (sessionResult.error || !sessionResult.data.session) {
      out.textContent = t('Please sign in to submit your quiz and save your score. ', 'Please sign in to submit your quiz and save your score. ');
      const link = document.createElement('a');
      link.href = 'login.html?next=' + encodeURIComponent(location.pathname.split('/').pop());
      link.textContent = t('Sign in', 'Sign in');
      out.append(link);
      return;
    }
    button.disabled = true;
    out.textContent = t('Checking your answers securely…', 'Checking your answers securely…');
    try {
      const response = await fetch('/.netlify/functions/leaderboard', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + sessionResult.data.session.access_token
        },
        body: JSON.stringify({
          action: 'submit',
          quizId: form.dataset.quizId,
          answers: selected.map(value => Number(value.value))
        })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) throw new Error(result.error || 'Could not submit quiz.');
      const message = result.score === 3
        ? t('Excellent! شاباش!', 'Excellent! Well done.')
        : result.score === 2
          ? t('Good effort! اچھی کوشش!', 'Good effort! Keep learning.')
          : t('سبق دوبارہ پڑھیں اور پھر کوشش کریں۔', 'Review the lesson and try again.');
      out.textContent = t('Your verified score: ', 'Your verified score: ')
        + result.score + ' / ' + result.total + ' — ' + message + ' ';
      const link = document.createElement('a');
      link.href = 'leaderboard.html';
      link.textContent = t('View leaderboard', 'View leaderboard');
      out.append(link);
    } catch (error) {
      out.textContent = t(error.message || 'Could not submit quiz.', error.message || 'Could not submit quiz.');
    } finally {
      button.disabled = false;
    }
  });
})();