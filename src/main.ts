import Phaser from "phaser";
import "./styles.css";
import { GAME_HEIGHT, GAME_WIDTH } from "./config";
import { CardSelectScene } from "./scenes/CardSelectScene";
import { ChapterSelectScene } from "./scenes/ChapterSelectScene";
import { ChapterGroupSelectScene } from "./scenes/ChapterGroupSelectScene";
import { GameScene } from "./scenes/GameScene";
import { LevelSelectScene } from "./scenes/LevelSelectScene";
import { SettingsScene } from "./scenes/SettingsScene";
import { MainMenuScene } from "./scenes/MainMenuScene";
import { CreditsScene } from "./scenes/CreditsScene";
import { CoopScene } from "./scenes/CoopScene";
import { EncyclopediaScene } from "./scenes/EncyclopediaScene";
import { StoryScene } from "./scenes/StoryScene";
import { TextQualityPlugin } from "./render/textQuality";
import { installHighDpiRenderer } from "./render/highDpiRenderer";
import { recoverSaveImport } from "./saveArchive";
import { installAudio } from "./audio/player";
import { flushGameStorage } from "./storage";
import { getLanguage } from "./i18n";

try { recoverSaveImport(); } catch (error) { console.error("Save recovery is pending", error); }
document.documentElement.lang = getLanguage();
const disposeAudio = installAudio();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "app",
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  pixelArt: false,
  audio: { noAudio: true },
  callbacks: { postBoot: installHighDpiRenderer },
  plugins: {
    scene: [{ key: "TextQuality", plugin: TextQualityPlugin, start: true }]
  },
  scene: [MainMenuScene, CreditsScene, CoopScene, ChapterGroupSelectScene, ChapterSelectScene, LevelSelectScene, SettingsScene, EncyclopediaScene, CardSelectScene, StoryScene, GameScene],
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    autoRound: true
  },
  render: {
    antialias: true,
    roundPixels: true
  }
});
game.events.once(Phaser.Core.Events.DESTROY, disposeAudio);

window.addEventListener("contextmenu", (event) => event.preventDefault());

window.charsetDesktop?.onBeforeClose(async () => {
  const battle = game.scene.getScene("GameScene") as GameScene;
  if (battle && (battle.scene.isActive() || battle.scene.isPaused()) && !await battle.prepareDesktopClose()) return false;
  await flushGameStorage();
  return true;
});
