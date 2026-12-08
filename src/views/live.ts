import { Captions } from "../audio/captions";
import { PcmPlayer } from "../audio/player";
import { Connection, type PartnerState } from "../connection";
import { announce, clear, h, icon, mmss } from "../dom";
import { loc, t } from "../i18n";
import { Orb, paletteFor } from "../orb";
import { avatarEl } from "../avatars";
import { saveReport } from "../store";
import type { AppCtx } from "../app";
import type { Exam, Line, Phase, Report } from "../types";
import { mic } from "./setup";

/** Debug/test hook: a log of session events, read by the end-to-end tests. */
interface DebugLog {
  events: { t: number; type: string; data?: unknown }[];
}
declare global {
  interface Window {
    __sprechzeit?: DebugLog;
  }
}

function debug(type: string, data?: unknown): void {
  const log = (window.__sprechzeit ??= { events: [] });
  log.events.push({ t: performance.now(), type, data });
  if (log.events.length > 2000) log.events.splice(0, 1000);
}

const VAD_THRESHOLD = 0.06; // RMS while the partner is speaking (after echo cancellation)
const VAD_FRAMES = 3; // ~150 ms of loud input

export function renderLive(root: HTMLElement, ctx: AppCtx, onDone: (reportId: string | null) => void): () => void {
  const d = t();
  const s = ctx.settings;
  const lc = ctx.cfg.languages[s.lang];
  const voiceIdx = Math.max(0, lc.voices.findIndex((v) => v.id === s.voice[s.lang]));
  const partnerName = lc.voices[voiceIdx]?.name ?? d.reportPartner;

  const conn = new Connection();
  const player = new PcmPlayer();
  let state: PartnerState = "connecting";
  let muted = false;
  let ended = false;
  let finished = false;
  let startedAt = 0;
  let maxSeconds = ctx.cfg.maxSessionMinutes * 60;
  let clockTimer = 0;
  let exam: Exam | null = null;
  let phaseIdx = -1;
  let phaseStarted = 0;
  let vadCount = 0;
  let wakeLock: { release(): Promise<void> } | null = null;
  const lines: Line[] = [];
  // On small screens the task starts collapsed so the conversation keeps its room.
  const wide = window.matchMedia("(min-width: 64rem)").matches;

  let title = d.modeLabel[s.mode];
  if (s.mode === "roleplay") title = loc(lc.scenarios.find((x) => x.id === s.scenario[s.lang])?.title);
  if (s.mode === "exam") title = loc(lc.exams.find((x) => x.id === s.exam[s.lang])?.title);
  if (s.mode === "free") title = s.customTopic || loc(lc.topics.find((x) => x.id === s.topic[s.lang])?.label) || d.modeLabel.free;

  // DOM
  const timerEl = h("span", { class: "live-timer", "aria-label": d.liveTimer }, "0:00");
  const orbCanvas = h("canvas", { class: "live-orb", "aria-hidden": "true" });
  const orb = new Orb(orbCanvas, paletteFor(voiceIdx));
  orb.setState("thinking");
  // Tapping the orb interrupts the partner while they speak; otherwise it just reacts.
  const orbButton = h("button", { type: "button", class: "orb-button orb-live", "aria-label": partnerName, onclick: () => onOrbTap() }, orbCanvas);
  const stateText = h("span", null, d.liveStateConnecting);
  const stateEl = h(
    "p",
    { class: "stage-state", role: "status", "aria-live": "polite" },
    avatarEl(s.voice[s.lang], paletteFor(voiceIdx), "avatar state-avatar"),
    stateText,
  );
  const tapHint = h("p", { class: "stage-hint" });
  const transcriptBtn = h("button", { type: "button", class: "live-toggle", "aria-pressed": "false", onclick: () => setTranscript(!s.showTranscript) });
  const task = h("details", { class: "task", hidden: true });
  const muteBtn = h(
    "button",
    { type: "button", class: "ctl ctl-mic", "aria-pressed": "false", "aria-keyshortcuts": "Space", onclick: () => toggleMute() },
    h("span", { class: "ctl-circle" }, icon("mic")),
    h("span", { class: "ctl-label" }, d.liveMute),
  );
  const doneBtn = h(
    "button",
    { type: "button", class: "ctl ctl-done", hidden: true, onclick: () => conn.sendJSON({ type: "done_speaking" }) },
    h("span", { class: "ctl-circle" }, icon("check")),
    h("span", { class: "ctl-label" }, d.liveDone),
  );
  const endBtn = h(
    "button",
    { type: "button", class: "ctl ctl-end", "aria-label": d.liveEnd, onclick: () => endSession() },
    h("span", { class: "ctl-circle" }, icon("end")),
    h("span", { class: "ctl-label", "aria-hidden": "true" }, d.liveEndShort),
  );
  const toast = h("div", { class: "toast", role: "alert", hidden: true });
  const empty = h("p", { class: "chat-empty" }, d.liveWaitingFirst);
  const list = h("ol", { class: "bubbles" });
  const chat = h("section", { class: "chat", "aria-label": d.liveTranscript, tabindex: "0" }, empty, list);
  const sr = h("div", { class: "visually-hidden", "aria-live": "polite" });
  const reporting = h(
    "div",
    { class: "reporting", hidden: true, role: "status" },
    h("div", { class: "reporting-dots", "aria-hidden": "true" }, h("span"), h("span"), h("span")),
    h("p", null, d.reportWriting),
  );

  if (s.mode === "roleplay") {
    const sc = lc.scenarios.find((x) => x.id === s.scenario[s.lang]);
    if (sc) {
      task.append(h("summary", null, d.liveTask), h("div", { class: "task-body" }, h("p", null, loc(sc.task))));
      task.hidden = false;
      task.open = wide;
    }
  }

  clear(root);
  root.append(
    h(
      "div",
      { class: "live", "data-mode": s.mode },
      h(
        "div",
        { class: "live-bar" },
        h("h1", { class: "live-title" }, h("span", null, title), h("span", { class: "badge" }, s.level === "auto" ? d.levelAuto : s.level)),
        h("div", { class: "live-bar-end" }, transcriptBtn, timerEl),
      ),
      h("section", { class: "stage", "aria-label": partnerName }, orbButton, stateEl, tapHint, task),
      chat,
      h("div", { class: "controls" }, muteBtn, doneBtn, endBtn, h("p", { class: "controls-hint" }, d.liveShortcut, " ", d.liveShortcutT)),
      toast,
      reporting,
      sr,
    ),
  );
  document.body.classList.add("is-live");
  const liveEl = root.querySelector<HTMLElement>(".live")!;
  root.querySelector(".stage")?.append(h("p", { class: "transcript-off-note" }, d.liveTranscriptHidden));
  setTranscript(s.showTranscript !== false);
  const stageEl = root.querySelector<HTMLElement>(".stage");
  if (stageEl) orb.followPointer(stageEl);

  // Orb follows whoever is talking
  // The orb moves with whoever is talking: the partner's voice while it
  // speaks, the learner's microphone while it listens.
  orb.soundSource = () => {
    const out = player.sound();
    if (out) return out;
    if (state === "listening" && !muted && mic.meter) return { level: mic.meter.level(), bands: mic.meter.bands() };
    return null;
  };

  function setState(next: PartnerState) {
    state = next;
    const label: Record<PartnerState, string> = {
      connecting: d.liveStateConnecting,
      listening: d.liveStateListening(partnerName),
      thinking: d.liveStateThinking(partnerName),
      speaking: d.liveStateSpeaking(partnerName),
      reporting: d.liveReporting,
    };
    const showMuted = muted && next === "listening";
    stateText.textContent = showMuted ? d.liveStateMuted : label[next];
    const speaking = next === "speaking";
    tapHint.textContent = speaking ? d.liveTapInterrupt(partnerName) : "";
    orbButton.setAttribute("aria-label", speaking ? d.liveInterrupt(partnerName) : partnerName);
    orb.setState(showMuted ? "muted" : next === "connecting" || next === "reporting" ? "thinking" : next);
  }

  function interrupt(source: string) {
    const turns = player.stopAll();
    captions.stopAll();
    turns.forEach(markInterrupted);
    conn.sendJSON({ type: "barge_in" });
    debug("barge-in", { source, turns });
    setState("listening");
  }

  function onOrbTap() {
    orb.poke();
    if (player.playing || state === "speaking") interrupt("tap");
  }

  function setTranscript(show: boolean) {
    s.showTranscript = show;
    ctx.save();
    liveEl.classList.toggle("no-transcript", !show);
    transcriptBtn.setAttribute("aria-pressed", String(!show));
    transcriptBtn.replaceChildren(icon(show ? "eyeOff" : "eye"), h("span", null, show ? d.liveHideTranscript : d.liveShowTranscript));
    debug("transcript", show);
  }

  function showError(msg: string, sticky = false) {
    if (!toast.hidden && toast.textContent?.includes(msg)) return;
    clear(toast);
    toast.append(icon("alert"), h("span", null, msg));
    if (!sticky) toast.append(h("button", { type: "button", class: "toast-close", onclick: () => (toast.hidden = true) }, d.dismiss));
    toast.hidden = false;
  }

  // Transcript as chat bubbles
  let userBubble: HTMLElement | null = null;
  const partnerBubbles = new Map<number, { el: HTMLElement; content: string }>();

  function nearBottom() {
    return chat.scrollHeight - chat.scrollTop - chat.clientHeight < 120;
  }
  function addBubble(role: "user" | "partner") {
    empty.hidden = true;
    const el = h("li", { class: `bubble bubble-${role}` });
    const stick = nearBottom();
    list.append(el);
    if (stick) chat.scrollTop = chat.scrollHeight;
    return el;
  }
  function keepScrolled(stick: boolean) {
    if (stick) chat.scrollTop = chat.scrollHeight;
  }

  function onUserTranscript(text: string, final: boolean) {
    const stick = nearBottom();
    if (!userBubble) {
      userBubble = addBubble("user");
      userBubble.classList.add("interim");
      userBubble.setAttribute("aria-hidden", "true");
    }
    userBubble.textContent = text;
    if (final) {
      userBubble.classList.remove("interim");
      userBubble.removeAttribute("aria-hidden");
      lines.push({ role: "user", text, at: elapsed() });
      userBubble = null;
    }
    keepScrolled(stick);
  }

  // The partner's words appear as they are spoken (see Captions), so the
  // bubble is created when the text arrives but stays hidden until then.
  const captions = new Captions({
    onText: (turn, text) => {
      const pb = partnerBubbles.get(turn);
      if (!pb) return;
      const stick = nearBottom();
      pb.el.hidden = false;
      pb.el.textContent = text;
      keepScrolled(stick);
    },
    onSentence: (_turn, text) => announce(sr, text),
  });

  function onPartnerText(turn: number, text: string) {
    let pb = partnerBubbles.get(turn);
    if (!pb) {
      if (userBubble?.textContent) {
        userBubble.classList.remove("interim");
        userBubble.removeAttribute("aria-hidden");
        userBubble = null;
      }
      pb = { el: addBubble("partner"), content: "" };
      pb.el.hidden = true;
      partnerBubbles.set(turn, pb);
      lines.push({ role: "partner", text: "", at: elapsed() });
    }
    pb.content = pb.content ? `${pb.content} ${text}` : text;
    const last = [...lines].reverse().find((x) => x.role === "partner");
    if (last) last.text = pb.content;
    captions.text(turn, text);
  }

  function markInterrupted(turn: number) {
    partnerBubbles.get(turn)?.el.classList.add("interrupted");
  }

  // Exam panel
  function renderExam() {
    if (!exam) return;
    const wasOpen = task.hidden ? wide : task.open;
    clear(task);
    task.hidden = false;
    task.open = wasOpen;
    const ph = exam.phases[phaseIdx];
    const body = h("div", { class: "task-body" });
    body.append(h("ol", { class: "phases", "aria-label": d.livePhase }, exam.phases.map((p, i) => h("li", { class: i === phaseIdx ? "current" : i < phaseIdx ? "done" : "", title: loc(p.title) }))));
    if (ph) {
      body.append(h("div", { class: "phase-head" }, h("span", null, loc(ph.title)), h("span", { class: "phase-clock", id: "phase-clock" }, mmss(ph.seconds))));
      if (ph.kind === "prep") body.append(h("p", null, d.livePrep));
      if (ph.kind === "monologue") body.append(h("p", null, d.liveMonologue));
      if (ph.card) body.append(h("p", { class: "task-card" }, ph.card));
    } else {
      body.append(h("p", null, d.liveExamDone));
    }
    task.append(h("summary", null, d.liveTask), body);
    doneBtn.hidden = !ph || ph.kind === "dialog";
  }

  function onPhase(index: number, phase: Phase | null, done: boolean) {
    if (!exam) return;
    phaseIdx = done ? exam.phases.length : index;
    if (phase) exam.phases[index] = phase;
    phaseStarted = performance.now();
    renderExam();
    debug("phase", { index, done });
  }

  function elapsed() {
    return startedAt ? (performance.now() - startedAt) / 1000 : 0;
  }
  function tick() {
    const e = elapsed();
    const left = maxSeconds - e;
    timerEl.textContent = left < 120 ? d.liveRemaining(mmss(left)) : mmss(e);
    if (exam && phaseIdx >= 0 && phaseIdx < exam.phases.length) {
      const el = document.getElementById("phase-clock");
      const p = exam.phases[phaseIdx];
      if (el && p) el.textContent = mmss(p.seconds - (performance.now() - phaseStarted) / 1000);
    }
  }

  // Microphone → server, orb and barge-in
  mic.handlers = {
    onFrame: (pcm) => {
      if (!muted) conn.sendAudio(pcm);
    },
    onLevel: (rms) => {
      if (!muted && player.playing && rms > VAD_THRESHOLD) {
        vadCount++;
        if (vadCount >= VAD_FRAMES) {
          vadCount = 0;
          interrupt("client-vad");
        }
      } else {
        vadCount = 0;
      }
    },
  };
  mic.setSending(true);

  function toggleMute() {
    muted = !muted;
    mic.setSending(!muted);
    muteBtn.setAttribute("aria-pressed", String(muted));
    muteBtn.replaceChildren(h("span", { class: "ctl-circle" }, icon(muted ? "micOff" : "mic")), h("span", { class: "ctl-label" }, muted ? d.liveUnmute : d.liveMute));
    conn.sendJSON({ type: "mute", muted });
    setState(state);
    debug("mute", muted);
  }

  function onKey(e: KeyboardEvent) {
    if ((e.key === "t" || e.key === "T") && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const tg = e.target as HTMLElement | null;
      if (!tg || (tg.tagName !== "INPUT" && tg.tagName !== "TEXTAREA")) setTranscript(!s.showTranscript);
      return;
    }
    if (e.code !== "Space" && e.key !== " ") return;
    const tgt = e.target as HTMLElement | null;
    if (tgt && (tgt.tagName === "INPUT" || tgt.tagName === "TEXTAREA" || tgt.tagName === "SUMMARY" || tgt.isContentEditable)) return;
    if (tgt === muteBtn) return;
    e.preventDefault();
    if (!e.repeat && !ended) toggleMute();
  }
  document.addEventListener("keydown", onKey);

  function onBeforeUnload(e: BeforeUnloadEvent) {
    if (!ended) {
      e.preventDefault();
      e.returnValue = "";
    }
  }
  window.addEventListener("beforeunload", onBeforeUnload);

  player.events = {
    onStart: (turn, delayMs) => {
      conn.sendJSON({ type: "playback", event: "started", turn, delayMs, rttMs: conn.rttMs });
      debug("audio-start", { turn, delayMs });
    },
    onEnd: (turn) => {
      conn.sendJSON({ type: "playback", event: "ended", turn });
      debug("audio-end", { turn });
      if (!player.playing && state === "speaking") setState("listening");
    },
  };

  conn.events = {
    onReady: (info) => {
      startedAt = performance.now();
      maxSeconds = info.maxSeconds;
      if (info.exam) {
        exam = info.exam;
        renderExam();
      }
      clockTimer = window.setInterval(tick, 500);
      tick();
      debug("ready", info.sessionId);
      (navigator as Navigator & { wakeLock?: { request(t: string): Promise<{ release(): Promise<void> }> } }).wakeLock
        ?.request("screen")
        .then((w) => (wakeLock = w))
        .catch(() => undefined);
    },
    onState: (st) => {
      if (st === "reporting") return;
      if (st === "listening" && player.playing) return;
      setState(st);
      if (st === "listening" && !lines.length) empty.textContent = d.liveEmptyHint;
    },
    onUserTranscript: (text, final) => {
      onUserTranscript(text, final);
      debug(final ? "user-final" : "user-interim", text);
    },
    onPartnerText: (turn, text) => {
      onPartnerText(turn, text);
      debug("partner-text", { turn, text });
    },
    onAudio: (turn, data) => {
      captions.audio(turn, player.push(turn, data, 9));
      if (state !== "speaking") setState("speaking");
    },
    onAudioEnd: (turn) => {
      player.end(turn);
      captions.end(turn);
      debug("audio-end-server", { turn });
    },
    onBargeIn: (turn) => {
      player.drop(turn);
      captions.stop(turn);
      markInterrupted(turn);
      setState("listening");
      debug("barge-in", { source: "server", turn, turns: [turn] });
    },
    onPhase,
    onExamComplete: () => debug("exam-complete"),
    onLatency: (st) => {
      debug("latency", st);
      console.info("[sprechzeit] latency (ms after end of speech)", st);
    },
    onError: (code) => {
      debug("error", code);
      const msg =
        ({ busy: d.errBusy, quota: d.errQuota, generation_failed: d.errGeneration, stt_unavailable: d.errSttUnavailable, stt_lost: d.errSttLost } as Record<string, string>)[code] ??
        d.errConnection;
      showError(msg);
    },
    onEnded: (reason) => {
      debug("ended", reason);
      beginReporting();
    },
    onReport: (rep) => {
      debug("report", { id: rep.id, mistakes: rep.mistakes.length, vocab: rep.vocabulary.length });
      finish(rep);
    },
    onClose: (wasReady, gotReport) => {
      debug("close", { wasReady, gotReport });
      if (gotReport || finished) return;
      if (!wasReady) {
        teardown();
        showError(d.errStart, true);
        endBtn.setAttribute("aria-label", d.navPractice);
        endBtn.replaceChildren(h("span", { class: "ctl-circle" }, icon("back")), h("span", { class: "ctl-label" }, d.navPractice));
        endBtn.onclick = () => {
          finished = true;
          document.body.classList.remove("is-live");
          onDone(null);
        };
        endBtn.disabled = false;
        return;
      }
      finish(localReport());
    },
  };

  function beginReporting() {
    if (ended) return;
    ended = true;
    player.stopAll();
    captions.stopAll();
    mic.handlers = {};
    mic.stop();
    window.clearInterval(clockTimer);
    setState("reporting");
    reporting.hidden = false;
    endBtn.disabled = true;
    muteBtn.disabled = true;
    doneBtn.hidden = true;
  }

  function endSession() {
    if (ended) return;
    beginReporting();
    if (conn.isOpen) conn.sendJSON({ type: "end" });
    else finish(localReport());
  }

  function localReport(): Report {
    return {
      id: `local-${Date.now()}`,
      createdAt: new Date().toISOString(),
      lang: s.lang,
      level: s.level,
      mode: s.mode,
      title: { en: title, de: title },
      voice: partnerName,
      durationSeconds: Math.round(elapsed()),
      transcript: lines.filter((l) => l.text),
      fluency: { words: 0, speakingSeconds: 0, wordsPerMinute: 0, longPauses: 0, longPauseSeconds: [], avgLongPauseSeconds: 0, maxLongPauseSeconds: 0, fillers: 0, fillersPer100Words: 0, fillerExamples: [], turns: 0 },
      summary: "",
      mistakes: [],
      vocabulary: [],
      tips: [],
      error: "connection_lost",
    };
  }

  function teardown() {
    ended = true;
    window.clearInterval(clockTimer);
    document.removeEventListener("keydown", onKey);
    window.removeEventListener("beforeunload", onBeforeUnload);
    player.stopAll();
    captions.stopAll();
    mic.handlers = {};
    mic.stop();
    wakeLock?.release().catch(() => undefined);
    wakeLock = null;
  }

  function finish(rep: Report) {
    if (finished) return;
    finished = true;
    teardown();
    orb.destroy();
    conn.close();
    saveReport(rep);
    document.body.classList.remove("is-live");
    onDone(rep.id);
  }

  setState("connecting");
  conn.open(s);

  return () => {
    if (!finished) {
      finished = true;
      teardown();
      conn.close();
    }
    orb.destroy();
    document.body.classList.remove("is-live");
  };
}
