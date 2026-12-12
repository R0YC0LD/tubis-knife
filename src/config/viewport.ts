import { VIEW_H, VIEW_W } from './constants';

/**
 * The play area is always 720x1280. Taller phones see extra backdrop above and below it,
 * so the playfield and the simulation stay identical on every screen.
 */
export function viewExtra(): number {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (w <= 0 || h <= w) return 0;
  return Math.round(Math.min(340, Math.max(0, (VIEW_W * h) / w - VIEW_H)));
}

export function applyFrameAspect(extra: number): void {
  document.getElementById('frame')?.style.setProperty('--frame-ratio', `${VIEW_W} / ${VIEW_H + extra}`);
}
