import type { Canvas, SKRSContext2D } from '@napi-rs/canvas';
import { LAND_SURFACE, WATER_SURFACE } from 'terrarium-renderer';
import { renderLandFrame, renderWaterFrame } from '../../dist/poster-scenes.js';
import { capacity } from '../progression.ts';
import type { AquaticPlantSpecies, FishSpecies } from '../aquatic-habitat.ts';
import { landScene, waterScene } from '../scene-adapters.ts';
import { buildPosterDiagnostics, posterIrrigation } from './diagnostics.ts';
import { POSTER_LAYOUT as L, columnX, gridGeometry } from './layout.ts';
import { MOISTURE_STOPS } from './moisture-colors.ts';
import { loadCanvasBackend, type CanvasBackend } from './canvas.ts';
import { PosterError, type CellWarning, type PosterDiagnostics, type PosterSnapshot } from './types.ts';

interface FontChoice { family: string; chinese: boolean }
const INK = '#29433C', MUTED = '#62766D', DRY = '#147AAB', HEALTH = '#BD3E63';
const WATER_CELL_LABELS: Record<AquaticPlantSpecies | FishSpecies, readonly [string, string]> = {
  waterweed: ['水草', 'WW'], waterlily: ['睡莲', 'WL'], algae: ['海藻', 'ALG'],
  hornwort: ['金鱼藻', 'HW'], duckweed: ['浮萍', 'DW'], vallisneria: ['苦草', 'VA'], java_moss: ['莫丝', 'JM'],
  guppy: ['孔雀', 'GU'], goldfish: ['金鱼', 'GF'], perch: ['鲈鱼', 'PE'], neon_tetra: ['霓虹', 'NT'],
  corydoras: ['鼠鱼', 'CO'], medaka: ['青鳉', 'ME'], shrimp: ['米虾', 'SH'], aquatic_snail: ['水螺', 'SN'],
};

function chooseFont(api: CanvasBackend): FontChoice {
  for (const family of ['Microsoft YaHei', 'Microsoft YaHei UI', 'Noto Sans CJK SC', 'Noto Sans SC', 'PingFang SC', 'WenQuanYi Micro Hei', 'SimHei']) if (api.hasFont(family)) return { family, chinese: true };
  return { family: 'sans-serif', chinese: false };
}

function label(g: SKRSContext2D, font: FontChoice, value: string, x: number, y: number, size = 20, color = INK, align: CanvasTextAlign = 'left', weight = 400, maxWidth?: number): void {
  g.font = `${weight} ${size}px "${font.family}", sans-serif`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic';
  let text = Array.from(value.replace(/[\u0000-\u001F\u007F-\u009F]/gu, '')).slice(0, 256).join('');
  if (maxWidth && g.measureText(text).width > maxWidth) {
    const chars = Array.from(text);
    while (chars.length && g.measureText(chars.join('') + '…').width > maxWidth) chars.pop();
    text = chars.join('') + '…';
  }
  g.fillText(text, x, y);
}

export function drawWarningIcon(g: SKRSContext2D, kind: 'dry' | 'health_low', x: number, y: number, size = 20): void {
  g.save(); g.translate(x, y); g.scale(size / 20, size / 20);
  g.fillStyle = '#FFFEF6'; g.strokeStyle = '#263E46'; g.lineWidth = 1;
  g.beginPath(); g.arc(0, 0, 10, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath();
  if (kind === 'dry') {
    g.moveTo(0, -7); g.bezierCurveTo(-3, -2, -6, 1, -5, 4); g.bezierCurveTo(-3, 9, 4, 8, 5, 3); g.bezierCurveTo(6, 0, 2, -4, 0, -7);
    g.strokeStyle = DRY; g.lineWidth = 2; g.stroke();
  } else {
    g.moveTo(0, 7); g.bezierCurveTo(-15, -2, -4, -12, 0, -4); g.bezierCurveTo(5, -12, 15, -2, 0, 7);
    g.fillStyle = HEALTH; g.fill();
  }
  g.restore();
}

function warningLayer(g: SKRSContext2D, warnings: CellWarning[], rect: { x: number; y: number; width: number; height: number }, size: number): void {
  const w = rect.width / size, h = rect.height / size, icon = Math.min(20, h - 5);
  for (const warning of warnings) {
    const x = rect.x + warning.x * w, y = rect.y + warning.y * h;
    if (warning.kinds.includes('dry')) drawWarningIcon(g, 'dry', x + icon / 2 + 3, y + icon / 2 + 3, icon);
    if (warning.kinds.includes('health_low')) drawWarningIcon(g, 'health_low', x + w - icon / 2 - 3, y + icon / 2 + 3, icon);
  }
}

function sceneGrid(g: SKRSContext2D, rect: { x: number; y: number; width: number; height: number }, size: number, font: FontChoice): void {
  const w = rect.width / size, h = rect.height / size;
  g.save();
  g.beginPath();
  for (let i = 0; i <= size; i++) {
    const x = rect.x + i * w, y = rect.y + i * h;
    g.moveTo(x, rect.y); g.lineTo(x, rect.y + rect.height);
    g.moveTo(rect.x, y); g.lineTo(rect.x + rect.width, y);
  }
  g.strokeStyle = '#17343C2B'; g.lineWidth = 2.2; g.stroke();
  g.strokeStyle = '#FFFEF65C'; g.lineWidth = .8; g.stroke();
  for (let i = 0; i < size; i++) {
    for (const [x, y] of [[rect.x + (i + .5) * w, rect.y + rect.height + 18], [rect.x - 15, rect.y + (i + .5) * h]]) {
      g.fillStyle = '#17343C45'; g.beginPath(); g.roundRect(x - 9, y - 10, 18, 20, 4); g.fill();
      label(g, font, String(i), x, y + 6, 16, '#FFFEF6', 'center', 500);
    }
  }
  g.restore();
}

function timestamp(snapshot: Readonly<PosterSnapshot>): string {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: snapshot.timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(snapshot.capturedAtMs);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find(p => p.type === type)!.value;
  return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}:${get('second')}`;
}

function grid(g: SKRSContext2D, snapshot: Readonly<PosterSnapshot>, diagnostics: PosterDiagnostics, habitat: 'land' | 'water', font: FontChoice): void {
  const state = snapshot[habitat]!;
  const geometry = gridGeometry(habitat, capacity(state).size), { x, y, edge, cell, size } = geometry;
  const t = (zh: string, en: string) => font.chinese ? zh : en;
  label(g, font, habitat === 'land' ? t('土壤水分 · 俯视格网', 'Soil moisture · top view') : t('健康定位 · 俯视格网', 'Health · top view'), x - 20, y - 40, 22, INK, 'left', 600);
  const soil = new Map((snapshot.land?.soil ?? []).map(c => [`${c.x},${c.y}`, c]));
  const residents = habitat === 'land' ? [...snapshot.land!.plants, ...snapshot.land!.seeds] : [...snapshot.water!.plants, ...snapshot.water!.fish, ...snapshot.water!.eggs ?? []];
  const warnings = habitat === 'land' ? diagnostics.landWarnings : diagnostics.waterWarnings;
  for (let yy = 0; yy < size; yy++) for (let xx = 0; xx < size; xx++) {
    const key = `${xx},${yy}`, left = x + xx * cell, top = y + yy * cell;
    g.fillStyle = habitat === 'land' ? diagnostics.soilColors.get(key)! : '#D1E6E8';
    g.fillRect(left, top, cell, cell);
    g.strokeStyle = '#FFFEF6'; g.lineWidth = 1.5; g.strokeRect(left, top, cell, cell);
    const occupants = residents.filter(p => p.x === xx && p.y === yy);
    if (occupants.length && habitat === 'land') label(g, font, t('植', 'P'), left + cell / 2, top + cell * .58, 14, '#FFFEF6', 'center', 600);
    if (occupants.length && habitat === 'water') {
      // Plants precede fish and eggs, so a shared cell keeps its vegetation identifiable.
      const names = occupants.map(p => {
        const name = WATER_CELL_LABELS[p.species as AquaticPlantSpecies | FishSpecies][font.chinese ? 0 : 1];
        return 'incubationHours' in p ? (font.chinese ? `${Array.from(name)[0]}卵` : `${name}e`) : name;
      });
      const text = names[0] + (new Set(names).size > 1 ? '+' : '');
      let textSize = 14;
      do { g.font = `600 ${textSize}px "${font.family}", sans-serif`; if (g.measureText(text).width <= cell - 8) break; } while (--textSize > 9);
      // Center the glyph ink; a warned cell uses the space beneath its corner badge.
      g.font = `600 ${textSize}px "${font.family}", sans-serif`; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      const metrics = g.measureText(text), warned = warnings.some(w => w.x === xx && w.y === yy);
      const centerY = top + (warned ? (cell + 22) / 2 : cell / 2);
      label(g, font, text, left + cell / 2 + (metrics.actualBoundingBoxLeft - metrics.actualBoundingBoxRight) / 2, centerY + (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2, textSize, '#31595D', 'left', 600, cell - 6);
      if (occupants.length > 1) label(g, font, `×${occupants.length}`, left + 3, top + 12, Math.min(11, Math.floor(cell / 5)), '#31595D', 'left', 600);
    }
    if (habitat === 'land') {
      const value = String(Math.round(soil.get(key)!.moisture));
      if (occupants.length) {
        g.font = `600 16px "${font.family}", sans-serif`;
        const width = g.measureText(value).width + 7;
        g.fillStyle = '#FFFEF6ED'; g.fillRect(left + cell - width - 2, top + cell - 21, width, 19);
        label(g, font, value, left + cell - 5, top + cell - 6, 16, '#2D4136', 'right', 600);
      } else {
        const color = diagnostics.soilColors.get(key)!;
        const luminance = [1, 3, 5].reduce((sum, i, channel) => sum + parseInt(color.slice(i, i + 2), 16) * [.2126, .7152, .0722][channel], 0);
        g.save(); g.globalAlpha = .38;
        label(g, font, value, left + cell - 5, top + cell - 6, 13, luminance > 150 ? INK : '#FFFEF6', 'right');
        g.restore();
      }
    }
  }
  for (let i = 0; i < size; i++) {
    label(g, font, String(i), x + (i + .5) * cell, y - 10, 17, MUTED, 'center');
    label(g, font, String(i), x - 15, y + (i + .5) * cell + 6, 17, MUTED, 'right');
  }
  warningLayer(g, warnings, { x, y, width: edge, height: edge }, size);
}

function details(g: SKRSContext2D, snapshot: Readonly<PosterSnapshot>, diagnostics: PosterDiagnostics, habitat: 'land' | 'water', font: FontChoice): void {
  const state = snapshot[habitat]!, x = columnX(habitat) + 434, t = (zh: string, en: string) => font.chinese ? zh : en;
  const warnings = habitat === 'land' ? diagnostics.landWarnings : diagnostics.waterWarnings, counts = diagnostics.warningCounts;
  label(g, font, t('告警按格子统计', 'Warnings · unique cells'), x, 595, 22, INK, 'left', 600);
  let yy = 635;
  if (habitat === 'land') {
    drawWarningIcon(g, 'dry', x + 11, yy - 7, 24);
    label(g, font, t(`缺水 ${counts.dryCells} 格`, `Dry: ${counts.dryCells} cells`), x + 36, yy, 24, DRY, 'left', 600); yy += 42;
  }
  drawWarningIcon(g, 'health_low', x + 11, yy - 7, 24);
  label(g, font, t(`健康 <95：${habitat === 'land' ? counts.landLowHealthCells : counts.waterLowHealthCells} 格`, `Health <95: ${habitat === 'land' ? counts.landLowHealthCells : counts.waterLowHealthCells} cells`), x + 36, yy, 24, HEALTH, 'left', 600); yy += 43;
  if (!warnings.length) label(g, font, t('本次未见上述告警', 'No warnings in these categories'), x, yy, 19, MUTED);
  for (const [i, warning] of warnings.slice(0, 6).entries()) {
    const kinds = warning.kinds.map(k => k === 'dry' ? t('缺水', 'dry') : t('健康不足', 'low health')).join(' · ');
    label(g, font, `(${warning.x},${warning.y})  ${kinds}${warning.affectedCount > 1 ? ` ×${warning.affectedCount}` : ''}`, x, yy + i * 30, 18, INK, 'left', 400, 420);
  }
  if (warnings.length > 6) label(g, font, `+${warnings.length - 6} ${t('格（见左侧格网）', 'cells (see grid)')}`, x, yy + 6 * 30, 17, MUTED);
  if (habitat === 'land') {
    const moisture = snapshot.land!.soil.map(c => c.moisture);
    label(g, font, t(`水分 ${Math.min(...moisture).toFixed(1)}–${Math.max(...moisture).toFixed(1)} / 100`, `Moisture ${Math.min(...moisture).toFixed(1)}–${Math.max(...moisture).toFixed(1)} / 100`), columnX(habitat) + 36, 957, 19, MUTED);
    label(g, font, t(`植物 ${state.plants.length} · 种子 ${snapshot.land!.seeds.length} · 虫 ${snapshot.land!.bugs.length}`, `Plants ${state.plants.length} · Seeds ${snapshot.land!.seeds.length} · Bugs ${snapshot.land!.bugs.length}`), columnX(habitat) + 425, 957, 19, MUTED, 'left', 400, 435);
  } else {
    label(g, font, `O₂ ${snapshot.water!.oxygen.toFixed(1)} · ${t('水质', 'Water')} ${snapshot.water!.cleanliness.toFixed(1)} / 100`, columnX(habitat) + 36, 957, 19, MUTED);
    label(g, font, t(`水草 ${state.plants.length} · 鱼 ${snapshot.water!.fish.length} · 鱼卵 ${snapshot.water!.eggs?.length ?? 0}`, `Plants ${state.plants.length} · Fish ${snapshot.water!.fish.length} · Eggs ${snapshot.water!.eggs?.length ?? 0}`), columnX(habitat) + 425, 957, 19, MUTED, 'left', 400, 435);
  }
}

function footer(g: SKRSContext2D, snapshot: Readonly<PosterSnapshot>, font: FontChoice): void {
  const t = (zh: string, en: string) => font.chinese ? zh : en;
  g.strokeStyle = '#CBD6C8'; g.lineWidth = 1; g.beginPath(); g.moveTo(48, L.footerY); g.lineTo(1872, L.footerY); g.stroke();
  label(g, font, t('干燥', 'Dry'), 48, 1012, 20);
  const gradient = g.createLinearGradient(110, 0, 670, 0);
  for (const [m, color] of MOISTURE_STOPS) gradient.addColorStop(m / 100, color);
  g.fillStyle = gradient; g.fillRect(110, 991, 560, 20);
  for (const [m] of MOISTURE_STOPS) label(g, font, String(m), 110 + 560 * m / 100, 1031, 14, MUTED, 'center');
  label(g, font, t('湿润', 'Wet'), 689, 1012, 20);
  drawWarningIcon(g, 'dry', 816, 1005, 24); label(g, font, t('缺水（dry）', 'Dry flag'), 840, 1012, 20);
  drawWarningIcon(g, 'health_low', 1060, 1005, 24); label(g, font, t('健康 <95', 'Health <95'), 1084, 1012, 20);
  label(g, font, t('水分整数 · 空地淡显 · 坐标 (x,y)', 'Moisture · empty plots dimmed · (x,y)'), 1872, 1012, 18, MUTED, 'right');
  const schedules = posterIrrigation(snapshot);
  const title = t('灌溉排程：', 'Irrigation: ');
  const text = !snapshot.land ? title + t('地箱未认领', 'land unclaimed') : !schedules.total ? title + t('无', 'none') : title + schedules.entries.map(s => `(${s.x},${s.y}) → ${t('目标', 'target ')}${s.targetMoisture} / ${t('每', 'every ')}${s.intervalMinutes}${t('分钟', 'm')}`).join('    ') + (schedules.omitted ? `    +${schedules.omitted}` : '');
  let size = 19;
  g.font = `${size}px "${font.family}", sans-serif`;
  while (g.measureText(text).width > 1824 && size > 12) { size--; g.font = `${size}px "${font.family}", sans-serif`; }
  label(g, font, text, 48, 1060, size);
}

/** One static frame for each habitat. No DOM, RAF, network or visual randomness. */
export async function composePoster(snapshot: Readonly<PosterSnapshot>, scale: 1 | 2): Promise<{ canvas: Canvas; diagnostics: PosterDiagnostics; warnings: string[] }> {
  const diagnostics = buildPosterDiagnostics(snapshot);
  let api: CanvasBackend;
  try { api = await loadCanvasBackend(); }
  catch (cause) { throw new PosterError('CANVAS_UNAVAILABLE', 'Install the supported local Canvas backend', { cause }); }
  const font = chooseFont(api), t = (zh: string, en: string) => font.chinese ? zh : en;
  let canvas: Canvas;
  try {
    canvas = api.createCanvas(L.width * scale, L.height * scale);
    const g = canvas.getContext('2d');
    if (!g) throw new Error('No 2D context');
    g.scale(scale, scale); g.fillStyle = '#F4F2E6'; g.fillRect(0, 0, L.width, L.height);
    label(g, font, t('生态箱 · 双箱巡检', 'Terrarium · habitat check'), 48, 65, 38, INK, 'left', 700);
    label(g, font, `${timestamp(snapshot)} · ${snapshot.phase === 'day' ? t('白天', 'Day') : t('夜间', 'Night')}`, 1872, 53, 23, INK, 'right', 500);
    label(g, font, snapshot.timezone, 1872, 80, 15, MUTED, 'right');
    for (const habitat of ['land', 'water'] as const) {
      const state = snapshot[habitat], x = columnX(habitat), isLand = habitat === 'land';
      g.fillStyle = '#FFFEF6'; g.beginPath(); g.roundRect(x, 99, L.columnWidth, 870, 20); g.fill();
      label(g, font, isLand ? t('地箱 LAND', 'LAND') : t('水箱 WATER', 'WATER'), x + 28, 133, 25, INK, 'left', 700);
      if (!state) { label(g, font, t('未认领', 'Unclaimed'), x + L.columnWidth / 2, 485, 36, MUTED, 'center'); continue; }
      const size = capacity(state).size;
      label(g, font, state.name ?? t(isLand ? '地箱' : '水箱', isLand ? 'Land habitat' : 'Water habitat'), x + 220, 131, 21, MUTED, 'left', 400, 450);
      label(g, font, `${size}×${size}${state.pausedAtMs !== undefined ? t(' · 已暂停', ' · Paused') : ''}`, x + 868, 131, 20, MUTED, 'right', 600);
      const scene = api.createCanvas(800 * scale, 500 * scale), sg = scene.getContext('2d');
      if (!sg) throw new Error('No scene 2D context');
      sg.scale(scale, scale);
      if (isLand) {
        const adapted = landScene({ ...snapshot.land!, phase: snapshot.phase });
        renderLandFrame(scene as unknown as HTMLCanvasElement, { ...adapted, soilPresentation: 'moisture', soil: adapted.soil!.map(c => ({ ...c, color: diagnostics.soilColors.get(`${c.x},${c.y}`)! })) });
      } else renderWaterFrame(scene as unknown as HTMLCanvasElement, waterScene({ ...snapshot.water!, phase: snapshot.phase }), 0);
      sceneGrid(sg, isLand ? LAND_SURFACE : WATER_SURFACE, size, font);
      warningLayer(sg, isLand ? diagnostics.landWarnings : diagnostics.waterWarnings, isLand ? LAND_SURFACE : WATER_SURFACE, size);
      g.drawImage(scene, x + L.scene.x, L.scene.y, L.scene.width, L.scene.height);
      grid(g, snapshot, diagnostics, habitat, font); details(g, snapshot, diagnostics, habitat, font);
    }
    footer(g, snapshot, font);
  } catch (cause) { throw new PosterError('CANVAS_UNAVAILABLE', 'Failed to draw the local poster', { cause }); }
  return { canvas, diagnostics, warnings: font.chinese ? [] : ['FONT_FALLBACK: No supported CJK font; poster labels use English'] };
}
