interface Window {
  charsetDesktop?: {
    readonly musicAvailable?: boolean;
    readonly debugToolsAvailable?: boolean;
    readonly coop?: {
      copyCode(): Promise<void>;
      request(action: string, data?: unknown): Promise<unknown>;
      subscribe(callback: (event: { type: "battle" | "closed" | "ended"; connection?: string; text?: string; error?: string }) => void): () => void;
    };
    readonly identity: { mode: "local" | "steam"; appId?: number; steamId?: string; name?: string };
    loadProfile(): Promise<{ entries: Record<string, string> | null; recovered: boolean }>;
    setLanguage?(language: import("./localization/languages").Language): Promise<void>;
    syncAchievements?(earned: string[]): Promise<string[]>;
    writeProfile(entries: Record<string, string>): Promise<void>;
    exportSave(text: string): Promise<boolean>;
    importSave(): Promise<string | null>;
    exportReplay?(text: string): Promise<boolean>;
    importReplay?(): Promise<string | null>;
    readonly runtime: { electron: string; chromium: string; v8: string; platform: string; arch: string };
    onBeforeClose(callback: () => boolean | Promise<boolean>): void;
  };
}
