import type { RotationSpec } from './rotation';

export type PlateKind = 'armor' | 'phase' | 'shatter' | 'gate' | 'weak';

export interface PlateSpec {
  kind: PlateKind;
  /** Local angle on the target where the arc begins (radians). */
  start: number;
  width: number;
  /** phase and gate plates cycle: active while frac((t + offset) / period) < duty. */
  period?: number;
  duty?: number;
  offset?: number;
}

export type ItemKind = 'fruit' | 'gem' | 'shard' | 'jackpot' | 'treasure' | 'coin';

export interface ItemSpec {
  kind: ItemKind;
  angle: number;
  value: number;
}

export interface RingSpec {
  rotation: RotationSpec;
  segments: { start: number; width: number }[];
}

/** Obstacle that swings sideways across the throwing lane. */
export interface BlockerSpec {
  /** Position along the flight path, 0 = launch, 1 = target rim. */
  at: number;
  amp: number;
  period: number;
  offset: number;
  halfWidth: number;
}

export interface PhaseSpec {
  knives: number;
  rotation: RotationSpec;
  ring?: RingSpec;
  plates: PlateSpec[];
  prestuck: number[];
  items: ItemSpec[];
  blockers: BlockerSpec[];
}

export type MechanicId =
  | 'fruit'
  | 'weakSpot'
  | 'chain'
  | 'gates'
  | 'shatter'
  | 'shields'
  | 'doubleRing'
  | 'blockers'
  | 'phase'
  | 'gravity'
  | 'precision';

export type MusicMood = 'normal' | 'calm' | 'intense' | 'boss' | 'gold' | 'mystery';

export interface LevelSpec {
  index: number;
  seed: number;
  materialId: string;
  radius: number;
  difficulty: number;
  rest: boolean;
  bossId?: string;
  eventId?: string;
  mechanics: MechanicId[];
  gravity: boolean;
  phases: PhaseSpec[];
  music: MusicMood;
  env: string;
  /** Set when the director built this level around a combination the run had not seen yet. */
  novelty?: string;
  /** Visual-only: hide target identity until first hit. */
  mystery?: boolean;
  /** Seconds allowed in speed mode; undefined = no clock. */
  timeLimit?: number;
}
