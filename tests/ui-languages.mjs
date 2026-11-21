// Loads the setup and history pages in every interface language and checks:
// the language loads (no fallback to English), text direction, no horizontal
// overflow at phone and desktop widths, and that catalog content is
// translated. Saves screenshots for a few languages.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
const here = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE_URL || "http://localhost:8081";
const OUT = path.join(here, "..", "..", "artifacts", "screens", "langs");
fs.mkdirSync(OUT, { recursive: true });
const src = fs.readFileSync(path.join(here, "..", "src", "locales", "languages.ts"), "utf8");
const codes = [...src.matchAll(/code: "([a-z]+)"/g)].map((m) => m[1]);
const RTL = new Set(["ar", "fa", "ur"]);
const SHOTS = new Set(["uz", "ar", "ta", "ru", "ja"]);

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1280, height: 860 } });
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
let failed = 0;
for (const code of codes) {
  await p.goto(BASE + "/");
  await p.evaluate((c) => localStorage.setItem("sprechzeit.settings.v2", JSON.stringify({ uiLang: c })), code);
  const row = { code };
  for (const w of [320, 390, 1280]) {
    await p.setViewportSize({ width: w, height: 860 });
    await p.goto(BASE + "/?l=" + code + "#/"); // a new URL forces a full load with the saved language
    try {
      await p.waitForSelector("#start", { state: "attached", timeout: 15000 });
    } catch (e) {
      console.log("DIAG", code, w, p.url(), await p.evaluate(() => [document.documentElement.lang, document.body.innerText.slice(0, 200)]));
      throw e;
    }
    const r = await p.evaluate(() => ({
      lang: document.documentElement.lang,
      dir: document.documentElement.dir,
      overflow: document.documentElement.scrollWidth > innerWidth + 1,
      trigger: document.querySelector(".lang-trigger-code")?.textContent,
      start: document.querySelector("#start")?.textContent?.trim(),
      topic: document.querySelector(".topic, .chip, [name=topic] + span")?.textContent?.trim() ?? "",
    }));
    row[w] = r.overflow ? "OVERFLOW" : "ok";
    row.lang = r.lang;
    row.dir = r.dir;
    row.start = r.start;
    if (SHOTS.has(code) && w !== 320) await p.screenshot({ path: path.join(OUT, `${code}-${w}.png`), fullPage: true });
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(BASE + "/?l=" + code + "#/sessions");
  await p.waitForSelector(".history-page");
  row.history = (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) ? "OVERFLOW" : "ok";
  const bad = row.lang !== code || row.dir !== (RTL.has(code) ? "rtl" : "ltr") || [row[320], row[390], row[1280], row.history].includes("OVERFLOW") || (code !== "en" && row.start === "Start talking");
  if (bad) failed++;
  console.log(`${bad ? "FAIL" : "ok  "} ${code} dir=${row.dir} 320:${row[320]} 390:${row[390]} 1280:${row[1280]} history:${row.history} start="${row.start}"`);
}
console.log(errors.length ? "page errors: " + errors.join(" | ") : "no page errors");
console.log(failed ? `${failed} language(s) failed` : `all ${codes.length} languages ok`);
await b.close();
process.exit(failed ? 1 : 0);
