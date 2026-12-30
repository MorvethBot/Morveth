(() => {
  'use strict';

  const config = window.MORVETH_DASHBOARD_CONFIG || {};
  const API_BASE = String(config.API_BASE_URL || '').trim().replace(/\\/+$/, '');
  const TOKEN_KEY = 'morveth.dashboard.access';

  const login = document.getElementById('siteAuthLogin');
  const profile = document.getElementById('siteAuthProfile');
  const avatar = document.getElementById('siteAuthAvatar');
  const name = document.getElementById('siteAuthName');

  if (!login || !profile) return;

  // The real OAuth flow is completed on dashboard.html; this shared header
  // only displays a profile after the API has revalidated the session with Discord.
  const token = sessionStorage.getItem(TOKEN_KEY);
  if (!token || !API_BASE) return;

  fetch(API_BASE + '/api/session', {
    method: 'GET',
    headers: {Authorization: 'Bearer ' + token},
    credentials: 'omit',
    cache: 'no-store'
  })
  .then(async response => {
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 401) sessionStorage.removeItem(TOKEN_KEY);
      throw new Error(data.error || 'Discord oturumu doğrulanamadı.');
    }
    if (!data.user || !data.user.id) throw new Error('Discord kullanıcı bilgisi alınamadı.');

    const label = data.user.global_name || data.user.username || 'Discord kullanıcısı';
    name.textContent = label;

    const avatarUrl = String(data.user.avatar_url || '');
    if (avatarUrl.startsWith('https://cdn.discordapp.com/avatars/')) {
      avatar.src = avatarUrl;
      avatar.alt = '';
      avatar.hidden = false;
    } else {
      avatar.hidden = true;
      avatar.removeAttribute('src');
    }

    login.hidden = true;
    profile.hidden = false;
    profile.setAttribute('aria-label', label + ' — Dashboard');
  })
  .catch(() => {
    // Keep the sign-in link visible. Never render an unverified cached username.
    profile.hidden = true;
    login.hidden = false;
  });
})();
