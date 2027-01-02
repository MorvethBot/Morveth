(() => {
  'use strict';
  const config = window.MORVETH_DASHBOARD_CONFIG || {};
  const apiBase = String(config.API_BASE_URL || '').trim().replace(/\/+$/, '');
  const $ = id => document.getElementById(id);
  const led = $('statusLed');
  const label = $('statusLabel');
  const state = $('statusState');
  const description = $('statusDescription');
  const latency = $('statusLatency');
  const guilds = $('statusGuilds');
  const uptime = $('statusUptime');
  const updated = $('statusUpdated');
  const refresh = $('statusRefresh');
  if (!led || !state) return;

  let polling = false;
  let timer = null;

  function setUnavailable(message) {
    led.className = 'status-led status-led-offline';
    label.textContent = 'DATA UNAVAILABLE';
    state.textContent = 'Veri alınamıyor';
    description.textContent = message || 'Durum servisine şu anda ulaşılamıyor.';
    latency.textContent = '— ms';
    guilds.textContent = '—';
    uptime.textContent = '—';
    updated.textContent = 'SON KONTROL: ' + new Date().toLocaleTimeString('tr-TR');
  }

  function formatUptime(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    const days = Math.floor(total / 86400);
    const hours = Math.floor((total % 86400) / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    if (days) return days + 'g ' + hours + 's';
    if (hours) return hours + 's ' + minutes + 'd';
    return minutes + 'd';
  }

  async function loadStatus() {
    if (polling) return;
    if (!apiBase) {
      setUnavailable('API adresi yapılandırılmamış.');
      return;
    }
    polling = true;
    refresh?.classList.add('is-loading');
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 8000);
      let response;
      try {
        response = await fetch(apiBase + '/api/status', {
          method: 'GET',
          cache: 'no-store',
          headers: { 'Accept': 'application/json' },
          signal: controller.signal
        });
      } finally {
        window.clearTimeout(timeout);
      }
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const data = await response.json();
      if (!data || data.ok !== true) throw new Error('Invalid status response');

      const online = data.online === true;
      led.className = 'status-led ' + (online ? 'is-online' : 'is-offline');
      label.textContent = online ? 'ALL SYSTEMS OPERATIONAL' : 'BOT STARTING';
      state.textContent = online ? 'Çevrim içi' : 'Başlatılıyor';
      description.textContent = online
        ? 'Morveth Discord Gateway bağlantısını sürdürüyor.'
        : 'Bot Discord bağlantısının hazır olmasını bekliyor.';
      latency.textContent = Number.isFinite(data.latency_ms)
        ? Math.round(data.latency_ms) + ' ms'
        : '— ms';
      guilds.textContent = Number.isFinite(data.guild_count)
        ? Number(data.guild_count).toLocaleString('tr-TR')
        : '—';
      uptime.textContent = formatUptime(data.uptime_seconds);
      updated.textContent = 'SON KONTROL: ' + new Date().toLocaleTimeString('tr-TR');
    } catch (error) {
      setUnavailable(error && error.name === 'AbortError'
        ? 'Durum sunucusu zaman aşımına uğradı.'
        : 'API erişilemiyor; sunucu tarafındaki durum servisi kontrol edilmeli.');
    } finally {
      polling = false;
      refresh?.classList.remove('is-loading');
    }
  }

  refresh?.addEventListener('click', loadStatus);
  loadStatus();
  timer = window.setInterval(() => {
    if (!document.hidden) loadStatus();
  }, 30000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) loadStatus();
  });
})();
