import { listPackage } from "@electron/asar";
import { fileURLToPath } from "node:url";

const archive = fileURLToPath(new URL("../release/win-unpacked/resources/app.asar", import.meta.url));
const entries = listPackage(archive).map(path => path.replaceAll("\\", "/"));
const tracks = entries.filter(path => /\/dist\/audio\/.*\.mp3$/i.test(path));
if (tracks.length) {
  throw new Error(`Background music is not cleared for distribution. Rebuild with npm run desktop:pack before uploading: ${tracks.join(", ")}`);
}
for (const entry of ["/electron/steam-host-worker.cjs", "/electron/generated/coop-host.cjs", "/electron/generated/coop-version.json"]) {
  if (!entries.includes(entry)) throw Error(`Missing Steam co-op runtime: ${entry}. Run npm run desktop:pack.`);
}
console.log("Steam content check passed: no background music MP3s in app.asar.");
