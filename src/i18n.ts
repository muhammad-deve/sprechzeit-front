import type { Localized } from "./types";
import { findUiLanguage } from "./locales/languages";

const en = {
  appName: "Sprechzeit",
  skip: "Skip to content",
  navPractice: "Practise",
  navHistory: "Past sessions",
  uiLangLabel: "Interface language",
  uiLangSearch: "Search languages",
  uiLangEmpty: "No language matches your search.",
  navLabel: "Main",
  docTitle: "Sprechzeit · Speaking practice with AI",

  setupTitle: "Say it out loud.",
  setupLead: "Talk with an AI partner in English or German. It listens, answers in a natural voice and keeps the conversation at your level. No account needed.",
  heroPartner: (name: string) => `${name} is ready when you are.`,
  heroTap: (name: string) => `Tap the orb to hear ${name}`,
  heroHear: (name: string) => `Hear ${name}`,
  howTitle1: "Pause to think",
  howTitle2: "Interrupt any time",
  howTitle3: "Feedback at the end",
  setupHow1: "Your partner waits until you have finished your thought.",
  setupHow2: "Start talking and your partner stops to listen.",
  setupHow3: "Your mistakes with corrections, new phrases and your speaking pace.",
  setupPrivacy: "Audio is streamed only while a session runs and is not stored. Your settings and reports stay in this browser.",
  setupFormLabel: "Session settings",

  langRow: "What do you want to practise?",
  langDe: "German",
  langEn: "English",
  langEs: "Spanish",
  langZh: "Chinese",
  langRu: "Russian",

  levelRow: "Your level",
  levelAuto: "Auto",
  levelHint: {
    auto: "Not sure? Your partner starts in the middle, adapts to how you speak, and your feedback shows the level it heard.",
    A1: "Beginner: short, simple sentences and a slow, clear voice.",
    A2: "Elementary: everyday topics, simple past, slow and clear.",
    B1: "Intermediate: opinions, stories and reasons at a calm pace.",
    B2: "Upper-intermediate: natural speed, debates and nuance.",
    C1: "Advanced: native pace, idioms and abstract topics.",
    C2: "Proficient: near-native speed, subtle nuance and demanding debates.",
  } as Record<string, string>,

  modeRow: "How do you want to practise?",
  modeFree: "Conversation",
  modeRoleplay: "Role-play",
  modeExam: "Exam",
  topicLegend: "Topic",
  topicAny: "Let my partner ask",
  topicCustom: "Or type your own topic",
  topicCustomPh: "e.g. my new job",
  scenarioLegend: "Scenario",
  examLegend: "Exam format",
  examMinutes: (n: number) => `about ${n} min`,
  examNote: "Timed like the real speaking test. Your partner plays the examiner and does not correct you until the report.",

  voiceRow: "Choose your partner",
  optionsRow: "Options",
  voicePlay: (name: string) => `Play a sample of ${name}`,
  voiceStop: (name: string) => `Stop the sample of ${name}`,
  voiceRecommended: "Default",
  voiceFemale: "female",
  voiceMale: "male",
  voiceUnavailable: "Sample not ready yet",

  registerRow: "Form of address in German",
  registerDu: "du",
  registerSie: "Sie",
  registerHint: "German has two ways to say “you”: “du” with friends and in casual talk, “Sie” in formal situations. Your partner will use the one you pick.",

  correctionsRow: "Corrections",
  correctionsOn: "Correct me during the conversation",
  correctionsHint: "Your partner repeats what you said in the correct form, without interrupting the flow.",

  micRow: "Microphone",
  micTest: "Test microphone",
  micTesting: "Speak — the bar should move",
  micStopTest: "Stop test",
  micOk: "Your microphone works.",
  micQuiet: "We hear very little. Move closer or check your input device.",
  micWhy:
    "Your partner needs your microphone to hear you. Your browser will ask for permission. Audio is only sent while a session is running.",
  micDenied:
    "Microphone access is blocked. Click the lock or settings icon next to the address, allow the microphone for this site, then try again.",
  micNotFound: "No microphone was found. Connect one, or check your system's sound settings.",
  micBusy: "Your microphone is being used by another app. Close it there and try again.",
  micInsecure: "The microphone only works on a secure (https) connection. Open this page via its https address.",
  micUnsupported: "This browser cannot capture audio here. Please use a current Chrome, Edge, Firefox or Safari.",
  micUnknown: "The microphone could not be started. Try again or use a different browser.",
  micLevel: "Microphone level",
  tryAgain: "Try again",

  start: "Start talking",
  starting: "Connecting…",
  headphonesTip: "Headphones give the most natural conversation.",

  liveListening: "Listening",
  liveThinking: "Thinking",
  liveSpeaking: "Speaking",
  liveConnecting: "Connecting",
  liveMuted: "Microphone off",
  liveReporting: "Writing your report",
  liveMute: "Mute",
  liveUnmute: "Unmute",
  liveEnd: "End and get feedback",
  liveEndShort: "End",
  liveTapInterrupt: (n: string) => `Tap the orb to interrupt ${n}`,
  liveInterrupt: (n: string) => `Interrupt ${n}`,
  liveHideTranscript: "Hide transcript",
  liveShowTranscript: "Show transcript",
  liveTranscriptHidden: "Transcript hidden. Just listen and speak.",
  liveStateListening: (n: string) => `${n} is listening`,
  liveStateThinking: (n: string) => `${n} is thinking`,
  liveStateSpeaking: (n: string) => `${n} is speaking`,
  liveStateMuted: "Your microphone is off",
  liveStateConnecting: "Connecting…",
  liveShortcut: "Space mutes or unmutes.",
  liveShortcutT: "T shows or hides the transcript.",
  liveYou: "You",
  liveTask: "Your task",
  liveTimer: "Session time",
  liveRemaining: (m: string) => `${m} left`,
  liveTranscript: "Conversation",
  liveDone: "I'm finished",
  livePhase: "Exam part",
  livePrep: "Preparation time — make notes, your partner is silent.",
  liveMonologue: "Your turn — speak until you are finished, the examiner listens.",
  liveExamDone: "The exam is over.",
  liveWaitingFirst: "Your partner is about to start.",
  liveEmptyHint: "Start speaking whenever you like.",

  errBusy: "The voice service is busy, try again in a moment.",
  errQuota: "The voice service has reached its daily limit, so your partner can't speak right now. You can still talk and get written replies and feedback.",
  voicesSpeak: (code: string) => `These partners speak ${({ en: "English", es: "Spanish", zh: "Chinese", de: "German", ru: "Russian" } as Record<string, string>)[code] ?? code}.`,
  errGeneration: "Your partner could not answer just now. Say it again or continue speaking.",
  errSttUnavailable: "Speech recognition could not be started. Please try again in a moment.",
  errSttLost: "Speech recognition was interrupted. Your session has been ended and saved.",
  errConnection: "The connection was interrupted.",
  errStart: "The session could not start. You may have reached the session limit — try again in a few minutes.",
  errReport: "The feedback could not be written this time. Your transcript and speaking statistics are saved.",
  dismiss: "Dismiss",

  reportTitle: "Your feedback",
  reportWriting: "Your partner is reading the transcript and writing your feedback…",
  reportLevel: "Estimated level",
  reportLevelShort: "your level",
  reportChosen: (l: string) => (l === "auto" ? "Level found automatically" : `You practised at ${l}`),
  reportFluency: "How you spoke",
  reportWpm: "words per minute",
  reportPauses: "pauses over 1 s",
  reportFillers: "fillers per 100 words",
  reportSpeaking: "speaking time",
  reportLongest: (s: string) => `longest ${s} s`,
  reportFillerList: (l: string) => `e.g. ${l}`,
  reportMistakes: "Mistakes and corrections",
  reportNoMistakes: "No clear mistakes found in this session.",
  reportVocab: "Phrases to keep",
  reportPhrase: "Phrase",
  reportTranslation: "Translation",
  reportExample: "Example",
  reportTips: "What to practise next",
  reportTranscript: "Full transcript",
  reportNotEnough:
    "There was too little speech for a meaningful analysis. Next time, try to speak for at least a minute — your partner waits for you.",
  reportNew: "Start another conversation",
  reportAll: "All past sessions",
  reportPartner: "Partner",
  minutes: (m: number, s: number) => `${m} min ${s} s`,

  historyTitle: "Past sessions",
  historyEmpty: "No sessions yet. Your reports are saved here, in this browser only.",
  historyClear: "Delete all",
  historyClearConfirm: "Really delete all reports?",
  historyCancel: "Cancel",
  historyOpen: "Open report",
  historyWpm: (n: number) => `${n} wpm`,
  historyStored: "Stored only in this browser.",

  modeLabel: { free: "Conversation", roleplay: "Role-play", exam: "Exam" } as Record<string, string>,
  notFound: "This report is not in this browser.",
  loadError: "Sprechzeit could not load. Check your connection and reload the page.",
  reload: "Reload",
};

export type Dict = typeof en;

const de: Dict = {
  appName: "Sprechzeit",
  skip: "Zum Inhalt springen",
  navPractice: "Üben",
  navHistory: "Verlauf",
  uiLangLabel: "Sprache der Oberfläche",
  uiLangSearch: "Sprachen suchen",
  uiLangEmpty: "Keine Sprache passt zu deiner Suche.",
  navLabel: "Hauptmenü",
  docTitle: "Sprechzeit · Sprechen üben mit KI",

  setupTitle: "Sprich es laut aus.",
  setupLead: "Sprich mit einem KI-Partner auf Englisch oder Deutsch. Er hört zu, antwortet mit natürlicher Stimme und bleibt auf deinem Niveau. Ganz ohne Konto.",
  heroPartner: (name: string) => `${name} ist bereit, wenn du es bist.`,
  heroTap: (name: string) => `Tipp auf die Kugel, um ${name} zu hören`,
  heroHear: (name: string) => `${name} anhören`,
  howTitle1: "Denkpausen sind okay",
  howTitle2: "Unterbrich jederzeit",
  howTitle3: "Feedback am Ende",
  setupHow1: "Dein Partner wartet, bis du deinen Gedanken zu Ende gebracht hast.",
  setupHow2: "Fang an zu sprechen und dein Partner hört zu.",
  setupHow3: "Deine Fehler mit Korrekturen, neue Wendungen und dein Sprechtempo.",
  setupPrivacy:
    "Audio wird nur während einer Sitzung übertragen und nicht gespeichert. Einstellungen und Berichte bleiben in diesem Browser.",
  setupFormLabel: "Einstellungen für das Gespräch",

  langRow: "Was möchtest du üben?",
  langDe: "Deutsch",
  langEn: "Englisch",
  langEs: "Spanisch",
  langZh: "Chinesisch",
  langRu: "Russisch",

  levelRow: "Dein Niveau",
  levelAuto: "Auto",
  levelHint: {
    auto: "Unsicher? Dein Partner beginnt in der Mitte, passt sich deinem Sprechen an, und dein Feedback zeigt das Niveau, das er gehört hat.",
    A1: "Anfänger: kurze, einfache Sätze und eine langsame, deutliche Stimme.",
    A2: "Grundlagen: Alltagsthemen, Perfekt, langsam und deutlich.",
    B1: "Mittelstufe: Meinungen, Erlebnisse und Gründe in ruhigem Tempo.",
    B2: "Gute Mittelstufe: natürliches Tempo, Diskussionen und Nuancen.",
    C1: "Fortgeschritten: muttersprachliches Tempo, Redewendungen, abstrakte Themen.",
    C2: "Kompetent: fast muttersprachlich, feine Nuancen, anspruchsvolle Diskussionen.",
  },

  modeRow: "Wie möchtest du üben?",
  modeFree: "Gespräch",
  modeRoleplay: "Rollenspiel",
  modeExam: "Prüfung",
  topicLegend: "Thema",
  topicAny: "Mein Partner fragt mich",
  topicCustom: "Oder eigenes Thema eingeben",
  topicCustomPh: "z. B. mein neuer Job",
  scenarioLegend: "Situation",
  examLegend: "Prüfungsformat",
  examMinutes: (n: number) => `ca. ${n} Min.`,
  examNote:
    "Mit den Zeiten der echten mündlichen Prüfung. Dein Partner spielt die Prüferin oder den Prüfer und korrigiert erst im Bericht.",

  voiceRow: "Wähle deinen Partner",
  optionsRow: "Optionen",
  voicePlay: (name: string) => `Hörprobe von ${name} abspielen`,
  voiceStop: (name: string) => `Hörprobe von ${name} stoppen`,
  voiceRecommended: "Standard",
  voiceFemale: "weiblich",
  voiceMale: "männlich",
  voiceUnavailable: "Hörprobe noch nicht bereit",

  registerRow: "Anrede auf Deutsch",
  registerDu: "du",
  registerSie: "Sie",
  registerHint: "„du“ unter Freunden und im Alltag, „Sie“ in formellen Situationen. Dein Partner spricht dich so an.",

  correctionsRow: "Korrekturen",
  correctionsOn: "Im Gespräch korrigieren",
  correctionsHint: "Dein Partner wiederholt deinen Satz in richtiger Form, ohne den Gesprächsfluss zu stören.",

  micRow: "Mikrofon",
  micTest: "Mikrofon testen",
  micTesting: "Sprich — der Balken sollte sich bewegen",
  micStopTest: "Test beenden",
  micOk: "Dein Mikrofon funktioniert.",
  micQuiet: "Wir hören sehr wenig. Geh näher ran oder prüfe dein Eingabegerät.",
  micWhy:
    "Dein Partner braucht dein Mikrofon, um dich zu hören. Dein Browser fragt nach der Erlaubnis. Audio wird nur während einer Sitzung gesendet.",
  micDenied:
    "Der Mikrofonzugriff ist blockiert. Klick auf das Schloss- oder Einstellungssymbol neben der Adresse, erlaube das Mikrofon für diese Seite und versuch es noch einmal.",
  micNotFound: "Kein Mikrofon gefunden. Schließ eins an oder prüfe die Toneinstellungen deines Systems.",
  micBusy: "Dein Mikrofon wird von einer anderen App benutzt. Schließ sie dort und versuch es noch einmal.",
  micInsecure: "Das Mikrofon funktioniert nur über eine sichere (https-)Verbindung. Öffne die Seite über ihre https-Adresse.",
  micUnsupported: "Dieser Browser kann hier kein Audio aufnehmen. Bitte nutze ein aktuelles Chrome, Edge, Firefox oder Safari.",
  micUnknown: "Das Mikrofon konnte nicht gestartet werden. Versuch es noch einmal oder nutze einen anderen Browser.",
  micLevel: "Mikrofonpegel",
  tryAgain: "Noch einmal versuchen",

  start: "Lossprechen",
  starting: "Verbinde…",
  headphonesTip: "Mit Kopfhörern klingt das Gespräch am natürlichsten.",

  liveListening: "Hört zu",
  liveThinking: "Denkt nach",
  liveSpeaking: "Spricht",
  liveConnecting: "Verbinde",
  liveMuted: "Mikrofon aus",
  liveReporting: "Bericht wird geschrieben",
  liveMute: "Stumm",
  liveUnmute: "Mikro an",
  liveEnd: "Beenden und Feedback holen",
  liveEndShort: "Beenden",
  liveTapInterrupt: (n: string) => `Tipp auf die Kugel, um ${n} zu unterbrechen`,
  liveInterrupt: (n: string) => `${n} unterbrechen`,
  liveHideTranscript: "Text ausblenden",
  liveShowTranscript: "Text einblenden",
  liveTranscriptHidden: "Text ausgeblendet. Einfach zuhören und sprechen.",
  liveStateListening: (n: string) => `${n} hört zu`,
  liveStateThinking: (n: string) => `${n} denkt nach`,
  liveStateSpeaking: (n: string) => `${n} spricht`,
  liveStateMuted: "Dein Mikrofon ist aus",
  liveStateConnecting: "Verbinde…",
  liveShortcut: "Leertaste schaltet stumm oder wieder an.",
  liveShortcutT: "T blendet den Text ein oder aus.",
  liveYou: "Du",
  liveTask: "Deine Aufgabe",
  liveTimer: "Gesprächszeit",
  liveRemaining: (m: string) => `noch ${m}`,
  liveTranscript: "Gespräch",
  liveDone: "Ich bin fertig",
  livePhase: "Prüfungsteil",
  livePrep: "Vorbereitungszeit — mach dir Notizen, dein Partner schweigt.",
  liveMonologue: "Du bist dran — sprich, bis du fertig bist. Der Prüfer hört zu.",
  liveExamDone: "Die Prüfung ist beendet.",
  liveWaitingFirst: "Dein Partner beginnt gleich.",
  liveEmptyHint: "Fang an zu sprechen, wann immer du willst.",

  errBusy: "Der Sprachdienst ist gerade ausgelastet. Versuch es gleich noch einmal.",
  errQuota: "Der Sprachdienst hat sein Tageslimit erreicht, daher kann dein Partner gerade nicht sprechen. Du kannst trotzdem sprechen und bekommst Antworten und Feedback als Text.",
  voicesSpeak: (code: string) => `Diese Partner sprechen ${({ en: "Englisch", es: "Spanisch", zh: "Chinesisch", de: "Deutsch", ru: "Russisch" } as Record<string, string>)[code] ?? code}.`,
  errGeneration: "Dein Partner konnte gerade nicht antworten. Sag es noch einmal oder sprich einfach weiter.",
  errSttUnavailable: "Die Spracherkennung konnte nicht starten. Bitte versuch es gleich noch einmal.",
  errSttLost: "Die Spracherkennung wurde unterbrochen. Deine Sitzung wurde beendet und gespeichert.",
  errConnection: "Die Verbindung wurde unterbrochen.",
  errStart:
    "Die Sitzung konnte nicht starten. Vielleicht ist das Sitzungslimit erreicht — versuch es in ein paar Minuten noch einmal.",
  errReport: "Das Feedback konnte diesmal nicht erstellt werden. Transkript und Sprechstatistik sind gespeichert.",
  dismiss: "Schließen",

  reportTitle: "Dein Feedback",
  reportWriting: "Dein Partner liest das Transkript und schreibt dein Feedback…",
  reportLevel: "Geschätztes Niveau",
  reportLevelShort: "dein Niveau",
  reportChosen: (l: string) => (l === "auto" ? "Niveau automatisch bestimmt" : `Geübt auf ${l}`),
  reportFluency: "Wie du gesprochen hast",
  reportWpm: "Wörter pro Minute",
  reportPauses: "Pausen über 1 s",
  reportFillers: "Füllwörter pro 100 Wörter",
  reportSpeaking: "Sprechzeit",
  reportLongest: (s: string) => `längste ${s} s`,
  reportFillerList: (l: string) => `z. B. ${l}`,
  reportMistakes: "Fehler und Korrekturen",
  reportNoMistakes: "In dieser Sitzung wurden keine eindeutigen Fehler gefunden.",
  reportVocab: "Wendungen zum Merken",
  reportPhrase: "Wendung",
  reportTranslation: "Übersetzung",
  reportExample: "Beispiel",
  reportTips: "Was du als Nächstes üben kannst",
  reportTranscript: "Ganzes Transkript",
  reportNotEnough:
    "Es wurde zu wenig gesprochen für eine sinnvolle Auswertung. Versuch beim nächsten Mal, mindestens eine Minute zu sprechen — dein Partner wartet auf dich.",
  reportNew: "Noch ein Gespräch",
  reportAll: "Alle bisherigen Sitzungen",
  reportPartner: "Partner",
  minutes: (m: number, s: number) => `${m} Min. ${s} s`,

  historyTitle: "Bisherige Sitzungen",
  historyEmpty: "Noch keine Sitzungen. Deine Berichte werden hier gespeichert — nur in diesem Browser.",
  historyClear: "Alle löschen",
  historyClearConfirm: "Wirklich alle Berichte löschen?",
  historyCancel: "Abbrechen",
  historyOpen: "Bericht öffnen",
  historyWpm: (n: number) => `${n} Wörter/Min.`,
  historyStored: "Nur in diesem Browser gespeichert.",

  modeLabel: { free: "Gespräch", roleplay: "Rollenspiel", exam: "Prüfung" },
  notFound: "Dieser Bericht ist nicht in diesem Browser gespeichert.",
  loadError: "Sprechzeit konnte nicht geladen werden. Prüfe deine Verbindung und lade die Seite neu.",
  reload: "Neu laden",
};

// English and German are built in; the other interface languages are loaded
// on demand from ./locales/dict so the first page stays small.
type LocaleModule = { default: Dict; content: Record<string, string> };
const lazy = import.meta.glob<LocaleModule>("./locales/dict/*.ts");
const dicts: Record<string, Dict> = { en, de };
const contents: Record<string, Record<string, string>> = {};
let current = "en";

/** Whether an interface language can be loaded. */
export function hasUiLang(code: string): boolean {
  return code === "en" || code === "de" || `./locales/dict/${code}.ts` in lazy;
}

/** Loads (if needed) and switches the interface language. Falls back to English. */
export async function setUiLang(code: string): Promise<void> {
  if (!dicts[code]) {
    const load = lazy[`./locales/dict/${code}.ts`];
    try {
      if (!load) throw new Error("unknown language");
      const m = await load();
      dicts[code] = m.default;
      contents[code] = m.content;
    } catch {
      code = "en";
    }
  }
  current = code;
  document.documentElement.lang = code;
  document.documentElement.dir = findUiLanguage(code)?.rtl ? "rtl" : "ltr";
}

export function uiLang(): string {
  return current;
}

/** BCP 47 locale for dates and numbers. */
export function uiLocale(): string {
  return current === "en" ? "en-GB" : current;
}

/** Name of a practice language in the interface language. */
export function langName(code: string): string {
  const d = t();
  const names: Record<string, string> = { en: d.langEn, es: d.langEs, zh: d.langZh, de: d.langDe, ru: d.langRu };
  return names[code] ?? code;
}

export function t(): Dict {
  return dicts[current] ?? en;
}

export function loc(x: Localized | undefined): string {
  if (!x) return "";
  if (current === "en" || current === "de") return x[current] || x.en;
  return contents[current]?.[x.en] || x.en;
}
