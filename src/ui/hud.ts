import Phaser from 'phaser';
import { VIEW_W } from '../config/constants';
import { formatNumber, t } from '../localization/i18n';
import type { TextureCache } from '../effects/textures';

export const FONT_DISPLAY = '"Ultra", Georgia, serif';
export const FONT_BODY = '"Chivo", "Segoe UI", sans-serif';

const CREAM = '#F4E6C9';
const GOLD = '#E9B949';
const ORANGE = '#E87339';

export function txt(scene: Phaser.Scene, x: number, y: number, s: string, size: number, opts: Partial<Phaser.Types.GameObjects.Text.TextStyle> & { display?: boolean } = {}) {
  const { display, ...style } = opts;
  return scene.add
    .text(x, y, s, {
      fontFamily: display ? FONT_DISPLAY : FONT_BODY,
      fontSize: `${size}px`,
      color: CREAM,
      resolution: Math.min(2, (window.devicePixelRatio || 1) * 1.25),
      ...style,
    })
    .setOrigin(0.5);
}

export interface HudState {
  score: number;
  coins: number;
  level: number;
  combo: number;
  multiplier: number;
  comboFrac: number;
  knivesLeft: number;
  knivesTotal: number;
  focusCharges: number;
  focusMax: number;
  focusActive: boolean;
  overdrive: number;
  overdriveActive: boolean;
  timeFrac?: number;
  bossName?: string;
  phase?: [number, number];
}

/** In-game overlay. Lives in its own container so the world camera can shake without moving it. */
export class Hud {
  readonly root: Phaser.GameObjects.Container;
  private top: Phaser.GameObjects.Container;
  private bottom: Phaser.GameObjects.Container;
  private score: Phaser.GameObjects.Text;
  private combo: Phaser.GameObjects.Text;
  private comboBar: Phaser.GameObjects.Graphics;
  private level: Phaser.GameObjects.Text;
  private pips: Phaser.GameObjects.Graphics;
  private coins: Phaser.GameObjects.Text;
  private coinIcon: Phaser.GameObjects.Image;
  private knives: Phaser.GameObjects.Image[] = [];
  private focus: Phaser.GameObjects.Container;
  private focusG: Phaser.GameObjects.Graphics;
  private overdrive: Phaser.GameObjects.Graphics;
  private timer: Phaser.GameObjects.Graphics;
  private boss: Phaser.GameObjects.Text;
  private hint: Phaser.GameObjects.Text;
  private dev: Phaser.GameObjects.Text;
  pauseZone: Phaser.GameObjects.Zone;
  focusZone: Phaser.GameObjects.Zone;
  private last: Partial<HudState> = {};
  private knifeKey = '';

  constructor(private readonly scene: Phaser.Scene, private readonly tex: TextureCache) {
    this.root = scene.add.container(0, 0);
    this.top = scene.add.container(0, 0);
    this.bottom = scene.add.container(0, 0);
    this.score = txt(scene, 36, 52, '0', 44, { display: true }).setOrigin(0, 0.5);
    this.combo = txt(scene, 38, 98, '', 22, { color: GOLD, fontStyle: '700' }).setOrigin(0, 0.5);
    this.comboBar = scene.add.graphics();
    this.level = txt(scene, VIEW_W / 2, 46, '', 24, { fontStyle: '700', letterSpacing: 3 } as never);
    this.pips = scene.add.graphics();
    this.coins = txt(scene, 600, 52, '0', 30, { display: true, color: GOLD }).setOrigin(1, 0.5);
    this.coinIcon = scene.add.image(622, 52, tex.item('coin')).setScale(0.62 / tex.scale);
    const pause = scene.add.graphics();
    pause.fillStyle(0x101923, 0.55).fillRoundedRect(650, 22, 56, 56, 10);
    pause.lineStyle(2, 0xf4e6c9, 0.5).strokeRoundedRect(650, 22, 56, 56, 10);
    pause.fillStyle(0xf4e6c9, 1).fillRect(668, 36, 7, 28).fillRect(681, 36, 7, 28);
    this.pauseZone = scene.add.zone(678, 50, 84, 84).setInteractive({ useHandCursor: true });
    this.boss = txt(scene, VIEW_W / 2, 124, '', 22, { color: ORANGE, fontStyle: '700' });
    this.timer = scene.add.graphics();
    this.focus = scene.add.container(648, 1150);
    this.focusG = scene.add.graphics();
    this.focus.add(this.focusG);
    this.focusZone = scene.add.zone(648, 1150, 110, 110).setInteractive({ useHandCursor: true });
    this.overdrive = scene.add.graphics();
    this.hint = txt(scene, VIEW_W / 2, 1010, '', 24, { color: CREAM, align: 'center', wordWrap: { width: 560 } }).setAlpha(0);
    this.dev = txt(scene, 36, 140, '', 16, { color: '#9FB3B0', fontFamily: 'Consolas, monospace' }).setOrigin(0, 0).setVisible(false);
    this.top.add([this.comboBar, this.score, this.combo, this.level, this.pips, this.coins, this.coinIcon, pause, this.boss, this.timer, this.dev, this.pauseZone]);
    this.bottom.add([this.focus, this.overdrive, this.focusZone]);
    this.root.add([this.top, this.bottom, this.hint]);
  }

  /** Pins the top and bottom groups to the screen edges on tall displays. */
  layout(extra: number): void {
    this.top.y = -extra / 2;
    this.bottom.y = extra / 2;
  }

  setVisible(v: boolean): void {
    this.root.setVisible(v);
    this.pauseZone.input!.enabled = v;
    this.focusZone.input!.enabled = v;
  }

  setKnife(id: string): void {
    this.knifeKey = this.tex.knife(id);
    for (const k of this.knives) k.setTexture(this.knifeKey).setScale(0.26 / this.tex.scale);
    this.coinIcon.setTexture(this.tex.item('coin')).setScale(0.62 / this.tex.scale);
  }

  showHint(text: string): void {
    this.hint.setText(text).setAlpha(0);
    this.scene.tweens.add({ targets: this.hint, alpha: 0.9, duration: 300 });
  }

  hideHint(): void {
    if (this.hint.alpha > 0) this.scene.tweens.add({ targets: this.hint, alpha: 0, duration: 250 });
  }

  setDev(text: string | null): void {
    this.dev.setVisible(!!text);
    if (text) this.dev.setText(text);
  }

  update(s: HudState): void {
    const L = this.last;
    if (L.score !== s.score) {
      this.score.setText(formatNumber(s.score));
      if ((L.score ?? 0) < s.score) {
        this.score.setScale(1.08);
        this.scene.tweens.add({ targets: this.score, scale: 1, duration: 140 });
      }
    }
    if (L.coins !== s.coins) this.coins.setText(formatNumber(s.coins));
    if (L.level !== s.level) {
      this.level.setText(`${t('level').toUpperCase()} ${formatNumber(s.level)}`);
      this.drawPips(s.level);
    }
    if (L.combo !== s.combo || L.multiplier !== s.multiplier) {
      this.combo.setText(s.combo >= 3 ? `${t('combo').toUpperCase()} ${s.combo}  ×${s.multiplier.toFixed(1)}` : '');
    }
    this.comboBar.clear();
    if (s.combo >= 3) {
      this.comboBar.fillStyle(0xe9b949, 0.25).fillRect(38, 116, 180, 4);
      this.comboBar.fillStyle(0xe9b949, 1).fillRect(38, 116, 180 * s.comboFrac, 4);
    }
    if (L.knivesLeft !== s.knivesLeft || L.knivesTotal !== s.knivesTotal) this.drawKnives(s.knivesLeft, s.knivesTotal);
    if (L.focusCharges !== s.focusCharges || L.focusActive !== s.focusActive || L.focusMax !== s.focusMax) this.drawFocus(s);
    if (L.overdrive !== s.overdrive || L.overdriveActive !== s.overdriveActive) this.drawOverdrive(s);
    if (L.bossName !== s.bossName || L.phase?.[0] !== s.phase?.[0]) {
      this.boss.setText(s.bossName ? `${s.bossName}${s.phase && s.phase[1] > 1 ? `  ·  ${t('phase', { n: s.phase[0], total: s.phase[1] })}` : ''}` : '');
    }
    this.timer.clear();
    if (s.timeFrac !== undefined) {
      const w = 300;
      this.timer.fillStyle(0x101923, 0.6).fillRoundedRect(VIEW_W / 2 - w / 2, 150, w, 10, 5);
      this.timer.fillStyle(s.timeFrac < 0.25 ? 0xe87339 : 0xf4e6c9, 1).fillRoundedRect(VIEW_W / 2 - w / 2, 150, Math.max(10, w * s.timeFrac), 10, 5);
    }
    this.last = { ...s, phase: s.phase ? [...s.phase] as [number, number] : undefined };
  }

  private drawPips(level: number): void {
    const g = this.pips;
    g.clear();
    const inCycle = ((level - 1) % 5) + 1;
    const x0 = VIEW_W / 2 - 52;
    for (let i = 1; i <= 5; i++) {
      const x = x0 + (i - 1) * 26;
      const y = 82;
      const boss = i === 5;
      const done = i < inCycle;
      const cur = i === inCycle;
      const size = boss ? 9 : 6;
      g.fillStyle(boss ? 0xe87339 : 0xf4e6c9, done || cur ? 1 : 0.25);
      g.beginPath();
      g.moveTo(x, y - size);
      g.lineTo(x + size, y);
      g.lineTo(x, y + size);
      g.lineTo(x - size, y);
      g.closePath();
      g.fillPath();
      if (cur) {
        g.lineStyle(2, 0xf4e6c9, 0.9);
        g.strokeCircle(x, y, size + 5);
      }
    }
  }

  private drawKnives(left: number, total: number): void {
    const show = Math.min(total, 18);
    while (this.knives.length < show) {
      const img = this.scene.add.image(0, 0, this.knifeKey || this.tex.knife('booth')).setScale(0.26 / this.tex.scale);
      this.bottom.add(img);
      this.knives.push(img);
    }
    const step = show > 12 ? 24 : 32;
    this.knives.forEach((img, i) => {
      if (i >= show) {
        img.setVisible(false);
        return;
      }
      img.setVisible(true).setPosition(48, 1210 - i * step);
      const active = i < Math.min(left, show);
      img.setAlpha(active ? 1 : 0.22);
      if (active) img.clearTint();
      else img.setTint(0x101923);
    });
  }

  private drawFocus(s: HudState): void {
    const g = this.focusG;
    g.clear();
    if (s.focusMax <= 0) {
      this.focus.setVisible(false);
      return;
    }
    this.focus.setVisible(true);
    const usable = s.focusCharges > 0 || s.focusActive;
    g.fillStyle(0x101923, 0.6).fillCircle(0, 0, 40);
    g.lineStyle(3, s.focusActive ? 0xe9b949 : 0xf4e6c9, usable ? 0.9 : 0.3).strokeCircle(0, 0, 40);
    const c = usable ? 0xf4e6c9 : 0x6b7376;
    g.lineStyle(3, c, 1);
    g.beginPath();
    g.moveTo(-14, -20);
    g.lineTo(14, -20);
    g.lineTo(-12, 18);
    g.lineTo(12, 18);
    g.lineTo(-14, -20);
    g.strokePath();
    g.fillStyle(0xe9b949, usable ? 1 : 0.3);
    g.fillTriangle(-8, -14, 8, -14, 0, -2);
    g.fillTriangle(-6, 15, 6, 15, 0, 8);
    if (s.focusMax < 90) {
      for (let i = 0; i < s.focusMax; i++) {
        const a = -Math.PI / 2 - 0.5 + i * 0.5;
        g.fillStyle(0xe9b949, i < s.focusCharges ? 1 : 0.2);
        g.fillCircle(Math.cos(a) * 52, Math.sin(a) * 52, 5);
      }
    }
  }

  private drawOverdrive(s: HudState): void {
    const g = this.overdrive;
    g.clear();
    const w = 240;
    const x = VIEW_W / 2 - w / 2;
    const y = 1236;
    g.fillStyle(0x101923, 0.6).fillRoundedRect(x, y, w, 8, 4);
    const frac = s.overdriveActive ? 1 : s.overdrive;
    if (frac > 0) g.fillStyle(s.overdriveActive ? 0xe87339 : 0xe9b949, 1).fillRoundedRect(x, y, Math.max(8, w * frac), 8, 4);
  }
}
