import { SoundMeter } from "./meter";

// One AudioContext for capture and playback (helps echo cancellation and is
// required to be resumed from a user gesture on iOS Safari).

export type MicErrorKind = "denied" | "notfound" | "busy" | "insecure" | "unsupported" | "unknown";

export class MicError extends Error {
  constructor(public kind: MicErrorKind, message?: string) {
    super(message ?? kind);
  }
}

let ctx: AudioContext | null = null;
let workletLoaded: Promise<void> | null = null;

export function audioContext(): AudioContext {
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC({ latencyHint: "interactive" });
  }
  return ctx;
}

/** Must be called from a click/tap handler. */
export async function unlockAudio(): Promise<AudioContext> {
  const c = audioContext();
  if (c.state !== "running") await c.resume();
  return c;
}

export type MicPermission = "granted" | "denied" | "prompt" | "unknown";

export async function micPermission(): Promise<MicPermission> {
  try {
    const st = await navigator.permissions?.query({ name: "microphone" as PermissionName });
    return (st?.state as MicPermission) ?? "unknown";
  } catch {
    return "unknown";
  }
}

export interface MicHandlers {
  onFrame?: (pcm: ArrayBuffer) => void;
  onLevel?: (rms: number) => void;
}

/** Microphone capture through the mic-processor AudioWorklet. */
export class Mic {
  private stream: MediaStream | null = null;
  private node: AudioWorkletNode | null = null;
  private src: MediaStreamAudioSourceNode | null = null;
  private sink: GainNode | null = null;
  /** Live loudness/spectrum of the microphone (null while stopped). */
  meter: SoundMeter | null = null;
  handlers: MicHandlers = {};

  get active(): boolean {
    return !!this.stream;
  }

  async start(): Promise<void> {
    if (this.stream) return;
    if (!window.isSecureContext) throw new MicError("insecure");
    if (!navigator.mediaDevices?.getUserMedia) throw new MicError("unsupported");
    if (typeof AudioWorkletNode === "undefined") throw new MicError("unsupported");
    const c = await unlockAudio();
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
      });
    } catch (e) {
      const name = (e as DOMException)?.name;
      if (name === "NotAllowedError" || name === "SecurityError") throw new MicError("denied");
      if (name === "NotFoundError" || name === "OverconstrainedError") throw new MicError("notfound");
      if (name === "NotReadableError" || name === "AbortError") throw new MicError("busy");
      throw new MicError("unknown", String(e));
    }
    if (!workletLoaded) workletLoaded = c.audioWorklet.addModule("/worklets/mic-processor.js");
    await workletLoaded;
    this.stream = stream;
    this.src = c.createMediaStreamSource(stream);
    this.node = new AudioWorkletNode(c, "mic-processor", { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1 });
    this.node.port.onmessage = (e: MessageEvent) => {
      const d = e.data as { type: string; buf?: ArrayBuffer; rms?: number };
      if (d.type === "pcm" && d.buf) this.handlers.onFrame?.(d.buf);
      else if (d.type === "level" && typeof d.rms === "number") this.handlers.onLevel?.(d.rms);
    };
    // The worklet must be connected to the graph to run; a muted gain keeps
    // the microphone out of the speakers.
    this.sink = c.createGain();
    this.sink.gain.value = 0;
    this.src.connect(this.node).connect(this.sink).connect(c.destination);
    this.meter = new SoundMeter(c);
    this.src.connect(this.meter.analyser);
    this.meter.analyser.connect(this.sink);
  }

  /** Pause/resume sending frames (levels keep flowing for the meter). */
  setSending(on: boolean): void {
    this.node?.port.postMessage({ sending: on });
  }

  stop(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.src?.disconnect();
    this.node?.disconnect();
    this.sink?.disconnect();
    this.meter?.analyser.disconnect();
    this.meter = null;
    this.stream = null;
    this.node = null;
    this.src = null;
    this.sink = null;
  }
}

/** Maps RMS to a 0..1 meter value on a perceptual (dB) scale. */
export function levelToMeter(rms: number): number {
  if (rms <= 0) return 0;
  const db = 20 * Math.log10(rms);
  return Math.max(0, Math.min(1, (db + 60) / 50));
}
