import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { once } from "node:events";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const option = name => process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const audio = resolve(option("audio") ?? "Chars.mp3");
const ffmpeg = option("ffmpeg") ?? "ffmpeg";
const output = resolve(option("out") ?? "logs/trailer/Charset-trailer-draft.mp4");
const stillsOnly = process.argv.includes("--stills");
const fps = 30, rate = 11025;
const decoded = spawnSync(ffmpeg, ["-v", "error", "-i", audio, "-ac", "1", "-ar", String(rate), "-f", "f32le", "pipe:1"], { maxBuffer: 32 * 1024 * 1024 });
assert.equal(decoded.status, 0, String(decoded.error ?? decoded.stderr));
const pcm = new Float32Array(Uint8Array.from(decoded.stdout).buffer);
const seconds = pcm.length / rate;
assert(seconds >= 47 && seconds <= 52, "This cut is staged for the approximately 50-second Chars track.");
const frames = Math.ceil(seconds * fps);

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
  [0.34, "X", 5, 2], [0.98, "A", 2, 1], [1.62, "B", 2, 7], [2.44, "D", 3, 7], [3.4, "A", 4, 1],
  [8.55, "F", 2, 2], [9.27, "E", 2, 5], [10.08, "R", 2, 4], [11.16, "C", 3, 3], [12.28, "E", 4, 3],
  [15.44, "I", 2, 3],
  [23.58, "I", 2, 3], [24.42, "E", 2, 5], [26.05, "I", 2, 3], [27.08, "E", 4, 3],
  [28.50, "I", 2, 3], [31.08, "I", 2, 3], [33.54, "I", 2, 3]
].map(([at, ...rest]) => [sync(at), ...rest]);
const bossAt = sync(35.38), titleAt = sync(seconds - 4.30);
const stillFrames = [1.9, 9.8, 16.35, 25, 30.4, 36.9, 42.2, seconds - 1.4].map(at => Math.round(at * fps));
await mkdir(dirname(output), { recursive: true });

const { chromium } = await import(option("playwright") ? pathToFileURL(resolve(option("playwright"))).href : "playwright");
const browser = await chromium.launch({ executablePath: option("browser"), headless: true,
  args: ["--disable-renderer-backgrounding", "--enable-unsafe-swiftshader"] });
let encoder;
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1140 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem("characters-vs-geometry-language", "en"));
  await page.route("**/src/main.ts*", async route => {
    const response = await route.fetch();
    const body = (await response.text()).replace("type: Phaser.AUTO", "type: Phaser.WEBGL");
    await route.fulfill({ response, body: `${body}\nwindow.trailerGame = game;` });
  });
  await page.goto(option("url") ?? "http://127.0.0.1:5173");
  await page.waitForFunction(() => window.trailerGame?.scene.isActive("MainMenuScene"));
  await page.evaluate(async ({ actions, bossAt, titleAt, seconds, fps }) => {
    const game = window.trailerGame;
    const imported = path => import(performance.getEntriesByType("resource").map(entry => entry.name)
      .find(url => new URL(url).pathname === path) ?? path);
    const { createTowerWord } = await imported("/src/render/towerWord.ts");
    const { towerWordMatches } = await imported("/src/game/towerWords.ts");
    const { BOARD_X, BOARD_Y, CELL_WIDTH, CELL_HEIGHT } = await imported("/src/config.ts");
    const cards = ["X", "A", "B", "D", "F", "I", "R", "E", "C"];
    const px = col => BOARD_X + (col + .5) * CELL_WIDTH;
    const py = lane => BOARD_Y + (lane + .5) * CELL_HEIGHT;
    const dt = 1000 / fps;
    let time = game.loop.now, scene, last = -1, actionIndex = 0;
    let bossScene = false, titleScene = false;
    const pulses = [], fieldCues = [0.55, 5.5, 14.6, 20.7, 27.8, 32.4];
    let cueIndex = 0;
    const reveal = actions.find(([, card, lane, col]) => card === "I" && lane === 2 && col === 3)[0];
    const gold = "#ffd75a", cyan = "#9fdcff";
    game.loop.sleep();
    const tick = () => game.step(time += dt, dt);
    function battle(levelId) {
      for (const active of game.scene.getScenes(true)) game.scene.stop(active.sys.settings.key);
      game.scene.start("GameScene", { levelId, selectedCards: cards, seed: 135103, difficulty: 3, persistProgress: false,
        policy: { version: 1, slotCount: cards.length, allowedCards: cards, reselectEnabled: false, pauseOnLocalModal: true } });
      tick();
      scene = game.scene.getScene("GameScene");
    }
    function spawn(kind, lane, x) {
      scene.runtime.spawnEnemy({ kind, lane, x, time: scene.battleTime, waveNumber: 1, waveWeight: 0, finalDamageReduction: 0.3 });
    }
    function wave(index) {
      const lanes = index < 2 ? [2, 3, 4, 5] : [1, 2, 3, 4, 5];
      for (const lane of lanes) {
        spawn(index < 2 ? "circle" : "square2", lane, px(index === 2 ? 8 : 10) + (lane % 3) * 13);
        spawn(lane % 2 ? "triangle2" : "triangle3", lane, px(index === 2 ? 9 : 11) + lane * 7);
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
      }
    }
    battle("5-7");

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
    function stageBoss() {
      battle("5-10");
      for (const [lane, front, back] of [[0, "B", "E"], [1, "D", "I"], [2, "B", "C"], [3, "R", "E"], [4, "B", "I"], [5, "D", "C"], [6, "B", "E"]]) {
        scene.spawnGeneratedTower(front, lane, 6, 8);
        scene.spawnGeneratedTower(back, lane, 3, 12);
        spawn(lane % 2 ? "triangle3" : "square3", lane, px(8) + lane * 8);
        if (lane % 2 === 0) spawn("shootingTriangle3", lane, px(11));
      }
      if (scene.boss?.kind !== "icosahedron") throw Error("The final-stage Boss did not spawn");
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
    function render(frame) {
      if (frame !== last + 1) throw Error("Capture frames must run in order");
      last = frame;
      const t = frame / fps;
      if (!bossScene && t >= bossAt) { stageBoss(); bossScene = true; }
      if (!titleScene && t >= titleAt) { stageTitle(); titleScene = true; }
      if (!bossScene) {
        while (cueIndex < fieldCues.length && t >= fieldCues[cueIndex]) wave(cueIndex++);
        while (actionIndex < actions.length && t >= actions[actionIndex][0]) deploy(...actions[actionIndex++]);
      }
      if (titleScene) {
        const title = game.scene.getScene("TrailerTitle");
        title.logo.list.forEach((item, i) => {
          const age = t - titleAt - i * .135;
          item.setVisible(age >= 0).setScale(lerp(1.19, 1, smooth(age * 7))).setAlpha(smooth(age * 10));
        });
      }
      tick();
      ctx.setTransform(1.5, 0, 0, 1.5, 0, 0);
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#050505"; ctx.fillRect(0, 0, W, H);
      let camera;
      if (titleScene) camera = [1, 640, 380];
      else if (bossScene) camera = track(t - bossAt, [[0, 2.15, 1090, 397], [1.95, 1.66, 1008, 405], [4, 1.23, 754, 397], [7.4, .905, 705, 380], [10, 1, 705, 392]]);
      else if (t < 8) camera = track(t, [[0, 1.43, 685, 444], [2.6, 1.37, 704, 381], [5, 1.09, 705, 400], [7.7, .905, 705, 380]]);
      else if (t < 23) camera = track(t, [[8, .905, 705, 380], [12.6, 1.37, 646, 412], [reveal, 1.63, 642, 422], [19.45, 1.48, 640, 411], [22.9, 1.03, 705, 386]]);
      else camera = track(t, [[23, 1.82, 600, 373], [27.8, 1.71, 615, 401], [30.7, 1.24, 746, 397], [34.9, .905, 705, 380]]);
      const newest = pulses.filter(p => t >= p.t && t - p.t < .16).at(-1);
      const kick = newest ? (1 - (t - newest.t) / .16) : 0;
      const z = camera[0] * (1 + kick * .021), offX = W / 2 - camera[1] * z + Math.sin(t * 90) * kick * 3;
      const offY = H / 2 - camera[2] * z + Math.cos(t * 95) * kick * 2;
      ctx.save(); ctx.translate(offX, offY); ctx.scale(z, z);
      ctx.drawImage(game.canvas, 0, 0, game.scale.width, game.scale.height);
      if (!bossScene) { for (const p of pulses) pulse(p, t); cross(t); }
      ctx.restore();

      if (titleScene) {
        ctx.save(); ctx.textAlign = "center"; ctx.globalAlpha = smooth((t - titleAt - .9) / .48);
        ctx.fillStyle = "#f5f5f5"; ctx.font = "31px Arial"; ctx.fillText("字里行间", W / 2, 472);
        ctx.fillStyle = cyan; ctx.font = "700 17px Arial"; ctx.fillText("WISHLIST ON STEAM", W / 2, 541);
        ctx.restore();
      } else {
        const show = (start, end) => smooth((t - start) / .3) * smooth((end - t) / .3);
        if (t >= .76 && t < 6) label("DEPLOY CHARACTERS", "Hold the line against geometry.", show(.76, 6));
        if (t >= 8.7 && t < 20.8) label("CROSS YOUR WORDS", t < reveal ? "One letter can complete two words." : "FIRE ignites. ICE slows.", show(8.7, 20.8), gold);
        if (t >= 23.25 && t < 32) label("LEVEL UP YOUR TOWERS", "Build on the same tile.", show(23.25, 32), gold);
        if (t >= bossAt + .25) label("THE ICOSAHEDRON", "The final battle", show(bossAt + .25, titleAt), gold);
      }
      const cut = Math.max(...[8, 23, bossAt, titleAt].map(mark => Math.max(0, 1 - Math.abs(t - mark) / .115)));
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
  }, { actions, bossAt, titleAt, seconds, fps });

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
  if (encoder) { encoder.stdin.end(); await encoderDone; }
  console.log(stillsOnly ? `Wrote preview frames in ${dirname(output)}` : `Encoded ${seconds.toFixed(2)}s: ${output}`);
} finally {
  if (encoder?.exitCode === null) encoder.kill();
  await browser.close();
}
