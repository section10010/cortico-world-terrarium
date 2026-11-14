import { randomUUID } from 'node:crypto';
import { mkdir, open, realpath, unlink } from 'node:fs/promises';
import { isAbsolute, join, relative } from 'node:path';
import { capacity } from '../progression.ts';
import { composePoster } from './renderer.ts';
import { encodePng } from './canvas.ts';
import { PosterError, type PosterSnapshot, type RenderPosterArgs, type RenderPosterResult } from './types.ts';

export function posterArgs(args: Record<string, unknown>): Required<RenderPosterArgs> {
  if (Object.keys(args).some(key => !['scale', 'saveLocal'].includes(key))) throw new PosterError('INVALID_ARGUMENTS', 'Only scale and saveLocal are supported');
  const scale = args.scale === undefined ? 1 : args.scale, saveLocal = args.saveLocal === undefined ? false : args.saveLocal;
  if ((scale !== 1 && scale !== 2) || typeof saveLocal !== 'boolean') throw new PosterError('INVALID_ARGUMENTS', 'scale must be 1 or 2; saveLocal must be boolean');
  return { scale, saveLocal };
}

/** This directory comes from World configuration, never from tool arguments. */
async function savePoster(bytes: Uint8Array, root: string, capturedAt: string): Promise<string> {
  const name = `terrarium-both-${capturedAt.replace(/[-:.]/g, '')}-${randomUUID().slice(0, 8)}.png`;
  const dir = join(root, 'posters'), file = join(dir, name);
  try {
    await mkdir(dir, { recursive: true });
    const actualRoot = await realpath(root), actualDirectory = await realpath(dir), rel = relative(actualRoot, actualDirectory);
    if (rel.startsWith('..') || isAbsolute(rel)) throw new Error('Poster directory escapes the World data directory');
    const handle = await open(file, 'wx', 0o600);
    try { await handle.writeFile(bytes); await handle.sync(); }
    catch (cause) { await handle.close(); await unlink(file).catch(() => {}); throw cause; }
    await handle.close();
    return `terrarium/posters/${name}`;
  } catch (cause) { throw new PosterError('SAVE_FAILED', 'Could not save the poster in the World data directory', { cause }); }
}

export async function renderPoster(snapshot: Readonly<PosterSnapshot>, args: RenderPosterArgs = {}, storageRoot?: string): Promise<RenderPosterResult> {
  const options = posterArgs(args as Record<string, unknown>);
  if (options.saveLocal && !storageRoot) throw new PosterError('SAVE_FAILED', 'World data directory is required for local saving');
  const { canvas, diagnostics, warnings } = await composePoster(snapshot, options.scale);
  let bytes: Uint8Array;
  try {
    bytes = await encodePng(canvas);
    if (bytes.length < 24 || Buffer.from(bytes.subarray(0, 8)).toString('hex') !== '89504e470d0a1a0a' || Buffer.from(bytes.subarray(16, 24)).readUInt32BE(0) !== canvas.width || Buffer.from(bytes.subarray(16, 24)).readUInt32BE(4) !== canvas.height) throw new Error('Invalid PNG encoding');
  } catch (cause) { throw new PosterError('PNG_ENCODE_FAILED', 'Could not encode the local poster', { cause }); }
  const capturedAt = new Date(snapshot.capturedAtMs).toISOString();
  const status = (state: PosterSnapshot['land'] | PosterSnapshot['water']) => ({ claimed: state !== null, size: state ? capacity(state).size : null, paused: state?.pausedAtMs !== undefined });
  return { bytes, mime: 'image/png', width: canvas.width, height: canvas.height, capturedAt, timezone: snapshot.timezone, phase: snapshot.phase, habitats: { land: status(snapshot.land), water: status(snapshot.water) }, warningCounts: diagnostics.warningCounts, warnings, ...(options.saveLocal ? { savedPath: await savePoster(bytes, storageRoot!, capturedAt) } : {}) };
}
