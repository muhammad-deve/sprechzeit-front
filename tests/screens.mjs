// Captures setup, live session, report and history screens of one real
// session (fake microphone) for visual review, and checks that the
// conversation area scrolls once it overflows.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
const here = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE_URL || "http://localhost:8081";
const OUT = path.join(here, "..", "..", "artifacts", "screens");
fs.mkdirSync(OUT, { recursive: true });
const wav = path.join(here, "fixtures", "learner-en.wav");
const browser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${wav}`, "--autoplay-policy=no-user-gesture-required"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(BASE + "/");
await page.evaluate(() => localStorage.clear());
await page.goto(BASE + "/");
await page.waitForTimeout(800);
await page.screenshot({ path: path.join(OUT, "setup-1440.png") });
await page.screenshot({ path: path.join(OUT, "setup-1440-full.png"), fullPage: true });
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(400);
await page.screenshot({ path: path.join(OUT, "setup-390-full.png"), fullPage: true });
await page.setViewportSize({ width: 1280, height: 860 });
await page.locator("#row-voice").scrollIntoViewIfNeeded();
await page.locator(".voice").nth(2).hover();
await page.waitForTimeout(300);
await page.locator("#row-voice").screenshot({ path: path.join(OUT, "voices-1280.png") });
await page.setViewportSize({ width: 1280, height: 860 });

if (process.env.SETUP_ONLY) {
  await browser.close();
  process.exit(0);
}

await page.locator("label.pill:has(input[name=mode][value=roleplay])").click();
await page.click("#start");
await page.waitForFunction(() => (window.__sprechzeit?.events ?? []).some((e) => e.type === "user-final"), null, { timeout: 90000 });
await page.waitForTimeout(6000);
// Fill the conversation with extra bubbles to verify scrolling.
const scroll = await page.evaluate(() => {
  const list = document.querySelector(".bubbles");
  for (let i = 0; i < 14; i++) {
    const li = document.createElement("li");
    li.className = `bubble bubble-${i % 2 ? "user" : "partner"}`;
    li.textContent = "Scroll check line " + (i + 1) + ": a longer sentence so the conversation grows beyond the visible area.";
    list.append(li);
  }
  const chat = document.querySelector(".chat");
  const before = chat.scrollTop;
  chat.scrollTop = chat.scrollHeight;
  return { overflow: chat.scrollHeight > chat.clientHeight, scrolled: chat.scrollTop > before, docScroll: document.documentElement.scrollHeight <= innerHeight + 1 };
});
console.log("scroll check:", JSON.stringify(scroll));
for (const w of [1280, 390]) {
  await page.setViewportSize({ width: w, height: w > 500 ? 860 : 844 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, `live-${w}.png`) });
}
await page.setViewportSize({ width: 1280, height: 860 });
await page.keyboard.press("t");
await page.waitForTimeout(400);
await page.screenshot({ path: path.join(OUT, "live-1280-no-transcript.png") });
await page.keyboard.press("t");
await page.getByRole("button", { name: /End and get feedback|Beenden/ }).click();
await page.waitForURL(/#\/report\//, { timeout: 120000 });
await page.waitForSelector(".report");
for (const w of [1440, 390]) {
  await page.setViewportSize({ width: w, height: 900 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, `report-${w}.png`), fullPage: true });
}
await page.goto(BASE + "/#/sessions");
await page.waitForSelector(".history-page");
await page.screenshot({ path: path.join(OUT, `history-1440.png`) });
console.log("saved to", OUT);
await browser.close();
