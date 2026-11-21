// AudioWorklet: downsamples the microphone to 16 kHz mono linear16 and posts
// 20 ms frames (640 bytes) plus an RMS level about every 50 ms.
// `sampleRate` is a global of the AudioWorkletGlobalScope.

const TARGET_RATE = 16000;
const FRAME_SAMPLES = 320; // 20 ms at 16 kHz

class MicProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ratio = sampleRate / TARGET_RATE;
    this.phase = 0;
    this.acc = 0;
    this.accN = 0;
    this.frame = new Int16Array(FRAME_SAMPLES);
    this.fi = 0;
    this.levelSum = 0;
    this.levelN = 0;
    this.levelEvery = Math.round(sampleRate / 20);
    this.sending = true;
    this.port.onmessage = (e) => {
      if (typeof e.data?.sending === "boolean") this.sending = e.data.sending;
    };
  }

  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    for (let i = 0; i < ch.length; i++) {
      const s = ch[i];
      this.levelSum += s * s;
      this.levelN++;
      // Box-filter the samples that fall into one output sample (simple
      // anti-aliasing that suits speech), then emit at the target rate.
      this.acc += s;
      this.accN++;
      this.phase += 1;
      if (this.phase >= this.ratio) {
        this.phase -= this.ratio;
        let v = this.acc / this.accN;
        this.acc = 0;
        this.accN = 0;
        if (v > 1) v = 1;
        else if (v < -1) v = -1;
        this.frame[this.fi++] = v < 0 ? v * 0x8000 : v * 0x7fff;
        if (this.fi === FRAME_SAMPLES) {
          if (this.sending) {
            const out = this.frame.slice(0).buffer;
            this.port.postMessage({ type: "pcm", buf: out }, [out]);
          }
          this.fi = 0;
        }
      }
    }
    if (this.levelN >= this.levelEvery) {
      this.port.postMessage({ type: "level", rms: Math.sqrt(this.levelSum / this.levelN) });
      this.levelSum = 0;
      this.levelN = 0;
    }
    return true;
  }
}

registerProcessor("mic-processor", MicProcessor);
