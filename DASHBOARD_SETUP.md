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
