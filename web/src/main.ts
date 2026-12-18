import "./styles.css";

import { trapFocus } from "./a11y";
import { check, explainDetail, getHealth, getModels, putSettings } from "./api";
import {
  hasHighlightApi,
  offsetAtPoint,
  offsetsToRange,
  renderHighlights,
  serialize,
} from "./highlight";
import { createSettings, isKindEnabled } from "./settings";
import { createDictation } from "./dictation";
import { cloneIssues, createHistory, type HistoryEntry } from "./corrector/history";
import { createShell } from "./shell";
import { initUiLanguage, onUiLanguage, t } from "./i18n";
import type {
  ClientEvent,
  DetailedExplanation,
  ExplanationKind,
  Issue,
  IssueKind,
  Language,
  Mode,
  ModeOptions,
} from "./types";

initUiLanguage();

const KIND_LABEL: Record<IssueKind, string> = {
  spelling: "Spelling",
  grammar: "Grammar",
  punctuation: "Punctuation",
  word_choice: "Word choice",
  style: "Style",
};

const DETAIL_LABEL: Record<ExplanationKind, string> = {
  grammar: "Grammar",
  spelling: "Spelling",
  punctuation: "Punctuation",
  capitalization: "Capitalisation",
  preposition: "Preposition",
  word_choice: "Word choice",
  missing_word: "Missing word",
  extra_word: "Extra word",
  style: "Style",
  tone: "Tone",
  clarity: "Clarity",
  concision: "Concision",
};

function issueLabel(issue: Issue): string {
  const base = t(KIND_LABEL[issue.kind]);
  if (!issue.detailKind) return base;
  const detail = t(DETAIL_LABEL[issue.detailKind]);
  return detail === base ? base : `${base} · ${detail}`;
}

function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`missing element #${id}`);
  return node as T;
}

const editor = el<HTMLDivElement>("ed");
const pop = el<HTMLDivElement>("pop");
const pt = el<HTMLDivElement>("pt");
const po = el<HTMLElement>("po");
const pf = el<HTMLSpanElement>("pf");
const pw = el<HTMLDivElement>("pw");
const pmore = el<HTMLButtonElement>("pmore");
const pmoretx = el<HTMLSpanElement>("pmoretx");
const pd = el<HTMLDivElement>("pd");
const il = el<HTMLDivElement>("il");
const nCount = el<HTMLSpanElement>("n");
const side = el<HTMLElement>("side");
const tpButton = el<HTMLButtonElement>("tp");
const ac = el<HTMLButtonElement>("ac");
const kdlg = el<HTMLDivElement>("kdlg");
const kdlgBox = kdlg.querySelector<HTMLElement>(".box");
let kdlgTrap: (() => void) | null = null;
let kdlgReturnFocus: HTMLElement | null = null;

editor.dataset.placeholder = t("Type or paste your text…");

let issues: Issue[] = [];
let activeId: string | null = null;
let currentRequest: string | null = null;
let runToken = 0;
let controller: AbortController | null = null;
let finished = false;
let hadParagraphError = false;
/** Reason from the last `paragraph_error`; cleared with `hadParagraphError`. */
let lastParagraphMessage = "";
let hadStreamError = false;
let aiAvailable = true;
let lastCheckedText = "";
let issueRanges = new Map<string, Range>();
let pendingIssues: Issue[] = [];
let pendingExplanations = new Map<string, { explanation: string; kind?: ExplanationKind }>();
const dismissed = new Set<string>();

// On-demand detailed explanations for the current result set. Entries are
// keyed by issue id and cleared whenever text or results change.
let detailGeneration = 0;
let detailExpanded = false;
const detailCache = new Map<string, DetailedExplanation>();
const detailErrors = new Set<string>();
const detailRequests = new Map<string, { controller: AbortController; token: number }>();

/** Frozen inputs and text for the active check; used to reject stale results. */
interface CheckContext {
  text: string;
  mode: Mode;
  options: ModeOptions;
  writing: Language;
  language: Language;
  model: string;
}

let checkContext: CheckContext | null = null;
/** Inputs that produced the current result set; retained after the check ends. */
let resultMeta: Pick<CheckContext, "mode" | "writing" | "language"> | null = null;
let checkActive = false;
/** Shell's model placeholder before getModels() resolves. */
const MODEL_PLACEHOLDER = "…";

// Undo/redo history: DOM snapshots plus the issues visible at that point, so
// undoing an accepted correction restores its highlight and redo removes it.
const history = createHistory({
  getHtml: () => editor.innerHTML,
  getIssues: () => issues,
  syncOffsets: syncIssueOffsets,
  onApply: (entry) => applyHistory(entry),
});

/** Keep the stored offsets in step with the live ranges after typing/accepting. */
function syncIssueOffsets(): void {
  for (const issue of issues) {
    const range = issueRanges.get(issue.id);
    if (!range) continue;
    issue.utf16 = {
      start: liveOffset(range.startContainer, range.startOffset),
      end: liveOffset(range.endContainer, range.endOffset),
    };
  }
}

/**
 * Insert plain text at the caret without letting the browser create block
 * elements. Newlines stay as text, so serialize() and the highlight offsets
 * keep every paragraph and blank line intact.
 */
function insertPlainText(text: string): void {
  if (!text) return;
  text = text.replace(/\r\n?/g, "\n");
  const selection = window.getSelection();
  if (!selection) return;
  let range = selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
  if (!range || !editor.contains(range.commonAncestorContainer)) {
    range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
  }
  range.deleteContents();
  const node = document.createTextNode(text);
  range.insertNode(node);
  range.setStartAfter(node);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
  editor.dispatchEvent(
    new InputEvent("input", { bubbles: true, inputType: "insertText", data: text }),
  );
}

function applyHistory(entry: HistoryEntry | undefined): void {
  cancelPendingCheck();
  resetDetails();
  hidePopover();
  activeId = null;
  editor.innerHTML = entry?.html ?? "";
  issues = cloneIssues(entry?.issues ?? []);
  issueRanges = new Map();
  lastCheckedText = serialize(editor);
  refresh();
  shell.setStatus(
    issues.length ? t("Suggestions ready") : finished ? t("No issues") : t("Ready"),
  );
}

function signature(issue: Issue): string {
  return `${issue.kind}|${issue.original}|${issue.utf16.start}`;
}

const shell = createShell({
  onMode: () => markEdited(),
  onLanguage: () => markEdited(),
  onCheck: () => void runCheck(),
  onCopyText: () => void copyCorrectedText(),
  onClear: () => {
    cancelPendingCheck();
    resetDetails();
    resultMeta = null;
    // cancelPendingCheck() is a no-op once a check completed, so the completed
    // suggestion popover must be closed unconditionally here.
    closePopover();
    editor.innerHTML = "";
    issues = [];
    issueRanges = new Map();
    lastCheckedText = "";
    hadParagraphError = false;
    lastParagraphMessage = "";
    finished = false;
    dismissed.clear();
    history.reset();
    refresh();
    shell.setStatus(t("Ready"));
    editor.focus();
  },
  onUndo: () => history.undo(),
  onRedo: () => history.redo(),
  onTogglePanel: () => {
    const off = side.classList.toggle("off");
    tpButton.classList.toggle("on", !off);
    tpButton.setAttribute("aria-pressed", off ? "false" : "true");
  },
  onSettings: () => settings.open(),
  onLanguageSettings: (section) => settings.open(section),
  onShortcuts: () => {
    if (kdlg.hidden) kdlgReturnFocus = document.activeElement as HTMLElement | null;
    kdlgTrap?.();
    kdlg.hidden = false;
    kdlgTrap = kdlgBox ? trapFocus(kdlgBox) : null;
    document.getElementById("kok")?.focus();
  },
  onAbout: () => settings.open("about"),
  onModel: (model) => {
    const dot = el<HTMLSpanElement>("aim").querySelector(".dot");
    dot?.classList.remove("off");
    shell.setModel(model);
    if (model && model !== "no model") {
      void putSettings({ model }).catch(() => {});
    }
  },
});

const settings = createSettings(shell, {
  onDefaults: () => {
    void refreshAi();
  },
  onHighlightsChanged: () => refresh(),
}, (model, models) => {
  shell.setModel(model);
  if (models.length) shell.setModels(models, model);
  void refreshAi();
});

const dictation = createDictation(shell, {
  openSettings: () => settings.open("dictation"),
});
dictation.init();

// ---- keyboard shortcuts modal ------------------------------------------------
function closeShortcuts(): void {
  kdlgTrap?.();
  kdlgTrap = null;
  kdlg.hidden = true;
  const previous = kdlgReturnFocus;
  kdlgReturnFocus = null;
  previous?.focus();
}
el<HTMLButtonElement>("kok").addEventListener("click", closeShortcuts);
el<HTMLButtonElement>("kdx").addEventListener("click", closeShortcuts);
kdlg.addEventListener("click", (event) => {
  if (event.target === kdlg) closeShortcuts();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !kdlg.hidden) closeShortcuts();
});

// ---- streaming -------------------------------------------------------------

function isCurrent(event: ClientEvent): boolean {
  if (event.event === "started") return true;
  if (
    event.event === "highlights" ||
    event.event === "done" ||
    event.event === "paragraph_error"
  ) {
    return event.request_id === currentRequest;
  }
  return true;
}

async function refreshAi(): Promise<void> {
  try {
    const health = await getHealth();
    aiAvailable = health.ai;
    if (!health.ai) {
      shell.setStatus(t("Add an API key in Settings to check."), "off");
    }
  } catch {
    // If health is unreachable, let Check surface the real error.
    aiAvailable = true;
  }
}

/** True while the captured context still describes the editor and settings. */
function matchesCheckContext(context: CheckContext): boolean {
  const options = shell.options();
  return (
    serialize(editor) === context.text &&
    shell.mode() === context.mode &&
    options.correct_strictness === context.options.correct_strictness &&
    options.better_strength === context.options.better_strength &&
    options.polished_shorten === context.options.polished_shorten &&
    options.polished_register === context.options.polished_register &&
    shell.writing() === context.writing &&
    shell.language() === context.language &&
    shell.model() === context.model
  );
}

/**
 * Stop the active pending check and discard everything it has buffered, so a
 * late stream event can never install highlights for the old text or context.
 * Completed results are untouched: editing after `done` keeps its suggestions.
 */
function cancelPendingCheck(): void {
  if (!checkActive) return;
  const context = checkContext;
  const edited = context ? serialize(editor) !== context.text : false;
  ++runToken;
  controller?.abort();
  controller = null;
  checkActive = false;
  checkContext = null;
  currentRequest = null;
  pendingIssues = [];
  pendingExplanations.clear();
  // Progressive highlights may already be painted; discard them with the
  // cancelled run so no incomplete result can be accepted after edits.
  issues = [];
  issueRanges = new Map();
  finished = false;
  hadParagraphError = false;
  lastParagraphMessage = "";
  hadStreamError = false;
  closePopover();
  refresh();
  shell.setStatus(
    edited ? t("Edited — press Check") : t("Ready"),
    edited ? "busy" : "ok",
  );
}

async function runCheck(): Promise<void> {
  if (!aiAvailable) {
    shell.setStatus(t("Add an API key in Settings to check."), "off");
    settings.open();
    return;
  }

  const text = serialize(editor);
  if (!text.trim()) {
    cancelPendingCheck();
    resetDetails();
    resultMeta = null;
    closePopover();
    issues = [];
    lastCheckedText = text;
    currentRequest = null;
    refresh();
    shell.setStatus(t("Ready"));
    return;
  }

  controller?.abort();
  const run = ++runToken;
  const context: CheckContext = {
    text,
    mode: shell.mode(),
    options: { ...shell.options() },
    writing: shell.writing(),
    language: shell.language(),
    model: shell.model(),
  };
  resultMeta = { mode: context.mode, writing: context.writing, language: context.language };
  resetDetails();
  checkContext = context;
  checkActive = true;
  currentRequest = null;
  controller = new AbortController();
  lastCheckedText = text;
  // Never leave the previous highlights on screen while a new check runs.
  issues = [];
  issueRanges = new Map();
  pendingIssues = [];
  pendingExplanations.clear();
  activeId = null;
  finished = false;
  hadParagraphError = false;
  lastParagraphMessage = "";
  hadStreamError = false;
  closePopover();
  refresh();
  shell.setStatus(t("Checking…"), "checking");

  try {
    // The writing language drives corrections; the app UI language drives
    // the explanations. Both are frozen for this request.
    await check(
      context.text,
      context.mode,
      context.options,
      context.writing,
      context.language,
      (event) => {
        if (run !== runToken) return;
        if (checkActive && checkContext && !matchesCheckContext(checkContext)) {
          cancelPendingCheck();
          return;
        }
        if (!isCurrent(event)) return;
        switch (event.event) {
          case "started":
            currentRequest = event.request_id;
            finished = false;
            hadParagraphError = false;
            lastParagraphMessage = "";
            hadStreamError = false;
            pendingIssues = [];
            pendingExplanations.clear();
            if (event.ai) shell.setStatus(t("Checking with AI…"), "checking");
            break;
          case "highlights":
            // Paint each snapshot immediately; keep the final pending snapshot
            // so `done` can merge explanations into the same result set.
            issues = event.issues;
            pendingIssues = event.issues;
            refresh();
            break;
          case "explanation": {
            if (finished) {
              const issue = issues.find((i) => i.id === event.id);
              if (issue) {
                issue.explanation = event.explanation;
                issue.detailKind = event.kind;
                if (activeId === event.id) showPopoverFor(issue);
                refresh();
              }
            } else {
              pendingExplanations.set(event.id, {
                explanation: event.explanation,
                kind: event.kind,
              });
            }
            break;
          }
          case "paragraph_error":
            hadParagraphError = true;
            lastParagraphMessage = event.message;
            // More paragraphs may still be processing, so keep the Check
            // button spinning; `done` applies the final off state. Show the
            // server's reason now so the user is not left with a generic line.
            shell.setStatus(event.message, "checking");
            break;
          case "done":
            // The check is complete: results stay attached while editing.
            checkActive = false;
            checkContext = null;
            issues = pendingIssues.map((issue) => {
              const explanation = pendingExplanations.get(issue.id);
              return explanation
                ? {
                    ...issue,
                    explanation: explanation.explanation,
                    detailKind: explanation.kind,
                  }
                : issue;
            });
            pendingIssues = [];
            pendingExplanations.clear();
            finished = true;
            refresh();
            // A popover opened during progressive painting may still be open;
            // refresh it so buffered explanations replace "Explaining…".
            if (activeId) {
              const open = issues.find((issue) => issue.id === activeId);
              if (open) showPopoverFor(open);
              else closePopover();
            }
            if (hadStreamError) break;
            if (hadParagraphError) {
              shell.setStatus(
                lastParagraphMessage || t("A paragraph could not be checked."),
                "off",
              );
            } else {
              shell.setStatus(
                issues.length ? t("Suggestions ready") : t("No issues found"),
              );
            }
            break;
          case "error":
            // A stream error ends the run: discard the progressive result so no
            // partial suggestion stays actionable, and detach the request so a
            // late `done` cannot repaint it. The error text stays on screen.
            hadStreamError = true;
            checkActive = false;
            currentRequest = null;
            pendingIssues = [];
            pendingExplanations.clear();
            issues = [];
            issueRanges = new Map();
            closePopover();
            finished = false;
            refresh();
            shell.setStatus(event.message, "off");
            break;
        }
      },
      controller.signal,
    );
  } catch (error) {
    if ((error as Error).name === "AbortError") return;
    if (run !== runToken) return;
    // A failed stream must not leave partial highlights acceptable or a
    // popover stuck on "Explaining…": discard the progressive result first.
    checkActive = false;
    checkContext = null;
    issues = [];
    issueRanges = new Map();
    pendingIssues = [];
    pendingExplanations.clear();
    closePopover();
    finished = false;
    refresh();
    shell.setStatus(`${t("Check failed: ")}${(error as Error).message}`, "off");
  }
}

/** Copy the corrected text: the editor is the accepted/corrected version. */
async function copyCorrectedText(): Promise<void> {
  const text = serialize(editor);
  if (!text.trim()) {
    shell.setStatus(t("Nothing to copy"), "off");
    return;
  }
  try {
    await navigator.clipboard.writeText(text);
    shell.setStatus(t("Copied"));
  } catch {
    shell.setStatus(t("Copy failed"), "off");
  }
}

function markEdited(): void {
  // Manual mode: editing does not re-check. Results stay attached to the text
  // (live ranges follow edits); the user presses Check when ready.
  if (issues.length > 0 && serialize(editor) !== lastCheckedText) {
    shell.setStatus(t("Edited — press Check"), "busy");
  }
}

// ---- rendering -------------------------------------------------------------

function visibleIssues(): Issue[] {
  return issues.filter(
    (issue) => !dismissed.has(signature(issue)) && isKindEnabled(issue.kind),
  );
}

function refresh(): void {
  // An incomplete stream may still change the result set: block Accept while
  // the check runs, while leaving Dismiss available for visible suggestions.
  ac.disabled = checkActive;
  const shown = visibleIssues();
  issueRanges = renderHighlights(editor, shown, activeId ?? undefined);
  nCount.textContent = `(${shown.length})`;
  const words = serialize(editor).trim().split(/\s+/).filter(Boolean).length;
  shell.setCount(`${words} ${t("words")} · ${shown.length} ${t("suggestions")}`);

  il.innerHTML = shown
    .map(
      (issue, index) =>
        `<div class="li" data-i="${index}" role="button" tabindex="0" aria-label="${issueLabel(
          issue,
        )} ${t("suggestion")}"><b>${escapeHtml(issue.original)}</b> → ${escapeHtml(
          issue.replacement,
        )}<small>${issueLabel(issue)}</small></div>`,
    )
    .join("");

  il.querySelectorAll<HTMLElement>(".li").forEach((node) => {
    const open = () => {
      const index = Number(node.dataset.i);
      const issue = shown[index];
      if (issue) showPopoverFor(issue);
    };
    node.addEventListener("click", (event) => {
      event.stopPropagation();
      open();
    });
    node.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        open();
      }
    });
  });
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// ---- popover ---------------------------------------------------------------

function showPopover(): void {
  if (typeof pop.showPopover === "function") {
    if (!pop.matches(":popover-open")) pop.showPopover();
  } else {
    pop.hidden = false;
  }
}

function hidePopover(): void {
  if (typeof pop.hidePopover === "function") {
    if (pop.matches(":popover-open")) pop.hidePopover();
  } else {
    pop.hidden = true;
  }
}

function currentPopoverIssue(): Issue | undefined {
  return (pop as HTMLDivElement & { _issue?: Issue })._issue;
}

/** Clear cached/in-flight detailed explanations when text or results change. */
function resetDetails(): void {
  detailGeneration += 1;
  for (const request of detailRequests.values()) request.controller.abort();
  detailRequests.clear();
  detailCache.clear();
  detailErrors.clear();
  detailExpanded = false;
  pd.hidden = true;
  pd.replaceChildren();
  pop.classList.remove("expanded");
  pmore.setAttribute("aria-expanded", "false");
  pmore.disabled = false;
  pmore.title = t("Explain more");
  pmoretx.textContent = t("Explain more");
}

/** The server's paragraph unit is one line; locate the one containing issue. */
function paragraphForIssue(
  issue: Issue,
): { paragraph: string; startUtf16: number; endUtf16: number } | null {
  const text = serialize(editor);
  const start = Math.max(0, Math.min(issue.utf16.start, text.length));
  const end = Math.max(start, Math.min(issue.utf16.end, text.length));
  const lineStart = start <= 0 ? 0 : text.lastIndexOf("\n", start - 1) + 1;
  let lineEnd = text.indexOf("\n", start);
  if (lineEnd === -1) lineEnd = text.length;
  let paragraph = text.slice(lineStart, lineEnd);
  if (paragraph.endsWith("\r")) paragraph = paragraph.slice(0, -1);
  if (!paragraph.trim()) return null;
  return {
    paragraph,
    startUtf16: start - lineStart,
    endUtf16: Math.min(Math.max(0, end - lineStart), paragraph.length),
  };
}

async function loadDetail(issue: Issue): Promise<void> {
  if (checkActive) return;
  if (detailCache.has(issue.id) || detailRequests.has(issue.id)) {
    detailExpanded = true;
    if (activeId === issue.id) {
      renderDetail(issue);
      positionPopover(issue);
    }
    return;
  }
  if (!issues.some((item) => item.id === issue.id)) return;
  const info = paragraphForIssue(issue);
  if (!info) {
    detailErrors.add(issue.id);
    detailExpanded = true;
    if (activeId === issue.id) {
      renderDetail(issue);
      positionPopover(issue);
    }
    return;
  }
  detailErrors.delete(issue.id);
  detailExpanded = true;
  const meta = resultMeta ?? {
    mode: shell.mode(),
    writing: shell.writing(),
    language: shell.language(),
  };
  const token = detailGeneration;
  const controller = new AbortController();
  detailRequests.set(issue.id, { controller, token });
  if (activeId === issue.id) {
    renderDetail(issue);
    positionPopover(issue);
  }
  try {
    const detail = await explainDetail(
      {
        paragraph: info.paragraph,
        original: issue.original,
        replacement: issue.replacement,
        mode: meta.mode,
        language: meta.writing,
        uiLanguage: shell.language(),
        utf16Start: info.startUtf16,
        utf16End: info.endUtf16,
      },
      controller.signal,
    );
    if (token !== detailGeneration) return;
    detailRequests.delete(issue.id);
    detailCache.set(issue.id, detail);
    if (activeId === issue.id) {
      renderDetail(issue);
      positionPopover(issue);
    }
  } catch (error) {
    if (token !== detailGeneration) return;
    if ((error as Error).name === "AbortError") return;
    detailRequests.delete(issue.id);
    detailErrors.add(issue.id);
    if (activeId === issue.id) {
      renderDetail(issue);
      positionPopover(issue);
    }
  }
}

function renderDetail(issue: Issue): void {
  const cached = detailCache.get(issue.id);
  const loading = detailRequests.has(issue.id);
  const failed = detailErrors.has(issue.id);
  pop.classList.toggle("expanded", detailExpanded);
  pmore.setAttribute("aria-expanded", String(detailExpanded));
  pmore.disabled = checkActive || loading;
  if (!detailExpanded) {
    pd.hidden = true;
    pd.replaceChildren();
    pmoretx.textContent = t("Explain more");
    pmore.title = t("Explain more");
    return;
  }
  pd.hidden = false;
  if (loading) {
    pmoretx.textContent = t("Explaining more…");
    pmore.title = t("Explaining more…");
    pd.textContent = t("Explaining more…");
  } else if (failed) {
    pmoretx.textContent = t("Try again");
    pmore.title = t("Try again");
    pd.textContent = t("Couldn't load the detailed explanation.");
  } else if (cached) {
    pmoretx.textContent = t("Hide explanation");
    pmore.title = t("Hide explanation");
    pd.innerHTML =
      `<div class="pdpair"><s>${escapeHtml(issue.original)}</s> → <span>${escapeHtml(issue.replacement)}</span></div>` +
      `<h5>${escapeHtml(t("Rule or convention"))}</h5><p>${escapeHtml(cached.rule)}</p>` +
      `<h5>${escapeHtml(t("Why this applies here"))}</h5><p>${escapeHtml(cached.why)}</p>`;
  } else {
    detailExpanded = false;
    pop.classList.remove("expanded");
    pmore.setAttribute("aria-expanded", "false");
    pd.hidden = true;
    pd.replaceChildren();
    pmoretx.textContent = t("Explain more");
    pmore.title = t("Explain more");
  }
}

pmore.addEventListener("click", () => {
  const issue = currentPopoverIssue();
  if (!issue || checkActive) return;
  if (detailRequests.has(issue.id)) return;
  if (detailExpanded && !detailErrors.has(issue.id)) {
    detailExpanded = false;
    renderDetail(issue);
    positionPopover(issue);
    return;
  }
  if (detailErrors.has(issue.id)) {
    void loadDetail(issue);
    return;
  }
  void loadDetail(issue);
});

function showPopoverFor(issue: Issue): void {
  const previousId = activeId;
  activeId = issue.id;
  pt.textContent = issueLabel(issue);
  po.textContent = issue.original;
  pf.textContent = issue.replacement;
  pw.textContent = issue.explanation || (finished ? t("Suggested change") : t("Explaining…"));
  (pop as HTMLDivElement & { _issue?: Issue })._issue = issue;
  if (previousId !== issue.id) {
    detailExpanded =
      detailCache.has(issue.id) ||
      detailRequests.has(issue.id) ||
      detailErrors.has(issue.id);
  }
  renderDetail(issue);
  renderHighlights(editor, visibleIssues(), issue.id);
  showPopover();
  positionPopover(issue);
}

function positionPopover(issue: Issue): void {
  const range =
    issueRanges.get(issue.id) ??
    offsetsToRange(editor, issue.utf16.start, issue.utf16.end);
  if (!range) return;
  const rect = range.getBoundingClientRect();
  const width = pop.offsetWidth || 300;
  const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
  const below = rect.bottom + 8;
  const top =
    below + pop.offsetHeight > window.innerHeight - 12
      ? Math.max(12, rect.top - pop.offsetHeight - 8)
      : below;
  pop.style.left = `${left}px`;
  pop.style.top = `${top}px`;
}

function closePopover(): void {
  hidePopover();
  activeId = null;
  // Invalidate the stored issue too, so a stale popover can never be accepted
  // after its check's results have been cleared.
  delete (pop as HTMLDivElement & { _issue?: Issue })._issue;
  renderHighlights(editor, visibleIssues(), undefined);
}

// ---- apply / dismiss -------------------------------------------------------

function replaceRange(issue: Issue, replacement: string): void {
  // Prefer the live range so accept stays correct after the user edits.
  const range =
    issueRanges.get(issue.id) ??
    offsetsToRange(editor, issue.utf16.start, issue.utf16.end);
  if (!range) return;
  range.deleteContents();
  const node = document.createTextNode(replacement);
  range.insertNode(node);
  const caret = document.createRange();
  caret.setStartAfter(node);
  caret.collapse(true);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(caret);
}

ac.addEventListener("click", () => {
  if (checkActive) return;
  const issue = (pop as HTMLDivElement & { _issue?: Issue })._issue;
  if (!issue) return;
  // A stale popover can outlive Clear/New or an empty-text Check. Only accept
  // an issue that is still part of the current result set.
  if (!issues.some((i) => i.id === issue.id)) {
    closePopover();
    return;
  }
  // Record the pre-accept state (text with the error + its highlight) before
  // changing anything, so Undo can restore both.
  history.snapshot();
  resetDetails();
  replaceRange(issue, issue.replacement);
  issues = issues.filter((i) => i.id !== issue.id);
  // Remaining highlights stay attached: the browser adjusted their live ranges
  // after the edit, so recompute the stored offsets from those ranges.
  for (const remaining of issues) {
    const range = issueRanges.get(remaining.id);
    if (range) {
      remaining.utf16 = {
        start: liveOffset(range.startContainer, range.startOffset),
        end: liveOffset(range.endContainer, range.endOffset),
      };
    }
  }
  issueRanges.delete(issue.id);
  // Accepted text is not recheck-needed: without this, accepting the last
  // suggestion would leave lastCheckedText stale and a UI-language refresh
  // would wrongly report "Edited — press Check".
  lastCheckedText = serialize(editor);
  closePopover();
  refresh();
  history.snapshot();
  if (issues.length === 0) shell.setStatus(t("No issues"));
});

el<HTMLButtonElement>("ds").addEventListener("click", () => {
  const issue = (pop as HTMLDivElement & { _issue?: Issue })._issue;
  if (!issue) return;
  dismissed.add(signature(issue));
  resetDetails();
  closePopover();
  refresh();
});

// ---- editor interaction ----------------------------------------------------

/** UTF-16 offset of a live range endpoint, measured from the editor start. */
function liveOffset(container: Node, offset: number): number {
  const pre = document.createRange();
  pre.selectNodeContents(editor);
  try {
    pre.setEnd(container, offset);
  } catch {
    return 0;
  }
  return pre.toString().length;
}

/** The issue covering a caret offset, using live ranges (survives edits). */
function issueAtLive(offset: number): Issue | null {
  let best: Issue | null = null;
  let bestLen = Number.POSITIVE_INFINITY;
  for (const issue of visibleIssues()) {
    const range = issueRanges.get(issue.id);
    const start = range
      ? liveOffset(range.startContainer, range.startOffset)
      : issue.utf16.start;
    const end = range
      ? liveOffset(range.endContainer, range.endOffset)
      : issue.utf16.end;
    if (offset >= start && offset <= end && end - start < bestLen) {
      best = issue;
      bestLen = end - start;
    }
  }
  return best;
}

editor.addEventListener("click", (event) => {
  const offset = offsetAtPoint(editor, event.clientX, event.clientY);
  if (offset === null) return;
  const issue = issueAtLive(offset);
  if (issue) {
    event.stopPropagation();
    showPopoverFor(issue);
  } else {
    closePopover();
  }
});

editor.addEventListener("input", () => {
  // Any edit invalidates a pending check; the user presses Check again.
  cancelPendingCheck();
  resetDetails();
  // Manual mode: never re-check or re-render on typing.
  markEdited();
  history.scheduleSnapshot();
});

editor.addEventListener("paste", (event) => {
  event.preventDefault();
  const text = event.clipboardData?.getData("text/plain") ?? "";
  insertPlainText(text);
});

editor.addEventListener("keydown", (event) => {
  const mod = event.ctrlKey || event.metaKey;
  if (mod && (event.key === "z" || event.key === "Z")) {
    event.preventDefault();
    if (event.shiftKey) history.redo();
    else history.undo();
    return;
  }
  if (mod && (event.key === "y" || event.key === "Y")) {
    event.preventDefault();
    history.redo();
    return;
  }
  // Plain Enter inserts a newline. Ctrl/Cmd+Enter is the Check shortcut
  // (handled by the shell), so it must not also edit the text.
  if (event.key === "Enter" && !mod && !event.isComposing) {
    event.preventDefault();
    insertPlainText("\n");
  }
});

document.addEventListener("click", (event) => {
  if (!(event.target as HTMLElement).closest(".pop") && event.target !== editor) {
    closePopover();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closePopover();
});

// ---- boot ------------------------------------------------------------------

if (!hasHighlightApi()) {
  shell.setStatus(t("This browser lacks the CSS Custom Highlight API"), "off");
}

// Re-render the dynamic surfaces when the UI language changes.
onUiLanguage(() => {
  refresh();
  if (checkActive) {
    shell.setStatus(t("Checking…"), "checking");
  } else if (!aiAvailable) {
    shell.setStatus(t("Add an API key in Settings to check."));
  } else if (lastCheckedText !== "" && serialize(editor) !== lastCheckedText) {
    // Manual edits are pending whether or not earlier suggestions remain.
    shell.setStatus(t("Edited — press Check"), "busy");
  } else if (issues.length) {
    shell.setStatus(t("Suggestions ready"));
  } else {
    shell.setStatus(t("Ready"));
  }
  resetDetails();
  const open = activeId ? issues.find((issue) => issue.id === activeId) : null;
  if (open) showPopoverFor(open);
  else closePopover();
});

void getModels()
  .then((data) => {
    // Capture the pre-resolution model: a user choice made before models
    // loaded must win, and must still cancel through matchesCheckContext.
    const beforeResolution = shell.model();
    shell.setModels(data.models, data.default ?? data.models[0] ?? "no model");
    // A Check started before models resolved captured the placeholder; adopt
    // the resolved model so the context guard does not cancel that check.
    if (
      beforeResolution === MODEL_PLACEHOLDER &&
      checkActive &&
      checkContext &&
      checkContext.model === MODEL_PLACEHOLDER
    ) {
      checkContext.model = shell.model();
    }
  })
  .catch(() => {
    const beforeResolution = shell.model();
    shell.setModel("no model");
    if (
      beforeResolution === MODEL_PLACEHOLDER &&
      checkActive &&
      checkContext &&
      checkContext.model === MODEL_PLACEHOLDER
    ) {
      checkContext.model = shell.model();
    }
  });

void refreshAi();

editor.focus();
refresh();
history.snapshot();
