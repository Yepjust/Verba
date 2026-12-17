import { onUiLanguage, setUiLanguage, uiLanguage, t } from "./i18n";
import type { Language, Mode, ModeOptions } from "./types";

export const MODES: {
  id: Mode;
  label: string;
  short: string;
  letter: string;
  hint: string;
}[] = [
  { id: "correct", label: "Correct my grammar", short: "Correct", letter: "C", hint: "Ctrl+1" },
  { id: "better", label: "Better writing", short: "Better", letter: "B", hint: "Ctrl+2" },
  { id: "polished", label: "Polished writing", short: "Polished", letter: "P", hint: "Ctrl+3" },
];

const DEFAULT_OPTIONS: ModeOptions = {
  correct_strictness: "minimal",
  better_strength: "medium",
  polished_shorten: "off",
  polished_register: "match",
};

const LEGACY_MODES: Record<string, Mode> = {
  grammar: "correct",
  proofread: "correct",
  translate: "correct",
  natural: "better",
  improve: "better",
  awkward: "better",
  rewrite: "better",
  streamline: "polished",
  concise: "polished",
  polish: "polished",
  custom: "polished",
};

function loadMode(): Mode {
  try {
    const saved = localStorage.getItem("verba.mode") ?? "";
    if (saved === "correct" || saved === "better" || saved === "polished") {
      return saved;
    }
    if (LEGACY_MODES[saved]) return LEGACY_MODES[saved];
  } catch {
    // Ignore storage failures.
  }
  return "correct";
}

function loadOptions(): ModeOptions {
  try {
    const raw = localStorage.getItem("verba.modeOptions");
    if (raw) {
      const data = JSON.parse(raw) as Partial<ModeOptions>;
      return {
        correct_strictness:
          data.correct_strictness === "thorough" ? "thorough" : "minimal",
        better_strength:
          data.better_strength === "light"
            ? "light"
            : data.better_strength === "strong"
              ? "strong"
              : "medium",
        polished_shorten:
          data.polished_shorten === "light"
            ? "light"
            : data.polished_shorten === "strong"
              ? "strong"
              : "off",
        polished_register:
          data.polished_register === "neutral" ||
          data.polished_register === "formal" ||
          data.polished_register === "casual" ||
          data.polished_register === "confident"
            ? data.polished_register
            : "match",
      };
    }
  } catch {
    // Ignore storage failures.
  }
  return { ...DEFAULT_OPTIONS };
}

export interface ShellHandlers {
  onMode(mode: Mode): void;
  onLanguage(language: Language): void;
  onCheck(): void;
  onCopyText(): void;
  onClear(): void;
  onUndo(): void;
  onRedo(): void;
  onTogglePanel(): void;
  onSettings(): void;
  onLanguageSettings(section: "ui" | "writing"): void;
  onShortcuts(): void;
  onAbout(): void;
  onModel(model: string): void;
}

export interface Shell {
  /** The app's UI language: interface text and AI explanations. */
  language(): Language;
  /** The text's writing language: rule engine and corrections. */
  writing(): Language;
  mode(): Mode;
  setMode(mode: Mode): void;
  options(): ModeOptions;
  setOptions(next: Partial<ModeOptions>): void;
  setLanguage(language: Language): void;
  setWriting(language: Language): void;
  setStatus(text: string, state?: "ok" | "busy" | "off" | "checking"): void;
  setCount(text: string): void;
  setModels(models: string[], current: string): void;
  setModel(name: string): void;
  model(): string;
  toggleFullscreen(on?: boolean): void;
}

const MENU_ITEMS: Array<[string, string[]]> = [
  ["File", ["New text", "Check text", "Copy corrected text"]],
  ["Edit", ["Undo", "Redo", "Clear text"]],
  ["View", ["Issues panel", "Exercise panel", "Full screen"]],
  ["Help", ["Keyboard shortcuts", "About Verba"]],
];

function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`missing element #${id}`);
  return node as T;
}

export function createShell(handlers: ShellHandlers): Shell {
  let language: Language = uiLanguage() === "french" ? "french" : "english";
  let writing: Language = localStorage.getItem("verba.writing") === "french" ? "french" : "english";
  let mode: Mode = loadMode();
  let options: ModeOptions = loadOptions();
  let models: string[] = [];
  let currentModel = "…";

  const langEl = el<HTMLSpanElement>("lang");
  const tlangEl = el<HTMLSpanElement>("tlang");
  const langTxEl = el<HTMLSpanElement>("langtx");
  const tlangTxEl = el<HTMLSpanElement>("tlangtx");
  const amnEl = el<HTMLSpanElement>("amn");
  const aimEl = el<HTMLSpanElement>("aim");
  const stEl = el<HTMLSpanElement>("st");
  const wcEl = el<HTMLSpanElement>("wc");
  const dotEl = el<HTMLSpanElement>("dot");
  const mvEl = el<HTMLElement>("mv");
  const statusEl = el<HTMLDivElement>("status");
  const chkEl = el<HTMLButtonElement>("chk");

  // ---- menubar -------------------------------------------------------------
  const menubar = el<HTMLDivElement>("mbar");
  const menus: Record<string, string> = {};
  for (const [name, items] of MENU_ITEMS) {
    menus[name] = items
      .map((item) => {
        const hint =
          item === "Undo"
            ? "Ctrl+Z"
            : item === "Redo"
              ? "Ctrl+Y"
              : item === "Issues panel"
                ? "Ctrl+I"
                : item === "Full screen"
                  ? "F11"
                  : item === "New text"
                    ? "Ctrl+N"
                    : item === "Check text"
                      ? "Ctrl+Enter"
                      : "";
        return `<div class="mi" data-action="${item}"><span data-i18n="${item}">${t(item)}</span><em>${hint}</em></div>`;
      })
      .join("");
  }
  menubar.innerHTML = MENU_ITEMS.map(
    ([name]) => `<div class="mb" data-menu="${name}"><span data-i18n="${name}">${t(name)}</span><div class="menu">${menus[name]}</div></div>`,
  ).join("");

  menubar.querySelectorAll<HTMLElement>(".mb").forEach((button) => {
    button.addEventListener("click", (event) => {
      // Only clicks on the bar row itself toggle the top menu; clicks inside
      // its dropdown (items, flyouts) are handled by the .mi handlers.
      if ((event.target as HTMLElement).closest(".mi")) return;
      const menu = button.querySelector(":scope > .menu");
      const open = menu?.classList.contains("show");
      closeMenus();
      if (menu && !open) {
        menu.classList.add("show");
        button.classList.add("on");
        (menu as HTMLElement).style.left = "0";
        (menu as HTMLElement).style.top = "calc(100% + 6px)";
      }
      event.stopPropagation();
    });
  });

  // Close any open nested submenu (flyout) inside the menubar.
  function closeSubmenus(): void {
    menubar
      .querySelectorAll(".mi > .menu.show")
      .forEach((n) => n.classList.remove("show"));
  }

  menubar.querySelectorAll<HTMLElement>(".mi").forEach((item) => {
    const sub = item.querySelector<HTMLElement>(":scope > .menu");
    item.addEventListener("click", (event) => {
      event.stopPropagation();
      const action = item.dataset.action;
      const itemMode = item.dataset.mode as Mode | undefined;
      const itemLang = item.dataset.lang as Language | undefined;
      if (sub) {
        // Parent rows (Mode / Language) reveal their flyout submenu. Clicking
        // never closes it: the hover handler already opened it by the time the
        // click lands, so a toggle would immediately shut it again.
        closeSubmenus();
        sub.classList.add("show");
        return;
      }
      if (itemMode) {
        setMode(itemMode);
        closeMenus();
      } else if (itemLang) {
        setLanguage(itemLang);
        closeMenus();
      } else if (action) {
        dispatch(action);
      }
    });
    if (sub) {
      // Flyout opens on hover. It is closed when the pointer leaves the whole
      // top-level menu (see below), not the moment it leaves the parent row:
      // that made the lower items easy to miss with a moving pointer.
      item.addEventListener("mouseenter", () => {
        closeSubmenus();
        sub.classList.add("show");
      });
    } else if (!item.parentElement?.closest(".mi")) {
      // Top-level leaf rows (e.g. Settings) close any open sibling flyout.
      item.addEventListener("mouseenter", closeSubmenus);
    }
  });

  menubar.querySelectorAll<HTMLElement>(".mb > .menu").forEach((menu) => {
    menu.addEventListener("mouseleave", (event) => {
      const to = event.relatedTarget as Node | null;
      if (!menu.contains(to)) closeSubmenus();
    });
  });

  // Menu accessibility: roving focus, arrow keys, Enter/Space, Esc.
  menubar.querySelectorAll<HTMLElement>(".menu").forEach((m) => m.setAttribute("role", "menu"));
  menubar.querySelectorAll<HTMLElement>(".mb").forEach((b) => {
    b.tabIndex = 0;
    b.setAttribute("role", "menuitem");
    b.setAttribute("aria-haspopup", "true");
    b.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openTop(b, true);
      } else if (event.key === "Escape") {
        closeMenus();
      }
    });
  });
  menubar.querySelectorAll<HTMLElement>(".mi").forEach((i) => {
    i.tabIndex = -1;
    i.setAttribute("role", "menuitem");
  });
  menubar.addEventListener("keydown", (event) => {
    const item = (event.target as HTMLElement).closest<HTMLElement>(".mi");
    if (!item) return;
    const menu = item.parentElement as HTMLElement;
    const items = Array.from(menu.querySelectorAll<HTMLElement>(":scope > .mi"));
    const index = items.indexOf(item);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      items[(index + 1) % items.length]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      items[(index - 1 + items.length) % items.length]?.focus();
    } else if (event.key === "ArrowRight") {
      const sub = item.querySelector<HTMLElement>(":scope > .menu");
      if (sub) {
        event.preventDefault();
        sub.classList.add("show");
        sub.querySelector<HTMLElement>(":scope > .mi")?.focus();
      }
    } else if (event.key === "ArrowLeft") {
      if (menu !== menubar) {
        event.preventDefault();
        menu.classList.remove("show");
        menu.closest<HTMLElement>(".mi")?.focus();
      }
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      item.click();
    } else if (event.key === "Escape") {
      event.preventDefault();
      closeMenus();
      menu.closest<HTMLElement>(".mb")?.focus();
    }
  });

  function openTop(button: HTMLElement, focusFirst: boolean): void {
    closeMenus();
    const menu = button.querySelector<HTMLElement>(":scope > .menu");
    if (!menu) return;
    menu.classList.add("show");
    button.classList.add("on");
    menu.style.left = "0";
    menu.style.top = "calc(100% + 6px)";
    if (focusFirst) {
      menu.querySelector<HTMLElement>(":scope > .mi")?.focus();
    }
  }

  function dispatch(action: string): void {
    switch (action) {
      case "New text":
      case "Clear text":
        handlers.onClear();
        break;
      case "Check text": {
        const correctorView = document.getElementById("c");
        if (!correctorView?.classList.contains("on")) {
          document.querySelector<HTMLButtonElement>('.tab[data-v="c"]')?.click();
        }
        handlers.onCheck();
        break;
      }
      case "Copy corrected text":
        handlers.onCopyText();
        break;
      case "Undo":
        handlers.onUndo();
        break;
      case "Redo":
        handlers.onRedo();
        break;
      case "Issues panel":
        handlers.onTogglePanel();
        break;
      case "Exercise panel": {
        const dictationView = document.getElementById("d");
        const panel = document.querySelector(".dg");
        const pc = document.getElementById("pc") as HTMLButtonElement | null;
        if (!dictationView?.classList.contains("on")) {
          document.querySelector<HTMLButtonElement>('.tab[data-v="d"]')?.click();
          if (panel?.classList.contains("cl")) pc?.click();
        } else {
          pc?.click();
        }
        break;
      }
      case "Full screen":
        toggleFullscreen();
        break;
      case "Settings…":
        handlers.onSettings();
        break;
      case "Interface Language":
        handlers.onLanguageSettings("ui");
        break;
      case "Text Language":
        handlers.onLanguageSettings("writing");
        break;
      case "Keyboard shortcuts":
        handlers.onShortcuts();
        break;
      case "About Verba":
        handlers.onAbout();
        break;
      default:
        break;
    }
    closeMenus();
  }

  function closeMenus(): void {
    menubar
      .querySelectorAll(".menu.show,.mb.on")
      .forEach((n) => n.classList.remove("show", "on"));
  }

  document.addEventListener("click", () => {
    closeMenus();
    document.getElementById("mm")?.remove();
    document.getElementById("dm")?.remove();
  });

  // ---- mode -----------------------------------------------------------------
  function setMode(next: Mode): void {
    mode = next;
    try {
      localStorage.setItem("verba.mode", next);
    } catch {
      // Ignore storage failures.
    }
    const found = MODES.find((m) => m.id === next);
    mvEl.textContent = found ? t(found.short) : next;
  }

  function setOptions(next: Partial<ModeOptions>): void {
    options = { ...options, ...next };
    try {
      localStorage.setItem("verba.modeOptions", JSON.stringify(options));
    } catch {
      // Ignore storage failures.
    }
  }

  const modeButton = el<HTMLButtonElement>("mode");
  modeButton.addEventListener("click", (event) => {
    event.stopPropagation();
    closeMenus();
    // Toggle: a second click closes the open mode menu instead of stacking one.
    const existing = document.getElementById("mm");
    if (existing) {
      existing.remove();
      return;
    }
    document.getElementById("dm")?.remove();
    const rect = modeButton.getBoundingClientRect();
    const menu = document.createElement("div");
    menu.id = "mm";
    menu.className = "menu show";
    menu.style.cssText = `left:${rect.left}px;top:${rect.bottom + 6}px;position:fixed;`;
    menu.innerHTML = MODES.map(
      (m) =>
        `<div class="mi" data-mode="${m.id}"><span>${highlightLetter(t(m.label), m.letter)}</span><em>${m.hint}</em></div>`,
    ).join("");
    menu.addEventListener("click", (ev) => {
      const item = (ev.target as HTMLElement).closest<HTMLElement>(".mi");
      if (item?.dataset.mode) {
        setMode(item.dataset.mode as Mode);
        menu.remove();
      }
    });
    document.body.append(menu);
    const letters = new Map<string, () => void>();
    MODES.forEach((m) =>
      letters.set(m.letter, () => {
        setMode(m.id);
        menu.remove();
      }),
    );
    wireFloatingMenu(menu, letters);
  });

  // ---- language -------------------------------------------------------------
  // #lang switches the app's UI language (interface + explanations);
  // #tlang selects the text's writing language (rules + corrections).
  // The Mode flyout labels are rendered with an underlined access letter, so
  // data-i18n cannot update them; re-render them whenever the UI language
  // changes to keep the live switch in sync with a reload.
  function refreshModeMenuLabels(): void {
    menubar.querySelectorAll<HTMLElement>(".mi[data-mode]").forEach((item) => {
      const found = MODES.find((m) => m.id === item.dataset.mode);
      const label = item.querySelector<HTMLElement>(":scope > span");
      if (found && label) {
        label.innerHTML = highlightLetter(t(found.label), found.letter);
      }
    });
  }

  function setLanguage(next: Language): void {
    language = next;
    setUiLanguage(next);
    refreshModeMenuLabels();
    langTxEl.textContent = next === "french" ? "Français ▾" : "English ▾";
    handlers.onLanguage(next);
  }
  langEl.addEventListener("click", (event) => {
    event.stopPropagation();
    setLanguage(language === "english" ? "french" : "english");
  });

  function writingLabel(value: Language): string {
    return `${t("Text:")} ${value === "french" ? "Français" : "English"} ▾`;
  }
  function setWriting(next: Language): void {
    writing = next;
    localStorage.setItem("verba.writing", next);
    tlangTxEl.textContent = writingLabel(next);
  }
  tlangEl.addEventListener("click", (event) => {
    event.stopPropagation();
    setWriting(writing === "english" ? "french" : "english");
  });

  // ---- model picker ---------------------------------------------------------
  function setModels(list: string[], current: string): void {
    models = list;
    setModel(current);
  }

  function setModel(name: string): void {
    currentModel = name;
    amnEl.textContent = name || "no model";
    const dot = aimEl.querySelector(".dot");
    if (!name) dot?.classList.add("off");
    else dot?.classList.remove("off");
  }

  aimEl.addEventListener("click", (event) => {
    event.stopPropagation();
    const existing = document.getElementById("dm");
    if (existing) {
      existing.remove();
      return;
    }
    const rect = aimEl.getBoundingClientRect();
    const menu = document.createElement("div");
    menu.id = "dm";
    menu.className = "menu show";
    const items = models.length
      ? models
          .map(
            (m) =>
              `<div class="mi" data-model="${m}"><span>${m.replace(/</g, "&lt;")}</span><em>${m === currentModel ? "✓" : ""}</em></div>`,
          )
          .join("")
      : `<div class="mi"><span>No models — add a key in Settings</span><em></em></div>`;
    menu.innerHTML =
      items +
      `<div class="sep"></div><div class="mi" data-settings="1"><span>Manage in Settings…</span><em></em></div>`;
    menu.style.cssText = `position:fixed;right:${Math.max(8, innerWidth - rect.right)}px;bottom:${innerHeight - rect.top + 8}px;`;
    menu.addEventListener("click", (ev) => {
      const item = (ev.target as HTMLElement).closest<HTMLElement>(".mi");
      if (!item) return;
      if (item.dataset.settings) {
        handlers.onSettings();
      } else if (item.dataset.model) {
        setModel(item.dataset.model);
        handlers.onModel(item.dataset.model);
      }
      menu.remove();
    });
    document.body.append(menu);
    wireFloatingMenu(menu);
  });

  // ---- toolbar / status -----------------------------------------------------
  chkEl.addEventListener("click", () => handlers.onCheck());
  el<HTMLButtonElement>("undo").addEventListener("click", () => handlers.onUndo());
  el<HTMLButtonElement>("redo").addEventListener("click", () => handlers.onRedo());
  el<HTMLButtonElement>("sb").addEventListener("click", () => handlers.onSettings());
  el<HTMLButtonElement>("tp").addEventListener("click", () => handlers.onTogglePanel());

  // ---- tabs -----------------------------------------------------------------
  const tabs = document.querySelectorAll<HTMLButtonElement>(".tab");
  const views = new Map<string, HTMLElement>();
  document.querySelectorAll<HTMLElement>(".view").forEach((v) => views.set(v.id, v));
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      tabs.forEach((t) => t.classList.toggle("on", t === tab));
      const target = tab.dataset.v ?? "c";
      views.forEach((v, id) => {
        v.classList.toggle("on", id === target);
      });
      // The status bar lives inside the active card and follows the user.
      const active = views.get(target);
      active?.append(statusEl);
    });
  });
  // Start with the status bar inside the Corrector card.
  views.get("c")?.append(statusEl);

  // ---- full screen ----------------------------------------------------------
  function requestFullscreen(): void {
    const el = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
      msRequestFullscreen?: () => Promise<void> | void;
    };
    const fn =
      el.requestFullscreen ??
      el.webkitRequestFullscreen ??
      el.msRequestFullscreen;
    if (!fn) return;
    try {
      const result = fn.call(el) as Promise<void> | void;
      if (result && typeof (result as Promise<void>).catch === "function") {
        (result as Promise<void>).catch(() => {});
      }
    } catch {
      // Ignore: full screen may be blocked in this context.
    }
  }

  function exitFullscreen(): void {
    const doc = document as Document & {
      webkitExitFullscreen?: () => Promise<void> | void;
      msExitFullscreen?: () => Promise<void> | void;
    };
    const fn = doc.exitFullscreen ?? doc.webkitExitFullscreen ?? doc.msExitFullscreen;
    if (!fn) return;
    try {
      const result = fn.call(doc) as Promise<void> | void;
      if (result && typeof (result as Promise<void>).catch === "function") {
        (result as Promise<void>).catch(() => {});
      }
    } catch {
      // Ignore.
    }
  }

  function nativeFullscreenElement(): boolean {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      msFullscreenElement?: Element | null;
    };
    return Boolean(
      doc.fullscreenElement ?? doc.webkitFullscreenElement ?? doc.msFullscreenElement,
    );
  }

  function toggleFullscreen(force?: boolean): void {
    const on = force ?? !document.body.classList.contains("fs");
    document.body.classList.toggle("fs", on);
    for (const id of ["fs", "fs2"]) {
      const btn = document.getElementById(id);
      const use = btn?.querySelector("use");
      use?.setAttribute("href", on ? "#ic-fx" : "#ic-fs");
      btn?.classList.toggle("on", on);
    }
    document
      .querySelectorAll("#c .bar, #d .bar, #d .exw")
      .forEach((b) => b.classList.remove("peek"));
    if (on) {
      requestFullscreen();
    } else if (nativeFullscreenElement()) {
      exitFullscreen();
    }
  }
  el<HTMLButtonElement>("fs").addEventListener("click", (e) => {
    e.stopPropagation();
    toggleFullscreen();
  });

  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape" && document.body.classList.contains("fs")) {
        toggleFullscreen(false);
      }
      if (event.key === "F11") {
        event.preventDefault();
        toggleFullscreen();
      }
    },
    true,
  );

  const onFullscreenChange = (): void => {
    if (!nativeFullscreenElement() && document.body.classList.contains("fs")) {
      toggleFullscreen(false);
    }
  };
  document.addEventListener("fullscreenchange", onFullscreenChange);
  document.addEventListener("webkitfullscreenchange", onFullscreenChange);

  // Reveal the toolbar when the pointer is near the top edge in full screen.
  document.addEventListener("mousemove", (event) => {
    if (!document.body.classList.contains("fs")) return;
    const near = event.clientY < 60;
    document.querySelectorAll("#c .bar, #d .bar, #d .exw").forEach((b) => {
      b.classList.toggle("peek", near);
    });
  });

  // ---- keyboard shortcuts ---------------------------------------------------
  document.addEventListener("keydown", (event) => {
    const mod = event.ctrlKey || event.metaKey;
    if (mod && event.shiftKey) {
      if (event.code === "KeyE") {
        event.preventDefault();
        setLanguage("english");
      } else if (event.code === "KeyF") {
        event.preventDefault();
        setLanguage("french");
      }
      return;
    }
    if (!mod || event.altKey) return;
    // Ctrl/Cmd+Enter checks the text while the Corrector view is active. The
    // Dictation view handles its own Ctrl+Enter, and open dialogs keep theirs.
    if (event.key === "Enter") {
      const correctorActive = Boolean(
        document.getElementById("c")?.classList.contains("on"),
      );
      const dialogOpen = ["tdlg", "dlg", "kdlg"].some(
        (id) => document.getElementById(id)?.hidden === false,
      );
      if (correctorActive && !dialogOpen) {
        event.preventDefault();
        handlers.onCheck();
      }
      return;
    }
    const digit = /^Digit([1-3])$/.exec(event.code);
    if (digit) {
      event.preventDefault();
      const target = MODES[Number(digit[1]) - 1];
      if (target) setMode(target.id);
      return;
    }
    if (event.code === "KeyI") {
      event.preventDefault();
      handlers.onTogglePanel();
      return;
    }
    if (event.code === "Comma") {
      event.preventDefault();
      handlers.onSettings();
    }
  });

  function setStatus(text: string, state: "ok" | "busy" | "off" | "checking" = "ok"): void {
    stEl.textContent = text;
    dotEl.classList.toggle("busy", state === "busy" || state === "checking");
    dotEl.classList.toggle("off", state === "off");
    chkEl.classList.toggle("checking", state === "checking");
  }

  function setCount(text: string): void {
    wcEl.textContent = text;
  }

  // Initial values
  setMode(mode);
  langTxEl.textContent = language === "french" ? "Français ▾" : "English ▾";
  tlangTxEl.textContent = writingLabel(writing);
  // Re-translate the dynamic status texts when the language changes.
  onUiLanguage(() => setMode(mode));
  onUiLanguage(() => {
    tlangTxEl.textContent = writingLabel(writing);
  });

  return {
    language: () => language,
    writing: () => writing,
    mode: () => mode,
    setMode,
    options: () => options,
    setOptions,
    setLanguage,
    setWriting,
    setStatus,
    setCount,
    setModels,
    setModel,
    model: () => currentModel,
    toggleFullscreen,
  };
}

/** Keyboard support and optional access letters for a floating menu. */
function wireFloatingMenu(
  menu: HTMLElement,
  accessLetters?: Map<string, () => void>,
): void {
  menu.setAttribute("role", "menu");
  const items = Array.from(menu.querySelectorAll<HTMLElement>(".mi"));
  items.forEach((item) => {
    item.tabIndex = -1;
    item.setAttribute("role", "menuitem");
  });
  items[0]?.focus();
  menu.addEventListener("keydown", (event) => {
    const item = (event.target as HTMLElement).closest<HTMLElement>(".mi");
    const index = item ? items.indexOf(item) : -1;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      items[(index + 1 + items.length) % items.length]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      items[(index - 1 + items.length) % items.length]?.focus();
    } else if (event.key === "Enter" || event.key === " ") {
      if (item) {
        event.preventDefault();
        item.click();
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      menu.remove();
    } else if (
      accessLetters &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.metaKey &&
      event.key.length === 1
    ) {
      const handler = accessLetters.get(event.key.toUpperCase());
      if (handler) {
        event.preventDefault();
        handler();
      }
    }
  });
}

function highlightLetter(label: string, letter: string): string {
  const index = label.toUpperCase().indexOf(letter.toUpperCase());
  if (index < 0) return label;
  return `${label.slice(0, index)}<u>${label.charAt(index)}</u>${label.slice(index + 1)}`;
}
