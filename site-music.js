(() => {
  'use strict';

  const TRACK_URI = 'spotify:track:4eIZ6lEzV5f0KM8whh0C0L';
  const TRACK_URL = 'https://open.spotify.com/embed/track/4eIZ6lEzV5f0KM8whh0C0L';
  const DISMISSED_KEY = 'morveth:spotify-music-dismissed:v1';

  const card = document.getElementById('morvethMusicCard');
  const closeButton = document.getElementById('morvethMusicClose');
  const playerHost = document.getElementById('morvethSpotifyPlayer');
  if (!card || !closeButton || !playerHost) return;

  let spotifyController = null;
  let revealed = false;
  let pendingAutoplay = false;
  let closed = false;
  let lastScrollY = window.scrollY;

  try {
    if (sessionStorage.getItem(DISMISSED_KEY) === '1') return;
  } catch (_) {
    // Continue if session storage is unavailable.
  }

  function showPlayer() {
    if (revealed || closed) return;
    revealed = true;
    card.setAttribute('aria-hidden', 'false');
    card.classList.add('is-visible');
    pendingAutoplay = true;

    // Called directly from the visitor's downward-scroll event.
    // Spotify or the browser may still reject autoplay based on its policy.
    startPlayback();
    window.removeEventListener('scroll', onScroll);
  }

  function startPlayback() {
    if (closed || !spotifyController) return;
    try {
      spotifyController.play();
      pendingAutoplay = false;
    } catch (_) {
      // The visible Spotify player remains available for manual playback.
    }
  }

  function onScroll() {
    const currentY = window.scrollY;
    const movedDown = currentY > lastScrollY;
    lastScrollY = currentY;
    if (movedDown && currentY > 40) showPlayer();
  }

  function closePlayer() {
    if (closed) return;
    closed = true;
    card.classList.remove('is-visible');
    card.setAttribute('aria-hidden', 'true');

    try {
      spotifyController?.pause();
    } catch (_) {
      // Hiding the player still works if Spotify is unavailable.
    }

    window.setTimeout(() => { card.hidden = true; }, 260);
    try {
      sessionStorage.setItem(DISMISSED_KEY, '1');
    } catch (_) {
      // The close action remains effective for this page view.
    }
  }

  closeButton.addEventListener('click', closePlayer);
  window.addEventListener('scroll', onScroll, { passive: true });

  function useSpotifyIframeAPI(IFrameAPI) {
    if (closed || spotifyController) return;

    const options = {
      width: '100%',
      height: '152',
      uri: TRACK_URI
    };

    IFrameAPI.createController(playerHost, options, controller => {
      spotifyController = controller;
      if (pendingAutoplay && !closed) startPlayback();
    });
  }

  // Load Spotify's official iFrame API early so the player is ready by the
  // time the visitor reaches the first downward scroll.
  window.onSpotifyIframeApiReady = useSpotifyIframeAPI;
  const apiScript = document.createElement('script');
  apiScript.src = 'https://open.spotify.com/embed/iframe-api/v1';
  apiScript.async = true;
  apiScript.onerror = () => {
    if (closed || playerHost.querySelector('iframe')) return;
    const iframe = document.createElement('iframe');
    iframe.title = 'Spotify music player';
    iframe.src = TRACK_URL;
    iframe.width = '100%';
    iframe.height = '152';
    iframe.setAttribute('frameborder', '0');
    iframe.setAttribute('allow', 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture');
    iframe.loading = 'lazy';
    playerHost.appendChild(iframe);
  };
  document.head.appendChild(apiScript);
})();
