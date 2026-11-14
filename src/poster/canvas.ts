import type { Canvas } from '@napi-rs/canvas';

/** Native backend loads only when a poster is requested, not when the World mounts. */
export interface CanvasBackend { createCanvas(width: number, height: number): Canvas; hasFont(family: string): boolean }
export async function loadCanvasBackend(): Promise<CanvasBackend> {
  const api = await import('@napi-rs/canvas');
  return { createCanvas: (width, height) => api.createCanvas(width, height), hasFont: family => api.GlobalFonts.has(family) };
}
export function encodePng(canvas: Canvas): Promise<Buffer> { return canvas.encode('png'); }
