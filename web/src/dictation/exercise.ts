import type { SourceKind } from "../media";
import type { Attempt, Strictness } from "../types";

export interface Exercise {
  name: string;
  target: string;
  confirmed: boolean;
  typed: string;
  strictness: Strictness;
  maxScore: number;
  attempts: Attempt[];
  auto: boolean;
  listenSeconds: number;
  typeSeconds: number;
  sourceKind: SourceKind;
  sourceValue: string;
  sourceName: string;
  sourceUrl: string;
  sourceIsVideo: boolean;
  start: string;
  end: string;
}

export function createExercise(
  name: string,
  listenSeconds: number,
  typeSeconds: number,
): Exercise {
  return {
    name,
    target: "",
    confirmed: false,
    typed: "",
    strictness: "strict",
    maxScore: 100,
    attempts: [],
    auto: false,
    listenSeconds,
    typeSeconds,
    sourceKind: "youtube",
    sourceValue: "",
    sourceName: "",
    sourceUrl: "",
    sourceIsVideo: false,
    start: "00:00",
    end: "00:00",
  };
}
