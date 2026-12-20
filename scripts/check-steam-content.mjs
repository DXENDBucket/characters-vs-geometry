import { extractFile, listPackage } from "@electron/asar";
import { readFileSync } from "node:fs";
import { normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { createTypeScriptLoader } from "./helpers/load-typescript.mjs";

const archive = fileURLToPath(new URL("../release/win-unpacked/resources/app.asar", import.meta.url));
const entries = listPackage(archive).map(path => path.replaceAll("\\", "/"));
const { musicTracks } = createTypeScriptLoader()("src/audio/music.ts");
const tracks = Object.values(musicTracks);
for (const entry of entries.filter(path => /\.mp3$/i.test(path))) {
  if (!tracks.some(track => entry === `/dist/${track}`)) throw Error(`Unexpected music file: ${entry}`);
}
for (const file of [...tracks.map(track => `dist/${track}`), "electron/main.cjs", "electron/preload.cjs",
  "electron/steam.cjs", "src/data/achievements.json"]) {
  const source = file.startsWith("dist/") ? "public/" + file.slice(5) : file;
  if (!entries.includes("/" + file) || !extractFile(archive, normalize(file)).equals(readFileSync(new URL("../" + source, import.meta.url)))) {
    throw Error(`Missing or outdated packaged file: ${file}. Run npm run desktop:pack.`);
  }
}
for (const entry of ["/electron/steam-host-worker.cjs", "/electron/generated/coop-host.cjs", "/electron/generated/coop-version.json"]) {
  if (!entries.includes(entry)) throw Error(`Missing Steam co-op runtime: ${entry}. Run npm run desktop:pack.`);
}
console.log(`Steam content check passed: ${tracks.length} matching music tracks, Electron entry points and co-op runtime.`);
