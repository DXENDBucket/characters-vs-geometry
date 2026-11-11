const APP_ID = 5595200;

function initializeSteam({ enabled, load = () => require("steamworks.js"), onReady = () => {} }) {
  if (!enabled) return { mode: "local" };
  const client = load().init(APP_ID);
  const steamId = String(client.localplayer.getSteamId().steamId64);
  if (!/^\d{17}$/.test(steamId) || !client.apps.isSubscribedApp(APP_ID)) {
    throw new Error("Steam account does not own Charset (5595200). Check the Developer Comp package.");
  }
  onReady(client);
  return { mode: "steam", appId: APP_ID, steamId, name: client.localplayer.getName() };
}

module.exports = { APP_ID, initializeSteam };
