import { audioContext } from "./engine";

// Shows the partner's words as they are heard instead of when the text arrives.
//
// The server sends each sentence's text just before that sentence's audio, on
// the same socket. So the first audio chunk queued after a text message marks
// where the sentence starts on the audio clock, and the last one where it ends.
// Words are revealed across that span, weighted by their length.

interface Sentence {
  words: string[];
  /** Where each word starts, as a fraction of the sentence (by characters). */
  at: number[];
  start: number;
  end: number;
  timed: boolean; // has a place on the audio clock
}

interface Turn {
  sentences: Sentence[];
  shown: number; // words shown so far, across sentences
  audioDone: boolean; // audio_end arrived
}

export interface CaptionEvents {
  /** The visible text of a turn changed. */
  onText: (turn: number, text: string) => void;
  /** A sentence started showing (for screen readers). */
  onSentence?: (turn: number, text: string) => void;
}

export class Captions {
  private turns = new Map<number, Turn>();
  private stopped = new Set<number>();
  private raf = 0;

  constructor(private events: CaptionEvents) {}

  /** The text of the next sentence; its audio follows. */
  text(turn: number, text: string): void {
    if (this.stopped.has(turn)) return;
    const t = this.turn(turn);
    this.settle(t);
    const words = text.split(/\s+/).filter(Boolean);
    if (!words.length) return;
    const total = words.reduce((n, w) => n + w.length + 1, 0);
    let acc = 0;
    const at = words.map((w) => {
      const f = acc / total;
      acc += w.length + 1;
      return f;
    });
    t.sentences.push({ words, at, start: 0, end: 0, timed: false });
    this.loop();
  }

  /** An audio chunk of the latest sentence was queued to play at [start, end). */
  audio(turn: number, span: { start: number; end: number } | null): void {
    const t = this.turns.get(turn);
    const s = t?.sentences[t.sentences.length - 1];
    if (!t || !s || !span) return;
    if (!s.timed) {
      s.timed = true;
      s.start = span.start;
    }
    s.end = Math.max(s.end, span.end);
  }

  /** All audio of the turn has been sent. */
  end(turn: number): void {
    const t = this.turns.get(turn);
    if (!t) return;
    t.audioDone = true;
    this.settle(t);
    this.loop();
  }

  /** Interrupted: keep the words already heard, drop the rest. */
  stop(turn: number): void {
    this.stopped.add(turn);
    const t = this.turns.get(turn);
    if (!t) return;
    this.step(turn, t, this.now());
    this.turns.delete(turn);
  }

  stopAll(): void {
    for (const turn of [...this.turns.keys()]) this.stop(turn);
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private turn(turn: number): Turn {
    let t = this.turns.get(turn);
    if (!t) {
      t = { sentences: [], shown: 0, audioDone: false };
      this.turns.set(turn, t);
    }
    return t;
  }

  // Sentences that got no audio (speech failed) show when the audio before
  // them has finished, so the text is never lost.
  private settle(t: Turn): void {
    let prevEnd = this.now();
    for (const s of t.sentences) {
      if (!s.timed) {
        s.timed = true;
        s.start = s.end = prevEnd;
      }
      prevEnd = Math.max(prevEnd, s.end);
    }
  }

  private now(): number {
    const c = audioContext();
    // Without a running audio clock nothing plays: show the text right away.
    return c.state === "running" ? c.currentTime : Infinity;
  }

  private loop(): void {
    if (this.raf) return;
    const frame = () => {
      this.raf = 0;
      const now = this.now();
      let pending = false;
      for (const [turn, t] of this.turns) {
        this.step(turn, t, now);
        const words = t.sentences.reduce((n, s) => n + s.words.length, 0);
        if (t.shown < words || !t.audioDone) pending = true;
        else this.turns.delete(turn);
      }
      if (pending) this.raf = requestAnimationFrame(frame);
    };
    this.raf = requestAnimationFrame(frame);
  }

  private step(turn: number, t: Turn, now: number): void {
    let shown = 0;
    const started: string[] = [];
    for (const [i, s] of t.sentences.entries()) {
      // A sentence's audio is complete once a later one has begun, or the turn ended.
      const complete = t.audioDone || i < t.sentences.length - 1;
      if (!s.timed || now < s.start) break;
      const dur = s.end - s.start;
      let n = s.words.length;
      if (!(complete && now >= s.end) && dur > 0) {
        n = 0;
        while (n < s.words.length && s.at[n] * dur <= now - s.start) n++;
      }
      if (n > 0 && shown >= t.shown) started.push(s.words.join(" ")); // first word newly shown
      shown += n;
      if (n < s.words.length) break;
    }
    if (shown <= t.shown) return;
    t.shown = shown;
    const text = t.sentences.flatMap((s) => s.words).slice(0, shown).join(" ");
    this.events.onText(turn, text);
    for (const sen of started) this.events.onSentence?.(turn, sen);
  }
}
