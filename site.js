(() => {
  const commandData = Array.isArray(window.MORVETH_COMMANDS) ? window.MORVETH_COMMANDS : [];
  const categoryLabels = [...new Set(commandData.map(x => x.category))];
  const searchInput = document.getElementById('commandSearch');
  const tabs = document.getElementById('commandTabs');
  const results = document.getElementById('commandResults');
  const count = document.getElementById('commandCount');
  const empty = document.getElementById('commandEmpty');
  let activeCategory = 'Tümü';

  function makeTab(label) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'command-tab' + (label === activeCategory ? ' active' : '');
    button.textContent = label;
    button.addEventListener('click', () => {
      activeCategory = label;
      [...tabs.children].forEach(el => el.classList.toggle('active', el === button));
      renderCommands();
    });
    return button;
  }
  if (tabs) {
    tabs.append(makeTab('Tümü'));
    categoryLabels.forEach(label => tabs.append(makeTab(label)));
  }

  function commandCard(item) {
    const article = document.createElement('article');
    article.className = 'command-card';
    const top = document.createElement('div'); top.className = 'command-card-top';
    const code = document.createElement('code'); code.textContent = 'mv!' + item.name;
    const type = document.createElement('span'); type.className = 'command-type';
    type.textContent = item.kind === 'group' ? 'KOMUT GRUBU' : (item.parent_method ? 'ALT KOMUT' : 'KOMUT');
    top.append(code, type);
    const p = document.createElement('p'); p.textContent = item.description;
    article.append(top, p);
    if (item.aliases && item.aliases.length) {
      const aliases = document.createElement('div'); aliases.className = 'command-aliases';
      const label = document.createElement('b'); label.textContent = 'Diğer adlar: ';
      const names = document.createElement('span'); names.textContent = item.aliases.join(', ');
      aliases.append(label, names); article.append(aliases);
    }
    return article;
  }
  function renderCommands() {
    if (!results) return;
    const query = (searchInput?.value || '').toLocaleLowerCase('tr-TR').trim().replace(/^mv!/, '');
    const filtered = commandData.filter(item => {
      const categoryMatch = activeCategory === 'Tümü' || item.category === activeCategory;
      const searchText = [item.name, item.description, ...(item.aliases || []), item.category].join(' ').toLocaleLowerCase('tr-TR');
      return categoryMatch && (!query || searchText.includes(query));
    });
    results.replaceChildren(...filtered.map(commandCard));
    count.textContent = `${filtered.length} / ${commandData.length} sonuç`;
    empty.hidden = filtered.length !== 0;
    results.hidden = filtered.length === 0;
  }
  searchInput?.addEventListener('input', renderCommands);
  renderCommands();

  // Keyboard shortcut focuses the command search.
  document.addEventListener('keydown', event => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault(); if (!searchInput) { location.href = 'komutlar.html#ara'; return; } searchInput.focus(); document.getElementById('komutlar')?.scrollIntoView({behavior:'smooth'});
    }
    if (event.key === 'Escape' && document.activeElement === searchInput) searchInput.blur();
  });

  // Security modules are generated from the current source configuration.
  const protections = [
    'Link engeli','Davet filtresi','Spam koruması','Flood / Caps','Toplu etiket','Küfür filtresi',
    'Mesaj tekrarı','Emoji spamı','Zalgo temizliği','Tehlikeli dosya','Dolandırıcılık filtresi','Hayalet ping',
    'Anti-raid','Anti-nuke','Anti-bot','Anti-webhook','Yeni hesap kontrolü','Yetki koruması'
  ];
  const securityGrid = document.getElementById('securityGrid');
  protections.forEach((label, index) => {
    const el = document.createElement('div'); el.className = 'security-module';
    const mark = document.createElement('i'); mark.textContent = '✓';
    const text = document.createElement('span'); text.textContent = label;
    el.append(mark, text); securityGrid?.append(el);
  });
  const total = document.getElementById('commandTotal');
  if (total) total.textContent = `${commandData.length} KOMUT GİRDİSİ`;

  // Mobile navigation.
  const toggle = document.getElementById('menuToggle');
  const nav = document.getElementById('navLinks');
  toggle?.addEventListener('click', () => {
    const isOpen = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(isOpen));
    toggle.setAttribute('aria-label', isOpen ? 'Menüyü kapat' : 'Menüyü aç');
  });
  nav?.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
    nav.classList.remove('open'); toggle?.setAttribute('aria-expanded','false');
  }));

  // Scroll reveal, with a graceful fallback.
  const revealItems = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); }
    }), {threshold: .09});
    revealItems.forEach(el => observer.observe(el));
  } else revealItems.forEach(el => el.classList.add('is-visible'));

  // Ambient pointer light (desktop only).
  if (matchMedia('(pointer:fine)').matches) {
    let scheduled = false;
    window.addEventListener('pointermove', event => {
      if (scheduled) return; scheduled = true;
      requestAnimationFrame(() => {
        document.body.classList.add('has-pointer');
        document.documentElement.style.setProperty('--mx', `${event.clientX}px`);
        document.documentElement.style.setProperty('--my', `${event.clientY}px`);
        scheduled = false;
      });
    }, {passive:true});
    window.addEventListener('pointerleave', () => document.body.classList.remove('has-pointer'));
  }

  // A restrained particle field; respects reduced-motion preferences.
  const canvas = document.getElementById('particles');
  const ctx = canvas?.getContext('2d');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  if (canvas && ctx && !reduceMotion.matches) {
    let width = 0, height = 0, particles = [], raf = 0;
    const makeParticle = () => ({x:Math.random()*width,y:Math.random()*height,r:.35+Math.random()*.8,v:.08+Math.random()*.22,a:.12+Math.random()*.25});
    function resize() {
      const dpr = Math.min(devicePixelRatio || 1, 2); width = innerWidth; height = innerHeight;
      canvas.width = width*dpr; canvas.height = height*dpr; ctx.setTransform(dpr,0,0,dpr,0,0);
      particles = Array.from({length:Math.min(75,Math.floor(width*height/18000))},makeParticle);
    }
    function draw() {
      ctx.clearRect(0,0,width,height);
      for (const p of particles) {
        p.y -= p.v; p.x += Math.sin(p.y*.008)*.12;
        if (p.y < -4) {p.y=height+4;p.x=Math.random()*width;}
        ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fillStyle=`rgba(255,115,132,${p.a})`;ctx.fill();
      }
      raf=requestAnimationFrame(draw);
    }
    resize(); window.addEventListener('resize',resize,{passive:true}); draw();
    reduceMotion.addEventListener?.('change', e => { if (e.matches) cancelAnimationFrame(raf); });
  }
})();
