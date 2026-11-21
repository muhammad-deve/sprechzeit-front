/** Practice languages, in the order the setup screen shows them. */
export type Lang = "en" | "es" | "zh" | "de" | "ru";
export type Level = "auto" | "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
export type Mode = "free" | "roleplay" | "exam";

export interface Localized {
  en: string;
  de: string;
}

export interface Voice {
  id: string;
  name: string;
  /** Name in the language's own script (李娜, Анна). */
  native?: string;
  gender: "f" | "m";
  desc: Localized;
  preview: string;
  previewReady: boolean;
  recommended?: boolean;
}

export interface Topic {
  id: string;
  label: Localized;
}

export interface Scenario {
  id: string;
  title: Localized;
  task: Localized;
}

export interface ExamSummary {
  id: string;
  title: Localized;
  level: string;
  minutes: number;
  note?: Localized;
}

export interface LangConfig {
  voices: Voice[];
  topics: Topic[];
  scenarios: Scenario[];
  exams: ExamSummary[];
}

export interface AppConfig {
  levels: Level[];
  /** Practice languages in display order. */
  practiceLanguages: Lang[];
  languages: Record<Lang, LangConfig>;
  maxSessionMinutes: number;
}

export interface Settings {
  lang: Lang;
  /** Interface language code, see locales/languages.ts. */
  uiLang: string;
  /** True once the learner picked the interface language; until then it follows the target language. */
  uiLangManual: boolean;
  /** True once the learner picked the practice language on the setup page. */
  langManual: boolean;
  /** Show the written transcript during a session. */
  showTranscript: boolean;
  level: Level;
  voice: Record<Lang, string>;
  register: "du" | "sie";
  corrections: boolean;
  mode: Mode;
  topic: Record<Lang, string>;
  customTopic: string;
  scenario: Record<Lang, string>;
  exam: Record<Lang, string>;
}

export interface Phase {
  id: string;
  title: Localized;
  kind: "dialog" | "prep" | "monologue";
  seconds: number;
  card?: string;
}

export interface Exam {
  id: string;
  title: Localized;
  level: string;
  phases: Phase[];
}

export interface Line {
  role: "user" | "partner";
  text: string;
  at: number;
}

export interface Fluency {
  words: number;
  speakingSeconds: number;
  wordsPerMinute: number;
  longPauses: number;
  longPauseSeconds: number[];
  avgLongPauseSeconds: number;
  maxLongPauseSeconds: number;
  fillers: number;
  fillersPer100Words: number;
  fillerExamples: string[];
  turns: number;
}

export interface Report {
  id: string;
  createdAt: string;
  lang: Lang;
  level: Level;
  mode: Mode;
  title: Localized;
  voice: string;
  durationSeconds: number;
  transcript: Line[];
  fluency: Fluency;
  summary: string;
  estimate?: { cefr: string; rationale: string };
  mistakes: { original: string; corrected: string; explanation: string }[];
  vocabulary: { phrase: string; translation: string; example?: string }[];
  tips: string[];
  notEnoughSpeech?: boolean;
  error?: string;
}

export interface LatencyStages {
  turn: number;
  finalTranscript: number;
  utteranceEnd: number;
  firstToken: number;
  firstTtsAudio: number;
  firstAudioSent: number;
  firstSound: number;
}
