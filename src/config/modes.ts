export type ModeId = 'endless' | 'daily' | 'zen' | 'hardcore' | 'speed' | 'bossRush' | 'practice';

export interface ModeRules {
  id: ModeId;
  difficultyScale: number;
  difficultyOffset: number;
  difficultyCap: number;
  rests: boolean;
  events: boolean;
  bossEvery: number;
  forgiving: boolean;
  focusCharges: number;
  throwCooldown?: number;
  timed: boolean;
  /** Coins earned are multiplied by this, so easy modes cannot be farmed. */
  coinScale: number;
}

const base: Omit<ModeRules, 'id'> = {
  difficultyScale: 1,
  difficultyOffset: 0,
  difficultyCap: 8.5,
  rests: true,
  events: true,
  bossEvery: 5,
  forgiving: false,
  focusCharges: 3,
  timed: false,
  coinScale: 1,
};

export const MODES: Record<ModeId, ModeRules> = {
  endless: { id: 'endless', ...base },
  daily: { id: 'daily', ...base },
  zen: { id: 'zen', ...base, difficultyScale: 0.55, difficultyCap: 3.6, events: true, forgiving: true, focusCharges: 0, coinScale: 0.4 },
  hardcore: { id: 'hardcore', ...base, difficultyOffset: 2.2, rests: false, focusCharges: 0, coinScale: 1.6 },
  speed: { id: 'speed', ...base, difficultyScale: 0.85, throwCooldown: 0.05, timed: true, focusCharges: 1, coinScale: 1.1 },
  bossRush: { id: 'bossRush', ...base, bossEvery: 1, events: false, rests: false, focusCharges: 2, coinScale: 1.2 },
  practice: { id: 'practice', ...base, forgiving: true, events: false, bossEvery: 0, focusCharges: 99, coinScale: 0 },
};
