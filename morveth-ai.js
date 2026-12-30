/* Morveth AI: deterministic local help. No external model/API calls. */
(() => {
  'use strict';
  if (document.getElementById('morvethAI')) return;

  const root = document.createElement('section');
  root.className = 'morveth-ai';
  root.id = 'morvethAI';
  root.innerHTML = ''
    + '<div class="morveth-ai-panel" id="morvethAIPanel" hidden>'
    + '  <div class="morveth-ai-head">'
    + '    <div class="morveth-ai-head-mark">M</div>'
    + '    <div class="morveth-ai-head-copy"><b>Morveth AI</b><span>Hızlı yardım · anında yanıt</span></div>'
    + '    <button class="morveth-ai-close" id="morvethAIClose" type="button" aria-label="Yardımı kapat">×</button>'
    + '  </div>'
    + '  <div class="morveth-ai-messages" id="morvethAIMessages" aria-live="polite"></div>'
    + '  <div class="morveth-ai-quick">'
    + '    <button type="button" data-question="Dashboard nasıl kullanılır?">Dashboard</button>'
    + '    <button type="button" data-question="Botu sunucuma nasıl eklerim?">Botu ekle</button>'
    + '    <button type="button" data-question="Komutları nereden görürüm?">Komutlar</button>'
    + '  </div>'
    + '  <form class="morveth-ai-form" id="morvethAIForm">'
    + '    <input class="morveth-ai-input" id="morvethAIInput" maxlength="240" autocomplete="off" placeholder="Bir şey sor..." aria-label="Morveth AI sorusu">'
    + '    <button class="morveth-ai-send" type="submit" aria-label="Gönder">↑</button>'
    + '  </form>'
    + '  <div class="morveth-ai-note">Hazır bilgi yanıtları · cevaplar anında gelir</div>'
    + '</div>'
    + '<button class="morveth-ai-launch" id="morvethAILaunch" type="button" aria-expanded="false" aria-controls="morvethAIPanel">'
    + '  <span class="morveth-ai-mark">M</span><span>Morveth AI<small>Hızlı yardım</small></span>'
    + '</button>';
  document.body.append(root);

  const panel = root.querySelector('#morvethAIPanel');
  const launch = root.querySelector('#morvethAILaunch');
  const close = root.querySelector('#morvethAIClose');
  const messages = root.querySelector('#morvethAIMessages');
  const form = root.querySelector('#morvethAIForm');
  const input = root.querySelector('#morvethAIInput');

  function addMessage(text, kind) {
    const item = document.createElement('div');
    item.className = 'morveth-ai-message ' + kind;
    item.textContent = text;
    messages.append(item);
    messages.scrollTop = messages.scrollHeight;
  }

  function answerFor(question) {
    const q = question.toLocaleLowerCase('tr-TR');
    const rules = [
      [/\b(merhaba|selam|sa|hey)\b/, 'Merhaba! Morveth hakkında hızlı bilgi verebilirim. Dashboard, komutlar, bot kurulumu veya sunucu ayarları hakkında sorabilirsin.'],
      [/(dashboard|kontrol panel|sunucu seç|sunucu yönet)/, 'Dashboard üzerinden Discord ile giriş yapabilirsin. Yalnızca Morveth’in kurulu olduğu ve sende Sunucuyu Yönet veya Yönetici izni bulunan sunucular listelenir. Sunucu kartındaki “Dashboard” düğmesi o sunucunun kontrol sayfasını açar.'],
      [/(discord.*giriş|giriş yap|oturum|login)/, 'Dashboard sayfasında “Discord ile Giriş” düğmesine bas. Discord izin ekranını onayladıktan sonra yönetebildiğin ve Morveth’in kurulu olduğu sunucular otomatik listelenir.'],
      [/(botu.*ekle|sunucuya.*ekle|davet|invite)/, 'Dashboard sayfasının altındaki “Botu Discord’a Ekle” düğmesini kullan. Discord’da doğru sunucuyu seç ve izin ekranını tamamla.'],
      [/(komut|commands)/, 'Morveth’in komutlarını web sitesindeki “Komutlar” sayfasından inceleyebilirsin. Botun komut öneki sunucu ayarına göre değişebilir.'],
      [/(ticket|destek talep|destek sistemi)/, 'Destek sistemi, sunucudaki ticket kanalından kullanıcıların özel destek talebi açmasını sağlar. Ticket ayarları sunucu kontrol paneline bağlandığında buradan yönetilebilecek.'],
      [/(moderasyon|ban|kick|mute|uyarı)/, 'Moderasyon özellikleri sunucu üyelerini ve mesaj düzenini yönetmeye yarar. Her komut için gerekli Discord rol ve kanal izinlerinin doğru ayarlanması gerekir.'],
      [/(güvenlik|koruma|raid|anti.?raid)/, 'Güvenlik ayarları sunucuyu istenmeyen davet, spam ve benzeri kötüye kullanımlara karşı korumaya yöneliktir. Etkin özellikleri sunucu paneline bağlama aşamasındayız.'],
      [/(karşılama|hoş.?geldin|welcome)/, 'Karşılama sistemi yeni üyeler sunucuya katıldığında belirlenen kanala hoş geldin mesajı gönderir. Mesaj ve kanal ayarları panel bağlantısı tamamlandığında yönetilebilecek.'],
      [/(ses|voice|özel oda)/, 'Ses odası sistemi, kullanıcıların ses kanalından özel oda oluşturmasına ve oda ayarlarını yönetmesine yardımcı olur.'],
      [/(yetki|izin|permission)/, 'Sunucular yalnızca Discord hesabında Sunucuyu Yönet veya Yönetici izni varsa ve Morveth o sunucudaysa listelenir.'],
      [/(neon|veritabanı|database|veri)/, 'Morveth’in panel verileri Neon PostgreSQL ile senkronize ediliyor. Gizli bağlantı bilgileri tarayıcıya veya ziyaretçilere gösterilmez.']
    ];
    for (const [pattern, answer] of rules) if (pattern.test(q)) return answer;
    return 'Bu konu için henüz sabit bir yanıt eklenmedi. Dashboard, Discord girişi, sunucu yetkileri, bot kurulumu veya komutlar hakkında sorabilirsin.';
  }

  function send(text) {
    const question = String(text || '').trim();
    if (!question) return;
    addMessage(question, 'user');
    addMessage(answerFor(question), 'bot');
  }

  function setOpen(open) {
    panel.hidden = !open;
    launch.setAttribute('aria-expanded', String(open));
    if (open) input.focus();
  }

  launch.addEventListener('click', () => setOpen(panel.hidden));
  close.addEventListener('click', () => setOpen(false));
  form.addEventListener('submit', event => {
    event.preventDefault();
    send(input.value);
    input.value = '';
    input.focus();
  });
  root.querySelectorAll('[data-question]').forEach(button => {
    button.addEventListener('click', () => send(button.dataset.question));
  });
  addMessage('Merhaba! Morveth hakkında ne öğrenmek istiyorsun?', 'bot');
})();
