/* Verify access to the requested guild before showing its dashboard shell. */
(() => {
  'use strict';
  const config = window.MORVETH_DASHBOARD_CONFIG || {};
  const API_BASE = String(config.API_BASE_URL || '').trim().replace(/\/+$/, '');
  const TOKEN_KEY = 'morveth.dashboard.access';
  const params = new URLSearchParams(location.search);
  const guildId = params.get('guild_id') || '';
  const byId = id => document.getElementById(id);

  function deny(title, message) {
    byId('serverLoading').hidden = true;
    byId('serverContent').hidden = true;
    byId('serverDenied').hidden = false;
    byId('serverDeniedTitle').textContent = title;
    byId('serverDeniedText').textContent = message;
  }

  async function start() {
    if (!/^\d{17,20}$/.test(guildId)) {
      deny('Sunucu bağlantısı geçersiz', 'Geçerli bir Discord sunucu kimliği bulunamadı. Sunucu listesinden yeniden seçim yap.');
      return;
    }
    const token = sessionStorage.getItem(TOKEN_KEY);
    if (!token) {
      deny('Discord girişi gerekli', 'Bu sayfayı açmak için önce Morveth Dashboard üzerinden Discord ile giriş yap.');
      return;
    }
    if (!API_BASE) {
      deny('API ayarı bulunamadı', 'Dashboard API adresi yapılandırılmamış.');
      return;
    }
    try {
      const response = await fetch(API_BASE + '/api/session', {
        headers: {Authorization: 'Bearer ' + token},
        credentials: 'omit',
        cache: 'no-store'
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Discord oturumu doğrulanamadı.');
      if (!Array.isArray(data.guilds) || !data.guilds.some(guild => String(guild.id) === guildId)) {
        deny('Bu sunucuya erişim iznin yok', 'Bu sunucu Morveth tarafından doğrulanmadı veya Discord yönetim yetkin bulunmuyor.');
        return;
      }

      const guild = data.guilds.find(item => String(item.id) === guildId);
      byId('serverName').textContent = guild.name || 'İsimsiz sunucu';
      byId('serverSubtitle').textContent = 'Morveth sunucu kontrol paneli';
      byId('serverShortId').textContent = guildId.slice(-6);
      if (guild.icon_url) {
        const image = document.createElement('img');
        image.src = guild.icon_url;
        image.alt = '';
        byId('serverIcon').replaceChildren(image);
      } else {
        byId('serverIcon').textContent = (guild.name || 'M').trim().slice(0, 2).toLocaleUpperCase('tr-TR');
      }

      const account = byId('serverAccount');
      byId('serverAccountName').textContent = data.user?.global_name || data.user?.username || 'Discord kullanıcısı';
      if (data.user?.avatar_url) {
        byId('serverAvatar').src = data.user.avatar_url;
        byId('serverAvatar').hidden = false;
      } else {
        byId('serverAvatar').hidden = true;
      }
      account.hidden = false;

      try {
        const healthResponse = await fetch(API_BASE + '/api/health', {credentials:'omit',cache:'no-store'});
        const health = await healthResponse.json();
        byId('botState').textContent = health.bot_ready ? 'Çevrimiçi' : 'Bağlanıyor';
      } catch (_) {
        byId('botState').textContent = 'Durum alınamadı';
      }

      byId('serverHealth').innerHTML = '<span class="health-dot"></span><span>Yetki doğrulandı</span>';
      byId('serverLoading').hidden = true;
      byId('serverContent').hidden = false;
    } catch (error) {
      if (error.message.includes('401')) {
        sessionStorage.removeItem(TOKEN_KEY);
        deny('Oturum süresi dolmuş', 'Discord ile yeniden giriş yapman gerekiyor.');
      } else {
        deny('Sunucu doğrulanamadı', error.message || 'Beklenmeyen bir bağlantı hatası oluştu.');
      }
    }
  }

  byId('serverLogout')?.addEventListener('click', () => {
    sessionStorage.removeItem(TOKEN_KEY);
    location.href = 'dashboard.html';
  });
  start();
})();
