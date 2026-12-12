import { BOSSES } from './bosses';
import { KNIVES } from './knives';
import { MATERIALS } from './materials';
import type { Profile } from '../storage/save';

export interface AchievementDef {
  id: string;
  name: { en: string; tr: string };
  desc: { en: string; tr: string };
  reward: number;
  /** Knife granted when unlocked. */
  knife?: string;
  icon: 'level' | 'boss' | 'perfect' | 'combo' | 'collect' | 'coin' | 'mode' | 'event' | 'knife';
  progress: (p: Profile) => number;
  goal: number;
}

const bestLevel = (p: Profile, mode?: keyof Profile['best']) =>
  mode ? p.best[mode]?.level ?? 0 : Math.max(0, ...Object.values(p.best).map((r) => r?.level ?? 0));
const ownedOf = (p: Profile, pred: (r: string) => boolean) => p.owned.filter((id) => pred(KNIVES.find((k) => k.id === id)?.rarity ?? '')).length;

type Tier = [number, number, string, string];
const defs: AchievementDef[] = [];

function tiered(
  prefix: string,
  icon: AchievementDef['icon'],
  progress: AchievementDef['progress'],
  tiers: Tier[],
  desc: (goal: number) => { en: string; tr: string },
  knives: Record<number, string> = {},
) {
  for (const [goal, reward, en, tr] of tiers) {
    defs.push({ id: `${prefix}-${goal}`, name: { en, tr }, desc: desc(goal), reward, icon, progress, goal, knife: knives[goal] });
  }
}

const fmt = (n: number) => n.toLocaleString('en-US');

tiered('level', 'level', (p) => bestLevel(p), [
  [10, 20, 'Warm-Up Act', 'Isınma Turu'],
  [25, 40, 'Second Billing', 'İkinci Sıra'],
  [50, 80, 'Headliner', 'Baş Gösteri'],
  [100, 150, 'Centurion', 'Yüzbaşı'],
  [250, 300, 'Long Haul', 'Uzun Yol'],
  [500, 600, 'Iron Wrist', 'Demir Bilek'],
  [1000, 1200, 'Thousandfold', 'Bin Katlı'],
], (g) => ({ en: `Reach level ${fmt(g)} in any mode`, tr: `Herhangi bir modda ${fmt(g)}. seviyeye ulaş` }), { 100: 'dawnbreaker' });

tiered('boss', 'boss', (p) => p.stats.bossesDefeated, [
  [1, 15, 'First Blood on Steel', 'Çelikte İlk Kan'],
  [10, 40, 'Boss Breaker', 'Boss Kıran'],
  [50, 150, 'Giant Slayer', 'Dev Avcısı'],
  [100, 300, 'Regicide', 'Kral Düşüren'],
], (g) => ({ en: `Defeat ${g} bosses`, tr: `${g} boss yen` }), { 50: 'bossBane' });

tiered('perfect', 'perfect', (p) => p.stats.perfects, [
  [10, 10, 'Close Shave', 'Kıl Payı'],
  [100, 40, 'Hairline', 'Saç Teli'],
  [500, 120, 'Needle Threader', 'İğne Deliği'],
  [1000, 250, 'No Daylight', 'Arada Işık Yok'],
], (g) => ({ en: `Land ${fmt(g)} Perfect Throws`, tr: `${fmt(g)} Kusursuz Atış yap` }));

tiered('combo', 'combo', (p) => p.stats.bestCombo, [
  [10, 10, 'In the Groove', 'Akışta'],
  [25, 30, 'Drumroll', 'Trampet'],
  [50, 80, 'Showstopper', 'Gösteri Durdurucu'],
  [100, 200, 'Standing Ovation', 'Ayakta Alkış'],
], (g) => ({ en: `Reach a ${g} combo`, tr: `${g} combo yap` }));

tiered('materials', 'collect', (p) => p.materialsSeen.length, [
  [8, 20, 'Woodworker', 'Marangoz'],
  [16, 50, 'Material Witness', 'Malzeme Tanığı'],
  [MATERIALS.length, 120, 'Every Surface', 'Her Yüzey'],
], (g) => ({ en: `Discover ${g} target types`, tr: `${g} hedef türü keşfet` }));

tiered('families', 'boss', (p) => Object.keys(p.bosses).length, [
  [4, 40, 'Rogues Gallery', 'Kötüler Galerisi'],
  [BOSSES.length, 200, 'Full Bestiary', 'Tam Bestiyer'],
], (g) => ({ en: `Defeat ${g} different boss families`, tr: `${g} farklı boss ailesini yen` }));

tiered('events', 'event', (p) => Object.keys(p.events).length, [
  [5, 30, 'Sideshow Regular', 'Gösteri Müdavimi'],
  [15, 150, 'Seen It All', 'Her Şeyi Gördüm'],
], (g) => ({ en: `Complete ${g} different events`, tr: `${g} farklı etkinlik tamamla` }));

tiered('owned', 'knife', (p) => p.owned.length, [
  [5, 20, 'Knife Roll', 'Bıçak Rulosu'],
  [15, 60, 'Collector', 'Koleksiyoncu'],
  [30, 150, 'Armory', 'Cephanelik'],
  [KNIVES.length, 500, 'Every Blade', 'Bütün Bıçaklar'],
], (g) => ({ en: `Own ${g} knives`, tr: `${g} bıçağa sahip ol` }));

tiered('coins', 'coin', (p) => p.totalCoins, [
  [1000, 30, 'Pocket Change', 'Cep Harçlığı'],
  [10000, 150, 'Full Purse', 'Dolu Kese'],
  [50000, 400, 'Treasurer', 'Hazinedar'],
], (g) => ({ en: `Earn ${fmt(g)} coins in total`, tr: `Toplam ${fmt(g)} altın kazan` }));

tiered('thrown', 'knife', (p) => p.stats.knivesThrown, [
  [1000, 20, 'Busy Hands', 'Meşgul Eller'],
  [10000, 120, 'Ten Thousand Throws', 'On Bin Atış'],
], (g) => ({ en: `Throw ${fmt(g)} knives`, tr: `${fmt(g)} bıçak fırlat` }));

tiered('runs', 'mode', (p) => p.stats.runs, [
  [10, 15, 'Regular', 'Müdavim'],
  [100, 100, 'Lifer', 'Ömürlük'],
], (g) => ({ en: `Play ${g} runs`, tr: `${g} koşu oyna` }));

tiered('items', 'collect', (p) => p.stats.itemsCollected, [
  [100, 25, 'Fruit Stand', 'Meyve Tezgâhı'],
  [1000, 150, 'Harvest', 'Hasat'],
], (g) => ({ en: `Collect ${fmt(g)} rim items`, tr: `${fmt(g)} kenar nesnesi topla` }));

tiered('critical', 'perfect', (p) => p.stats.criticals, [
  [50, 40, 'Weak Point', 'Zayıf Nokta'],
  [300, 150, 'Surgeon', 'Cerrah'],
], (g) => ({ en: `Hit ${g} weak spots`, tr: `${g} zayıf noktayı vur` }));

const single = (id: string, icon: AchievementDef['icon'], en: string, tr: string, dEn: string, dTr: string, reward: number, progress: AchievementDef['progress'], goal = 1, knife?: string) =>
  defs.push({ id, icon, name: { en, tr }, desc: { en: dEn, tr: dTr }, reward, progress, goal, knife });

single('jackpot', 'event', 'Hit the Jackpot', 'İkramiyeyi Vur', 'Hit a Jackpot stone', 'Bir İkramiye taşını vur', 50, (p) => p.stats.jackpots, 1, 'jackpotFang');
single('treasure', 'event', 'Finders Keepers', 'Bulan Alır', 'Open a treasure chest', 'Bir hazine sandığı aç', 40, (p) => p.stats.treasures, 1, 'fairPrize');
single('lucky', 'event', 'Lucky Day', 'Şanslı Gün', 'Clear a Lucky Knife level', 'Şanslı Bıçak seviyesini geç', 30, (p) => p.events.luckyKnife ?? 0, 1, 'luckyCharm');
single('marathon', 'boss', 'Marathon Runner', 'Maraton Koşucusu', 'Finish a Boss Marathon', 'Bir Boss Maratonu bitir', 200, (p) => p.events.bossMarathon ?? 0, 1, 'marathoner');
single('daily1', 'mode', 'Daily Bread', 'Günlük Ekmek', 'Play a Daily Challenge', 'Bir Günlük Mücadele oyna', 15, (p) => p.stats.dailyPlayed);
single('daily7', 'mode', 'Seven Days', 'Yedi Gün', 'Play 7 Daily Challenges', '7 Günlük Mücadele oyna', 80, (p) => p.stats.dailyPlayed, 7);
single('zen20', 'mode', 'Still Water', 'Durgun Su', 'Reach level 20 in Zen', "Zen'de 20. seviyeye ulaş", 30, (p) => bestLevel(p, 'zen'), 20);
single('hard10', 'mode', 'Hard Shell', 'Sert Kabuk', 'Reach level 10 in Hardcore', "Hardcore'da 10. seviyeye ulaş", 60, (p) => bestLevel(p, 'hardcore'), 10);
single('hard25', 'mode', 'Diamond Grip', 'Elmas Kavrayış', 'Reach level 25 in Hardcore', "Hardcore'da 25. seviyeye ulaş", 200, (p) => bestLevel(p, 'hardcore'), 25);
single('speed15', 'mode', 'Quick Draw', 'Seri Atıcı', 'Reach level 15 in Speed', "Speed'de 15. seviyeye ulaş", 60, (p) => bestLevel(p, 'speed'), 15);
single('rush5', 'boss', 'Gauntlet', 'Eldiven', 'Reach level 5 in Boss Rush', "Boss Rush'ta 5. seviyeye ulaş", 60, (p) => bestLevel(p, 'bossRush'), 5);
single('rush15', 'boss', 'Throne Room', 'Taht Odası', 'Reach level 15 in Boss Rush', "Boss Rush'ta 15. seviyeye ulaş", 250, (p) => bestLevel(p, 'bossRush'), 15);
single('focus50', 'perfect', 'Bullet Time', 'Ağır Çekim', 'Use Focus 50 times', 'Focus\'u 50 kez kullan', 30, (p) => p.stats.focusUsed, 50);
single('overdrive25', 'combo', 'Redline', 'Kırmızı Çizgi', 'Trigger Overdrive 25 times', '25 kez Overdrive tetikle', 50, (p) => p.stats.overdrives, 25);
single('legendary', 'knife', 'Gilded', 'Yaldızlı', 'Own a Legendary knife', 'Bir Legendary bıçağa sahip ol', 60, (p) => ownedOf(p, (r) => r === 'legendary'));
single('mythic', 'knife', 'Myth Made Real', 'Efsane Gerçek Oldu', 'Own a Mythic knife', 'Bir Mythic bıçağa sahip ol', 200, (p) => ownedOf(p, (r) => r === 'mythic'));
single('score10k', 'level', 'Five Figures', 'Beş Hane', 'Score 10,000 in one run', 'Tek koşuda 10.000 puan yap', 40, (p) => Math.max(0, ...Object.values(p.best).map((r) => r?.score ?? 0)), 10000);
single('score100k', 'level', 'Six Figures', 'Altı Hane', 'Score 100,000 in one run', 'Tek koşuda 100.000 puan yap', 200, (p) => Math.max(0, ...Object.values(p.best).map((r) => r?.score ?? 0)), 100000);

export const ACHIEVEMENTS: AchievementDef[] = defs;
