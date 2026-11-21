import { clear, h } from "./dom";
import { setUiLang, t, uiLang } from "./i18n";
import { loadSettings, saveSettings } from "./store";
import type { AppConfig, Settings } from "./types";
import { langMenu } from "./views/langMenu";
import { renderHistory } from "./views/history";
import { renderLive } from "./views/live";
import { renderReport } from "./views/report";
import { renderSetup } from "./views/setup";

export interface AppCtx {
  cfg: AppConfig;
  settings: Settings;
  save(): void;
  rerender(): void;
  setUiLang(code: string): Promise<void>;
  startSession(): void;
  go(hash: string): void;
}

export class App {
  private cfg!: AppConfig;
  private settings!: Settings;
  private main!: HTMLElement;
  private header!: HTMLElement;
  private cleanup: (() => void) | null = null;
  private live = false;

  constructor(private root: HTMLElement) {}

  async boot(): Promise<void> {
    await setUiLang("en");
    try {
      const res = await fetch("/api/config", { cache: "no-cache" });
      if (!res.ok) throw new Error(String(res.status));
      this.cfg = (await res.json()) as AppConfig;
    } catch {
      clear(this.root);
      this.root.append(
        h(
          "main",
          { class: "page load-error", id: "main" },
          h("p", { role: "alert" }, t().loadError),
          h("button", { class: "btn btn-secondary", type: "button", onclick: () => location.reload() }, t().reload),
        ),
      );
      return;
    }
    this.settings = loadSettings(this.cfg);
    await setUiLang(this.settings.uiLang);
    this.settings.uiLang = uiLang(); // English if the saved language failed to load
    clear(this.root);
    this.header = h("header", { class: "site-header" });
    this.main = h("main", { class: "page", id: "main", tabindex: "-1" });
    this.root.append(h("a", { class: "skip-link", href: "#main", onclick: (e: Event) => { e.preventDefault(); this.main.focus(); } }, t().skip), this.header, this.main);
    window.addEventListener("hashchange", () => this.route());
    this.route();
  }

  private ctx(): AppCtx {
    return {
      cfg: this.cfg,
      settings: this.settings,
      save: () => saveSettings(this.settings),
      rerender: () => this.route(),
      setUiLang: async (code) => {
        await setUiLang(code);
        this.settings.uiLang = uiLang();
        saveSettings(this.settings);
      },
      startSession: () => this.startLive(),
      go: (hash) => {
        if (location.hash === hash) this.route();
        else location.hash = hash;
      },
    };
  }

  private renderHeader(): void {
    const d = t();
    const here = location.hash.startsWith("#/sessions") || location.hash.startsWith("#/report") ? "history" : "practice";
    clear(this.header);
    this.header.append(
      h(
        "div",
        { class: "header-inner" },
        h("a", { class: "wordmark", href: "#/", "aria-label": d.appName }, h("span", { class: "wordmark-mark", "aria-hidden": "true" }), d.appName),
        this.live
          ? null
          : h(
              "nav",
              { class: "nav", "aria-label": d.navLabel },
              h("a", { href: "#/", "aria-current": here === "practice" ? "page" : undefined }, d.navPractice),
              h("a", { href: "#/sessions", "aria-current": here === "history" ? "page" : undefined }, d.navHistory),
            ),
        this.live
          ? null
          : langMenu(async (code) => {
              this.settings.uiLangManual = true;
              await this.ctx().setUiLang(code);
              this.route();
              this.header.querySelector<HTMLElement>(".lang-trigger")?.focus();
            }),
      ),
    );
  }

  private route(): void {
    if (this.live) return;
    this.cleanup?.();
    this.cleanup = null;
    this.renderHeader();
    const hash = location.hash;
    const ctx = this.ctx();
    if (hash.startsWith("#/sessions")) {
      document.title = `${t().historyTitle} · Sprechzeit`;
      renderHistory(this.main, ctx);
    } else if (hash.startsWith("#/report/")) {
      document.title = `${t().reportTitle} · Sprechzeit`;
      renderReport(this.main, ctx, decodeURIComponent(hash.slice("#/report/".length)));
    } else {
      document.title = t().docTitle;
      this.cleanup = renderSetup(this.main, ctx);
    }
  }

  private startLive(): void {
    this.cleanup?.();
    this.cleanup = null;
    this.live = true;
    this.renderHeader();
    this.cleanup = renderLive(this.main, this.ctx(), (reportId) => {
      this.live = false;
      this.cleanup = null;
      if (reportId) this.ctx().go(`#/report/${encodeURIComponent(reportId)}`);
      else this.ctx().go("#/");
    });
    this.main.focus();
  }
}
