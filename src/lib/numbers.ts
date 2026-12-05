/** Keeps a value inside a range. Sliders use it so tool inputs cannot push the UI out of bounds. */
export function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.min(Math.max(value, min), max);
}
