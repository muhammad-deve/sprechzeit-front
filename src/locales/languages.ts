// Interface languages: the 30 most useful for our learners (by number of
// speakers, plus Uzbek and its neighbours). English is the default.
// `flag` is the ISO country code of the flag shown next to the language.

export interface UiLanguage {
  code: string;
  native: string;
  english: string;
  flag: string;
  rtl?: boolean;
}

export const UI_LANGUAGES: UiLanguage[] = [
  { code: "en", native: "English", english: "English", flag: "gb" },
  { code: "ar", native: "العربية", english: "Arabic", flag: "sa", rtl: true },
  { code: "bn", native: "বাংলা", english: "Bengali", flag: "bd" },
  { code: "zh", native: "简体中文", english: "Chinese", flag: "cn" },
  { code: "nl", native: "Nederlands", english: "Dutch", flag: "nl" },
  { code: "tl", native: "Filipino", english: "Filipino", flag: "ph" },
  { code: "fr", native: "Français", english: "French", flag: "fr" },
  { code: "de", native: "Deutsch", english: "German", flag: "de" },
  { code: "hi", native: "हिन्दी", english: "Hindi", flag: "in" },
  { code: "id", native: "Bahasa Indonesia", english: "Indonesian", flag: "id" },
  { code: "it", native: "Italiano", english: "Italian", flag: "it" },
  { code: "ja", native: "日本語", english: "Japanese", flag: "jp" },
  { code: "kk", native: "Қазақ тілі", english: "Kazakh", flag: "kz" },
  { code: "ko", native: "한국어", english: "Korean", flag: "kr" },
  { code: "ms", native: "Bahasa Melayu", english: "Malay", flag: "my" },
  { code: "mr", native: "मराठी", english: "Marathi", flag: "in" },
  { code: "fa", native: "فارسی", english: "Persian", flag: "ir", rtl: true },
  { code: "pl", native: "Polski", english: "Polish", flag: "pl" },
  { code: "pt", native: "Português", english: "Portuguese", flag: "br" },
  { code: "ru", native: "Русский", english: "Russian", flag: "ru" },
  { code: "es", native: "Español", english: "Spanish", flag: "es" },
  { code: "sw", native: "Kiswahili", english: "Swahili", flag: "tz" },
  { code: "ta", native: "தமிழ்", english: "Tamil", flag: "in" },
  { code: "te", native: "తెలుగు", english: "Telugu", flag: "in" },
  { code: "th", native: "ไทย", english: "Thai", flag: "th" },
  { code: "tr", native: "Türkçe", english: "Turkish", flag: "tr" },
  { code: "uk", native: "Українська", english: "Ukrainian", flag: "ua" },
  { code: "ur", native: "اردو", english: "Urdu", flag: "pk", rtl: true },
  { code: "uz", native: "Oʻzbekcha", english: "Uzbek", flag: "uz" },
  { code: "vi", native: "Tiếng Việt", english: "Vietnamese", flag: "vn" },
];

export function findUiLanguage(code: string): UiLanguage | undefined {
  return UI_LANGUAGES.find((l) => l.code === code);
}
