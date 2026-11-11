const { app } = require("electron");
const { initializeSteam } = require("../electron/steam.cjs");
app.whenReady().then(() => {
  const identity = initializeSteam({ enabled: true });
  console.log(JSON.stringify({ ok: true, appId: identity.appId, name: identity.name, identityVerified: true }));
  app.quit();
}).catch(error => { console.error(String(error)); app.exit(1); });
