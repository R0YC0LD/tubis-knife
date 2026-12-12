import Phaser from 'phaser';
import { KNIFE_EMBED, KNIFE_LENGTH, RING_OFFSET, TARGET_X } from '../config/constants';
import { TAU } from '../core/math';
import { createRng } from '../core/rng';
import { BOSS_BY_ID } from '../data/bosses';
import { MATERIAL_BY_ID, type MaterialDef } from '../data/materials';
import { KNIFE_TEX_H, KNIFE_TIP_Y } from '../effects/knifeArt';
import { paintFace, paintShade, paintWall } from '../effects/materialArt';
import type { TextureCache } from '../effects/textures';
import { plateActive, type LivePlate, type LiveItem } from '../physics/sim';
import type { LevelSpec, PhaseSpec } from '../physics/types';

export interface StuckSprite {
  id: number;
  angle: number;
  img: Phaser.GameObjects.Image;
}

const ITEM_RADIUS_OFFSET = 26;

/** Everything that makes up one target on screen. Owns its Phaser objects and destroys them on `destroy`. */
export class TargetView {
  root: Phaser.GameObjects.Container;
  spin: Phaser.GameObjects.Container;
  private wall: Phaser.GameObjects.Image;
  private knives: Phaser.GameObjects.Container;
  face: Phaser.GameObjects.Image;
  private plates: Phaser.GameObjects.Graphics;
  private shadeImg: Phaser.GameObjects.Image;
  private itemsLayer: Phaser.GameObjects.Container;
  private ring: Phaser.GameObjects.Graphics;
  private flash: Phaser.GameObjects.Arc;
  stuck: StuckSprite[] = [];
  items = new Map<number, Phaser.GameObjects.Image>();
  readonly material: MaterialDef;
  readonly radius: number;
  private plateSig = '';
  private recoil = 0;
  private recoilDir = 1;
  mysteryHidden = false;
  private static breaks = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly tex: TextureCache,
    readonly spec: LevelSpec,
    readonly y: number,
    private readonly knifeId: string,
    keySuffix: string,
  ) {
    this.material = MATERIAL_BY_ID[spec.materialId];
    this.radius = spec.radius;
    const s = tex.scale;
    const crest = spec.bossId ? BOSS_BY_ID[spec.bossId].crest : undefined;
    const faceKey = tex.replace(`face${keySuffix}`, (c) => paintFace(c, spec.radius, s, this.material, spec.seed, crest));
    const shadeKey = tex.replace(`shade${keySuffix}`, (c) => paintShade(c, spec.radius, s));
    const wallKey = tex.replace(`wall${keySuffix}`, (c) => paintWall(c, spec.radius, s, this.material));

    this.root = scene.add.container(TARGET_X, y);
    this.wall = scene.add.image(0, 0, wallKey).setScale(1 / s);
    this.spin = scene.add.container(0, 0);
    this.knives = scene.add.container(0, 0);
    this.face = scene.add.image(0, 0, faceKey).setScale(1 / s);
    this.plates = scene.add.graphics();
    this.spin.add([this.knives, this.face, this.plates]);
    this.shadeImg = scene.add.image(0, 0, shadeKey).setScale(1 / s);
    this.itemsLayer = scene.add.container(0, 0);
    this.ring = scene.add.graphics();
    this.flash = scene.add.circle(0, 0, spec.radius, 0xfff6e1, 0);
    this.root.add([this.wall, this.spin, this.shadeImg, this.itemsLayer, this.ring, this.flash]);
    if (spec.mystery) {
      this.mysteryHidden = true;
      this.face.setTintMode(Phaser.TintModes.FILL).setTint(0x1b2a33);
    }
  }

  setPhase(phase: PhaseSpec, plates: LivePlate[], items: LiveItem[], stuck: { id: number; angle: number; pre: boolean }[]): void {
    for (const k of this.stuck) k.img.destroy();
    this.stuck = [];
    for (const s of stuck) this.addStuck(s.id, s.angle, s.pre);
    for (const img of this.items.values()) img.destroy();
    this.items.clear();
    items.forEach((it, i) => {
      if (!it.alive) return;
      const r = this.radius + ITEM_RADIUS_OFFSET;
      const img = this.scene.add
        .image(Math.cos(it.angle) * r, Math.sin(it.angle) * r, this.tex.item(it.kind))
        .setScale(1 / this.tex.scale)
        .setRotation(it.angle + Math.PI / 2);
      this.itemsLayer.add(img);
      this.items.set(i, img);
    });
    this.plateSig = '';
    this.drawPlates(plates, 0);
    this.drawRing(phase);
  }

  addStuck(id: number, angle: number, pre: boolean): StuckSprite {
    const r = this.radius - KNIFE_EMBED;
    const img = this.scene.add
      .image(Math.cos(angle) * r, Math.sin(angle) * r, this.tex.knife(pre ? 'steelPin' : this.knifeId))
      .setOrigin(0.5, KNIFE_TIP_Y / KNIFE_TEX_H)
      .setScale(1 / this.tex.scale)
      .setRotation(angle - Math.PI / 2);
    // Knives pointing down are drawn behind the target face, knives pointing up must read in front of the wall.
    if (pre) img.setTint(0xb8b2a6);
    this.knives.add(img);
    const s = { id, angle, img };
    this.stuck.push(s);
    return s;
  }

  /** Detaches stuck knives so they can fall freely in world space. */
  detachStuck(filter?: (a: number) => boolean): Phaser.GameObjects.Image[] {
    const out: Phaser.GameObjects.Image[] = [];
    const keep: StuckSprite[] = [];
    const rot = this.spin.rotation;
    for (const s of this.stuck) {
      if (filter && !filter(s.angle)) {
        keep.push(s);
        continue;
      }
      const world = s.angle + rot;
      const r = this.radius - KNIFE_EMBED + KNIFE_LENGTH * 0.25;
      this.knives.remove(s.img);
      s.img.setPosition(this.root.x + Math.cos(world) * r, this.root.y + Math.sin(world) * r).setRotation(world - Math.PI / 2);
      s.img.setOrigin(0.5, 0.5);
      out.push(s.img);
    }
    this.stuck = keep;
    return out;
  }

  collectItem(index: number): { x: number; y: number } | null {
    const img = this.items.get(index);
    if (!img) return null;
    this.items.delete(index);
    this.itemsLayer.remove(img);
    const c = Math.cos(this.itemsLayer.rotation);
    const s = Math.sin(this.itemsLayer.rotation);
    const world = { x: this.root.x + img.x * c - img.y * s, y: this.root.y + img.x * s + img.y * c };
    img.setPosition(world.x, world.y).setRotation(img.rotation + this.itemsLayer.rotation);
    this.scene.tweens.add({ targets: img, scale: (1 / this.tex.scale) * 1.6, alpha: 0, y: world.y - 40, duration: 320, ease: 'Cubic.easeOut', onComplete: () => img.destroy() });
    return world;
  }

  setAngles(angle: number, ringAngle: number, t: number, telegraph: number, plates: LivePlate[]): void {
    this.spin.rotation = angle;
    this.itemsLayer.rotation = angle;
    this.ring.rotation = ringAngle;
    this.drawPlates(plates, t);
    this.recoil *= 0.82;
    const shiver = telegraph > 0 ? Math.sin(t * 70) * 1.6 : 0;
    this.root.x = TARGET_X + shiver;
    this.root.y = this.y + this.recoil * this.recoilDir;
  }

  hit(fromBelow: boolean): void {
    this.recoil = 7;
    this.recoilDir = fromBelow ? -1 : 1;
    this.flash.setAlpha(0.16);
    this.scene.tweens.add({ targets: this.flash, alpha: 0, duration: 120 });
    if (this.mysteryHidden) {
      this.mysteryHidden = false;
      this.face.clearTint();
      this.flash.setAlpha(0.6);
      this.scene.tweens.add({ targets: this.flash, alpha: 0, duration: 400 });
    }
  }

  private drawPlates(plates: LivePlate[], t: number): void {
    let sig = '';
    for (const p of plates) sig += `${p.broken ? 0 : 1}${plateActive(p, t) ? 1 : 0}`;
    if (sig === this.plateSig) return;
    this.plateSig = sig;
    const g = this.plates;
    g.clear();
    const r = this.radius;
    for (const p of plates) {
      if (p.broken) continue;
      const active = plateActive(p, t);
      const a0 = p.start;
      const a1 = p.start + p.width;
      switch (p.kind) {
        case 'armor': {
          g.lineStyle(20, 0x262e2d, 1);
          g.beginPath();
          g.arc(0, 0, r - 11, a0, a1);
          g.strokePath();
          g.lineStyle(6, 0x87938f, 1);
          g.beginPath();
          g.arc(0, 0, r - 4, a0 + 0.02, a1 - 0.02);
          g.strokePath();
          g.lineStyle(3, 0x101923, 1);
          g.beginPath();
          g.arc(0, 0, r - 21, a0, a1);
          g.strokePath();
          const n = Math.max(2, Math.round(p.width / 0.18));
          for (let i = 0; i <= n; i++) {
            const a = a0 + (p.width * i) / n;
            g.fillStyle(0xc8cdc9, 1);
            g.fillCircle(Math.cos(a) * (r - 12), Math.sin(a) * (r - 12), 3);
          }
          break;
        }
        case 'phase':
          if (active) {
            g.lineStyle(18, 0x4c6496, 1);
            g.beginPath();
            g.arc(0, 0, r - 10, a0, a1);
            g.strokePath();
            g.lineStyle(3, 0xc9d6ee, 1);
            g.beginPath();
            g.arc(0, 0, r - 3, a0, a1);
            g.strokePath();
          } else {
            g.lineStyle(3, 0xc9d6ee, 0.55);
            const steps = Math.max(3, Math.round(p.width / 0.09));
            for (let i = 0; i < steps; i += 2) {
              g.beginPath();
              g.arc(0, 0, r - 8, a0 + (p.width * i) / steps, a0 + (p.width * (i + 1)) / steps);
              g.strokePath();
            }
          }
          break;
        case 'shatter':
          g.lineStyle(16, 0xf4e6c9, 0.28);
          g.beginPath();
          g.arc(0, 0, r - 9, a0, a1);
          g.strokePath();
          g.lineStyle(2, 0x101923, 0.8);
          for (let i = 1; i < 5; i++) {
            const a = a0 + (p.width * i) / 5;
            g.beginPath();
            g.moveTo(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2));
            g.lineTo(Math.cos(a + 0.05) * (r - 18), Math.sin(a + 0.05) * (r - 18));
            g.strokePath();
          }
          break;
        case 'gate':
          g.lineStyle(active ? 12 : 4, 0xe9b949, active ? 1 : 0.35);
          g.beginPath();
          g.arc(0, 0, r - 7, a0, a1);
          g.strokePath();
          break;
        case 'weak': {
          const mid = a0 + p.width / 2;
          const cx = Math.cos(mid) * (r - 18);
          const cy = Math.sin(mid) * (r - 18);
          g.fillStyle(0x8e2f22, 0.9);
          g.fillCircle(cx, cy, 13);
          g.fillStyle(0xf4e6c9, 1);
          g.fillCircle(cx, cy, 8);
          g.fillStyle(0xe87339, 1);
          g.fillCircle(cx, cy, 4);
          break;
        }
      }
    }
  }

  private drawRing(phase: PhaseSpec): void {
    const g = this.ring;
    g.clear();
    if (!phase.ring) return;
    const rr = this.radius + RING_OFFSET;
    g.lineStyle(2, 0xf4e6c9, 0.12);
    g.strokeCircle(0, 0, rr);
    for (const seg of phase.ring.segments) {
      g.lineStyle(16, 0x101923, 1);
      g.beginPath();
      g.arc(0, 0, rr, seg.start - 0.02, seg.start + seg.width + 0.02);
      g.strokePath();
      g.lineStyle(10, 0xb3beb9, 1);
      g.beginPath();
      g.arc(0, 0, rr, seg.start, seg.start + seg.width);
      g.strokePath();
      g.lineStyle(3, 0xffffff, 0.45);
      g.beginPath();
      g.arc(0, 0, rr - 3, seg.start + 0.02, seg.start + seg.width - 0.02);
      g.strokePath();
    }
  }

  /** Cuts the current face into textured fragments for the break animation. */
  fragments(count: number): { key: string; ox: number; oy: number }[] {
    const faceCanvas = this.tex.canvasOf(this.face.texture.key);
    const shadeCanvas = this.tex.canvasOf(this.shadeImg.texture.key);
    if (!faceCanvas) return [];
    const s = this.tex.scale;
    const r = this.radius * s;
    const out: { key: string; ox: number; oy: number }[] = [];
    const rng = createRng(this.spec.seed ^ 0x5eed);
    const set = TargetView.breaks++ % 2;
    const cuts = Array.from({ length: count }, (_, i) => (i / count) * TAU + rng.range(-0.2, 0.2)).sort((a, b) => a - b);
    for (let i = 0; i < count; i++) {
      const a0 = cuts[i];
      const a1 = i + 1 < count ? cuts[i + 1] : cuts[0] + TAU;
      const mid = (a0 + a1) / 2;
      const key = `frag${set}-${i}`;
      this.tex.replace(key, (c) => {
        c.width = faceCanvas.width;
        c.height = faceCanvas.height;
        const ctx = c.getContext('2d')!;
        ctx.translate(c.width / 2, c.height / 2);
        ctx.beginPath();
        ctx.moveTo(Math.cos(mid) * r * rng.range(0, 0.15), Math.sin(mid) * r * rng.range(0, 0.15));
        const steps = 6;
        for (let k = 0; k <= steps; k++) {
          const a = a0 + ((a1 - a0) * k) / steps;
          ctx.lineTo(Math.cos(a) * r * 1.05, Math.sin(a) * r * 1.05);
        }
        ctx.closePath();
        ctx.clip();
        ctx.rotate(this.spin.rotation);
        ctx.drawImage(faceCanvas, -faceCanvas.width / 2, -faceCanvas.height / 2);
        ctx.rotate(-this.spin.rotation);
        if (shadeCanvas) ctx.drawImage(shadeCanvas, -shadeCanvas.width / 2, -shadeCanvas.height / 2);
        ctx.strokeStyle = 'rgba(16,25,35,0.9)';
        ctx.lineWidth = 3 * s;
        ctx.stroke();
      });
      out.push({ key, ox: Math.cos(mid), oy: Math.sin(mid) });
    }
    return out;
  }

  hideBody(): void {
    this.wall.setVisible(false);
    this.face.setVisible(false);
    this.shadeImg.setVisible(false);
    this.plates.setVisible(false);
    this.ring.setVisible(false);
    this.itemsLayer.setVisible(false);
  }

  destroy(): void {
    this.root.destroy(true);
  }
}
