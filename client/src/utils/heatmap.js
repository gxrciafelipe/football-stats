/**
 * Heatmap colour scale. Each zone is tinted with the same warm colour; how strongly
 * depends on its share of the busiest zone's total, so the busiest zone is the most
 * intense and an empty zone stays plain grass.
 *
 * Opacity runs from MIN_ALPHA (a little activity) to MAX_ALPHA (the busiest zone).
 * Text never sits directly on the tint (names and counts have dark chips), so contrast
 * stays above WCAG AA whatever the shade.
 */
export const HEAT_RGB = '255, 112, 67';
export const MIN_ALPHA = 0.08;
export const MAX_ALPHA = 0.65;

/** 0..1 intensity of a zone relative to the busiest one. */
export function heatLevel(total, maxTotal) {
  if (!maxTotal || total <= 0) return 0;
  return Math.min(total / maxTotal, 1);
}

/** CSS background for a zone, or undefined for an empty zone. */
export function heatColour(total, maxTotal) {
  const level = heatLevel(total, maxTotal);
  if (level === 0) return undefined;
  const alpha = MIN_ALPHA + (MAX_ALPHA - MIN_ALPHA) * level;
  return `rgba(${HEAT_RGB}, ${alpha.toFixed(3)})`;
}
