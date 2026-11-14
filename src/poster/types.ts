import type { TerrariumState } from '../state.ts';
import type { AquariumState } from '../aquarium.ts';

export interface PosterSnapshot {
  capturedAtMs: number;
  timezone: string;
  phase: 'day' | 'night';
  land: TerrariumState | null;
  water: AquariumState | null;
}
export type WarningKind = 'dry' | 'health_low';
export interface CellWarning {
  habitat: 'land' | 'water'; x: number; y: number;
  kinds: WarningKind[]; affectedIds: string[]; affectedCount: number;
}
export interface PosterWarningCounts { dryCells: number; landLowHealthCells: number; waterLowHealthCells: number }
export interface PosterDiagnostics {
  soilColors: Map<string, string>;
  landWarnings: CellWarning[]; waterWarnings: CellWarning[];
  warningCounts: PosterWarningCounts;
}
export interface RenderPosterArgs { scale?: 1 | 2; saveLocal?: boolean }
export interface RenderPosterResult {
  bytes: Uint8Array; mime: 'image/png'; width: number; height: number;
  capturedAt: string; timezone: string; phase: 'day' | 'night';
  habitats: { land: { claimed: boolean; size: number | null; paused: boolean }; water: { claimed: boolean; size: number | null; paused: boolean } };
  warningCounts: PosterWarningCounts;
  warnings: string[];
  savedPath?: string;
}
export class PosterError extends Error {
  constructor(readonly code: string, message: string, options?: ErrorOptions) { super(`${code}: ${message}`, options); this.name = 'PosterError'; }
}
