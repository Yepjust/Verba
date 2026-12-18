export const DEFAULT_LISTEN_SECONDS = 7;
export const DEFAULT_TYPE_SECONDS = 30;

const LISTEN_KEY = "verba.dictation.listen";
const TYPE_KEY = "verba.dictation.type";
const CAPTIONS_KEY = "verba.dictation.captions";

const LISTEN_MIN = 5;
const LISTEN_MAX = 30;
const TYPE_MIN = 5;
const TYPE_MAX = 60;

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

function read(key: string, min: number, max: number, fallback: number): number {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null || raw.trim() === "") return fallback;
    return clamp(raw, min, max, fallback);
  } catch {
    return fallback;
  }
}

function write(key: string, value: number): void {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // Ignore storage failures.
  }
}

export function getDictationDefaults(): { listen: number; type: number } {
  return {
    listen: read(LISTEN_KEY, LISTEN_MIN, LISTEN_MAX, DEFAULT_LISTEN_SECONDS),
    type: read(TYPE_KEY, TYPE_MIN, TYPE_MAX, DEFAULT_TYPE_SECONDS),
  };
}

export function setDictationDefaults(listen: number, type: number): void {
  write(LISTEN_KEY, clamp(listen, LISTEN_MIN, LISTEN_MAX, DEFAULT_LISTEN_SECONDS));
  write(TYPE_KEY, clamp(type, TYPE_MIN, TYPE_MAX, DEFAULT_TYPE_SECONDS));
}

/** YouTube captions are off by default; the choice persists across sessions. */
export function getYouTubeCaptions(): boolean {
  try {
    return localStorage.getItem(CAPTIONS_KEY) === "on";
  } catch {
    return false;
  }
}

export function setYouTubeCaptions(on: boolean): void {
  try {
    localStorage.setItem(CAPTIONS_KEY, on ? "on" : "off");
  } catch {
    // Ignore storage failures.
  }
}
