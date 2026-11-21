import { clear, h, icon, mmss } from "../dom";
import { loc, t, uiLocale } from "../i18n";
import { paletteFor } from "../orb";
import { avatarEl } from "../avatars";
import { getReport } from "../store";
import type { AppCtx } from "../app";
import type { Report } from "../types";

function fmtDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat(uiLocale(), { dateStyle: "long", timeStyle: "short" }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function fmtNum(n: number, digits = 0): string {
  return new Intl.NumberFormat(uiLocale(), { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(n);
}

/** The orb colours of the partner who ran the session. */
export function voicePalette(ctx: AppCtx, rep: Pick<Report, "lang" | "voice">): readonly [string, string] {
  const idx = ctx.cfg.languages[rep.lang]?.voices.findIndex((v) => v.name === rep.voice) ?? -1;
  return paletteFor(Math.max(0, idx));
}

/** The partner's avatar for a stored report (matched by name). */
export function reportAvatar(ctx: AppCtx, rep: Pick<Report, "lang" | "voice">, cls = "avatar"): HTMLElement {
  const v = ctx.cfg.languages[rep.lang]?.voices.find((x) => x.name === rep.voice);
  return avatarEl(v?.id ?? "", voicePalette(ctx, rep), cls);
}

function stat(value: string, label: string, note?: string) {
  return h("div", { class: "stat" }, h("dt", null, label), h("dd", null, h("span", { class: "stat-value" }, value), note ? h("span", { class: "stat-note" }, note) : null));
}

export function renderReport(root: HTMLElement, ctx: AppCtx, id: string): void {
  const d = t();
  const rep = getReport(id);
  clear(root);
  if (!rep) {
    root.append(h("div", { class: "narrow" }, h("p", null, d.notFound), h("a", { class: "btn", href: "#/sessions" }, icon("back"), h("span", null, d.reportAll))));
    return;
  }
  root.append(buildReport(rep, ctx));
  root.querySelector<HTMLElement>("h1")?.focus();
}

function buildReport(rep: Report, ctx: AppCtx): HTMLElement {
  const d = t();
  const f = rep.fluency;
  const [a, b] = voicePalette(ctx, rep);
  const mins = Math.floor(rep.durationSeconds / 60);
  const secs = rep.durationSeconds % 60;

  const hero = h(
    "section",
    { class: "report-hero", "aria-labelledby": "report-title" },
    rep.estimate
      ? h("div", { class: "level-orb", style: `--a:${a};--b:${b}` }, h("div", null, h("strong", null, rep.estimate.cefr), h("span", null, d.reportLevelShort)))
      : null,
    h(
      "div",
      { class: "report-intro" },
      h("h1", { class: "report-title", id: "report-title", tabindex: "-1" }, d.reportTitle),
      h(
        "ul",
        { class: "report-meta" },
        h("li", null, `${d.modeLabel[rep.mode] ?? ""}: ${loc(rep.title)}`),
        h("li", null, d.reportChosen(rep.level)),
        h("li", null, d.minutes(mins, secs)),
        h("li", { class: "meta-partner" }, reportAvatar(ctx, rep, "avatar meta-avatar"), rep.voice),
        h("li", null, fmtDate(rep.createdAt)),
      ),
      rep.summary ? h("p", { class: "report-summary" }, rep.summary) : null,
      rep.estimate ? h("p", { class: "report-why" }, rep.estimate.rationale) : null,
    ),
  );

  const notices: HTMLElement[] = [];
  if (rep.notEnoughSpeech) notices.push(h("p", { class: "notice" }, d.reportNotEnough));
  if (rep.error) notices.push(h("p", { class: "notice notice-error", role: "alert" }, d.errReport));

  const section = (id: string, title: string, ...content: (Node | null)[]) =>
    h("section", { "aria-labelledby": id }, h("h2", { class: "section-title", id }, title), content);

  const fluency = section(
    "h-fluency",
    d.reportFluency,
    h(
      "dl",
      { class: "stats" },
      stat(fmtNum(f.wordsPerMinute), d.reportWpm),
      stat(fmtNum(f.longPauses), d.reportPauses, f.longPauses ? d.reportLongest(fmtNum(f.maxLongPauseSeconds, 1)) : undefined),
      stat(fmtNum(f.fillersPer100Words, 1), d.reportFillers, f.fillerExamples.length ? d.reportFillerList(f.fillerExamples.join(", ")) : undefined),
      stat(mmss(f.speakingSeconds), d.reportSpeaking),
    ),
  );

  const mistakes =
    rep.mistakes.length || !(rep.notEnoughSpeech || rep.error)
      ? section(
          "h-mistakes",
          d.reportMistakes,
          rep.mistakes.length
            ? h(
                "ol",
                { class: "mistakes" },
                rep.mistakes.map((m) =>
                  h(
                    "li",
                    null,
                    h("p", { class: "mistake-pair" }, h("del", { lang: rep.lang }, m.original), h("span", { class: "visually-hidden" }, " → "), icon("arrow", "icon arrow-icon"), h("ins", { lang: rep.lang }, m.corrected)),
                    h("p", { class: "mistake-why" }, m.explanation),
                  ),
                ),
              )
            : h("p", { class: "muted" }, d.reportNoMistakes),
        )
      : null;

  const vocab = rep.vocabulary.length
    ? section(
        "h-vocab",
        d.reportVocab,
        h(
          "ul",
          { class: "vocab" },
          rep.vocabulary.map((v) =>
            h(
              "li",
              null,
              h("span", { class: "vocab-phrase", lang: rep.lang }, v.phrase),
              h("span", { class: "vocab-trans" }, v.translation),
              v.example ? h("span", { class: "vocab-example", lang: rep.lang }, v.example) : null,
            ),
          ),
        ),
      )
    : null;

  const tips = rep.tips.length ? section("h-tips", d.reportTips, h("ol", { class: "tips" }, rep.tips.map((tip) => h("li", null, tip)))) : null;

  const transcript = rep.transcript.length
    ? h(
        "details",
        { class: "report-transcript" },
        h("summary", null, d.reportTranscript),
        h(
          "ol",
          { class: "bubbles" },
          rep.transcript.map((l) =>
            h(
              "li",
              { class: `bubble bubble-${l.role}`, lang: rep.lang },
              h("span", { class: "visually-hidden" }, `${l.role === "user" ? d.liveYou : rep.voice}: `),
              l.text,
            ),
          ),
        ),
      )
    : null;

  return h(
    "article",
    { class: "report" },
    hero,
    notices,
    h("div", { class: "sheet" }, fluency, mistakes, vocab, tips, transcript),
    h(
      "div",
      { class: "report-actions" },
      h("button", { type: "button", class: "btn btn-primary", onclick: () => ctx.go("#/") }, d.reportNew),
      h("a", { class: "btn", href: "#/sessions" }, d.reportAll),
    ),
  );
}
