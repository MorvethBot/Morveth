(() => {
  'use strict';
  const screen = document.getElementById('morvethBoot');
  const skip = document.getElementById('bootSkip');
  const label = document.getElementById('bootStatusText');
  if (!screen) return;

  const KEY = 'morveth:boot-intro-seen:v1';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  try {
    if (sessionStorage.getItem(KEY) === '1') {
      screen.hidden = true;
      screen.setAttribute('aria-hidden', 'true');
      return;
    }
  } catch (_) {
    // The intro can still run for this page view.
  }

  if (reducedMotion) {
    screen.hidden = true;
    screen.setAttribute('aria-hidden', 'true');
    return;
  }

  document.body.classList.add('boot-lock');
  requestAnimationFrame(() => screen.classList.add('boot-active'));

  const messages = ['ESTABLISHING SECURE SESSION', 'LOADING CONTROL MODULES', 'MORVETH INTERFACE READY'];
  let messageIndex = 0;
  const messageTimer = window.setInterval(() => {
    messageIndex = Math.min(messageIndex + 1, messages.length - 1);
    if (label) label.textContent = messages[messageIndex];
    if (messageIndex === messages.length - 1) window.clearInterval(messageTimer);
  }, 620);

  let closed = false;
  function finish() {
    if (closed) return;
    closed = true;
    window.clearTimeout(autoClose);
    window.clearInterval(messageTimer);
    screen.classList.add('boot-exit');
    screen.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('boot-lock');
    try { sessionStorage.setItem(KEY, '1'); } catch (_) {}
    window.setTimeout(() => { screen.hidden = true; }, 700);
  }

  const autoClose = window.setTimeout(finish, 2350);
  skip?.addEventListener('click', finish);
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape') finish();
  }, { once: true });
})();
