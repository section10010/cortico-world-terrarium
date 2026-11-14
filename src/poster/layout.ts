export const POSTER_LAYOUT = {
  width: 1920, height: 1080, margin: 48, columnWidth: 896, gap: 32,
  scene: { x: 144, y: 148, width: 608, height: 380 },
  grid: { x: 56, y: 594, edge: 336 },
  footerY: 976,
} as const;

export function columnX(habitat: 'land' | 'water'): number { return POSTER_LAYOUT.margin + (habitat === 'water' ? POSTER_LAYOUT.columnWidth + POSTER_LAYOUT.gap : 0); }
export function gridGeometry(habitat: 'land' | 'water', size: number) {
  if (![5, 6, 7, 8].includes(size)) throw new RangeError('Unsupported habitat size');
  return { x: columnX(habitat) + POSTER_LAYOUT.grid.x, y: POSTER_LAYOUT.grid.y, edge: POSTER_LAYOUT.grid.edge, cell: POSTER_LAYOUT.grid.edge / size, size };
}
