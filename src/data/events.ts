import type { BehaviorId } from '../physics/rotation';
import type { MechanicId, MusicMood } from '../physics/types';

export interface EventDef {
  id: string;
  name: { en: string; tr: string };
  blurb: { en: string; tr: string };
  /** Relative chance once unlocked. */
  weight: number;
  unlock: number;
  /** Levels the event lasts. */
  span: number;
  material?: string;
  behavior?: BehaviorId;
  mechanics?: MechanicId[];
  music?: MusicMood;
  coinMul?: number;
  scoreMul?: number;
  perfectMul?: number;
  /** Difficulty offset while the event runs. Rewards events lean easier, threat events harder. */
  difficulty?: number;
  env?: string;
}

const e = (def: EventDef) => def;

export const EVENTS: EventDef[] = [
  e({ id: 'goldRush', name: { en: 'Gold Rush', tr: 'Altına Hücum' }, blurb: { en: 'Gold targets pay triple', tr: 'Altın hedefler üç kat öder' }, weight: 10, unlock: 8, span: 2, material: 'goldDisc', mechanics: ['fruit', 'chain'], music: 'gold', coinMul: 3, difficulty: -0.6, env: 'vault' }),
  e({ id: 'frenzy', name: { en: 'Frenzy', tr: 'Çılgınlık' }, blurb: { en: 'Throw as fast as you can', tr: 'Olabildiğince hızlı fırlat' }, weight: 8, unlock: 12, span: 1, behavior: 'steady', music: 'intense', scoreMul: 2, difficulty: -1 }),
  e({ id: 'fruitStorm', name: { en: 'Fruit Storm', tr: 'Meyve Fırtınası' }, blurb: { en: 'The rim is heavy with fruit', tr: 'Kenar meyveyle dolu' }, weight: 9, unlock: 6, span: 1, material: 'watermelon', mechanics: ['fruit', 'chain'], coinMul: 1.5, difficulty: -0.5, env: 'garden' }),
  e({ id: 'frozenTime', name: { en: 'Frozen Time', tr: 'Donan Zaman' }, blurb: { en: 'It freezes, then breaks free', tr: 'Donar, sonra çözülür' }, weight: 7, unlock: 18, span: 1, material: 'ice', behavior: 'suddenStop', music: 'mystery', env: 'frost' }),
  e({ id: 'eclipse', name: { en: 'Eclipse', tr: 'Tutulma' }, blurb: { en: 'Lights out. Watch the glow', tr: 'Işıklar söndü. Parıltıyı izle' }, weight: 5, unlock: 24, span: 1, music: 'mystery', scoreMul: 1.5, env: 'observatory' }),
  e({ id: 'jackpot', name: { en: 'Jackpot', tr: 'Büyük İkramiye' }, blurb: { en: 'One stone worth a fortune', tr: 'Tek taş, koca servet' }, weight: 3, unlock: 15, span: 1, music: 'gold', difficulty: 0.2 }),
  e({ id: 'crystalRain', name: { en: 'Crystal Rain', tr: 'Kristal Yağmuru' }, blurb: { en: 'Shards ring the target', tr: 'Hedefi kristaller sarar' }, weight: 6, unlock: 20, span: 1, material: 'crystal', mechanics: ['chain'], coinMul: 2, env: 'observatory' }),
  e({ id: 'doubleTrouble', name: { en: 'Double Trouble', tr: 'Çifte Bela' }, blurb: { en: 'Two rings, two speeds', tr: 'İki halka, iki hız' }, weight: 6, unlock: 28, span: 1, behavior: 'counterRings', mechanics: ['doubleRing'], music: 'intense', scoreMul: 1.5, difficulty: 0.4 }),
  e({ id: 'perfectRun', name: { en: 'Perfect Run', tr: 'Kusursuz Seri' }, blurb: { en: 'Tight throws pay triple', tr: 'Sıkı atışlar üç kat' }, weight: 7, unlock: 14, span: 2, perfectMul: 3 }),
  e({ id: 'treasureWheel', name: { en: 'Treasure Wheel', tr: 'Hazine Çarkı' }, blurb: { en: 'Hit a chest to keep it', tr: 'Sandığı vur, senin olsun' }, weight: 4, unlock: 22, span: 1, material: 'ancientSeal', music: 'gold', env: 'vault' }),
  e({ id: 'mysteryTarget', name: { en: 'Mystery Target', tr: 'Gizemli Hedef' }, blurb: { en: 'Unknown until the first hit', tr: 'İlk isabete kadar bilinmez' }, weight: 5, unlock: 16, span: 1, music: 'mystery', scoreMul: 1.5 }),
  e({ id: 'inferno', name: { en: 'Inferno', tr: 'Cehennem' }, blurb: { en: 'Molten stone, short temper', tr: 'Erimiş taş, kısa sabır' }, weight: 5, unlock: 26, span: 2, material: 'lavaRock', mechanics: ['shatter'], music: 'intense', scoreMul: 1.5, difficulty: 0.3, env: 'forge' }),
  e({ id: 'rhythmRush', name: { en: 'Rhythm Rush', tr: 'Ritim Akını' }, blurb: { en: 'It spins to the beat', tr: 'Ritme göre döner' }, weight: 6, unlock: 33, span: 1, material: 'vinyl', behavior: 'beatSync', scoreMul: 1.5 }),
  e({ id: 'luckyKnife', name: { en: 'Lucky Knife', tr: 'Şanslı Bıçak' }, blurb: { en: 'Every hit pays a coin', tr: 'Her isabet bir altın' }, weight: 6, unlock: 10, span: 1, coinMul: 1.5, difficulty: -0.3 }),
  e({ id: 'bossMarathon', name: { en: 'Boss Marathon', tr: 'Boss Maratonu' }, blurb: { en: 'Three bosses back to back', tr: 'Art arda üç boss' }, weight: 2, unlock: 45, span: 3, music: 'boss', coinMul: 1.5 }),
];

export const EVENT_BY_ID: Record<string, EventDef> = Object.fromEntries(EVENTS.map((x) => [x.id, x]));
