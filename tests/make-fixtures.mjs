// Generates the learner audio used by the end-to-end tests with Gemini TTS:
// a German and an English learner speaking (with typical learner mistakes),
// padded with silence so Chromium's looping fake microphone leaves room for
// the partner to answer. Run: node tests/make-fixtures.mjs
//
// Reads GEMINI_API_KEY from ../back/.env (or ../.env). Output: tests/fixtures/*.wav

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(here, "fixtures");

function loadKey() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY;
  for (const p of ["../../back/.env", "../../.env"]) {
    const f = path.join(here, p);
    if (!fs.existsSync(f)) continue;
    const m = fs.readFileSync(f, "utf8").match(/^GEMINI_API_KEY=(.*)$/m);
    if (m) return m[1].trim().replace(/^["']|["']$/g, "");
  }
  throw new Error("GEMINI_API_KEY not found");
}

const MODELS = (process.env.FIXTURE_TTS_MODELS || "gemini-3.8-flash-lite-tts,gemini-3.8-flash-tts,gemini-3.1-flash-tts-preview,gemini-2.5-flash-preview-tts").split(",");
const RATE = 24000;

const LINES = {
  de: {
    voice: "Leda",
    style: "A young adult language learner speaking German with a slight foreign accent, at a calm, slightly hesitant pace.",
    text: "Hallo! Ich heiße Anna und ich komme aus Polen. Am Wochenende ich habe mit meine Freunde im Park gegrillt. Das war sehr schön, aber das Wetter war ein bisschen kalt.",
  },
  en: {
    voice: "Puck",
    style: "An adult language learner speaking English with a slight foreign accent, at a calm, slightly hesitant pace.",
    text: "Hello! My name is Tomas and I am from Spain. Yesterday I have went to the cinema with my friends. The film was very funny, but the tickets was too expensive.",
  },
  de2: {
    voice: "Leda",
    style: "A language learner who suddenly interrupts, speaking German clearly and a bit louder.",
    text: "Entschuldigung, darf ich kurz etwas fragen? Ich habe das nicht ganz verstanden.",
  },
};

async function tts(key, model, line) {
  const body = {
    contents: [{ role: "user", parts: [{ text: line.text, speechMetadata: { style: line.style } }] }],
    generationConfig: {
      responseModalities: ["AUDIO"],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: line.voice } } },
      responseFormat: { audio: { mimeType: "AUDIO_L16", sampleRate: RATE } },
    },
  };
  let res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify(body),
  });
  if (res.status === 400) {
    // Older models do not know responseFormat/speechMetadata: retry plain (default is 24 kHz L16).
    delete body.generationConfig.responseFormat;
    delete body.contents[0].parts[0].speechMetadata;
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify(body),
    });
  }
  const j = await res.json();
  if (!res.ok) throw new Error(`${model}: HTTP ${res.status} ${j.error?.message?.split("\n")[0] ?? ""}`);
  const part = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
  if (!part) throw new Error(`${model}: no audio`);
  let buf = Buffer.from(part.inlineData.data, "base64");
  if (/wav/i.test(part.inlineData.mimeType)) buf = buf.subarray(44);
  return buf;
}

function silence(sec) {
  return Buffer.alloc(Math.round(sec * RATE) * 2);
}

function wav(pcm) {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write("WAVE", 8);
  h.write("fmt ", 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24);
  h.writeUInt32LE(RATE * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

async function synth(key, line) {
  let last;
  for (const m of MODELS) {
    try {
      const pcm = await tts(key, m, line);
      console.log(`  ${line.voice}: ${m} → ${(pcm.length / 2 / RATE).toFixed(1)} s`);
      return pcm;
    } catch (e) {
      last = e;
      console.log(`  ${m} failed: ${e.message}`);
    }
  }
  throw last;
}

const key = loadKey();
fs.mkdirSync(outDir, { recursive: true });
const cache = {};
for (const [name, line] of Object.entries(LINES)) {
  const raw = path.join(outDir, `${name}.pcm`);
  if (fs.existsSync(raw)) cache[name] = fs.readFileSync(raw);
  else {
    console.log(`synthesising ${name}…`);
    cache[name] = await synth(key, line);
    fs.writeFileSync(raw, cache[name]);
  }
}
// Conversation test: wait for the greeting, speak, then leave room for the reply.
fs.writeFileSync(path.join(outDir, "learner-de.wav"), wav(Buffer.concat([silence(9), cache.de, silence(18)])));
fs.writeFileSync(path.join(outDir, "learner-en.wav"), wav(Buffer.concat([silence(9), cache.en, silence(18)])));
// Barge-in test: speak, then interrupt the partner's reply ~4 s after finishing.
fs.writeFileSync(path.join(outDir, "barge-in-de.wav"), wav(Buffer.concat([silence(9), cache.de, silence(4.2), cache.de2, silence(14)])));
console.log("fixtures written to", outDir);
