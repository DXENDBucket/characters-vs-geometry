import Phaser from "phaser";
import { navigateToScene } from "../render/sceneNavigation";
import { DEFAULT_DIFFICULTY, DIFFICULTY_MAX, DIFFICULTY_MIN } from "../config";
import { allCardDefinitions } from "../registry/cardDefinitions";
import { levelNodes, getLevelConfig } from "../data/levels";
import { isCardUnlocked, isLevelCompleted, unlockedCardSlotCount } from "../progress";
import { copyBattlePolicy } from "../game/battlePolicy";
import { RESELECT_UNLOCK_LEVEL } from "../game/loadoutReselection";
import { CoopClient, coopAddress } from "../multiplayer/coopClient";
import { SteamCoopClient } from "../multiplayer/steamCoopClient";
import type { CoopProfile, CoopState } from "../multiplayer/coopRoom";
import { MIN_COOP_PLAYERS } from "../multiplayer/coopLimits";
import { RemoteBattleSession } from "../render/remoteBattleSession";
import { playUiClick } from "../audio/player";
import { createTowerWord } from "../render/towerWord";
import type { CardId } from "../types";
import { getSelectedDifficulty, setSelectedDifficulty } from "../settings/preferences";
import { t } from "../i18n";
import { coopErrorMessage } from "../multiplayer/coopErrorMessage";

export class CoopScene extends Phaser.Scene {
  private root?: HTMLDivElement;
  private client?: CoopClient | SteamCoopClient;
  private actorId = "";
  private state?: CoopState;
  private profile?: CoopProfile;
  private timer?: ReturnType<typeof setTimeout>;
  private active = false;
  private choosing = false;
  private busy = false;
  private started = false;
  private error = "";
  private get steam() { return window.charsetDesktop?.identity.mode === "steam" && Boolean(window.charsetDesktop.coop); }
  constructor() { super("CoopScene"); }
  create() {
    this.active = true; this.choosing = false; this.busy = false; this.started = false;
    this.client = undefined; this.state = undefined; this.actorId = ""; this.error = "";
    this.cameras.main.setBackgroundColor("#050505");
    const title = createTowerWord(this, ["C", "h", "a", "r", "s", "e", "t"]).setPosition(this.scale.width / 2, 85).setScale(0.42);
    const resize = () => title.setVisible(window.innerWidth >= 600);
    window.addEventListener("resize", resize); resize();
    this.root = document.createElement("div"); this.root.className = "coop-screen";
    document.body.append(this.root); this.render();
    this.events.once("shutdown", () => {
      if (!this.started && this.client) void this.client.request("leave", {}).catch(() => {});
      this.active = false; clearTimeout(this.timer); this.root?.remove(); this.root = undefined;
      window.removeEventListener("resize", resize);
    });
  }
  private capture(name: string): CoopProfile {
    return { name: name.trim() || t("coop.player"), completed: levelNodes.filter(n => !getLevelConfig(n.id).story && isLevelCompleted(n.id)).map(n => n.id),
      policy: copyBattlePolicy({ version: 1, slotCount: unlockedCardSlotCount(),
        allowedCards: allCardDefinitions.filter(c => isCardUnlocked(c.id)).map(c => c.id),
        reselectEnabled: isLevelCompleted(RESELECT_UNLOCK_LEVEL), pauseOnLocalModal: false }) };
  }
  private element<K extends keyof HTMLElementTagNameMap>(tag: K, parent: HTMLElement, text?: string) {
    const node = document.createElement(tag); if (text !== undefined) node.textContent = text; parent.append(node); return node;
  }
  private button(parent: HTMLElement, text: string, action: () => void, disabled = false) {
    const button = this.element("button", parent, text); button.type = "button"; button.disabled = disabled || this.busy;
    button.onclick = () => { playUiClick(); action(); }; return button;
  }
  private render() {
    if (!this.root || this.choosing) return;
    this.root.replaceChildren();
    const main = this.element("main", this.root); main.className = "coop-content";
    const header = this.element("header", main);
    this.element("h1", header, t("coop.title"));
    this.button(header, t(this.state ? "coop.leave" : "menu.return"), () => void this.leave());
    const status = this.element("p", main, this.error); status.setAttribute("role", "status"); status.className = "coop-error";
    if (!this.state) {
      const form = this.element("form", main); form.onsubmit = e => e.preventDefault();
      const input = (label: string, value: string, id: string) => {
        const field = this.element("label", form, label); const node = this.element("input", field);
        node.value = value; node.id = id; node.autocomplete = "off"; return node;
      };
      const name = input(t("coop.name"), (this.steam ? window.charsetDesktop?.identity.name : undefined)?.slice(0, 24) || t("coop.player"), "coop-name"); name.maxLength = 24;
      const address = this.steam ? undefined : input(t("coop.address"), !import.meta.env.DEV && /^https?:$/.test(location.protocol) ? location.origin :
        `http://${location.hostname || "127.0.0.1"}:5180`, "coop-address");
      const code = input(t(this.steam ? "coop.steamCode" : "coop.code"), "", "coop-code"); code.maxLength = this.steam ? 20 : 12;
      const actions = this.element("div", form); actions.className = "coop-actions";
      const enter = (join: boolean) => {
        const values = { name: name.value, address: address?.value ?? "", code: code.value.trim() };
        void this.run(async () => {
          const client = this.steam ? new SteamCoopClient() : new CoopClient(coopAddress(values.address)); const profile = this.capture(values.name);
          const result = await client.request<{ token: string; actorId: string; state: CoopState }>(join ? "join" : "create", { profile, code: values.code });
          if (!this.active) { void client.request("leave", {}).catch(() => {}); return; }
          client.token = result.token; this.client = client; this.profile = profile; this.actorId = result.actorId; this.state = result.state;
          this.schedulePoll();
          if (!join && this.state.levelId) {
            this.state = await client.request<CoopState>("configure", { levelId: this.state.levelId, difficulty: getSelectedDifficulty() });
          }
        });
      };
      this.button(actions, t("coop.create"), () => enter(false)); this.button(actions, t("coop.join"), () => enter(true));
      return;
    }
    const state = this.state;
    this.element("h2", main, t("coop.room", { code: state.code, count: state.players.length, max: state.maxPlayers ?? 2 }));
    const address = this.element("p", main, this.client!.address); address.className = "coop-address";
    if (this.steam) this.button(header, t("coop.copy"), () => void this.run(async () => { await window.charsetDesktop!.coop!.copyCode(); }));
    const selection = this.element("div", main); selection.className = "coop-selection";
    const field = this.element("label", selection, t("coop.level"));
    const levels = this.element("select", field); levels.id = "coop-level";
    if (!state.levels.length) this.element("option", levels, t("coop.noLevels")).value = "";
    for (const id of state.levels) { const option = this.element("option", levels, id); option.value = id; }
    levels.value = state.levelId; levels.disabled = this.actorId !== "host" || this.busy;
    const difficultyLabel = this.element("label", selection, t("coop.difficulty")); const difficulty = this.element("select", difficultyLabel); difficulty.id = "coop-difficulty";
    for (let i = DIFFICULTY_MIN; i <= DIFFICULTY_MAX; i++) { const option = this.element("option", difficulty, String(i)); option.value = String(i); }
    difficulty.value = String(state.difficulty ?? DEFAULT_DIFFICULTY); difficulty.disabled = this.actorId !== "host" || this.busy;
    const configure = () => void this.command("configure", { levelId: levels.value, difficulty: Number(difficulty.value) });
    levels.onchange = configure; difficulty.onchange = configure;
    const list = this.element("div", main); list.className = "coop-players";
    for (let index = 0; index < (state.maxPlayers ?? 2); index++) {
      const player = state.players[index]; const row = this.element("section", list); row.className = "coop-player";
      this.element("h3", row, `${index === 0 ? t("coop.host") : t("coop.teammate", { index })} · ${player?.name ?? t("coop.waiting")}${player?.id === this.actorId ? t("coop.you") : ""}`);
      this.element("p", row, player?.cards.length ? player.cards.join("  ") : t("coop.noCards"));
      const ready = this.element("span", row, t(player?.ready ? "coop.ready" : "coop.notReady")); ready.className = player?.ready ? "coop-ready" : "";
    }
    const me = state.players.find(p => p.id === this.actorId)!;
    const actions = this.element("div", main); actions.className = "coop-actions";
    this.button(actions, t("coop.choose"), () => void this.chooseCards(), !state.levelId);
    this.button(actions, t(me.ready ? "coop.unready" : "coop.prepare"), () => void this.command("ready", { ready: !me.ready }), !me.cards.length);
    if (this.actorId === "host") this.button(actions, t("coop.start"), () => void this.command("start", {}),
      state.players.length < MIN_COOP_PLAYERS || state.players.some(p => !p.ready));
  }
  private async run(action: () => Promise<void>) {
    if (this.busy) return; this.busy = true; this.error = "";
    this.root?.querySelectorAll("button").forEach(b => b.disabled = true);
    try { await action(); } catch (error) { console.warn("Co-op request failed", error); this.error = coopErrorMessage(error); }
    finally { this.busy = false; if (this.active) this.render(); }
  }
  private command(action: string, data: unknown) {
    return this.run(async () => {
      this.state = await this.client!.request<CoopState>(action, data);
      if (action === "configure" && this.actorId === "host") setSelectedDifficulty(this.state.difficulty);
    });
  }
  private schedulePoll() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.poll(), 500);
  }
  private async poll() {
    if (!this.active || !this.client) return;
    try {
      const state = await this.client.request<CoopState>("room");
      if (!this.active) return;
      const changed = JSON.stringify(state) !== JSON.stringify(this.state); this.state = state;
      if (state.phase === "closed") throw new Error(state.error ?? "Room is closed");
      if (state.phase === "battle" && !this.started) { this.beginBattle(); return; }
      if (changed && !this.busy) this.render();
    } catch (error) { console.warn("Co-op polling failed", error); this.error = coopErrorMessage(error); this.render(); }
    if (this.active) this.schedulePoll();
  }
  private async chooseCards() {
    await this.command("ready", { ready: false });
    if (this.error || !this.active || !this.state) return;
    this.choosing = true; this.root!.hidden = true;
    const done = (cards?: CardId[]) => {
      this.choosing = false; if (!this.active) return false;
      this.root!.hidden = false;
      if (cards) void this.command("loadout", { cards }); else this.render();
      return true;
    };
    this.scene.launch("CardSelectScene", { levelId: this.state.levelId, difficulty: this.state.difficulty,
      reselect: { selectedCards: this.state.players.find(p => p.id === this.actorId)!.cards,
        policy: this.profile!.policy, onConfirm: (cards: CardId[]) => done(cards), onCancel: () => done() } });
  }
  private beginBattle() {
    this.started = true; const client = this.client!;
    const notice = document.createElement("div"); notice.className = "coop-connection";
    const label = document.createElement("span"); notice.append(label);
    const exit = document.createElement("button"); exit.textContent = t("coop.exit"); notice.append(exit);
    document.body.append(notice);
    let unsubscribe = () => {};
    const remote = new RemoteBattleSession(this.game, { actorId: this.actorId, transport: client.transport(),
      onExit: () => { unsubscribe(); notice.remove(); void client.request("leave", {}).catch(() => {}); this.game.scene.start("MainMenuScene"); } });
    exit.onclick = () => remote.close();
    unsubscribe = remote.connection.subscribe(status => {
      notice.hidden = status === "ready";
      label.textContent = t(status === "failed" ? "coop.disconnected" : status === "reconnecting" ? "coop.reconnecting" : "coop.syncing");
    });
    this.scene.stop(); remote.start();
  }
  private async leave() {
    await this.run(async () => { if (this.client) await this.client.request("leave", {}).catch(() => {}); });
    navigateToScene(this, "MainMenuScene");
  }
}
