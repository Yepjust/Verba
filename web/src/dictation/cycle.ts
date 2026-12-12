// Pure auto-pause cycle math shared by the Dictation player. No DOM or media
// access lives here so the timing rules can be tested directly.

export function cycleRangeEnd(
  duration: number,
  rangeEnd: number,
  rangeStart: number,
): number {
  const hasEnd = rangeEnd > rangeStart;
  return hasEnd ? Math.min(rangeEnd, duration) : duration;
}

export function isAtSegmentEnd(
  current: number,
  rangeEnd: number,
  epsilon = 0.05,
): boolean {
  return rangeEnd > 0 && current >= rangeEnd - epsilon;
}

export function chunkBoundary(
  chunkStart: number,
  listenSeconds: number,
  rangeEnd: number,
): number {
  return Math.min(chunkStart + listenSeconds, rangeEnd);
}

export function resolveChunkStart(
  chunkStart: number,
  current: number,
  anchorGuardUntil: number,
  now: number,
): number {
  return current < chunkStart - 1 && now >= anchorGuardUntil ? current : chunkStart;
}

export function typingRemainingMs(deadline: number, now: number): number {
  return Math.max(0, deadline - now);
}

export function typingRatio(remaining: number, total: number): number {
  return total > 0 ? Math.max(0, Math.min(1, remaining / total)) : 0;
}

export function typingOutcome(input: {
  current: number;
  rangeEnd: number;
  rangeStart: number;
  loop: boolean;
}): { atEnd: boolean; wrap: boolean; start: number } {
  const atEnd = isAtSegmentEnd(input.current, input.rangeEnd);
  return { atEnd, wrap: atEnd && input.loop, start: input.rangeStart };
}
