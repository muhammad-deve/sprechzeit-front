// Real-time loudness and spectrum of an audio node, used to make the orb
// move with the actual sound (the learner's voice or the partner's).

export const BANDS = 6;

export class SoundMeter {
  readonly analyser: AnalyserNode;
  private time: Float32Array<ArrayBuffer>;
  private freq: Float32Array<ArrayBuffer>;
  private edges: number[];
  private out = new Array<number>(BANDS).fill(0);

  constructor(ctx: BaseAudioContext) {
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.3; // low smoothing keeps the visual in sync with the sound
    this.analyser.minDecibels = -90;
    this.analyser.maxDecibels = -20;
    this.time = new Float32Array(this.analyser.fftSize);
    this.freq = new Float32Array(this.analyser.frequencyBinCount);
    // Log-spaced bands across the speech range (~90 Hz – 5 kHz).
    const nyq = ctx.sampleRate / 2;
    const bin = (hz: number) => Math.max(1, Math.min(this.freq.length - 1, Math.round((hz / nyq) * this.freq.length)));
    this.edges = Array.from({ length: BANDS + 1 }, (_, i) => bin(90 * Math.pow(5000 / 90, i / BANDS)));
  }

  /** Loudness 0..1 with a noise gate, so silence keeps the orb calm. */
  level(): number {
    this.analyser.getFloatTimeDomainData(this.time);
    let sum = 0;
    for (let i = 0; i < this.time.length; i++) sum += this.time[i] * this.time[i];
    const rms = Math.sqrt(sum / this.time.length);
    if (rms <= 0) return 0;
    const db = 20 * Math.log10(rms);
    // -52 dB (room noise) → 0, -12 dB (loud speech) → 1
    return Math.max(0, Math.min(1, (db + 52) / 40));
  }

  /** Energy per band, 0..1. */
  bands(): number[] {
    this.analyser.getFloatFrequencyData(this.freq);
    const min = this.analyser.minDecibels;
    const range = this.analyser.maxDecibels - min;
    for (let b = 0; b < BANDS; b++) {
      let acc = 0;
      let n = 0;
      for (let i = this.edges[b]; i < Math.max(this.edges[b] + 1, this.edges[b + 1]); i++) {
        acc += Math.max(0, Math.min(1, (this.freq[i] - min) / range));
        n++;
      }
      // gate the quiet floor so only real sound moves the shape
      this.out[b] = Math.max(0, (acc / Math.max(1, n) - 0.22) / 0.78);
    }
    return this.out;
  }
}
