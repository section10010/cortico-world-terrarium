import { phase, validState } from '../state.ts';
import { validAquarium } from '../aquarium.ts';
import { PosterError, type PosterSnapshot } from './types.ts';

export function validatePosterSnapshot(snapshot: Readonly<PosterSnapshot>): void {
  if (!snapshot || !Number.isFinite(snapshot.capturedAtMs) || !Number.isFinite(new Date(snapshot.capturedAtMs).getTime()) || typeof snapshot.timezone !== 'string') throw new PosterError('SNAPSHOT_INVALID', 'Invalid capture time or timezone');
  let expectedPhase: 'day' | 'night';
  try { expectedPhase = phase(snapshot.capturedAtMs, snapshot.timezone); }
  catch { throw new PosterError('SNAPSHOT_INVALID', 'Invalid timezone'); }
  if (snapshot.phase !== expectedPhase) throw new PosterError('SNAPSHOT_INVALID', 'Phase and capture time disagree');
  if (snapshot.land === null && snapshot.water === null) throw new PosterError('NO_CLAIMED_HABITATS', 'Neither habitat is claimed');
  if ((snapshot.land !== null && !validState(snapshot.land)) || (snapshot.water !== null && !validAquarium(snapshot.water))) throw new PosterError('SNAPSHOT_INVALID', 'Invalid habitat state (including coordinates, moisture, health or plant dry flags)');
}

/** Clone after the owning World has settled; never simulate an independent branch. */
export function createPosterSnapshot(land: PosterSnapshot['land'], water: PosterSnapshot['water'], capturedAtMs: number, timezone: string): PosterSnapshot {
  let snapshot: PosterSnapshot;
  try { snapshot = { capturedAtMs, timezone, phase: phase(capturedAtMs, timezone), land: structuredClone(land), water: structuredClone(water) }; }
  catch (cause) { throw new PosterError('SNAPSHOT_INVALID', 'Invalid capture time, timezone or state', { cause }); }
  validatePosterSnapshot(snapshot);
  return snapshot;
}
