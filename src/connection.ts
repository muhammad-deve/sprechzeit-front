import type { Exam, LatencyStages, Phase, Report, Settings } from "./types";

export type PartnerState = "connecting" | "listening" | "thinking" | "speaking" | "reporting";

export interface ConnectionEvents {
  onReady?: (info: { sessionId: string; maxSeconds: number; exam?: Exam }) => void;
  onState?: (s: PartnerState) => void;
  onUserTranscript?: (text: string, final: boolean) => void;
  onPartnerText?: (turn: number, text: string) => void;
  onAudio?: (turn: number, data: ArrayBuffer) => void;
  onAudioEnd?: (turn: number) => void;
  onBargeIn?: (turn: number) => void;
  onPhase?: (index: number, phase: Phase | null, done: boolean) => void;
  onExamComplete?: () => void;
  onLatency?: (stages: LatencyStages) => void;
  onError?: (code: string) => void;
  onEnded?: (reason: string) => void;
  onReport?: (report: Report) => void;
  onClose?: (wasReady: boolean, gotReport: boolean) => void;
}

/** The session WebSocket. The URL is derived from the page's own origin. */
export class Connection {
  private ws: WebSocket | null = null;
  private ready = false;
  private gotReport = false;
  private pingTimer = 0;
  rttMs = 0;
  events: ConnectionEvents = {};

  open(settings: Settings): void {
    const proto = location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${proto}//${location.host}/ws`);
    ws.binaryType = "arraybuffer";
    this.ws = ws;
    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          type: "start",
          settings: {
            lang: settings.lang,
            uiLang: settings.uiLang,
            level: settings.level,
            voice: settings.voice[settings.lang],
            register: settings.register,
            corrections: settings.corrections,
            mode: settings.mode,
            topic: settings.topic[settings.lang],
            customTopic: settings.mode === "free" ? settings.customTopic : "",
            scenario: settings.scenario[settings.lang],
            exam: settings.exam[settings.lang],
          },
        }),
      );
      this.pingTimer = window.setInterval(() => this.sendJSON({ type: "ping", t: performance.now() }), 4000);
      this.sendJSON({ type: "ping", t: performance.now() });
    };
    ws.onmessage = (e) => this.onMessage(e);
    ws.onclose = () => {
      window.clearInterval(this.pingTimer);
      this.events.onClose?.(this.ready, this.gotReport);
    };
  }

  private onMessage(e: MessageEvent): void {
    if (e.data instanceof ArrayBuffer) {
      const dv = new DataView(e.data);
      if (e.data.byteLength > 9 && dv.getUint8(0) === 1) {
        this.events.onAudio?.(dv.getUint32(1, true), e.data);
      }
      return;
    }
    let m: Record<string, unknown>;
    try {
      m = JSON.parse(String(e.data));
    } catch {
      return;
    }
    const ev = this.events;
    switch (m.type) {
      case "ready":
        this.ready = true;
        ev.onReady?.(m as unknown as { sessionId: string; maxSeconds: number; exam?: Exam });
        break;
      case "state":
        ev.onState?.(m.state as PartnerState);
        break;
      case "transcript":
        ev.onUserTranscript?.(String(m.text ?? ""), !!m.final);
        break;
      case "partner_text":
        ev.onPartnerText?.(Number(m.turn), String(m.text ?? ""));
        break;
      case "audio_end":
        ev.onAudioEnd?.(Number(m.turn));
        break;
      case "barge_in":
        ev.onBargeIn?.(Number(m.turn));
        break;
      case "phase":
        ev.onPhase?.(Number(m.index), (m.phase as Phase) ?? null, !!m.done);
        break;
      case "exam_complete":
        ev.onExamComplete?.();
        break;
      case "latency":
        ev.onLatency?.(m.stages as LatencyStages);
        break;
      case "error":
        ev.onError?.(String(m.code ?? "unknown"));
        break;
      case "ended":
        ev.onEnded?.(String(m.reason ?? ""));
        break;
      case "report":
        this.gotReport = true;
        ev.onReport?.(m.report as Report);
        break;
      case "pong":
        this.rttMs = performance.now() - Number(m.t);
        break;
    }
  }

  get isOpen(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  sendAudio(pcm: ArrayBuffer): void {
    if (this.ready && this.ws?.readyState === WebSocket.OPEN && this.ws.bufferedAmount < 256 * 1024) this.ws.send(pcm);
  }

  sendJSON(v: unknown): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(v));
  }

  close(): void {
    window.clearInterval(this.pingTimer);
    this.ws?.close();
  }
}
