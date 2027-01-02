(() => {
  'use strict';

  const card = document.getElementById('morvethMusicCard');
  const closeButton = document.getElementById('morvethMusicClose');
  const playerHost = document.getElementById('morvethSpotifyPlayer');
  if (!card || !closeButton || !playerHost) return;

  const DISMISSED_KEY = 'morveth:spotify-music-dismissed:v1';
  let revealed = false;

  try {
    if (sessionStorage.getItem(DISMISSED_KEY) === '1') return;
  } catch (_) {
    // The widget still works when session storage is unavailable.
  }

  function revealMusicPlayer() {
    if (revealed || window.scrollY < 40) return;
    revealed = true;
    card.hidden = false;
    requestAnimationFrame(() => card.classList.add('is-visible'));
    window.removeEventListener('scroll', revealMusicPlayer);
  }

  closeButton.addEventListener('click', () => {
    card.classList.remove('is-visible');
    window.setTimeout(() => { card.hidden = true; }, 220);
    try {
      sessionStorage.setItem(DISMISSED_KEY, '1');
    } catch (_) {
      // Dismissal remains effective for this page view.
    }
  });

  // Show the Spotify player after the visitor scrolls down for the first time.
  // Playback is deliberately left to the visitor via Spotify's own Play button.
  window.addEventListener('scroll', revealMusicPlayer, { passive: true });
  revealMusicPlayer();
})();
