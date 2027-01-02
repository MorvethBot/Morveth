# Morveth Dashboard — kurulum notları

## Yayınlanan sayfa

Dashboard arayüzü GitHub Pages üzerinde şu adreste açılır:

`https://morvethbot.github.io/Morveth/dashboard.html`

Mevcut ana sayfa tasarımı korunmuştur. Ana gezinme alanına Discord ile Giriş bağlantısı ve doğrulanmış hesap avatarı/ismi eklendi. Ana sayfada ayrıca Botu Ekle bağlantısı bulunur.

## Gerekli Discord ayarları

Discord Developer Portal > Morveth uygulaması:

1. OAuth2 bölümünde Redirects listesine tam olarak şu adresi ekleyin:
   `https://morvethbot.github.io/Morveth/dashboard.html`
2. OAuth2 yetkilendirmesinde `identify` ve `guilds` kapsamları kullanılır.
3. Bot ekleme bağlantısı aynı uygulamanın Client ID'sini kullanır.

## Frontend yapılandırması

`dashboard-config.js` dosyasında:

- `DISCORD_CLIENT_ID`: `1587556059688472636` (uygulamanın public Application ID / Client ID değeri).
- `API_BASE_URL`: HTTPS kullanan Dashboard API adresi.
- `BOT_INVITE_URL`: Morveth botunun Discord kurulum bağlantısı.
- `REDIRECT_URI`: GitHub Pages dashboard adresi; değiştirmeyin.

Bu dosya herkese açık yayınlanır. İçine bot tokeni, Discord client secret veya Neon bağlantı adresi koymayın.

## Dashboard API

`dashboard_api.py` Morveth botuyla aynı Python ortamında çalışacak şekilde hazırlanmıştır. Gerekli paket `aiohttp` zaten botun requirements dosyasında bulunmalıdır.

Eternodes ortam değişkenleri:

- `DISCORD_CLIENT_ID`: Discord uygulamasının Client ID'si.
- `DASHBOARD_REDIRECT_URI`: `https://morvethbot.github.io/Morveth/dashboard.html`
- `DASHBOARD_ALLOWED_ORIGIN`: `https://morvethbot.github.io`
- `DASHBOARD_API_PORT`: Hosting firmasının API için ayırdığı port.

MorvethBot sınıfının `setup_hook` metodunda, diğer başlangıç işlemlerinin yanına:

```python
from dashboard_api import start_dashboard_api
await start_dashboard_api(self)
```

eklenir.

API dışarıya HTTPS üzerinden sunulmalıdır. Eternodes yalnızca ham HTTP portu sağlıyorsa doğrudan GitHub Pages'ten çağrılamaz; HTTPS sağlayan bir ters proxy veya ayrı API barındırma noktası gerekir. API adresi kesinleşmeden `API_BASE_URL` doldurulmaz.

## Güvenlik filtresi

API, Discord OAuth access token'ını Discord'da doğrular. Ardından kullanıcının `ADMINISTRATOR` veya `MANAGE_GUILD` izni olan sunucularını alır ve bunları çalışan Morveth botunun `bot.guilds` listesiyle kesiştirir. Tarayıcıya yalnızca bu kesişim döndürülür. Başka sunucuların adları veya kimlikleri döndürülmez.

API şu aşamada giriş, profil ve güvenli sunucu listelemesini sağlar. Sunucu ayarlarını değiştiren endpoint'ler mevcut VERI şeması incelenmeden eklenmemiştir.


## Bot davet izni hakkında

Şu an kullanılan davet URL'sindeki `permissions=8`, Discord'da Administrator iznini ister. Bu izin sunucuda çok geniş yetkiler verir. Botun ihtiyaç duyduğu en düşük izin seti belirlenmeden bu değeri geniş kitleye açık bırakmayın; Discord Developer Portal'daki Installation ayarlarından gerekli izinleri gözden geçirin.

## Şu anki yayın durumu

Frontend dosyaları GitHub'a kaydedildi. Discord girişinin çalışması için `API_BASE_URL` doldurulmalı ve `dashboard_api.py` bot ile birlikte HTTPS üzerinden erişilebilir bir adreste çalıştırılmalıdır. API adresi hazır olmadan giriş düğmesi kurulum mesajı gösterir; sahte bir profil veya sunucu listesi göstermez.


## Eternodes yayınlama notu

Eternodes'un güncel plan açıklamasına göre ücretsiz sunucuda bir ana port ve HTTPS destekli bir alt alan adı bulunur. Bu API, ayrı bir ikinci bot süreci açmak yerine Morveth botuyla aynı Python sürecinde çalıştırılacak ve Eternodes'un ana portuna bağlanacaktır.

1. Eternodes panelinde sunucuya ait ücretsiz HTTPS alt alan adını oluşturun/etkinleştirin.
2. Sunucunun ana port bilgisini panelden alın. Bu portu `DASHBOARD_API_PORT` ortam değişkenine girin. Panel `PORT` ortam değişkenini kendisi sağlıyorsa ayrıca `DASHBOARD_API_PORT` gerekmez.
3. `dashboard_api.py` dosyasını `bot.py` ile aynı klasöre yükleyin.
4. MorvethBot sınıfının `setup_hook` metodunun en sonuna, diğer cog ve kalıcı view kayıtlarının ardından şu kodu ekleyin:

```python
from dashboard_api import start_dashboard_api
await start_dashboard_api(self)
```

5. Eternodes Variables bölümüne şu değişkenleri ekleyin:

```text
DISCORD_CLIENT_ID=1587556059688472636
DASHBOARD_REDIRECT_URI=https://morvethbot.github.io/Morveth/dashboard.html
DASHBOARD_ALLOWED_ORIGIN=https://morvethbot.github.io
DASHBOARD_API_PORT=<Eternodes ana port numarası>
```

6. Alt alan adının HTTPS adresi hazır olduğunda, bu adresi `dashboard-config.js` içindeki `API_BASE_URL` alanına yazın. Örnek biçim: `https://ornek-alt-alan-adi.eternodes.fr` (bu yalnızca biçim örneğidir; gerçek adres panelin verdiği adrestir).

API adresi tarayıcıdan erişilebilir olmadan Discord girişi etkinleşmez. Bot tokeni, Discord Client Secret veya Neon veritabanı bağlantı adresi hiçbir zaman `dashboard-config.js` dosyasına yazılmamalıdır.

Not: Botun `setup_hook` kodu bu web deposunda bulunmadığı için Eternodes'taki gerçek `bot.py` dosyasına otomatik olarak eklenmiş değildir. Yukarıdaki küçük entegrasyon satırları bot dosyasına uygulanmalıdır.


## Public Live Status endpoint

The homepage status panel reads `GET /api/status`. The endpoint reports only whether the bot is ready, Discord Gateway latency, connected guild count, and process uptime. It does not expose a bot token, guild identifiers, member lists, or private data.

When publishing a new `dashboard_api.py`, copy the updated file to the same Python environment as the running bot and restart it. The endpoint is served by the same API host configured in `dashboard-config.js` and uses the existing GitHub Pages CORS origin. Until that backend update is deployed, the website intentionally shows “Veri alınamıyor” instead of inventing live values.
