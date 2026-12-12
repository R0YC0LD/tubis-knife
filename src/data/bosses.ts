import type { BehaviorId } from '../physics/rotation';
import type { MechanicId } from '../physics/types';

export interface BossPhaseTemplate {
  behaviors: BehaviorId[];
  mechanics: MechanicId[];
  /** Armor arcs as fraction of the circle. */
  armor: number;
}

export interface BossDef {
  id: string;
  name: { en: string; tr: string };
  material: string;
  /** Decoration painted over the material: what makes the silhouette distinct. */
  crest: 'rivets' | 'crown' | 'magma' | 'clock' | 'facets' | 'eye' | 'battlement' | 'bolt' | 'runes' | 'void' | 'hive' | 'eclipse';
  phases: BossPhaseTemplate[];
  unlock: number;
  env: string;
}

const b = (
  id: string,
  en: string,
  tr: string,
  material: string,
  crest: BossDef['crest'],
  phases: BossPhaseTemplate[],
  unlock: number,
  env: string,
): BossDef => ({ id, name: { en, tr }, material, crest, phases, unlock, env });

export const BOSSES: BossDef[] = [
  b('ironCore', 'The Iron Core', 'Demir Çekirdek', 'rustMetal', 'rivets', [
    { behaviors: ['steady', 'softRecoil'], mechanics: ['weakSpot'], armor: 0.18 },
    { behaviors: ['hitSpeedUp', 'stopGo'], mechanics: ['shields'], armor: 0.12 },
    { behaviors: ['impactReverse', 'gear'], mechanics: ['shields', 'weakSpot'], armor: 0.1 },
  ], 5, 'forge'),
  b('frostMonarch', 'Frost Monarch', 'Ayaz Hükümdarı', 'ice', 'crown', [
    { behaviors: ['iceSlide', 'decelerate'], mechanics: ['shatter'], armor: 0.1 },
    { behaviors: ['iceSlide', 'slowmoPulse'], mechanics: ['shatter', 'weakSpot'], armor: 0.14 },
    { behaviors: ['timedReverse', 'iceSlide'], mechanics: ['phase'], armor: 0.08 },
  ], 10, 'frost'),
  b('moltenHeart', 'Molten Heart', 'Erimiş Yürek', 'lavaRock', 'magma', [
    { behaviors: ['accelerate', 'fastSlow'], mechanics: ['shatter'], armor: 0.14 },
    { behaviors: ['telegraphBurst', 'slowmoPulse'], mechanics: ['blockers'], armor: 0.1 },
    { behaviors: ['fastSlow', 'impactReverse'], mechanics: ['shatter', 'blockers'], armor: 0.12 },
  ], 15, 'forge'),
  b('clockworkKing', 'Clockwork King', 'Saat Kralı', 'clockwork', 'clock', [
    { behaviors: ['gear', 'spinHold'], mechanics: ['gates'], armor: 0.12 },
    { behaviors: ['counterRings', 'gear'], mechanics: ['doubleRing'], armor: 0.08 },
    { behaviors: ['timedReverse', 'spinHold'], mechanics: ['doubleRing', 'phase'], armor: 0.06 },
  ], 20, 'clock'),
  b('crystalGuardian', 'Crystal Guardian', 'Kristal Muhafız', 'crystal', 'facets', [
    { behaviors: ['sine', 'pendulum'], mechanics: ['chain'], armor: 0.16 },
    { behaviors: ['dualWave', 'sine'], mechanics: ['phase'], armor: 0.12 },
    { behaviors: ['phaseShift', 'pendulum'], mechanics: ['phase', 'chain'], armor: 0.1 },
  ], 25, 'observatory'),
  b('obsidianEye', 'The Obsidian Eye', 'Obsidyen Göz', 'obsidian', 'eye', [
    { behaviors: ['suddenStop', 'steady'], mechanics: ['weakSpot'], armor: 0.2 },
    { behaviors: ['telegraphBurst', 'suddenStop'], mechanics: ['precision'], armor: 0.1 },
    { behaviors: ['phaseShift', 'telegraphBurst'], mechanics: ['phase', 'weakSpot'], armor: 0.12 },
  ], 30, 'forge'),
  b('goldenFortress', 'Golden Fortress', 'Altın Kale', 'goldDisc', 'battlement', [
    { behaviors: ['steady', 'rhythmic'], mechanics: ['gates', 'fruit'], armor: 0.22 },
    { behaviors: ['knifeWeight', 'accelerate'], mechanics: ['shields'], armor: 0.16 },
    { behaviors: ['rhythmic', 'hitSpeedUp'], mechanics: ['shields', 'gates'], armor: 0.14 },
  ], 35, 'vault'),
  b('thunderDisc', 'Thunder Disc', 'Gök Gürültüsü Diski', 'copperDisc', 'bolt', [
    { behaviors: ['stopGo', 'suddenStop'], mechanics: ['blockers'], armor: 0.1 },
    { behaviors: ['fastSlow', 'telegraphBurst'], mechanics: ['blockers', 'weakSpot'], armor: 0.12 },
    { behaviors: ['dualWave', 'impactReverse'], mechanics: ['shields', 'blockers'], armor: 0.08 },
  ], 40, 'forge'),
  b('ancientSeal', 'Ancient Seal', 'Kadim Mühür', 'ancientSeal', 'runes', [
    { behaviors: ['pendulum', 'timedReverse'], mechanics: ['gates'], armor: 0.14 },
    { behaviors: ['phaseShift', 'pendulum'], mechanics: ['phase'], armor: 0.1 },
    { behaviors: ['timedReverse', 'slowmoPulse'], mechanics: ['phase', 'gates'], armor: 0.12 },
  ], 45, 'vault'),
  b('voidEngine', 'Void Engine', 'Boşluk Motoru', 'cosmicCore', 'void', [
    { behaviors: ['dualWave', 'steady'], mechanics: ['gravity'], armor: 0.12 },
    { behaviors: ['phaseShift', 'iceSlide'], mechanics: ['doubleRing'], armor: 0.08 },
    { behaviors: ['impactReverse', 'dualWave'], mechanics: ['gravity', 'blockers'], armor: 0.1 },
  ], 50, 'observatory'),
  b('hiveMaster', 'Hive Master', 'Kovan Efendisi', 'honeycomb', 'hive', [
    { behaviors: ['rhythmic', 'fastSlow'], mechanics: ['fruit', 'chain'], armor: 0.12 },
    { behaviors: ['beatSync', 'rhythmic'], mechanics: ['gates', 'chain'], armor: 0.14 },
    { behaviors: ['fastSlow', 'beatSync'], mechanics: ['shields', 'chain'], armor: 0.1 },
  ], 55, 'garden'),
  b('eclipse', 'The Eclipse', 'Tutulma', 'obsidian', 'eclipse', [
    { behaviors: ['slowmoPulse', 'sine'], mechanics: ['phase'], armor: 0.5 },
    { behaviors: ['phaseShift', 'telegraphBurst'], mechanics: ['phase', 'doubleRing'], armor: 0.12 },
    { behaviors: ['impactReverse', 'dualWave'], mechanics: ['gravity', 'phase'], armor: 0.1 },
  ], 60, 'observatory'),
];

export const BOSS_BY_ID: Record<string, BossDef> = Object.fromEntries(BOSSES.map((x) => [x.id, x]));
