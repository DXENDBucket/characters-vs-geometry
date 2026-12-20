import { mkdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { createTypeScriptLoader } from "./helpers/load-typescript.mjs";

const output = "logs/steam-achievements";
const option = name => process.argv.find(arg => arg.startsWith("--" + name + "="))?.slice(name.length + 3);
const { chromium } = await import(option("playwright") ? pathToFileURL(option("playwright")).href : "playwright");
const languages = { english: "en", schinese: "zh-CN", tchinese: "zh-TW", japanese: "ja", russian: "ru",
  spanish: "es-ES", brazilian: "pt-BR", german: "de", koreana: "ko", french: "fr", italian: "it" };
let language = "en";
const load = createTypeScriptLoader({}, { window: { localStorage: { getItem: () => language } } });
const entries = load("src/achievements.ts").achievementProgress();
const { achievementText } = load("src/achievementText.ts");
mkdirSync(output, { recursive: true });
mkdirSync("public/achievements", { recursive: true });

function csv(name, rows) {
  const data = rows.map(row => row.map(field => /[",\r\n]/.test(field) ? '"' + field.replaceAll('"', '""') + '"' : field).join(","));
  writeFileSync(output + "/5595200-achievements-" + name + ".csv", data.join("\r\n") + "\r\n");
}
csv("definitions", [["api_name", "setid", "permission", "spoiler", "archived", "progress_stat_name", "progress_stat_min", "progress_stat_max"],
  ...entries.map(({ id }) => [id, "", "Client", "false", "false", "", "", ""])]);
csv("localization", [["api_name", "field", ...Object.keys(languages)],
  ...entries.flatMap(entry => ["name", "description"].map(field => [entry.id, field, ...Object.values(languages).map(locale => {
    language = locale;
    return achievementText(entry)[field];
  })]))]);

// 128-unit line drawings, rendered at 2x for Steam and the in-game atlas.
function badge(entry, locked = false) {
  const paper = locked ? "#929699" : "#f6f8fa";
  const color = locked ? "#73777a" : entry.difficulty ?
    ({ 3: "#70daff", 5: "#ffcf57", 7: "#ff7878" })[entry.difficulty] :
    entry.boss === "del" ? "#ff5366" : entry.boss ? "#ffcf57" : "#68edbd";
  const path = (d, stroke = paper, width = 4, fill = "none") =>
    `<path d="${d}" stroke="${stroke}" stroke-width="${width}" fill="${fill}"/>`;
  const text = (str, y, size, fill = paper) =>
    `<text x="64" y="${y}" text-anchor="middle" font-family="Consolas,monospace" font-size="${size}" font-weight="bold" stroke="none" fill="${fill}">${str}</text>`;
  const glyphs = {
    cube: path("M22 40L64 17 106 40 64 64Z", color, 4, color+"22") +
      path("M22 40V87L64 111 106 87V40 M64 64V111 M22 40L64 64 106 40"),
    tetrahedron: path("M64 15L15 96 113 96Z") + path("M64 15V73L15 96 M64 73L113 96", color) +
      path("M15 96L64 73 113 96Z", color, 2, color+"22"),
    dodecahedron: path("M64 12L96 22 114 48 114 80 96 106 64 116 32 106 14 80 14 48 32 22Z M64 12V33 M114 48L94 55 M96 106L82 90 M32 106L46 90 M14 48L34 55") +
      path("M64 33L94 55 82 90 46 90 34 55Z", color, 4, color+"22"),
    octahedron: path("M64 10L108 64 64 118 20 64Z M20 64L54 78 108 64 M64 10L54 78 64 118") +
      path("M64 10L54 78 108 64Z", color, 3, color+"22"),
    icosahedron: path("M64 10L110 37 110 91 64 118 18 91 18 37Z M18 37L64 47 110 37 M18 91L39 79 64 118 89 79 110 91 M18 37L39 79 M110 37L89 79 M64 10V47") +
      path("M64 47L39 79H89Z", color, 4, color+"33"),
    del: text("DEL", 77, 46) + path("M14 46H40 M88 82H112 M16 103L112 25", color, 5) +
      path("M49 34H71 M22 86H38 M67 95H83", paper, 2),
    AE: text("@", 83, 68) + path("M38 20H17V42 M90 20H111V42 M17 86V108H38 M111 86V108H90", color, 5),
    AE2: path("M18 104V35H36V51H53V35H75V51H92V35H110V104Z M44 104V76H84V104") +
      path("M64 35V10L89 20 64 28 M12 105H116", color, 4, color+"44"),
    AET: path("M44 19H22V109H44 M84 19H106V109H84") + path("M39 64L56 81 91 46", color, 7),
    AELM: path("M15 27H113V45H15Z M22 45V102H106V45 M51 58H77") + path("M64 68V118 M49 103L64 118 79 103", color, 5)
  };
  const shield = entry.group === "main" ? "M64 12L106 28V61Q106 92 64 116Q22 92 22 61V28Z"
    : "M64 12L108 30V79L64 116 20 79V30Z";
  const tier = (entry.difficulty - 1) / 2;
  const body = entry.group ? path(shield, paper) +
    path(entry.group === "main" ? "M35 39L64 28 93 39" : "M45 36H33V80H45 M83 36H95V80H83", color) +
    Array.from({length:tier}, (_, i) => path(`M${64 + (i - (tier - 1)/2)*13} 49v29`, color, 6)).join("") +
    path("M56 90L64 97 72 90", color, 3) : glyphs[entry.boss ?? entry.chapter];
  if (!body) throw Error("Missing icon: " + entry.id);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="256" height="256" stroke-linejoin="round"><rect width="128" height="128" fill="#080b10"/>${body}</svg>`;
}

const browser = await chromium.launch({ executablePath: option("browser") });
try {
  const page = await browser.newPage({ viewport: { width: 256, height: 256 } });
  for (const entry of entries) for (const locked of [false, true]) {
    await page.setContent('<body style="margin:0">' + badge(entry, locked));
    const png = await page.screenshot({ path: output + "/" + entry.id + (locked ? "_UNACHIEVED.png" : "_ACHIEVED.png") });
    if (!locked) writeFileSync("public/achievements/" + entry.id + ".png", png);
  }
} finally { await browser.close(); }
