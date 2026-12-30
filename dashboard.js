(() => {
  'use strict';

  const config = window.MORVETH_DASHBOARD_CONFIG || {};
  const CLIENT_ID = String(config.DISCORD_CLIENT_ID || '').trim();
  const API_BASE = String(config.API_BASE_URL || '').trim().replace(/\/+$/, '');
  const REDIRECT_URI = String(config.REDIRECT_URI || new URL('dashboard.html', location.href).href);
  const TOKEN_KEY = 'morveth.dashboard.access';
  const FLOW_KEY = 'morveth.dashboard.pkce';

  const el = id => document.getElementById(id);
  const setStatus = (title, message, pill = 'BİLGİ') => {
    if (el('statusTitle')) el('statusTitle').textContent = title;
    if (el('statusMessage')) el('statusMessage').textContent = message;
    if (el('statusPill')) el('statusPill').textContent = pill;
  };
  const random = (size = 64) => {
    const bytes = new Uint8Array(size);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, b => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~'[b % 66]).join('');
  };
  const base64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  const challengeFor = async verifier => base64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));

  function setAccount(user) {
    const chip = el('accountChip');
    const avatar = el('accountAvatar');
    const name = el('accountName');
    if (!chip || !avatar || !name) return;
    const display = user.global_name || user.username || 'Discord kullanıcısı';
    name.textContent = display;
    if (user.avatar_url) {
      avatar.src = user.avatar_url;
      avatar.hidden = false;
    } else {
      avatar.removeAttribute('src');
      avatar.hidden = true;
    }
    chip.hidden = false;
    if (el('discordLoginButton')) el('discordLoginButton').hidden = true;
    if (el('loginCard')) el('loginCard').hidden = true;
  }

  function clearAccount() {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(FLOW_KEY);
    if (el('accountChip')) el('accountChip').hidden = true;
    if (el('discordLoginButton')) el('discordLoginButton').hidden = false;
    if (el('loginCard')) el('loginCard').hidden = false;
    if (el('guildGrid')) { el('guildGrid').replaceChildren(); el('guildGrid').hidden = true; }
    if (el('guildEmpty')) el('guildEmpty').hidden = true;
    if (el('serverCount')) el('serverCount').textContent = '— sunucu';
    setStatus('Discord bağlantısı kapatıldı', 'Sunucularını görmek için Discord hesabınla tekrar giriş yap.', 'ÇIKIŞ');
  }

  function renderGuilds(guilds) {
    const grid = el('guildGrid');
    const empty = el('guildEmpty');
    if (!grid || !empty) return;
    grid.replaceChildren();
    if (!Array.isArray(guilds) || guilds.length === 0) {
      grid.hidden = true;
      empty.hidden = false;
      if (el('serverCount')) el('serverCount').textContent = '0 sunucu';
      return;
    }
    for (const guild of guilds) {
      const card = document.createElement('article');
      card.className = 'guild-card';
      const icon = document.createElement('div');
      icon.className = 'guild-icon';
      if (guild.icon_url) {
        const image = document.createElement('img');
        image.src = guild.icon_url;
        image.alt = '';
        image.loading = 'lazy';
        image.referrerPolicy = 'no-referrer';
        icon.append(image);
      } else {
        icon.textContent = (guild.name || 'M').trim().slice(0, 2).toLocaleUpperCase('tr-TR');
      }
      const meta = document.createElement('div');
      meta.className = 'guild-meta';
      const title = document.createElement('b');
      title.textContent = guild.name || 'İsimsiz sunucu';
      const caption = document.createElement('span');
      caption.textContent = 'Morveth kurulu • Yönetim yetkin doğrulandı';
      meta.append(title, caption);
      const actions = document.createElement('div');
      actions.className = 'guild-actions';
      const manage = document.createElement('a');
      manage.className = 'guild-manage';
      manage.href = 'sunucu.html?guild_id=' + encodeURIComponent(String(guild.id || ''));
      manage.textContent = 'Dashboard';
      manage.setAttribute('aria-label', (guild.name || 'Sunucu') + ' dashboard sayfasını aç');
      if (!guild.id) {
        manage.removeAttribute('href');
        manage.setAttribute('aria-disabled', 'true');
      }
      actions.append(manage);
      card.append(icon, meta, actions);
      grid.append(card);
    }
    grid.hidden = false;
    empty.hidden = true;
    if (el('serverCount')) el('serverCount').textContent = guilds.length + ' sunucu';
  }

  async function api(path, options = {}) {
    const token = sessionStorage.getItem(TOKEN_KEY);
    const headers = new Headers(options.headers || {});
    if (token) headers.set('Authorization', 'Bearer ' + token);
    if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    const response = await fetch(API_BASE + path, {...options, headers, credentials: 'omit', cache: 'no-store'});
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.error || 'Dashboard API isteği başarısız oldu.');
      error.status = response.status;
      throw error;
    }
    return data;
  }

  async function loadSession() {
    if (!API_BASE) return;
    setStatus('Discord hesabı doğrulanıyor', 'Yetkilerin ve Morveth sunucu üyeliği kontrol ediliyor.', 'KONTROL');
    try {
      const data = await api('/api/session');
      if (!data.user || !Array.isArray(data.guilds)) throw new Error('API beklenen oturum verisini döndürmedi.');
      setAccount(data.user);
      renderGuilds(data.guilds);
      setStatus('Güvenli bağlantı kuruldu', 'Yalnızca Morveth’in bulunduğu ve yönetim iznin olan sunucular listeleniyor.', 'BAĞLI');
    } catch (error) {
      if (error.status === 401) {
        clearAccount();
        setStatus('Oturum süresi dolmuş', 'Discord ile yeniden giriş yapman gerekiyor.', 'YENİDEN GİRİŞ');
      } else {
        setStatus('Sunucu listesi alınamadı', error.message, 'API HATASI');
      }
    }
  }

  async function beginLogin() {
    if (!CLIENT_ID || !API_BASE) {
      setStatus('Kurulum henüz tamamlanmadı', 'Discord Application ID ve HTTPS Dashboard API adresi dashboard-config.js dosyasına eklendikten sonra giriş açılacak.', 'KURULUM');
      return;
    }
    try {
      const verifier = random(64);
      const state = random(32);
      const challenge = await challengeFor(verifier);
      sessionStorage.setItem(FLOW_KEY, JSON.stringify({verifier, state, createdAt: Date.now()}));
      const params = new URLSearchParams({
        client_id: CLIENT_ID,
        response_type: 'code',
        redirect_uri: REDIRECT_URI,
        scope: 'identify guilds',
        state,
        code_challenge: challenge,
        code_challenge_method: 'S256'
      });
      location.assign('https://discord.com/oauth2/authorize?' + params.toString());
    } catch (error) {
      setStatus('Discord girişi başlatılamadı', error.message, 'HATA');
    }
  }

  async function finishLogin() {
    const params = new URLSearchParams(location.search);
    const code = params.get('code');
    if (!code) return;
    const returnedState = params.get('state') || '';
    const flow = JSON.parse(sessionStorage.getItem(FLOW_KEY) || 'null');
    history.replaceState({}, document.title, REDIRECT_URI);
    if (!flow || !flow.verifier || !flow.state || returnedState !== flow.state || Date.now() - flow.createdAt > 10 * 60 * 1000) {
      sessionStorage.removeItem(FLOW_KEY);
      setStatus('Giriş doğrulanamadı', 'Güvenlik doğrulaması başarısız oldu. Lütfen Discord ile yeniden giriş yap.', 'GÜVENLİK');
      return;
    }
    if (params.get('iss') && params.get('iss') !== 'https://discord.com') {
      sessionStorage.removeItem(FLOW_KEY);
      setStatus('Giriş sağlayıcısı doğrulanamadı', 'Discord dışında bir OAuth sağlayıcısından gelen yanıt reddedildi.', 'GÜVENLİK');
      return;
    }
    if (!API_BASE || !CLIENT_ID) {
      setStatus('API yapılandırması eksik', 'Discord yetkilendirmesi alındı ancak güvenli API henüz ayarlanmamış.', 'KURULUM');
      return;
    }
    try {
      setStatus('Discord yetkilendirmesi tamamlanıyor', 'Giriş kodu güvenli API üzerinden doğrulanıyor.', 'BAĞLANIYOR');
      const response = await fetch(API_BASE + '/api/oauth/exchange', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        credentials: 'omit',
        cache: 'no-store',
        body: JSON.stringify({code, code_verifier: flow.verifier, redirect_uri: REDIRECT_URI})
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.access_token) throw new Error(data.error || 'Discord erişim belirteci alınamadı.');
      sessionStorage.setItem(TOKEN_KEY, data.access_token);
      sessionStorage.removeItem(FLOW_KEY);
      await loadSession();
    } catch (error) {
      sessionStorage.removeItem(FLOW_KEY);
      setStatus('Discord bağlantısı tamamlanamadı', error.message, 'HATA');
    }
  }

  function configureInvite() {
    const addButton = el('addBotButton');
    if (!addButton) return;
    if (config.BOT_INVITE_URL) {
      addButton.href = config.BOT_INVITE_URL;
      addButton.removeAttribute('aria-disabled');
    } else if (CLIENT_ID) {
      const params = new URLSearchParams({client_id: CLIENT_ID, scope: 'bot applications.commands'});
      addButton.href = 'https://discord.com/oauth2/authorize?' + params.toString();
      addButton.removeAttribute('aria-disabled');
    } else {
      addButton.href = '#botu-ekle';
      addButton.setAttribute('aria-disabled', 'true');
    }
  }

  el('discordLoginButton')?.addEventListener('click', beginLogin);
  el('loginCardButton')?.addEventListener('click', beginLogin);
  el('logoutButton')?.addEventListener('click', clearAccount);

  configureInvite();

  const initialParams = new URLSearchParams(location.search);
  const oauthError = initialParams.get('error');
  if (initialParams.get('login') === '1' && !initialParams.get('code') && !oauthError) {
    history.replaceState({}, document.title, REDIRECT_URI);
    beginLogin();
  } else if (oauthError) {
    history.replaceState({}, document.title, REDIRECT_URI);
    setStatus('Discord girişi iptal edildi', 'Discord yetkilendirmesi tamamlanmadı. İstersen yeniden deneyebilirsin.', 'İPTAL');
  } else {
    finishLogin().then(() => {
      if (!location.search && sessionStorage.getItem(TOKEN_KEY)) loadSession();
      else if (!CLIENT_ID || !API_BASE) {
        setStatus('Kurulum bekleniyor', 'Discord girişi için Application ID ve HTTPS API adresi henüz yapılandırılmadı. Güvenlik nedeniyle sunucu listesi gösterilmiyor.', 'KURULUM');
      }
    });
  }
})();
