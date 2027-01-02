"""Morveth Dashboard API — Discord OAuth PKCE and private guild filtering.

This API is intended to run in the same process/container as the Morveth bot.
It returns only guilds that BOTH:
  1) contain the running Morveth bot, and
  2) grant the signed-in Discord user Manage Guild or Administrator.

No bot token, client secret, or database credential is sent to the browser.
"""
from __future__ import annotations

import os
import logging
import math
import time
from urllib.parse import urlparse

import aiohttp
from aiohttp import web

LOGGER = logging.getLogger("morveth.dashboard")
DISCORD_API = "https://discord.com/api/v10"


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
        if request.method == "OPTIONS":
            response = web.Response(status=204)
        else:
            response = await handler(request)
    except web.HTTPException as exc:
        # Keep the HTTP status while allowing the approved frontend to read the error.
        response = exc

    if origin == allowed_origin:
        response.headers["Access-Control-Allow-Origin"] = allowed_origin
        response.headers["Vary"] = "Origin"
        response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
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
    header = request.headers.get("Authorization", "")
    scheme, _, token = header.partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise web.HTTPUnauthorized(text="Discord ile giriş gerekli.")
    return token.strip()


async def health(request: web.Request):
    return web.json_response({"ok": True, "service": "morveth-dashboard-api"})


async def public_status(request: web.Request):
    """Public, read-only telemetry for the website status panel."""
    bot = request.app["bot"]
    online = bool(bot.is_ready())

    latency_ms = None
    if online:
        try:
            latency = float(bot.latency)
            if math.isfinite(latency) and latency >= 0:
                latency_ms = round(latency * 1000)
        except (TypeError, ValueError, AttributeError):
            latency_ms = None

    started_at = getattr(bot, "_morveth_status_started_at", None)
    uptime_seconds = 0
    if started_at is not None:
        uptime_seconds = max(0, int(time.monotonic() - started_at))

    return web.json_response({
        "ok": True,
        "online": online,
        "state": "online" if online else "starting",
        "latency_ms": latency_ms,
        "guild_count": len(bot.guilds) if online else 0,
        "uptime_seconds": uptime_seconds,
    })


async def oauth_exchange(request: web.Request):
    # The browser checks OAuth state; this endpoint additionally restricts the exact
    # configured redirect URI and accepts requests only from the GitHub Pages origin.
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

    # Only return guilds where the user can manage the server AND the bot is present.
    # Discord permission bits: ADMINISTRATOR=1<<3, MANAGE_GUILD=1<<5.
    required_bits = (1 << 3) | (1 << 5)
    bot_guild_ids = {str(guild.id) for guild in bot.guilds}
    available = []

    for guild in user_guilds:
        try:
            permissions = int(guild.get("permissions", "0"))
        except (TypeError, ValueError):
            continue

        guild_id = str(guild.get("id", ""))
        if not guild_id or not (permissions & required_bits) or guild_id not in bot_guild_ids:
            continue

        icon_hash = guild.get("icon")
        icon_url = None
        if icon_hash:
            extension = "gif" if str(icon_hash).startswith("a_") else "png"
            icon_url = f"https://cdn.discordapp.com/icons/{guild_id}/{icon_hash}.{extension}?size=128"

        available.append({
            "id": guild_id,
            "name": guild.get("name", "Sunucu"),
            "icon_url": icon_url,
        })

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

    app = web.Application(middlewares=[_cors])
    app["allowed_origin"] = allowed_origin
    app["bot"] = bot
    if not hasattr(bot, "_morveth_status_started_at"):
        bot._morveth_status_started_at = time.monotonic()
    app.router.add_route("OPTIONS", "/{tail:.*}", lambda request: web.Response(status=204))
    app.router.add_get("/api/health", health)
    app.router.add_get("/api/status", public_status)
    app.router.add_post("/api/oauth/exchange", oauth_exchange)
    app.router.add_get("/api/session", session_info)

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
