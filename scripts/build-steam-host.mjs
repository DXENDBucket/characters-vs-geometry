import { build } from "vite";
import { createRequire } from "node:module";
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
await build({ root, configFile: false, publicDir: false, build: {
  ssr: "src/multiplayer/steamHostExports.ts", outDir: "electron/generated", emptyOutDir: true,
  rollupOptions: { output: { format: "cjs", entryFileNames: "coop-host.cjs" } }
} });
const bundle = new URL("../electron/generated/coop-host.cjs", import.meta.url);
const { MAX_COOP_PLAYERS, BATTLE_RULES_VERSION } = createRequire(import.meta.url)(fileURLToPath(bundle));
await writeFile(new URL("../electron/generated/coop-version.json", import.meta.url), JSON.stringify({
  maxPlayers: MAX_COOP_PLAYERS, rules: BATTLE_RULES_VERSION,
  hash: createHash("sha256").update(await readFile(bundle)).digest("hex")
}));
