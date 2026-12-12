import { afterEach, describe, expect, it, vi } from "vitest";
import { cloneIssues, createHistory } from "./history";
import type { HistoryEntry } from "./history";
import type { Issue } from "../types";

function issue(id: string, start = 0): Issue {
  return {
    id,
    utf16: { start, end: start + 1 },
    kind: "grammar",
    original: "a",
    replacement: "b",
  };
}

function harness(): {
  state: { html: string; issues: Issue[] };
  applied: (HistoryEntry | undefined)[];
  history: ReturnType<typeof createHistory>;
  syncs: () => number;
} {
  const state = { html: "", issues: [] as Issue[] };
  const applied: (HistoryEntry | undefined)[] = [];
  let syncs = 0;
  const history = createHistory({
    getHtml: () => state.html,
    getIssues: () => state.issues,
    syncOffsets: () => {
      syncs += 1;
    },
    onApply: (entry) => applied.push(entry),
  });
  return { state, applied, history, syncs: () => syncs };
}

describe("snapshot", () => {
  it("deduplicates identical html but refreshes its issues", () => {
    const h = harness();
    h.state.html = "<p>one</p>";
    h.state.issues = [issue("a")];
    h.history.snapshot();
    h.state.issues = [issue("b", 5)];
    h.history.snapshot();

    expect(h.syncs()).toBe(2);

    // Only one entry exists, so undo is a no-op.
    expect(h.history.undo()).toBe(false);

    // The deduplicated entry carries the latest issue state.
    h.state.html = "<p>two</p>";
    h.history.snapshot();
    expect(h.history.undo()).toBe(true);
    expect(h.applied.at(-1)?.issues.map((i) => i.id)).toEqual(["b"]);
  });

  it("truncates redo entries after undo and a new snapshot", () => {
    const h = harness();
    for (const html of ["one", "two", "three"]) {
      h.state.html = html;
      h.history.snapshot();
    }

    h.history.undo(); // now at "two"
    h.state.html = "two-plus";
    h.history.snapshot();

    expect(h.history.redo()).toBe(false);
    expect(h.history.undo()).toBe(true);
    expect(h.applied.at(-1)?.html).toBe("two");
  });
});

describe("undo and redo", () => {
  it("walks back and forward through snapshots", () => {
    const h = harness();
    for (const html of ["one", "two", "three"]) {
      h.state.html = html;
      h.history.snapshot();
    }

    expect(h.history.undo()).toBe(true);
    expect(h.applied.at(-1)?.html).toBe("two");
    expect(h.history.undo()).toBe(true);
    expect(h.applied.at(-1)?.html).toBe("one");
    expect(h.history.undo()).toBe(false);

    expect(h.history.redo()).toBe(true);
    expect(h.applied.at(-1)?.html).toBe("two");
    expect(h.history.redo()).toBe(true);
    expect(h.applied.at(-1)?.html).toBe("three");
    expect(h.history.redo()).toBe(false);
  });

  it("reset discards entries and disables undo", () => {
    const h = harness();
    h.state.html = "one";
    h.history.snapshot();
    h.state.html = "two";
    h.history.snapshot();

    h.history.reset();

    expect(h.history.undo()).toBe(false);
    expect(h.history.redo()).toBe(false);
  });
});

describe("cloneIssues", () => {
  it("deep-copies each issue and its utf16 range", () => {
    const original: Issue[] = [issue("a", 3)];
    const copy = cloneIssues(original);

    expect(copy).toEqual(original);
    expect(copy).not.toBe(original);
    expect(copy[0]).not.toBe(original[0]);
    expect(copy[0].utf16).not.toBe(original[0].utf16);

    copy[0].utf16.start = 99;
    expect(original[0].utf16.start).toBe(3);
  });
});

describe("scheduleSnapshot", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("debounces snapshots using the default delay", () => {
    vi.useFakeTimers();
    const h = harness();
    h.state.html = "one";
    h.history.scheduleSnapshot();

    expect(h.syncs()).toBe(0);
    vi.advanceTimersByTime(399);
    expect(h.syncs()).toBe(0);
    vi.advanceTimersByTime(1);
    expect(h.syncs()).toBe(1);

    // A second schedule replaces the pending timer rather than stacking.
    h.state.html = "two";
    h.history.scheduleSnapshot();
    h.state.html = "three";
    h.history.scheduleSnapshot();
    vi.advanceTimersByTime(400);
    expect(h.syncs()).toBe(2);
  });
});
