import { trapFocus } from "./a11y";
import { getModels, getSettings, putSettings } from "./api";
import { enhanceAllSelects, refreshAllSelects, refreshSelect } from "./dropdown";
import {
  DEFAULT_LISTEN_SECONDS,
  DEFAULT_TYPE_SECONDS,
  getDictationDefaults,
  setDictationDefaults,
} from "./dictationDefaults";
import { onUiLanguage, t } from "./i18n";
import type { Shell } from "./shell";
import { MODES } from "./shell";
import type { IssueKind, Language, Mode } from "./types";

/** OpenAI-compatible endpoints. Any of these can be selected, or a custom URL. */
const PROVIDERS: { id: string; label: string; base: string }[] = [
  { id: "openai", label: "OpenAI", base: "https://api.openai.com/v1" },
  { id: "groq", label: "Groq", base: "https://api.groq.com/openai/v1" },
  { id: "deepseek", label: "DeepSeek", base: "https://api.deepseek.com/v1" },
  { id: "openrouter", label: "OpenRouter", base: "https://openrouter.ai/api/v1" },
  { id: "together", label: "Together", base: "https://api.together.xyz/v1" },
  { id: "mistral", label: "Mistral", base: "https://api.mistral.ai/v1" },
  { id: "xai", label: "xAI (Grok)", base: "https://api.x.ai/v1" },
  { id: "fireworks", label: "Fireworks", base: "https://api.fireworks.ai/inference/v1" },
  { id: "cerebras", label: "Cerebras", base: "https://api.cerebras.ai/v1" },
  { id: "ollama", label: "Ollama (local)", base: "http://localhost:11434/v1" },
  { id: "lmstudio", label: "LM Studio (local)", base: "http://localhost:1234/v1" },
  { id: "custom", label: "Custom…", base: "" },
];

const KINDS: { id: IssueKind; label: string; color: string; underline: string }[] = [
  { id: "spelling", label: "Spelling", color: "#9d5e9a", underline: "dotted" },
  { id: "grammar", label: "Grammar", color: "#c4661f", underline: "wavy" },
  { id: "punctuation", label: "Punctuation", color: "#4f7a9d", underline: "dashed" },
  { id: "word_choice", label: "Word choice", color: "#4f8a8b", underline: "dotted" },
  { id: "style", label: "Style", color: "#5d8b75", underline: "solid" },
];

const STYLE_ID = "verba-hl-overrides";
const KIND_IDS = new Set<string>(KINDS.map((kind) => kind.id));

/** A sensible chat model from a provider's list (skips audio/embedding/etc.). */
function pickDefaultModel(models: string[]): string {
  const excluded =
    /(whisper|tts|guard|embed|moderation|audio|image|vision|rerank|reranker|orpheus)/i;
  const preferred =
    /(gpt-oss|gpt-4o|gpt-4|gpt-3|llama-4|llama-3|llama3|qwen|mixtral|mistral|deepseek|gemma|command|phi-)/i;
  const chat = models.filter((m) => !excluded.test(m));
  return chat.find((m) => preferred.test(m)) ?? chat[0] ?? models[0] ?? "";
}

function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`missing element #${id}`);
  return node as T;
}

export interface SettingsHandlers {
  onDefaults(language: Language, mode: Mode): void;
  onHighlightsChanged(): void;
}

export type SettingsSection = "ui" | "dictation" | "writing" | "about";

export function createSettings(
  shell: Shell,
  handlers: SettingsHandlers,
  onModelChange: (model: string, models: string[]) => void,
): { open(section?: SettingsSection): void; close(): void } {
  const dlg = el<HTMLDivElement>("dlg");
  const dlgBox = dlg.querySelector<HTMLElement>(".box");
  let dlgTrap: (() => void) | null = null;
  let dlgReturnFocus: HTMLElement | null = null;
  const nav = el<HTMLDivElement>("nav");
  const pages = Array.from(document.querySelectorAll<HTMLElement>(".pg"));
  const apikey = el<HTMLInputElement>("apikey");
  const msel = el<HTMLSelectElement>("msel");
  const prov = el<HTMLSelectElement>("prov");
  const baseurl = el<HTMLInputElement>("baseurl");
  const conn = el<HTMLSpanElement>("conn");
  const deflang = el<HTMLSelectElement>("deflang");
  const deftext = el<HTMLSelectElement>("deftext");
  const defmode = el<HTMLSelectElement>("defmode");
  const deflisten = el<HTMLInputElement>("deflisten");
  const deftype = el<HTMLInputElement>("deftype");
  const optCorrect = el<HTMLSelectElement>("opt-correct");
  const optBetter = el<HTMLSelectElement>("opt-better");
  const optShorten = el<HTMLSelectElement>("opt-shorten");
  const optRegister = el<HTMLSelectElement>("opt-register");

  // Provider presets -> base URL.
  prov.innerHTML = PROVIDERS.map(
    (p) => `<option value="${p.id}">${p.label}</option>`,
  ).join("");
  const setProviderFromBase = (base: string): void => {
    const found = PROVIDERS.find(
      (p) => p.base && p.base.replace(/\/$/, "") === base.replace(/\/$/, ""),
    );
    prov.value = found ? found.id : "custom";
    refreshSelect(prov);
  };
  prov.addEventListener("change", () => {
    const preset = PROVIDERS.find((p) => p.id === prov.value);
    if (preset && preset.base) {
      baseurl.value = preset.base;
    }
    baseurl.focus();
  });
  baseurl.addEventListener("input", () => {
    setProviderFromBase(baseurl.value);
  });

  // Nav <-> page switching, using standard tab semantics and roving focus.
  const navItems = Array.from(nav.querySelectorAll<HTMLElement>("div"));
  const selectTab = (index: number, focus = false): void => {
    navItems.forEach((item, i) => {
      const on = i === index;
      item.classList.toggle("on", on);
      item.setAttribute("aria-selected", String(on));
      item.tabIndex = on ? 0 : -1;
    });
    pages.forEach((page, i) => page.classList.toggle("on", i === index));
    if (focus) navItems[index]?.focus();
  };
  navItems.forEach((item, index) => {
    const page = pages[index];
    item.tabIndex = index === 0 ? 0 : -1;
    item.setAttribute("role", "tab");
    item.setAttribute("aria-selected", String(index === 0));
    if (page) {
      if (!page.id) page.id = `pg-tab-${index}`;
      if (!item.id) item.id = `tab-${page.id}`;
      item.setAttribute("aria-controls", page.id);
      page.setAttribute("role", "tabpanel");
      page.setAttribute("aria-labelledby", item.id);
    }
    item.addEventListener("click", () => selectTab(index));
    item.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        selectTab(index);
        return;
      }
      let next = -1;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        next = (index + 1) % navItems.length;
      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        next = (index - 1 + navItems.length) % navItems.length;
      } else if (event.key === "Home") {
        next = 0;
      } else if (event.key === "End") {
        next = navItems.length - 1;
      }
      if (next >= 0) {
        event.preventDefault();
        selectTab(next, true);
      }
    });
  });
  selectTab(Math.max(0, navItems.findIndex((item) => item.classList.contains("on"))));

  // Highlights table.
  const table = el<HTMLTableElement>("tb");
  for (const kind of KINDS) {
    const row = document.createElement("tr");
    const saved = overrides.get(kind.id);
    const color = saved ? saved[0] : kind.color;
    const underline = saved ? saved[1] : kind.underline;
    const on = enabledKinds.get(kind.id) !== false;
    row.innerHTML =
      `<td><i class="sw" style="background:${color}"></i><span data-i18n="${kind.label}">${t(kind.label)}</span></td>` +
      `<td><input type="color" value="${color}" data-color="${kind.id}" /></td>` +
      `<td><select class="in" data-underline="${kind.id}">` +
      ["dotted", "wavy", "solid", "dashed"]
        .map((u) => `<option${u === underline ? " selected" : ""}>${u}</option>`)
        .join("") +
      `</select></td>` +
      `<td><input type="checkbox" data-on="${kind.id}"${on ? " checked" : ""} /></td>`;
    table.append(row);
  }
  const setHighlightControlLabels = (): void => {
    for (const kind of KINDS) {
      const label = t(kind.label);
      table
        .querySelector<HTMLInputElement>(`input[data-color="${kind.id}"]`)
        ?.setAttribute("aria-label", `${t("Colour for")} ${label}`);
      table
        .querySelector<HTMLSelectElement>(`select[data-underline="${kind.id}"]`)
        ?.setAttribute("aria-label", `${t("Underline for")} ${label}`);
      table
        .querySelector<HTMLInputElement>(`input[data-on="${kind.id}"]`)
        ?.setAttribute("aria-label", `${t("Show")} ${label}`);
    }
  };
  setHighlightControlLabels();
  const onTableInput = (event: Event): void => {
    const target = event.target as HTMLInputElement | HTMLSelectElement;
    const colorKind = target.dataset.color;
    const underlineKind = target.dataset.underline;
    const onKind = target.dataset.on;
    if (colorKind) applyHighlight(colorKind, target.value, undefined);
    if (underlineKind) applyHighlight(underlineKind, undefined, target.value);
    if (onKind && target instanceof HTMLInputElement) {
      setKindEnabled(onKind, target.checked);
      handlers.onHighlightsChanged();
    }
  };
  table.addEventListener("input", onTableInput);
  table.addEventListener("change", onTableInput);

  // Defaults selects.
  defmode.innerHTML = MODES.map(
    (m) => `<option value="${m.id}" data-i18n="${m.label}">${t(m.label)}</option>`,
  ).join("");

  async function refreshModels(): Promise<string[]> {
    try {
      const data = await getModels();
      if (data.error) {
        conn.textContent = `${t("provider error: ")}${data.error}`;
        const fallback = shell.model();
        msel.innerHTML = `<option>${(fallback || t("no model")).replace(/</g, "&lt;")}</option>`;
        refreshSelect(msel);
        loadedModels = [];
        return [];
      }
      const names = data.models.slice();
      const requested = data.default ?? "";
      if (requested && !names.includes(requested)) names.unshift(requested);
      const selected = requested || names[0] || "";
      msel.innerHTML = names.length
        ? names
            .map(
              (m) =>
                `<option${m === selected ? " selected" : ""}>${m.replace(/</g, "&lt;")}</option>`,
            )
            .join("")
        : `<option>${(selected || t("no model configured")).replace(/</g, "&lt;")}</option>`;
      refreshSelect(msel);
      loadedModels = names;
      return names;
    } catch {
      conn.textContent = t("could not load models");
      return [];
    }
  }

  let loadedModels: string[] = [];

  let savedConfigured: boolean | null = null;

  const applyKeyPlaceholder = (): void => {
    apikey.placeholder =
      savedConfigured === true
        ? t("•••••••• saved — type to replace")
        : savedConfigured === false
          ? t("Paste your API key")
          : apikey.placeholder;
  };

  el<HTMLButtonElement>("testconn").addEventListener("click", async () => {
    conn.textContent = t("saving…");
    try {
      // Save the endpoint and (only if typed) the key, then ask the endpoint
      // for its models. An empty field keeps the saved key.
      const update: { api_key?: string; base_url?: string } = {
        base_url: baseurl.value,
      };
      if (apikey.value.trim()) update.api_key = apikey.value;
      const saved = await putSettings(update);
      apikey.value = "";
      savedConfigured = saved.configured;
      applyKeyPlaceholder();
      const models = await refreshModels();
      if (!models.length) {
        if (!conn.textContent) conn.textContent = t("no models available");
        return;
      }

      // Make sure the stored model is one this endpoint actually offers.
      const before = await getSettings();
      let model = before.model;
      if (!models.includes(model)) {
        model = pickDefaultModel(models);
      }
      msel.value = model;
      refreshSelect(msel);
      await putSettings({ model });

      const view = await getSettings();
      conn.textContent = `${t("connected")} · ${view.provider} · ${models.length} ${t("models")} · ${model}`;
      onModelChange(model, models);
    } catch (error) {
      conn.textContent = `${t("failed: ")}${(error as Error).message}`;
    }
  });

  function open(section?: SettingsSection): void {
    if (dlg.hidden) dlgReturnFocus = document.activeElement as HTMLElement | null;
    apikey.value = "";
    conn.textContent = "";
    deflang.value = shell.language();
    deftext.value = shell.writing();
    defmode.value = shell.mode();
    const dictDefaults = getDictationDefaults();
    deflisten.value = String(dictDefaults.listen);
    deftype.value = String(dictDefaults.type);
    const options = shell.options();
    optCorrect.value = options.correct_strictness;
    optBetter.value = options.better_strength;
    optShorten.value = options.polished_shorten;
    optRegister.value = options.polished_register;
    refreshSelect(deflang);
    refreshSelect(deftext);
    refreshSelect(defmode);
    refreshSelect(optCorrect);
    refreshSelect(optBetter);
    refreshSelect(optShorten);
    refreshSelect(optRegister);
    // Show the endpoint currently in use.
    void getSettings()
      .then((settings) => {
        baseurl.value = settings.base_url;
        setProviderFromBase(settings.base_url);
        savedConfigured = settings.configured;
        applyKeyPlaceholder();
      })
      .catch(() => {});
    void refreshModels();
    dlgTrap?.();
    dlg.hidden = false;
    dlgTrap = dlgBox ? trapFocus(dlgBox) : null;
    nav.querySelector<HTMLElement>("div")?.focus();
    if (section) {
      // Language links land on Defaults; About and Dictation open their own tab.
      const page =
        section === "about"
          ? pages.find((p) => p.id === "pg-about")
          : section === "dictation"
            ? pages.find((p) => p.id === "pg-dictation")
            : pages.find((p) => p.contains(deflang));
      if (page) {
        const items = Array.from(nav.querySelectorAll<HTMLElement>("div"));
        items[pages.indexOf(page)]?.click();
        if (section === "about") {
          items[pages.indexOf(page)]?.focus();
        }
      }
      if (section === "dictation") {
        deflisten.focus();
      } else if (section !== "about") {
        const target = section === "writing" ? deftext : deflang;
        (target.nextElementSibling as HTMLElement | null)?.focus();
      }
    }
  }

  function close(): void {
    dlgTrap?.();
    dlgTrap = null;
    dlg.hidden = true;
    const previous = dlgReturnFocus;
    dlgReturnFocus = null;
    previous?.focus();
  }

  el<HTMLButtonElement>("ok").addEventListener("click", () => {
    void applyDefaults().then((ok) => {
      if (ok) close();
    });
  });
  el<HTMLButtonElement>("defreset").addEventListener("click", () => {
    deflang.selectedIndex = 0;
    deftext.selectedIndex = 0;
    defmode.value = "correct";
    optCorrect.value = "minimal";
    optBetter.value = "medium";
    optShorten.value = "off";
    optRegister.value = "match";
    deflisten.value = String(DEFAULT_LISTEN_SECONDS);
    deftype.value = String(DEFAULT_TYPE_SECONDS);
    refreshSelect(deflang);
    refreshSelect(deftext);
    refreshSelect(defmode);
    refreshSelect(optCorrect);
    refreshSelect(optBetter);
    refreshSelect(optShorten);
    refreshSelect(optRegister);
  });
  el<HTMLButtonElement>("ddefreset").addEventListener("click", () => {
    deflisten.value = String(DEFAULT_LISTEN_SECONDS);
    deftype.value = String(DEFAULT_TYPE_SECONDS);
  });
  el<HTMLButtonElement>("cn").addEventListener("click", close);
  el<HTMLButtonElement>("dx").addEventListener("click", close);
  dlg.addEventListener("click", (event) => {
    if (event.target === dlg) close();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !dlg.hidden) close();
  });

  async function applyDefaults(): Promise<boolean> {
    const language: Language = deflang.value === "french" ? "french" : "english";
    const writing: Language = deftext.value === "french" ? "french" : "english";
    const mode = (defmode.value || "correct") as Mode;
    shell.setLanguage(language);
    shell.setWriting(writing);
    shell.setMode(mode);
    shell.setOptions({
      correct_strictness:
        optCorrect.value === "thorough" ? "thorough" : "minimal",
      better_strength:
        optBetter.value === "light"
          ? "light"
          : optBetter.value === "strong"
            ? "strong"
            : "medium",
      polished_shorten:
        optShorten.value === "light"
          ? "light"
          : optShorten.value === "strong"
            ? "strong"
            : "off",
      polished_register:
        optRegister.value === "neutral" ||
        optRegister.value === "formal" ||
        optRegister.value === "casual" ||
        optRegister.value === "confident"
          ? optRegister.value
          : "match",
    });
    setDictationDefaults(Number(deflisten.value), Number(deftype.value));
    handlers.onDefaults(language, mode);

    // Stage and save any pending AI endpoint changes.
    const update: { api_key?: string; base_url?: string; model?: string } = {};
    if (apikey.value.trim()) update.api_key = apikey.value;
    if (baseurl.value.trim()) update.base_url = baseurl.value;
    if (loadedModels.includes(msel.value)) update.model = msel.value;

    if (Object.keys(update).length > 0) {
      try {
        const view = await putSettings(update);
        apikey.value = "";
        savedConfigured = view.configured;
        applyKeyPlaceholder();
        shell.setModel(view.model);
        onModelChange(view.model, loadedModels);
      } catch (error) {
        conn.textContent = `${t("failed: ")}${(error as Error).message}`;
        return false;
      }
    }
    return true;
  }

  // Replace every native <select> with the custom pill dropdown.
  enhanceAllSelects(document);

  // Re-translate pills (option labels) when the language changes.
  onUiLanguage(() => {
    applyKeyPlaceholder();
    setHighlightControlLabels();
    refreshAllSelects();
  });

  return { open, close };
}

const STORAGE_KEY = "verba.highlights";
const overrides = new Map<string, [string, string]>();

function loadOverrides(): void {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw) as Record<string, unknown>;
    for (const [kind, value] of Object.entries(data)) {
      if (KIND_IDS.has(kind) && Array.isArray(value) && value.length === 2) {
        overrides.set(kind, [String(value[0]), String(value[1])]);
      }
    }
  } catch {
    // Ignore malformed storage.
  }
}

function saveOverrides(): void {
  try {
    const obj: Record<string, [string, string]> = {};
    for (const [kind, value] of overrides) obj[kind] = value;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // Ignore storage failures.
  }
}

function renderOverrideStyle(): void {
  if (overrides.size === 0) return;
  let style = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement("style");
    style.id = STYLE_ID;
    document.head.append(style);
  }
  style.textContent = Array.from(overrides.entries())
    .map(
      ([k, [c, u]]) =>
        `::highlight(verba-${k}){background-color:color-mix(in srgb, ${c} 18%, transparent);text-decoration-line:underline;text-decoration-style:${u};text-decoration-color:${c};text-decoration-thickness:2px;}`,
    )
    .join("\n");
}

function applyHighlight(kind: string, color?: string, underline?: string): void {
  const base = defaultStyle(kind);
  const prev = overrides.get(kind) ?? base;
  overrides.set(kind, [color ?? prev[0], underline ?? prev[1]]);
  renderOverrideStyle();
  saveOverrides();
}

function defaultStyle(kind: string): [string, string] {
  const found = KINDS.find((k) => k.id === kind);
  return found ? [found.color, found.underline] : ["#616161", "dotted"];
}

// Apply persisted highlight colours before the first render.
loadOverrides();
renderOverrideStyle();

const ENABLED_KEY = "verba.highlightKinds";
const enabledKinds = new Map<string, boolean>();

const ENABLED_ALIASES: Record<string, string> = {
  capitalization: "spelling",
  case: "spelling",
  preposition: "grammar",
  missing_word: "grammar",
  extra_word: "grammar",
  clarity: "style",
  concision: "style",
  tone: "style",
};

function loadEnabled(): void {
  try {
    const raw = localStorage.getItem(ENABLED_KEY);
    if (!raw) return;
    const data = JSON.parse(raw) as Record<string, unknown>;
    for (const [kind, value] of Object.entries(data)) {
      const target = ENABLED_ALIASES[kind] ?? kind;
      if (KIND_IDS.has(target) && !enabledKinds.has(target)) {
        enabledKinds.set(target, value !== false);
      }
    }
  } catch {
    // Ignore malformed storage.
  }
}

function saveEnabled(): void {
  try {
    const obj: Record<string, boolean> = {};
    for (const [kind, value] of enabledKinds) obj[kind] = value;
    localStorage.setItem(ENABLED_KEY, JSON.stringify(obj));
  } catch {
    // Ignore storage failures.
  }
}

/** Whether a given issue type is shown in the Corrector (default true). */
export function isKindEnabled(kind: string): boolean {
  return enabledKinds.get(kind) !== false;
}

function setKindEnabled(kind: string, on: boolean): void {
  enabledKinds.set(kind, on);
  saveEnabled();
}

// Apply persisted issue-type toggles before the first render.
loadEnabled();
