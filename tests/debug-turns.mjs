// Prints the turn-taking event timeline of one session (no assertions).
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
const here = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE_URL || "http://localhost:8081";
const wav = path.join(here, "fixtures", process.env.WAV || "learner-de.wav");
const secs = Number(process.env.SECS || 60);
const browser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${wav}`, "--autoplay-policy=no-user-gesture-required"] });
const page = await browser.newPage();
await page.goto(BASE + "/");
await page.evaluate(() => localStorage.clear());
await page.goto(BASE + "/");
await page.click("#start");
await page.waitForTimeout(secs * 1000);
const ev = await page.evaluate(() => window.__sprechzeit.events);
const t0 = ev[0]?.t ?? 0;
for (const e of ev) if (!["audio-start"].includes(e.type) || true) console.log(((e.t - t0) / 1000).toFixed(1).padStart(6), e.type.padEnd(16), JSON.stringify(e.data ?? "").slice(0, 110));
await browser.close();
