"""Morveth Dashboard API — OAuth PKCE, guild authorization and settings.

Runs in the same Python process as the Discord bot. Configuration writes are
restricted to an explicit allow-list and are persisted through the bot's own
kaydet() function. No bot token or database credential is returned to browsers.
"""
from __future__ import annotations

import copy
import inspect
import logging
import os
import re
import sys
from urllib.parse import urlparse

import aiohttp
from aiohttp import web

LOGGER = logging.getLogger("morveth.dashboard")
DISCORD_API = "https://discord.com/api/v10"
GUILD_ID_RE = re.compile(r"^\d{17,20}$")

# Only these scalar settings can be edited by the dashboard.
STRING_LIMITS = {
    "prefix": 5,
    "sunucu_etiket": 40,
    "footer_ek": 100,
    "destek_logo_url": 500,
    "destek_baslik": 100,
    "destek_aciklama": 1000,
    "kurallar_baslik": 100,
    "hosgeldin_baslik": 120,
    "hosgeldin_mesaj": 1500,
    "cikis_mesaj": 1500,
    "hosgeldin_dm_mesaj": 1500,
    "partner_mesaj": 1500,
    "ai_ozel_prompt": 2500,
    "ai_ad": 40,
    "ai_sahip_metin": 500,
}
BOOL_FIELDS = {"samimi_mod", "kayit", "asistan", "ogretme", "ai_emoji"}
INT_LIMITS = {
    "sayac_hedef": (0, 10_000_000),
    "davet_siniri": (1, 50),
    "davet_ban_saati": (1, 168),
    "uyari_mute_siniri": (1, 25),
    "uyari_mute_saati": (1, 168),
    "spam_adet": (2, 50),
    "spam_sure": (1, 120),
    "raid_adet": (2, 100),
    "raid_sure": (1, 300),
    "yeni_hesap_gun": (0, 365),
    "etiket_siniri": (1, 50),
    "emoji_siniri": (1, 100),
    "satir_siniri": (1, 100),
    "ai_sinir": (1, 100),
    "ai_bekleme": (0, 3600),
}
FLOAT_LIMITS = {"ai_sicaklik": (0.0, 1.0)}
ENUM_FIELDS = {
    "isim_stili": {"suslu", "normal", "ozel"},
    "ai_stili": {"kafa_dengi", "resmi", "samimi", "ogretmen", "ozel"},
    "ai_model": {"otomatik", "llama", "gemini", "deepseek"},
}
CHANNEL_FIELDS = {
    "hosgeldin", "sayac_kanal", "oneri_kanal", "kurallar_kanal",
    "destek_panel_kanal", "aikanal", "aisor", "ailog", "ogretkanal",
    "seviye_kanal", "oda_panel_kanal", "oda_olustur_kanal",
    "kayit_kanal", "destek_kategori_id",
}
ROLE_FIELDS = {"yetkili_rol_id", "otorol", "kayit_rol", "etiket_rol"}
ROOT_FIELDS = (
    set(STRING_LIMITS) | BOOL_FIELDS | set(INT_LIMITS) | set(FLOAT_LIMITS)
    | set(ENUM_FIELDS) | CHANNEL_FIELDS | ROLE_FIELDS | {"renk"}
)
NESTED_FIELDS = {"koruma", "ozellik", "log"}
REMOVED_FEATURE_KEYS = {"ekonomi", "market", "cuzdan", "banka", "bahis"}
LOG_KEYS = ("hepsi", "ceza", "mesaj", "giris", "ses", "rol", "kanal", "guvenlik", "ban", "mute", "isim", "davet", "gizli")

def _required_env(name: str) -> str:
    value = os.getenv(name, "").strip()
    if not value:
        raise RuntimeError(f"{name} ortam değişkeni tanımlı değil.")
    return value


@web.middleware
async def _cors(request: web.Request, handler):
    allowed_origin = request.app["allowed_origin"]
    origin = request.headers.get("Origin")
    if origin and origin != allowed_origin:
        raise web.HTTPForbidden(text="Origin not allowed.")

    try:
        response = web.Response(status=204) if request.method == "OPTIONS" else await handler(request)
    except web.HTTPException as exc:
        response = exc

    if origin == allowed_origin:
        response.headers["Access-Control-Allow-Origin"] = allowed_origin
        response.headers["Vary"] = "Origin"
        response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, PATCH, OPTIONS"
        response.headers["Access-Control-Allow-Headers"] = "Authorization, Content-Type"
        response.headers["Access-Control-Max-Age"] = "600"
    response.headers["Cache-Control"] = "no-store"
    return response


async def _discord_json(session: aiohttp.ClientSession, url: str, token: str):
    async with session.get(
        url,
        headers={"Authorization": f"Bearer {token}"},
        timeout=aiohttp.ClientTimeout(total=12),
    ) as response:
        if response.status == 401:
            raise web.HTTPUnauthorized(text="Discord oturumu geçersiz veya süresi dolmuş.")
        if response.status == 429:
            raise web.HTTPServiceUnavailable(text="Discord API hız sınırına ulaşıldı; tekrar deneyin.")
        if response.status != 200:
            raise web.HTTPBadGateway(text="Discord hesabı doğrulanamadı.")
        return await response.json()


def _bearer(request: web.Request) -> str:
    scheme, _, token = request.headers.get("Authorization", "").partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise web.HTTPUnauthorized(text="Discord ile giriş gerekli.")
    return token.strip()


async def _authorized_guild(request: web.Request, guild_id: str):
    if not GUILD_ID_RE.fullmatch(guild_id):
        raise web.HTTPBadRequest(text="Geçersiz sunucu kimliği.")

    bot = request.app["bot"]
    if not bot.is_ready():
        raise web.HTTPServiceUnavailable(text="Morveth henüz Discord'a bağlanmadı.")

    guild = bot.get_guild(int(guild_id))
    if guild is None:
        raise web.HTTPForbidden(text="Morveth bu sunucuda bulunmuyor.")

    token = _bearer(request)
    async with aiohttp.ClientSession() as session:
        user_guilds = await _discord_json(session, f"{DISCORD_API}/users/@me/guilds", token)

    for item in user_guilds:
        if str(item.get("id", "")) != guild_id:
            continue
        try:
            permissions = int(item.get("permissions", "0"))
        except (TypeError, ValueError):
            break
        if permissions & ((1 << 3) | (1 << 5)):
            return guild
        break
    raise web.HTTPForbidden(text="Bu sunucuyu yönetme yetkin doğrulanamadı.")


def _runtime_getter(request: web.Request):
    runtime = request.app["runtime"]
    getter = getattr(runtime, "sunucu", None) if runtime else None
    if callable(getter):
        return getter
    getter = getattr(request.app["bot"], "dashboard_get_guild_config", None)
    if callable(getter):
        return getter
    raise web.HTTPServiceUnavailable(text="Botun ayar deposu bulunamadı; dashboard entegrasyonu başlatılmamış.")


def _get_config(request: web.Request, guild_id: str):
    getter = _runtime_getter(request)
    try:
        config = getter(int(guild_id))
    except Exception as exc:
        LOGGER.exception("Guild config read failed.")
        raise web.HTTPServiceUnavailable(text="Sunucu ayarları okunamadı.") from exc
    if not isinstance(config, dict):
        raise web.HTTPServiceUnavailable(text="Bot ayar deposu beklenen formatta değil.")
    return config


def _save_runtime(request: web.Request):
    runtime = request.app["runtime"]
    save = getattr(runtime, "kaydet", None) if runtime else None
    if not callable(save):
        save = getattr(request.app["bot"], "dashboard_save_config", None)
    if not callable(save):
        raise web.HTTPServiceUnavailable(text="Botun kaydetme işlevi bulunamadı.")
    return save


def _channel_id(value, guild, key):
    if value in (None, "", 0, "0"):
        return None
    value = str(value)
    if not value.isdigit():
        raise web.HTTPBadRequest(text=f"{key}: geçersiz kanal kimliği.")
    channel = guild.get_channel(int(value))
    if channel is None:
        raise web.HTTPBadRequest(text=f"{key}: seçilen kanal bu sunucuda bulunamadı.")
    channel_type = getattr(getattr(channel, "type", None), "name", "")
    if key == "oda_olustur_kanal" and channel_type not in {"voice", "stage_voice"}:
        raise web.HTTPBadRequest(text="Oda oluşturma kanalı bir ses kanalı olmalı.")
    if key == "destek_kategori_id" and channel_type != "category":
        raise web.HTTPBadRequest(text="Destek kategorisi bir kategori olmalı.")
    if key not in {"oda_olustur_kanal", "destek_kategori_id"} and channel_type not in {"text", "news", "forum"}:
        raise web.HTTPBadRequest(text=f"{key}: metin kanalı seçmelisin.")
    return int(value)


def _role_id(value, guild, key):
    if value in (None, "", 0, "0"):
        return None
    value = str(value)
    if not value.isdigit() or guild.get_role(int(value)) is None:
        raise web.HTTPBadRequest(text=f"{key}: seçilen rol bu sunucuda bulunamadı.")
    return int(value)


def _safe_settings(config: dict) -> dict:
    settings = {}
    for key in ROOT_FIELDS:
        if key in config:
            value = config[key]
            if value is None or isinstance(value, (str, bool, int, float)):
                settings[key] = value

    for key in ("koruma", "ozellik", "log"):
        value = config.get(key)
        if not isinstance(value, dict):
            continue
        if key == "log":
            settings[key] = {
                name: str(value.get(name)) if value.get(name) else None
                for name in LOG_KEYS
            }
        else:
            settings[key] = {
                str(name): bool(flag)
                for name, flag in value.items()
                if isinstance(name, str) and name not in REMOVED_FEATURE_KEYS and isinstance(flag, bool)
            }
    return settings


def _resources(guild):
    channels = []
    for channel in guild.channels:
        kind = getattr(getattr(channel, "type", None), "name", "unknown")
        channels.append({
            "id": str(channel.id),
            "name": channel.name,
            "type": kind,
            "category_id": str(channel.category_id) if getattr(channel, "category_id", None) else None,
        })
    roles = [
        {"id": str(role.id), "name": role.name, "position": role.position}
        for role in guild.roles
        if not role.is_default() and not role.managed
    ]
    return {"channels": channels, "roles": roles}


async def health(request: web.Request):
    bot = request.app.get("bot")
    return web.json_response({
        "ok": True,
        "service": "morveth-dashboard-api",
        "bot_ready": bool(bot and bot.is_ready()),
    })


async def oauth_exchange(request: web.Request):
    _required_env("DISCORD_CLIENT_ID")
    if request.headers.get("Origin") != request.app["allowed_origin"]:
        raise web.HTTPForbidden(text="Origin not allowed.")
    try:
        payload = await request.json()
    except Exception:
        raise web.HTTPBadRequest(text="Geçersiz istek gövdesi.")

    code = str(payload.get("code", "")).strip()
    verifier = str(payload.get("code_verifier", "")).strip()
    redirect_uri = str(payload.get("redirect_uri", "")).strip()
    expected_redirect = _required_env("DASHBOARD_REDIRECT_URI")
    if not code or not verifier or len(verifier) < 43 or len(verifier) > 128:
        raise web.HTTPBadRequest(text="OAuth kodu veya PKCE doğrulayıcısı eksik.")
    if redirect_uri != expected_redirect:
        raise web.HTTPBadRequest(text="Redirect URI eşleşmiyor.")

    form = {
        "client_id": _required_env("DISCORD_CLIENT_ID"),
        "grant_type": "authorization_code",
        "code": code,
        "redirect_uri": expected_redirect,
        "code_verifier": verifier,
    }
    async with aiohttp.ClientSession() as session:
        async with session.post(
            "https://discord.com/api/oauth2/token",
            data=form,
            headers={"Content-Type": "application/x-www-form-urlencoded"},
            timeout=aiohttp.ClientTimeout(total=15),
        ) as response:
            result = await response.json(content_type=None)
            if response.status != 200 or not result.get("access_token"):
                LOGGER.warning("Discord OAuth token exchange failed (HTTP %s).", response.status)
                raise web.HTTPUnauthorized(text="Discord yetkilendirmesi doğrulanamadı.")

    return web.json_response({
        "access_token": result["access_token"],
        "token_type": result.get("token_type", "Bearer"),
        "expires_in": result.get("expires_in", 0),
    })


async def session_info(request: web.Request):
    token = _bearer(request)
    bot = request.app["bot"]
    if not bot.is_ready():
        raise web.HTTPServiceUnavailable(text="Morveth henüz Discord'a bağlanmadı.")

    async with aiohttp.ClientSession() as session:
        user = await _discord_json(session, f"{DISCORD_API}/users/@me", token)
        user_guilds = await _discord_json(session, f"{DISCORD_API}/users/@me/guilds", token)

    required_bits = (1 << 3) | (1 << 5)
    bot_guild_ids = {str(guild.id) for guild in bot.guilds}
    available = []
    for item in user_guilds:
        try:
            permissions = int(item.get("permissions", "0"))
        except (TypeError, ValueError):
            continue
        guild_id = str(item.get("id", ""))
        if not guild_id or not (permissions & required_bits) or guild_id not in bot_guild_ids:
            continue
        icon_hash = item.get("icon")
        icon_url = None
        if icon_hash:
            extension = "gif" if str(icon_hash).startswith("a_") else "png"
            icon_url = f"https://cdn.discordapp.com/icons/{guild_id}/{icon_hash}.{extension}?size=128"
        available.append({"id": guild_id, "name": item.get("name", "Sunucu"), "icon_url": icon_url})

    avatar_hash = user.get("avatar")
    avatar_url = None
    if avatar_hash:
        extension = "gif" if str(avatar_hash).startswith("a_") else "png"
        avatar_url = f"https://cdn.discordapp.com/avatars/{user['id']}/{avatar_hash}.{extension}?size=128"

    return web.json_response({
        "user": {
            "id": str(user.get("id", "")),
            "username": user.get("username", "Discord kullanıcısı"),
            "global_name": user.get("global_name"),
            "avatar_url": avatar_url,
        },
        "guilds": available,
    })


async def guild_config(request: web.Request):
    guild_id = request.match_info["guild_id"]
    guild = await _authorized_guild(request, guild_id)
    config = _get_config(request, guild_id)
    return web.json_response({
        "guild": {"id": str(guild.id), "name": guild.name},
        "settings": _safe_settings(config),
        **_resources(guild),
    })


def _apply_updates(config: dict, incoming: dict, guild):
    if not isinstance(incoming, dict) or not incoming:
        raise web.HTTPBadRequest(text="Kaydedilecek ayar bulunamadı.")
    unknown = set(incoming) - ROOT_FIELDS - NESTED_FIELDS
    if unknown:
        raise web.HTTPBadRequest(text="Desteklenmeyen ayar: " + ", ".join(sorted(unknown)[:5]))

    for key, value in incoming.items():
        if key in NESTED_FIELDS:
            current = config.get(key)
            if not isinstance(current, dict) or not isinstance(value, dict):
                raise web.HTTPBadRequest(text=f"{key} ayar yapısı geçersiz.")
            allowed_children = set(current) | (set(LOG_KEYS) if key == "log" else set())
            invalid = set(value) - allowed_children
            if invalid:
                raise web.HTTPBadRequest(text=f"{key} içinde desteklenmeyen alan: " + ", ".join(sorted(invalid)[:5]))
            for child, child_value in value.items():
                if child in REMOVED_FEATURE_KEYS:
                    raise web.HTTPBadRequest(text="Kaldırılmış özellik ayarları değiştirilemez.")
                if key in {"koruma", "ozellik"}:
                    if not isinstance(child_value, bool):
                        raise web.HTTPBadRequest(text=f"{child} değeri açık/kapalı olmalı.")
                    current[child] = child_value
                else:
                    current[child] = _channel_id(child_value, guild, f"log.{child}") if child_value else None
            continue

        if key not in config:
            raise web.HTTPBadRequest(text=f"{key} bu bot sürümünde bulunmuyor.")
        if key in STRING_LIMITS:
            if not isinstance(value, str) or len(value) > STRING_LIMITS[key]:
                raise web.HTTPBadRequest(text=f"{key} metni geçersiz veya çok uzun.")
            if key == "prefix" and (not value or any(ch.isspace() for ch in value)):
                raise web.HTTPBadRequest(text="Prefix boşluk içeremez ve boş bırakılamaz.")
        elif key in BOOL_FIELDS:
            if not isinstance(value, bool):
                raise web.HTTPBadRequest(text=f"{key} değeri açık/kapalı olmalı.")
        elif key in INT_LIMITS:
            low, high = INT_LIMITS[key]
            if isinstance(value, bool) or not isinstance(value, int) or not low <= value <= high:
                raise web.HTTPBadRequest(text=f"{key} için değer {low}-{high} aralığında olmalı.")
        elif key in FLOAT_LIMITS:
            low, high = FLOAT_LIMITS[key]
            if isinstance(value, bool) or not isinstance(value, (int, float)) or not low <= float(value) <= high:
                raise web.HTTPBadRequest(text=f"{key} için değer {low}-{high} aralığında olmalı.")
            value = float(value)
        elif key in ENUM_FIELDS:
            if value not in ENUM_FIELDS[key]:
                raise web.HTTPBadRequest(text=f"{key} için geçersiz seçenek.")
        elif key in CHANNEL_FIELDS:
            value = _channel_id(value, guild, key)
        elif key in ROLE_FIELDS:
            value = _role_id(value, guild, key)
        elif key == "renk":
            if isinstance(value, str) and re.fullmatch(r"#[0-9a-fA-F]{6}", value):
                value = int(value[1:], 16)
            if isinstance(value, bool) or not isinstance(value, int) or not 0 <= value <= 0xFFFFFF:
                raise web.HTTPBadRequest(text="Renk #RRGGBB biçiminde olmalı.")
        config[key] = value


async def update_guild_config(request: web.Request):
    guild_id = request.match_info["guild_id"]
    guild = await _authorized_guild(request, guild_id)
    try:
        payload = await request.json()
    except Exception:
        raise web.HTTPBadRequest(text="Geçersiz JSON gövdesi.")
    incoming = payload.get("settings") if isinstance(payload, dict) else None
    config = _get_config(request, guild_id)
    snapshot = copy.deepcopy(config)
    try:
        _apply_updates(config, incoming, guild)
        save = _save_runtime(request)
        result = save()
        if inspect.isawaitable(result):
            await result
    except web.HTTPException:
        config.clear()
        config.update(snapshot)
        raise
    except Exception as exc:
        config.clear()
        config.update(snapshot)
        LOGGER.exception("Guild config save failed.")
        raise web.HTTPInternalServerError(text="Ayarlar kaydedilemedi; değişiklikler geri alındı.") from exc

    LOGGER.info("Dashboard settings updated for guild %s.", guild_id)
    return web.json_response({"ok": True, "settings": _safe_settings(config)})


async def start_dashboard_api(bot):
    """Call once from MorvethBot.setup_hook()."""
    existing = getattr(bot, "_morveth_dashboard_runner", None)
    if existing:
        return

    allowed_origin = os.getenv(
        "DASHBOARD_ALLOWED_ORIGIN",
        "https://morvethbot.github.io",
    ).strip().rstrip("/")
    parsed = urlparse(allowed_origin)
    if parsed.scheme != "https" or not parsed.netloc:
        raise RuntimeError("DASHBOARD_ALLOWED_ORIGIN geçerli bir HTTPS origin olmalı.")

    # The bot is launched as the main Python module on the hosting panel.
    # A custom adapter can be attached to the bot if the entrypoint changes.
    runtime = inspect.getmodule(type(bot)) or sys.modules.get("__main__")
    app = web.Application(middlewares=[_cors], client_max_size=32 * 1024)
    app["allowed_origin"] = allowed_origin
    app["bot"] = bot
    app["runtime"] = runtime
    app.router.add_route("OPTIONS", "/{tail:.*}", lambda request: web.Response(status=204))
    app.router.add_get("/api/health", health)
    app.router.add_post("/api/oauth/exchange", oauth_exchange)
    app.router.add_get("/api/session", session_info)
    app.router.add_get("/api/guild/{guild_id}/config", guild_config)
    app.router.add_put("/api/guild/{guild_id}/config", update_guild_config)

    port_value = (
        os.getenv("DASHBOARD_API_PORT")
        or os.getenv("PORT")
        or os.getenv("SERVER_PORT")
        or "8080"
    )
    port = int(port_value)
    runner = web.AppRunner(app, access_log=None)
    await runner.setup()
    site = web.TCPSite(runner, host="0.0.0.0", port=port)
    await site.start()
    bot._morveth_dashboard_runner = runner
    LOGGER.info("Morveth Dashboard API started on port %s.", port)
