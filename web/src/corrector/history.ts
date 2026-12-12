import type { Issue } from "../types";

export interface HistoryEntry {
  html: string;
  issues: Issue[];
}

export function cloneIssues(list: Issue[]): Issue[] {
  return list.map((issue) => ({
    ...issue,
    utf16: { ...issue.utf16 },
  }));
}

export interface HistoryOptions {
  getHtml(): string;
  getIssues(): Issue[];
  syncOffsets(): void;
  onApply(entry: HistoryEntry | undefined): void;
  delayMs?: number; // default 400
  schedule?(fn: () => void, ms: number): number; // default globalThis.setTimeout
  cancel?(id: number): void; // default globalThis.clearTimeout
}

export function createHistory(opts: HistoryOptions): {
  snapshot(): void;
  scheduleSnapshot(): void;
  undo(): boolean;
  redo(): boolean;
  /** Discard all entries and restart from the current (usually empty) state. */
  reset(): void;
} {
  const entries: HistoryEntry[] = [];
  let index = -1;
  let timer: number | undefined;
  const delayMs = opts.delayMs ?? 400;
  const schedule = opts.schedule ?? ((fn, ms) => globalThis.setTimeout(fn, ms));
  const cancel = opts.cancel ?? ((id) => globalThis.clearTimeout(id));

  function snapshot(): void {
    opts.syncOffsets();
    const html = opts.getHtml();
    if (index >= 0 && entries[index].html === html) {
      // Same text: keep the issue state current without adding a duplicate step.
      entries[index].issues = cloneIssues(opts.getIssues());
      return;
    }
    entries.splice(index + 1);
    entries.push({ html, issues: cloneIssues(opts.getIssues()) });
    index = entries.length - 1;
  }

  function scheduleSnapshot(): void {
    if (timer !== undefined) cancel(timer);
    timer = schedule(snapshot, delayMs);
  }

  function undo(): boolean {
    if (index > 0) {
      index -= 1;
      opts.onApply(entries[index]);
      return true;
    }
    return false;
  }

  function redo(): boolean {
    if (index < entries.length - 1) {
      index += 1;
      opts.onApply(entries[index]);
      return true;
    }
    return false;
  }

  function reset(): void {
    if (timer !== undefined) {
      cancel(timer);
      timer = undefined;
    }
    entries.length = 0;
    entries.push({ html: "", issues: [] });
    index = 0;
  }

  return { snapshot, scheduleSnapshot, undo, redo, reset };
}
