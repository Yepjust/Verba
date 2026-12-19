import type {
  Attempt,
  ClientEvent,
  DetailedExplanation,
  HealthResponse,
  Language,
  Mode,
  ModeOptions,
  ModelsResponse,
  SettingsView,
  Strictness,
} from "./types";

/**
 * API base. Empty means same-origin (web). A desktop shell can set
 * `window.VERBA_API_BASE` to point at the embedded backend.
 */
function base(): string {
  const injected = (window as unknown as { VERBA_API_BASE?: string })
    .VERBA_API_BASE;
  if (typeof injected === "string") return injected.replace(/\/$/, "");
  return "";
}

function url(path: string): string {
  return `${base()}${path}`;
}

/** Stream a check. EventSource cannot POST, so we read the SSE body with fetch. */
export async function check(
  text: string,
  mode: Mode,
  options: ModeOptions,
  language: Language,
  uiLanguageLang: Language,
  onEvent: (ev: ClientEvent) => void,
  signal: AbortSignal,
): Promise<void> {
  await streamSse(
    url("/api/check"),
    {
      text,
      mode,
      options,
      language,
      ui_language: uiLanguageLang,
    },
    (payload) => onEvent(JSON.parse(payload) as ClientEvent),
    signal,
  );
}

/** Request a deeper explanation of one correction; only called on demand. */
export async function explainDetail(
  input: {
    paragraph: string;
    original: string;
    replacement: string;
    mode: Mode;
    language: Language;
    uiLanguage: Language;
    utf16Start?: number;
    utf16End?: number;
  },
  signal?: AbortSignal,
): Promise<DetailedExplanation> {
  const resp = await fetch(url("/api/explain"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      paragraph: input.paragraph,
      original: input.original,
      replacement: input.replacement,
      mode: input.mode,
      language: input.language,
      ui_language: input.uiLanguage,
      utf16_start: input.utf16Start,
      utf16_end: input.utf16End,
    }),
    signal,
  });
  if (!resp.ok) throw new Error(`explain failed: ${resp.status}`);
  const data = (await resp.json()) as Partial<DetailedExplanation> | null;
  if (
    !data ||
    typeof data.rule !== "string" ||
    typeof data.why !== "string" ||
    !data.rule.trim() ||
    !data.why.trim()
  ) {
    throw new Error("invalid detailed explanation response");
  }
  return { rule: data.rule, why: data.why };
}

export async function getHealth(): Promise<HealthResponse> {
  const resp = await fetch(url("/api/health"));
  if (!resp.ok) throw new Error(`health failed: ${resp.status}`);
  return (await resp.json()) as HealthResponse;
}

export async function dictationScore(
  target: string,
  typed: string,
  strictness: Strictness,
  maxScore: number,
): Promise<Attempt> {
  const resp = await fetch(url("/api/dictation/score"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      target,
      typed,
      strictness,
      max_score: maxScore,
    }),
  });
  if (!resp.ok) throw new Error(`score failed: ${resp.status}`);
  return (await resp.json()) as Attempt;
}

/** Ask the server for the video's original-language caption code. */
export async function getYouTubeOriginalLanguage(
  videoId: string,
): Promise<string | null> {
  const resp = await fetch(
    url(`/api/youtube/language?id=${encodeURIComponent(videoId)}`),
  );
  if (!resp.ok) return null;
  const data = (await resp.json()) as { language?: unknown } | null;
  const language = data?.language;
  if (typeof language !== "string") return null;
  const code = language.trim().toLowerCase();
  return code || null;
}

export async function getModels(): Promise<ModelsResponse> {
  const resp = await fetch(url("/api/models"));
  if (!resp.ok) throw new Error(`models failed: ${resp.status}`);
  return (await resp.json()) as ModelsResponse;
}

export async function getSettings(): Promise<SettingsView> {
  const resp = await fetch(url("/api/settings"));
  if (!resp.ok) throw new Error(`settings failed: ${resp.status}`);
  return (await resp.json()) as SettingsView;
}

export async function putSettings(update: {
  api_key?: string;
  model?: string;
  base_url?: string;
}): Promise<SettingsView> {
  const resp = await fetch(url("/api/settings"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(update),
  });
  if (!resp.ok) throw new Error(`settings failed: ${resp.status}`);
  return (await resp.json()) as SettingsView;
}

/** Read an SSE POST response line by line. */
async function streamSse(
  endpoint: string,
  body: unknown,
  onPayload: (payload: string) => void,
  signal: AbortSignal,
): Promise<void> {
  const resp = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!resp.ok || !resp.body) throw new Error(`request failed: ${resp.status}`);

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let newline: number;
    while ((newline = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (payload) onPayload(payload);
    }
  }
}
