---
name: translating-the-interface
description: How the Sprechzeit interface dictionaries in src/locales/dict are written and checked.
yangilangan: 2026-11-20
ega: Muhammad
holat: tekshirilmagan
---

# Translating the Sprechzeit interface

Sprechzeit is a speaking-practice web app for learners of English and German.
The interface is shown in 30 languages (see `languages.ts`). English and German
live in `../i18n.ts`; every other language has one file in `dict/<code>.ts`.

## File format

```ts
import type { Dict } from "../../i18n";

const dict: Dict = {
  // every key of the English dictionary in ../i18n.ts, same order
};

// Catalog content shown in the interface (topics, role-plays, exams, voices).
// Key: the English text from content-source.json; value: the translation.
export const content: Record<string, string> = {
  "Your last weekend": "…",
};

export default dict;
```

## Rules

- Translate every key of the English `en` object in `../i18n.ts`. The German
  `de` object is a finished example of the same keys.
- Keep functions as functions with the same parameters, for example
  `heroTap: (name: string) => \`Tap the orb to hear ${name}\``. Move the
  placeholder to wherever the target grammar needs it.
- Keep nested objects (`levelHint`, `modeLabel`) with the same keys.
- `content` must have one entry for every `en` string in
  `content-source.json`, with the English text copied exactly as the key.
- Never translate: Sprechzeit, CEFR level codes (A1–C2), IELTS, Goethe-Zertifikat,
  TELC, the names of the partners, `du` and `Sie` when they refer to German forms of
  address.
- The learner practises English or German. Names of those two languages
  (`langDe`, `langEn`) are written in the interface language.
- Tone: friendly and plain, the register that consumer language-learning apps
  use in that language. Use one form of "you" consistently.
- Keep strings about as short as the English ones: they sit in buttons and
  pills. Sentence case and the language's own punctuation and quotation marks.
- Uzbek uses the Latin alphabet with ʻ (U+02BB) in oʻ and gʻ. Kazakh uses
  Cyrillic. Chinese is Simplified. Portuguese is Brazilian.

## Check

From `front/`, run `npx tsc --noEmit`. A missing or misspelt key is a type
error.
