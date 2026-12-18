import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getDictationDefaults,
  getYouTubeCaptions,
  setDictationDefaults,
  setYouTubeCaptions,
} from "./dictationDefaults";

const store = new Map<string, string>();

beforeEach(() => {
  store.clear();
  vi.stubGlobal("localStorage", {
    getItem: (key: string): string | null => store.get(key) ?? null,
    setItem: (key: string, value: string): void => {
      store.set(key, String(value));
    },
    removeItem: (key: string): void => {
      store.delete(key);
    },
    clear: (): void => {
      store.clear();
    },
    key: (index: number): string | null => [...store.keys()][index] ?? null,
    get length(): number {
      return store.size;
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  store.clear();
});

describe("dictation defaults", () => {
  it("uses 7 seconds listening and 30 seconds typing when empty", () => {
    expect(getDictationDefaults()).toEqual({ listen: 7, type: 30 });
  });

  it("round-trips saved values", () => {
    setDictationDefaults(15, 45);
    expect(getDictationDefaults()).toEqual({ listen: 15, type: 45 });
  });

  it("clamps out-of-range values", () => {
    setDictationDefaults(1, 999);
    expect(getDictationDefaults()).toEqual({ listen: 5, type: 60 });
  });

  it("keeps YouTube captions off by default and persists the choice", () => {
    expect(getYouTubeCaptions()).toBe(false);
    setYouTubeCaptions(true);
    expect(getYouTubeCaptions()).toBe(true);
    setYouTubeCaptions(false);
    expect(getYouTubeCaptions()).toBe(false);
  });
});
