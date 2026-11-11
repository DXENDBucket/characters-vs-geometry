import type { BattleTransportFactory } from "../game/battleConnection";

export class SteamCoopClient {
  readonly address = "Steam P2P";
  token = "";
  constructor(private readonly bridge = window.charsetDesktop!.coop!) {}
  async request<T>(action: string, data?: unknown): Promise<T> {
    return await this.bridge.request(action, data) as T;
  }
  transport(): BattleTransportFactory {
    return events => {
      const connection = crypto.randomUUID();
      let closed = false, opened = false;
      const queued: string[] = [];
      let queuedSize = 0;
      const fail = (retryable: boolean) => {
        if (closed) return;
        closed = true; unsubscribe(); queued.length = 0; events.closed(retryable);
      };
      const unsubscribe = this.bridge.subscribe(event => {
        if (closed) return;
        if (event.type === "ended") { fail(false); return; }
        if (event.connection !== connection) return;
        if (event.type === "closed") { fail(true); return; }
        if (event.type === "battle" && typeof event.text === "string") {
          if (opened) events.message(event.text);
          else {
            queuedSize += event.text.length;
            if (queued.length >= 64 || queuedSize > 16 * 1024 * 1024) { fail(false); return; }
            queued.push(event.text);
          }
        }
      });
      void this.bridge.request("connect", { connection }).then(() => {
        if (closed) { void this.bridge.request("disconnect", { connection }).catch(() => {}); return; }
        opened = true; events.open();
        for (const text of queued) { if (closed) break; events.message(text); }
        queued.length = 0;
      }).catch(() => fail(false));
      return {
        send: text => {
          if (closed || !opened) throw Error("Steam battle connection closed");
          void this.bridge.request("send", { connection, text }).catch(() => fail(true));
        },
        close: () => {
          if (closed) return;
          closed = true; unsubscribe(); queued.length = 0;
          void this.bridge.request("disconnect", { connection }).catch(() => {});
        }
      };
    };
  }
}
