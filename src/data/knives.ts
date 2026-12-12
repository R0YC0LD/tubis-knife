export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';
export type BladeShape =
  | 'spear' | 'chef' | 'cleaver' | 'tanto' | 'kris' | 'leaf' | 'shard' | 'saw' | 'hook' | 'needle' | 'scimitar'
  | 'carrot' | 'pencil' | 'fish' | 'quill';
export type HandleStyle = 'wrap' | 'wood' | 'metal' | 'bone' | 'gem' | 'cord';
export type GuardStyle = 'none' | 'bar' | 'disc' | 'wings' | 'gear';
export type KnifeCategory =
  | 'classic' | 'kitchen' | 'fantasy' | 'crystal' | 'mechanical' | 'ancient' | 'volcanic' | 'ice' | 'cosmic' | 'gold' | 'odd' | 'event';

export interface KnifeDef {
  id: string;
  name: { en: string; tr: string };
  category: KnifeCategory;
  rarity: Rarity;
  blade: BladeShape;
  handle: HandleStyle;
  guard: GuardStyle;
  /** blade, edge highlight, handle, accent */
  colors: [string, string, string, string];
  /** Trail colour for rare and up; undefined = plain motion streak. */
  trail?: string;
  /** Pitch multiplier for the throw whoosh. */
  pitch: number;
  /** Only obtainable from events or achievements, not buyable. */
  special?: 'event' | 'achievement';
}

export const RARITY_ORDER: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];
export const RARITY_PRICE: Record<Rarity, number> = {
  common: 60,
  uncommon: 150,
  rare: 360,
  epic: 800,
  legendary: 1800,
  mythic: 4200,
};
export const RARITY_COLOR: Record<Rarity, string> = {
  common: '#B9AE98',
  uncommon: '#4D9F89',
  rare: '#5D8FC2',
  epic: '#B07ACF',
  legendary: '#E9B949',
  mythic: '#E87339',
};

type Row = [string, string, string, KnifeCategory, Rarity, BladeShape, HandleStyle, GuardStyle, string, string, string, string, string?, number?, KnifeDef['special']?];

const ROWS: Row[] = [
  ['booth', 'Booth Knife', 'Panayır Bıçağı', 'classic', 'common', 'spear', 'wrap', 'bar', '#D9DCD6', '#FFFFFF', '#8E2F22', '#E9B949'],
  ['steelPin', 'Steel Pin', 'Çelik İğne', 'classic', 'common', 'needle', 'metal', 'disc', '#C8CDC9', '#F4F6F2', '#3B4A48', '#B9AE98'],
  ['hunter', 'Hunter', 'Avcı', 'classic', 'common', 'leaf', 'wood', 'bar', '#CED2CC', '#FFFFFF', '#7A4A26', '#3B2A1A'],
  ['tinker', 'Tinker', 'Tamirci', 'classic', 'uncommon', 'tanto', 'cord', 'bar', '#BFC6C2', '#EEF1EC', '#4D9F89', '#102D38'],
  ['circusStar', 'Circus Star', 'Sirk Yıldızı', 'classic', 'rare', 'spear', 'wrap', 'wings', '#E1E3DD', '#FFFFFF', '#E87339', '#F4E6C9', '#E87339'],
  ['ringmaster', 'Ringmaster', 'Arena Ustası', 'classic', 'epic', 'scimitar', 'gem', 'wings', '#DADDD6', '#FFFFFF', '#8E2F22', '#E9B949', '#E9B949'],

  ['paring', 'Paring Knife', 'Soyma Bıçağı', 'kitchen', 'common', 'leaf', 'wood', 'none', '#D3D6D0', '#FFFFFF', '#2F2B28', '#9A7E68'],
  ['chef', 'Chef Knife', 'Şef Bıçağı', 'kitchen', 'common', 'chef', 'wood', 'none', '#D7DAD4', '#FFFFFF', '#3B2A1A', '#C9A27A'],
  ['santoku', 'Santoku', 'Santoku', 'kitchen', 'uncommon', 'chef', 'metal', 'none', '#CDD3D0', '#FFFFFF', '#6F6A63', '#2F2B28'],
  ['cleaver', 'Cleaver', 'Satır', 'kitchen', 'uncommon', 'cleaver', 'wood', 'none', '#BEC3BE', '#E6E9E4', '#5B3418', '#2F2B28'],
  ['breadSaw', 'Bread Saw', 'Ekmek Testeresi', 'kitchen', 'rare', 'saw', 'wood', 'none', '#D0D4CE', '#FFFFFF', '#A0643A', '#F4E6C9', '#E8C48E'],
  ['butcherQueen', 'Butcher Queen', 'Kasap Kraliçe', 'kitchen', 'legendary', 'cleaver', 'gem', 'bar', '#C7CCC8', '#FFFFFF', '#8E2F22', '#E9B949', '#D9443A'],

  ['wyrmFang', 'Wyrm Fang', 'Ejder Dişi', 'fantasy', 'uncommon', 'hook', 'bone', 'none', '#E6DCC4', '#FFF8E8', '#6C5734', '#8E2F22'],
  ['moonKris', 'Moon Kris', 'Ay Krisi', 'fantasy', 'rare', 'kris', 'gem', 'wings', '#C9CFD6', '#FFFFFF', '#24345A', '#E9B949', '#9DB4D9'],
  ['thornblade', 'Thornblade', 'Diken Kılıcı', 'fantasy', 'rare', 'saw', 'cord', 'wings', '#9FB58A', '#D7E6C4', '#3B4A2A', '#C46E43', '#9FB58A'],
  ['oathkeeper', 'Oathkeeper', 'Yemin Bekçisi', 'fantasy', 'epic', 'spear', 'gem', 'wings', '#D9D5CB', '#FFFFFF', '#3D2A5A', '#E9B949', '#B07ACF'],
  ['nightwing', 'Nightwing', 'Gece Kanadı', 'fantasy', 'legendary', 'scimitar', 'metal', 'wings', '#3A3F4A', '#8C95A8', '#121218', '#8E7CC3', '#8E7CC3'],

  ['quartz', 'Quartz Splinter', 'Kuvars Kıymığı', 'crystal', 'uncommon', 'shard', 'cord', 'none', '#D7ECE8', '#FFFFFF', '#3D6D69', '#7FB8B0'],
  ['amethyst', 'Amethyst Edge', 'Ametist Kenar', 'crystal', 'rare', 'shard', 'metal', 'disc', '#B9A2D6', '#EAE0F5', '#2A2A33', '#8E7CC3', '#B9A2D6'],
  ['emeraldVein', 'Emerald Vein', 'Zümrüt Damar', 'crystal', 'epic', 'shard', 'gem', 'wings', '#6FB58E', '#C9EBD6', '#1F3A2C', '#E9B949', '#6FB58E'],
  ['prism', 'Prism', 'Prizma', 'crystal', 'legendary', 'shard', 'gem', 'disc', '#E8F0F2', '#FFFFFF', '#5D8FC2', '#E87339', '#F4E6C9'],

  ['cogKnife', 'Cog Knife', 'Dişli Bıçak', 'mechanical', 'common', 'tanto', 'metal', 'gear', '#B3BEB9', '#E2E8E5', '#3F4946', '#E9B949'],
  ['pistonPick', 'Piston Pick', 'Piston Kazma', 'mechanical', 'uncommon', 'needle', 'metal', 'gear', '#9AA6A2', '#D6DEDB', '#55615F', '#E87339'],
  ['springBlade', 'Spring Blade', 'Yaylı Bıçak', 'mechanical', 'rare', 'spear', 'metal', 'gear', '#C4CCC8', '#F0F4F2', '#7C6230', '#4D9F89', '#4D9F89'],
  ['chronometer', 'Chronometer', 'Kronometre', 'mechanical', 'epic', 'needle', 'gem', 'gear', '#E8CF93', '#FFF4D6', '#102D38', '#E9B949', '#E9B949'],
  ['engineHeart', 'Engine Heart', 'Motor Yüreği', 'mechanical', 'legendary', 'tanto', 'metal', 'gear', '#87938F', '#C6D0CC', '#262E2D', '#E87339', '#E87339'],

  ['flint', 'Flint', 'Çakmaktaşı', 'ancient', 'common', 'shard', 'cord', 'none', '#6F6A63', '#A9A39A', '#7A4A26', '#C9A27A'],
  ['bronzeLeaf', 'Bronze Leaf', 'Tunç Yaprak', 'ancient', 'common', 'leaf', 'cord', 'bar', '#B98A4E', '#E3BE86', '#5B3418', '#4D9F89'],
  ['sealbreaker', 'Sealbreaker', 'Mühür Kıran', 'ancient', 'uncommon', 'spear', 'bone', 'bar', '#C9B489', '#EEDFBF', '#6C5734', '#8E2F22'],
  ['pharaohHook', 'Sun Hook', 'Güneş Kancası', 'ancient', 'rare', 'hook', 'gem', 'disc', '#D6B25E', '#F6DE9C', '#2E6A8F', '#E9B949', '#E9B949'],
  ['relic', 'Relic of Tubis', 'Tubis Emaneti', 'ancient', 'mythic', 'kris', 'gem', 'wings', '#D9C38E', '#FFF1CC', '#8E2F22', '#4D9F89', '#F4E6C9'],

  ['ember', 'Ember', 'Kor', 'volcanic', 'uncommon', 'leaf', 'metal', 'bar', '#5A3A30', '#E87339', '#241917', '#E87339', '#E87339'],
  ['basalt', 'Basalt Spike', 'Bazalt Diken', 'volcanic', 'rare', 'shard', 'cord', 'none', '#3E3A38', '#7E7672', '#1E1A18', '#E87339', '#C4512A'],
  ['magmaFang', 'Magma Fang', 'Magma Dişi', 'volcanic', 'epic', 'hook', 'bone', 'bar', '#4A2A20', '#F0A050', '#2A1610', '#E87339', '#F0A050'],
  ['caldera', 'Caldera', 'Kaldera', 'volcanic', 'legendary', 'scimitar', 'gem', 'wings', '#3A2622', '#FF9A4A', '#1A0F0D', '#E9B949', '#FF9A4A'],

  ['icicle', 'Icicle', 'Buz Saçağı', 'ice', 'common', 'needle', 'cord', 'none', '#CFE7EC', '#FFFFFF', '#4F8794', '#A9D3DA'],
  ['frostbite', 'Frostbite', 'Ayaz', 'ice', 'uncommon', 'shard', 'metal', 'disc', '#BFE0E6', '#FFFFFF', '#2F6573', '#E4F3F4'],
  ['glacier', 'Glacier', 'Buzul', 'ice', 'rare', 'cleaver', 'metal', 'bar', '#A9D3DA', '#F2FBFC', '#2F4F5A', '#E4F3F4', '#A9D3DA'],
  ['winterCrown', 'Winter Crown', 'Kış Tacı', 'ice', 'epic', 'kris', 'gem', 'wings', '#D8EEF2', '#FFFFFF', '#24345A', '#A9D3DA', '#D8EEF2'],

  ['meteorite', 'Meteorite', 'Göktaşı', 'cosmic', 'uncommon', 'shard', 'metal', 'none', '#5C5650', '#A39A90', '#2D2926', '#E9B949'],
  ['comet', 'Comet', 'Kuyrukluyıldız', 'cosmic', 'rare', 'needle', 'gem', 'disc', '#C9D6EE', '#FFFFFF', '#24345A', '#E9B949', '#C9D6EE'],
  ['nebula', 'Nebula', 'Bulutsu', 'cosmic', 'epic', 'leaf', 'gem', 'wings', '#4C6496', '#B9C8EA', '#0F1830', '#E87339', '#7A8FC6'],
  ['eventHorizon', 'Event Horizon', 'Olay Ufku', 'cosmic', 'mythic', 'scimitar', 'gem', 'disc', '#14182A', '#E9B949', '#0A0D18', '#E9B949', '#E9B949'],
  ['northStar', 'North Star', 'Kutup Yıldızı', 'cosmic', 'legendary', 'spear', 'metal', 'wings', '#E9EEF6', '#FFFFFF', '#24345A', '#F4E6C9', '#F4E6C9'],

  ['goldPin', 'Gold Pin', 'Altın İğne', 'gold', 'uncommon', 'needle', 'metal', 'disc', '#E9B949', '#FFE29A', '#6B4A12', '#F4E6C9'],
  ['sovereign', 'Sovereign', 'Hükümdar', 'gold', 'rare', 'spear', 'gem', 'bar', '#E9B949', '#FFF0C0', '#8E2F22', '#F4E6C9', '#E9B949'],
  ['treasury', 'Treasury', 'Hazine', 'gold', 'epic', 'cleaver', 'gem', 'bar', '#E2AE3A', '#FFE29A', '#102D38', '#4D9F89', '#E9B949'],
  ['midas', 'Midas Touch', 'Midas Dokunuşu', 'gold', 'legendary', 'chef', 'gem', 'wings', '#F0C55A', '#FFF4D0', '#6B4A12', '#E87339', '#FFE29A'],
  ['goldenAge', 'Golden Age', 'Altın Çağ', 'gold', 'mythic', 'kris', 'gem', 'wings', '#F4CF6A', '#FFFFFF', '#3B2A1A', '#4D9F89', '#FFE29A'],

  ['carrot', 'Carrot', 'Havuç', 'odd', 'common', 'carrot', 'cord', 'none', '#E87339', '#F7A774', '#4D9F89', '#2F6B3A'],
  ['pencil', 'Pencil', 'Kurşun Kalem', 'odd', 'uncommon', 'pencil', 'wood', 'none', '#E9B949', '#F4E6C9', '#D9443A', '#2F2B28'],
  ['herring', 'Herring', 'Ringa', 'odd', 'rare', 'fish', 'cord', 'none', '#8FA6AE', '#D8E4E8', '#3B4A48', '#E9B949', '#8FA6AE'],
  ['quill', 'Quill', 'Tüy Kalem', 'odd', 'rare', 'quill', 'bone', 'none', '#F4E6C9', '#FFFFFF', '#2E6A8F', '#102D38', '#F4E6C9'],
  ['umbrellaTip', 'Brolly Tip', 'Şemsiye Ucu', 'odd', 'epic', 'needle', 'wood', 'disc', '#2F2B28', '#7E7672', '#8E2F22', '#E9B949', '#8E2F22'],

  ['fairPrize', 'Fair Prize', 'Panayır Ödülü', 'event', 'rare', 'leaf', 'wrap', 'wings', '#E8E2D6', '#FFFFFF', '#4D9F89', '#E87339', '#4D9F89', 1, 'event'],
  ['luckyCharm', 'Lucky Charm', 'Uğur', 'event', 'epic', 'spear', 'gem', 'wings', '#DCE8D2', '#FFFFFF', '#2F6B3A', '#E9B949', '#9FD08A', 1, 'event'],
  ['jackpotFang', 'Jackpot Fang', 'İkramiye Dişi', 'event', 'legendary', 'hook', 'gem', 'disc', '#F0C55A', '#FFFFFF', '#8E2F22', '#E9B949', '#F0C55A', 1, 'event'],
  ['bossBane', 'Bossbane', 'Boss Belası', 'event', 'legendary', 'scimitar', 'metal', 'wings', '#B3BEB9', '#FFFFFF', '#262E2D', '#E87339', '#E87339', 1, 'achievement'],
  ['marathoner', 'Marathoner', 'Maratoncu', 'event', 'mythic', 'tanto', 'gem', 'gear', '#E9EEF6', '#FFFFFF', '#102D38', '#E9B949', '#E9B949', 1, 'achievement'],
  ['dawnbreaker', 'Dawnbreaker', 'Şafak Kıran', 'event', 'epic', 'leaf', 'metal', 'wings', '#F4E6C9', '#FFFFFF', '#E87339', '#E9B949', '#F4E6C9', 1, 'achievement'],
];

export const KNIVES: KnifeDef[] = ROWS.map(([id, en, tr, category, rarity, blade, handle, guard, c0, c1, c2, c3, trail, pitch, special]) => ({
  id,
  name: { en, tr },
  category,
  rarity,
  blade,
  handle,
  guard,
  colors: [c0, c1, c2, c3],
  trail,
  pitch: pitch ?? 1 + (RARITY_ORDER.indexOf(rarity) - 2) * 0.04,
  special,
}));

export const KNIFE_BY_ID: Record<string, KnifeDef> = Object.fromEntries(KNIVES.map((k) => [k.id, k]));
export const DEFAULT_KNIFE = 'booth';
