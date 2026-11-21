// Screenshots of the level picker (Auto + A1–C2) and the English exam
// choices at desktop and phone widths, plus a horizontal-overflow check.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
const here = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE_URL || "http://localhost:8081";
const OUT = path.join(here, "..", "..", "artifacts", "screens");
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1280, height: 860 } });
await p.goto(BASE + "/");
await p.evaluate(() => localStorage.clear());
await p.goto(BASE + "/");
await p.locator("label.pill:has(input[name=mode][value=exam])").click();
for (const w of [1280, 390, 320]) {
  await p.setViewportSize({ width: w, height: 860 });
  await p.waitForTimeout(300);
  await p.locator("#row-level").screenshot({ path: path.join(OUT, `level-${w}.png`) });
  await p.locator("#row-mode").screenshot({ path: path.join(OUT, `exam-${w}.png`) });
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  console.log(w, "overflow:", overflow);
}
await p.setViewportSize({ width: 1280, height: 860 });
await p.locator("label.pill:has(input[name=level][value=C2])").click();
console.log("C2 hint:", await p.locator("#level-hint").textContent());
await p.locator("label.option:has(input[name=exam][value=ielts-general])").click();
console.log("saved:", await p.evaluate(() => { const s = JSON.parse(localStorage.getItem("sprechzeit.settings.v2")); return [s.level, s.exam.en]; }));
await b.close();
