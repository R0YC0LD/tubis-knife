import { MAX_OMEGA, MUSIC_BPM } from '../config/constants';
import { TAU, clamp, lerp, smoothstep } from '../core/math';

export const BEHAVIORS = [
  'steady',
  'steadyReverse',
  'accelerate',
  'decelerate',
  'sine',
  'suddenStop',
  'stopGo',
  'pendulum',
  'rhythmic',
  'timedReverse',
  'telegraphBurst',
  'spinHold',
  'hitSpeedUp',
  'knifeWeight',
  'counterRings',
  'dualWave',
  'gear',
  'softRecoil',
  'iceSlide',
  'fastSlow',
  'beatSync',
  'phaseShift',
  'slowmoPulse',
  'impactReverse',
] as const;

export type BehaviorId = (typeof BEHAVIORS)[number];

export interface RotationSpec {
  behavior: BehaviorId;
  /** Base angular speed in rad/s. */
  speed: number;
  dir: 1 | -1;
  /** Main cycle length in seconds. Meaning depends on the behavior. */
  period: number;
  /** Optional sine wobble added on top, as a fraction of speed. */
  overlay?: { amp: number; period: number };
}

/** How hard a behavior is to read, used by the difficulty budget. */
export const BEHAVIOR_COST: Record<BehaviorId, number> = {
  steady: 0,
  steadyReverse: 0,
  accelerate: 0.6,
  decelerate: 0.6,
  sine: 0.7,
  suddenStop: 1.1,
  stopGo: 0.9,
  pendulum: 1.0,
  rhythmic: 0.9,
  timedReverse: 1.3,
  telegraphBurst: 1.2,
  spinHold: 1.0,
  hitSpeedUp: 0.8,
  knifeWeight: 0.7,
  counterRings: 0.5,
  dualWave: 1.4,
  gear: 0.9,
  softRecoil: 0.8,
  iceSlide: 1.2,
  fastSlow: 1.1,
  beatSync: 1.0,
  phaseShift: 1.5,
  slowmoPulse: 0.8,
  impactReverse: 1.3,
};

/** Level from which a behavior may appear in endless play, so new players meet them one by one. */
export const BEHAVIOR_UNLOCK: Record<BehaviorId, number> = {
  steady: 1,
  steadyReverse: 2,
  accelerate: 4,
  decelerate: 6,
  sine: 7,
  softRecoil: 9,
  stopGo: 11,
  hitSpeedUp: 13,
  knifeWeight: 14,
  counterRings: 16,
  pendulum: 17,
  rhythmic: 19,
  gear: 21,
  spinHold: 23,
  slowmoPulse: 24,
  suddenStop: 27,
  fastSlow: 29,
  telegraphBurst: 31,
  beatSync: 33,
  iceSlide: 36,
  timedReverse: 38,
  impactReverse: 41,
  dualWave: 44,
  phaseShift: 48,
};

const REVERSE_PATTERN = [1, 1.6, 0.8, 1.3];

const frac = (x: number) => x - Math.floor(x);
/** Velocity profile whose integral over [0, len] is 1: smooth start and stop. */
const bell = (u: number, len: number) => (u >= 0 && u <= len ? (1 - Math.cos((TAU * u) / len)) / len : 0);

export class RotationController {
  angle: number;
  omega = 0;
  t = 0;
  hits = 0;
  stuck = 0;
  private recoil = 0;
  private hitSign = 1;
  private prevHitSign = 1;
  private lastHitT = -10;
  private filtered: number;

  constructor(public readonly spec: RotationSpec, startAngle = 0) {
    this.angle = startAngle;
    this.filtered = spec.speed * spec.dir * (spec.behavior === 'iceSlide' ? 0.5 : 1);
    this.omega = this.raw();
  }

  clone(): RotationController {
    const c = new RotationController(this.spec, this.angle);
    Object.assign(c, this);
    return c;
  }

  /** 0..1 warning level shown by the renderer before an abrupt change. */
  telegraph(): number {
    const { behavior, period: P } = this.spec;
    if (behavior === 'telegraphBurst') {
      const u = this.t % P;
      return u > P - 1.0 && u < P - 0.6 ? 1 : 0;
    }
    if (behavior === 'suddenStop') {
      const u = this.t % (P + 0.55);
      return u > P - 0.35 && u < P ? 1 : 0;
    }
    return 0;
  }

  onHit(): void {
    this.hits++;
    this.stuck++;
    const s = this.spec.speed;
    switch (this.spec.behavior) {
      case 'softRecoil':
        this.recoil -= this.spec.dir * s * 0.9;
        break;
      case 'iceSlide':
        this.filtered += Math.sign(this.filtered || this.spec.dir) * 0.5;
        break;
      case 'impactReverse':
        this.prevHitSign = this.currentHitSign();
        this.hitSign = -this.hitSign;
        this.lastHitT = this.t;
        break;
    }
  }

  onKnivesRemoved(count: number): void {
    this.stuck = Math.max(0, this.stuck - count);
  }

  step(dt: number): void {
    const b = this.spec.behavior;
    let w = this.raw();
    if (b === 'iceSlide' || b === 'hitSpeedUp' || b === 'knifeWeight') {
      const k = b === 'iceSlide' ? 1.1 : 4;
      this.filtered += (w - this.filtered) * (1 - Math.exp(-dt * k));
      w = this.filtered;
    }
    if (b === 'softRecoil') {
      w += this.recoil;
      this.recoil *= Math.exp(-dt * 5);
    }
    this.omega = clamp(w, -MAX_OMEGA, MAX_OMEGA);
    this.angle += this.omega * dt;
    if (this.angle > 1e4 || this.angle < -1e4) this.angle %= TAU;
    this.t += dt;
  }

  private currentHitSign(): number {
    const k = smoothstep((this.t - this.lastHitT) / 0.18);
    return lerp(this.prevHitSign, this.hitSign, k);
  }

  private raw(): number {
    const { behavior, speed: s, dir: d, period: P, overlay } = this.spec;
    const t = this.t;
    let w: number;
    switch (behavior) {
      case 'steady':
      case 'counterRings':
        w = s * d;
        break;
      case 'steadyReverse':
        w = -s * d;
        break;
      case 'accelerate': {
        const u = frac(t / P);
        const f = u < 0.8 ? 0.3 + 0.75 * smoothstep(u / 0.8) : 1.05 - 0.75 * smoothstep((u - 0.8) / 0.2);
        w = s * d * f;
        break;
      }
      case 'decelerate': {
        const u = frac(t / P);
        const f = u < 0.2 ? 0.3 + 0.75 * smoothstep(u / 0.2) : 1.05 - 0.75 * smoothstep((u - 0.2) / 0.8);
        w = s * d * f;
        break;
      }
      case 'sine':
        w = s * d * (0.6 + 0.45 * Math.sin((TAU * t) / P));
        break;
      case 'suddenStop': {
        const cycle = P + 0.55;
        const u = t % cycle;
        const f = u < P ? smoothstep(u / 0.15) : 1 - smoothstep((u - P) / 0.08);
        w = s * d * f;
        break;
      }
      case 'stopGo': {
        const u = t % P;
        const on = 0.6 * P;
        w = s * d * smoothstep(u / 0.2) * (1 - smoothstep((u - on) / 0.2));
        break;
      }
      case 'pendulum': {
        const amp = clamp((s * P) / TAU * 1.2, 0.8, 2.6);
        w = (amp * TAU) / P * Math.cos((TAU * t) / P) * d;
        break;
      }
      case 'rhythmic': {
        const x = frac(t / P);
        w = s * d * (0.25 + 1.4 * (1 - Math.exp(-30 * x)) * Math.exp(-5 * x));
        break;
      }
      case 'timedReverse': {
        const cycle = REVERSE_PATTERN.reduce((a, v) => a + v * P, 0);
        let u = t % cycle;
        let k = 0;
        while (u > REVERSE_PATTERN[k] * P) {
          u -= REVERSE_PATTERN[k] * P;
          k++;
        }
        const cur = k % 2 === 0 ? 1 : -1;
        w = s * d * lerp(-cur, cur, smoothstep(u / 0.22));
        break;
      }
      case 'telegraphBurst': {
        const u = t % P;
        if (u < P - 1.0) w = s * d * 0.65;
        else if (u < P - 0.6) {
          const k = (u - (P - 1.0)) / 0.4;
          w = s * d * (0.65 * (1 - smoothstep(k)) + 0.3 * Math.sin(k * TAU * 2));
        } else {
          const k = (u - (P - 0.6)) / 0.6;
          w = s * d * (1.7 * Math.sin(Math.PI * k) + 0.65 * smoothstep(k));
        }
        break;
      }
      case 'spinHold': {
        const spin = 0.5;
        const step = Math.min(s * P, (MAX_OMEGA * spin) / 2 * 0.95);
        w = step * bell(t % P, spin) * d;
        break;
      }
      case 'hitSpeedUp':
        w = s * d * Math.min(1.6, 0.65 + 0.09 * this.hits);
        break;
      case 'knifeWeight':
        w = s * d * (Math.max(0.45, 1.25 - 0.07 * this.stuck) + 0.18 * Math.sin(this.angle) * Math.min(1, this.stuck / 6));
        break;
      case 'dualWave':
        w = s * d * (0.35 + 0.55 * Math.sin((TAU * t) / P) + 0.4 * Math.sin((TAU * t) / (P * 0.37) + 1.3));
        break;
      case 'gear': {
        const teeth = Math.round(clamp(TAU / (s * 0.6), 8, 16));
        const step = TAU / teeth;
        const tick = clamp(step / s, 0.3, 1.2);
        const move = Math.min(tick * 0.8, Math.max((step * 2) / (MAX_OMEGA * 0.95), 0.12));
        w = step * bell(t % tick, move) * d;
        break;
      }
      case 'softRecoil':
        w = s * d;
        break;
      case 'iceSlide': {
        const k = Math.floor(t / P) % 2;
        w = k === 0 ? s * d : -0.35 * s * d;
        break;
      }
      case 'fastSlow': {
        const u = t % P;
        const fastEnd = 0.7 * P;
        const f = u < fastEnd ? lerp(0.35, 1.35, smoothstep(u / 0.18)) : lerp(1.35, 0.35, smoothstep((u - fastEnd) / 0.18));
        w = s * d * f;
        break;
      }
      case 'beatSync': {
        const beat = 60 / MUSIC_BPM;
        const x = frac(t / beat);
        const pulse = 0.35 + (1 - Math.exp(-25 * x)) * (1 - x) * (1 - x);
        const bar = beat * 8;
        const k = Math.floor(t / bar) % 2 === 0 ? 1 : -1;
        const sign = lerp(-k, k, smoothstep((t % bar) / 0.3));
        w = s * d * pulse * 1.2 * sign;
        break;
      }
      case 'phaseShift': {
        const k = Math.floor(t / P) % 2;
        const u = t % P;
        const blend = smoothstep(u / 0.45);
        const a = s * 1.1 * d;
        const b = 1.4 * (TAU / 1.6) * Math.cos((TAU * t) / 1.6) * d * 0.55;
        w = k === 0 ? lerp(b, a, blend) : lerp(a, b, blend);
        break;
      }
      case 'slowmoPulse': {
        const u = t % P;
        const start = P - 0.9;
        const f = u < start ? 1 : 1 - 0.88 * smoothstep((u - start) / 0.15) * (1 - smoothstep((u - (P - 0.2)) / 0.2));
        w = s * d * f;
        break;
      }
      case 'impactReverse':
        w = s * d * this.currentHitSign();
        break;
    }
    if (overlay) w += overlay.amp * s * Math.sin((TAU * t) / overlay.period);
    return w;
  }
}

/** Highest angular speed a spec can reach without hit reactions, sampled over a few cycles. */
export function peakOmega(spec: RotationSpec, seconds = 12): number {
  const c = new RotationController(spec);
  let peak = 0;
  for (let i = 0; i < seconds * 60; i++) {
    c.step(1 / 60);
    peak = Math.max(peak, Math.abs(c.omega));
  }
  return peak;
}
