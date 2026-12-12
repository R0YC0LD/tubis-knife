import { DEFAULT_KNIFE } from '../data/knives';
import type { ModeId } from '../config/modes';
import { hashString } from '../core/rng';

export type Quality = 'low' | 'medium' | 'high' | 'ultra' | 'auto';
export type FpsCap = 30 | 60 | 90 | 120 | 144 | 0;

export interface Settings {
  lang: 'en' | 'tr';
  master: number;
  music: number;
  sfx: number;
  shake: boolean;
  vibration: boolean;
  effects: 'full' | 'reduced';
  quality: Quality;
  fps: FpsCap;
  devStats: boolean;
}

export interface RecordEntry {
  score: number;
  level: number;
  date: string;
}

export interface Stats {
  runs: number;
  knivesThrown: number;
  perfects: number;
  criticals: number;
  gates: number;
  bossesDefeated: number;
  levelsCleared: number;
  itemsCollected: number;
  jackpots: number;
  treasures: number;
  focusUsed: number;
  overdrives: number;
  bestCombo: number;
  playSeconds: number;
  dailyPlayed: number;
}

export interface ActiveRun {
  mode: ModeId;
  seed: number;
  level: number;
  score: number;
  coins: number;
  focusCharges: number;
  bestCombo: number;
  perfects: number;
  savedAt: string;
}

export interface Profile {
  version: number;
  coins: number;
  totalCoins: number;
  owned: string[];
  equipped: string;
  best: Partial<Record<ModeId, RecordEntry>>;
  records: Partial<Record<ModeId, RecordEntry[]>>;
  achievements: Record<string, string>;
  stats: Stats;
  materialsSeen: string[];
  bosses: Record<string, number>;
  events: Record<string, number>;
  daily: Record<string, RecordEntry>;
  settings: Settings;
  activeRun?: ActiveRun;
  seenTutorial: boolean;
}

export const SAVE_VERSION = 3;
const KEY = 'tubis-knife/save';
const BACKUP = 'tubis-knife/save.bak';

function defaultLang(): 'en' | 'tr' {
  const l = typeof navigator !== 'undefined' ? navigator.language || '' : '';
  return l.toLowerCase().startsWith('tr') ? 'tr' : 'en';
}

export function freshProfile(): Profile {
  return {
    version: SAVE_VERSION,
    coins: 0,
    totalCoins: 0,
    owned: [DEFAULT_KNIFE],
    equipped: DEFAULT_KNIFE,
    best: {},
    records: {},
    achievements: {},
    stats: {
      runs: 0, knivesThrown: 0, perfects: 0, criticals: 0, gates: 0, bossesDefeated: 0, levelsCleared: 0,
      itemsCollected: 0, jackpots: 0, treasures: 0, focusUsed: 0, overdrives: 0, bestCombo: 0, playSeconds: 0, dailyPlayed: 0,
    },
    materialsSeen: [],
    bosses: {},
    events: {},
    daily: {},
    settings: {
      lang: defaultLang(), master: 0.8, music: 0.6, sfx: 0.9, shake: true, vibration: true,
      effects: 'full', quality: 'auto', fps: 0, devStats: false,
    },
    seenTutorial: false,
  };
}

/** Each migration takes a profile of version N and returns version N + 1. */
const MIGRATIONS: Record<number, (p: any) => any> = {
  1: (p) => ({ ...p, materialsSeen: p.materialsSeen ?? [], events: p.events ?? {}, version: 2 }),
  2: (p) => ({ ...p, daily: p.daily ?? {}, seenTutorial: p.seenTutorial ?? true, version: 3 }),
};

export function migrate(raw: any): Profile {
  let p = raw;
  if (typeof p !== 'object' || p === null || typeof p.version !== 'number') throw new Error('not a profile');
  if (p.version > SAVE_VERSION) throw new Error('save from a newer version');
  while (p.version < SAVE_VERSION) {
    const step = MIGRATIONS[p.version];
    if (!step) throw new Error(`no migration from ${p.version}`);
    p = step(p);
  }
  return sanitize(p);
}

/** Fills missing fields and clamps types, so a hand-edited or partial save cannot crash the game. */
function sanitize(p: any): Profile {
  const base = freshProfile();
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : d);
  const out: Profile = {
    ...base,
    ...p,
    coins: Math.floor(num(p.coins, 0)),
    totalCoins: Math.floor(num(p.totalCoins, 0)),
    owned: Array.isArray(p.owned) ? Array.from(new Set([DEFAULT_KNIFE, ...p.owned.filter((x: unknown) => typeof x === 'string')])) : base.owned,
    stats: { ...base.stats, ...(p.stats ?? {}) },
    settings: { ...base.settings, ...(p.settings ?? {}) },
    achievements: typeof p.achievements === 'object' && p.achievements ? p.achievements : {},
    bosses: typeof p.bosses === 'object' && p.bosses ? p.bosses : {},
    events: typeof p.events === 'object' && p.events ? p.events : {},
    daily: typeof p.daily === 'object' && p.daily ? p.daily : {},
    best: typeof p.best === 'object' && p.best ? p.best : {},
    records: typeof p.records === 'object' && p.records ? p.records : {},
  };
  if (!out.owned.includes(out.equipped)) out.equipped = DEFAULT_KNIFE;
  return out;
}

interface Envelope {
  sum: number;
  data: string;
}

function wrap(profile: Profile): string {
  const data = JSON.stringify(profile);
  return JSON.stringify({ sum: hashString(data), data } satisfies Envelope);
}

function unwrap(text: string | null): Profile | null {
  if (!text) return null;
  try {
    const env = JSON.parse(text) as Envelope;
    if (typeof env.data !== 'string' || hashString(env.data) !== env.sum) return null;
    return migrate(JSON.parse(env.data));
  } catch {
    return null;
  }
}

export interface LoadResult {
  profile: Profile;
  source: 'main' | 'backup' | 'fresh';
}

export class SaveManager {
  profile: Profile;
  readonly source: LoadResult['source'];

  constructor(private readonly store: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = localStorage) {
    const r = this.load();
    this.profile = r.profile;
    this.source = r.source;
  }

  private load(): LoadResult {
    let main: string | null = null;
    let backup: string | null = null;
    try {
      main = this.store.getItem(KEY);
      backup = this.store.getItem(BACKUP);
    } catch {
      return { profile: freshProfile(), source: 'fresh' };
    }
    const p = unwrap(main);
    if (p) return { profile: p, source: 'main' };
    const b = unwrap(backup);
    if (b) return { profile: b, source: 'backup' };
    return { profile: freshProfile(), source: 'fresh' };
  }

  save(): void {
    try {
      const prev = this.store.getItem(KEY);
      if (prev && unwrap(prev)) this.store.setItem(BACKUP, prev);
      this.store.setItem(KEY, wrap(this.profile));
    } catch {
      // Storage full or blocked (private mode). The game keeps running from memory.
    }
  }

  exportJson(): string {
    return JSON.stringify({ game: 'tubis-knife', exportedAt: new Date().toISOString(), profile: this.profile }, null, 2);
  }

  importJson(text: string): void {
    const parsed = JSON.parse(text);
    const raw = parsed && parsed.game === 'tubis-knife' ? parsed.profile : parsed;
    this.profile = migrate(raw);
    this.save();
  }

  reset(): void {
    const settings = this.profile.settings;
    this.profile = freshProfile();
    this.profile.settings = settings;
    this.save();
  }
}
