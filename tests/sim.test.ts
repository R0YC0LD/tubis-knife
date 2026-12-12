import { describe, expect, test } from 'vitest';
import { MODES } from '../src/config/modes';
import { MAX_OMEGA } from '../src/config/constants';
import { GameDirector } from '../src/generation/director';
import { playWithBot } from '../src/generation/validate';
import { BEHAVIORS, RotationController, peakOmega, type BehaviorId } from '../src/physics/rotation';
import { LevelSim, knifeSep } from '../src/physics/sim';
import type { LevelSpec } from '../src/physics/types';

const FRAME_RATES = [60, 90, 120, 144];

function runSliced(spec: LevelSpec, throwTimes: number[], fps: number, seconds: number) {
  const sim = new LevelSim(spec);
  const frame = 1 / fps;
  let now = 0;
  let next = 0;
  while (now < seconds) {
    now += frame;
    const due: number[] = [];
    while (next < throwTimes.length && throwTimes[next] <= now) due.push(throwTimes[next++]);
    sim.advanceTo(now, due);
  }
  return sim;
}

function simpleSpec(behavior: BehaviorId, prestuck: number[] = [], knives = 6): LevelSpec {
  return {
    index: 1, seed: 7, materialId: 'log', radius: 150, difficulty: 1, rest: false, mechanics: [], gravity: false,
    music: 'normal', env: 'booth',
    phases: [{ knives, rotation: { behavior, speed: 1.6, dir: 1, period: 3 }, plates: [], items: [], blockers: [], prestuck }],
  };
}

describe('rotation', () => {
  test.each(BEHAVIORS)('%s stays under the speed limit and is deterministic', (behavior) => {
    const spec = { behavior, speed: 2.2, dir: 1 as const, period: 3 };
    const a = new RotationController(spec);
    const b = new RotationController(spec);
    for (let i = 0; i < 240 * 20; i++) {
      a.step(1 / 240);
      b.step(1 / 240);
      if (i % 600 === 0) {
        a.onHit();
        b.onHit();
      }
      expect(Math.abs(a.omega)).toBeLessThanOrEqual(MAX_OMEGA + 1e-9);
    }
    expect(a.angle).toBe(b.angle);
    expect(peakOmega(spec)).toBeLessThanOrEqual(MAX_OMEGA + 1e-9);
  });

  test('clone continues identically', () => {
    const a = new RotationController({ behavior: 'stopGo', speed: 1.8, dir: -1, period: 2.5 });
    for (let i = 0; i < 500; i++) a.step(1 / 240);
    const b = a.clone();
    for (let i = 0; i < 2000; i++) {
      a.step(1 / 240);
      b.step(1 / 240);
    }
    expect(b.angle).toBe(a.angle);
    expect(b.omega).toBe(a.omega);
  });
});

describe('fixed timestep', () => {
  const director = new GameDirector(424242, MODES.endless);
  const specs: LevelSpec[] = [];
  for (let n = 1; n <= 40; n++) specs.push(director.build(n));

  test.each(FRAME_RATES)('levels play out the same at %i fps as at 240 Hz', (fps) => {
    for (const spec of specs) {
      const knives = spec.phases[0].knives;
      const throws = Array.from({ length: knives + 2 }, (_, i) => 0.37 + i * 0.41);
      const ref = runSliced(spec, throws, 240, 6);
      const sim = runSliced(spec, throws, fps, 6);
      expect(sim.status).toBe(ref.status);
      expect(sim.stuck.map((s) => s.angle)).toEqual(ref.stuck.map((s) => s.angle));
      expect(sim.rot.angle).toBeCloseTo(ref.rot.angle, 9);
    }
  });
});

describe('collision', () => {
  test('a knife landing on a stuck knife fails the level', () => {
    const sim = new LevelSim(simpleSpec('steady', [Math.PI / 2], 3));
    sim.rot = new RotationController({ behavior: 'steady', speed: 0, dir: 1, period: 3 });
    sim.advanceTo(0.5, [0.01]);
    expect(sim.status).toBe('failed');
    expect(sim.drainEvents().some((e) => e.type === 'fail' && e.reason === 'knife')).toBe(true);
  });

  test('a knife clear of others sticks', () => {
    const sim = new LevelSim(simpleSpec('steady', [Math.PI / 2 + knifeSep(150) * 3], 3));
    sim.rot = new RotationController({ behavior: 'steady', speed: 0, dir: 1, period: 3 });
    sim.advanceTo(0.5, [0.01]);
    expect(sim.status).toBe('playing');
    expect(sim.stuck.filter((s) => !s.pre)).toHaveLength(1);
  });

  test('throwing every knife on a free target clears it', () => {
    const sim = new LevelSim(simpleSpec('steady', [], 4));
    sim.advanceTo(4, [0.1, 0.9, 1.7, 2.5]);
    expect(sim.status).toBe('cleared');
  });

  test('throws are ignored once the level is over', () => {
    const sim = new LevelSim(simpleSpec('steady', [], 1));
    sim.advanceTo(2, [0.1]);
    expect(sim.status).toBe('cleared');
    expect(sim.throw()).toBe(false);
  });
});

describe('generator', () => {
  test('the same seed builds the same levels', () => {
    const a = new GameDirector(99, MODES.endless);
    const b = new GameDirector(99, MODES.endless);
    for (let n = 1; n <= 60; n++) expect(JSON.stringify(a.build(n))).toBe(JSON.stringify(b.build(n)));
  });

  test('bosses arrive every fifth level', () => {
    const d = new GameDirector(5, MODES.endless);
    for (let n = 1; n <= 30; n++) {
      const s = d.build(n);
      expect(!!s.bossId).toBe(n % 5 === 0);
    }
  });

  test('every level in the first 200 can be cleared by the cautious bot', () => {
    const d = new GameDirector(2024, MODES.endless);
    for (let n = 1; n <= 200; n++) {
      const r = playWithBot(d.build(n));
      expect(r.cleared, `level ${n}: ${r.reason}`).toBe(true);
    }
  });
});
