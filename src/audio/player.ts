import { audioContext } from "./engine";
import { SoundMeter } from "./meter";

const RATE = 24000;

interface TurnState {
  turn: number;
  sources: Set<AudioBufferSourceNode>;
  ended: boolean; // server said audio_end
  started: boolean;
}

export interface PlayerEvents {
  /** First audio of a turn was scheduled; delayMs until it is heard. */
  onStart?: (turn: number, delayMs: number) => void;
  /** All audio of a turn has finished playing. */
  onEnd?: (turn: number) => void;
}

/**
 * Plays streamed 24 kHz linear16 PCM gap-free, in arrival order, and can stop
 * instantly (barge-in).
 */
export class PcmPlayer {
  private nextTime = 0;
  private turns = new Map<number, TurnState>();
  private dropped = new Set<number>();
  private gain: GainNode | null = null;
  events: PlayerEvents = {};

  private meter: SoundMeter | null = null;

  private out(): GainNode {
    if (!this.gain) {
      const c = audioContext();
      this.gain = c.createGain();
      this.meter = new SoundMeter(c);
      this.gain.connect(this.meter.analyser);
      this.meter.analyser.connect(c.destination);
    }
    return this.gain;
  }

  /** Loudness and spectrum of what is playing right now (for the orb). */
  sound(): { level: number; bands: number[] } | null {
    if (!this.meter || !this.playing) return null;
    return { level: this.meter.level(), bands: this.meter.bands() };
  }

  get playing(): boolean {
    for (const t of this.turns.values()) if (t.sources.size > 0) return true;
    return false;
  }

  /**
   * Queues a chunk and returns when it will play, on the audio clock
   * (audioContext().currentTime), or null if it was not queued.
   */
  push(turn: number, pcm: ArrayBuffer, byteOffset = 0): { start: number; end: number } | null {
    if (this.dropped.has(turn)) return null;
    const c = audioContext();
    // The frame header is 9 bytes, so copy to get 2-byte alignment.
    const body = pcm.slice(byteOffset, byteOffset + ((pcm.byteLength - byteOffset) & ~1));
    const samples = new Int16Array(body);
    if (samples.length === 0) return null;
    const buf = c.createBuffer(1, samples.length, RATE);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < samples.length; i++) ch[i] = samples[i] / 32768;
    let st = this.turns.get(turn);
    if (!st) {
      st = { turn, sources: new Set(), ended: false, started: false };
      this.turns.set(turn, st);
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    src.connect(this.out());
    const startAt = Math.max(c.currentTime + 0.03, this.nextTime);
    src.start(startAt);
    this.nextTime = startAt + buf.duration;
    st.sources.add(src);
    if (!st.started) {
      st.started = true;
      this.events.onStart?.(turn, (startAt - c.currentTime) * 1000);
    }
    const s = st;
    src.onended = () => {
      s.sources.delete(src);
      this.maybeEnd(s);
    };
    return { start: startAt, end: this.nextTime };
  }

  /** The server sent all audio for this turn. */
  end(turn: number): void {
    const st = this.turns.get(turn);
    if (!st) {
      this.events.onEnd?.(turn);
      return;
    }
    st.ended = true;
    this.maybeEnd(st);
  }

  private maybeEnd(st: TurnState): void {
    if (st.ended && st.sources.size === 0 && this.turns.get(st.turn) === st) {
      this.turns.delete(st.turn);
      this.events.onEnd?.(st.turn);
    }
  }

  /** Stop everything now and ignore late audio for these turns. */
  stopAll(): number[] {
    const stopped: number[] = [];
    for (const st of this.turns.values()) {
      stopped.push(st.turn);
      this.dropped.add(st.turn);
      for (const s of st.sources) {
        s.onended = null;
        try {
          s.stop();
        } catch {
          /* already stopped */
        }
      }
    }
    this.turns.clear();
    this.nextTime = 0;
    return stopped;
  }

  drop(turn: number): void {
    this.dropped.add(turn);
    const st = this.turns.get(turn);
    if (!st) return;
    for (const s of st.sources) {
      s.onended = null;
      try {
        s.stop();
      } catch {
        /* already stopped */
      }
    }
    this.turns.delete(turn);
    if (this.turns.size === 0) this.nextTime = 0;
  }
}
