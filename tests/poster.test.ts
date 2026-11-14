import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createCanvas, loadImage, type Canvas } from '@napi-rs/canvas';
import { afterEach, expect, it, vi } from 'vitest';
import type { ToolCallContext, ToolOutcome, WorldHost } from 'cortico/core/types.ts';
import { newState, saveState, sow, phase } from '../src/state.ts';
import { newAquarium, stockFish } from '../src/aquarium.ts';
import { capacity, observeProgress, upgradeHabitat } from '../src/progression.ts';
import { createPosterSnapshot } from '../src/poster/snapshot.ts';
import { posterOutcome } from '../src/poster/tool.ts';
import { buildPosterDiagnostics, posterIrrigation } from '../src/poster/diagnostics.ts';
import { MOISTURE_STOPS, moistureColor } from '../src/poster/moisture-colors.ts';
import { gridGeometry, POSTER_LAYOUT as L, columnX } from '../src/poster/layout.ts';
import { posterArgs, renderPoster } from '../src/poster/export.ts';
import * as posterExport from '../src/poster/export.ts';
import * as canvasBackend from '../src/poster/canvas.ts';
import { renderLandFrame } from '../dist/poster-scenes.js';
import { landScene } from '../src/scene-adapters.ts';
import { LAND_SURFACE, renderLandFrame as upstreamLandFrame } from 'terrarium-renderer';
import { LeaderboardClient } from '../src/leaderboard.ts';
import { TerrariumWorld } from '../src/world.ts';
import { TERRARIUM_DEFAULTS } from '../src/config.ts';

const at = Date.parse('2026-11-14T12:15:00Z'), timezone = 'Asia/Hong_Kong';
const disposers: Array<() => Promise<void>> = [];
afterEach(async () => { vi.restoreAllMocks(); for (const dispose of disposers.splice(0).reverse()) await dispose(); });
function expanded(size: number) {
  const land = newState(at), water = newAquarium(at);
  for (const state of [land, water]) {
    observeProgress(state).peakScore = 1000;
    while (capacity(state).size < size) upgradeHabitat(state);
  }
  return { land, water };
}

it('interpolates all seven moisture stops with unrounded input, rejecting invalid moisture', () => {
  expect(MOISTURE_STOPS.map(([m]) => m)).toEqual([0, 15, 30, 45, 60, 80, 100]);
  for (const [m, color] of MOISTURE_STOPS) expect(moistureColor(m)).toBe(color);
  expect(moistureColor(22.5)).toBe('#CBA972');
  expect(moistureColor(30.4)).not.toBe(moistureColor(30));
  for (const m of [-1, 101, NaN, Infinity]) expect(() => moistureColor(m)).toThrow();
});

it('reads dry flags, keeps the strict health boundary and never treats seeds or insect energy as warnings', () => {
  const land = newState(at), water = newAquarium(at);
  land.plants[0].dry = true; land.plants[0].health = 94.999;
  land.soil[0].moisture = 60; // Intentionally disagrees: the poster must not recompute dry.
  land.plants[1].dry = false; land.plants[1].health = 95;
  land.soil[4].moisture = 0;
  sow(land, 'fern', 1, 2); land.soil[11].moisture = 0;
  land.bugs.push({ id: 'hungry', species: 'aphid', x: 2, y: 2, ageHours: 0, energy: 0 });
  const fish1 = stockFish(water, 'neon_tetra', 3, 1), fish2 = stockFish(water, 'neon_tetra', 3, 1);
  fish1.health = 94.999; fish2.health = 90;
  water.eggs = [{ id: 'fish-egg', species: 'neon_tetra', x: 3, y: 1, laidAtMs: at, incubationHours: 0, health: 94 }];
  water.plants[0].health = 95;
  const snapshot = createPosterSnapshot(land, water, at, timezone), result = buildPosterDiagnostics(snapshot);
  expect(result.warningCounts).toEqual({ dryCells: 1, landLowHealthCells: 1, waterLowHealthCells: 1 });
  expect(result.landWarnings).toEqual([{ habitat: 'land', x: 0, y: 0, kinds: ['dry', 'health_low'], affectedIds: ['fern'], affectedCount: 1 }]);
  expect(result.waterWarnings[0]).toMatchObject({ x: 3, y: 1, affectedCount: 3, affectedIds: [fish1.id, fish2.id, 'fish-egg'] });
  snapshot.land!.plants[0].dry = false;
  expect(land.plants[0].dry).toBe(true); // The captured state is isolated from its owner.
});

it('fails explicitly for missing dry/health, invalid coordinates and unknown moisture, instead of inventing healthy defaults', () => {
  for (const corrupt of [
    (s: ReturnType<typeof newState>) => { delete (s.plants[0] as Partial<typeof s.plants[0]>).dry; },
    (s: ReturnType<typeof newState>) => { s.plants[0].health = NaN; },
    (s: ReturnType<typeof newState>) => { s.plants[0].x = 7; },
    (s: ReturnType<typeof newState>) => { s.soil[0].moisture = -1; },
  ]) {
    const land = newState(at); corrupt(land);
    expect(() => createPosterSnapshot(land, null, at, timezone)).toThrow('SNAPSHOT_INVALID');
  }
  expect(() => createPosterSnapshot(null, null, at, timezone)).toThrow('NO_CLAIMED_HABITATS');
  expect(() => createPosterSnapshot(newState(at), null, at, 'Invalid/Timezone')).toThrow('SNAPSHOT_INVALID');
  const snapshot = createPosterSnapshot(newState(at), null, at, timezone);
  snapshot.phase = 'day'; expect(() => buildPosterDiagnostics(snapshot)).toThrow('SNAPSHOT_INVALID');
});

it('shows at most five sorted schedules and +N without changing the state or rounding schedule parameters', () => {
  const snapshot = createPosterSnapshot(newState(at), null, at, timezone);
  expect(posterIrrigation(snapshot)).toEqual({ entries: [], omitted: 0, total: 0 });
  snapshot.land!.irrigation = Array.from({ length: 7 }, (_, i) => ({ x: i % 5, y: Math.floor(i / 5), targetMoisture: 55.25, intervalMinutes: 90.5, lastWateredAtMs: at })).reverse();
  const before = structuredClone(snapshot.land!.irrigation), result = posterIrrigation(snapshot);
  expect(result.entries.map(s => [s.x, s.y])).toEqual([[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]]);
  expect(result).toMatchObject({ omitted: 2, total: 7 }); expect(result.entries[0]).toMatchObject({ targetMoisture: 55.25, intervalMinutes: 90.5 });
  expect(snapshot.land!.irrigation).toEqual(before);
  snapshot.land!.irrigation = result.entries; expect(posterIrrigation(snapshot).omitted).toBe(0);
});

it.each([5, 6, 7, 8])('encodes a genuine PNG for grid size %s with the correct moisture color at the far edge', async size => {
  const { land, water } = expanded(size);
  land.soil.at(-1)!.moisture = 22.5;
  const result = await renderPoster(createPosterSnapshot(land, water, at, timezone));
  const image = await loadImage(Buffer.from(result.bytes));
  expect([image.width, image.height]).toEqual([1920, 1080]);
  const canvas = createCanvas(image.width, image.height), g = canvas.getContext('2d'); g.drawImage(image, 0, 0);
  const grid = gridGeometry('land', size);
  const rgba = [...g.getImageData(Math.floor(grid.x + (size - 1) * grid.cell + 5), Math.floor(grid.y + grid.edge - 8), 1, 1).data];
  expect(rgba).toEqual([203, 169, 114, 255]);
  expect(grid.x + grid.edge).toBeLessThan(columnX('land') + L.columnWidth);
  expect(grid.y + grid.edge).toBeLessThan(L.footerY);
  expect(result.habitats).toMatchObject({ land: { size }, water: { size } });
});

it('keeps native scene soil colors identical by day and night, while preserving the upstream default path', () => {
  for (const currentPhase of ['day', 'night'] as const) {
    const canvas = createCanvas(800, 500), state = landScene({ ...newState(at), phase: currentPhase });
    renderLandFrame(canvas as unknown as HTMLCanvasElement, { ...state, soilPresentation: 'moisture', soil: state.soil!.map(c => ({ ...c, color: '#EBD5AB' })) });
    expect([...canvas.getContext('2d').getImageData(LAND_SURFACE.x + 30, LAND_SURFACE.y + 150, 1, 1).data]).toEqual([235, 213, 171, 255]);
    const expected = createCanvas(800, 500), actual = createCanvas(800, 500);
    upstreamLandFrame(expected as unknown as HTMLCanvasElement, state);
    renderLandFrame(actual as unknown as HTMLCanvasElement, state);
    expect(Buffer.from(actual.getContext('2d').getImageData(0, 0, 800, 500).data).equals(Buffer.from(expected.getContext('2d').getImageData(0, 0, 800, 500).data))).toBe(true);
  }
});

it('paints coexisting warnings in the correct corners of an 8×8 edge cell with a visible integer reading', async () => {
  const { land, water } = expanded(8);
  Object.assign(land.plants[0], { x: 7, y: 6, dry: true, health: 94.999 });
  land.soil[6 * 8 + 7].moisture = 22.5;
  Object.assign(stockFish(water, 'neon_tetra', 6, 7), { health: 94 });
  Object.assign(stockFish(water, 'neon_tetra', 6, 7), { health: 91 });
  const result = await renderPoster(createPosterSnapshot(land, water, at, timezone));
  expect(result.warningCounts).toEqual({ dryCells: 1, landLowHealthCells: 1, waterLowHealthCells: 1 });
  const image = await loadImage(Buffer.from(result.bytes)), canvas = createCanvas(1920, 1080), g = canvas.getContext('2d'); g.drawImage(image, 0, 0);
  function hasColor(x: number, y: number, rgb: number[]) {
    const pixels = g.getImageData(x, y, 20, 20).data;
    let count = 0; for (let i = 0; i < pixels.length; i += 4) if (rgb.every((c, j) => Math.abs(pixels[i + j] - c) < 8)) count++;
    return count > 6;
  }
  const left = gridGeometry('land', 8), right = gridGeometry('water', 8);
  expect(hasColor(left.x + 7 * left.cell + 3, left.y + 6 * left.cell + 3, [20, 122, 171])).toBe(true);
  expect(hasColor(left.x + 8 * left.cell - 23, left.y + 6 * left.cell + 3, [189, 62, 99])).toBe(true);
  expect(hasColor(right.x + 7 * right.cell - 23, right.y + 7 * right.cell + 3, [189, 62, 99])).toBe(true);
});

it('renders 4K, unclaimed and paused habitats without changing the frozen state', async () => {
  const land = newState(at); land.pausedAtMs = at - 3600000;
  const snapshot = createPosterSnapshot(land, null, at, timezone), before = structuredClone(snapshot);
  const result = await renderPoster(snapshot, { scale: 2 });
  expect(result).toMatchObject({ width: 3840, height: 2160, phase: 'night', habitats: { land: { claimed: true, paused: true }, water: { claimed: false, size: null, paused: false } } });
  expect(snapshot).toEqual(before);
  expect(JSON.parse(posterOutcome(result).text).summary).toContain('水箱未认领');
  const other = await renderPoster(createPosterSnapshot(null, newAquarium(at), at, timezone));
  expect(other.habitats.land.claimed).toBe(false);
});

it('reports missing Canvas contexts and PNG encoder failures instead of returning a blank success', async () => {
  const snapshot = createPosterSnapshot(newState(at), null, at, timezone);
  vi.spyOn(canvasBackend, 'loadCanvasBackend').mockResolvedValueOnce({ hasFont: () => true, createCanvas: () => ({ getContext: () => null }) as unknown as Canvas });
  await expect(renderPoster(snapshot)).rejects.toThrow('CANVAS_UNAVAILABLE');
  vi.restoreAllMocks();
  vi.spyOn(canvasBackend, 'encodePng').mockRejectedValueOnce(new Error('Encoder failure'));
  await expect(renderPoster(snapshot)).rejects.toThrow('PNG_ENCODE_FAILED');
});

it('uses readable English labels and returns a font warning when no CJK font is available', async () => {
  vi.spyOn(canvasBackend, 'loadCanvasBackend').mockResolvedValueOnce({ createCanvas, hasFont: () => false });
  const result = await renderPoster(createPosterSnapshot(newState(at), null, at, timezone));
  expect(result.warnings).toEqual([expect.stringContaining('FONT_FALLBACK')]);
  expect(result.bytes.length).toBeGreaterThan(1000);
});

it('defaults to attachments without persistence, validates arguments and saves only when explicitly requested', async () => {
  const root = await mkdtemp(join(tmpdir(), 'terrarium-poster-save-')); disposers.push(() => rm(root, { recursive: true, force: true }));
  const snapshot = createPosterSnapshot(newState(at), null, at, timezone);
  expect(posterArgs({})).toEqual({ scale: 1, saveLocal: false });
  for (const args of [{ scale: 3 }, { scale: null }, { saveLocal: 'true' }, { saveLocal: null }, { outputPath: '../escape.png' }]) expect(() => posterArgs(args)).toThrow('INVALID_ARGUMENTS');
  for (const args of [{}, { saveLocal: false }]) expect((await renderPoster(snapshot, args, root)).savedPath).toBeUndefined();
  expect(await readdir(root)).toEqual([]);
  const result = await renderPoster(snapshot, { saveLocal: true }, root);
  expect(result.savedPath).toMatch(/^terrarium\/posters\/terrarium-both-[\w-]+\.png$/);
  const saved = (await readdir(join(root, 'posters')))[0];
  expect(await readFile(join(root, 'posters', saved))).toEqual(Buffer.from(result.bytes));
  await expect(renderPoster(snapshot, { saveLocal: true })).rejects.toThrow('SAVE_FAILED');
});

async function worldFixture(offline: boolean) {
  const root = await mkdtemp(join(tmpdir(), 'terrarium-poster-world-'));
  const stateFile = join(root, 'land', 'state.json'), waterStateFile = join(root, 'water', 'state.json');
  await saveState(stateFile, newState(at)); await saveState(waterStateFile, newAquarium(at));
  if (offline) await writeFile(join(root, 'land', 'offline.json'), JSON.stringify({ enabled: true, sinceMs: at }));
  let now = at;
  const world = new TerrariumWorld({ cfg: { ...TERRARIUM_DEFAULTS, leaderboardUrl: '', tickIntervalMs: 3600000 }, stateFile, waterStateFile, timezone, now: () => now });
  await world.start({ log: { warn() {} }, async pushEvent() {} } as unknown as WorldHost);
  disposers.push(async () => { await world.stop(); await rm(root, { recursive: true, force: true }); });
  return { world, root, setNow(value: number) { now = value; } };
}

it.each([false, true])('returns the local PNG and the same warningCounts in online/offline mode (%s), with no network or poster file', async offline => {
  const f = await worldFixture(offline), fetch = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('No network'));
  const report = vi.spyOn(LeaderboardClient.prototype, 'report'), photo = vi.spyOn(LeaderboardClient.prototype, 'takePhoto');
  const tools = f.world.tools(), tool = tools.find(t => t.name === 'terrarium_render_poster')!;
  expect(tool.parameters.required).toBeUndefined();
  expect((tool.parameters.properties as any).saveLocal.default).toBe(false);
  const result = await tool.handler({}, {} as ToolCallContext) as ToolOutcome;
  expect(result.blobs).toHaveLength(1); expect(result.blobs![0]).toMatchObject({ mime: 'image/png' });
  const metadata = JSON.parse(result.text), snapshot = await f.world.capturePosterSnapshot();
  expect(metadata.warningCounts).toEqual(buildPosterDiagnostics(snapshot).warningCounts);
  expect(metadata.savedPath).toBeUndefined(); expect(fetch).not.toHaveBeenCalled();
  expect(report).not.toHaveBeenCalled(); expect(photo).not.toHaveBeenCalled();
  expect((await readdir(f.root))).not.toContain('posters');
  expect(result.text).not.toMatch(/token|credentials|nextId|history|[A-Z]:\\/);
  const savedResult = await tool.handler({ saveLocal: true }, {} as ToolCallContext) as ToolOutcome;
  const savedMetadata = JSON.parse(savedResult.text), savedName = savedMetadata.savedPath.split('/').at(-1);
  expect(savedMetadata.savedPath).toMatch(/^terrarium\/posters\//);
  expect(await readFile(join(f.root, 'posters', savedName))).toEqual(Buffer.from((savedResult.blobs![0] as { bytes: Uint8Array }).bytes));
  expect(await readdir(join(f.root, 'land'))).not.toContain('posters');
  expect(report).not.toHaveBeenCalled(); expect(photo).not.toHaveBeenCalled();
});

it('releases the World queue before rendering, preserving the captured branch during subsequent care', async () => {
  const f = await worldFixture(true), original = posterExport.renderPoster;
  let entered!: () => void, release!: () => void;
  const started = new Promise<void>(resolve => { entered = resolve; }), gate = new Promise<void>(resolve => { release = resolve; });
  vi.spyOn(posterExport, 'renderPoster').mockImplementationOnce(async (...args) => { entered(); await gate; return original(...args); });
  const tool = f.world.tools().find(t => t.name === 'terrarium_render_poster')!;
  const result = tool.handler({}, {} as ToolCallContext);
  await started;
  try {
    await f.world.tools().find(t => t.name === 'terrarium_garden')!.handler({ operation: 'water', x: 0, y: 0, targetMoisture: 80 }, {} as ToolCallContext);
    expect((await f.world.capturePosterSnapshot()).land!.soil[0].moisture).toBe(80);
  } finally { release(); }
  const outcome = await result as ToolOutcome;
  expect(outcome.blobs).toHaveLength(1);
  const blob = outcome.blobs![0];
  if (!('bytes' in blob)) throw new Error('Expected PNG bytes');
  const image = await loadImage(Buffer.from(blob.bytes)), canvas = createCanvas(1920, 1080), g = canvas.getContext('2d'); g.drawImage(image, 0, 0);
  const geometry = gridGeometry('land', 5);
  expect([...g.getImageData(geometry.x + 5, Math.floor(geometry.y + geometry.cell - 8), 1, 1).data]).toEqual([157, 127, 79, 255]); // Captured moisture 45, before care changed it to 80.
  // Exercise a subsequent timestamp and verify both habitats were settled at that one instant.
  f.setNow(at + 60000);
  const snapshot = await f.world.capturePosterSnapshot();
  expect(snapshot.capturedAtMs).toBe(at + 60000);
  expect(snapshot.land!.updatedAtMs).toBe(snapshot.water!.updatedAtMs);
  expect(snapshot.phase).toBe(phase(snapshot.capturedAtMs, timezone));
});
