import { clear, h } from "../dom";
import { loc, t, uiLocale } from "../i18n";
import { clearReports, loadReports } from "../store";
import type { AppCtx } from "../app";
import { reportAvatar } from "./report";

export function renderHistory(root: HTMLElement, ctx: AppCtx): void {
  const d = t();
  const reports = loadReports();
  const fmt = new Intl.DateTimeFormat(uiLocale(), { dateStyle: "medium", timeStyle: "short" });
  clear(root);

  const list = reports.length
    ? h(
        "ol",
        { class: "history" },
        reports.map((r) => {
          return h(
            "li",
            null,
            h(
              "a",
              { href: `#/report/${encodeURIComponent(r.id)}`, class: "history-item", "aria-label": `${d.historyOpen}: ${loc(r.title)}, ${fmt.format(new Date(r.createdAt))}` },
              reportAvatar(ctx, r, "avatar history-avatar"),
              h("span", { class: "history-title" }, `${d.modeLabel[r.mode] ?? ""}: ${loc(r.title)}`),
              h("span", { class: "history-date" }, `${fmt.format(new Date(r.createdAt))}, ${r.voice}${r.fluency.wordsPerMinute ? `, ${d.historyWpm(r.fluency.wordsPerMinute)}` : ""}`),
              h("span", { class: "history-level", title: d.reportLevel }, r.estimate?.cefr ?? (r.level === "auto" ? d.levelAuto : r.level)),
            ),
          );
        }),
      )
    : h("div", { class: "history-empty" }, h("p", null, d.historyEmpty), h("a", { class: "btn btn-primary", href: "#/" }, d.start));

  const clearBox = h("div", { class: "history-clear" });
  const renderClear = (confirming: boolean) => {
    clear(clearBox);
    if (!reports.length) return;
    if (!confirming) {
      clearBox.append(
        h(
          "button",
          {
            type: "button",
            class: "btn btn-quiet",
            onclick: () => {
              renderClear(true);
              clearBox.querySelector<HTMLButtonElement>(".btn-danger")?.focus();
            },
          },
          d.historyClear,
        ),
      );
    } else {
      clearBox.append(
        h("span", { class: "confirm-text" }, d.historyClearConfirm),
        h(
          "button",
          {
            type: "button",
            class: "btn btn-danger",
            onclick: () => {
              clearReports();
              ctx.rerender();
            },
          },
          d.historyClear,
        ),
        h("button", { type: "button", class: "btn btn-quiet", onclick: () => renderClear(false) }, d.historyCancel),
      );
    }
  };
  renderClear(false);

  root.append(
    h(
      "div",
      { class: "history-page" },
      h("div", { class: "history-head" }, h("h1", { class: "page-title" }, d.historyTitle), h("p", { class: "muted" }, d.historyStored)),
      list,
      clearBox,
    ),
  );
}
