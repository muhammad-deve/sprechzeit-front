import { hasUiLang } from "./i18n";
import type { AppConfig, Report, Settings } from "./types";

const SETTINGS_KEY = "sprechzeit.settings.v2";
const REPORTS_KEY = "sprechzeit.reports.v1";
const MAX_REPORTS = 40;

export function defaultSettings(): Settings {
  return {
    lang: "en",
    uiLang: "en",
    uiLangManual: false,
    langManual: false,
    showTranscript: true,
    level: "auto",
    voice: { en: "Achernar", es: "", zh: "", de: "Sulafat", ru: "" },
    register: "du",
    corrections: true,
    mode: "free",
    topic: { en: "", es: "", zh: "", de: "", ru: "" },
    customTopic: "",
    scenario: { en: "restaurant", es: "", zh: "", de: "baeckerei", ru: "" },
    exam: { en: "ielts-academic", es: "", zh: "", de: "goethe-b1", ru: "" },
  };
}

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadSettings(cfg: AppConfig): Settings {
  const d = defaultSettings();
  const s = { ...d, ...(read<Partial<Settings>>(SETTINGS_KEY) ?? {}) } as Settings;
  for (const k of ["voice", "topic", "scenario", "exam"] as const) s[k] = { ...d[k], ...(s[k] ?? {}) };
  // Drop values that the server no longer offers.
  for (const lang of cfg.practiceLanguages) {
    const lc = cfg.languages[lang];
    if (!lc) continue;
    if (!lc.voices.some((v) => v.id === s.voice[lang])) s.voice[lang] = lc.voices[0]?.id ?? "";
    if (s.topic[lang] && !lc.topics.some((t) => t.id === s.topic[lang])) s.topic[lang] = "";
    if (!lc.scenarios.some((x) => x.id === s.scenario[lang])) s.scenario[lang] = lc.scenarios[0]?.id ?? "";
    if (!lc.exams.some((x) => x.id === s.exam[lang])) s.exam[lang] = lc.exams[0]?.id ?? "";
  }
  if (!cfg.levels.includes(s.level)) s.level = "auto";
  if (!cfg.practiceLanguages.includes(s.lang)) s.lang = "en";
  if (typeof s.uiLang !== "string" || !hasUiLang(s.uiLang)) s.uiLang = "en";
  return s;
}

export function saveSettings(s: Settings): void {
  write(SETTINGS_KEY, s);
}

export function loadReports(): Report[] {
  const r = read<Report[]>(REPORTS_KEY);
  return Array.isArray(r) ? r : [];
}

export function getReport(id: string): Report | undefined {
  return loadReports().find((r) => r.id === id);
}

/** Saves a report; on quota errors drops transcripts of the oldest ones. */
export function saveReport(rep: Report): void {
  let all = [rep, ...loadReports().filter((r) => r.id !== rep.id)].slice(0, MAX_REPORTS);
  if (write(REPORTS_KEY, all)) return;
  for (let i = all.length - 1; i > 0; i--) {
    all[i] = { ...all[i], transcript: [] };
    if (write(REPORTS_KEY, all)) return;
  }
  all = all.slice(0, 5);
  write(REPORTS_KEY, all);
}

export function clearReports(): void {
  try {
    localStorage.removeItem(REPORTS_KEY);
  } catch {
    /* ignore */
  }
}
