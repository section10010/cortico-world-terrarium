import type { LandScene, WaterScene } from 'terrarium-renderer';
export type PosterLandScene = LandScene & { soilPresentation?: 'default' | 'moisture'; soil?: Array<NonNullable<LandScene['soil']>[number] & { color?: string }> };
export function renderLandFrame(canvas: HTMLCanvasElement, state: PosterLandScene): void;
export function renderWaterFrame(canvas: HTMLCanvasElement, state: WaterScene, now?: number): void;
