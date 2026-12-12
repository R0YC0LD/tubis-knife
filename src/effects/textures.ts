import Phaser from 'phaser';
import { KNIFE_BY_ID } from '../data/knives';
import type { ItemKind } from '../physics/types';
import { paintKnife } from './knifeArt';
import { paintItem, paintParticle } from './sceneryArt';

/** Canvas-backed textures, cached per render scale. Regenerated when quality changes. */
export class TextureCache {
  scale = 1;
  constructor(private readonly scene: Phaser.Scene) {}

  /** Textures are keyed by scale, so objects still showing the old ones stay valid until they are rebuilt. */
  setScale(scale: number): void {
    this.scale = scale;
  }

  private add(key: string, paint: (c: HTMLCanvasElement) => void): string {
    if (this.scene.textures.exists(key)) return key;
    const c = document.createElement('canvas');
    paint(c);
    this.scene.textures.addCanvas(key, c);
    return key;
  }

  knife(id: string): string {
    const def = KNIFE_BY_ID[id] ?? KNIFE_BY_ID.booth;
    return this.add(`knife:${def.id}@${this.scale}`, (c) => paintKnife(c, def, this.scale));
  }

  item(kind: ItemKind): string {
    return this.add(`item:${kind}@${this.scale}`, (c) => paintItem(c, kind, this.scale));
  }

  particle(kind: string): string {
    return this.add(`p:${kind}`, (c) => paintParticle(c, kind));
  }

  /** Replace a texture with a freshly painted canvas (used for per-level faces and backgrounds). */
  replace(key: string, paint: (c: HTMLCanvasElement) => void): string {
    if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
    const c = document.createElement('canvas');
    paint(c);
    this.scene.textures.addCanvas(key, c);
    return key;
  }

  canvasOf(key: string): HTMLCanvasElement | null {
    const tex = this.scene.textures.get(key);
    const src = tex?.getSourceImage();
    return src instanceof HTMLCanvasElement ? src : null;
  }
}
