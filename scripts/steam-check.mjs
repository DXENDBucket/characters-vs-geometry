import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import electron from "electron";
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
const child = spawn(electron, [fileURLToPath(new URL("./steam-check.cjs", import.meta.url))],
  { env, stdio: "inherit", windowsHide: true });
const timer = setTimeout(() => { console.error("Steam initialization timed out"); child.kill(); }, 30_000);
child.on("error", error => { clearTimeout(timer); console.error(error); process.exitCode = 1; });
child.on("exit", (code, signal) => {
  clearTimeout(timer);
  if (code !== 0) console.error("Steam check exit:", code, signal);
  process.exitCode = code ?? 1;
});
