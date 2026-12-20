import { initializeGameStorage } from "./storage";
import { configureDebugTools } from "./settings/debugTools";
import { syncDesktopLanguage } from "./i18n";
import { initializeAchievements } from "./achievements";
import { watchAchievements } from "./render/achievementMenu";

configureDebugTools(import.meta.env.DEV);

void initializeGameStorage(async (source, target) => {
  const { recoverSaveImport, exportSaveArchive, importSaveArchive } = await import("./saveArchive");
  recoverSaveImport(source);
  importSaveArchive(exportSaveArchive(source), target);
}).then(async () => {
  initializeAchievements();
  watchAchievements();
  await syncDesktopLanguage();
  await import("./main");
}).catch(error => {
  console.error("Charset startup failed", error);
  window.charsetDesktop?.onBeforeClose(() => true);
  const root = document.getElementById("app");
  if (root) root.textContent = "Unable to load the save. Please restart Charset. / \u65e0\u6cd5\u8bfb\u53d6\u5b58\u6863\uff0c\u8bf7\u91cd\u542f\u6e38\u620f\u3002";
});
