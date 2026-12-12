import { ACHIEVEMENTS, type AchievementDef } from '../data/achievements';
import { KNIFE_BY_ID, RARITY_PRICE } from '../data/knives';
import type { ModeId } from '../config/modes';
import type { Profile, RecordEntry } from '../storage/save';
import type { RunState } from './run';

export interface RunSummary {
  mode: ModeId;
  level: number;
  score: number;
  coins: number;
  bestCombo: number;
  perfects: number;
  newRecord: boolean;
  achievements: AchievementDef[];
  achievementCoins: number;
}

const today = () => new Date().toISOString().slice(0, 10);

/** Grants every achievement whose goal is met. Returns the new ones. */
export function checkAchievements(p: Profile): AchievementDef[] {
  const out: AchievementDef[] = [];
  // Loop because a reward knife can complete an ownership achievement.
  for (let pass = 0; pass < 3; pass++) {
    let changed = false;
    for (const a of ACHIEVEMENTS) {
      if (p.achievements[a.id] || a.progress(p) < a.goal) continue;
      p.achievements[a.id] = today();
      p.coins += a.reward;
      p.totalCoins += a.reward;
      if (a.knife && !p.owned.includes(a.knife)) p.owned.push(a.knife);
      out.push(a);
      changed = true;
    }
    if (!changed) break;
  }
  return out;
}

export function commitRun(p: Profile, run: RunState, mode: ModeId, seconds: number, dailyKey?: string): RunSummary {
  const s = p.stats;
  s.runs++;
  s.knivesThrown += run.knivesThrown;
  s.perfects += run.perfects;
  s.criticals += run.criticals;
  s.gates += run.gates;
  s.bossesDefeated += run.bossesDefeated.length;
  s.levelsCleared += run.levelsCleared;
  s.itemsCollected += run.itemsCollected;
  s.jackpots += run.jackpots;
  s.treasures += run.treasures;
  s.focusUsed += run.focusUsed;
  s.overdrives += run.overdrives;
  s.bestCombo = Math.max(s.bestCombo, run.bestCombo);
  s.playSeconds += Math.round(seconds);
  if (mode === 'daily') s.dailyPlayed++;
  const earned = Math.max(0, run.coins - run.coinsBanked);
  p.coins += earned;
  p.totalCoins += earned;
  for (const id of run.materialsSeen) if (!p.materialsSeen.includes(id)) p.materialsSeen.push(id);
  for (const id of run.bossesDefeated) p.bosses[id] = (p.bosses[id] ?? 0) + 1;
  for (const id of run.eventsCompleted) p.events[id] = (p.events[id] ?? 0) + 1;

  const score = Math.max(run.score, run.peakScore);
  const level = Math.max(run.level, run.peakLevel);
  const entry: RecordEntry = { score, level, date: today() };
  const prev = p.best[mode];
  const newRecord = mode !== 'practice' && score > 0 && (!prev || score > prev.score);
  if (mode !== 'practice') {
    if (!prev || score > prev.score || level > prev.level) {
      p.best[mode] = { score: Math.max(score, prev?.score ?? 0), level: Math.max(level, prev?.level ?? 0), date: entry.date };
    }
    const list = [...(p.records[mode] ?? []), entry].sort((a, b) => b.score - a.score).slice(0, 10);
    p.records[mode] = list;
  }
  if (mode === 'daily' && dailyKey) {
    const d = p.daily[dailyKey];
    if (!d || run.score > d.score) p.daily[dailyKey] = entry;
  }
  p.activeRun = undefined;
  const achievements = checkAchievements(p);
  return {
    mode,
    level,
    score,
    coins: run.coins,
    bestCombo: run.bestCombo,
    perfects: run.perfects,
    newRecord,
    achievements,
    achievementCoins: achievements.reduce((a, x) => a + x.reward, 0),
  };
}

export function knifePrice(id: string): number {
  const k = KNIFE_BY_ID[id];
  return k ? RARITY_PRICE[k.rarity] : Infinity;
}

export function canBuy(p: Profile, id: string): boolean {
  const k = KNIFE_BY_ID[id];
  return !!k && !k.special && !p.owned.includes(id) && p.coins >= knifePrice(id);
}

export function buyKnife(p: Profile, id: string): boolean {
  if (!canBuy(p, id)) return false;
  p.coins -= knifePrice(id);
  p.owned.push(id);
  return true;
}
