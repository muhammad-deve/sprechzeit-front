import { Mic, MicError, audioContext, levelToMeter, micPermission, unlockAudio } from "../audio/engine";
import { SoundMeter } from "../audio/meter";
import { clear, flag, h, icon } from "../dom";
import { langName, loc, t } from "../i18n";
import { Orb, paletteFor } from "../orb";
import { avatarEl } from "../avatars";
import type { AppCtx } from "../app";
import type { Lang, Level, Mode, Voice } from "../types";

export const mic = new Mic();

const preloaded = new Map<string, HTMLAudioElement>();
let previewAudio: HTMLAudioElement | null = null;
let previewing: string | null = null;
let onPreviewChange: ((voiceId: string | null) => void) | null = null;
// Each sample is routed through Web Audio once so the orb can follow its sound.
const previewMeters = new Map<HTMLAudioElement, SoundMeter>();
let previewMeter: SoundMeter | null = null;

function meterFor(a: HTMLAudioElement): SoundMeter | null {
  let m = previewMeters.get(a);
  if (!m) {
    try {
      const c = audioContext();
      const src = c.createMediaElementSource(a);
      m = new SoundMeter(c);
      src.connect(m.analyser);
      m.analyser.connect(c.destination);
      previewMeters.set(a, m);
    } catch {
      return null;
    }
  }
  return m;
}

function preload(voices: Voice[]): void {
  for (const v of voices.filter((x) => x.previewReady)) {
    if (preloaded.has(v.preview)) continue;
    const a = new Audio();
    a.preload = "auto";
    a.src = v.preview;
    preloaded.set(v.preview, a);
  }
}

function stopPreview(): void {
  if (previewAudio) {
    previewAudio.pause();
    previewAudio.currentTime = 0;
  }
  previewing = null;
  previewMeter = null;
  onPreviewChange?.(null);
}

function playPreview(v: Voice): void {
  const same = previewing === v.id;
  stopPreview();
  if (same) return;
  const a = preloaded.get(v.preview) ?? new Audio(v.preview);
  previewAudio = a;
  previewing = v.id;
  a.currentTime = 0;
  void unlockAudio();
  previewMeter = meterFor(a);
  a.onended = () => stopPreview();
  onPreviewChange?.(v.id);
  a.play().catch(() => stopPreview());
}

export function micErrorText(e: unknown): string {
  const kind = e instanceof MicError ? e.kind : "unknown";
  const d = t();
  return (
    {
      denied: d.micDenied,
      notfound: d.micNotFound,
      busy: d.micBusy,
      insecure: d.micInsecure,
      unsupported: d.micUnsupported,
      unknown: d.micUnknown,
    } as Record<string, string>
  )[kind];
}

type PillOption<T> = { value: T; label: string; flag?: string; cls?: string };

function pills<T extends string>(cls: string, name: string, legend: string, options: PillOption<T>[], value: T, onChange: (v: T) => void, describedBy?: string) {
  return h(
    "fieldset",
    { class: `pills ${cls}`, "aria-describedby": describedBy },
    h("legend", { class: "visually-hidden" }, legend),
    options.map((o) =>
      h(
        "label",
        { class: o.cls ? `pill ${o.cls}` : "pill" },
        h("input", { type: "radio", name, value: o.value, checked: o.value === value, onchange: () => onChange(o.value) }),
        h("span", null, o.flag ? flag(o.flag) : null, o.label),
      ),
    ),
  );
}

function block(id: string, title: string, ...content: (Node | null | false)[]) {
  return h("section", { class: "block", id: `row-${id}`, "aria-labelledby": `lbl-${id}` }, h("h2", { class: "block-title", id: `lbl-${id}` }, title), content);
}

export function renderSetup(root: HTMLElement, ctx: AppCtx): () => void {
  const d = t();
  const s = ctx.settings;
  const lc = ctx.cfg.languages[s.lang];
  preload(lc.voices);
  let testing = false;
  let peak = 0;
  let testTimer = 0;

  const rerender = () => {
    ctx.save();
    ctx.rerender();
  };
  const voiceIndex = () => Math.max(0, lc.voices.findIndex((v) => v.id === s.voice[s.lang]));

  // Hero: the partner as a live orb
  const orbCanvas = h("canvas", { class: "hero-orb", "aria-hidden": "true" });
  const orb = new Orb(orbCanvas, paletteFor(voiceIndex()));
  const partnerText = h("span", null, d.heroPartner(lc.voices[voiceIndex()]?.name ?? ""));
  const partnerAvatar = h("span", { class: "hero-partner-avatar" });
  const syncPartner = () => {
    const i = voiceIndex();
    const v = lc.voices[i];
    if (!v) return;
    partnerAvatar.replaceChildren(avatarEl(v.id, paletteFor(i), "avatar"));
    partnerText.textContent = d.heroPartner(v.name);
  };
  syncPartner();
  const partnerLine = h("p", { class: "hero-partner" }, partnerAvatar, partnerText);
  const tapHint = h("span", { class: "hero-tap" });
  const orbButton = h("button", { type: "button", class: "orb-button" }, orbCanvas, tapHint);
  const syncTap = () => {
    const v = lc.voices[voiceIndex()];
    if (!v) return;
    orbButton.setAttribute("aria-label", v.previewReady ? d.heroHear(v.name) : `${v.name}: ${d.voiceUnavailable}`);
    tapHint.textContent = v.previewReady ? d.heroTap(v.name) : d.voiceUnavailable;
  };
  syncTap();
  orbButton.addEventListener("click", () => {
    orb.poke();
    const v = lc.voices[voiceIndex()];
    if (v?.previewReady) playPreview(v);
  });

  onPreviewChange = (id) => {
    document.querySelectorAll(".voice.playing").forEach((el) => el.classList.remove("playing"));
    document.querySelectorAll<HTMLButtonElement>(".voice-play[aria-pressed='true']").forEach((b) => {
      b.setAttribute("aria-pressed", "false");
      b.replaceChildren(icon("play"));
    });
    if (!id) {
      orb.soundSource = testing ? micSound : null;
      if (!testing) {
        orb.setState("idle");
        orb.setLevel(0);
      }
      return;
    }
    const idx = lc.voices.findIndex((v) => v.id === id);
    const card = document.querySelector(`.voice[data-voice="${id}"]`);
    card?.classList.add("playing");
    const btn = card?.querySelector<HTMLButtonElement>(".voice-play");
    if (btn) {
      btn.setAttribute("aria-pressed", "true");
      btn.replaceChildren(icon("stop"));
    }
    orb.setColors(paletteFor(idx));
    orb.setState("speaking");
    // The orb follows the real sound of the sample.
    orb.soundSource = () => (previewMeter ? { level: previewMeter.level(), bands: previewMeter.bands() } : null);
  };
  const micSound = () => (mic.meter ? { level: mic.meter.level(), bands: mic.meter.bands() } : null);

  // What to practise
  let modePanel: HTMLElement;
  if (s.mode === "free") {
    const custom = h("input", {
      type: "text",
      id: "custom-topic",
      class: "text-input",
      maxlength: 120,
      value: s.customTopic,
      placeholder: d.topicCustomPh,
      autocomplete: "off",
      oninput: (e: Event) => {
        s.customTopic = (e.target as HTMLInputElement).value;
        ctx.save();
      },
    });
    modePanel = h(
      "div",
      { class: "block" },
      h(
        "fieldset",
        { class: "chips" },
        h("legend", { class: "sub-title" }, d.topicLegend),
        [{ id: "", label: d.topicAny }, ...lc.topics.map((tp) => ({ id: tp.id, label: loc(tp.label) }))].map((tp) =>
          h(
            "label",
            { class: "chip" },
            h("input", {
              type: "radio",
              name: "topic",
              value: tp.id,
              checked: s.topic[s.lang] === tp.id && !s.customTopic,
              onchange: () => {
                s.topic[s.lang] = tp.id;
                s.customTopic = "";
                custom.value = "";
                ctx.save();
              },
            }),
            h("span", null, tp.label),
          ),
        ),
      ),
      h("label", { class: "sub-title", for: "custom-topic" }, d.topicCustom),
      custom,
    );
  } else if (s.mode === "roleplay") {
    modePanel = h(
      "fieldset",
      { class: "options two" },
      h("legend", { class: "sub-title" }, d.scenarioLegend),
      lc.scenarios.map((sc) =>
        h(
          "label",
          { class: "option" },
          h("input", {
            type: "radio",
            name: "scenario",
            value: sc.id,
            checked: s.scenario[s.lang] === sc.id,
            onchange: () => {
              s.scenario[s.lang] = sc.id;
              ctx.save();
            },
          }),
          h("span", { class: "option-text" }, h("span", { class: "option-title" }, loc(sc.title)), h("span", { class: "option-desc" }, loc(sc.task))),
        ),
      ),
    );
  } else {
    modePanel = h(
      "fieldset",
      { class: "options" },
      h("legend", { class: "sub-title" }, d.examLegend),
      lc.exams.map((ex) =>
        h(
          "label",
          { class: "option" },
          h("input", {
            type: "radio",
            name: "exam",
            value: ex.id,
            checked: s.exam[s.lang] === ex.id,
            onchange: () => {
              s.exam[s.lang] = ex.id;
              ctx.save();
            },
          }),
          h(
            "span",
            { class: "option-text" },
            h("span", { class: "option-title" }, loc(ex.title)),
            h("span", { class: "option-desc" }, d.examMinutes(ex.minutes)),
            ex.note ? h("span", { class: "option-desc" }, loc(ex.note)) : null,
          ),
        ),
      ),
      h("p", { class: "hint" }, d.examNote),
    );
  }

  // Partner voices, each a small orb
  const voiceList = h(
    "fieldset",
    { class: "voices" },
    h("legend", { class: "visually-hidden" }, d.voiceRow),
    lc.voices.map((v, i) => {
      const [a, b] = paletteFor(i);
      return h(
        "div",
        { class: v.previewReady ? "voice" : "voice no-sample", "data-voice": v.id },
        h("input", {
          type: "radio",
          name: "voice",
          value: v.id,
          id: `voice-${v.id}`,
          checked: s.voice[s.lang] === v.id,
          "aria-describedby": `voice-desc-${v.id}`,
          onchange: () => {
            s.voice[s.lang] = v.id;
            ctx.save();
            orb.setColors(paletteFor(i));
            orb.poke();
            syncPartner();
            syncTap();
            if (v.previewReady) playPreview(v);
          },
        }),
        avatarEl(v.id, [a, b], "avatar voice-avatar"),
        h("label", { class: "voice-name", for: `voice-${v.id}` }, v.name, v.native ? h("span", { class: "voice-native", lang: s.lang }, v.native) : null, v.recommended ? h("span", { class: "voice-tag" }, d.voiceRecommended) : null),
        h("span", { class: "voice-desc", id: `voice-desc-${v.id}` }, loc(v.desc), ", ", h("span", { class: "nowrap" }, v.gender === "f" ? d.voiceFemale : d.voiceMale)),
        v.previewReady
          ? h(
              "button",
              {
                type: "button",
                class: "voice-play",
                "aria-pressed": "false",
                "aria-label": d.voicePlay(v.name),
                onclick: (e: Event) => {
                  e.stopPropagation();
                  playPreview(v);
                },
              },
              icon("play"),
            )
          : h("span", { class: "voice-pending" }, d.voiceUnavailable),
      );
    }),
  );

  // Microphone check: the orb listens along
  const meterFill = h("span", { class: "meter-fill" });
  const meter = h("span", { class: "meter", role: "meter", "aria-label": d.micLevel, "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": "0" }, meterFill);
  const micStatus = h("p", { class: "mic-status", id: "mic-status", "aria-live": "polite" }, d.micWhy);
  const testBtn = h("button", { type: "button", class: "btn", onclick: () => (testing ? stopTest() : startTest()) }, icon("mic"), h("span", null, d.micTest));

  const setMeter = (rms: number) => {
    const v = levelToMeter(rms);
    meterFill.style.transform = `scaleX(${v.toFixed(3)})`;
    meter.setAttribute("aria-valuenow", String(Math.round(v * 100)));
    peak = Math.max(peak, v);

  };

  async function startTest() {
    try {
      stopPreview();
      await unlockAudio();
      mic.handlers = { onLevel: setMeter };
      await mic.start();
      mic.setSending(false);
      testing = true;
      peak = 0;
      orb.setState("listening");
      orb.soundSource = micSound;
      testBtn.replaceChildren(icon("stop"), h("span", null, d.micStopTest));
      micStatus.textContent = d.micTesting;
      micStatus.className = "mic-status";
      window.clearTimeout(testTimer);
      testTimer = window.setTimeout(() => {
        if (!testing) return;
        micStatus.textContent = peak > 0.35 ? d.micOk : d.micQuiet;
        micStatus.className = peak > 0.35 ? "mic-status ok" : "mic-status warn";
      }, 3500);
    } catch (e) {
      micStatus.textContent = micErrorText(e);
      micStatus.className = "mic-status error";
    }
  }

  function stopTest() {
    testing = false;
    window.clearTimeout(testTimer);
    mic.stop();
    mic.handlers = {};
    setMeter(0);
    orb.soundSource = null;
    orb.setState("idle");
    orb.setLevel(0);
    testBtn.replaceChildren(icon("mic"), h("span", null, d.micTest));
  }

  micPermission().then((p) => {
    if (p === "denied") {
      micStatus.textContent = d.micDenied;
      micStatus.className = "mic-status error";
    }
  });

  const startBtn = h("button", { type: "submit", class: "btn btn-primary btn-start", id: "start" }, h("span", null, d.start));
  const startError = h("p", { class: "start-error", role: "alert" });

  const showRegister = s.lang === "de" && s.mode !== "exam";
  const showCorrections = s.mode !== "exam";
  const optionsBlock =
    showRegister || showCorrections
      ? block(
          "options",
          d.optionsRow,
          showRegister
            ? h(
                "div",
                { id: "row-register" },
                h("p", { class: "sub-title", style: "margin: 0 0 8px" }, d.registerRow),
                pills<"du" | "sie">(
                  "",
                  "register",
                  d.registerRow,
                  [
                    { value: "du", label: d.registerDu },
                    { value: "sie", label: d.registerSie },
                  ],
                  s.register,
                  (v) => {
                    s.register = v;
                    ctx.save();
                  },
                  "register-hint",
                ),
                h("p", { class: "hint", id: "register-hint" }, d.registerHint),
              )
            : null,
          showCorrections
            ? h(
                "div",
                null,
                h(
                  "label",
                  { class: "switch" },
                  h("input", {
                    type: "checkbox",
                    role: "switch",
                    checked: s.corrections,
                    "aria-describedby": "corrections-hint",
                    onchange: (e: Event) => {
                      s.corrections = (e.target as HTMLInputElement).checked;
                      ctx.save();
                    },
                  }),
                  h("span", { class: "switch-track", "aria-hidden": "true" }),
                  h("span", null, d.correctionsOn),
                ),
                h("p", { class: "hint", id: "corrections-hint" }, d.correctionsHint),
              )
            : null,
        )
      : null;

  const form = h(
    "form",
    {
      class: "console",
      "aria-label": d.setupFormLabel,
      onsubmit: async (e: Event) => {
        e.preventDefault();
        stopPreview();
        startBtn.disabled = true;
        startBtn.querySelector("span")!.textContent = d.starting;
        startError.textContent = "";
        try {
          await unlockAudio();
          if (testing) {
            testing = false;
            window.clearTimeout(testTimer);
          }
          mic.handlers = {};
          await mic.start();
          ctx.startSession();
        } catch (err) {
          startBtn.disabled = false;
          startBtn.querySelector("span")!.textContent = d.start;
          startError.textContent = micErrorText(err);
          micStatus.textContent = micErrorText(err);
          micStatus.className = "mic-status error";
        }
      },
    },
    block(
      "lang",
      d.langRow,
      pills<Lang>(
        "pills-lang",
        "lang",
        d.langRow,
        ctx.cfg.practiceLanguages.map((l) => ({ value: l, label: langName(l), flag: l })),
        s.lang,
        (v) => {
          s.lang = v;
          s.langManual = true;
          rerender();
          document.querySelector<HTMLInputElement>(`input[name="lang"][value="${v}"]`)?.focus();
        },
      ),
    ),
    block(
      "level",
      d.levelRow,
      pills<Level>(
        "pills-level",
        "level",
        d.levelRow,
        ctx.cfg.levels.map((l) => (l === "auto" ? { value: l, label: d.levelAuto, cls: "pill-auto" } : { value: l, label: l })),
        s.level,
        (v) => {
          s.level = v;
          ctx.save();
          const hint = document.getElementById("level-hint");
          if (hint) hint.textContent = d.levelHint[v];
        },
        "level-hint",
      ),
      h("p", { class: "hint", id: "level-hint", style: "margin-top: 0" }, d.levelHint[s.level]),
    ),
    block(
      "mode",
      d.modeRow,
      pills<Mode>(
        "pills-mode",
        "mode",
        d.modeRow,
        [
          { value: "free", label: d.modeFree },
          { value: "roleplay", label: d.modeRoleplay },
          { value: "exam", label: d.modeExam },
        ],
        s.mode,
        (v) => {
          s.mode = v;
          rerender();
          document.querySelector<HTMLInputElement>(`input[name="mode"][value="${v}"]`)?.focus();
        },
      ),
      modePanel,
    ),
    block("voice", d.voiceRow, h("p", { class: "hint", style: "margin-top: 0" }, d.voicesSpeak(s.lang)), voiceList),
    optionsBlock,
    h(
      "div",
      { class: "start-block", id: "row-mic" },
      h("div", { class: "mic-check" }, testBtn, meter),
      micStatus,
      startBtn,
      startError,
      h("p", { class: "start-foot" }, d.headphonesTip, " ", d.setupPrivacy),
    ),
  );

  clear(root);
  root.append(
    h(
      "div",
      { class: "setup" },
      h(
        "section",
        { class: "hero", "aria-labelledby": "setup-title" },
        h("div", { class: "hero-inner" }, orbButton, h("h1", { id: "setup-title", class: "hero-title" }, d.setupTitle), h("p", { class: "hero-lead" }, d.setupLead), partnerLine),
      ),
      form,
      h(
        "ul",
        { class: "howto" },
        h("li", null, h("strong", null, d.howTitle1), d.setupHow1),
        h("li", null, h("strong", null, d.howTitle2), d.setupHow2),
        h("li", null, h("strong", null, d.howTitle3), d.setupHow3),
      ),
    ),
  );

  const heroEl = root.querySelector<HTMLElement>(".hero");
  if (heroEl) orb.followPointer(heroEl);

  return () => {
    stopPreview();
    onPreviewChange = null;
    orb.destroy();
    if (testing) {
      testing = false;
      window.clearTimeout(testTimer);
      mic.stop();
    }
  };
}
