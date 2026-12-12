import {
  FOCUS_DURATION,
  FOCUS_SCALE,
  IMPACT_BOTTOM,
  IMPACT_TOP,
  KNIFE_SPEED,
  KNIFE_WIDTH,
  LAUNCH_Y,
  RING_OFFSET,
  SIM_DT,
  TARGET_Y,
  THROW_COOLDOWN,
} from '../config/constants';
import { TAU, angleDiff, inArc, wrapAngle } from '../core/math';
import { RotationController } from './rotation';
import type { BlockerSpec, ItemKind, ItemSpec, LevelSpec, PhaseSpec, PlateSpec } from './types';

export interface StuckKnife {
  angle: number;
  pre: boolean;
  id: number;
}

export interface FlyingKnife {
  s: number;
  id: number;
  passedRing: boolean;
  passedBlockers: number;
}

export interface LiveItem extends ItemSpec {
  alive: boolean;
}

export interface LivePlate extends PlateSpec {
  broken: boolean;
}

export type FailReason = 'knife' | 'armor' | 'ring' | 'blocker' | 'phase';

export type SimEvent =
  | { type: 'throw'; id: number }
  | {
      type: 'stick';
      id: number;
      angle: number;
      perfect: boolean;
      critical: boolean;
      gate: boolean;
      remaining: number;
    }
  | { type: 'item'; kind: ItemKind; value: number; angle: number; chain: number }
  | { type: 'shatter'; plate: number; released: number[] }
  | { type: 'fail'; reason: FailReason; id: number; worldAngle: number; s: number }
  | { type: 'bounce'; reason: FailReason; id: number }
  | { type: 'phase'; index: number; dropped: number[] }
  | { type: 'cleared' };

export interface SimOptions {
  /** Zen mode: a mistake bounces the knife back instead of ending the level. */
  forgiving?: boolean;
  throwCooldown?: number;
}

export function layoutFor(spec: Pick<LevelSpec, 'gravity' | 'radius'>) {
  const targetY = spec.gravity ? 720 : TARGET_Y;
  const launchY = spec.gravity ? 150 : LAUNCH_Y;
  const impactY = spec.gravity ? targetY - spec.radius : targetY + spec.radius;
  return {
    targetY,
    launchY,
    impactY,
    distance: Math.abs(impactY - launchY),
    direction: spec.gravity ? 1 : -1,
    impactAngle: spec.gravity ? IMPACT_TOP : IMPACT_BOTTOM,
  };
}

export function knifeSep(radius: number): number {
  return KNIFE_WIDTH / radius;
}

export function blockerOffset(b: BlockerSpec, t: number): number {
  return b.amp * Math.sin((TAU * t) / b.period + b.offset);
}

export function plateActive(p: PlateSpec, t: number): boolean {
  if (p.kind !== 'phase' && p.kind !== 'gate') return true;
  const period = p.period ?? 3;
  const x = (t + (p.offset ?? 0)) / period;
  return x - Math.floor(x) < (p.duty ?? 0.5);
}

export class LevelSim {
  readonly layout: ReturnType<typeof layoutFor>;
  readonly sep: number;
  readonly perfectSep: number;
  readonly itemSep: number;
  phaseIndex = 0;
  phase!: PhaseSpec;
  rot!: RotationController;
  ring?: RotationController;
  stuck: StuckKnife[] = [];
  flying: FlyingKnife[] = [];
  items: LiveItem[] = [];
  plates: LivePlate[] = [];
  toThrow = 0;
  /** Seconds of world time elapsed in the level. */
  time = 0;
  /** Seconds of wall-clock time fed to the sim. */
  realTime = 0;
  focusLeft = 0;
  status: 'playing' | 'cleared' | 'failed' = 'playing';
  events: SimEvent[] = [];
  chain = 0;
  private nextId = 1;
  private pending: number[] = [];
  private cooldown = 0;
  private readonly throwCooldown: number;

  constructor(readonly spec: LevelSpec, readonly options: SimOptions = {}) {
    this.layout = layoutFor(spec);
    this.sep = knifeSep(spec.radius);
    this.perfectSep = this.sep * 1.6;
    this.itemSep = (24 + KNIFE_WIDTH / 2) / spec.radius;
    this.throwCooldown = options.throwCooldown ?? THROW_COOLDOWN;
    this.enterPhase(0, 0);
  }

  get canThrow(): boolean {
    return this.status === 'playing' && this.toThrow > 0 && this.cooldown <= 0;
  }

  get worldScale(): number {
    return this.focusLeft > 0 ? FOCUS_SCALE : 1;
  }

  startFocus(): boolean {
    if (this.focusLeft > 0 || this.status !== 'playing') return false;
    this.focusLeft = FOCUS_DURATION;
    return true;
  }

  private enterPhase(index: number, startAngle: number): void {
    this.phaseIndex = index;
    this.phase = this.spec.phases[index];
    this.rot = new RotationController(this.phase.rotation, startAngle);
    this.ring = this.phase.ring ? new RotationController(this.phase.ring.rotation, this.ring?.angle ?? 0.4) : undefined;
    this.stuck = this.phase.prestuck.map((angle) => ({ angle, pre: true, id: this.nextId++ }));
    this.rot.stuck = this.stuck.length;
    this.items = this.phase.items.map((it) => ({ ...it, alive: true }));
    this.plates = this.phase.plates.map((p) => ({ ...p, broken: false }));
    this.toThrow = this.phase.knives;
  }

  throw(): boolean {
    if (!this.canThrow) return false;
    this.toThrow--;
    this.cooldown = this.throwCooldown;
    const id = this.nextId++;
    this.flying.push({ s: 0, id, passedRing: false, passedBlockers: 0 });
    this.events.push({ type: 'throw', id });
    return true;
  }

  /**
   * Advance wall-clock time to `target`, firing throws at the listed wall-clock times.
   * Steps are fixed, so the outcome does not depend on how the caller slices time.
   */
  advanceTo(target: number, throwTimes: number[] = []): void {
    this.pending.push(...throwTimes);
    while (this.realTime + SIM_DT <= target + 1e-9) {
      this.firePending();
      this.step();
    }
    this.firePending();
  }

  /** Throws wait for the first step boundary at or after their timestamp, never earlier. */
  private firePending(): void {
    let n = 0;
    while (n < this.pending.length && this.pending[n] <= this.realTime + 1e-9) {
      this.throw();
      n++;
    }
    if (n > 0) this.pending.splice(0, n);
  }

  /** Fraction of the next fixed step already elapsed, for render interpolation. */
  alpha(target: number): number {
    return Math.min(1, Math.max(0, (target - this.realTime) / SIM_DT));
  }

  step(): void {
    this.realTime += SIM_DT;
    if (this.status !== 'playing') return;
    const dt = SIM_DT * this.worldScale;
    if (this.focusLeft > 0) this.focusLeft = Math.max(0, this.focusLeft - SIM_DT);
    this.time += dt;
    this.cooldown -= dt;
    this.rot.step(dt);
    this.ring?.step(dt);

    const { distance } = this.layout;
    const travel = KNIFE_SPEED * dt;
    for (let i = 0; i < this.flying.length; i++) {
      const k = this.flying[i];
      k.s += travel;
      const blockers = this.phase.blockers;
      while (k.passedBlockers < blockers.length && k.s >= blockers[k.passedBlockers].at * distance) {
        const b = blockers[k.passedBlockers];
        k.passedBlockers++;
        if (Math.abs(blockerOffset(b, this.time)) < b.halfWidth + KNIFE_WIDTH / 2) {
          if (this.miss(k, 'blocker')) return;
          i--;
          break;
        }
      }
      if (!this.flying.includes(k)) continue;
      if (this.ring && !k.passedRing && k.s >= distance - RING_OFFSET) {
        k.passedRing = true;
        if (this.ringBlocks()) {
          if (this.miss(k, 'ring')) return;
          i--;
          continue;
        }
      }
      if (k.s >= distance) {
        this.flying.splice(i, 1);
        i--;
        this.impact(k);
        if (this.status !== 'playing') return;
      }
    }
  }

  private ringBlocks(): boolean {
    if (!this.ring || !this.phase.ring) return false;
    const r = this.spec.radius + RING_OFFSET;
    const pad = KNIFE_WIDTH / 2 / r;
    const local = wrapAngle(this.layout.impactAngle - this.ring.angle);
    return this.phase.ring.segments.some((seg) => inArc(local, seg.start - pad, seg.width + pad * 2));
  }

  /** Returns true when the miss ended the level. */
  private miss(k: FlyingKnife, reason: FailReason): boolean {
    this.flying = this.flying.filter((f) => f !== k);
    if (this.options.forgiving) {
      this.toThrow++;
      this.chain = 0;
      this.events.push({ type: 'bounce', reason, id: k.id });
      return false;
    }
    this.status = 'failed';
    this.events.push({ type: 'fail', reason, id: k.id, worldAngle: this.layout.impactAngle, s: k.s });
    return true;
  }

  localImpactAngle(): number {
    return wrapAngle(this.layout.impactAngle - this.rot.angle);
  }

  /** Smallest angular distance from a local angle to a stuck knife or an armor edge. */
  clearance(local: number, t = this.time): number {
    let best = Infinity;
    for (const s of this.stuck) best = Math.min(best, Math.abs(angleDiff(s.angle, local)));
    for (const p of this.plates) {
      if (p.broken || !(p.kind === 'armor' || (p.kind === 'phase' && plateActive(p, t)))) continue;
      if (inArc(local, p.start, p.width)) return 0;
      best = Math.min(best, Math.abs(angleDiff(p.start, local)), Math.abs(angleDiff(p.start + p.width, local)));
    }
    return best;
  }

  private impact(k: FlyingKnife): void {
    const local = this.localImpactAngle();
    const pad = (KNIFE_WIDTH / 2 / this.spec.radius) * 0.6;
    for (const p of this.plates) {
      if (p.broken) continue;
      if (p.kind === 'armor' && inArc(local, p.start - pad, p.width + pad * 2)) {
        this.flying.push(k);
        this.miss(k, 'armor');
        return;
      }
      if (p.kind === 'phase' && plateActive(p, this.time) && inArc(local, p.start - pad, p.width + pad * 2)) {
        this.flying.push(k);
        this.miss(k, 'phase');
        return;
      }
    }
    let nearest = Infinity;
    for (const s of this.stuck) nearest = Math.min(nearest, Math.abs(angleDiff(s.angle, local)));
    if (nearest < this.sep) {
      this.flying.push(k);
      this.miss(k, 'knife');
      return;
    }

    let critical = false;
    let gate = false;
    for (let i = 0; i < this.plates.length; i++) {
      const p = this.plates[i];
      if (p.broken || !inArc(local, p.start, p.width)) continue;
      if (p.kind === 'weak') critical = true;
      if (p.kind === 'gate' && plateActive(p, this.time)) gate = true;
      if (p.kind === 'shatter') {
        p.broken = true;
        const released = this.stuck.filter((s) => inArc(s.angle, p.start, p.width));
        this.stuck = this.stuck.filter((s) => !released.includes(s));
        this.rot.onKnivesRemoved(released.length);
        this.events.push({ type: 'shatter', plate: i, released: released.map((s) => s.angle) });
      }
    }

    let hitItem = false;
    for (const it of this.items) {
      if (!it.alive || Math.abs(angleDiff(it.angle, local)) >= this.itemSep) continue;
      it.alive = false;
      hitItem = true;
      this.chain++;
      this.events.push({ type: 'item', kind: it.kind, value: it.value, angle: it.angle, chain: this.chain });
    }
    if (!hitItem && this.items.some((i) => i.alive)) this.chain = 0;

    const perfect = nearest < this.perfectSep || this.armorEdgeNear(local);
    this.stuck.push({ angle: local, pre: false, id: k.id });
    this.rot.onHit();
    const remaining = this.toThrow + this.flying.length;
    this.events.push({ type: 'stick', id: k.id, angle: local, perfect, critical, gate, remaining });

    if (remaining === 0) {
      if (this.phaseIndex + 1 < this.spec.phases.length) {
        const dropped = this.stuck.map((s) => s.angle);
        this.enterPhase(this.phaseIndex + 1, this.rot.angle);
        this.events.push({ type: 'phase', index: this.phaseIndex, dropped });
      } else {
        this.status = 'cleared';
        this.events.push({ type: 'cleared' });
      }
    }
  }

  private armorEdgeNear(local: number): boolean {
    for (const p of this.plates) {
      if (p.broken || p.kind !== 'armor') continue;
      const d = Math.min(Math.abs(angleDiff(p.start, local)), Math.abs(angleDiff(p.start + p.width, local)));
      if (d < this.perfectSep * 0.8) return true;
    }
    return false;
  }

  drainEvents(): SimEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }
}
