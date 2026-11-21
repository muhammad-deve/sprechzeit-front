// Visual check that the orb follows real sound: runs the microphone test with
// the fake learner recording and the first voice sample, capturing the orb at
// several moments, and reports how much the outline changed.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
const here = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE_URL || "http://localhost:8081";
const OUT = path.join(here, "..", "..", "artifacts", "screens");
const wav = path.join(here, "fixtures", "learner-en.wav");
const b = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${wav}`, "--autoplay-policy=no-user-gesture-required"] });
const p = await b.newPage({ viewport: { width: 1280, height: 860 } });
p.on("pageerror", (e) => console.log("pageerror", e.message));
await p.goto(BASE + "/");
await p.evaluate(() => localStorage.clear());
await p.goto(BASE + "/");
// Mic test: the learner recording starts with 9 s of silence, then speech.
await p.getByRole("button", { name: /Test microphone/ }).click();
const orb = p.locator(".hero-orb");
const shots = [];
for (let i = 0; i < 16; i++) {
  await p.waitForTimeout(1000);
  const buf = await orb.screenshot();
  shots.push(buf.length);
  if (i === 4 || i === 11 || i === 12 || i === 13) await orb.screenshot({ path: path.join(OUT, `orb-mic-${i}s.png`) });
}
console.log("png sizes over time (silence first, then speech):", shots.join(" "));
await b.close();
