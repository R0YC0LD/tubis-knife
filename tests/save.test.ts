import { describe, expect, test } from 'vitest';
import { SAVE_VERSION, SaveManager, freshProfile, migrate } from '../src/storage/save';
import { DEFAULT_KNIFE } from '../src/data/knives';

class MemoryStore {
  map = new Map<string, string>();
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
}

describe('save', () => {
  test('starts fresh on an empty store', () => {
    const s = new SaveManager(new MemoryStore());
    expect(s.source).toBe('fresh');
    expect(s.profile.version).toBe(SAVE_VERSION);
    expect(s.profile.owned).toEqual([DEFAULT_KNIFE]);
  });

  test('round-trips through storage', () => {
    const store = new MemoryStore();
    const a = new SaveManager(store);
    a.profile.coins = 321;
    a.save();
    const b = new SaveManager(store);
    expect(b.source).toBe('main');
    expect(b.profile.coins).toBe(321);
  });

  test('falls back to the backup when the main save is corrupted', () => {
    const store = new MemoryStore();
    const a = new SaveManager(store);
    a.profile.coins = 50;
    a.save();
    a.profile.coins = 75;
    a.save();
    store.setItem('tubis-knife/save', store.getItem('tubis-knife/save')!.replace('75', '99'));
    const b = new SaveManager(store);
    expect(b.source).toBe('backup');
    expect(b.profile.coins).toBe(50);
  });

  test('migrates a version 1 profile', () => {
    const v1 = { version: 1, coins: 12, totalCoins: 40, owned: ['booth'], equipped: 'booth', best: {}, records: {}, achievements: {}, stats: { runs: 3 }, bosses: {}, settings: { lang: 'tr' } };
    const p = migrate(v1);
    expect(p.version).toBe(SAVE_VERSION);
    expect(p.coins).toBe(12);
    expect(p.materialsSeen).toEqual([]);
    expect(p.daily).toEqual({});
    expect(p.stats.runs).toBe(3);
    expect(p.stats.perfects).toBe(0);
    expect(p.settings.lang).toBe('tr');
    expect(p.settings.quality).toBe('auto');
  });

  test('rejects saves from a newer version and non-profiles', () => {
    expect(() => migrate({ version: SAVE_VERSION + 1 })).toThrow();
    expect(() => migrate('hello')).toThrow();
    expect(() => migrate(null)).toThrow();
  });

  test('cleans hostile values', () => {
    const p = migrate({ ...freshProfile(), coins: -5, owned: ['booth', 42, 'flint'], equipped: 'notAKnife' });
    expect(p.coins).toBe(0);
    expect(p.owned).toEqual(['booth', 'flint']);
    expect(p.equipped).toBe(DEFAULT_KNIFE);
  });

  test('export and import keep the profile', () => {
    const a = new SaveManager(new MemoryStore());
    a.profile.coins = 777;
    a.profile.owned.push('flint');
    const json = a.exportJson();
    const b = new SaveManager(new MemoryStore());
    b.importJson(json);
    expect(b.profile.coins).toBe(777);
    expect(b.profile.owned).toContain('flint');
  });

  test('a broken import leaves the current profile alone', () => {
    const a = new SaveManager(new MemoryStore());
    a.profile.coins = 10;
    expect(() => a.importJson('{not json')).toThrow();
    expect(a.profile.coins).toBe(10);
  });

  test('reset keeps settings', () => {
    const a = new SaveManager(new MemoryStore());
    a.profile.coins = 900;
    a.profile.settings.music = 0.1;
    a.reset();
    expect(a.profile.coins).toBe(0);
    expect(a.profile.settings.music).toBe(0.1);
  });
});
