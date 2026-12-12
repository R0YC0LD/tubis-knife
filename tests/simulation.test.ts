import { expect, test } from 'vitest';
import { MODES, type ModeId } from '../src/config/modes';
import { MAX_OMEGA, MIN_WINDOW } from '../src/config/constants';
import { GameDirector } from '../src/generation/director';
import { playWithBot } from '../src/generation/validate';
import { peakOmega } from '../src/physics/rotation';
import { hashString } from '../src/core/rng';

/**
 * `npm run simulate` builds and bot-plays 100 000 levels. The normal test run plays a smaller slice
 * of the same mix so CI stays fast.
 */
const FULL = import.meta.env.MODE === 'simulate';
const TOTAL = FULL ? 100_000 : 4_000;
const RUN_LENGTH = 500;
const MIX: ModeId[] = ['endless', 'endless', 'endless', 'hardcore', 'bossRush', 'speed', 'zen', 'daily'];

test(`${TOTAL} generated levels are all clearable`, () => {
  const started = performance.now();
  const failures: string[] = [];
  const behaviors = new Map<string, number>();
  const materials = new Set<string>();
  const bosses = new Set<string>();
  const events = new Set<string>();
  let tightest = Infinity;
  let fastest = 0;
  let repeats = 0;
  let levels = 0;

  for (let run = 0; levels < TOTAL; run++) {
    const mode = MIX[run % MIX.length];
    const director = new GameDirector(hashString(`sim-${run}`), MODES[mode]);
    let prevKey = '';
    for (let n = 1; n <= RUN_LENGTH && levels < TOTAL; n++, levels++) {
      const spec = director.build(n);
      const r = playWithBot(spec);
      if (!r.cleared) failures.push(`${mode} run ${run} level ${n}: ${r.reason}`);
      tightest = Math.min(tightest, r.tightestWindow);
      for (const ph of spec.phases) {
        behaviors.set(ph.rotation.behavior, (behaviors.get(ph.rotation.behavior) ?? 0) + 1);
        fastest = Math.max(fastest, peakOmega(ph.rotation, 8));
      }
      materials.add(spec.materialId);
      if (spec.bossId) bosses.add(spec.bossId);
      if (spec.eventId) events.add(spec.eventId);
      const key = `${spec.materialId}|${spec.phases[0].rotation.behavior}|${spec.mechanics.join(',')}`;
      if (key === prevKey) repeats++;
      prevKey = key;
    }
  }

  const seconds = (performance.now() - started) / 1000;
  console.log(
    [
      `levels ${levels}, failures ${failures.length}, ${seconds.toFixed(1)} s (${((seconds * 1000) / levels).toFixed(2)} ms/level)`,
      `tightest window ${tightest.toFixed(3)} s, fastest spin ${fastest.toFixed(2)} rad/s`,
      `behaviours ${behaviors.size}, materials ${materials.size}, bosses ${bosses.size}, events ${events.size}`,
      `identical back-to-back levels ${repeats}`,
    ].join('\n'),
  );

  expect(failures.slice(0, 10)).toEqual([]);
  expect(tightest).toBeGreaterThanOrEqual(MIN_WINDOW - 1e-9);
  expect(fastest).toBeLessThanOrEqual(MAX_OMEGA + 1e-9);
  expect(behaviors.size).toBe(24);
  expect(materials.size).toBe(24);
  expect(repeats).toBe(0);
});
