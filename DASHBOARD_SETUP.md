# Morveth Dashboard — yayınlama ve kurulum

## Genel yapı

- Web sitesi ve dashboard arayüzü GitHub Pages üzerinde yayınlanır.
- Dashboard API, Discord botuyla aynı Python sürecinde çalışır.
- Tarayıcıya bot tokeni, Discord client secret veya veritabanı bağlantı bilgisi gönderilmez.
- API adresi, botun barındırıldığı sağlayıcının verdiği gerçek ve herkese açık HTTPS adresi olmalıdır.

Yayınlanan arayüz:
- Ana site: https://morvethbot.github.io/Morveth/
- Dashboard: https://morvethbot.github.io/Morveth/dashboard.html
- Sunucu paneli: https://morvethbot.github.io/Morveth/sunucu.html

## Discord OAuth2 ayarları

Discord Developer Portal → Morveth uygulaması → OAuth2 → Redirects bölümüne tam olarak şu URI eklenmelidir:

`https://morvethbot.github.io/Morveth/dashboard.html`

İstenen kapsamlar:
- `identify`
- `guilds`

Dashboard, Authorization Code + PKCE kullanır. OAuth erişim belirteci tarayıcıda yalnızca sekme oturum belleğinde tutulur. Backend, kullanıcının yetkilerini Discord API üzerinden doğrular ve sadece Morveth botunun da kurulu olduğu, kullanıcının `MANAGE_GUILD` veya `ADMINISTRATOR` iznine sahip olduğu sunucuları döndürür.

## Galactic Hosting üzerinde botu çalıştırma

Galactic Hosting'in resmî kılavuzu: https://docs.galactichosting.net/guides/host-bot

Resmî ücretsiz plan açıklamasında Python/Node.js botları için 1 GB RAM ve 5 GB depolama belirtilir: https://docs.galactichosting.net/guides/free-plan

1. Galactic Hosting panelinde çalışan eski sürümü durdur ve paneldeki dosyaları dışarıya yedekle.
2. Proje dosyalarını ZIP olarak yükle ve panelin Files bölümünde çıkart.
3. Başlangıç klasöründe `morveth.py`, `dashboard_api.py` ve `requirements.txt` aynı seviyede bulunmalıdır. Projenin gerektirdiği diğer Python modüllerini de koru.
4. Startup bölümünde Python runtime ve giriş dosyası olarak `morveth.py` seç.
5. `requirements.txt` içindeki bağımlılıkların başarıyla kurulduğunu Console bölümünden doğrula.
6. Gizli ayarları yalnızca hosting panelinin Environment Variables alanında tanımla.
7. Botu başlat; önce Discord'da basit bir komutla, sonra API sağlık adresiyle test et.

### Önemli: Dashboard API için HTTPS gereksinimi

Galactic Hosting'in bot yükleme ve Python kılavuzları bot sürecini çalıştırmayı açıklar; ücretsiz planda her sunucu için otomatik, herkese açık HTTPS web endpoint'i sağlandığını doğrulamaz.

Dashboard arayüzü GitHub Pages üzerinde HTTPS ile çalıştığından, tarayıcıdan API'ye erişebilmek için Galactic Hosting'in şu ikisini sağlaması gerekir:
- Bot sürecinin dinlediği TCP portuna dışarıdan erişim veya yönlendirme.
- Bu porta bağlı, geçerli sertifikalı herkese açık bir HTTPS URL.

Bu özelliklerin sunucuda etkin olup olmadığını Galactic Hosting desteğinden doğrulayın. Sadece panelde görünen dahili port veya ham HTTP adresi `API_BASE_URL` olarak kullanılamaz. HTTPS endpoint sağlanmıyorsa dashboard API ayrı bir HTTPS barındırma noktasında çalıştırılmalıdır.

## Ortam değişkenleri

Galactic Hosting panelinde, gerçek değerleri kendi Discord uygulaman ve hosting panelinden alarak tanımla:

```text
DISCORD_TOKEN=<Discord bot tokeni>
DISCORD_CLIENT_ID=1587556059688472636
DASHBOARD_REDIRECT_URI=https://morvethbot.github.io/Morveth/dashboard.html
DASHBOARD_ALLOWED_ORIGIN=https://morvethbot.github.io
DASHBOARD_API_PORT=<Galactic Hosting'in bu süreç için ayırdığı TCP portu>
```

Bazı hosting panelleri portu `PORT` değişkeniyle otomatik verir. Mevcut API kodu öncelikle `DASHBOARD_API_PORT`, ardından `PORT` ve `SERVER_PORT` değerlerini kullanır.

**Gizli bilgileri GitHub'a yüklemeyin.** Gerçek `DISCORD_TOKEN`, API anahtarları, veritabanı parolaları ve çalışan `.env` dosyası herkese açık depoda bulunmamalıdır.

## Bot entegrasyonu

`dashboard_api.py` botun çalışma klasöründe olmalıdır. Botun `setup_hook` metodunda API yalnızca bir kez başlatılmalıdır:

```python
from dashboard_api import start_dashboard_api

await start_dashboard_api(self)
```

Bunu yeni bot dosyasına eklemeden önce mevcut `setup_hook` ve import yapısını kontrol edin; aynı çağrıyı iki kez eklemeyin.

## Frontend yapılandırması

`dashboard-config.js` herkese açık bir dosyadır. İçinde yalnızca:
- Discord Application ID,
- herkese açık API HTTPS adresi,
- bot davet adresi,
- OAuth redirect URI

bulunabilir.

`API_BASE_URL`, Galactic Hosting'in verdiği gerçek HTTPS adresi doğrulanana kadar boş bırakılmıştır. Gerçek adres hazır olduğunda bu dosyaya `https://...` biçiminde, sondaki slash olmadan yazılmalıdır.

## API uçları

- `GET /api/health`: API sağlık ve bot hazır olma durumu.
- `POST /api/oauth/exchange`: Discord OAuth kodunu PKCE doğrulayıcısıyla değiştirir.
- `GET /api/session`: Discord kullanıcısını doğrular ve yönetebildiği, Morveth'in kurulu olduğu sunucuları listeler.

Dashboard ayrıca seçilen sunucu için şu yapılandırma uçlarını kullanır:

- `GET /api/guild/{guild_id}/config`: Sunucuya ait izin verilen ayarları ve kanal/rol seçeneklerini döndürür.
- `PUT /api/guild/{guild_id}/config`: İzin verilen ayar alanlarını doğrular ve botun kendi kaydetme işleviyle saklar.

Yazma uçları her istekte Discord OAuth access token'ını doğrular; kullanıcının `MANAGE_GUILD` veya `ADMINISTRATOR` iznine sahip olmasını ve Morveth'in seçilen sunucuda bulunmasını şart koşar. Kanal ve rol kimlikleri seçilen sunucunun gerçek kaynaklarıyla karşılaştırılır. İzin verilmeyen alanlar ve kaldırılmış ekonomi anahtarları reddedilir.

API, botun ana Python modülünde `sunucu(guild_id)` ve `kaydet()` işlevlerini arar. Giriş noktası farklı bir modüle taşınırsa bot sınıfına `dashboard_get_guild_config(guild_id)` ve `dashboard_save_config()` adapter işlevleri eklenebilir. Bu arayüz, dağıtıma almadan önce çalıştırılan 3.1 Pro dosyasıyla doğrulanmalıdır.

Bu uçlar botun yapılandırma verisini kaydeder; Discord sunucusunda doğrudan kanal/rol oluşturma veya moderasyon işlemi yapmaz. Bu işlemler için bot tarafında ayrı ve güvenli iş akışları gerekir.

## Yayın öncesi kontrol listesi

- [ ] Galactic Hosting'in public HTTPS endpoint sağladığı doğrulandı.
- [ ] `DASHBOARD_API_PORT` hosting panelindeki gerçek portla eşleşiyor.
- [ ] `dashboard-config.js` içindeki `API_BASE_URL` gerçek HTTPS adresini gösteriyor.
- [ ] Discord OAuth redirect URI birebir eşleşiyor.
- [ ] `/api/health` yanıtında `ok: true` ve bot çevrimiçiyken `bot_ready: true` görülüyor.
- [ ] Discord girişi yalnızca doğru sunucuları listeliyor.
- [ ] Gizli bilgiler depoya eklenmedi.
- [ ] Sunucu verileri ve yapılandırma dosyaları yedeklendi.
