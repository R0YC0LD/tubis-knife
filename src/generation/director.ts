import { BOSSES, BOSS_BY_ID, type BossDef } from '../data/bosses';
import { EVENTS, EVENT_BY_ID, type EventDef } from '../data/events';
import { MATERIALS, MATERIAL_BY_ID, type MaterialDef } from '../data/materials';
import type { ModeRules } from '../config/modes';
import { MAX_OMEGA } from '../config/constants';
import { TAU, clamp, inArc, wrapAngle } from '../core/math';
import { createRng, mixSeed, type Rng } from '../core/rng';
import { BEHAVIORS, BEHAVIOR_COST, BEHAVIOR_UNLOCK, peakOmega, type BehaviorId, type RotationSpec } from '../physics/rotation';
import { knifeSep } from '../physics/sim';
import type { BlockerSpec, ItemSpec, LevelSpec, MechanicId, MusicMood, PhaseSpec, PlateSpec, RingSpec } from '../physics/types';
import { playWithBot } from './validate';

export interface MechanicInfo {
  cost: number;
  unlock: number;
  hard: boolean;
}

export const MECHANICS: Record<MechanicId, MechanicInfo> = {
  fruit: { cost: 0, unlock: 1, hard: false },
  weakSpot: { cost: 0.2, unlock: 5, hard: false },
  chain: { cost: 0.3, unlock: 9, hard: false },
  gates: { cost: 0.4, unlock: 12, hard: false },
  shields: { cost: 1.4, unlock: 14, hard: true },
  shatter: { cost: 0.6, unlock: 18, hard: true },
  blockers: { cost: 1.6, unlock: 22, hard: true },
  doubleRing: { cost: 2.0, unlock: 26, hard: true },
  gravity: { cost: 0.8, unlock: 30, hard: true },
  phase: { cost: 1.7, unlock: 34, hard: true },
  precision: { cost: 1.5, unlock: 40, hard: true },
};

const INCOMPATIBLE: [MechanicId, MechanicId][] = [
  ['shields', 'doubleRing'],
  ['precision', 'phase'],
  ['precision', 'doubleRing'],
  ['precision', 'blockers'],
  ['gravity', 'precision'],
];

export function compatible(list: MechanicId[], add: MechanicId): boolean {
  if (list.includes(add)) return false;
  return !INCOMPATIBLE.some(([a, b]) => (a === add && list.includes(b)) || (b === add && list.includes(a)));
}

/** Hand-picked pairings the director steers toward every 10-20 levels. */
const FEATURED: { key: string; material: string; behavior: BehaviorId; mechanics: MechanicId[]; unlock: number }[] = [
  { key: 'ice-reverse', material: 'ice', behavior: 'timedReverse', mechanics: ['weakSpot'], unlock: 38 },
  { key: 'ice-slide', material: 'ice', behavior: 'iceSlide', mechanics: ['shatter'], unlock: 36 },
  { key: 'metal-shield', material: 'rustMetal', behavior: 'stopGo', mechanics: ['shields'], unlock: 14 },
  { key: 'crystal-rings', material: 'crystal', behavior: 'sine', mechanics: ['doubleRing'], unlock: 26 },
  { key: 'log-rhythm', material: 'log', behavior: 'rhythmic', mechanics: ['fruit', 'gates'], unlock: 19 },
  { key: 'lava-melt', material: 'lavaRock', behavior: 'slowmoPulse', mechanics: ['shatter'], unlock: 24 },
  { key: 'meteor-blockers', material: 'meteor', behavior: 'dualWave', mechanics: ['blockers'], unlock: 44 },
  { key: 'gear-rings', material: 'gear', behavior: 'counterRings', mechanics: ['doubleRing'], unlock: 26 },
  { key: 'vinyl-beat', material: 'vinyl', behavior: 'beatSync', mechanics: ['gates', 'chain'], unlock: 33 },
  { key: 'plate-swing', material: 'ceramicPlate', behavior: 'pendulum', mechanics: ['shatter'], unlock: 18 },
  { key: 'cosmic-gravity', material: 'cosmicCore', behavior: 'dualWave', mechanics: ['gravity'], unlock: 44 },
  { key: 'clock-phase', material: 'clockwork', behavior: 'gear', mechanics: ['phase'], unlock: 34 },
  { key: 'hive-chain', material: 'honeycomb', behavior: 'fastSlow', mechanics: ['chain', 'fruit'], unlock: 29 },
  { key: 'obsidian-precision', material: 'obsidian', behavior: 'suddenStop', mechanics: ['precision'], unlock: 40 },
  { key: 'marble-pendulum', material: 'marble', behavior: 'pendulum', mechanics: ['weakSpot', 'gates'], unlock: 17 },
  { key: 'granite-weight', material: 'granite', behavior: 'knifeWeight', mechanics: ['shields'], unlock: 15 },
];

export function difficultyAt(n: number, rules: ModeRules): { d: number; rest: boolean } {
  const raw = 1 + 2.4 * Math.log(1 + (n - 1) / 7) + 0.55 * Math.sin((TAU * n) / 11);
  const rest = rules.rests && n > 5 && n % 5 === 1;
  let d = raw * rules.difficultyScale + rules.difficultyOffset;
  if (rest) d *= 0.65;
  d = rules.difficultyCap * Math.tanh(Math.max(0.6, d) / rules.difficultyCap);
  return { d, rest };
}

export interface PracticeSetup {
  behavior: BehaviorId;
  mechanic?: MechanicId;
  difficulty: number;
}

interface PhaseInput {
  rng: Rng;
  d: number;
  radius: number;
  behavior: BehaviorId;
  mechanics: MechanicId[];
  knives: number;
  armor: number;
  event?: EventDef;
  n: number;
}

export class GameDirector {
  readonly recentMaterials: string[] = [];
  readonly recentBehaviors: BehaviorId[] = [];
  readonly recentEvents: string[] = [];
  readonly recentBosses: string[] = [];
  readonly recentEnvs: string[] = [];
  readonly combos = new Set<string>();
  readonly featuredUsed = new Set<string>();
  readonly introduced = new Set<MechanicId>(['fruit']);
  private activeEvent?: EventDef;
  private eventLeft = 0;
  private lastEventEnd = 0;
  private lastNovelty = 0;
  private noveltyGap: number;
  private bossCount = 0;
  private built = 0;

  constructor(readonly runSeed: number, readonly rules: ModeRules, readonly practice?: PracticeSetup) {
    this.noveltyGap = createRng(mixSeed(runSeed, 777)).int(10, 20);
  }

  /** Levels must be built in order, 1, 2, 3 ... so the run is reproducible from its seed alone. */
  build(n: number): LevelSpec {
    if (n !== this.built + 1) throw new Error(`Director expected level ${this.built + 1}, got ${n}`);
    this.built = n;
    const rng = createRng(mixSeed(this.runSeed, n));
    const spec = this.practice ? this.buildPractice(n, rng) : this.buildLevel(n, rng);
    this.remember(spec);
    return spec;
  }

  private rollEvent(n: number, rng: Rng, boss: boolean): EventDef | undefined {
    if (this.eventLeft > 0 && this.activeEvent) {
      this.eventLeft--;
      if (this.eventLeft === 0) this.lastEventEnd = n;
      return this.activeEvent;
    }
    this.activeEvent = undefined;
    if (!this.rules.events || n < 6 || n - this.lastEventEnd < 4) return undefined;
    if (!rng.fork('event').chance(boss ? 0.05 : 0.17)) return undefined;
    const pool = EVENTS.filter((e) => e.unlock <= n && !this.recentEvents.slice(-4).includes(e.id) && (!boss || e.id !== 'bossMarathon'));
    if (this.rules.forgiving) {
      const calm = pool.filter((e) => (e.difficulty ?? 0) <= 0);
      if (calm.length) return this.startEvent(rng.weighted(calm, (e) => e.weight), n);
    }
    if (!pool.length) return undefined;
    return this.startEvent(rng.weighted(pool, (e) => e.weight), n);
  }

  private startEvent(e: EventDef, n: number): EventDef {
    this.activeEvent = e;
    this.eventLeft = e.span - 1;
    if (this.eventLeft === 0) this.lastEventEnd = n;
    this.recentEvents.push(e.id);
    return e;
  }

  private buildLevel(n: number, rng: Rng): LevelSpec {
    const every = this.rules.bossEvery;
    let boss = every > 0 && n % every === 0;
    const event = this.rollEvent(n, rng, boss);
    if (event?.id === 'bossMarathon') boss = true;
    const { d: baseD, rest } = difficultyAt(n, this.rules);
    const d = clamp(baseD + (event?.difficulty ?? 0) + (boss ? 0.35 : 0), 0.6, 9);

    for (let attempt = 0; attempt < 8; attempt++) {
      const r = rng.fork(attempt);
      const spec = boss ? this.makeBoss(n, r, d, event) : this.makeNormal(n, r, d, rest, event, attempt);
      if (playWithBot(spec).cleared) return spec;
    }
    const safe = this.makeSafe(n, rng.fork('safe'), Math.min(d, 2.5), event);
    return safe;
  }

  private pickMaterial(n: number, rng: Rng): MaterialDef {
    const unlocked = MATERIALS.filter((m) => m.unlock <= Math.max(n, 1));
    const recent = this.recentMaterials.slice(-Math.min(6, unlocked.length - 1));
    return rng.weighted(unlocked, (m) => (recent.includes(m.id) ? 0 : 1 + (this.recentMaterials.includes(m.id) ? 0 : 1.5)));
  }

  private pickBehavior(n: number, rng: Rng, material: MaterialDef, budget: number): BehaviorId {
    const pool = BEHAVIORS.filter((b) => BEHAVIOR_UNLOCK[b] <= n && BEHAVIOR_COST[b] <= Math.max(0.3, budget));
    const recent = this.recentBehaviors.slice(-3);
    const repeatsLast = (b: BehaviorId) => pool.length > 1 && b === this.recentBehaviors.at(-1) && material.id === this.recentMaterials.at(-1);
    return rng.weighted(pool.length ? pool : (['steady'] as BehaviorId[]), (b) => {
      if (repeatsLast(b)) return 0;
      if (recent.includes(b)) return 0.05;
      let w = material.behaviors.includes(b) ? 4 : 1;
      if (BEHAVIOR_UNLOCK[b] > n - 6 && BEHAVIOR_UNLOCK[b] <= n) w += 3;
      return w;
    });
  }

  private pickMechanics(n: number, rng: Rng, material: MaterialDef, budget: number, maxHard: number): MechanicId[] {
    const out: MechanicId[] = [];
    const fresh = (Object.keys(MECHANICS) as MechanicId[]).find((m) => MECHANICS[m].unlock <= n && !this.introduced.has(m));
    if (fresh) {
      // A mechanic is introduced on its own the first time, so the player can read it.
      this.introduced.add(fresh);
      return fresh === 'fruit' ? ['fruit'] : [fresh, 'fruit'].filter((x, i, a) => a.indexOf(x) === i) as MechanicId[];
    }
    let left = budget;
    let hard = 0;
    const pool = (Object.keys(MECHANICS) as MechanicId[]).filter((m) => MECHANICS[m].unlock <= n);
    for (let i = 0; i < 4; i++) {
      const choices = pool.filter((m) => compatible(out, m) && MECHANICS[m].cost <= left && (!MECHANICS[m].hard || hard < maxHard));
      if (!choices.length) break;
      const pick = rng.weighted(choices, (m) => (material.mechanics.includes(m) ? 3 : 1) * (MECHANICS[m].hard ? 1.2 : 0.8));
      if (!rng.chance(i === 0 ? 0.92 : 0.55)) break;
      out.push(pick);
      left -= MECHANICS[pick].cost;
      if (MECHANICS[pick].hard) hard++;
    }
    if (!out.includes('fruit') && rng.chance(0.55)) out.push('fruit');
    return out;
  }

  private makeNormal(n: number, rng: Rng, d: number, rest: boolean, event: EventDef | undefined, attempt: number): LevelSpec {
    let material = event?.material ? MATERIAL_BY_ID[event.material] : this.pickMaterial(n, rng);
    let budget = Math.max(0, d - 1.4) * 0.85 * (attempt > 3 ? 0.6 : 1);
    let behavior: BehaviorId;
    let mechanics: MechanicId[];
    let novelty: string | undefined;

    const featured = n - this.lastNovelty >= this.noveltyGap && attempt < 4
      ? FEATURED.find((f) => f.unlock <= n && !this.featuredUsed.has(f.key) && f.mechanics.every((m) => MECHANICS[m].unlock <= n))
      : undefined;
    if (featured && !event && !rest) {
      material = MATERIAL_BY_ID[featured.material];
      behavior = featured.behavior;
      mechanics = [...featured.mechanics];
      novelty = featured.key;
    } else {
      behavior = this.pickBehavior(n, rng, material, budget * 0.6);
      budget -= BEHAVIOR_COST[behavior] * 0.6;
      mechanics = this.pickMechanics(n, rng, material, rest ? Math.min(budget, 0.5) : budget, rest ? 0 : d > 5.5 ? 2 : 1);
    }

    if (event) {
      if (event.behavior && BEHAVIOR_UNLOCK[event.behavior] <= n + 10) behavior = event.behavior;
      for (const m of event.mechanics ?? []) if (compatible(mechanics, m)) mechanics.push(m);
    }
    if (mechanics.includes('doubleRing') && rng.chance(0.5)) behavior = 'counterRings';

    const radius = Math.round(clamp(150 * material.size * (1 - 0.07 * clamp((d - 3) / 5, 0, 1)) + rng.range(-6, 6), 128, 168));
    let knives = clamp(Math.round(4 + 0.85 * d + rng.range(-1, 1)), 4, 13);
    if (event?.id === 'frenzy') knives = clamp(knives + 6, 10, 18);
    if (rest) knives = Math.max(4, knives - 1);

    const phase = this.makePhase({ rng, d, radius, behavior, mechanics, knives, armor: 0, event, n });
    const spec: LevelSpec = {
      index: n,
      seed: rng.seed,
      materialId: material.id,
      radius,
      difficulty: d,
      rest,
      eventId: event?.id,
      mechanics,
      gravity: mechanics.includes('gravity'),
      phases: [phase],
      music: this.mood(d, rest, false, event),
      env: event?.env ?? material.env,
      novelty,
      mystery: event?.id === 'mysteryTarget' || undefined,
    };
    if (this.rules.timed) spec.timeLimit = Math.round(6 + knives * 0.9);
    return spec;
  }

  private makeBoss(n: number, rng: Rng, d: number, event: EventDef | undefined): LevelSpec {
    const pool = BOSSES.filter((b) => b.unlock <= Math.max(n, 5) || this.rules.bossEvery === 1);
    const usable = pool.length ? pool : [BOSSES[0]];
    const recent = this.recentBosses.slice(-Math.min(4, usable.length - 1));
    const unseen = (b: BossDef) => !this.recentBosses.includes(b.id);
    const def = rng.weighted(usable, (b) => (recent.includes(b.id) ? 0 : unseen(b) ? 3 : 1));
    const tier = Math.floor(this.bossCount / BOSSES.length) + (n > 60 ? 1 : 0);
    const phaseCount = n < 12 && this.rules.bossEvery !== 1 ? 2 : clamp(3 + Math.floor(tier / 2), 3, 4);
    const material = MATERIAL_BY_ID[def.material];
    const radius = Math.round(clamp(162 * material.size, 140, 172));
    const phases: PhaseSpec[] = [];
    for (let i = 0; i < phaseCount; i++) {
      const tpl = def.phases[Math.min(i, def.phases.length - 1)];
      const pr = rng.fork(`phase${i}`);
      const allowedBehaviors = tpl.behaviors.filter((b) => BEHAVIOR_UNLOCK[b] <= n + 12);
      const behavior = pr.pick(allowedBehaviors.length ? allowedBehaviors : (['steady'] as BehaviorId[]));
      const mechanics = tpl.mechanics.filter((m) => MECHANICS[m].unlock <= n + 6);
      if (tier > 0 || i >= def.phases.length) {
        const extra = (Object.keys(MECHANICS) as MechanicId[]).filter((m) => MECHANICS[m].unlock <= n && compatible(mechanics, m) && m !== 'gravity');
        if (extra.length) mechanics.push(pr.pick(extra));
      }
      const pd = d * (0.82 + i * 0.1);
      const knives = clamp(Math.round(3 + pd * 0.55 + pr.range(0, 1.5)), 4, 10);
      phases.push(this.makePhase({ rng: pr, d: pd, radius, behavior, mechanics, knives, armor: tpl.armor * (1 + tier * 0.15), event, n }));
    }
    const gravity = phases.some((p) => p.blockers.length === 0) && def.phases.some((p) => p.mechanics.includes('gravity')) && n >= 30;
    const allMech = Array.from(new Set(def.phases.flatMap((p) => p.mechanics)));
    this.bossCount++;
    const spec: LevelSpec = {
      index: n,
      seed: rng.seed,
      materialId: material.id,
      radius,
      difficulty: d,
      rest: false,
      bossId: def.id,
      eventId: event?.id,
      mechanics: allMech,
      gravity,
      phases,
      music: 'boss',
      env: def.env,
    };
    if (this.rules.timed) spec.timeLimit = Math.round(8 + phases.reduce((a, p) => a + p.knives, 0) * 0.9);
    return spec;
  }

  private makeSafe(n: number, rng: Rng, d: number, event?: EventDef): LevelSpec {
    const material = this.pickMaterial(n, rng);
    const radius = 150;
    const phase: PhaseSpec = {
      knives: clamp(Math.round(4 + d * 0.6), 4, 8),
      rotation: { behavior: 'steady', speed: 1.4 + d * 0.15, dir: rng.chance(0.5) ? 1 : -1, period: 3 },
      plates: [],
      prestuck: placeAngles(Math.min(2, Math.floor(d / 2)), knifeSep(radius) * 3, rng, []),
      items: [],
      blockers: [],
    };
    return {
      index: n, seed: rng.seed, materialId: material.id, radius, difficulty: d, rest: true, eventId: event?.id,
      mechanics: [], gravity: false, phases: [phase], music: 'calm', env: material.env,
      timeLimit: this.rules.timed ? 12 : undefined,
    };
  }

  private buildPractice(n: number, rng: Rng): LevelSpec {
    const p = this.practice!;
    const mechanics: MechanicId[] = p.mechanic ? [p.mechanic] : [];
    const material = this.pickMaterial(60, rng);
    const d = p.difficulty + n * 0.05;
    const radius = 150;
    for (let attempt = 0; attempt < 8; attempt++) {
      const r = rng.fork(attempt);
      const phase = this.makePhase({ rng: r, d: attempt > 4 ? d * 0.6 : d, radius, behavior: p.behavior, mechanics, knives: 6, armor: 0, n: 99 });
      const spec: LevelSpec = {
        index: n, seed: r.seed, materialId: material.id, radius, difficulty: d, rest: false, mechanics,
        gravity: mechanics.includes('gravity'), phases: [phase], music: 'calm', env: material.env,
      };
      if (playWithBot(spec).cleared) return spec;
    }
    return this.makeSafe(n, rng, 2);
  }

  private mood(d: number, rest: boolean, boss: boolean, event?: EventDef): MusicMood {
    if (boss) return 'boss';
    if (event?.music) return event.music;
    if (rest) return 'calm';
    return d > 4.2 && d > difficultyAt(Math.max(1, this.built - 1), this.rules).d ? 'intense' : 'normal';
  }

  private makePhase(input: PhaseInput): PhaseSpec {
    const { rng, d, radius, behavior, mechanics, armor, event } = input;
    let { knives } = input;
    const sep = knifeSep(radius);
    const occupied: { start: number; width: number }[] = [];
    const plates: PlateSpec[] = [];

    let speed = clamp(1.1 + 0.27 * d, 1.05, 3.4);
    if (mechanics.includes('precision')) speed *= 0.75;
    if (mechanics.includes('doubleRing') || mechanics.includes('blockers')) speed *= 0.85;
    if (event?.id === 'frenzy') speed *= 0.75;
    const dir: 1 | -1 = rng.chance(0.5) ? 1 : -1;
    const period = rng.range(1.8, 3.6);
    const rotation: RotationSpec = { behavior, speed, dir, period };
    if (d > 5 && rng.chance(0.22) && !['pendulum', 'gear', 'spinHold'].includes(behavior)) {
      rotation.overlay = { amp: rng.range(0.12, 0.28), period: rng.range(1.2, 2.6) };
    }
    const peak = peakOmega(rotation, 10);
    if (peak > MAX_OMEGA * 0.97) rotation.speed *= (MAX_OMEGA * 0.97) / peak;

    if (armor > 0) {
      const total = armor * TAU;
      const pieces = clamp(Math.round(armor * 14), 1, 4);
      const starts = placeAngles(pieces, TAU / (pieces + 1), rng, []);
      for (const s of starts) {
        const w = total / pieces;
        plates.push({ kind: 'armor', start: wrapAngle(s), width: w });
        occupied.push({ start: s - sep, width: w + sep * 2 });
      }
    }

    let prestuckCount = input.n <= 2 ? 0 : clamp(Math.floor(d * 0.55 + rng.range(0, 1.5)), 0, 7);
    if (event?.id === 'frenzy') prestuckCount = 0;
    if (mechanics.includes('precision')) prestuckCount = clamp(6 + Math.floor(d / 3), 6, 9);

    if (mechanics.includes('shatter')) {
      const w = rng.range(0.6, 0.9);
      const s = placeAngles(1, 1, rng, occupied)[0] ?? 0;
      plates.push({ kind: 'shatter', start: s, width: w });
      occupied.push({ start: s, width: w });
    }
    if (mechanics.includes('phase')) {
      const count = rng.int(2, 3);
      const p = rng.range(2.4, 3.6);
      const starts = placeAngles(count, 1.2, rng, occupied);
      starts.forEach((s, i) => {
        const w = rng.range(0.45, 0.75);
        plates.push({ kind: 'phase', start: s, width: w, period: p, duty: 0.45, offset: (i * p) / count });
        occupied.push({ start: s - sep * 0.5, width: w + sep });
      });
    }
    if (mechanics.includes('weakSpot')) {
      const s = placeAngles(1, 0.5, rng, occupied)[0];
      if (s !== undefined) plates.push({ kind: 'weak', start: s, width: 0.24 });
    }
    if (mechanics.includes('gates')) {
      const count = rng.int(1, 2);
      for (const s of placeAngles(count, 1, rng, occupied)) {
        plates.push({ kind: 'gate', start: s, width: 0.36, period: rng.range(2.4, 3.4), duty: rng.range(0.35, 0.5), offset: rng.range(0, 3) });
      }
    }

    const prestuck: number[] = [];
    const shatterPlate = plates.find((p) => p.kind === 'shatter');
    if (shatterPlate) {
      prestuck.push(wrapAngle(shatterPlate.start + shatterPlate.width * 0.3), wrapAngle(shatterPlate.start + shatterPlate.width * 0.75));
    }
    const spacing = mechanics.includes('precision') ? sep * rng.range(2.3, 2.8) : sep * rng.range(1.5, 2.6);
    const blocked = occupied.filter((o) => !(shatterPlate && o.start === shatterPlate.start));
    prestuck.push(...placeAngles(prestuckCount, spacing, rng, blocked, prestuck));

    const items: ItemSpec[] = [];
    const itemAngles = (count: number) => placeAngles(count, (24 * 2 + 10) / radius, rng, [], [...prestuck, ...items.map((i) => i.angle)], sep * 1.3);
    if (mechanics.includes('fruit')) for (const a of itemAngles(rng.int(1, 2))) items.push({ kind: 'fruit', angle: a, value: 1 });
    if (mechanics.includes('chain')) for (const a of itemAngles(rng.int(3, 4))) items.push({ kind: 'gem', angle: a, value: 2 });
    switch (event?.id) {
      case 'fruitStorm':
        for (const a of itemAngles(6)) items.push({ kind: 'fruit', angle: a, value: 1 });
        break;
      case 'goldRush':
        for (const a of itemAngles(5)) items.push({ kind: 'coin', angle: a, value: 3 });
        break;
      case 'crystalRain':
        for (const a of itemAngles(6)) items.push({ kind: 'shard', angle: a, value: 2 });
        break;
      case 'jackpot':
        for (const a of itemAngles(1)) items.push({ kind: 'jackpot', angle: a, value: 60 });
        break;
      case 'treasureWheel':
        for (const a of itemAngles(2)) items.push({ kind: 'treasure', angle: a, value: 40 });
        break;
    }

    let ring: RingSpec | undefined;
    if (mechanics.includes('shields') || mechanics.includes('doubleRing')) {
      const dbl = mechanics.includes('doubleRing');
      const count = dbl ? rng.int(3, 4) : rng.int(2, 3);
      const segW = dbl ? rng.range(0.32, 0.45) : rng.range(0.4, 0.6);
      const offset = rng.range(0, TAU);
      ring = {
        rotation: {
          behavior: 'steady',
          speed: dbl ? clamp(speed * rng.range(0.6, 0.9), 0.9, 2.2) : rng.range(0.5, 1.1),
          dir: dbl ? ((-dir) as 1 | -1) : rng.chance(0.5) ? 1 : -1,
          period: 3,
        },
        segments: Array.from({ length: count }, (_, i) => ({ start: wrapAngle(offset + (i * TAU) / count), width: segW })),
      };
    }

    const blockers: BlockerSpec[] = [];
    if (mechanics.includes('blockers')) {
      const count = d > 6 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        blockers.push({
          at: count === 1 ? 0.45 : 0.32 + i * 0.3,
          amp: rng.range(170, 230),
          period: rng.range(1.7, 2.6),
          offset: rng.range(0, TAU),
          halfWidth: rng.range(24, 32),
        });
      }
    }

    const capacity = Math.floor(TAU / (sep * 1.05)) - prestuck.length - Math.ceil(occupied.reduce((a, o) => a + o.width, 0) / sep);
    knives = clamp(knives, 3, Math.max(3, capacity - 2));
    return { knives, rotation, ring, plates, prestuck, items, blockers };
  }

  private remember(spec: LevelSpec): void {
    this.recentMaterials.push(spec.materialId);
    this.recentBehaviors.push(spec.phases[0].rotation.behavior);
    this.recentEnvs.push(spec.env);
    if (spec.bossId) this.recentBosses.push(spec.bossId);
    this.combos.add(`${spec.materialId}|${spec.phases[0].rotation.behavior}|${[...spec.mechanics].sort().join('+')}`);
    if (spec.novelty) {
      this.featuredUsed.add(spec.novelty);
      this.lastNovelty = spec.index;
      this.noveltyGap = createRng(mixSeed(this.runSeed, spec.index * 31)).int(10, 20);
    }
    for (const list of [this.recentMaterials, this.recentBehaviors, this.recentEnvs, this.recentBosses, this.recentEvents]) {
      if (list.length > 24) list.splice(0, list.length - 24);
    }
  }
}

/** Random angles that keep `minSep` from each other, from `avoid` points (by `avoidSep`) and outside `arcs`. */
export function placeAngles(
  count: number,
  minSep: number,
  rng: Rng,
  arcs: { start: number; width: number }[],
  avoid: number[] = [],
  avoidSep = minSep,
): number[] {
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    for (let tries = 0; tries < 40; tries++) {
      const a = rng.range(0, TAU);
      if (arcs.some((arc) => inArc(a, arc.start, arc.width))) continue;
      if (out.some((o) => Math.abs(wrapAngle(a - o + Math.PI) - Math.PI) < minSep)) continue;
      if (avoid.some((o) => Math.abs(wrapAngle(a - o + Math.PI) - Math.PI) < avoidSep)) continue;
      out.push(a);
      break;
    }
  }
  return out;
}

export { BOSS_BY_ID, EVENT_BY_ID };
