import { h, icon } from "../dom";
import { t, uiLang } from "../i18n";
import { UI_LANGUAGES, findUiLanguage, type UiLanguage } from "../locales/languages";

// Interface-language picker in the header: a button with the current flag
// that opens a searchable list of all interface languages.

function flagImg(l: UiLanguage, cls = "lang-flag"): HTMLElement {
  return h("img", { class: cls, src: `/flags/${l.flag}.svg`, alt: "", width: "20", height: "15", loading: "lazy", decoding: "async" });
}

const fold = (s: string) =>
  s
    .toLocaleLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

export function langMenu(onPick: (code: string) => void): HTMLElement {
  const d = t();
  const current = findUiLanguage(uiLang()) ?? UI_LANGUAGES[0];
  let open = false;

  const trigger = h(
    "button",
    {
      type: "button",
      class: "lang-trigger",
      "aria-haspopup": "dialog",
      "aria-expanded": "false",
      "aria-label": `${d.uiLangLabel}: ${current.native}`,
    },
    flagImg(current),
    h("span", { class: "lang-trigger-code" }, current.code.toUpperCase()),
    icon("chevron", "icon lang-chevron"),
  );

  const search = h("input", {
    type: "search",
    class: "lang-search",
    placeholder: d.uiLangSearch,
    "aria-label": d.uiLangSearch,
    autocomplete: "off",
    spellcheck: "false",
  }) as HTMLInputElement;
  const empty = h("p", { class: "lang-empty", hidden: true }, d.uiLangEmpty);

  const options = UI_LANGUAGES.map((l) => {
    const btn = h(
      "button",
      {
        type: "button",
        class: "lang-option",
        "aria-current": l.code === current.code ? "true" : undefined,
        onclick: () => pick(l.code),
      },
      flagImg(l),
      h(
        "span",
        { class: "lang-names" },
        h("span", { class: "lang-native", lang: l.code, dir: l.rtl ? "rtl" : "ltr" }, l.native),
        l.native !== l.english ? h("span", { class: "lang-english", lang: "en", dir: "ltr" }, l.english) : null,
      ),
      l.code === current.code ? icon("check", "icon lang-check") : null,
    );
    const li = h("li", null, btn);
    return { l, li, btn, key: fold(`${l.native} ${l.english} ${l.code}`) };
  });
  const list = h(
    "ul",
    { class: "lang-list" },
    options.map((o) => o.li),
  );
  const panel = h("div", { class: "lang-panel", role: "dialog", "aria-label": d.uiLangLabel, hidden: true }, search, list, empty);
  const root = h("div", { class: "lang-menu" }, trigger, panel);

  const visible = () => options.filter((o) => !o.li.hidden).map((o) => o.btn);

  const filter = () => {
    const q = fold(search.value.trim());
    let any = false;
    for (const o of options) {
      o.li.hidden = !!q && !o.key.includes(q);
      any ||= !o.li.hidden;
    }
    empty.hidden = any;
  };

  const onDocPointer = (e: PointerEvent) => {
    if (!root.contains(e.target as Node)) close(false);
  };

  function setOpen(v: boolean) {
    open = v;
    panel.hidden = !v;
    trigger.setAttribute("aria-expanded", String(v));
    root.classList.toggle("is-open", v);
    if (v) document.addEventListener("pointerdown", onDocPointer, true);
    else document.removeEventListener("pointerdown", onDocPointer, true);
  }

  function close(focusTrigger = true) {
    if (!open) return;
    setOpen(false);
    search.value = "";
    filter();
    if (focusTrigger) trigger.focus();
  }

  function pick(code: string) {
    close(false);
    if (code !== current.code) onPick(code);
    else trigger.focus();
  }

  trigger.addEventListener("click", () => {
    if (open) return close();
    setOpen(true);
    // keep the current language in view, start typing straight away
    options.find((o) => o.l.code === current.code)?.btn.scrollIntoView({ block: "nearest" });
    search.focus();
  });

  search.addEventListener("input", filter);
  search.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || (e.key === "Enter" && search.value)) {
      e.preventDefault();
      const first = visible()[0];
      if (e.key === "Enter" && first) first.click();
      else first?.focus();
    }
  });

  panel.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
      return;
    }
    const items = visible();
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    let next = -1;
    if (e.key === "ArrowDown") next = Math.min(items.length - 1, i + 1);
    else if (e.key === "ArrowUp") next = i - 1;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = items.length - 1;
    else return;
    e.preventDefault();
    if (next < 0) search.focus();
    else items[next].focus();
  });

  root.addEventListener("focusout", (e) => {
    if (open && !root.contains(e.relatedTarget as Node | null) && e.relatedTarget) close(false);
  });

  return root;
}
