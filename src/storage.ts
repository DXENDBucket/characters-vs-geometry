let desktopStorage: Storage | undefined;
let flushDesktop: (() => Promise<void>) | undefined;

export function gameStorage(): Storage { return desktopStorage ?? window.localStorage; }

export async function initializeGameStorage(migrateLegacy?: (source: Storage, target: Storage) => void | Promise<void>) {
  const bridge = window.charsetDesktop;
  if (!bridge?.loadProfile) return;
  const { entries, recovered } = await bridge.loadProfile();
  const values = new Map<string, string>(Object.entries(entries ?? {}));
  let revision = recovered ? 1 : 0, savedRevision = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let saving: Promise<void> | undefined;
  const flush = async (): Promise<void> => {
    clearTimeout(timer);
    if (saving) { await saving; return flush(); }
    if (savedRevision === revision) return;
    const target = revision;
    const operation = bridge.writeProfile(Object.fromEntries(values));
    saving = operation;
    try { await operation; savedRevision = target; }
    finally { saving = undefined; }
    if (savedRevision !== revision) await flush();
  };
  const changed = () => {
    revision++;
    clearTimeout(timer);
    timer = setTimeout(() => { void flush().catch(error => console.error("Desktop save pending", error)); }, 500);
  };
  desktopStorage = {
    get length() { return values.size; },
    key: index => [...values.keys()][index] ?? null,
    getItem: key => values.get(key) ?? null,
    setItem(key, value) {
      value = String(value);
      if (values.get(key) === value) return;
      values.set(key, value); changed();
    },
    removeItem(key) { if (values.delete(key)) changed(); },
    clear() { if (values.size) { values.clear(); changed(); } }
  };
  flushDesktop = flush;
  // Only standalone desktop profiles migrate their old browser storage.
  // Steam accounts start isolated; players may explicitly import an archive.
  if (entries === null && bridge.identity.mode === "local") {
    if (!migrateLegacy) throw new Error("Missing desktop migration handler");
    await migrateLegacy(window.localStorage, desktopStorage);
    await flush();
  }
  if (recovered) await flush();
}

export async function flushGameStorage() { await flushDesktop?.(); }
