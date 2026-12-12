import type { KnifeDef } from '../data/knives';
import { TAU } from '../core/math';
import { INK, rgba, shade } from './materialArt';

type Ctx = CanvasRenderingContext2D;
type Pt = [number, number];

export const KNIFE_TEX_W = 52;
export const KNIFE_TEX_H = 154;
/** Tip position inside the texture, in unscaled pixels. */
export const KNIFE_TIP_Y = 3;

function poly(ctx: Ctx, pts: Pt[]): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}

function bladePath(ctx: Ctx, shape: KnifeDef['blade']): void {
  switch (shape) {
    case 'spear':
      poly(ctx, [[0, 0], [10, 22], [11, 78], [-11, 78], [-10, 22]]);
      break;
    case 'leaf':
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(17, 36, 8, 78);
      ctx.lineTo(-8, 78);
      ctx.quadraticCurveTo(-17, 36, 0, 0);
      ctx.closePath();
      break;
    case 'chef':
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(14, 22, 13, 78);
      ctx.lineTo(-9, 78);
      ctx.lineTo(-9, 10);
      ctx.closePath();
      break;
    case 'cleaver':
      ctx.beginPath();
      ctx.moveTo(-12, 8);
      ctx.lineTo(9, 4);
      ctx.quadraticCurveTo(15, 4, 15, 12);
      ctx.lineTo(15, 78);
      ctx.lineTo(-12, 78);
      ctx.closePath();
      break;
    case 'tanto':
      poly(ctx, [[0, 0], [11, 14], [11, 78], [-11, 78], [-11, 10], [-4, 2]]);
      break;
    case 'kris': {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let y = 4; y <= 78; y += 2) ctx.lineTo(8 + Math.sin(y / 7) * 3.5 * (y / 78), y);
      for (let y = 78; y >= 4; y -= 2) ctx.lineTo(-8 + Math.sin(y / 7) * 3.5 * (y / 78), y);
      ctx.closePath();
      break;
    }
    case 'shard':
      poly(ctx, [[0, 0], [8, 18], [13, 44], [9, 78], [-10, 78], [-13, 50], [-6, 20]]);
      break;
    case 'saw': {
      const pts: Pt[] = [[0, 0], [10, 20]];
      for (let y = 24; y < 76; y += 6) pts.push([14, y + 3], [10, y + 6]);
      pts.push([10, 78], [-10, 78], [-10, 20]);
      poly(ctx, pts);
      break;
    }
    case 'hook':
      ctx.beginPath();
      ctx.moveTo(-14, 6);
      ctx.quadraticCurveTo(4, -2, 12, 30);
      ctx.lineTo(11, 78);
      ctx.lineTo(-9, 78);
      ctx.lineTo(-9, 36);
      ctx.quadraticCurveTo(-6, 16, -14, 6);
      ctx.closePath();
      break;
    case 'needle':
      poly(ctx, [[0, 0], [5, 20], [5, 80], [-5, 80], [-5, 20]]);
      break;
    case 'scimitar':
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.quadraticCurveTo(20, 20, 13, 78);
      ctx.lineTo(-8, 78);
      ctx.quadraticCurveTo(-2, 40, -6, 0);
      ctx.closePath();
      break;
    default:
      poly(ctx, [[0, 0], [10, 22], [11, 78], [-11, 78], [-10, 22]]);
  }
}

function drawBlade(ctx: Ctx, k: KnifeDef): void {
  const [blade, edge, , accent] = k.colors;
  bladePath(ctx, k.blade);
  ctx.fillStyle = blade;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = rgba(edge === '#FFFFFF' ? '#FFFFFF' : edge, 0.55);
  ctx.fillRect(-20, -2, 20, 82);
  ctx.fillStyle = rgba(INK, 0.16);
  ctx.fillRect(4, -2, 20, 82);
  if (k.blade !== 'cleaver' && k.blade !== 'needle') {
    ctx.strokeStyle = rgba(INK, 0.28);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 16);
    ctx.lineTo(0, 72);
    ctx.stroke();
  }
  if (k.rarity === 'epic' || k.rarity === 'legendary' || k.rarity === 'mythic') {
    ctx.strokeStyle = rgba(accent, 0.7);
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(0, 30 + i * 11, 3 + i, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }
  }
  ctx.restore();
  bladePath(ctx, k.blade);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function drawGuard(ctx: Ctx, k: KnifeDef): void {
  const [, , handle, accent] = k.colors;
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = INK;
  switch (k.guard) {
    case 'bar':
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.roundRect(-17, 78, 34, 8, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = rgba('#FFFFFF', 0.35);
      ctx.fillRect(-15, 79.5, 28, 2);
      break;
    case 'disc':
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.ellipse(0, 82, 15, 5, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      break;
    case 'wings':
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-6, 78);
      ctx.quadraticCurveTo(-22, 76, -24, 66);
      ctx.quadraticCurveTo(-14, 86, 0, 88);
      ctx.quadraticCurveTo(14, 86, 24, 66);
      ctx.quadraticCurveTo(22, 76, 6, 78);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'gear': {
      ctx.fillStyle = accent;
      ctx.beginPath();
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * TAU;
        const rr = i % 4 < 2 ? 13 : 10;
        const x = Math.cos(a) * rr;
        const y = 83 + Math.sin(a) * rr * 0.42;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'none':
      ctx.fillStyle = shade(handle, -0.2);
      ctx.fillRect(-9, 78, 18, 5);
      ctx.strokeRect(-9, 78, 18, 5);
      break;
  }
}

function drawHandle(ctx: Ctx, k: KnifeDef): void {
  const [, , handle, accent] = k.colors;
  const top = 86;
  const bottom = 142;
  const w = 8;
  ctx.beginPath();
  ctx.roundRect(-w, top, w * 2, bottom - top, 4);
  ctx.fillStyle = handle;
  ctx.fill();
  ctx.save();
  ctx.clip();
  switch (k.handle) {
    case 'wrap':
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      for (let y = top - 10; y < bottom + 10; y += 7) {
        ctx.beginPath();
        ctx.moveTo(-w, y);
        ctx.lineTo(w, y + 6);
        ctx.stroke();
      }
      break;
    case 'wood':
      ctx.strokeStyle = rgba(INK, 0.3);
      ctx.lineWidth = 1;
      for (let x = -6; x <= 6; x += 3) {
        ctx.beginPath();
        ctx.moveTo(x, top);
        ctx.bezierCurveTo(x + 2, top + 20, x - 2, top + 36, x + 1, bottom);
        ctx.stroke();
      }
      ctx.fillStyle = '#C8CDC9';
      for (const y of [98, 118, 134]) {
        ctx.beginPath();
        ctx.arc(0, y, 2.2, 0, TAU);
        ctx.fill();
      }
      break;
    case 'metal':
      for (let y = top + 4; y < bottom; y += 8) {
        ctx.fillStyle = rgba('#FFFFFF', 0.25);
        ctx.fillRect(-w, y, w * 2, 2);
        ctx.fillStyle = rgba(INK, 0.3);
        ctx.fillRect(-w, y + 2, w * 2, 2);
      }
      break;
    case 'bone':
      ctx.fillStyle = rgba(INK, 0.15);
      for (const y of [100, 116, 132]) {
        ctx.beginPath();
        ctx.ellipse(0, y, w, 2.4, 0, 0, TAU);
        ctx.fill();
      }
      break;
    case 'gem':
      ctx.fillStyle = rgba(accent, 0.8);
      ctx.fillRect(-2, top, 4, bottom - top);
      break;
    case 'cord':
      ctx.strokeStyle = rgba(accent, 0.8);
      ctx.lineWidth = 2;
      for (let y = top - 10; y < bottom + 10; y += 5) {
        ctx.beginPath();
        ctx.moveTo(-w, y);
        ctx.lineTo(w, y + 5);
        ctx.moveTo(w, y);
        ctx.lineTo(-w, y + 5);
        ctx.stroke();
      }
      break;
  }
  ctx.fillStyle = rgba('#FFFFFF', 0.18);
  ctx.fillRect(-w, top, 4, bottom - top);
  ctx.fillStyle = rgba(INK, 0.2);
  ctx.fillRect(w - 4, top, 4, bottom - top);
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(-w, top, w * 2, bottom - top, 4);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = k.handle === 'gem' ? accent : shade(handle, -0.25);
  ctx.beginPath();
  if (k.handle === 'gem') {
    ctx.moveTo(0, 140);
    ctx.lineTo(7, 146);
    ctx.lineTo(0, 152);
    ctx.lineTo(-7, 146);
    ctx.closePath();
  } else ctx.ellipse(0, 145, 9, 5, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
}

function drawOdd(ctx: Ctx, k: KnifeDef): void {
  const [c0, c1, c2, c3] = k.colors;
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = INK;
  ctx.lineJoin = 'round';
  switch (k.blade) {
    case 'carrot': {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(15, 50, 13, 100);
      ctx.lineTo(-13, 100);
      ctx.quadraticCurveTo(-15, 50, 0, 0);
      ctx.closePath();
      ctx.fillStyle = c0;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = rgba(c1, 0.6);
      ctx.fillRect(-16, 0, 10, 100);
      ctx.strokeStyle = rgba(INK, 0.3);
      ctx.lineWidth = 1.4;
      for (let y = 22; y < 96; y += 12) {
        ctx.beginPath();
        ctx.moveTo(-8, y);
        ctx.lineTo(2, y + 2);
        ctx.stroke();
      }
      ctx.restore();
      ctx.stroke();
      for (const [dx, h, c] of [[-8, 44, c3], [0, 50, c2], [8, 42, c3]] as [number, number, string][]) {
        ctx.beginPath();
        ctx.moveTo(dx * 0.4, 100);
        ctx.quadraticCurveTo(dx * 1.6, 100 + h * 0.5, dx, 100 + h);
        ctx.quadraticCurveTo(dx * 0.2, 100 + h * 0.5, dx * 0.4 - 3, 100);
        ctx.closePath();
        ctx.fillStyle = c;
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'pencil': {
      poly(ctx, [[0, 0], [10, 26], [10, 128], [-10, 128], [-10, 26]]);
      ctx.fillStyle = c0;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#E8C48E';
      poly(ctx, [[0, 0], [10, 26], [-10, 26]]);
      ctx.fill();
      ctx.fillStyle = c3;
      poly(ctx, [[0, 0], [3.6, 9], [-3.6, 9]]);
      ctx.fill();
      ctx.fillStyle = rgba('#FFFFFF', 0.35);
      ctx.fillRect(-10, 26, 6, 102);
      ctx.fillStyle = rgba(INK, 0.18);
      ctx.fillRect(4, 26, 6, 102);
      ctx.restore();
      poly(ctx, [[0, 0], [10, 26], [10, 128], [-10, 128], [-10, 26]]);
      ctx.stroke();
      ctx.fillStyle = '#B9BEB9';
      ctx.fillRect(-10, 128, 20, 8);
      ctx.strokeRect(-10, 128, 20, 8);
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.roundRect(-10, 136, 20, 12, 4);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'fish': {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(16, 20, 14, 90, 3, 116);
      ctx.lineTo(-3, 116);
      ctx.bezierCurveTo(-14, 90, -16, 20, 0, 0);
      ctx.closePath();
      ctx.fillStyle = c0;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = rgba(c1, 0.7);
      ctx.fillRect(-16, 0, 12, 116);
      ctx.strokeStyle = rgba(INK, 0.25);
      ctx.lineWidth = 1;
      for (let y = 34; y < 104; y += 7) {
        ctx.beginPath();
        ctx.arc(0, y, 6, 0.3, Math.PI - 0.3);
        ctx.stroke();
      }
      ctx.restore();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-4, 18, 2.2, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, 112);
      ctx.lineTo(14, 150);
      ctx.lineTo(0, 140);
      ctx.lineTo(-14, 150);
      ctx.closePath();
      ctx.fillStyle = c3;
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'quill': {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(2, 30);
      ctx.lineTo(-2, 30);
      ctx.closePath();
      ctx.fillStyle = c3;
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 26);
      ctx.bezierCurveTo(22, 50, 18, 120, 2, 150);
      ctx.lineTo(-2, 150);
      ctx.bezierCurveTo(-14, 110, -16, 52, 0, 26);
      ctx.closePath();
      ctx.fillStyle = c0;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = rgba(c2, 0.5);
      ctx.lineWidth = 1.2;
      for (let y = 34; y < 150; y += 5) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(18, y - 8);
        ctx.moveTo(0, y);
        ctx.lineTo(-16, y - 6);
        ctx.stroke();
      }
      ctx.restore();
      ctx.stroke();
      ctx.strokeStyle = c2;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 28);
      ctx.lineTo(0, 150);
      ctx.stroke();
      break;
    }
  }
}

export function paintKnife(canvas: HTMLCanvasElement, k: KnifeDef, scale: number): void {
  canvas.width = Math.ceil(KNIFE_TEX_W * scale);
  canvas.height = Math.ceil(KNIFE_TEX_H * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.translate(KNIFE_TEX_W / 2, KNIFE_TIP_Y);
  if (k.blade === 'carrot' || k.blade === 'pencil' || k.blade === 'fish' || k.blade === 'quill') {
    drawOdd(ctx, k);
    return;
  }
  drawHandle(ctx, k);
  drawGuard(ctx, k);
  drawBlade(ctx, k);
}

/** Small preview drawn into any canvas, used by the shop and collection screens. */
export function paintKnifePreview(canvas: HTMLCanvasElement, k: KnifeDef, height: number, angle = 0): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const scale = (height / KNIFE_TEX_H) * dpr;
  const src = document.createElement('canvas');
  paintKnife(src, k, scale * 1.15);
  canvas.width = Math.ceil(height * 0.9 * dpr);
  canvas.height = Math.ceil(height * dpr);
  const ctx = canvas.getContext('2d')!;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(angle);
  ctx.drawImage(src, -src.width / 2 / 1.15, -src.height / 2 / 1.15, src.width / 1.15, src.height / 1.15);
}
