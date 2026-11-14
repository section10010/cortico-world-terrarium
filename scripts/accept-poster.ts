/** Read-only acceptance against a coherent pair of actual saved World states. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { capacity } from '../src/progression.ts';
import { createPosterSnapshot } from '../src/poster/snapshot.ts';
import { buildPosterDiagnostics, posterIrrigation } from '../src/poster/diagnostics.ts';
import { moistureColor } from '../src/poster/moisture-colors.ts';
import { gridGeometry } from '../src/poster/layout.ts';
import { renderPoster } from '../src/poster/export.ts';
import { posterOutcome } from '../src/poster/tool.ts';
import type { AquariumState } from '../src/aquarium.ts';
import type { TerrariumState } from '../src/state.ts';

const { values } = parseArgs({ options: { dataDir: { type: 'string' }, outDir: { type: 'string' }, timezone: { type: 'string', default: 'Asia/Hong_Kong' } } });
if (!values.dataDir || !values.outDir) throw new Error('Usage: tsx scripts/accept-poster.ts --dataDir <terrarium directory> --outDir <local evidence directory> [--timezone Asia/Hong_Kong]');
const dataDir = resolve(values.dataDir), outDir = resolve(values.outDir);
const landPath = join(dataDir, 'land/state.json'), waterPath = join(dataDir, 'water/state.json');
const capturedAtMs = Date.now();
const [landBytes, waterBytes] = await Promise.all([readFile(landPath), readFile(waterPath)]);
const land: TerrariumState = JSON.parse(landBytes.toString()), water: AquariumState = JSON.parse(waterBytes.toString());
assert.equal(land.updatedAtMs, water.updatedAtMs, 'Saved habitats must come from the same settlement');
assert.equal(capacity(land).size, 7, 'Real land habitat must be 7×7'); assert.equal(capacity(water).size, 6, 'Real water habitat must be 6×6');
assert.equal(land.soil.length, 49);
// Re-read only to reject a concurrently replaced file, never to mix two capture windows.
const [landAgain, waterAgain] = await Promise.all([readFile(landPath), readFile(waterPath)]);
assert.deepEqual(landAgain, landBytes, 'Land changed during capture; retry'); assert.deepEqual(waterAgain, waterBytes, 'Water changed during capture; retry');
const snapshot = createPosterSnapshot(land, water, capturedAtMs, values.timezone!);
const expectedDry = land.plants.filter(p => p.dry === true);
const expectedLandHealth = land.plants.filter(p => p.health < 95);
const expectedWaterHealth = [...water.plants, ...water.fish, ...water.eggs ?? []].filter(p => p.health < 95);
const keys = (entities: Array<{ x: number; y: number }>) => [...new Set(entities.map(p => `${p.x},${p.y}`))].sort();
const expectedCounts = { dryCells: keys(expectedDry).length, landLowHealthCells: keys(expectedLandHealth).length, waterLowHealthCells: keys(expectedWaterHealth).length };
const diagnostics = buildPosterDiagnostics(snapshot);
assert.deepEqual(diagnostics.landWarnings.filter(w => w.kinds.includes('dry')).map(w => `${w.x},${w.y}`).sort(), keys(expectedDry));
assert.deepEqual(diagnostics.landWarnings.filter(w => w.kinds.includes('health_low')).map(w => `${w.x},${w.y}`).sort(), keys(expectedLandHealth));
assert.deepEqual(diagnostics.waterWarnings.map(w => `${w.x},${w.y}`).sort(), keys(expectedWaterHealth));
assert.deepEqual(diagnostics.warningCounts, expectedCounts);
for (const [habitat, warnings] of [['land', diagnostics.landWarnings], ['water', diagnostics.waterWarnings]] as const) {
  const expected = habitat === 'land' ? [...expectedDry, ...expectedLandHealth] : expectedWaterHealth;
  for (const warning of warnings) assert.deepEqual(warning.affectedIds.slice().sort(), [...new Set(expected.filter(p => p.x === warning.x && p.y === warning.y).map(p => p.id))].sort());
}
const result = await renderPoster(snapshot), receipt = posterOutcome(result), metadata = JSON.parse(receipt.text);
assert.deepEqual(metadata.warningCounts, expectedCounts); assert.equal(result.savedPath, undefined); assert.equal(receipt.blobs!.length, 1);
const image = await loadImage(Buffer.from(result.bytes)), canvas = createCanvas(1920, 1080), g = canvas.getContext('2d');
assert.deepEqual([image.width, image.height], [1920, 1080]); g.drawImage(image, 0, 0);
let colorChecks = 0, iconChecks = 0;
for (const habitat of ['land', 'water'] as const) {
  const geometry = gridGeometry(habitat, capacity(snapshot[habitat]!).size);
  for (let y = 0; y < geometry.size; y++) for (let x = 0; x < geometry.size; x++) {
    const color = habitat === 'land' ? moistureColor(land.soil.find(c => c.x === x && c.y === y)!.moisture) : '#D1E6E8';
    const rgba = [...g.getImageData(Math.floor(geometry.x + x * geometry.cell + 5), Math.floor(geometry.y + (y + 1) * geometry.cell - 8), 1, 1).data];
    assert.deepEqual(rgba, [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)).concat(255), `${habitat} (${x},${y}) background`); colorChecks++;
    // Inspect both expected and absent corners, independently derived from the raw saved data.
    const cornerWarnings = [
      { kind: 'dry', expected: habitat === 'land' && expectedDry.some(p => p.x === x && p.y === y), cx: geometry.x + x * geometry.cell + 13, rgb: [20, 122, 171] },
      { kind: 'health_low', expected: (habitat === 'land' ? expectedLandHealth : expectedWaterHealth).some(p => p.x === x && p.y === y), cx: geometry.x + (x + 1) * geometry.cell - 13, rgb: [189, 62, 99] },
    ];
    for (const corner of cornerWarnings) {
      const pixels = g.getImageData(Math.floor(corner.cx - 9), Math.floor(geometry.y + y * geometry.cell + 4), 18, 18).data;
      let colored = 0;
      for (let i = 0; i < pixels.length; i += 4) if (corner.rgb.every((channel, c) => Math.abs(pixels[i + c] - channel) < 8)) colored++;
      assert.equal(colored >= 6, corner.expected, `${habitat} (${x},${y}) ${corner.kind} marker`); iconChecks++;
    }
  }
}
const schedules = posterIrrigation(snapshot), expectedSchedules = [...land.irrigation ?? []].sort((a, b) => a.y - b.y || a.x - b.x);
assert.deepEqual(schedules.entries, expectedSchedules.slice(0, 5)); assert.equal(schedules.omitted, Math.max(0, expectedSchedules.length - 5));
const landCells = land.soil.slice().sort((a, b) => a.y - b.y || a.x - b.x).map(c => ({ x: c.x, y: c.y, moisture: c.moisture, display: Math.round(c.moisture), plants: land.plants.filter(p => p.x === c.x && p.y === c.y).map(p => ({ id: p.id, dry: p.dry, health: p.health })), dry: expectedDry.some(p => p.x === c.x && p.y === c.y), healthLow: expectedLandHealth.some(p => p.x === c.x && p.y === c.y) }));
const waterCells = Array.from({ length: 36 }, (_, i) => { const x = i % 6, y = Math.floor(i / 6); return { x, y, residents: [...water.plants, ...water.fish, ...water.eggs ?? []].filter(p => p.x === x && p.y === y).map(p => ({ id: p.id, species: p.species, health: p.health })), healthLow: expectedWaterHealth.some(p => p.x === x && p.y === y) }; });
await mkdir(outDir, { recursive: true });
await writeFile(join(outDir, 'terrarium-dual-real.png'), result.bytes);
await writeFile(join(outDir, 'poster-cell-audit.json'), JSON.stringify({ landCells, waterCells, irrigation: expectedSchedules, warningCounts: expectedCounts }, null, 2));
await writeFile(join(outDir, 'poster-receipt.json'), receipt.text);
const sha256 = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
const report = { capturedAt: result.capturedAt, timezone: snapshot.timezone, phase: snapshot.phase, source: 'Read-only local World saves, one settlement; no simulation on a copy', sourceUpdatedAt: new Date(land.updatedAtMs).toISOString(), sourceHashes: { land: sha256(landBytes), water: sha256(waterBytes) }, sizes: { land: 7, water: 6 }, checked: { cells: colorChecks, warningCorners: iconChecks }, warningCounts: expectedCounts, irrigation: { total: schedules.total, shown: schedules.entries.length, omitted: schedules.omitted }, automated: 'PASS', visual: 'NOT_RUN', width: result.width, height: result.height, fontWarnings: result.warnings };
await writeFile(join(outDir, 'poster-acceptance.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
