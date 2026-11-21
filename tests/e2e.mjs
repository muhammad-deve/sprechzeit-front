// End-to-end test in Chromium with a fake microphone (a WAV file of a learner
// speaking). For German and English: start a session through the UI, wait
// for the live transcript, for the partner's spoken reply and for the report.
// Then a barge-in test and a check that every voice preview exists and plays.
//
//   BASE_URL=https://xyz.goport.uz node tests/e2e.mjs   (default http://localhost:8081)
//   ONLY=de|en|barge|voices  to run one part
//
// Fixtures: node tests/make-fixtures.mjs

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const here = path.dirname(fileURLToPath(import.meta.url));
const BASE = (process.env.BASE_URL || "http://localhost:8081").replace(/\/$/, "");
const OUT = path.join(here, "..", "..", "artifacts", "e2e");
const ONLY = process.env.ONLY || "";
fs.mkdirSync(OUT, { recursive: true });

const results = [];
function record(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
}

async function launch(wav) {
  const args = ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"];
  if (wav) args.push(`--use-file-for-fake-audio-capture=${wav}`);
  const browser = await chromium.launch({ args });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, permissions: ["microphone"] });
  const page = await context.newPage();
  page.on("console", (m) => {
    if (m.type() === "error") console.log("  [console.error]", m.text());
  });
  page.on("pageerror", (e) => console.log("  [pageerror]", e.message));
  return { browser, page };
}

const events = (page) => page.evaluate(() => window.__sprechzeit?.events ?? []);

async function waitForEvent(page, predicate, timeoutMs, label) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const ev = await events(page);
    const hit = ev.find(predicate);
    if (hit) return hit;
    const err = ev.find((e) => e.type === "error");
    if (err && label !== "any") throw new Error(`server error "${err.data}" while waiting for ${label}`);
    await page.waitForTimeout(250);
  }
  throw new Error(`timed out after ${timeoutMs / 1000}s waiting for ${label}`);
}

async function configure(page, lang) {
  await page.goto(BASE + "/");
  await page.evaluate(() => localStorage.clear());
  await page.goto(BASE + "/");
  await page.waitForSelector("#start");
  // Pick the target language and a level through the UI.
  await page.locator(`input[name="lang"][value="${lang}"]`).check({ force: true });
  await page.waitForSelector("#start");
  await page.locator('input[name="level"][value="B1"]').check({ force: true });
  await page.locator('input[name="mode"][value="free"]').check({ force: true });
}

async function conversation(lang) {
  const wav = path.join(here, "fixtures", `learner-${lang}.wav`);
  const { browser, page } = await launch(wav);
  const name = `conversation-${lang}`;
  try {
    await configure(page, lang);
    await page.click("#start");
    await waitForEvent(page, (e) => e.type === "ready", 20000, "session ready");
    const final = await waitForEvent(page, (e) => e.type === "user-final" && e.data.split(" ").length >= 5, 75000, "final learner transcript");
    record(`${name}: live transcript`, true, `"${final.data.slice(0, 90)}"`);
    const reply = await waitForEvent(page, (e) => e.type === "partner-text" && e.t > final.t, 40000, "partner reply text");
    const audio = await waitForEvent(page, (e) => e.type === "audio-start" && e.data.turn === reply.data.turn, 40000, "partner reply audio");
    record(`${name}: partner replied with audio`, true, `turn ${reply.data.turn} "${reply.data.text.slice(0, 80)}" (audio scheduled ${Math.round(audio.data.delayMs)} ms ahead)`);
    await page.screenshot({ path: path.join(OUT, `${name}-live.png`) });
    // Let the reply play, then end the session and wait for the report.
    await waitForEvent(page, (e) => e.type === "audio-end" && e.data.turn === reply.data.turn, 40000, "reply playback end").catch(() => undefined);
    await page.getByRole("button", { name: /Beenden|End and get feedback/ }).click();
    await page.waitForURL(/#\/report\//, { timeout: 90000 });
    await page.waitForSelector(".report");
    const rep = await page.evaluate(() => {
      const id = decodeURIComponent(location.hash.split("/").pop());
      return JSON.parse(localStorage.getItem("sprechzeit.reports.v1") || "[]").find((r) => r.id === id);
    });
    const ok = rep && !rep.error && rep.estimate && rep.vocabulary.length > 0 && rep.fluency.words > 0 && rep.summary;
    record(
      `${name}: report rendered with real content`,
      !!ok,
      rep ? `level ${rep.estimate?.cefr}, ${rep.mistakes.length} mistakes, ${rep.vocabulary.length} phrases, ${rep.fluency.wordsPerMinute} wpm, ${rep.fluency.longPauses} long pauses${rep.error ? `, error ${rep.error}` : ""}` : "no report",
    );
    if (rep?.mistakes?.[0]) console.log(`  first mistake: "${rep.mistakes[0].original}" → "${rep.mistakes[0].corrected}"`);
    await page.screenshot({ path: path.join(OUT, `${name}-report.png`), fullPage: true });
    const lat = (await events(page)).filter((e) => e.type === "latency").map((e) => e.data);
    if (lat.length) console.log("  latency stages (ms after end of speech):", JSON.stringify(lat));
  } catch (e) {
    record(name, false, e.message);
    await page.screenshot({ path: path.join(OUT, `${name}-failure.png`) }).catch(() => undefined);
  } finally {
    await browser.close();
  }
}

async function bargeIn() {
  const wav = path.join(here, "fixtures", "barge-in-de.wav");
  const { browser, page } = await launch(wav);
  const name = "barge-in";
  try {
    await configure(page, "de");
    await page.click("#start");
    await waitForEvent(page, (e) => e.type === "ready", 20000, "session ready");
    const final = await waitForEvent(page, (e) => e.type === "user-final" && e.data.split(" ").length >= 5, 75000, "learner turn");
    // A barge-in that happens while a reply (after the learner's turn) is playing.
    const deadline = Date.now() + 90000;
    let hit = null;
    while (!hit && Date.now() < deadline) {
      const ev = await events(page);
      const starts = ev.filter((e) => e.type === "audio-start" && e.t > final.t);
      hit = ev.find((e) => e.type === "barge-in" && starts.some((s) => s.t < e.t));
      if (!hit) await page.waitForTimeout(250);
    }
    if (!hit) throw new Error("no barge-in while the partner was speaking");
    await page.waitForTimeout(400);
    const stillPlaying = await page.evaluate((t) => {
      const ev = window.__sprechzeit.events;
      // After the barge-in no audio of the interrupted turn(s) may start or continue.
      const turns = new Set((ev.find((e) => e.type === "barge-in" && e.t === t)?.data?.turns) ?? []);
      return ev.some((e) => e.t > t + 50 && e.type === "audio-start" && turns.has(e.data.turn));
    }, hit.t);
    const state = await page.locator(".stage-state").textContent();
    record(`${name}: partner audio stops when the learner speaks`, !stillPlaying, `source ${hit.data.source}, state after: ${state}`);
    await page.screenshot({ path: path.join(OUT, `${name}.png`) });
    await page.getByRole("button", { name: /Beenden|End and get feedback/ }).click();
    await page.waitForURL(/#\/report\//, { timeout: 90000 }).catch(() => undefined);
  } catch (e) {
    record(name, false, e.message);
    await page.screenshot({ path: path.join(OUT, `${name}-failure.png`) }).catch(() => undefined);
  } finally {
    await browser.close();
  }
}

async function voices() {
  const { browser, page } = await launch(null);
  try {
    await page.goto(BASE + "/");
    const cfg = await page.evaluate(() => fetch("/api/config").then((r) => r.json()));
    for (const lang of ["de", "en"]) {
      for (const v of cfg.languages[lang].voices) {
        const r = await page.evaluate(async (url) => {
          const head = await fetch(url);
          if (!head.ok) return { ok: false, why: `HTTP ${head.status}` };
          const a = new Audio(url);
          a.volume = 0;
          return await new Promise((res) => {
            const t = setTimeout(() => res({ ok: false, why: "no playback within 5 s" }), 5000);
            a.addEventListener("playing", () => {
              clearTimeout(t);
              res({ ok: true, why: `${a.duration.toFixed(1)} s` });
              a.pause();
            });
            a.addEventListener("error", () => {
              clearTimeout(t);
              res({ ok: false, why: "decode error" });
            });
            a.play().catch((e) => res({ ok: false, why: String(e) }));
          });
        }, v.preview);
        record(`voice preview ${lang}/${v.name} (${v.id})`, r.ok, r.why);
      }
    }
  } finally {
    await browser.close();
  }
}

if (!ONLY || ONLY === "voices") await voices();
if (!ONLY || ONLY === "de") await conversation("de");
if (!ONLY || ONLY === "en") await conversation("en");
if (!ONLY || ONLY === "barge") await bargeIn();

try {
  const lat = await (await fetch(BASE + "/api/latency")).json();
  console.log("\nserver latency summary (ms after end of learner speech):", JSON.stringify({ turns: lat.turns, p50: lat.p50, p90: lat.p90 }));
} catch {
  /* server not reachable */
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exitCode = failed.length ? 1 : 0;
