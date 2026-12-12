export const TAU = Math.PI * 2;

export function wrapAngle(a: number): number {
  a %= TAU;
  return a < 0 ? a + TAU : a;
}

/** Signed shortest difference b - a in (-PI, PI]. */
export function angleDiff(a: number, b: number): number {
  let d = wrapAngle(b - a);
  if (d > Math.PI) d -= TAU;
  return d;
}

export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (t: number) => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
export const easeInOutSine = (t: number) => -(Math.cos(Math.PI * clamp(t, 0, 1)) - 1) / 2;

/** True when angle a lies inside the arc that starts at `start` and spans `width` counter-clockwise (all radians). */
export function inArc(a: number, start: number, width: number): boolean {
  return wrapAngle(a - start) <= width;
}
