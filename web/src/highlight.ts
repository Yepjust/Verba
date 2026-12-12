import type { Issue } from "./types";

/**
 * Offsets are UTF-16 code units, matching `String#length` and text node
 * `data.length`. These helpers convert between offsets and DOM ranges, and
 * render highlights with the CSS Custom Highlight API.
 */

interface HighlightRegistry {
  clear(): void;
  set(name: string, highlight: Highlight): void;
}

interface HighlightCtor {
  new (...ranges: Range[]): Highlight;
}

function highlightApi():
  | { registry: HighlightRegistry; ctor: HighlightCtor }
  | null {
  const css = (window as unknown as { CSS?: { highlights?: HighlightRegistry } })
    .CSS;
  const ctor = (window as unknown as { Highlight?: HighlightCtor }).Highlight;
  if (css?.highlights && ctor) {
    return { registry: css.highlights, ctor };
  }
  return null;
}

export function hasHighlightApi(): boolean {
  return highlightApi() !== null;
}

/**
 * Plain text of an editor root. The editor is kept free of structural elements
 * (pasting and Enter insert text only), so this equals the concatenation of its
 * text nodes and offsets line up with `offsetAtPoint`.
 */
export function serialize(root: HTMLElement): string {
  let out = "";
  root.childNodes.forEach((node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      out += node.nodeValue ?? "";
    } else if (node instanceof HTMLElement && node.tagName === "BR") {
      out += "\n";
    } else {
      out += node.textContent ?? "";
    }
  });
  return out;
}

/** Debug: id -> ranges, so tests/inspection can see what was registered. */
export const lastRendered = new Map<string, Range[]>();

export function offsetsToRange(
  root: HTMLElement,
  start: number,
  end: number,
): Range | null {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let acc = 0;
  let startNode: Text | null = null;
  let startOffset = 0;
  let endNode: Text | null = null;
  let endOffset = 0;
  let last: Text | null = null;

  let node = walker.nextNode() as Text | null;
  while (node) {
    last = node;
    const length = node.data.length;
    const next = acc + length;
    if (!startNode && start <= next) {
      startNode = node;
      startOffset = start - acc;
    }
    if (!endNode && end <= next) {
      endNode = node;
      endOffset = end - acc;
    }
    acc = next;
    node = walker.nextNode() as Text | null;
  }

  if (!startNode) {
    if (!last) return null;
    startNode = last;
    startOffset = last.data.length;
  }
  if (!endNode) {
    endNode = startNode;
    endOffset = startNode.data.length;
  }

  const range = document.createRange();
  range.setStart(startNode, clamp(startOffset, startNode.data.length));
  range.setEnd(endNode, clamp(endOffset, endNode.data.length));
  return range;
}

function clamp(value: number, max: number): number {
  return Math.max(0, Math.min(value, max));
}

/** Render all issues, grouped by kind, plus the active issue on top. Returns
 * the live DOM Range for each issue so callers can hit-test and replace text
 * correctly even after the user edits (ranges follow the text). */
export function renderHighlights(
  root: HTMLElement,
  issues: Issue[],
  activeId?: string,
): Map<string, Range> {
  const ranges = new Map<string, Range>();
  const api = highlightApi();
  lastRendered.clear();
  if (!api) return ranges;

  api.registry.clear();
  const byKind = new Map<string, Range[]>();
  let activeRange: Range | null = null;

  for (const issue of issues) {
    const range = offsetsToRange(
      root,
      issue.utf16.start,
      issue.utf16.end,
    );
    if (!range) continue;
    ranges.set(issue.id, range);
    if (activeId && issue.id === activeId) {
      activeRange = range;
    }
    const list = byKind.get(issue.kind) ?? [];
    list.push(range);
    byKind.set(issue.kind, list);
  }

  for (const [kind, list] of byKind) {
    const name = `verba-${kind}`;
    api.registry.set(name, new api.ctor(...list));
    lastRendered.set(name, list);
  }

  if (activeRange) {
    api.registry.set("verba-active", new api.ctor(activeRange));
  }

  return ranges;
}

/** UTF-16 offset of the caret at a point, or null. */
export function offsetAtPoint(
  root: HTMLElement,
  x: number,
  y: number,
): number | null {
  let caret: Range | null = null;

  const doc = document as Document & {
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
    caretPositionFromPoint?: (
      x: number,
      y: number,
    ) => { offsetNode: Node; offset: number } | null;
  };

  if (doc.caretRangeFromPoint) {
    caret = doc.caretRangeFromPoint(x, y);
  } else if (doc.caretPositionFromPoint) {
    const pos = doc.caretPositionFromPoint(x, y);
    if (pos) {
      caret = document.createRange();
      caret.setStart(pos.offsetNode, pos.offset);
      caret.collapse(true);
    }
  }
  if (!caret) return null;

  const pre = document.createRange();
  pre.selectNodeContents(root);
  pre.setEnd(caret.startContainer, caret.startOffset);
  return pre.toString().length;
}

/** The issue whose span contains `offset`, preferring the shortest span. */
export function issueAt(issues: Issue[], offset: number): Issue | null {
  let best: Issue | null = null;
  for (const issue of issues) {
    if (offset >= issue.utf16.start && offset <= issue.utf16.end) {
      if (!best || issue.utf16.end - issue.utf16.start < best.utf16.end - best.utf16.start) {
        best = issue;
      }
    }
  }
  return best;
}
