import type { ToolDef, ToolOutcome } from 'cortico/core/types.ts';
import type { RenderPosterResult } from './types.ts';

export const TERRARIUM_POSTER_TOOL_DECL: Omit<ToolDef, 'handler'> = {
  name: 'terrarium_render_poster', tags: ['read'],
  description: 'Render both claimed habitats in one local, offline PNG: land on the left, water on the right. Uses an atomic snapshot, soil moisture colors and integer cell values, existing plant dry flags and health <95 markers. The bottom lists at most five existing irrigation schedules plus +N. Returns a PNG attachment and warningCounts (unique cells), without contacting any service. scale defaults to 1 (1920×1080); 2 gives 3840×2160. saveLocal defaults to false; true additionally saves in the World terrarium/posters directory. Never claims a habitat or sends messages.',
  parameters: { type: 'object', additionalProperties: false, properties: { scale: { type: 'integer', enum: [1, 2], default: 1 }, saveLocal: { type: 'boolean', default: false } } },
};

export function posterOutcome(result: RenderPosterResult): ToolOutcome {
  const { bytes, mime, ...metadata } = result, counts = result.warningCounts;
  const land = result.habitats.land.claimed ? `地箱缺水 ${counts.dryCells} 格、健康不足 ${counts.landLowHealthCells} 格` : '地箱未认领';
  const water = result.habitats.water.claimed ? `水箱健康不足 ${counts.waterLowHealthCells} 格` : '水箱未认领';
  const summary = `${land}；${water}。`;
  return { text: JSON.stringify({ ...metadata, summary, image: '双箱巡检 PNG 附件。告警按格子去重；未认领状态见 habitats。' }), blobs: [{ bytes, mime, name: `terrarium-both-${result.capturedAt.replace(/[:.]/g, '-')}.png`, fallbackText: `${result.capturedAt} · ${result.phase === 'day' ? '白天' : '夜间'} · ${summary}` }] };
}
