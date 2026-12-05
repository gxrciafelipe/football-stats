/**
 * Grid sizes the UI offers. The API accepts any size up to 12 × 8; these three are the
 * useful ones: broad thirds, the default, and a fine grid for detailed analysis.
 */
export const GRIDS = [
  { id: '6x3', label: '6 × 3', cols: 6, rows: 3 },
  { id: '6x4', label: '6 × 4', cols: 6, rows: 4 },
  { id: '12x8', label: '12 × 8', cols: 12, rows: 8, wideOnly: true },
];

export const DEFAULT_GRID = '6x4';

/** The grid for an id, falling back to the default for unknown ids. */
export function gridById(id) {
  return GRIDS.find((grid) => grid.id === id) ?? GRIDS.find((grid) => grid.id === DEFAULT_GRID);
}
