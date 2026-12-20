const APP_ID = 5595200;
const achievements = require("../src/data/achievements.json");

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

function syncAchievements(client, earned) {
  if (!client) return [];
  if (!Array.isArray(earned) || earned.length > achievements.length ||
      earned.some(id => !achievements.some(entry => entry.id === id))) throw Error("Invalid achievement IDs");
  const active = [];
  let changed = false;
  for (const { id } of achievements) {
    if (client.achievement.isActivated(id)) active.push(id);
    else if (earned.includes(id) && client.achievement.activate(id)) {
      active.push(id);
      changed = true;
    }
  }
  if (changed) client.stats.store();
  return active;
}

module.exports = { APP_ID, initializeSteam, syncAchievements };
