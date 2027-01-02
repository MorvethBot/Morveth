(() => {
  'use strict';

  // Add an authorized/licensed voice clip at this path to enable the effect.
  const AUDIO_SRC = 'assets/audio/doctor-doom-lets-get-started.mp3';
  const PLAYED_KEY = 'morveth:intro-voice-played:v1';
  const VOLUME = 0.62;

  try {
    if (sessionStorage.getItem(PLAYED_KEY) === '1') return;
  } catch (_) {
    // Continue without session storage if the browser blocks it.
  }

  let lastScrollY = window.scrollY;
  let touchStartY = null;
  let audio = null;
  let playbackStarted = false;
  let playPending = false;
  let retryArmed = false;
  let finished = false;

  function cleanup() {
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('wheel', onWheel);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('touchstart', onTouchStart);
    window.removeEventListener('touchend', onTouchEnd);
  }

  function markPlayed() {
    finished = true;
    try {
      sessionStorage.setItem(PLAYED_KEY, '1');
    } catch (_) {
      // The effect remains once-per-page when session storage is unavailable.
    }
    cleanup();
  }

  function playIntro() {
    if (finished || playbackStarted || playPending) return;

    if (!audio) {
      audio = new Audio(AUDIO_SRC);
      audio.preload = 'auto';
      audio.volume = VOLUME;
      audio.addEventListener('error', cleanup, { once: true });
    }

    playPending = true;
    const playRequest = audio.play();
    if (!playRequest || typeof playRequest.then !== 'function') {
      playPending = false;
      playbackStarted = true;
      markPlayed();
      return;
    }

    playRequest.then(() => {
      playPending = false;
      playbackStarted = true;
      markPlayed();
    }).catch(error => {
      playPending = false;
      // Some browsers do not count scrolling as permission to start audio.
      // In that case, retry on the next explicit tap/click/key press.
      if (error && error.name === 'NotAllowedError') {
        armGestureRetry();
      } else {
        cleanup();
      }
    });
  }

  function armGestureRetry() {
    if (retryArmed || finished) return;
    retryArmed = true;

    const retry = () => {
      retryArmed = false;
      window.removeEventListener('pointerdown', retry);
      window.removeEventListener('touchend', retry);
      window.removeEventListener('keydown', retry);
      playIntro();
    };

    window.addEventListener('pointerdown', retry, { once: true, passive: true });
    window.addEventListener('touchend', retry, { once: true, passive: true });
    window.addEventListener('keydown', retry, { once: true });
  }

  function onScroll() {
    const currentY = window.scrollY;
    const movedDown = currentY > lastScrollY;
    lastScrollY = currentY;

    if (movedDown && currentY > 32) playIntro();
  }

  function onWheel(event) {
    if (event.deltaY > 0) playIntro();
  }

  function onKeyDown(event) {
    if (!['ArrowDown', 'PageDown', ' '].includes(event.key)) return;
    const target = event.target;
    if (target && /INPUT|TEXTAREA|SELECT/.test(target.tagName)) return;
    playIntro();
  }

  function onTouchStart(event) {
    touchStartY = event.touches && event.touches.length
      ? event.touches[0].clientY
      : null;
  }

  function onTouchEnd(event) {
    if (touchStartY === null || !event.changedTouches || !event.changedTouches.length) return;
    const endY = event.changedTouches[0].clientY;
    if (touchStartY - endY > 24) playIntro();
    touchStartY = null;
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('wheel', onWheel, { passive: true });
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('touchstart', onTouchStart, { passive: true });
  window.addEventListener('touchend', onTouchEnd, { passive: true });
})();
