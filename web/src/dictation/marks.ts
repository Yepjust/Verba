import type { Mismatch, MismatchKind } from "../types";

const KIND_CLASS: Record<MismatchKind, string> = {
  missing: "miss",
  extra: "extra",
  wrong_word: "wrong",
  accent: "accent",
  case: "case",
  punctuation: "punct",
};

// Priority for choosing the class when several mismatches share a span.
const KIND_PRIORITY: MismatchKind[] = [
  "wrong_word",
  "missing",
  "extra",
  "accent",
  "case",
  "punctuation",
];

export interface MarkLabels {
  kind(kind: MismatchKind): string;
  missing: string;
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function buildMarkedHtml(
  typed: string,
  mismatches: Mismatch[],
  labels: MarkLabels,
): string {
  const byKey = new Map<string, number[]>();
  mismatches.forEach((mismatch, index) => {
    const key = mismatch.typed_span
      ? `t:${mismatch.typed_span.start}:${mismatch.typed_span.end}`
      : `m:${mismatch.typed_anchor ?? 0}`;
    const list = byKey.get(key) ?? [];
    list.push(index);
    byKey.set(key, list);
  });

  const groups = [...byKey.entries()]
    .map(([key, indices]) => {
      const [tag, startStr, endStr] = key.split(":");
      const start = Number(startStr);
      const end = tag === "t" ? Number(endStr) : start;
      return { start, end, missing: tag === "m", indices };
    })
    .sort((a, b) => a.start - b.start || a.end - b.end);

  let html = "";
  let position = 0;
  groups.forEach((group) => {
    if (group.start > position) {
      html += escapeHtml(typed.slice(position, group.start));
    }
    if (group.missing) {
      html += `<span class="mk miss" title="${labels.missing}">＋</span>`;
    } else {
      const kinds = group.indices.map((i) => mismatches[i].kind);
      const primary =
        KIND_PRIORITY.find((k) => kinds.includes(k)) ?? "wrong_word";
      const text = typed.slice(group.start, group.end);
      html += `<span class="mk ${KIND_CLASS[primary]}" title="${labels.kind(primary)}">${escapeHtml(text)}</span>`;
      position = group.end;
    }
  });
  if (position < typed.length) {
    html += escapeHtml(typed.slice(position));
  }
  return html;
}

export function buildTargetHtml(target: string, mismatches: Mismatch[]): string {
  const spans: { start: number; end: number }[] = [];
  for (const mismatch of mismatches) {
    if (mismatch.kind === "missing" && mismatch.target_span) {
      spans.push(mismatch.target_span);
    }
  }
  spans.sort((a, b) => a.start - b.start || a.end - b.end);

  let html = "";
  let cursor = 0;
  for (const span of spans) {
    const start = Math.max(cursor, Math.min(span.start, target.length));
    const end = Math.max(start, Math.min(span.end, target.length));
    if (end <= start) continue;
    html += escapeHtml(target.slice(cursor, start));
    html += `<span class="mk miss">${escapeHtml(target.slice(start, end))}</span>`;
    cursor = end;
  }
  if (cursor < target.length) {
    html += escapeHtml(target.slice(cursor));
  }
  return html;
}
