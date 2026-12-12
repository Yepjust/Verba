export function clampSeconds(
  value: number,
  min: number,
  max: number,
  fallback: number,
): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function stepSeconds(
  value: number,
  step: number,
  min: number,
  max: number,
): number {
  return Math.min(max, Math.max(min, Math.round(value + step)));
}
