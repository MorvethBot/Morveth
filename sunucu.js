/* Morveth guild dashboard — authenticated settings editor. */
(() => {
  'use strict';

  const config = window.MORVETH_DASHBOARD_CONFIG || {};
  const API_BASE = String(config.API_BASE_URL || '').trim().replace(/\/+$/, '');
  const TOKEN_KEY = 'morveth.dashboard.access';
  const params = new URLSearchParams(location.search);
  const guildId = params.get('guild_id') || '';
  const byId = id => document.getElementById(id);
  const state = {guild:null, user:null, settings:null, original:null, channels:[], roles:[], activeTab:'general', saving:false};

  const labels = {
    prefix:'Komut öneki', renk:'Bot vurgu rengi', isim_stili:'İsim görünümü',
    sunucu_etiket:'Sunucu etiketi', footer_ek:'Embed alt yazısı', samimi_mod:'Samimi yanıt tarzı',
    davet_siniri:'İzin verilmeyen davet sayısı', davet_ban_saati:'Davet ihlali geçici cezası (saat)',
    uyari_mute_siniri:'Otomatik susturma uyarı eşiği', uyari_mute_saati:'Otomatik susturma süresi (saat)',
    spam_adet:'Spam mesaj eşiği', spam_sure:'Spam ölçüm aralığı (saniye)',
    raid_adet:'Raid giriş eşiği', raid_sure:'Raid ölçüm aralığı (saniye)',
    yeni_hesap_gun:'Yeni hesap alt yaş sınırı (gün)', etiket_siniri:'Toplu etiket sınırı',
    emoji_siniri:'Emoji sınırı', satir_siniri:'Satır sınırı',
    hosgeldin:'Karşılama kanalı', hosgeldin_baslik:'Karşılama başlığı',
    hosgeldin_mesaj:'Karşılama mesajı', cikis_mesaj:'Ayrılış mesajı',
    hosgeldin_dm_mesaj:'Yeni üyeye özel mesaj', sayac_kanal:'Üye sayacı kanalı',
    sayac_hedef:'Üye sayacı hedefi', kurallar_baslik:'Kurallar başlığı',
    kurallar_kanal:'Kurallar kanalı', destek_panel_kanal:'Destek paneli kanalı',
    destek_kategori_id:'Destek kategori kanalı', yetkili_rol_id:'Yetkili rolü',
    otorol:'Otomatik verilecek rol', kayit:'Doğrulama sistemi', kayit_kanal:'Doğrulama kanalı',
    kayit_rol:'Doğrulanan üye rolü', oda_panel_kanal:'Özel oda kontrol kanalı',
    oda_olustur_kanal:'Oda oluşturma ses kanalı', aikanal:'AI sohbet kanalı',
    aisor:'AI soru kanalı', ailog:'AI kayıt kanalı', ogretkanal:'Öğretme kanalı',
    ai_stili:'Asistan tarzı', ai_model:'AI modeli', ai_ozel_prompt:'Özel asistan talimatı',
    ai_sicaklik:'Yanıt çeşitliliği', ai_sinir:'Kullanıcı başına günlük sınır',
    ai_bekleme:'İstekler arası bekleme (saniye)', ai_emoji:'Yanıtlarda emoji kullanımı',
    asistan:'AI asistanı', ogretme:'Öğretme modu'
  };

  const protectionLabels = {
    link:'Reklam ve bağlantı filtresi', davet:'Discord davet filtresi', spam:'Spam koruması',
    flood:'Flood koruması', etiket:'Toplu etiket koruması', kufur:'Küfür filtresi',
    raid:'Anti-raid', nuke:'Anti-nuke', bot:'İzinsiz bot ekleme koruması',
    webhook:'Webhook koruması', yenihesap:'Yeni hesap kontrolü',
    dolandirici:'Dolandırıcılık filtresi', yetki:'Yetki değişikliği koruması',
    dosya:'Tehlikeli dosya filtresi', tekrar:'Tekrarlı mesaj filtresi',
    emoji:'Emoji spam filtresi', zalgo:'Zalgo temizliği', hayalet_ping:'Hayalet ping koruması',
    reklam:'Reklam filtresi', kisa_link:'Kısa bağlantı filtresi', ip_reklam:'IP reklam filtresi',
    nick_reklam:'İsim reklam filtresi', everyone:'@everyone / @here koruması',
    satir:'Satır spam filtresi', capraz:'Çapraz sunucu davet filtresi'
  };
  const featureLabels = {
    karsilama:'Üye karşılama', karsilama_dm:'Karşılama özel mesajı', ses_dm:'Ses kanalı bilgilendirmeleri',
    selam:'Selamlama sistemi', seviye:'Seviye sistemi', seviye_rol:'Seviye rolleri',
    talep_kapat:'Destek talebi kapatma', ai_sor:'AI soru komutu', ai_sohbet:'AI sohbet',
    ai_etiket:'AI etiketleme', link_cezasi:'Davet bağlantısı cezaları', member_rolu:'Üye rolü sistemi',
    ozel_oda:'Özel ses odaları', etiket_sistemi:'Etiket sistemi', otocevap:'Otomatik cevaplar'
  };
  const logLabels = {
    hepsi:'Genel log kanalı', guvenlik:'Güvenlik logları', gizli:'Gizli / özel loglar',
    mesaj:'Mesaj logları', uye:'Üye logları', rol:'Rol logları', kanal:'Kanal logları',
    ses:'Ses logları', moderasyon:'Moderasyon logları', davet:'Davet logları',
    ticket:'Destek logları', bot:'Bot logları'
  };

  const tabs = {
    general:{eyebrow:'GENEL AYARLAR',title:'Sunucu profili',description:"Morveth'in bu sunucudaki görünümünü ve temel davranışını düzenle."},
    security:{eyebrow:'GÜVENLİK MERKEZİ',title:'Koruma ve eşikler',description:'Sunucu korumalarını ve otomatik algılama eşiklerini yapılandır.'},
    welcome:{eyebrow:'ÜYE DENEYİMİ',title:'Karşılama sistemi',description:'Yeni üyeler, ayrılan üyeler ve sayaç mesajları için ayarları düzenle.'},
    logs:{eyebrow:'KAYIT MERKEZİ',title:'Log kanalları',description:'Olay türlerine göre kayıtların gönderileceği kanalları seç.'},
    roles:{eyebrow:'ÜYE YÖNETİMİ',title:'Roller ve doğrulama',description:'Yetkili, otomatik rol ve doğrulama sisteminin hedeflerini belirle.'},
    voice:{eyebrow:'SES SİSTEMİ',title:'Özel ses odaları',description:'Oda paneli ve oda oluşturma kanalını yapılandır.'},
    ai:{eyebrow:'MORVETH AI',title:'Asistan ayarları',description:'Sunucuya özel AI asistanının davranışını ve kanallarını düzenle.'},
    modules:{eyebrow:'ÖZELLİK YÖNETİMİ',title:'Modüller',description:'Bu sunucuda kullanılmasını istediğin özellikleri açıp kapat.'},
    support:{eyebrow:'DESTEK SİSTEMİ',title:'Destek merkezi',description:'Destek panelinin kanalını, kategorisini ve görünür metinlerini düzenle.'}
  };

  function setStatus(title, message) {
    byId('serverHealth').innerHTML = '<span class="health-dot"></span><span></span>';
    byId('serverHealth').lastElementChild.textContent = title;
    if (message) byId('serverSubtitle').textContent = message;
  }
  function deny(title,message) {
    byId('serverLoading').hidden = true;
    byId('serverContent').hidden = true;
    byId('serverDenied').hidden = false;
    byId('serverDeniedTitle').textContent = title;
    byId('serverDeniedText').textContent = message;
  }
  async function api(path, options={}) {
    if (!API_BASE) throw new Error('Dashboard API adresi henüz yapılandırılmamış.');
    const token=sessionStorage.getItem(TOKEN_KEY);
    if (!token) throw new Error('Discord oturumu bulunamadı. Yeniden giriş yap.');
    const headers=new Headers(options.headers||{});
    headers.set('Authorization','Bearer '+token);
    if (options.body) headers.set('Content-Type','application/json');
    const response=await fetch(API_BASE+path,{...options,headers,credentials:'omit',cache:'no-store'});
    const data=await response.json().catch(()=>({}));
    if(!response.ok){const error=new Error(data.error||data.message||'Dashboard API isteği başarısız.');error.status=response.status;throw error;}
    return data;
  }

  function clone(value){return JSON.parse(JSON.stringify(value));}
  function markDirty(){
    const dirty=JSON.stringify(state.settings)!==JSON.stringify(state.original);
    byId('saveChanges').disabled=!dirty||state.saving;
    byId('resetChanges').disabled=!dirty||state.saving;
    byId('saveState').textContent=state.saving?'Kaydediliyor…':dirty?'Kaydedilmemiş değişiklikler var':'Tüm değişiklikler kaydedildi';
    byId('saveBar').classList.toggle('is-dirty',dirty);
  }
  function updateValue(path,value){
    const parts=path.split('.');
    let target=state.settings;
    for(const key of parts.slice(0,-1)) target=target[key];
    target[parts[parts.length-1]]=value;
    markDirty();
  }
  function fieldWrap(label,control,help,full=false){
    const wrap=document.createElement('div');wrap.className='setting-field'+(full?' full':'');
    const title=document.createElement('label');title.className='setting-label';title.textContent=label;
    if(control.id) title.htmlFor=control.id;
    wrap.append(title,control);
    if(help){const hint=document.createElement('small');hint.className='setting-help';hint.textContent=help;wrap.append(hint);}
    return wrap;
  }
  function inputId(){return 'setting-'+Math.random().toString(36).slice(2,10);}
  function createInput(field){
    const id=inputId();
    let control;
    if(field.type==='color'){
      control=document.createElement('input');control.className='setting-color';control.type='color';control.id=id;
      const numeric=Number(field.value);control.value=typeof field.value==='string'&&/^#[0-9a-f]{6}$/i.test(field.value)?field.value:'#'+(Number.isFinite(numeric)?numeric:14950459).toString(16).padStart(6,'0').slice(-6);
      control.addEventListener('input',()=>updateValue(field.path,control.value));
      const row=document.createElement('div');row.className='setting-color-row';row.append(control);
      const code=document.createElement('code');code.textContent=control.value.toUpperCase();row.append(code);
      control.addEventListener('input',()=>{code.textContent=control.value.toUpperCase();});
      return fieldWrap(field.label,row,field.help,field.full);
    }else if(field.type==='select'){
      control=document.createElement('select');control.className='setting-select';control.id=id;
      for(const option of field.options||[]){
        const item=document.createElement('option');item.value=option.value;item.textContent=option.label;control.append(item);
      }
      control.value=String(field.value??'');
      control.addEventListener('change',()=>updateValue(field.path,control.value));
    }else if(field.type==='channel'||field.type==='role'){
      control=document.createElement('select');control.className='setting-select';control.id=id;
      const none=document.createElement('option');none.value='';none.textContent=field.type==='channel'?'Kanal seçilmedi':'Rol seçilmedi';control.append(none);
      const options=field.type==='channel'?state.channels:state.roles;
      const filtered=options.filter(item=>!field.channelTypes||field.channelTypes.includes(item.type));
      for(const option of filtered){
        const item=document.createElement('option');item.value=option.id;
        item.textContent=field.type==='channel'?(option.type==='category'?'▰ ':'# ')+option.name:option.name;
        control.append(item);
      }
      control.value=field.value==null?'':String(field.value);
      control.addEventListener('change',()=>updateValue(field.path,control.value||null));
    }else if(field.type==='textarea'){
      control=document.createElement('textarea');control.className='setting-textarea';control.id=id;control.maxLength=field.maxLength||2000;control.value=field.value??'';
      control.addEventListener('input',()=>updateValue(field.path,control.value));
    }else if(field.type==='number'){
      control=document.createElement('input');control.className='setting-input';control.type='number';control.id=id;
      control.min=field.min??0;control.max=field.max??100;control.step=field.step??1;control.value=field.value??0;
      control.addEventListener('input',()=>updateValue(field.path,control.value===''?0:(field.step&&field.step<1?Number(control.value):parseInt(control.value,10))));
    }else{
      control=document.createElement('input');control.className='setting-input';control.id=id;control.type='text';control.maxLength=field.maxLength||150;control.value=field.value??'';
      control.addEventListener('input',()=>updateValue(field.path,control.value));
    }
    return fieldWrap(field.label,control,field.help,field.full);
  }
  function createToggle(label,path,value,help){
    const wrap=document.createElement('div');wrap.className='setting-field setting-toggle';
    const copy=document.createElement('div');
    const title=document.createElement('span');title.className='setting-label';title.textContent=label;copy.append(title);
    if(help){const hint=document.createElement('small');hint.className='setting-help';hint.textContent=help;copy.append(hint);}
    const toggle=document.createElement('label');toggle.className='toggle-control';
    const input=document.createElement('input');input.type='checkbox';input.checked=Boolean(value);input.setAttribute('aria-label',label);
    const track=document.createElement('span');track.className='toggle-track';toggle.append(input,track);
    input.addEventListener('change',()=>updateValue(path,input.checked));
    wrap.append(copy,toggle);return wrap;
  }
  function group(title,description){
    const wrapper=document.createElement('section');wrapper.className='settings-group';
    const heading=document.createElement('h3');heading.className='settings-group-title';heading.textContent=title;wrapper.append(heading);
    if(description){const text=document.createElement('p');text.className='settings-group-description';text.textContent=description;wrapper.append(text);}
    const grid=document.createElement('div');grid.className='settings-grid';wrapper.append(grid);
    return {wrapper,grid};
  }
  function addFields(container,fields){
    for(const field of fields){
      if(!(field.path.split('.').reduce((obj,key)=>obj&&obj[key],state.settings)!==undefined)) continue;
      const value=field.path.split('.').reduce((obj,key)=>obj&&obj[key],state.settings);
      container.append(createInput({...field,value}));
    }
  }
  function sectionField(path,label,type,extra={}){
    const value=path.split('.').reduce((obj,key)=>obj&&obj[key],state.settings);
    return {path,label,type,value,...extra};
  }
  function addToggles(container,objectKey,labelMap){
    const values=state.settings[objectKey];
    if(!values||typeof values!=='object') return;
    for(const [key,value] of Object.entries(values)){
      const label=labelMap[key]||key;
      container.append(createToggle(label,objectKey+'.'+key,value));
    }
  }
  function renderTab(tab){
    state.activeTab=tab;
    document.querySelectorAll('.server-tab').forEach(button=>button.classList.toggle('active',button.dataset.tab===tab));
    const meta=tabs[tab];byId('sectionEyebrow').textContent=meta.eyebrow;byId('sectionTitle').textContent=meta.title;byId('sectionDescription').textContent=meta.description;
    const view=byId('settingsView');view.replaceChildren();
    const settings=state.settings;
    if(tab==='general'){
      let g=group('Temel görünüm','Bu ayarlar yalnızca seçili sunucuyu etkiler.');
      addFields(g.grid,[
        sectionField('prefix',labels.prefix,'text',{maxLength:5,help:'Örnek: mv!'}),
        sectionField('renk',labels.renk,'color',{help:'Morveth embed ve kartlarında kullanılacak vurgu rengi.'}),
        sectionField('isim_stili',labels.isim_stili,'select',{options:[{value:'suslu',label:'Süslü'},{value:'normal',label:'Normal'},{value:'ozel',label:'Özel'}]}),
        sectionField('sunucu_etiket',labels.sunucu_etiket,'text',{maxLength:40}),
        sectionField('footer_ek',labels.footer_ek,'text',{maxLength:100}),
      ]);
      g.wrapper.append(g.grid);view.append(g.wrapper);
      g=group('Bot davranışı','Komut yanıtlarında kullanılacak genel tutum.');
      if(settings.samimi_mod!==undefined)g.grid.append(createToggle(labels.samimi_mod,'samimi_mod',settings.samimi_mod));
      g.wrapper.append(g.grid);view.append(g.wrapper);
    }else if(tab==='security'){
      let g=group('Aktif korumalar','İhtiyacına göre korumaları açıp kapat. Kapatılan korumalar bu sunucuda devre dışı kalır.');
      addToggles(g.grid,'koruma',protectionLabels);view.append(g.wrapper);
      g=group('Algılama eşikleri','Düşük eşikler daha hassas, yüksek eşikler daha toleranslı davranır.');
      addFields(g.grid,[
        sectionField('davet_siniri',labels.davet_siniri,'number',{min:1,max:50}),
        sectionField('davet_ban_saati',labels.davet_ban_saati,'number',{min:1,max:168}),
        sectionField('spam_adet',labels.spam_adet,'number',{min:2,max:50}),
        sectionField('spam_sure',labels.spam_sure,'number',{min:1,max:120}),
        sectionField('raid_adet',labels.raid_adet,'number',{min:2,max:100}),
        sectionField('raid_sure',labels.raid_sure,'number',{min:1,max:300}),
        sectionField('yeni_hesap_gun',labels.yeni_hesap_gun,'number',{min:0,max:365}),
        sectionField('etiket_siniri',labels.etiket_siniri,'number',{min:1,max:50}),
        sectionField('emoji_siniri',labels.emoji_siniri,'number',{min:1,max:100}),
        sectionField('satir_siniri',labels.satir_siniri,'number',{min:1,max:100})
      ]);view.append(g.wrapper);
    }else if(tab==='welcome'){
      let g=group('Karşılama kanalı','Yeni üye ve ayrılış bildirimlerinin gönderileceği yer.');
      addFields(g.grid,[sectionField('hosgeldin',labels.hosgeldin,'channel',{channelTypes:['text','news']})]);view.append(g.wrapper);
      g=group('Mesaj şablonları','Boş bıraktığın metinlerde botun varsayılan mesajı kullanılabilir.');
      addFields(g.grid,[
        sectionField('hosgeldin_baslik',labels.hosgeldin_baslik,'text',{maxLength:120}),
        sectionField('hosgeldin_mesaj',labels.hosgeldin_mesaj,'textarea',{maxLength:1500,full:true}),
        sectionField('cikis_mesaj',labels.cikis_mesaj,'textarea',{maxLength:1500,full:true}),
        sectionField('hosgeldin_dm_mesaj',labels.hosgeldin_dm_mesaj,'textarea',{maxLength:1500,full:true})
      ]);view.append(g.wrapper);
      g=group('Sayaç ve kurallar','İlgili kanallar sunucu içinde seçilir.');
      addFields(g.grid,[
        sectionField('sayac_kanal',labels.sayac_kanal,'channel',{channelTypes:['text','news']}),
        sectionField('sayac_hedef',labels.sayac_hedef,'number',{min:0,max:10000000}),
        sectionField('kurallar_kanal',labels.kurallar_kanal,'channel',{channelTypes:['text','news']}),
        sectionField('kurallar_baslik',labels.kurallar_baslik,'text',{maxLength:100}),
        sectionField('oneri_kanal','Öneri kanalı','channel',{channelTypes:['text','news']}),
        sectionField('partner_kanal','Partnerlik kanalı','channel',{channelTypes:['text','news']}),
        sectionField('partner_mesaj','Partnerlik mesajı','textarea',{maxLength:1500,full:true})
      ]);view.append(g.wrapper);
    }else if(tab==='logs'){
      const g=group('Log hedefleri','Bir kanal seç. Boş seçim ilgili log türünü özel olarak kapatır.');
      const values=settings.log||{};
      for(const [key,value] of Object.entries(values)){
        const label=logLabels[key]||('Log: '+key);
        g.grid.append(createInput({path:'log.'+key,label,type:'channel',value,channelTypes:['text','news']}));
      }
      view.append(g.wrapper);
    }else if(tab==='roles'){
      let g=group('Yetkili ve otomatik roller','Botun kullanacağı rolleri seç. Rol hiyerarşisi Discord sunucu ayarlarında da uygun olmalı.');
      addFields(g.grid,[
        sectionField('yetkili_rol_id',labels.yetkili_rol_id,'role'),
        sectionField('otorol',labels.otorol,'role')
      ]);view.append(g.wrapper);
      g=group('Üye doğrulama','Doğrulama sistemi için kanal ve rol seç.');
      if(settings.kayit!==undefined)g.grid.append(createToggle(labels.kayit,'kayit',settings.kayit));
      addFields(g.grid,[
        sectionField('kayit_kanal',labels.kayit_kanal,'channel',{channelTypes:['text']}),
        sectionField('kayit_rol',labels.kayit_rol,'role')
      ]);view.append(g.wrapper);
    }else if(tab==='support'){
      let g=group('Destek kanalları','Ticket panelinin gönderileceği kanal ve ticketların açılacağı kategori.');
      addFields(g.grid,[
        sectionField('destek_panel_kanal',labels.destek_panel_kanal,'channel',{channelTypes:['text']}),
        sectionField('destek_kategori_id',labels.destek_kategori_id,'channel',{channelTypes:['category']})
      ]);view.append(g.wrapper);
      g=group('Panel görünümü','Üyelerin göreceği destek paneli başlık ve açıklaması.');
      addFields(g.grid,[
        sectionField('destek_baslik',labels.destek_baslik,'text',{maxLength:100}),
        sectionField('destek_aciklama',labels.destek_aciklama,'textarea',{maxLength:1000,full:true}),
        sectionField('destek_logo_url',labels.destek_logo_url,'text',{maxLength:500,full:true})
      ]);view.append(g.wrapper);
    }else if(tab==='voice'){
      const g=group('Özel oda kanalları','Oda paneli metin kanalında, oda oluşturma noktası ses kanalında bulunmalıdır.');
      addFields(g.grid,[
        sectionField('oda_panel_kanal',labels.oda_panel_kanal,'channel',{channelTypes:['text']}),
        sectionField('oda_olustur_kanal',labels.oda_olustur_kanal,'channel',{channelTypes:['voice','stage_voice']})
      ]);view.append(g.wrapper);
    }else if(tab==='ai'){
      let g=group('Asistan davranışı','Yalnızca bu sunucudaki AI özellikleri etkilenir.');
      if(settings.asistan!==undefined)g.grid.append(createToggle(labels.asistan,'asistan',settings.asistan));
      if(settings.ai_emoji!==undefined)g.grid.append(createToggle(labels.ai_emoji,'ai_emoji',settings.ai_emoji));
      if(settings.ogretme!==undefined)g.grid.append(createToggle(labels.ogretme,'ogretme',settings.ogretme));
      addFields(g.grid,[
        sectionField('ai_stili',labels.ai_stili,'select',{options:[{value:'kafa_dengi',label:'Kafa dengi'},{value:'resmi',label:'Resmî'},{value:'samimi',label:'Samimi'},{value:'ogretmen',label:'Öğretmen'},{value:'ozel',label:'Özel'}]}),
        sectionField('ai_model',labels.ai_model,'select',{options:[{value:'otomatik',label:'Otomatik'},{value:'llama',label:'Llama'},{value:'gemini',label:'Gemini'},{value:'deepseek',label:'DeepSeek'}]}),
        sectionField('ai_sicaklik',labels.ai_sicaklik,'number',{min:0,max:1,step:0.05}),
        sectionField('ai_sinir',labels.ai_sinir,'number',{min:1,max:100}),
        sectionField('ai_bekleme',labels.ai_bekleme,'number',{min:0,max:3600}),
        sectionField('aikanal',labels.aikanal,'channel',{channelTypes:['text']}),
        sectionField('aisor',labels.aisor,'channel',{channelTypes:['text']}),
        sectionField('ailog',labels.ailog,'channel',{channelTypes:['text']}),
        sectionField('ogretkanal',labels.ogretkanal,'channel',{channelTypes:['text']}),
        sectionField('ai_ozel_prompt',labels.ai_ozel_prompt,'textarea',{maxLength:2500,full:true})
      ]);view.append(g.wrapper);
    }else if(tab==='modules'){
      const g=group('Özellik anahtarları','Modülleri kapatmak komutları silmez; yalnızca ilgili sunucu özelliğini devre dışı bırakır.');
      addToggles(g.grid,'ozellik',featureLabels);
      view.append(g.wrapper);
    }
    if(!view.children.length){
      const empty=document.createElement('div');empty.className='setting-empty';
      empty.textContent='Bu bot sürümünde bu kategoriye ait düzenlenebilir ayar bulunamadı.';view.append(empty);
    }
    markDirty();
  }

  async function loadSettings(){
    setStatus('Ayarlar yükleniyor','Sunucu yapılandırması güvenli API üzerinden alınıyor.');
    const result=await api('/api/guild/'+encodeURIComponent(guildId)+'/config');
    state.guild=result.guild;state.settings=result.settings||{};state.original=clone(state.settings);
    state.channels=result.channels||[];state.roles=result.roles||[];
    byId('serverName').textContent=result.guild.name||'Sunucu';
    byId('serverBreadcrumbName').textContent=result.guild.name||'Sunucu';
    byId('serverSubtitle').textContent='Sunucuya özel Morveth yapılandırması';
    byId('serverShortId').textContent=guildId.slice(-6);
    const botHealth=await api('/api/health').catch(()=>({bot_ready:false}));
    byId('botState').textContent=botHealth.bot_ready?'Çevrimiçi':'Bağlanıyor';
    setStatus('Yetki doğrulandı','Ayarlar bu sunucuya özel olarak yüklendi.');
    byId('serverLoading').hidden=true;
    byId('serverContent').hidden=false;
    renderTab(state.activeTab);
  }

  async function saveSettings(){
    if(state.saving)return;
    state.saving=true;markDirty();
    try{
      const result=await api('/api/guild/'+encodeURIComponent(guildId)+'/config',{
        method:'PUT',body:JSON.stringify({settings:state.settings})
      });
      state.settings=result.settings||state.settings;state.original=clone(state.settings);
      byId('saveState').textContent='Değişiklikler kaydedildi';
      markDirty();
    }catch(error){
      byId('saveState').textContent=error.message||'Kaydetme başarısız';
      byId('saveBar').classList.add('is-dirty');
    }finally{state.saving=false;markDirty();}
  }

  async function start(){
    if(!/^\d{17,20}$/.test(guildId)){deny('Sunucu bağlantısı geçersiz','Geçerli bir Discord sunucu kimliği bulunamadı. Sunucu listesinden yeniden seçim yap.');return;}
    if(!sessionStorage.getItem(TOKEN_KEY)){deny('Discord girişi gerekli','Bu sayfayı açmak için önce Dashboard üzerinden Discord ile giriş yap.');return;}
    if(!API_BASE){deny('Dashboard API henüz bağlanmadı','Galactic Hosting tarafından verilen herkese açık HTTPS API adresi yapılandırıldığında panel etkinleşecek.');return;}
    try{
      const session=await api('/api/session');
      const guild=(session.guilds||[]).find(item=>String(item.id)===guildId);
      if(!guild){deny('Bu sunucuya erişim iznin yok','Bu sunucu Morveth tarafından doğrulanmadı veya Discord yönetim yetkin bulunmuyor.');return;}
      byId('serverIcon').textContent=(guild.name||'M').trim().slice(0,2).toLocaleUpperCase('tr-TR');
      if(guild.icon_url){const image=document.createElement('img');image.src=guild.icon_url;image.alt='';byId('serverIcon').replaceChildren(image);}
      byId('serverAccountName').textContent=session.user?.global_name||session.user?.username||'Discord kullanıcısı';
      if(session.user?.avatar_url){byId('serverAvatar').src=session.user.avatar_url;byId('serverAvatar').hidden=false;}
      byId('serverAccount').hidden=false;
      await loadSettings();
    }catch(error){
      if(error.status===401){sessionStorage.removeItem(TOKEN_KEY);deny('Oturum süresi dolmuş','Discord ile yeniden giriş yapman gerekiyor.');}
      else deny('Dashboard bağlantısı kurulamadı',error.message||'Beklenmeyen bağlantı hatası.');
    }
  }

  document.querySelectorAll('.server-tab').forEach(button=>button.addEventListener('click',()=>renderTab(button.dataset.tab)));
  byId('saveChanges')?.addEventListener('click',saveSettings);
  byId('resetChanges')?.addEventListener('click',()=>{state.settings=clone(state.original);renderTab(state.activeTab);});
  byId('refreshSettings')?.addEventListener('click',()=>loadSettings().catch(error=>byId('saveState').textContent=error.message));
  byId('serverLogout')?.addEventListener('click',()=>{sessionStorage.removeItem(TOKEN_KEY);location.href='dashboard.html';});
  start();
})();
