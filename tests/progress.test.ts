import { describe, expect, test } from 'vitest';
import { MODES } from '../src/config/modes';
import { ACHIEVEMENTS } from '../src/data/achievements';
import { BOSSES } from '../src/data/bosses';
import { EVENTS } from '../src/data/events';
import { DEFAULT_KNIFE, KNIVES, RARITY_ORDER, RARITY_PRICE } from '../src/data/knives';
import { MATERIALS } from '../src/data/materials';
import { BEHAVIORS } from '../src/physics/rotation';
import { buyKnife, canBuy, commitRun, knifePrice } from '../src/systems/progress';
import { RunState } from '../src/systems/run';
import { freshProfile } from '../src/storage/save';
import { en } from '../src/localization/en';
import { tr } from '../src/localization/tr';

describe('content', () => {
  test('meets the content floor', () => {
    expect(BEHAVIORS.length).toBeGreaterThanOrEqual(24);
    expect(MATERIALS.length).toBeGreaterThanOrEqual(24);
    expect(BOSSES.length).toBeGreaterThanOrEqual(12);
    expect(EVENTS.length).toBeGreaterThanOrEqual(15);
    expect(KNIVES.length).toBeGreaterThanOrEqual(60);
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(50);
    for (const r of RARITY_ORDER) expect(KNIVES.some((k) => k.rarity === r)).toBe(true);
  });

  test('ids are unique', () => {
    for (const list of [MATERIALS, BOSSES, EVENTS, KNIVES, ACHIEVEMENTS] as { id: string }[][]) {
      expect(new Set(list.map((x) => x.id)).size).toBe(list.length);
    }
  });

  test('bosses have three phases', () => {
    for (const b of BOSSES) expect(b.phases.length).toBe(3);
  });
});

describe('localization', () => {
  test('both languages have every key, none empty', () => {
    expect(Object.keys(tr).sort()).toEqual(Object.keys(en).sort());
    for (const [k, v] of Object.entries(tr)) expect(v.trim(), k).not.toBe('');
  });

  test('placeholders match between languages', () => {
    const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const k of Object.keys(en) as (keyof typeof en)[]) expect(vars(tr[k]), k).toEqual(vars(en[k]));
  });

  test('data names exist in both languages', () => {
    for (const list of [MATERIALS, BOSSES, EVENTS, KNIVES, ACHIEVEMENTS] as { name: { en: string; tr: string } }[][]) {
      for (const x of list) {
        expect(x.name.en.length).toBeGreaterThan(0);
        expect(x.name.tr.length).toBeGreaterThan(0);
      }
    }
  });
});

describe('economy', () => {
  test('prices follow rarity', () => {
    for (let i = 1; i < RARITY_ORDER.length; i++) {
      expect(RARITY_PRICE[RARITY_ORDER[i]]).toBeGreaterThan(RARITY_PRICE[RARITY_ORDER[i - 1]]);
    }
  });

  test('buying needs coins, takes them once and cannot repeat', () => {
    const p = freshProfile();
    const knife = KNIVES.find((k) => !k.special && k.id !== DEFAULT_KNIFE)!;
    expect(canBuy(p, knife.id)).toBe(false);
    p.coins = knifePrice(knife.id) + 5;
    expect(buyKnife(p, knife.id)).toBe(true);
    expect(p.coins).toBe(5);
    expect(p.owned).toContain(knife.id);
    expect(buyKnife(p, knife.id)).toBe(false);
  });

  test('special knives are not for sale', () => {
    const p = freshProfile();
    p.coins = 1e9;
    for (const k of KNIVES.filter((x) => x.special)) expect(canBuy(p, k.id)).toBe(false);
  });

  test('a finished run pays out and sets records', () => {
    const p = freshProfile();
    const run = new RunState(MODES.endless, 1);
    run.score = 1200;
    run.level = 9;
    run.coins = 30;
    const s = commitRun(p, run, 'endless', 95);
    expect(s.newRecord).toBe(true);
    expect(p.coins).toBe(30 + s.achievementCoins);
    expect(p.best.endless?.score).toBe(1200);
    expect(p.stats.runs).toBe(1);
    const worse = new RunState(MODES.endless, 2);
    worse.score = 300;
    expect(commitRun(p, worse, 'endless', 20).newRecord).toBe(false);
    expect(p.best.endless?.score).toBe(1200);
  });

  test('practice never sets records', () => {
    const p = freshProfile();
    const run = new RunState(MODES.practice, 1);
    run.score = 5000;
    expect(commitRun(p, run, 'practice', 30).newRecord).toBe(false);
    expect(p.best.practice).toBeUndefined();
  });

  test('achievement rewards are paid once', () => {
    const p = freshProfile();
    p.stats.runs = 1;
    const run = new RunState(MODES.endless, 1);
    const first = commitRun(p, run, 'endless', 10).achievements.map((a) => a.id);
    const second = commitRun(p, new RunState(MODES.endless, 1), 'endless', 10).achievements.map((a) => a.id);
    for (const id of first) expect(second).not.toContain(id);
  });
});

describe('retry and continue', () => {
  test('a retry puts score and coins back to the level start', () => {
    const run = new RunState(MODES.endless, 1);
    run.score = 500;
    run.coins = 12;
    run.startLevel({ index: 4, materialId: 'log' } as never);
    run.score = 740;
    run.coins = 19;
    run.combo = 6;
    run.rewindLevel();
    expect(run.score).toBe(500);
    expect(run.coins).toBe(12);
    expect(run.combo).toBe(0);
  });

  test('a resumed run does not pay its banked coins twice', () => {
    const p = freshProfile();
    const run = new RunState(MODES.endless, 1);
    run.coins = 40;
    run.coinsBanked = 30;
    const s = commitRun(p, run, 'endless', 5);
    expect(p.coins).toBe(10 + s.achievementCoins);
  });
});

test('records keep the peak after a miss sends the player back', () => {
  const p = freshProfile();
  const run = new RunState(MODES.endless, 1);
  run.startLevel({ index: 9, materialId: 'log' } as never);
  run.score = 900;
  run.rewindTo(400, 0);
  run.startLevel({ index: 6, materialId: 'log' } as never);
  const s = commitRun(p, run, 'endless', 30);
  expect(s.score).toBe(900);
  expect(p.best.endless).toMatchObject({ score: 900, level: 9 });
});
