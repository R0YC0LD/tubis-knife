import { COMBO_TIMEOUT, OVERDRIVE_DURATION } from '../config/constants';
import type { ModeRules } from '../config/modes';
import { EVENT_BY_ID } from '../data/events';
import type { SimEvent } from '../physics/sim';
import type { LevelSpec } from '../physics/types';

export interface Popup {
  text: string;
  /** label keys are localized by the UI; `value` is appended. */
  key: 'perfect' | 'critical' | 'gate' | 'combo' | 'item' | 'chain' | 'overdrive' | 'jackpot' | 'treasure' | 'lucky';
  value?: number;
}

export class RunState {
  score = 0;
  coins = 0;
  level = 1;
  combo = 0;
  bestCombo = 0;
  perfects = 0;
  criticals = 0;
  gates = 0;
  bossesDefeated: string[] = [];
  itemsCollected = 0;
  jackpots = 0;
  treasures = 0;
  knivesThrown = 0;
  focusUsed = 0;
  overdrives = 0;
  levelsCleared = 0;
  overdrive = 0;
  overdriveLeft = 0;
  comboTimer = 0;
  focusCharges: number;
  materialsSeen = new Set<string>();
  eventsCompleted: string[] = [];
  mechanicsCleared = new Set<string>();
  levelScoreStart = 0;
  levelCoinsStart = 0;
  /** Coins already paid to the profile before this run was resumed. */
  coinsBanked = 0;
  /** Highest score and level reached, kept when a miss sends the player back. */
  peakScore = 0;
  peakLevel = 1;

  constructor(readonly rules: ModeRules, readonly seed: number) {
    this.focusCharges = rules.focusCharges;
  }

  get multiplier(): number {
    const base = 1 + Math.min(3, Math.floor(this.combo / 5) * 0.5);
    return base * (this.overdriveLeft > 0 ? 2 : 1);
  }

  startLevel(spec: LevelSpec): void {
    this.level = spec.index;
    this.materialsSeen.add(spec.materialId);
    this.levelScoreStart = this.score;
    this.levelCoinsStart = this.coins;
  }

  /** Puts score and coins back to where they were when the level began, for a retry. */
  rewindLevel(): void {
    this.rewindTo(this.levelScoreStart, this.levelCoinsStart);
  }

  rewindTo(score: number, coins: number): void {
    this.peakScore = Math.max(this.peakScore, this.score);
    this.peakLevel = Math.max(this.peakLevel, this.level);
    this.score = score;
    this.coins = coins;
    this.combo = 0;
    this.comboTimer = 0;
    this.overdrive = 0;
    this.overdriveLeft = 0;
  }

  tick(dt: number): void {
    if (this.overdriveLeft > 0) this.overdriveLeft = Math.max(0, this.overdriveLeft - dt);
    if (this.combo > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
  }

  private addCoins(n: number): number {
    const v = Math.round(n * this.rules.coinScale);
    this.coins += v;
    return v;
  }

  onEvent(ev: SimEvent, spec: LevelSpec): Popup[] {
    const out: Popup[] = [];
    const event = spec.eventId ? EVENT_BY_ID[spec.eventId] : undefined;
    const scoreMul = (event?.scoreMul ?? 1) * this.multiplier;
    switch (ev.type) {
      case 'throw':
        this.knivesThrown++;
        break;
      case 'stick': {
        this.combo++;
        this.bestCombo = Math.max(this.bestCombo, this.combo);
        this.comboTimer = COMBO_TIMEOUT;
        let pts = 10;
        if (ev.perfect) {
          this.perfects++;
          const bonus = 25 * (event?.perfectMul ?? 1);
          pts += bonus;
          out.push({ text: '', key: 'perfect', value: Math.round(bonus * scoreMul) });
        }
        if (ev.critical) {
          this.criticals++;
          pts += 40;
          out.push({ text: '', key: 'critical', value: Math.round(40 * scoreMul) });
        }
        if (ev.gate) {
          this.gates++;
          pts += 30;
          this.addCoins(1);
          out.push({ text: '', key: 'gate', value: Math.round(30 * scoreMul) });
        }
        if (spec.eventId === 'luckyKnife') {
          this.addCoins(1);
          out.push({ text: '', key: 'lucky', value: 1 });
        }
        this.score += Math.round(pts * scoreMul);
        if (this.combo > 0 && this.combo % 25 === 0) {
          this.addCoins(3);
          out.push({ text: '', key: 'combo', value: this.combo });
        }
        if (this.overdriveLeft <= 0) {
          this.overdrive = Math.min(1, this.overdrive + (ev.perfect ? 0.14 : 0.06) + (ev.critical ? 0.1 : 0));
          if (this.overdrive >= 1) {
            this.overdrive = 0;
            this.overdriveLeft = OVERDRIVE_DURATION;
            this.overdrives++;
            out.push({ text: '', key: 'overdrive' });
          }
        }
        break;
      }
      case 'item': {
        this.itemsCollected++;
        const mul = event?.coinMul ?? 1;
        let coins = ev.value * mul;
        if (ev.chain >= 2) coins += ev.chain - 1;
        if (ev.kind === 'jackpot') this.jackpots++;
        if (ev.kind === 'treasure') this.treasures++;
        const got = this.addCoins(coins);
        this.score += Math.round(15 * ev.chain * scoreMul);
        out.push({ text: '', key: ev.kind === 'jackpot' ? 'jackpot' : ev.kind === 'treasure' ? 'treasure' : ev.chain >= 2 ? 'chain' : 'item', value: got });
        break;
      }
      case 'bounce':
        this.combo = 0;
        break;
      case 'phase':
        this.score += Math.round(100 * scoreMul);
        break;
    }
    return out;
  }

  /** Returns coins awarded for clearing the level. */
  onCleared(spec: LevelSpec, timeLeft?: number): number {
    this.levelsCleared++;
    const event = spec.eventId ? EVENT_BY_ID[spec.eventId] : undefined;
    let coins = 2 + Math.floor(spec.index / 10);
    if (spec.bossId) {
      coins += 15 + Math.floor(spec.index / 5);
      this.bossesDefeated.push(spec.bossId);
      this.score += 500;
      if (this.rules.focusCharges > 0 && this.rules.focusCharges < 90) this.focusCharges = Math.min(this.rules.focusCharges, this.focusCharges + 1);
    }
    if (timeLeft !== undefined && timeLeft > 0) this.score += Math.round(timeLeft * 40);
    if (event) {
      coins = Math.round(coins * (event.coinMul ?? 1));
      if (!this.eventsCompleted.includes(event.id)) this.eventsCompleted.push(event.id);
    }
    for (const m of spec.mechanics) this.mechanicsCleared.add(m);
    this.score += 50 * spec.index;
    return this.addCoins(coins);
  }
}
