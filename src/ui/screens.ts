import { engine } from '../audio/engine';
import { music } from '../audio/music';
import { playSfx } from '../audio/sfx';
import { MODES, type ModeId } from '../config/modes';
import { applySettings, bus, saves, settings, todayKey } from '../core/app';
import { ACHIEVEMENTS } from '../data/achievements';
import { BOSSES } from '../data/bosses';
import { EVENTS } from '../data/events';
import { KNIVES, KNIFE_BY_ID, RARITY_COLOR, RARITY_ORDER, type KnifeDef } from '../data/knives';
import { MATERIALS, MATERIAL_BY_ID } from '../data/materials';
import { paintKnife, paintKnifePreview, KNIFE_TEX_H, KNIFE_TEX_W } from '../effects/knifeArt';
import { paintFace, paintShade } from '../effects/materialArt';
import { MECHANICS, type PracticeSetup } from '../generation/director';
import { formatNumber, getLang, t, tl } from '../localization/i18n';
import type { StringKey } from '../localization/en';
import { BEHAVIORS, type BehaviorId } from '../physics/rotation';
import type { MechanicId } from '../physics/types';
import type { FpsCap, Quality } from '../storage/save';
import { buyKnife, checkAchievements, knifePrice, type RunSummary } from '../systems/progress';
import { btn, h, icon, toast } from './dom';
import { logo } from './logo';

const MODE_KEYS: Record<ModeId, [StringKey, StringKey]> = {
  endless: ['modeEndless', 'modeEndlessDesc'],
  daily: ['modeDaily', 'modeDailyDesc'],
  zen: ['modeZen', 'modeZenDesc'],
  hardcore: ['modeHardcore', 'modeHardcoreDesc'],
  speed: ['modeSpeed', 'modeSpeedDesc'],
  bossRush: ['modeBossRush', 'modeBossRushDesc'],
  practice: ['modePractice', 'modePracticeDesc'],
};

const BEHAVIOR_NAMES: Record<BehaviorId, [string, string]> = {
  steady: ['Steady', 'Sabit'],
  steadyReverse: ['Steady, reversed', 'Sabit, ters'],
  accelerate: ['Wind-up', 'Kademeli hızlanma'],
  decelerate: ['Wind-down', 'Kademeli yavaşlama'],
  sine: ['Swell', 'Dalga'],
  suddenStop: ['Dead stop', 'Ani duruş'],
  stopGo: ['Stop and go', 'Dur-kalk'],
  pendulum: ['Pendulum', 'Sarkaç'],
  rhythmic: ['Pulse', 'Nabız'],
  timedReverse: ['Turnabout', 'Yön değiştiren'],
  telegraphBurst: ['Shudder and dash', 'Titreyip atılma'],
  spinHold: ['Spin and hold', 'Dön ve bekle'],
  hitSpeedUp: ['Riled up', 'Vurdukça hızlanan'],
  knifeWeight: ['Heavy load', 'Bıçak ağırlığı'],
  counterRings: ['Counter rings', 'Ters halkalar'],
  dualWave: ['Two currents', 'İki akıntı'],
  gear: ['Ratchet', 'Mandal dişli'],
  softRecoil: ['Recoil', 'Geri tepme'],
  iceSlide: ['Ice slide', 'Buzda kayma'],
  fastSlow: ['Sprint and drift', 'Hızlı ve yavaş'],
  beatSync: ['On the beat', 'Ritimde'],
  phaseShift: ['Two minds', 'İki fazlı'],
  slowmoPulse: ['Slow breath', 'Yavaş nefes'],
  impactReverse: ['Kickback', 'Darbeyle dönüş'],
};

const MECHANIC_NAMES: Record<MechanicId, [string, string]> = {
  fruit: ['Rim fruit', 'Kenar meyvesi'],
  weakSpot: ['Critical Crack', 'Kritik Çatlak'],
  chain: ['Chain Break', 'Zincir Kırma'],
  gates: ['Bonus Gates', 'Bonus Kapıları'],
  shields: ['Shield Segments', 'Kalkan Parçaları'],
  shatter: ['Shatter Zone', 'Kırılma Bölgesi'],
  blockers: ['Moving Obstacles', 'Hareketli Engeller'],
  doubleRing: ['Double Ring', 'Çift Halka'],
  gravity: ['Gravity Shift', 'Yerçekimi Değişimi'],
  phase: ['Phase Target', 'Faz Hedefi'],
  precision: ['Precision Window', 'Hassas Pencere'],
};

const pair = (p: [string, string]) => (getLang() === 'tr' ? p[1] : p[0]);

function modeName(id: ModeId): string {
  return t(MODE_KEYS[id][0]);
}

export class UI {
  private root: HTMLElement;
  private layer: HTMLElement;
  private stack: (() => void)[] = [];
  private installEvent: (Event & { prompt?: () => void }) | null = null;
  private previewTimer: number | null = null;

  constructor(root: HTMLElement) {
    this.root = root;
    this.layer = h('div', { class: 'ui-layer' });
    this.root.append(this.layer);
    bus.on('run:pause', () => this.pause());
    bus.on('run:over', (s: RunSummary) => this.gameOver(s));
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.installEvent = e as Event & { prompt?: () => void };
    });
    document.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.stack.length > 1) {
        e.stopPropagation();
        this.back();
      }
    });
  }

  private mount(el: HTMLElement, kind: 'screen' | 'panel' | 'overlay' = 'panel'): void {
    this.stopPreview();
    this.layer.replaceChildren(el);
    el.classList.add(kind);
    requestAnimationFrame(() => el.classList.add('in'));
    const first = el.querySelector<HTMLElement>('[data-autofocus]') ?? el.querySelector<HTMLElement>('button');
    first?.focus({ preventScroll: true });
  }

  private go(render: () => void): void {
    this.stack.push(render);
    render();
  }

  private back(): void {
    playSfx('uiBack');
    this.stack.pop();
    const prev = this.stack[this.stack.length - 1];
    if (prev) prev();
    else this.menu();
  }

  hide(): void {
    this.stopPreview();
    this.layer.replaceChildren();
    this.stack = [];
  }

  private header(title: string): HTMLElement {
    return h('header', { class: 'panel-head' },
      btn([icon('back'), h('span', { class: 'sr' }, t('back'))], () => this.back(), { class: 'icon-btn', sfx: 'uiBack', testid: 'back' }),
      h('h2', {}, title),
      h('div', { class: 'coin-pill' }, icon('coin'), formatNumber(saves.profile.coins)),
    );
  }

  // ---------- main menu ----------

  menu(): void {
    this.stack = [() => this.menu()];
    const p = saves.profile;
    const best = p.best.endless;
    const active = p.activeRun && p.activeRun.mode !== 'practice' ? p.activeRun : undefined;
    const el = h('div', { class: 'menu', 'data-testid': 'menu' },
      h('div', { class: 'menu-top' },
        btn(icon('chart'), () => this.go(() => this.stats()), { class: 'icon-btn', title: t('stats'), testid: 'stats' }),
        h('div', { class: 'coin-pill' }, icon('coin'), formatNumber(p.coins)),
        btn(icon('gear'), () => this.go(() => this.settingsScreen()), { class: 'icon-btn', title: t('settings'), testid: 'settings' }),
      ),
      h('div', { class: 'menu-logo' }, logo()),
      h('div', { class: 'menu-gap' }),
      h('div', { class: 'menu-best' },
        best ? [h('span', { class: 'label' }, t('best')), h('strong', {}, formatNumber(best.score)), h('span', { class: 'sep' }, '·'), h('span', {}, t('bestLevel', { level: formatNumber(best.level) }))] : h('span', { class: 'label' }, t('tapToThrow')),
      ),
      h('div', { class: 'menu-actions' },
        active
          ? btn(t('continueRun', { level: formatNumber(active.level) }), () => this.start({ mode: active.mode, continueRun: true }), { class: 'btn-ghost wide', testid: 'continue' })
          : null,
        btn([icon('play'), h('span', {}, t('play'))], () => this.start({ mode: 'endless' }), { class: 'btn-primary big', testid: 'play' }),
        h('nav', { class: 'menu-row' },
          btn([icon('grid'), h('span', {}, t('modes'))], () => this.go(() => this.modes()), { class: 'tab', testid: 'modes' }),
          btn([icon('calendar'), h('span', {}, t('daily'))], () => this.go(() => this.daily()), { class: 'tab', testid: 'daily' }),
          btn([icon('blade'), h('span', {}, t('shop'))], () => this.go(() => this.shop()), { class: 'tab', testid: 'shop' }),
          btn([icon('shelf'), h('span', {}, t('collection'))], () => this.go(() => this.collection('targets')), { class: 'tab', testid: 'collection' }),
        ),
      ),
    );
    el.querySelector('.btn-primary')?.setAttribute('data-autofocus', '');
    this.mount(el, 'screen');
  }

  private start(req: { mode: ModeId; continueRun?: boolean; practice?: PracticeSetup }): void {
    engine.unlock();
    this.hide();
    bus.emit('run:start', req);
  }

  // ---------- modes ----------

  private modes(): void {
    const p = saves.profile;
    const rows = (Object.keys(MODES) as ModeId[]).map((id) => {
      const [name, desc] = MODE_KEYS[id];
      const best = p.best[id];
      return h('li', { class: `mode-row${id === 'endless' ? ' main' : ''}` },
        h('div', { class: 'mode-text' }, h('h3', {}, t(name)), h('p', {}, t(desc)), best ? h('p', { class: 'rec' }, `${t('record')}: ${formatNumber(best.score)} · ${t('bestLevel', { level: best.level })}`) : null),
        btn(t('start'), () => (id === 'practice' ? this.go(() => this.practice()) : id === 'daily' ? this.go(() => this.daily()) : this.start({ mode: id })), { class: 'btn-small', testid: `mode-${id}` }),
      );
    });
    this.mount(h('section', {}, this.header(t('modes')), h('div', { class: 'panel-body' }, h('ul', { class: 'mode-list' }, rows), h('p', { class: 'note' }, t('localNote')))));
  }

  private daily(): void {
    const key = todayKey();
    const today = saves.profile.daily[key];
    const past = Object.entries(saves.profile.daily).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 7);
    this.mount(h('section', {},
      this.header(t('modeDaily')),
      h('div', { class: 'panel-body' },
        h('div', { class: 'daily-head' },
          h('div', { class: 'daily-date' }, new Date().toLocaleDateString(getLang() === 'tr' ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' })),
          h('p', {}, t('modeDailyDesc')),
          h('p', { class: 'rec' }, today ? t('todayBest', { score: formatNumber(today.score) }) : t('noRecord')),
          btn([icon('play'), h('span', {}, t('start'))], () => this.start({ mode: 'daily' }), { class: 'btn-primary', testid: 'daily-start' }),
        ),
        past.length ? h('table', { class: 'records' }, h('tbody', {}, past.map(([d, r]) => h('tr', {}, h('td', {}, d), h('td', {}, formatNumber(r.score)), h('td', {}, `${t('levelShort')} ${r.level}`))))) : null,
        h('p', { class: 'note' }, t('localNote')),
      ),
    ));
  }

  private practice(): void {
    const state: PracticeSetup = { behavior: 'steady', difficulty: 3 };
    const behaviorSel = h('select', { id: 'pr-b' }, BEHAVIORS.map((b) => h('option', { value: b }, pair(BEHAVIOR_NAMES[b]))));
    const mechSel = h('select', { id: 'pr-m' }, h('option', { value: '' }, t('practiceNone')), (Object.keys(MECHANICS) as MechanicId[]).map((m) => h('option', { value: m }, pair(MECHANIC_NAMES[m]))));
    const diff = h('input', { type: 'range', min: '1', max: '7', step: '0.5', value: '3', id: 'pr-d' }) as HTMLInputElement;
    this.mount(h('section', {},
      this.header(t('modePractice')),
      h('div', { class: 'panel-body form' },
        h('p', {}, t('modePracticeDesc')),
        h('label', { for: 'pr-b' }, t('practiceSpin')), behaviorSel,
        h('label', { for: 'pr-m' }, t('practiceMechanic')), mechSel,
        h('label', { for: 'pr-d' }, t('practiceDifficulty')), diff,
        btn([icon('play'), h('span', {}, t('start'))], () => {
          state.behavior = behaviorSel.value as BehaviorId;
          state.mechanic = (mechSel.value || undefined) as MechanicId | undefined;
          state.difficulty = Number(diff.value);
          this.start({ mode: 'practice', practice: state });
        }, { class: 'btn-primary', testid: 'practice-start' }),
      ),
    ));
  }

  // ---------- shop ----------

  private shop(selected = saves.profile.equipped, filter: 'all' | KnifeDef['rarity'] = 'all'): void {
    const p = saves.profile;
    const sel = KNIFE_BY_ID[selected] ?? KNIVES[0];
    const preview = h('canvas', { class: 'knife-stage', width: '320', height: '360', 'aria-label': tl(sel.name) }) as HTMLCanvasElement;
    const owned = p.owned.includes(sel.id);
    const equipped = p.equipped === sel.id;
    const price = knifePrice(sel.id);
    let action: HTMLElement;
    if (equipped) action = h('div', { class: 'state' }, t('equipped'));
    else if (owned) action = btn(t('equip'), () => {
      p.equipped = sel.id;
      saves.save();
      bus.emit('knife:equipped');
      this.shop(sel.id, filter);
    }, { class: 'btn-primary', testid: 'equip' });
    else if (sel.special) action = h('div', { class: 'state' }, sel.special === 'event' ? t('eventOnly') : t('achievementOnly'));
    else action = btn([icon('coin'), h('span', {}, `${t('buy')} · ${formatNumber(price)}`)], () => {
      if (buyKnife(p, sel.id)) {
        playSfx('purchase');
        p.equipped = sel.id;
        checkAchievements(p);
        saves.save();
        bus.emit('knife:equipped');
        this.shop(sel.id, filter);
      }
    }, { class: 'btn-primary', disabled: p.coins < price, sfx: p.coins < price ? 'denied' : 'uiTap', testid: 'buy' });

    const chips = h('div', { class: 'chips', role: 'tablist' },
      (['all', ...RARITY_ORDER] as const).map((r) => btn(r === 'all' ? t('allKnives') : t(`rarity_${r}` as StringKey), () => this.shop(sel.id, r), { class: `chip${filter === r ? ' on' : ''}` })),
    );
    const list = KNIVES.filter((k) => filter === 'all' || k.rarity === filter);
    const grid = h('div', { class: 'knife-grid' }, list.map((k) => {
      const c = h('canvas', { class: 'knife-thumb' }) as HTMLCanvasElement;
      paintKnifePreview(c, k, 74, -0.5);
      const has = p.owned.includes(k.id);
      const tile = btn([c, h('span', { class: 'kname' }, tl(k.name)), h('span', { class: 'kprice' }, has ? (p.equipped === k.id ? t('equipped') : t('owned')) : k.special ? t('locked') : formatNumber(knifePrice(k.id)))], () => this.shop(k.id, filter), {
        class: `knife-tile${k.id === sel.id ? ' on' : ''}${has ? ' has' : ''}`,
      });
      tile.style.setProperty('--rar', RARITY_COLOR[k.rarity]);
      return tile;
    }));

    this.mount(h('section', { 'data-testid': 'shop' },
      this.header(t('shop')),
      h('div', { class: 'panel-body shop' },
        h('div', { class: 'shop-feature' },
          preview,
          h('div', { class: 'shop-info' },
            h('span', { class: 'rarity', style: { color: RARITY_COLOR[sel.rarity] } }, t(`rarity_${sel.rarity}` as StringKey)),
            h('h3', {}, tl(sel.name)),
            action,
          ),
        ),
        chips,
        grid,
      ),
    ));
    this.startPreview(preview, sel);
  }

  /** Live preview: the selected knife flies into a small log on a loop. */
  private startPreview(canvas: HTMLCanvasElement, k: KnifeDef): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = 320 * dpr;
    canvas.height = 360 * dpr;
    const ctx = canvas.getContext('2d')!;
    const knife = document.createElement('canvas');
    paintKnife(knife, k, dpr);
    const face = document.createElement('canvas');
    paintFace(face, 70, dpr, MATERIAL_BY_ID.log, 7);
    const shade = document.createElement('canvas');
    paintShade(shade, 70, dpr);
    const start = performance.now();
    const stuck: number[] = [1.2, 2.8, 4.4];
    let lastThrow = -1;
    const draw = () => {
      const tt = (performance.now() - start) / 1000;
      const angle = tt * 1.4;
      const cycle = tt % 1.1;
      const n = Math.floor(tt / 1.1);
      if (n !== lastThrow && cycle > 0.32) {
        lastThrow = n;
        stuck.push(Math.PI / 2 - angle);
        if (stuck.length > 7) stuck.shift();
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.scale(dpr, dpr);
      const cx = 160;
      const cy = 130;
      const drawKnifeAt = (x: number, y: number, rot: number) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.scale(0.62, 0.62);
        ctx.drawImage(knife, -KNIFE_TEX_W / 2, -3, KNIFE_TEX_W, KNIFE_TEX_H);
        ctx.restore();
      };
      for (const a of stuck) {
        const wa = a + angle;
        drawKnifeAt(cx + Math.cos(wa) * 52, cy + Math.sin(wa) * 52, wa - Math.PI / 2);
      }
      ctx.drawImage(face, 0, 0, face.width, face.height, cx - face.width / dpr / 2, cy - face.height / dpr / 2, face.width / dpr, face.height / dpr);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.drawImage(face, -face.width / dpr / 2, -face.height / dpr / 2, face.width / dpr, face.height / dpr);
      ctx.restore();
      ctx.drawImage(shade, cx - shade.width / dpr / 2, cy - shade.height / dpr / 2, shade.width / dpr, shade.height / dpr);
      if (cycle < 0.32) {
        const y = 330 - (cycle / 0.32) * (330 - (cy + 70 - 22));
        drawKnifeAt(cx, Math.max(y, cy + 70 - 22), 0);
      } else if (cycle > 0.6) {
        drawKnifeAt(cx, 330 + (1 - (cycle - 0.6) / 0.5) * 30, 0);
      }
      this.previewTimer = requestAnimationFrame(draw);
    };
    draw();
  }

  private stopPreview(): void {
    if (this.previewTimer !== null) cancelAnimationFrame(this.previewTimer);
    this.previewTimer = null;
  }

  // ---------- collection ----------

  private collection(tab: 'targets' | 'bosses' | 'events'): void {
    const p = saves.profile;
    const tabs = h('div', { class: 'chips', role: 'tablist' },
      (['targets', 'bosses', 'events'] as const).map((tb) => btn(t(tb), () => {
        this.stack[this.stack.length - 1] = () => this.collection(tb);
        this.collection(tb);
      }, { class: `chip${tab === tb ? ' on' : ''}` })),
    );
    let body: HTMLElement;
    if (tab === 'targets') {
      body = h('div', { class: 'thumb-grid' }, MATERIALS.map((m) => {
        const seen = p.materialsSeen.includes(m.id);
        const c = h('canvas', { class: 'face-thumb' }) as HTMLCanvasElement;
        paintFace(c, 40, Math.min(window.devicePixelRatio || 1, 2), m, 11);
        return h('figure', { class: `thumb${seen ? '' : ' unseen'}` }, c, h('figcaption', {}, seen ? tl(m.name) : t('undiscovered')));
      }));
    } else if (tab === 'bosses') {
      body = h('div', { class: 'thumb-grid' }, BOSSES.map((b) => {
        const n = p.bosses[b.id] ?? 0;
        const c = h('canvas', { class: 'face-thumb' }) as HTMLCanvasElement;
        paintFace(c, 40, Math.min(window.devicePixelRatio || 1, 2), MATERIAL_BY_ID[b.material], 3, b.crest);
        return h('figure', { class: `thumb${n ? '' : ' unseen'}` }, c, h('figcaption', {}, n ? tl(b.name) : t('undiscovered'), n ? h('small', {}, t('defeated', { n })) : null));
      }));
    } else {
      body = h('ul', { class: 'event-list' }, EVENTS.map((e) => {
        const n = p.events[e.id] ?? 0;
        return h('li', { class: n ? '' : 'unseen' }, h('strong', {}, n ? tl(e.name) : t('undiscovered')), h('span', {}, n ? tl(e.blurb) : ''), n ? h('small', {}, t('completed', { n })) : null);
      }));
    }
    this.mount(h('section', { 'data-testid': 'collection' }, this.header(t('collection')), h('div', { class: 'panel-body' }, tabs, body)));
  }

  // ---------- stats & feats ----------

  private stats(tab: 'stats' | 'feats' = 'stats'): void {
    const p = saves.profile;
    const s = p.stats;
    const time = s.playSeconds >= 3600 ? t('hours', { h: Math.floor(s.playSeconds / 3600), m: Math.floor((s.playSeconds % 3600) / 60) }) : t('minutes', { m: Math.floor(s.playSeconds / 60) });
    const tabs = h('div', { class: 'chips' },
      btn(t('stats'), () => this.stats('stats'), { class: `chip${tab === 'stats' ? ' on' : ''}` }),
      btn(`${t('achievements')} ${Object.keys(p.achievements).length}/${ACHIEVEMENTS.length}`, () => this.stats('feats'), { class: `chip${tab === 'feats' ? ' on' : ''}`, testid: 'feats' }),
    );
    let body: HTMLElement;
    if (tab === 'stats') {
      const rows: [StringKey, string][] = [
        ['statRuns', formatNumber(s.runs)], ['statLevels', formatNumber(s.levelsCleared)], ['statThrown', formatNumber(s.knivesThrown)],
        ['statPerfects', formatNumber(s.perfects)], ['statCriticals', formatNumber(s.criticals)], ['statBosses', formatNumber(s.bossesDefeated)],
        ['statItems', formatNumber(s.itemsCollected)], ['statBestCombo', formatNumber(s.bestCombo)], ['statCoins', formatNumber(p.totalCoins)],
        ['statMaterials', `${p.materialsSeen.length}/${MATERIALS.length}`], ['statTime', time],
      ];
      const recs = (Object.keys(MODES) as ModeId[]).filter((m) => p.records[m]?.length);
      body = h('div', {},
        h('dl', { class: 'stat-list' }, rows.flatMap(([k, v]) => [h('dt', {}, t(k)), h('dd', {}, v)])),
        recs.length ? h('h3', { class: 'sub' }, t('topRuns')) : null,
        ...recs.map((m) => h('div', { class: 'rec-block' }, h('h4', {}, modeName(m)), h('table', { class: 'records' }, h('tbody', {}, (p.records[m] ?? []).slice(0, 5).map((r, i) => h('tr', {}, h('td', {}, String(i + 1)), h('td', {}, formatNumber(r.score)), h('td', {}, `${t('levelShort')} ${r.level}`), h('td', {}, r.date))))))),
        h('p', { class: 'note' }, t('localNote')),
      );
    } else {
      body = h('ul', { class: 'feat-list' }, ACHIEVEMENTS.map((a) => {
        const got = p.achievements[a.id];
        const prog = Math.min(1, a.progress(p) / a.goal);
        return h('li', { class: got ? 'got' : '' },
          h('div', { class: 'feat-text' }, h('strong', {}, tl(a.name)), h('span', {}, tl(a.desc)), got ? h('small', {}, t('unlockedOn', { date: got })) : h('div', { class: 'bar' }, h('i', { style: { width: `${prog * 100}%` } }))),
          h('span', { class: 'feat-reward' }, a.knife ? `${t('reward', { n: a.reward })} + ${tl(KNIFE_BY_ID[a.knife].name)}` : t('reward', { n: a.reward })),
        );
      }));
    }
    this.mount(h('section', { 'data-testid': 'stats' }, this.header(t('stats')), h('div', { class: 'panel-body' }, tabs, body)));
  }

  // ---------- settings ----------

  private settingsScreen(): void {
    const s = settings();
    const save = () => {
      saves.save();
      applySettings();
    };
    const slider = (key: 'master' | 'music' | 'sfx', label: StringKey) => {
      const input = h('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(s[key]), id: `set-${key}`, 'aria-label': t(label) }) as HTMLInputElement;
      input.addEventListener('input', () => {
        s[key] = Number(input.value);
        applySettings();
      });
      input.addEventListener('change', () => {
        save();
        if (key === 'sfx') playSfx('uiTap');
      });
      return h('div', { class: 'row' }, h('label', { for: `set-${key}` }, t(label)), input);
    };
    const toggle = (key: 'shake' | 'vibration' | 'devStats', label: StringKey) =>
      h('div', { class: 'row' }, h('span', {}, t(label)), btn(s[key] ? t('on') : t('off'), () => {
        s[key] = !s[key];
        save();
        this.settingsScreen();
      }, { class: `toggle${s[key] ? ' on' : ''}`, sfx: 'uiToggle', testid: `toggle-${key}` }));
    const choice = <T extends string | number>(label: StringKey, value: T, options: [T, string][], set: (v: T) => void, testid: string) =>
      h('div', { class: 'row' }, h('span', {}, t(label)), h('div', { class: 'seg', 'data-testid': testid }, options.map(([v, name]) => btn(name, () => {
        set(v);
        save();
        this.settingsScreen();
      }, { class: `seg-btn${v === value ? ' on' : ''}`, sfx: 'uiToggle' }))));

    const fileInput = h('input', { type: 'file', accept: 'application/json,.json', class: 'hidden' }) as HTMLInputElement;
    fileInput.addEventListener('change', async () => {
      const f = fileInput.files?.[0];
      if (!f) return;
      try {
        saves.importJson(await f.text());
        applySettings();
        bus.emit('knife:equipped');
        toast(t('importOk'));
        this.settingsScreen();
      } catch {
        toast(t('importFail'));
      }
    });

    this.mount(h('section', { 'data-testid': 'settings-screen' },
      this.header(t('settings')),
      h('div', { class: 'panel-body form' },
        h('h3', { class: 'sub' }, t('language')),
        choice('language', s.lang, [['tr', 'Türkçe'], ['en', 'English']], (v) => (s.lang = v), 'lang'),
        h('h3', { class: 'sub' }, t('audio')),
        slider('master', 'master'), slider('music', 'music'), slider('sfx', 'sfx'),
        h('h3', { class: 'sub' }, t('display')),
        choice<Quality>('quality', s.quality, [['auto', t('qualityAuto')], ['low', t('qualityLow')], ['medium', t('qualityMedium')], ['high', t('qualityHigh')], ['ultra', t('qualityUltra')]], (v) => (s.quality = v), 'quality'),
        choice<FpsCap>('fps', s.fps, [[0, t('fpsAuto')], [30, '30'], [60, '60'], [90, '90'], [120, '120'], [144, '144']], (v) => {
          s.fps = v;
          window.setTimeout(() => bus.emit('fps:changed'), 0);
        }, 'fps'),
        h('div', { class: 'row' }, h('span', {}, t('effects')), btn(s.effects === 'full' ? t('on') : t('off'), () => {
          s.effects = s.effects === 'full' ? 'reduced' : 'full';
          save();
          this.settingsScreen();
        }, { class: `toggle${s.effects === 'full' ? ' on' : ''}`, sfx: 'uiToggle' })),
        toggle('shake', 'shake'), toggle('vibration', 'vibration'), toggle('devStats', 'devStats'),
        h('h3', { class: 'sub' }, t('data')),
        h('div', { class: 'row wrap' },
          btn(t('exportSave'), () => this.exportSave(), { class: 'btn-small' }),
          btn(t('importSave'), () => fileInput.click(), { class: 'btn-small' }),
          btn(t('resetSave'), () => {
            if (window.confirm(t('resetConfirm'))) {
              saves.reset();
              bus.emit('knife:equipped');
              this.settingsScreen();
            }
          }, { class: 'btn-small danger' }),
          this.installEvent ? btn(t('install'), () => this.installEvent?.prompt?.(), { class: 'btn-small' }) : null,
          fileInput,
        ),
      ),
    ));
  }

  private exportSave(): void {
    const blob = new Blob([saves.exportJson()], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: `tubis-knife-save-${todayKey()}.json` });
    document.body.append(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  // ---------- in-run overlays ----------

  private pause(): void {
    const el = h('div', { class: 'pause', 'data-testid': 'pause' },
      h('h2', {}, t('paused')),
      btn(t('resume'), () => {
        this.hide();
        bus.emit('run:resume');
      }, { class: 'btn-primary', testid: 'resume' }),
      btn(t('restart'), () => {
        this.hide();
        bus.emit('run:restart');
      }, { class: 'btn-ghost' }),
      btn(t('settings'), () => {
        this.stack = [() => this.pause()];
        this.go(() => this.settingsScreen());
      }, { class: 'btn-ghost' }),
      btn(t('mainMenu'), () => {
        bus.emit('run:quit');
        this.menu();
      }, { class: 'btn-ghost', testid: 'quit' }),
    );
    this.stack = [() => this.pause()];
    this.mount(el, 'overlay');
  }

  private gameOver(s: RunSummary): void {
    const title = s.newRecord ? t('newRecord') : t('gameOver');
    const el = h('div', { class: `over${s.newRecord ? ' record' : ''}`, 'data-testid': 'gameover' },
      h('p', { class: 'over-mode' }, modeName(s.mode)),
      h('h2', {}, title),
      h('div', { class: 'over-level' }, h('span', {}, t('reached')), h('strong', {}, formatNumber(s.level))),
      h('dl', { class: 'over-stats' },
        h('dt', {}, t('totalScore')), h('dd', { class: 'score' }, formatNumber(s.score)),
        h('dt', {}, t('earned')), h('dd', {}, `+${formatNumber(s.coins + s.achievementCoins)}`),
        h('dt', {}, t('bestCombo')), h('dd', {}, formatNumber(s.bestCombo)),
        h('dt', {}, t('perfectCount')), h('dd', {}, formatNumber(s.perfects)),
      ),
      s.achievements.length
        ? h('ul', { class: 'over-feats' }, s.achievements.map((a) => h('li', {}, h('span', {}, t('featUnlocked')), h('strong', {}, tl(a.name)), a.knife ? h('em', {}, `${t('newKnife')}: ${tl(KNIFE_BY_ID[a.knife].name)}`) : null)))
        : null,
      h('div', { class: 'over-actions' },
        btn(t('playAgain'), () => {
          this.hide();
          bus.emit('run:restart');
        }, { class: 'btn-primary big', testid: 'again' }),
        h('div', { class: 'row' },
          btn(t('mainMenu'), () => {
            bus.emit('run:quit');
            this.menu();
          }, { class: 'btn-ghost', testid: 'over-menu' }),
          btn([icon('share'), h('span', {}, t('share'))], () => void this.share(s), { class: 'btn-ghost' }),
        ),
      ),
    );
    this.stack = [() => this.gameOver(s)];
    this.mount(el, 'overlay');
    if (s.achievements.length) window.setTimeout(() => playSfx('achievement'), 700);
    if (s.newRecord) music.setIntensity(0.6);
  }

  private async share(s: RunSummary): Promise<void> {
    const text = t('shareText', { mode: modeName(s.mode), level: formatNumber(s.level), score: formatNumber(s.score) });
    const card = await scoreCard(s);
    const file = card ? new File([card], 'tubis-knife-score.png', { type: 'image/png' }) : null;
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    try {
      if (file && nav.canShare?.({ files: [file] })) {
        await nav.share({ text, files: [file] });
        return;
      }
      if (nav.share) {
        await nav.share({ text, url: location.href });
        return;
      }
    } catch {
      return;
    }
    try {
      await navigator.clipboard.writeText(`${text} ${location.href}`);
      toast(t('shared'));
    } catch {
      toast(text, 4000);
    }
    if (card) {
      const a = h('a', { href: URL.createObjectURL(card), download: 'tubis-knife-score.png' });
      document.body.append(a);
      a.click();
      a.remove();
    }
  }
}

/** A 1080x1350 image of the run, drawn locally. Nothing leaves the device unless the player shares it. */
async function scoreCard(s: RunSummary): Promise<Blob | null> {
  try {
    await document.fonts.ready;
    const c = document.createElement('canvas');
    c.width = 1080;
    c.height = 1350;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#102D38';
    ctx.fillRect(0, 0, c.width, c.height);
    for (let x = 0; x < c.width; x += 90) {
      ctx.fillStyle = x % 180 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.03)';
      ctx.fillRect(x, 0, 90, c.height);
    }
    ctx.strokeStyle = '#E9B949';
    ctx.lineWidth = 6;
    ctx.strokeRect(48, 48, c.width - 96, c.height - 96);
    ctx.strokeStyle = 'rgba(233,185,73,0.4)';
    ctx.lineWidth = 2;
    ctx.strokeRect(66, 66, c.width - 132, c.height - 132);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#F4E6C9';
    ctx.font = '120px Ultra, Georgia, serif';
    ctx.fillText('TUBIS', 540, 250);
    ctx.fillStyle = '#E87339';
    ctx.font = '700 54px Chivo, sans-serif';
    ctx.fillText('K N I F E', 540, 330);
    const knife = document.createElement('canvas');
    paintKnife(knife, KNIFE_BY_ID[saves.profile.equipped] ?? KNIVES[0], 2.4);
    ctx.save();
    ctx.translate(540, 560);
    ctx.rotate(-0.6);
    ctx.drawImage(knife, -knife.width / 2, -knife.height / 2);
    ctx.restore();
    ctx.fillStyle = '#E9B949';
    ctx.font = '700 44px Chivo, sans-serif';
    ctx.fillText(modeName(s.mode).toUpperCase(), 540, 800);
    ctx.fillStyle = '#F4E6C9';
    ctx.font = '150px Ultra, Georgia, serif';
    ctx.fillText(formatNumber(s.score), 540, 980);
    ctx.font = '700 52px Chivo, sans-serif';
    ctx.fillText(`${t('level')} ${formatNumber(s.level)}  ·  ${t('bestCombo')} ${s.bestCombo}`, 540, 1080);
    ctx.fillStyle = 'rgba(244,230,201,0.6)';
    ctx.font = '36px Chivo, sans-serif';
    ctx.fillText(todayKey(), 540, 1200);
    return await new Promise((res) => c.toBlob((b) => res(b), 'image/png'));
  } catch {
    return null;
  }
}
