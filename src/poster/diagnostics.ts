import { moistureColor } from './moisture-colors.ts';
import { validatePosterSnapshot } from './snapshot.ts';
import type { CellWarning, PosterDiagnostics, PosterSnapshot, WarningKind } from './types.ts';

export function buildPosterDiagnostics(snapshot: Readonly<PosterSnapshot>): PosterDiagnostics {
  validatePosterSnapshot(snapshot);
  const land = new Map<string, CellWarning>(), water = new Map<string, CellWarning>();
  function add(habitat: 'land' | 'water', entity: { id: string; x: number; y: number }, kind: WarningKind) {
    const map = habitat === 'land' ? land : water, key = `${entity.x},${entity.y}`;
    const warning = map.get(key) ?? { habitat, x: entity.x, y: entity.y, kinds: [], affectedIds: [], affectedCount: 0 };
    if (!warning.kinds.includes(kind)) warning.kinds.push(kind);
    if (!warning.affectedIds.includes(entity.id)) warning.affectedIds.push(entity.id);
    warning.affectedCount = warning.affectedIds.length;
    map.set(key, warning);
  }
  for (const plant of snapshot.land?.plants ?? []) {
    if (plant.dry === true) add('land', plant, 'dry');
    if (plant.health < 95) add('land', plant, 'health_low');
  }
  // Seeds and land insects have no dry/health respectively. Never invent those fields.
  for (const entity of [...snapshot.water?.plants ?? [], ...snapshot.water?.fish ?? [], ...snapshot.water?.eggs ?? []]) if (entity.health < 95) add('water', entity, 'health_low');
  const sorted = (map: Map<string, CellWarning>) => [...map.values()].sort((a, b) => a.y - b.y || a.x - b.x);
  const landWarnings = sorted(land), waterWarnings = sorted(water);
  return {
    soilColors: new Map((snapshot.land?.soil ?? []).map(cell => [`${cell.x},${cell.y}`, moistureColor(cell.moisture)])),
    landWarnings, waterWarnings,
    warningCounts: {
      dryCells: landWarnings.filter(w => w.kinds.includes('dry')).length,
      landLowHealthCells: landWarnings.filter(w => w.kinds.includes('health_low')).length,
      waterLowHealthCells: waterWarnings.filter(w => w.kinds.includes('health_low')).length,
    },
  };
}

export function posterIrrigation(snapshot: Readonly<PosterSnapshot>) {
  const schedules = [...snapshot.land?.irrigation ?? []].sort((a, b) => a.y - b.y || a.x - b.x);
  return { entries: schedules.slice(0, 5), omitted: Math.max(0, schedules.length - 5), total: schedules.length };
}
