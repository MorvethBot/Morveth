/* Public dashboard configuration.
   DISCORD_CLIENT_ID is the Application ID from Discord Developer Portal.
   API_BASE_URL must be an HTTPS URL for the Morveth dashboard API.
   Never put a Discord bot token or client secret in this file. */
window.MORVETH_DASHBOARD_CONFIG = Object.freeze({
  DISCORD_CLIENT_ID: "1587556059688472636",
  API_BASE_URL: "https://morveth.eternodes.qzz.io",
  BOT_INVITE_URL: "https://discord.com/oauth2/authorize?client_id=1587556059688472636&permissions=8&integration_type=0&scope=bot+applications.commands",
  REDIRECT_URI: "https://morvethbot.github.io/Morveth/dashboard.html"
});
