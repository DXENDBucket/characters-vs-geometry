const path = require("node:path");
const { createHash } = require("node:crypto");
const { createBattleCheckpointStore } = require("./battle-checkpoint.cjs");

const MAX_BYTES = 32 * 1024 * 1024;
const KEYS = new Set([
  "characters-vs-geometry-progress-v1", "characters-vs-geometry-language",
  "characters-vs-geometry-preferences", "characters-vs-geometry-keybindings",
  "characters-vs-geometry:last-card-loadout", "charset-save-import-recovery-v1"
]);
function validateEntries(entries) {
  if (!entries || typeof entries !== "object" || Array.isArray(entries)) throw new Error("Invalid profile entries");
  if (Object.keys(entries).length > 256) throw new Error("Too many profile entries");
  for (const [key, value] of Object.entries(entries)) {
    if ((!KEYS.has(key) && !/^charset-survival-v1:[A-Za-z0-9-]{1,64}$/.test(key)) || typeof value !== "string") {
      throw new Error("Invalid profile key or value");
    }
  }
}
function encodeProfile(entries) {
  validateEntries(entries);
  const checksum = createHash("sha256").update(JSON.stringify(entries)).digest("hex");
  const text = JSON.stringify({ format: "charset-desktop-profile", version: 1, checksum, entries });
  if (Buffer.byteLength(text) > MAX_BYTES) throw new Error("Desktop profile exceeds 32 MiB");
  return text;
}
function decodeProfile(text) {
  const data = JSON.parse(text);
  if (data?.format !== "charset-desktop-profile" || data.version !== 1) {
    const error = new Error("Unsupported desktop profile");
    error.code = "PROFILE_VERSION";
    throw error;
  }
  validateEntries(data.entries);
  if (data.checksum !== createHash("sha256").update(JSON.stringify(data.entries)).digest("hex")) throw new Error("Damaged desktop profile");
  return data.entries;
}
function profileDirectory(root, identity) {
  if (identity.mode === "local") return path.join(root, "LocalSaves");
  if (identity.mode !== "steam" || !/^\d{17}$/.test(identity.steamId)) throw new Error("Invalid Steam profile identity");
  return path.join(root, "SteamSaves", identity.steamId);
}
function createProfileStore(directory) {
  const primary = createBattleCheckpointStore(path.join(directory, "state.json"), MAX_BYTES, { compression: false });
  const backup = createBattleCheckpointStore(path.join(directory, "backups", "state.json"), MAX_BYTES, { compression: false });
  let lastGood;
  let repairNeeded = false;
  let queue = Promise.resolve();
  return {
    async read() {
      await queue;
      try {
        const text = await primary.read();
        if (text === undefined) return { entries: null, recovered: false };
        const entries = decodeProfile(text);
        lastGood = text;
        return { entries, recovered: false };
      } catch (error) {
        if (error.code === "PROFILE_VERSION") throw error;
        const text = await backup.read();
        if (text === undefined) throw error;
        const entries = decodeProfile(text);
        lastGood = text;
        repairNeeded = true;
        return { entries, recovered: true };
      }
    },
    write(entries) {
      const text = encodeProfile(entries);
      const operation = queue.then(async () => {
        if (lastGood === text && !repairNeeded) return;
        if (lastGood !== undefined) await backup.save(lastGood);
        await primary.save(text);
        lastGood = text;
        repairNeeded = false;
      });
      queue = operation.catch(() => {});
      return operation;
    }
  };
}

module.exports = { createProfileStore, profileDirectory, encodeProfile, decodeProfile };
