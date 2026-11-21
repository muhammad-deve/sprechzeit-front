import { BANDS } from "./audio/meter";

// The partner's "voice orb": a two-colour gradient blob drawn on a canvas.
// It breathes when idle, swells with the learner's voice while listening,
// swirls while thinking and pulses with the partner's speech.

export type OrbState = "idle" | "listening" | "thinking" | "speaking" | "muted";

export type OrbColors = readonly [string, string];

/** Warm gradient pairs; each voice gets one, the brand uses the first. */
export const ORB_PALETTES: OrbColors[] = [
  ["#FFB067", "#F2557A"], // apricot → rose
  ["#FFD27A", "#EF5B6E"], // gold → rose
  ["#FF9F80", "#C83E8C"], // coral → magenta
  ["#FFC7A6", "#E2456A"], // peach → raspberry
  ["#FFB067", "#E4573D"], // apricot → vermilion
  ["#FFE3A6", "#F0785A"], // butter → coral
];

export function paletteFor(index: number): OrbColors {
  return ORB_PALETTES[((index % ORB_PALETTES.length) + ORB_PALETTES.length) % ORB_PALETTES.length];
}

interface Look {
  amp: number; // wobble amplitude (fraction of radius)
  speed: number; // time scale
  spin: number; // gradient rotation speed
  react: number; // how much the level swells the orb
}

const LOOKS: Record<OrbState, Look> = {
  idle: { amp: 0.045, speed: 0.55, spin: 0.18, react: 0.2 },
  listening: { amp: 0.045, speed: 0.8, spin: 0.25, react: 0.32 },
  thinking: { amp: 0.085, speed: 1.9, spin: 1.1, react: 0 },
  speaking: { amp: 0.05, speed: 1.1, spin: 0.35, react: 0.34 },
  muted: { amp: 0.02, speed: 0.3, spin: 0.08, react: 0 },
};

function lerp(a: number, b: number, k: number): number {
  return a + (b - a) * k;
}

export class Orb {
  private ctx: CanvasRenderingContext2D;
  private raf = 0;
  private t = Math.random() * 100;
  private last = 0;
  private level = 0;
  private target = 0;
  private look: Look = { ...LOOKS.idle };
  private state: OrbState = "idle";
  private reduced: boolean;
  private seeds = [Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28];
  private resizeObs: ResizeObserver;
  private visible = true;
  levelSource: (() => number) | null = null;
  /** Live sound (loudness + spectrum). When present it drives the shape. */
  soundSource: (() => { level: number; bands: number[] } | null) | null = null;
  private bands = new Array<number>(BANDS).fill(0);
  // Visual auto-gain: the running peak of the current voice, so soft and
  // loud speakers both get the full range of motion.
  private peak = 0.35;
  private bandPhase = Array.from({ length: BANDS }, () => Math.random() * 6.28);
  // Pointer interaction: where the cursor is (relative to the orb, in radii)
  // and how strongly the orb leans towards it.
  private px = 0;
  private py = 0;
  private pull = 0;
  private pullTarget = 0;
  private tx = 0;
  private ty = 0;
  private pokeAmt = 0;
  private detach: (() => void) | null = null;
  // Idle life: while nobody talks or touches it, the orb breathes, floats,
  // glances around and now and then does a small squash-and-stretch hop.
  private clock = 0;
  private idleW = 0; // 0..1, fades the idle behaviour in and out
  private nextGlance = 1.5;
  private glanceEnd = 0;
  private glanceTarget = 0;
  private glanceX = 0;
  private glanceY = 0;
  private hopP = -1; // hop progress 0..1, -1 when not hopping
  private nextHop = 3;
  private sx = 1;
  private sy = 1;
  private hopY = 0;
  // Spin: every tap adds speed, so rapid taps make it twirl.
  private spinA = 0;
  private spinV = 0;
  // Listening: lean in and tilt the "head" while you talk, nod on your
  // syllables and give a little double nod ("mm-hm") when you pause.
  private attn = 0;
  private tilt = 0;
  private tiltSide = 1;
  private slow = 0;
  private lastNod = 0;
  private nodP = -1;
  private nodCount = 0;
  private heard = 0;
  private quiet = 0;
  private nodY = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    private colors: OrbColors = ORB_PALETTES[0],
  ) {
    this.ctx = canvas.getContext("2d")!;
    this.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(canvas);
    this.resize();
    document.addEventListener("visibilitychange", this.onVisibility);
    this.raf = requestAnimationFrame(this.frame);
  }

  private onVisibility = () => {
    this.visible = document.visibilityState === "visible";
    if (this.visible && !this.raf) {
      this.last = 0;
      this.raf = requestAnimationFrame(this.frame);
    }
  };

  setColors(c: OrbColors): void {
    this.colors = c;
  }

  setState(s: OrbState): void {
    this.state = s;
  }

  /** 0..1 loudness; ignored when a levelSource is set. */
  setLevel(v: number): void {
    this.target = Math.max(0, Math.min(1, v));
  }

  /** The orb leans towards the pointer while it moves over `area`. */
  followPointer(area: HTMLElement): void {
    const move = (e: PointerEvent) => {
      const r = this.canvas.getBoundingClientRect();
      const R = Math.min(r.width, r.height) * 0.22 || 1;
      const dx = (e.clientX - (r.left + r.width / 2)) / R;
      const dy = (e.clientY - (r.top + r.height / 2)) / R;
      const dist = Math.hypot(dx, dy);
      this.tx = dx / Math.max(1, dist);
      this.ty = dy / Math.max(1, dist);
      // strongest close to the orb, fading out over ~4 radii
      this.pullTarget = Math.max(0, Math.min(1, 1.25 - dist / 4));
    };
    const leave = () => (this.pullTarget = 0);
    area.addEventListener("pointermove", move);
    area.addEventListener("pointerleave", leave);
    this.detach = () => {
      area.removeEventListener("pointermove", move);
      area.removeEventListener("pointerleave", leave);
    };
  }

  /** A playful squish, e.g. when the orb is clicked. */
  poke(): void {
    this.pokeAmt = 1;
    if (this.reduced) return;
    if (this.hopP < 0) this.hopP = 0;
    this.spinV = Math.min(26, this.spinV + 7);
  }

  private nod(times: number): void {
    if (this.nodP >= 0 || this.hopP >= 0) return;
    this.nodP = 0;
    this.nodCount = times;
    this.lastNod = this.clock;
  }

  /** Squash-and-stretch hop: anticipation, flight, landing wobble. */
  private hopShape(p: number): { sq: number; y: number } {
    if (p < 0.18) return { sq: Math.sin(((p / 0.18) * Math.PI) / 2) * 0.12, y: 0 };
    if (p < 0.78) {
      const k = (p - 0.18) / 0.6;
      return { sq: -0.1 * Math.cos(k * Math.PI), y: Math.sin(k * Math.PI) };
    }
    const k = (p - 0.78) / 0.22;
    return { sq: 0.12 * (1 - k) * Math.cos(k * Math.PI * 3), y: 0 };
  }

  destroy(): void {
    this.detach?.();
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.resizeObs.disconnect();
    document.removeEventListener("visibilitychange", this.onVisibility);
  }

  private resize(): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = this.canvas.clientWidth || 1;
    const h = this.canvas.clientHeight || 1;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private frame = (now: number) => {
    if (!this.visible) {
      this.raf = 0;
      return;
    }
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0.016;
    this.last = now;
    const goal = LOOKS[this.state];
    const k = 1 - Math.pow(0.002, dt); // smooth transitions between states
    this.look.amp = lerp(this.look.amp, goal.amp, k);
    this.look.speed = lerp(this.look.speed, goal.speed, k);
    this.look.spin = lerp(this.look.spin, goal.spin, k);
    this.look.react = lerp(this.look.react, goal.react, k);
    const sound = this.soundSource?.() ?? null;
    if (sound) {
      // normalise against the recent peak (decays over ~3 s)
      this.peak = Math.max(0.3, sound.level, this.peak * Math.exp(-dt / 3));
      this.target = sound.level < 0.02 ? 0 : Math.min(1, sound.level / this.peak);
    } else if (this.levelSource) this.target = Math.max(0, Math.min(1, this.levelSource()));
    else this.target = Math.min(this.target, 1);
    for (let b = 0; b < BANDS; b++) {
      const v = sound ? sound.bands[b] : 0;
      // quick attack, softer release: syllables pop, silence settles
      this.bands[b] += (v - this.bands[b]) * (v > this.bands[b] ? 0.5 : 0.12);
      this.bandPhase[b] += dt * (1.2 + b * 0.55) * (this.reduced ? 0 : 1);
    }
    // peak-meter ballistics: ~30 ms attack, ~200 ms release
    this.level += (this.target - this.level) * (1 - Math.pow(this.target > this.level ? 1e-9 : 0.0005, dt));
    if (!this.reduced) this.t += dt * this.look.speed;

    // idle life
    this.clock += dt;
    const idle = this.state === "idle" && !this.reduced && this.level < 0.05;
    this.idleW += ((idle ? 1 : 0) - this.idleW) * (1 - Math.pow(0.1, dt));
    if (idle && this.clock > this.nextGlance) {
      // look somewhere, mostly sideways, for a moment
      const a = (Math.random() < 0.5 ? 0 : Math.PI) + (Math.random() - 0.5) * 1.4;
      this.glanceX = Math.cos(a);
      this.glanceY = Math.sin(a) * 0.7;
      this.glanceTarget = 0.55 + Math.random() * 0.3;
      this.glanceEnd = this.clock + 0.8 + Math.random() * 0.9;
      this.nextGlance = this.clock + 2.6 + Math.random() * 3;
    }
    if (this.clock > this.glanceEnd) this.glanceTarget = 0;
    if (idle && this.hopP < 0 && this.clock > this.nextHop) {
      this.hopP = 0;
      if (Math.random() < 0.35) this.spinV += 5; // a little twirl now and then
      // sometimes a quick double hop
      this.nextHop = this.clock + (Math.random() < 0.25 ? 1.05 : 5 + Math.random() * 4);
    }
    let sq = 0;
    let hy = 0;
    if (this.hopP >= 0) {
      this.hopP += dt / 0.95;
      if (this.hopP >= 1) this.hopP = -1;
      else ({ sq, y: hy } = this.hopShape(this.hopP));
    }
    // spin from taps and twirls
    this.spinA += this.spinV * dt;
    this.spinV *= Math.pow(0.2, dt);

    // listening behaviour
    const listening = this.state === "listening" && !this.reduced;
    const voice = listening && this.level > 0.08;
    if (voice && this.heard === 0) this.tiltSide = Math.random() < 0.5 ? -1 : 1; // a new utterance
    if (voice) {
      this.heard += dt;
      this.quiet = 0;
    } else this.quiet += dt;
    this.attn += ((voice ? 1 : 0) - this.attn) * (1 - Math.pow(voice ? 0.01 : 0.25, dt));
    this.tilt += (this.tiltSide * 0.17 * this.attn - this.tilt) * (1 - Math.pow(0.02, dt));
    this.slow += (this.level - this.slow) * (1 - Math.pow(0.02, dt));
    if (voice && this.level - this.slow > 0.18 && this.clock - this.lastNod > 0.4) this.nod(1);
    if (listening && !voice && this.heard > 0.6 && this.quiet > 0.35) {
      this.heard = 0;
      this.nod(2); // "mm-hm"
    } else if (!voice && this.quiet > 0.35) this.heard = 0;
    let nd = 0;
    if (this.nodP >= 0) {
      this.nodP += dt / 0.3;
      nd = Math.sin(Math.min(1, this.nodP) * Math.PI);
      if (this.nodP >= 1) {
        this.nodCount--;
        this.nodP = this.nodCount > 0 ? 0 : -1;
      }
    }
    sq += nd * 0.06;

    const ks = 1 - Math.pow(1e-4, dt); // soften the switch between hop phases
    this.sx += (1 + sq - this.sx) * ks;
    this.sy += (1 - sq - this.sy) * ks;
    this.hopY += (hy - this.hopY) * ks;
    this.nodY += (nd - this.nodY) * ks;

    // the pointer wins over idle glances
    const glance = this.glanceTarget * this.idleW;
    const useGlance = glance > this.pullTarget;
    const kp = 1 - Math.pow(0.02, dt);
    this.pull += (Math.max(this.pullTarget, glance) - this.pull) * kp;
    this.px += ((useGlance ? this.glanceX : this.tx) - this.px) * kp;
    this.py += ((useGlance ? this.glanceY : this.ty) - this.py) * kp;
    this.pokeAmt *= Math.pow(0.04, dt); // decays in about a second
    this.draw();
    this.raf = requestAnimationFrame(this.frame);
  };

  private draw(): void {
    const ctx = this.ctx;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    ctx.clearRect(0, 0, w, h);
    const motion = this.reduced ? 0.3 : 1;
    const lean = this.pull * motion;
    const half = Math.min(w, h) / 2;
    const base = half * 0.44;
    const cx = w / 2 + this.px * lean * base * 0.12;
    let cy = h / 2 + this.py * lean * base * 0.12;
    const pAng = Math.atan2(this.py, this.px);
    const poke = this.reduced ? 0 : this.pokeAmt;
    const thinkingPulse = this.state === "thinking" && !this.reduced ? 0.03 * Math.sin(this.t * 3.2) : 0;
    // never let the shape (plus wobble) reach the canvas edge
    // Perceived size follows area, so the radius swings wide: loud speech
    // grows the orb by up to ~55 % (about double the area).
    const swell = this.level * this.look.react * 1.6 + this.bands[0] * 0.1;
    const breathe = 1 + 0.03 * Math.sin(this.clock * 1.7) * this.idleW;
    const leanIn = 1 + 0.06 * this.attn; // comes a little closer while you talk
    const R = Math.min(half * 0.7, base * breathe * leanIn * (1 + swell + thinkingPulse) * (this.state === "muted" ? 0.92 : 1));
    const { sx, sy } = this;
    // float gently, hop upwards, nod, and squash against an imaginary floor
    cy += Math.sin(this.clock * 1.05) * base * 0.05 * this.idleW - this.hopY * base * 0.24 + this.nodY * base * 0.07 + R * (1 - sy);
    // head tilt pivots on the bottom of the orb
    const tc = Math.cos(this.tilt);
    const ts = Math.sin(this.tilt);
    const pivotY = cy + R * sy;
    const spin = this.spinA;
    const amp = this.reduced ? 0.015 : this.look.amp + this.level * this.look.react * 0.35;
    const t = this.t;
    const [s1, s2, s3] = this.seeds;

    const N = 72;
    const pts: [number, number][] = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const sa = a - spin; // the outline turns with the spin
      const wob =
        0.55 * Math.sin(2 * sa + t * 0.9 + s1) + 0.3 * Math.sin(3 * sa - t * 1.3 + s2) + 0.15 * Math.sin(5 * sa + t * 2.1 + s3);
      const toward = Math.cos(a - pAng); // bulge on the side facing the pointer
      const squish = poke * 0.12 * Math.sin(this.t * 14 + a * 3);
      // Voice-driven ripples: each frequency band bends the outline with its
      // own harmonic, so different sounds give different shapes.
      let voice = 0;
      if (!this.reduced) {
        for (let b = 1; b < BANDS; b++) voice += this.bands[b] * (0.08 + 0.02 * b) * Math.sin((b + 1) * a + this.bandPhase[b]);
      }
      const r = Math.min(half * 0.95, R * (1 + amp * wob + voice + lean * 0.09 * Math.max(0, toward) ** 2 + squish));
      const dx = Math.cos(a) * r * sx;
      const dy = cy + Math.sin(a) * r * sy - pivotY;
      pts.push([cx + dx * tc - dy * ts, pivotY + dx * ts + dy * tc]);
    }
    const path = new Path2D();
    const mid = (p: [number, number], q: [number, number]): [number, number] => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    let m = mid(pts[N - 1], pts[0]);
    path.moveTo(m[0], m[1]);
    for (let i = 0; i < N; i++) {
      const p = pts[i];
      m = mid(p, pts[(i + 1) % N]);
      path.quadraticCurveTo(p[0], p[1], m[0], m[1]);
    }
    path.closePath();

    // rotating two-colour gradient
    const ang = t * this.look.spin * 2 + spin;
    const gx = Math.cos(ang) * R;
    const gy = Math.sin(ang) * R;
    const grad = ctx.createLinearGradient(cx - gx, cy - gy, cx + gx, cy + gy);
    grad.addColorStop(0, this.colors[0]);
    grad.addColorStop(1, this.colors[1]);

    ctx.save();
    ctx.fillStyle = grad;
    ctx.globalAlpha = this.state === "muted" ? 0.55 : 1;
    ctx.fill(path);
    ctx.restore();

    // soft inner light for depth
    ctx.save();
    ctx.clip(path);
    // the highlight drifts towards the pointer, as if lit from that side
    const hx = cx + R * (-0.35 * (1 - lean) + this.px * 0.4 * lean);
    const hy = cy + R * (-0.45 * (1 - lean) + this.py * 0.4 * lean);
    const hl = ctx.createRadialGradient(hx, hy, R * 0.05, (hx + cx) / 2, (hy + cy) / 2, R * 1.1);
    hl.addColorStop(0, "rgba(255,255,255,0.55)");
    hl.addColorStop(0.45, "rgba(255,255,255,0.08)");
    hl.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = hl;
    ctx.fillRect(cx - R * 1.5, cy - R * 1.5, R * 3, R * 3);
    ctx.restore();
  }
}
