import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import electron from "electron";
import { once } from "node:events";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { renderStoreCapsules } from "./store-capsules.mjs";

const option = name => process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const audio = resolve(option("audio") ?? "Chars.mp3");
const ffmpeg = option("ffmpeg") ?? "ffmpeg";
const output = resolve(option("out") ?? "logs/trailer/desktop/Charset-trailer.mp4");
const stillsOnly = process.argv.includes("--stills");
const storeDir = option("store-assets");
const libraryDir = option("library-assets");
const fps = 30, rate = 11025;
const pcm = libraryDir ? new Float32Array() : readSoundtrack();
const seconds = libraryDir ? 50 : pcm.length / rate;
const frames = Math.ceil(seconds * fps);

function readSoundtrack() {
  const decoded = spawnSync(ffmpeg, ["-v", "error", "-i", audio, "-ac", "1", "-ar", String(rate), "-f", "f32le", "pipe:1"], { maxBuffer: 32 * 1024 * 1024 });
  assert.equal(decoded.status, 0, String(decoded.error ?? decoded.stderr));
  const samples = new Float32Array(Uint8Array.from(decoded.stdout).buffer);
  assert(samples.length / rate >= 47 && samples.length / rate <= 52, "This cut is staged for the approximately 50-second Chars track.");
  return samples;
}

// Pull the placement cuts slightly toward local transients without changing their order.
const hop = 110, energy = [];
for (let i = 0; i + hop < pcm.length; i += hop) {
  let sum = 0;
  for (let j = i + 1; j < i + hop; j++) sum += (pcm[j] - pcm[j - 1]) ** 2;
  energy.push(Math.sqrt(sum / hop));
}
function sync(at) {
  const center = Math.round(at * rate / hop);
  let best = center, score = 0;
  for (let i = center - 15; i <= center + 15; i++) {
    const rise = (energy[i] - energy[i - 3]) * (1 - Math.abs(i - center) * 0.037);
    if (rise > score) { best = i; score = rise; }
  }
  return Math.round(best * hop / rate * fps) / fps;
}
const actions = [
  [3.65, "F", 2, 2], [4.6, "E", 2, 5], [5.7, "R", 2, 4], [7.0, "C", 3, 3], [8.05, "E", 4, 3],
  [10.35, "I", 2, 3], [14.5, "I", 2, 3], [15.3, "E", 2, 5], [17, "I", 2, 3], [18, "E", 4, 3]
].map(([at, ...rest]) => [sync(at), ...rest]);
const cuts = Object.fromEntries(Object.entries({ heart: 19.5, ramp: 23.8, angel: 31.5, laser: 36.6, boss: 40.3, title: seconds - 4.3 })
  .map(([key, at]) => [key, sync(at)]));
const storeShots = Object.fromEntries([
  [11.5, "01-cross-your-words"], [20.8, "02-heart-rally"], [33.8, "04-ascension"]
].map(([at, name]) => [Math.round(at * fps), name]));
const stillFrames = [1.9, 7.8, 11.5, 15.5, 20.8, 22.6, 25.5, 27.5, 29.2, 33.1, 37.1, 39, 42.7, seconds - 1.4].map(at => Math.round(at * fps));
await mkdir(libraryDir ?? storeDir ?? dirname(output), { recursive: true });

const { _electron } = await import(option("playwright") ? pathToFileURL(resolve(option("playwright"))).href : "playwright");
const url = option("url") ?? "http://127.0.0.1:5173";
const profile = await mkdtemp(resolve(tmpdir(), "charset-trailer-"));
const env = { ...process.env, CHARSET_USER_DATA: profile, CHARSET_TEST: "1", CHARSET_DEV_URL: url };
for (const key of ["ELECTRON_RUN_AS_NODE", "CHARSET_STEAM", "SteamAppId"]) delete env[key];
let encoder, app;
try {
  app = await _electron.launch({ executablePath: electron, args: ["."], env });
  const page = await app.firstWindow();
  await page.waitForSelector("canvas", { state: "attached" });
  await page.setViewportSize(storeDir || libraryDir ? { width: 3200, height: 1800 } : { width: 1920, height: 1140 });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem("characters-vs-geometry-language", "en"));
  await page.route("**/src/main.ts*", async route => {
    const response = await route.fetch();
    const body = (await response.text()).replace("type: Phaser.AUTO", "type: Phaser.WEBGL");
    await route.fulfill({ response, body: `${body}\nwindow.trailerGame = game;` });
  });
  await page.reload();
  await page.waitForFunction(() => window.trailerGame?.scene.isActive("MainMenuScene"));
  await page.evaluate(async ({ actions, cuts, seconds, fps, storeCapture }) => {
    const game = window.trailerGame;
    const imported = path => import(performance.getEntriesByType("resource").map(entry => entry.name)
      .find(url => new URL(url).pathname === path) ?? path);
    const { createTowerWord } = await imported("/src/render/towerWord.ts");
    const { towerWordMatches } = await imported("/src/game/towerWords.ts");
    const { getEnemySkillState } = await imported("/src/game/skillState.ts");
    const { siegeRamSpeed } = await imported("/src/game/enemyCombatRules.ts");
    const { syncTowerFinalStats } = await imported("/src/game/unitStatRules.ts");
    const { changeTowerHealth, syncHealthBar } = await imported("/src/game/towerHealth.ts");
    const { BOARD_X, BOARD_Y, CELL_WIDTH, CELL_HEIGHT } = await imported("/src/config.ts");
    const cards = ["X", "A", "B", "D", "F", "I", "R", "E", "C"];
    const px = col => BOARD_X + (col + .5) * CELL_WIDTH;
    const py = lane => BOARD_Y + (lane + .5) * CELL_HEIGHT;
    const dt = 1000 / fps;
    let time = game.loop.now, scene, last = -1, actionIndex = 0;
    const { boss: bossAt, title: titleAt } = cuts;
    let shot = "opening";
    const pulses = [], fieldCues = [0.55, 4.5, 9.6, 14.7];
    let cueIndex = 0;
    const reveal = actions.find(([, card, lane, col]) => card === "I" && lane === 2 && col === 3)[0];
    const gold = "#ffd75a", cyan = "#9fdcff";
    game.loop.sleep();
    const tick = () => game.step(time += dt, dt);
    function battle(levelId, loadout = cards, difficulty = 3) {
      for (const active of game.scene.getScenes(true)) game.scene.stop(active.sys.settings.key);
      game.scene.start("GameScene", { levelId, selectedCards: loadout, seed: 135103, difficulty, persistProgress: false,
        policy: { version: 1, slotCount: loadout.length, allowedCards: loadout, reselectEnabled: false, pauseOnLocalModal: true } });
      tick();
      scene = game.scene.getScene("GameScene");
    }
    function spawn(kind, lane, x) {
      scene.runtime.spawnEnemy({ kind, lane, x, time: scene.battleTime, waveNumber: 1, waveWeight: 0,
        finalDamageReduction: scene.world.options.difficulty.finalDamageReduction });
      return scene.enemies.at(-1);
    }
    function wave(index) {
      for (let lane = 0; lane < 7; lane++) {
        spawn(index < 2 ? "circle" : "square2", lane, px(11) + (lane % 3) * 13);
        spawn(lane % 2 ? "triangle2" : "triangle3", lane, px(12.7) + lane * 5);
        if (index >= 3) spawn(lane % 2 ? "shootingTriangle" : "pentagon", lane, px(12) + lane * 6);
      }
    }
    function deploy(t, card, lane, column) {
      const target = scene.towers.find(tower => tower.inPlay && tower.lane === lane && tower.column === column);
      scene.selectCard(card);
      const result = scene.submitPlayerOperation("local", {
        type: "deploy", card, cell: { lane, column }, expected: target ? { kind: "tower", id: target.entityId } : null
      });
      if (result !== "deployed") throw Error(`At ${t}s: ${card} at ${lane}:${column}: ${result}`);
      pulses.push({ t, lane, column, upgrade: !!target });
      if (t === reveal) {
        const words = towerWordMatches(scene.towers).filter(match => match.active).map(match => match.definition.word);
        if (!words.includes("FIRE") || !words.includes("ICE")) throw Error(`Crossword activation failed: ${words}`);
        const front = scene.towers.filter(tower => tower.column === 7 || tower.column === 8);
        if (front.length !== 14 || front.some(tower => tower.hp !== tower.maxHp)) throw Error("Wounded or missing crossword front line");
      }
    }
    battle("5-7");
    function column(col, choose, level) {
      for (let lane = 0; lane < 7; lane++) {
        const tower = scene.spawnGeneratedTower(typeof choose === "function" ? choose(lane) : choose, lane, col, level);
        if (!tower) throw Error(`Could not stage column ${col}, lane ${lane}`);
        syncTowerFinalStats(tower, { towers: scene.towers });
        changeTowerHealth(tower, tower.maxHp - tower.hp);
        syncHealthBar(tower);
      }
    }
    column(0, "X", 3);
    column(1, "A", 2);
    column(7, "B", 4);
    column(8, "D", 5);

    const canvas = document.createElement("canvas");
    canvas.width = 1920; canvas.height = 1080;
    const ctx = canvas.getContext("2d", { alpha: false });
    ctx.imageSmoothingQuality = "high";
    const W = 1280, H = 720;
    const clamp = n => Math.max(0, Math.min(1, n));
    const smooth = n => { const a = clamp(n); return a * a * (3 - 2 * a); };
    const lerp = (a, b, f) => a + (b - a) * f;
    const mix = (a, b, f) => a.map((v, i) => lerp(v, b[i], f));
    const track = (t, keys) => {
      for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) {
        return mix(keys[i - 1].slice(1), keys[i].slice(1), smooth((t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])));
      }
      return keys.at(-1).slice(1);
    };
    function label(title, note, alpha, color = cyan) {
      ctx.save(); ctx.globalAlpha = alpha;
      const shade = ctx.createLinearGradient(0, 0, 565, 0);
      shade.addColorStop(0, "rgba(5,5,5,.97)"); shade.addColorStop(1, "rgba(5,5,5,0)");
      ctx.fillStyle = shade; ctx.fillRect(0, 584, 565, 97);
      ctx.fillStyle = color; ctx.fillRect(48, 606, 3, 48);
      ctx.font = "700 25px Arial"; ctx.fillStyle = "#f5f5f5"; ctx.fillText(title, 65, 628);
      ctx.font = "15px Arial"; ctx.fillStyle = "#d4d4d4"; ctx.fillText(note, 65, 652);
      ctx.restore();
    }
    function pulse(p, t) {
      const age = (t - p.t) / (p.upgrade ? .66 : .52);
      if (age < 0 || age > 1) return;
      const x = px(p.column), y = py(p.lane);
      const r = lerp(p.upgrade ? 25 : 32, p.upgrade ? 54 : 52, smooth(age));
      ctx.save(); ctx.globalAlpha = (1 - age) * .86; ctx.strokeStyle = p.upgrade ? gold : cyan;
      ctx.lineWidth = 1.8; ctx.strokeRect(x - r, y - r, r * 2, r * 2);
      for (let i = 0; i < 8; i++) {
        const angle = (i + .5) * Math.PI / 4, dx = Math.cos(angle), dy = Math.sin(angle);
        const spread = r + age * 25;
        ctx.beginPath(); ctx.moveTo(x + dx * spread, y + dy * spread);
        ctx.lineTo(x + dx * (spread + 8 * (1 - age)), y + dy * (spread + 8 * (1 - age))); ctx.stroke();
      }
      ctx.restore();
    }
    function cross(t) {
      const a = t - reveal;
      if (a < 0 || a > 4.4) return;
      const lit = smooth(a / .42), x = px(3), y = py(2);
      ctx.save();
      ctx.globalAlpha = .85 * (1 - smooth((a - 2.6) / 1.8));
      ctx.strokeStyle = gold; ctx.lineWidth = 1.8;
      const left = lerp(x, px(2) - 34, lit), right = lerp(x, px(5) + 34, lit);
      ctx.strokeRect(left, y - 35, right - left, 70);
      ctx.strokeStyle = cyan;
      const bottom = lerp(y, py(4) + 33, lit);
      ctx.strokeRect(x - 35, y - 35, 70, bottom - y + 35);
      ctx.font = "700 19px monospace";
      ctx.fillStyle = gold; ctx.fillText("FIRE", right + 13, y + 5);
      ctx.fillStyle = cyan; ctx.fillText("ICE", x - 17, bottom + 23);
      ctx.restore();
    }
    function formation() {
      ["X", "X", "C", "v", "E", "E"].forEach((id, col) => column(col, id, [8, 7, 3, 3, 4, 4][col]));
      column(6, lane => lane % 2 ? "k" : "H", 4);
      column(7, "D", 5);
    }
    const regulars = ["circle3", "square3", "triangleRam3", "shootingTriangle2", "trapezoid2", "triangle3", "diamond2"];
    const cubeEscort = ["circle", "square2", "triangle", "circle2", "square", "triangle2"];
    let nextBackground;
    function backgroundWave(shotIndex, waveIndex) {
      const roster = shot === "boss" ? cubeEscort : regulars;
      for (let lane = 0; lane < 7; lane++) {
        const seed = lane * 3 + shotIndex * 5 + waveIndex * 2;
        spawn(roster[seed % roster.length], lane, px((waveIndex ? 11 : 8.6) + (seed % 6) * .48));
      }
    }
    let heartTargets, ram, angel, laser, firstLaserAt, runway, launchAt;
    const charge = {};
    const witnessed = new Set();
    // Let real battle ticks build momentum before cutting to the approaching column.
    function approach(plans, seconds) {
      const units = [];
      for (let frame = 0; frame < Math.round(seconds * fps); frame++) {
        for (const [i, [delay, kind, lane, col]] of plans.entries()) {
          if (frame === Math.round(delay * fps)) units[i] = spawn(kind, lane, px(col));
        }
        tick();
      }
      return units;
    }
    function stageShot(next) {
      shot = next;
      if (shot === "title") { stageTitle(); return; }
      const varied = storeCapture && shot === "angel";
      const loadout = varied ? ["X", "I", "y", "E", "z", "H", "e", "w", "D", "B"] : ["X", "E", "C", "v", "H", "k", "D"];
      battle(shot === "boss" ? "1-5" : "5-7", loadout, 5);
      if (shot === "ramp") {
        // A rank-I triangle has room to land inside the board even after a long run-up.
        runway = approach([[4, "triangleRam", 3, 11.6], [4.5, "angelPentagonRam3", 1, 12.9],
          [0, "hexMace3", 5, 12.9]], 9.8).map(unit => ({ unit, start: unit.x }));
        ram = runway[0].unit;
      } else if (shot === "heart") {
        heartTargets = approach([2, 4, 2, 4, 3, 3].map((lane, i) =>
          [i % 2 ? 0 : 3.6, i % 2 ? "hexMace3" : "angelPentagonRam3", lane, 12.5 + i * .15]), 8);
      } else if (shot === "angel") {
        approach([2, 3, 4].flatMap(lane => [[0, "hexMace3", lane, 12.5], [3.5, "angelPentagonRam3", lane, 12.7]]), 8);
      }
      if (varied) {
        column(1, "X", 6);
        column(2, lane => lane % 2 ? "I" : "y", 3);
        column(4, lane => lane % 2 ? "z" : "E", 4);
        column(6, lane => lane % 2 ? "e" : "H", 4);
        column(7, lane => ["w", "D", "B"][lane % 3], 5);
      } else formation();
      backgroundWave(Object.keys(cuts).indexOf(shot), 0);
      nextBackground = cuts[shot] + 1.65;
      if (shot === "heart") {
        getEnemySkillState(spawn("heart3", 3, px(8.3)), "lead").sp = 4;
      } else if (shot === "ramp") {
        spawn("slopeTriangle3", 3, px(7.35));
        for (const lane of [1, 3, 5]) spawn("square3", lane, px(8.3));
      } else if (shot === "angel") {
        angel = spawn("archangelHeptagon3", 3, px(9.9));
        getEnemySkillState(angel, "ascension").sp = 15;
      } else if (shot === "laser") {
        laser = spawn("shootingPentagon3", 3, px(9.8));
        laser.attackAt = scene.battleTime + 420;
        firstLaserAt = laser.attackAt;
        for (const lane of [1, 2, 4, 5]) spawn("shootingPentagon3", lane, px(9 + lane * .38)).attackAt = scene.battleTime + lane * 235;
        for (const lane of [1, 3, 5]) spawn("square3", lane, px(8.2));
      } else if (shot === "boss") {
        if (scene.boss?.kind !== "cube") throw Error("The Cube did not spawn");
      }
    }
    function stageTitle() {
      for (const active of game.scene.getScenes(true)) game.scene.stop(active.sys.settings.key);
      game.scene.add("TrailerTitle", {
        create() {
          this.cameras.main.setBackgroundColor("#050505");
          this.logo = createTowerWord(this, ["C", "h", "a", "r", "s", "e", "t"], 139).setPosition(640, 348);
          for (const item of this.logo.list) item.setVisible(false);
        }
      }, true);
      tick();
    }
    function render(frame, composeTrailer = true) {
      if (frame !== last + 1) throw Error("Capture frames must run in order");
      last = frame;
      const t = frame / fps;
      const current = Object.keys(cuts).filter(key => t >= cuts[key]).at(-1) ?? "opening";
      if (current !== shot) stageShot(current);
      const titleScene = shot === "title";
      if (shot === "opening") {
        while (cueIndex < fieldCues.length && t >= fieldCues[cueIndex]) wave(cueIndex++);
        while (actionIndex < actions.length && t >= actions[actionIndex][0]) deploy(...actions[actionIndex++]);
      } else if (!titleScene && t >= nextBackground) {
        backgroundWave(Object.keys(cuts).indexOf(shot), 1 + Math.floor((t - cuts[shot]) / 2.2));
        nextBackground += 2.2;
      }
      if (titleScene) {
        const title = game.scene.getScene("TrailerTitle");
        title.logo.list.forEach((item, i) => {
          const age = t - titleAt - i * .135;
          item.setVisible(age >= 0).setScale(lerp(1.19, 1, smooth(age * 7))).setAlpha(smooth(age * 10));
        });
      }
      tick();
      if (shot === "heart" && heartTargets.slice(0, 4).some(enemy => enemy.lane === 3)) witnessed.add("heart pull");
      if (shot === "ramp") {
        for (const { unit, start } of runway) {
          if (!unit.inPlay || unit.highFlightStartedAt != null || unit.angelRamWingsTriggered || unit.maceVelocity > 0) continue;
          const speed = unit.maceVelocity != null ? Math.abs(unit.maceVelocity) : siegeRamSpeed(unit);
          const run = (start - unit.x) / CELL_WIDTH;
          if (!launchAt && run >= 1 && speed >= 2.5 * unit.baseStats.speed) charge[unit.kind] = [run, speed].map(n => +n.toFixed(1));
        }
        if (ram.highFlightStartedAt != null) { launchAt ??= t; witnessed.add("airborne ram"); }
        if (runway[1].unit.angelRamWingsTriggered) witnessed.add("pentagon vault");
        if (runway[2].unit.maceVelocity > 0) witnessed.add("mace impact");
      }
      if (shot === "ramp" && witnessed.has("airborne ram") && ram.highFlightStartedAt == null && ram.x < px(6))
        witnessed.add("backline landing");
      if (shot === "angel" && angel.skills.ascension.activeUntil > scene.battleTime) witnessed.add("ascension");
      if (shot === "laser" && laser.attackAt > firstLaserAt) witnessed.add("laser attack");
      if (!composeTrailer) return;
      ctx.setTransform(1.5, 0, 0, 1.5, 0, 0);
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#050505"; ctx.fillRect(0, 0, W, H);
      let camera;
      if (titleScene) camera = [1, 640, 380];
      else if (shot === "boss") {
        const { x, y } = scene.boss;
        camera = track(t - bossAt, [[0, 1.06, 735, 392], [2.15, 1.36, x - 145, y], [4.5, 2, x - 24, y]]);
      }
      else if (shot === "laser") camera = track(t - cuts.laser, [[0, 1.75, px(9), py(3)], [1.3, 1.56, px(8), py(3)], [3.8, 1.16, px(6), py(3)]]);
      else if (shot === "angel") camera = track(t - cuts.angel, [[0, 1.7, px(9), py(3)-55], [2, 1.55, px(8.7), py(3)-28], [4.8, 1.31, px(7), py(3)]]);
      else if (shot === "ramp") {
        const follow = launchAt == null ? 0 : smooth((t - launchAt) / .85);
        camera = [lerp(1.27, 1.18, follow), lerp(px(8.2), ram.x + CELL_WIDTH, follow), lerp(py(3), py(3) - 28, follow)];
      }
      else if (shot === "heart") camera = track(t - cuts.heart, [[0, 1.04, 762, 398], [1.1, 1.28, px(8.3), py(3)], [3.2, 1.45, px(8.4), py(3)], [4.9, 1.33, px(7.8), py(3)]]);
      else if (t < 3.4) camera = track(t, [[0, 1.16, 662, 406], [3.4, 1.07, 721, 400]]);
      else if (t < 14.2) camera = track(t, [[3.4, 1.25, 671, 403], [8.6, 1.42, 629, 408], [reveal, 1.62, 640, 422], [14.2, 1.35, 640, 411]]);
      else camera = track(t, [[14.2, 1.75, 604, 376], [16.7, 1.67, 616, 386], [19.5, 1.05, 715, 394]]);
      const newest = pulses.filter(p => t >= p.t && t - p.t < .16).at(-1);
      const kick = newest ? (1 - (t - newest.t) / .16) : 0;
      const z = camera[0] * (1 + kick * .021), offX = W / 2 - camera[1] * z + Math.sin(t * 90) * kick * 3;
      const offY = H / 2 - camera[2] * z + Math.cos(t * 95) * kick * 2;
      ctx.save(); ctx.translate(offX, offY); ctx.scale(z, z);
      ctx.drawImage(game.canvas, 0, 0, game.scale.width, game.scale.height);
      if (shot === "opening") { for (const p of pulses) pulse(p, t); cross(t); }
      ctx.restore();

      if (titleScene) {
        ctx.save(); ctx.textAlign = "center"; ctx.globalAlpha = smooth((t - titleAt - .9) / .48);
        ctx.fillStyle = "#f5f5f5"; ctx.font = "31px Arial"; ctx.fillText("字里行间", W / 2, 472);
        ctx.fillStyle = cyan; ctx.font = "700 17px Arial"; ctx.fillText("WISHLIST ON STEAM", W / 2, 541);
        ctx.restore();
      } else {
        const show = (start, end) => smooth((t - start) / .3) * smooth((end - t) / .3);
        if (t < 3.4) label("DEPLOY CHARACTERS", "Hold the line against geometry.", show(.3, 3.4));
        if (t >= 4 && t < 14.2) label("CROSS YOUR WORDS", t < reveal ? "One letter can complete two words." : "FIRE ignites. ICE slows.", show(4, 14.2), gold);
        if (t >= 14.3 && t < cuts.heart) label("LEVEL UP YOUR TOWERS", "Build on the same tile.", show(14.3, cuts.heart), gold);
        if (t >= bossAt + .25) label("THE CUBE", "Chapter I", show(bossAt + .25, titleAt), gold);
      }
      const cut = Math.max(...[3.4, 14.2, ...Object.values(cuts)].map(mark => Math.max(0, 1 - Math.abs(t - mark) / .115)));
      if (cut) { ctx.fillStyle = `rgba(210,230,242,${cut * .19})`; ctx.fillRect(0, 0, W, H); }
      const fade = Math.max(1 - smooth(t / .2), smooth((t - seconds + .37) / .37));
      if (fade) { ctx.fillStyle = `rgba(5,5,5,${fade})`; ctx.fillRect(0, 0, W, H); }
      return canvas;
    }
    window.trailerFrames = (start, end, stillFrames, onlyStills) => {
      const result = [];
      for (let frame = start; frame < end; frame++) {
        const image = render(frame);
        if (!onlyStills || stillFrames.includes(frame)) result.push([frame, image.toDataURL("image/jpeg", .92).split(",")[1]]);
      }
      return result;
    };
    function cleanStoreFrame(centerX, centerY, width) {
      ctx.resetTransform();
      ctx.globalAlpha = 1;
      const height = width * canvas.height / canvas.width;
      const sx = game.canvas.width / game.scale.width, sy = game.canvas.height / game.scale.height;
      const x = Math.max(0, Math.min(centerX - width / 2, game.scale.width - width));
      const y = Math.max(0, Math.min(centerY - height / 2, game.scale.height - height));
      ctx.drawImage(game.canvas, x * sx, y * sy, width * sx, height * sy, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL("image/png").split(",")[1];
    }
    const storeFraming = {
      "01-cross-your-words": [px(5.5), py(3), 710],
      "02-heart-rally": [px(8.1), py(3), 730],
      "04-ascension": [px(7.5), py(2.8), 745]
    };
    let capturedRamp = false;
    window.storeFrames = (start, end, picks) => {
      const files = [];
      for (let frame = start; frame < end; frame++) {
        render(frame, false);
        if (picks[frame]) files.push([`${picks[frame]}.png`, cleanStoreFrame(...storeFraming[picks[frame]])]);
        if (!capturedRamp && shot === "ramp" && ram.highFlightStartedAt != null && ram.x < px(6.15)) {
          files.push(["03-ram-breakthrough.png", cleanStoreFrame(px(6.3), py(2.3), 700)]);
          capturedRamp = true;
        }
      }
      return files;
    };
    window.storeDelFrames = () => {
      battle("AE-10", ["X", "E", "v", "H", "y", "#", "D", "B", "o"], 5);
      column(1, "X", 6);
      column(3, lane => lane % 2 ? "v" : "E", 3);
      column(5, lane => ["H", "y", "#"][lane % 3], 3);
      column(6, lane => lane % 2 ? "y" : "E", 4);
      column(7, lane => ["D", "B", "o"][lane % 3], 5);
      for (let lane = 0; lane < 7; lane++) {
        spawn(lane % 2 ? "chevronLeader" : "tilde3", lane, px(10 + lane % 3));
        spawn(lane % 2 ? "triangle2" : "parentheses2", lane, px(9 + lane % 3 * .4));
      }
      const boss = scene.boss;
      if (boss?.kind !== "del") throw Error("DEL did not spawn");
      // Start from a staged half-health encounter, after the earlier three-lane attack.
      boss.delSweep = { phase: "complete", startedAt: 0, homeX: boss.x, homeY: boss.y,
        previousInvincibleUntil: 0, sealedCells: [] };
      boss.hp = boss.maxHp * .49;
      const files = [];
      for (let frame = 0; frame < 160; frame++) {
        tick();
        const sweep = boss.delLaneSweep;
        if (frame === 63 && sweep?.phase === "warning") files.push(["del-warning.png", cleanStoreFrame(px(8.7), py(3), 770)]);
        if (sweep?.phase === "sweeping" && sweep.parts.length === 2 && sweep.parts[0].x < px(8.15) && !files.some(([name]) => name.startsWith("05"))) {
          files.push(["05-del-sweep.png", cleanStoreFrame(px(8.7), py(3), 770)]);
        }
      }
      if (files.length !== 2) throw Error("DEL warning or lane sweep was not captured");
      return files;
    };
    window.storeLogo = () => {
      stageTitle();
      const title = game.scene.getScene("TrailerTitle");
      title.cameras.main.setBackgroundColor("#000000");
      for (const item of title.logo.list) item.setVisible(true);
      tick();
      const logo = document.createElement("canvas");
      const sx = game.canvas.width / game.scale.width, sy = game.canvas.height / game.scale.height;
      const width = 952, height = 143;
      logo.width = Math.round(width * sx); logo.height = Math.round(height * sy);
      logo.getContext("2d").drawImage(game.canvas, (640 - width / 2) * sx, 285 * sy, width * sx, height * sy,
        0, 0, logo.width, logo.height);
      return logo.toDataURL("image/png");
    };
    window.trailerWitnessed = () => [...witnessed];
    window.trailerCharge = () => charge;
  }, { actions, cuts, seconds, fps, storeCapture: !!storeDir });

  if (storeDir || libraryDir) {
    const dir = libraryDir ?? storeDir;
    const saveImages = async images => {
      for (const [name, data] of images) await writeFile(resolve(dir, name), Buffer.from(data, "base64"));
    };
    if (!libraryDir) {
      const end = Math.max(...Object.keys(storeShots).map(Number)) + 1;
      let captureCount = 0;
      for (let start = 0; start < end; start += 60) {
        const shots = await page.evaluate(({ start, end, storeShots }) => window.storeFrames(start, end, storeShots),
          { start, end: Math.min(start + 60, end), storeShots });
        await saveImages(shots);
        captureCount += shots.length;
      }
      assert.equal(captureCount, Object.keys(storeShots).length + 1, "Missing a battlefield screenshot");
      await saveImages(await page.evaluate(() => window.storeDelFrames()));
    }
    const logoSource = await page.evaluate(() => window.storeLogo());
    await saveImages(await page.evaluate(renderStoreCapsules, { logoSource, library: !!libraryDir }));
    assert.deepEqual(errors, []);
    console.log(`Wrote Steam ${libraryDir ? "library artwork" : "screenshots and capsules"} to ${resolve(dir)}`);
  } else {
    const encoderDone = stillsOnly ? undefined : new Promise((resolve, reject) => {
      encoder = spawn(ffmpeg, ["-y", "-v", "warning", "-f", "image2pipe", "-framerate", String(fps), "-vcodec", "mjpeg", "-i", "pipe:0",
        "-i", audio, "-map", "0:v:0", "-map", "1:a:0", "-shortest", "-c:v", "libx264", "-preset", "fast", "-crf", "17",
        "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", output], { stdio: ["pipe", "ignore", "inherit"] });
      encoder.on("error", reject);
      encoder.on("close", code => code === 0 ? resolve() : reject(new Error(`FFmpeg exited with code ${code}`)));
      encoder.stdin.on("error", reject);
    });
    encoderDone?.catch(() => {});
    for (let i = 0; i < frames; i += 15) {
      const batch = await page.evaluate(({ start, end, stillFrames, stillsOnly }) => window.trailerFrames(start, end, stillFrames, stillsOnly),
        { start: i, end: Math.min(i + 15, frames), stillFrames, stillsOnly });
      for (const [frame, data] of batch) {
        const jpg = Buffer.from(data, "base64");
        if (stillFrames.includes(frame)) await writeFile(resolve(dirname(output), `trailer-${String(frame).padStart(4, "0")}.jpg`), jpg);
        if (encoder && !encoder.stdin.write(jpg)) await Promise.race([once(encoder.stdin, "drain"), encoderDone]);
      }
      if (i % 300 === 0) console.log(`Captured ${Math.min(i + 15, frames)}/${frames} frames`);
    }
    assert.deepEqual(errors, []);
    const witnessed = await page.evaluate(() => window.trailerWitnessed());
    console.log("Captured battle events:", witnessed);
    const charge = await page.evaluate(() => window.trailerCharge());
    console.log("Visible charge [cells, speed]:", charge);
    for (const kind of ["triangleRam", "angelPentagonRam3", "hexMace3"]) assert(charge[kind], `Missing ground charge: ${kind}`);
    for (const event of ["heart pull", "airborne ram", "backline landing", "pentagon vault", "mace impact", "ascension", "laser attack"])
      assert(witnessed.includes(event), `Missing battle footage: ${event}`);
    if (encoder) { encoder.stdin.end(); await encoderDone; }
    console.log(stillsOnly ? `Wrote preview frames in ${dirname(output)}` : `Encoded ${seconds.toFixed(2)}s: ${output}`);
  }
} finally {
  if (encoder?.exitCode === null) encoder.kill();
  if (app) await app.close();
  await rm(profile, { recursive: true, force: true, maxRetries: 15, retryDelay: 150 });
}
