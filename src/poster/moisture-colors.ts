export const MOISTURE_STOPS = [
  [0, '#EBD5AB'], [15, '#D8B984'], [30, '#BD985F'], [45, '#9D7F4F'],
  [60, '#7C6A48'], [80, '#5C5F4B'], [100, '#455651'],
] as const;

/** Absolute soil moisture, independent of species, dry flags and daylight. */
export function moistureColor(moisture: number): string {
  if (!Number.isFinite(moisture) || moisture < 0 || moisture > 100) throw new RangeError('Soil moisture must be finite and within 0..100');
  const m = Math.max(0, Math.min(100, moisture));
  const upper = MOISTURE_STOPS.findIndex(([stop]) => stop >= m);
  if (upper === 0) return MOISTURE_STOPS[0][1];
  const [lo, a] = MOISTURE_STOPS[upper - 1], [hi, b] = MOISTURE_STOPS[upper];
  const t = (m - lo) / (hi - lo);
  return '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('').toUpperCase();
}
