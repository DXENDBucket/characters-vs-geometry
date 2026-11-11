import { listPackage } from "@electron/asar";
import { fileURLToPath } from "node:url";

const archive = fileURLToPath(new URL("../release/win-unpacked/resources/app.asar", import.meta.url));
const tracks = listPackage(archive).filter(path => /\/dist\/audio\/.*\.mp3$/i.test(path.replaceAll("\\", "/")));
if (tracks.length) {
  throw new Error(`Background music is not cleared for distribution. Rebuild with npm run desktop:pack before uploading: ${tracks.join(", ")}`);
}
console.log("Steam content check passed: no background music MP3s in app.asar.");
