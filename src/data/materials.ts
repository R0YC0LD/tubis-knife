import type { BehaviorId } from '../physics/rotation';
import type { MechanicId } from '../physics/types';

export type HitSound = 'wood' | 'metal' | 'crystal' | 'ice' | 'ceramic' | 'stone' | 'fruit' | 'soft';
export type ParticleKind = 'splinter' | 'spark' | 'shard' | 'frost' | 'ember' | 'juice' | 'dust' | 'star';
export type BreakStyle = 'wedges' | 'shards' | 'chunks' | 'splat';

export interface MaterialDef {
  id: string;
  name: { en: string; tr: string };
  /** base, shadow, highlight, accent */
  colors: [string, string, string, string];
  hit: HitSound;
  particle: ParticleKind;
  breakStyle: BreakStyle;
  behaviors: BehaviorId[];
  mechanics: MechanicId[];
  env: string;
  unlock: number;
  /** 1 = default size */
  size: number;
}

const m = (
  id: string,
  en: string,
  tr: string,
  colors: MaterialDef['colors'],
  hit: HitSound,
  particle: ParticleKind,
  breakStyle: BreakStyle,
  behaviors: BehaviorId[],
  mechanics: MechanicId[],
  env: string,
  unlock: number,
  size = 1,
): MaterialDef => ({ id, name: { en, tr }, colors, hit, particle, breakStyle, behaviors, mechanics, env, unlock, size });

export const MATERIALS: MaterialDef[] = [
  m('log', 'Oak Log', 'Meşe Kütük', ['#C98F55', '#7A4A26', '#E8C48E', '#5B3418'], 'wood', 'splinter', 'wedges', ['steady', 'softRecoil', 'accelerate'], ['fruit', 'weakSpot'], 'booth', 1),
  m('bamboo', 'Bamboo Bundle', 'Bambu Demeti', ['#B7B864', '#6E7434', '#DADB97', '#4D5424'], 'wood', 'splinter', 'wedges', ['rhythmic', 'stopGo', 'steady'], ['fruit', 'gates'], 'garden', 3),
  m('coconut', 'Coconut', 'Hindistan Cevizi', ['#7B5233', '#46301E', '#A27A55', '#F4E6C9'], 'soft', 'splinter', 'chunks', ['sine', 'knifeWeight'], ['fruit', 'chain'], 'garden', 5, 0.9),
  m('ice', 'Ice Block', 'Buz Kütlesi', ['#A9D3DA', '#4F8794', '#E4F3F4', '#2F6573'], 'ice', 'frost', 'shards', ['iceSlide', 'decelerate', 'steadyReverse'], ['shatter', 'weakSpot'], 'frost', 8),
  m('lavaRock', 'Lava Rock', 'Lav Taşı', ['#4A3530', '#241917', '#6C4E46', '#E87339'], 'stone', 'ember', 'chunks', ['slowmoPulse', 'accelerate', 'fastSlow'], ['shatter', 'blockers'], 'forge', 10),
  m('obsidian', 'Obsidian', 'Obsidyen', ['#2A2A33', '#121218', '#555566', '#8E7CC3'], 'crystal', 'shard', 'shards', ['suddenStop', 'telegraphBurst'], ['precision', 'phase'], 'forge', 26),
  m('marble', 'Marble', 'Mermer', ['#E8E2D6', '#A79F92', '#FFFFFF', '#6F6A63'], 'stone', 'dust', 'chunks', ['pendulum', 'sine'], ['weakSpot', 'gates'], 'vault', 12),
  m('granite', 'Granite', 'Granit', ['#8C8580', '#4E4945', '#B4ADA7', '#2F2B28'], 'stone', 'dust', 'chunks', ['knifeWeight', 'steady', 'hitSpeedUp'], ['shields', 'precision'], 'booth', 15),
  m('crystal', 'Crystal Geode', 'Kristal Jeot', ['#7FB8B0', '#3D6D69', '#C9E9E3', '#E9B949'], 'crystal', 'shard', 'shards', ['sine', 'dualWave', 'pendulum'], ['chain', 'phase'], 'observatory', 18),
  m('goldDisc', 'Gold Disc', 'Altın Disk', ['#E9B949', '#9C7020', '#FFE29A', '#6B4A12'], 'metal', 'spark', 'chunks', ['steady', 'accelerate', 'rhythmic'], ['fruit', 'chain', 'gates'], 'vault', 6),
  m('copperDisc', 'Copper Disc', 'Bakır Disk', ['#C46E43', '#7A3D22', '#E8A27A', '#4D9F89'], 'metal', 'spark', 'chunks', ['hitSpeedUp', 'softRecoil'], ['shields', 'weakSpot'], 'forge', 11),
  m('rustMetal', 'Rusted Plate', 'Paslı Metal', ['#8A5A3C', '#4C2F1F', '#B47F5B', '#3B4A48'], 'metal', 'spark', 'chunks', ['stopGo', 'gear'], ['shields', 'shatter'], 'forge', 14),
  m('gear', 'Cog Wheel', 'Mekanik Dişli', ['#7E8A86', '#3F4946', '#B3BEB9', '#E9B949'], 'metal', 'spark', 'chunks', ['gear', 'spinHold', 'counterRings'], ['doubleRing', 'shields'], 'clock', 20),
  m('armoredWheel', 'Armored Wheel', 'Zırhlı Çark', ['#55615F', '#262E2D', '#87938F', '#E87339'], 'metal', 'spark', 'chunks', ['impactReverse', 'telegraphBurst'], ['shields', 'blockers'], 'forge', 30),
  m('vinyl', 'Vinyl Record', 'Vinil Plak', ['#1E2124', '#0B0C0E', '#3C4045', '#E87339'], 'soft', 'dust', 'shards', ['beatSync', 'rhythmic', 'steady'], ['gates', 'chain'], 'booth', 16, 1.05),
  m('ceramicPlate', 'Painted Plate', 'Seramik Tabak', ['#F1E8D8', '#B8AA94', '#FFFFFF', '#2E6A8F'], 'ceramic', 'shard', 'shards', ['pendulum', 'stopGo', 'decelerate'], ['shatter', 'weakSpot'], 'garden', 9, 1.05),
  m('petrifiedWood', 'Petrified Wood', 'Fosil Ağaç', ['#9A7E68', '#594636', '#C4AA93', '#4D9F89'], 'stone', 'dust', 'wedges', ['slowmoPulse', 'knifeWeight'], ['precision', 'shatter'], 'observatory', 22),
  m('honeycomb', 'Honeycomb', 'Bal Peteği', ['#E2A43A', '#9A6214', '#F6CF7A', '#6B3F0C'], 'soft', 'juice', 'splat', ['rhythmic', 'fastSlow'], ['fruit', 'chain', 'gates'], 'garden', 13),
  m('watermelon', 'Watermelon', 'Karpuz', ['#4F8A3C', '#2B5521', '#86B865', '#D9443A'], 'fruit', 'juice', 'splat', ['steady', 'sine', 'softRecoil'], ['fruit', 'weakSpot'], 'garden', 4, 1.05),
  m('pomegranate', 'Pomegranate', 'Nar', ['#A8322D', '#5E1715', '#D3605A', '#F4E6C9'], 'fruit', 'juice', 'splat', ['accelerate', 'stopGo'], ['chain', 'fruit'], 'garden', 7, 0.92),
  m('meteor', 'Meteor Fragment', 'Meteor Parçası', ['#5C5650', '#2D2926', '#857E76', '#E87339'], 'stone', 'ember', 'chunks', ['dualWave', 'iceSlide', 'telegraphBurst'], ['blockers', 'gravity'], 'observatory', 28),
  m('ancientSeal', 'Ancient Seal', 'Antik Mühür', ['#B49A6A', '#6C5734', '#DCC79A', '#8E2F22'], 'stone', 'dust', 'chunks', ['timedReverse', 'pendulum', 'phaseShift'], ['phase', 'gates'], 'vault', 32),
  m('clockwork', 'Clockwork', 'Saat Mekanizması', ['#C7A35C', '#7C6230', '#E8CF93', '#102D38'], 'metal', 'spark', 'chunks', ['gear', 'spinHold', 'timedReverse'], ['doubleRing', 'phase'], 'clock', 24),
  m('cosmicCore', 'Cosmic Core', 'Kozmik Çekirdek', ['#24345A', '#0F1830', '#4C6496', '#E9B949'], 'crystal', 'star', 'shards', ['phaseShift', 'dualWave', 'impactReverse'], ['gravity', 'doubleRing', 'blockers'], 'observatory', 40),
];

export const MATERIAL_BY_ID: Record<string, MaterialDef> = Object.fromEntries(MATERIALS.map((x) => [x.id, x]));

export const ENVIRONMENTS = ['booth', 'garden', 'frost', 'forge', 'vault', 'observatory', 'clock'] as const;
export type EnvId = (typeof ENVIRONMENTS)[number];
