import { TAU } from '../core/math';
import { createRng, type Rng } from '../core/rng';
import type { ItemKind } from '../physics/types';
import { INK, rgba, shade } from './materialArt';

type Ctx = CanvasRenderingContext2D;

export const ENV_PALETTE: Record<string, { wall: string; deep: string; trim: string; light: string }> = {
  booth: { wall: '#102D38', deep: '#101923', trim: '#E87339', light: '#F4E6C9' },
  garden: { wall: '#173A33', deep: '#0E1D1C', trim: '#4D9F89', light: '#E8F0D2' },
  frost: { wall: '#1D3A47', deep: '#101C26', trim: '#A9D3DA', light: '#E4F3F4' },
  forge: { wall: '#3A1F1A', deep: '#170E0C', trim: '#E87339', light: '#FFD08A' },
  vault: { wall: '#2C2A22', deep: '#141310', trim: '#E9B949', light: '#F4E6C9' },
  observatory: { wall: '#16213D', deep: '#0A0F1E', trim: '#C9D6EE', light: '#F4E6C9' },
  clock: { wall: '#22302E', deep: '#111817', trim: '#C7A35C', light: '#F4E6C9' },
};

function planks(ctx: Ctx, w: number, h: number, color: string, rng: Rng, width: number): void {
  for (let x = 0; x < w; x += width) {
    ctx.fillStyle = shade(color, rng.range(-0.08, 0.06));
    ctx.fillRect(x, 0, width - 2, h);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(x + width - 2, 0, 2, h);
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 1;
    for (let k = 0; k < 4; k++) {
      const gx = x + rng.range(6, width - 8);
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.bezierCurveTo(gx + 5, h * 0.3, gx - 5, h * 0.6, gx + 2, h);
      ctx.stroke();
    }
  }
}

function lantern(ctx: Ctx, x: number, y: number, s: number, glass: string): void {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x, y - 30 * s);
  ctx.stroke();
  const pool = ctx.createRadialGradient(x, y, 4 * s, x, y, 170 * s);
  pool.addColorStop(0, rgba('#FFD08A', 0.22));
  pool.addColorStop(1, rgba('#FFD08A', 0));
  ctx.fillStyle = pool;
  ctx.fillRect(x - 180 * s, y - 180 * s, 360 * s, 360 * s);
  ctx.fillStyle = '#2A2420';
  ctx.beginPath();
  ctx.roundRect(x - 15 * s, y - 30 * s, 30 * s, 8 * s, 2 * s);
  ctx.fill();
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.roundRect(x - 12 * s, y - 22 * s, 24 * s, 34 * s, 5 * s);
  ctx.fill();
  ctx.strokeStyle = '#2A2420';
  ctx.lineWidth = 3 * s;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y - 22 * s);
  ctx.lineTo(x, y + 12 * s);
  ctx.stroke();
  ctx.fillStyle = '#2A2420';
  ctx.beginPath();
  ctx.roundRect(x - 15 * s, y + 12 * s, 30 * s, 6 * s, 2 * s);
  ctx.fill();
}

function awning(ctx: Ctx, w: number, s: number, a: string, b: string): void {
  const stripes = 9;
  const sw = w / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? a : b;
    ctx.beginPath();
    ctx.moveTo(i * sw, 0);
    ctx.lineTo((i + 1) * sw, 0);
    ctx.lineTo((i + 1) * sw, 70 * s);
    ctx.arc((i + 0.5) * sw, 70 * s, sw / 2, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(0, 0, w, 14 * s);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  for (let i = 0; i < stripes; i++) ctx.arc((i + 0.5) * sw, 70 * s, sw / 2, 0, Math.PI);
  ctx.stroke();
}

/** Full-screen painted backdrop. Kept low in contrast so the target always reads first. */
export function paintBackground(canvas: HTMLCanvasElement, env: string, scale: number, seed: number, extra = 0): void {
  const W = 720 * scale;
  const H = (1280 + extra) * scale;
  const oy = (extra / 2) * scale;
  canvas.width = Math.ceil(W);
  canvas.height = Math.ceil(H);
  const ctx = canvas.getContext('2d')!;
  const pal = ENV_PALETTE[env] ?? ENV_PALETTE.booth;
  const rng = createRng(seed);
  const s = scale;
  ctx.fillStyle = pal.deep;
  ctx.fillRect(0, 0, W, H);

  switch (env) {
    case 'booth':
      planks(ctx, W, H, pal.wall, rng, 60 * s);
      break;
    case 'garden': {
      ctx.fillStyle = pal.wall;
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = rgba(pal.light, 0.08);
      ctx.lineWidth = 6 * s;
      for (let x = 0; x <= W; x += 120 * s) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 0; y <= H; y += 160 * s) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
      for (let i = 0; i < 40; i++) {
        const side = i % 2 ? 0 : W;
        const y = rng.range(0, H);
        ctx.fillStyle = shade('#2F5744', rng.range(-0.4, 0));
        ctx.beginPath();
        ctx.ellipse(side + rng.range(-30, 30) * s, y, 70 * s, 22 * s, rng.range(-1, 1), 0, TAU);
        ctx.fill();
      }
      break;
    }
    case 'frost': {
      ctx.fillStyle = pal.wall;
      ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 30; i++) {
        ctx.fillStyle = rgba(pal.trim, rng.range(0.04, 0.1));
        ctx.beginPath();
        const x = rng.range(0, W);
        const y = rng.range(0, H);
        ctx.moveTo(x, y);
        ctx.lineTo(x + rng.range(60, 200) * s, y + rng.range(-80, 80) * s);
        ctx.lineTo(x + rng.range(-60, 60) * s, y + rng.range(80, 200) * s);
        ctx.closePath();
        ctx.fill();
      }
      for (let x = 0; x < W; x += rng.range(24, 50) * s) {
        const len = rng.range(40, 150) * s;
        ctx.fillStyle = rgba(pal.light, 0.5);
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 18 * s, 0);
        ctx.lineTo(x + 9 * s, len);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'forge': {
      for (let y = 0; y < H; y += 40 * s) {
        const off = (y / (40 * s)) % 2 ? 40 * s : 0;
        for (let x = -off; x < W; x += 80 * s) {
          ctx.fillStyle = shade(pal.wall, rng.range(-0.2, 0.1));
          ctx.fillRect(x + 2 * s, y + 2 * s, 76 * s, 36 * s);
        }
      }
      const fire = ctx.createRadialGradient(W / 2, oy + 1280 * s * 0.98, 10 * s, W / 2, H, 420 * s);
      fire.addColorStop(0, rgba('#E87339', 0.35));
      fire.addColorStop(1, rgba('#E87339', 0));
      ctx.fillStyle = fire;
      ctx.fillRect(0, 0, W, H);
      break;
    }
    case 'vault': {
      ctx.fillStyle = pal.wall;
      ctx.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 90 * s) {
        for (let x = 0; x < W; x += 140 * s) {
          ctx.fillStyle = shade(pal.wall, rng.range(-0.15, 0.08));
          ctx.fillRect(x + ((y / (90 * s)) % 2 ? 70 * s : 0) + 3 * s, y + 3 * s, 134 * s, 84 * s);
        }
      }
      ctx.strokeStyle = rgba(pal.trim, 0.35);
      ctx.lineWidth = 8 * s;
      ctx.beginPath();
      ctx.arc(W / 2, oy + 520 * s, 330 * s, Math.PI, 0);
      ctx.stroke();
      break;
    }
    case 'observatory': {
      ctx.fillStyle = pal.wall;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = pal.deep;
      ctx.fillRect(W / 2 - 150 * s, 0, 300 * s, H);
      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = rgba(rng.pick(['#FFFFFF', '#F4E6C9', '#C9D6EE']), rng.range(0.3, 0.9));
        ctx.beginPath();
        ctx.arc(W / 2 + rng.range(-145, 145) * s, rng.range(0, H), rng.range(0.6, 1.8) * s, 0, TAU);
        ctx.fill();
      }
      ctx.strokeStyle = rgba('#000000', 0.35);
      ctx.lineWidth = 4 * s;
      for (let x = 0; x < W; x += 50 * s) {
        if (Math.abs(x - W / 2) < 150 * s) continue;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      break;
    }
    case 'clock': {
      ctx.fillStyle = pal.wall;
      ctx.fillRect(0, 0, W, H);
      const gears: [number, number, number][] = [[80, 200, 160], [650, 380, 210], [120, 1050, 190], [640, 1160, 140]];
      for (const [gx, gy, gr] of gears) {
        ctx.fillStyle = rgba('#000000', 0.25);
        ctx.beginPath();
        const teeth = Math.round(gr / 14);
        for (let i = 0; i < teeth * 4; i++) {
          const a = (i / (teeth * 4)) * TAU;
          const rr = (i % 4 < 2 ? gr : gr - 18) * s;
          const x = gx * s + Math.cos(a) * rr;
          const y = oy + gy * s + Math.sin(a) * rr;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = pal.wall;
        ctx.beginPath();
        ctx.arc(gx * s, oy + gy * s, gr * 0.45 * s, 0, TAU);
        ctx.fill();
      }
      break;
    }
  }

  const spot = ctx.createRadialGradient(W / 2, oy + 480 * s, 60 * s, W / 2, oy + 480 * s, 420 * s);
  spot.addColorStop(0, rgba(pal.light, 0.13));
  spot.addColorStop(1, rgba(pal.light, 0));
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, W, H);

  if (env === 'booth') {
    awning(ctx, W, s, '#8E2F22', '#E4D4B0');
    lantern(ctx, 90 * s, 220 * s, s, '#FFD08A');
    lantern(ctx, W - 90 * s, 240 * s, s, '#FFD08A');
  }

  const floorY = oy + 1280 * s * 0.86;
  ctx.fillStyle = rgba('#000000', 0.3);
  ctx.fillRect(0, floorY, W, H - floorY);
  ctx.fillStyle = rgba(pal.trim, 0.22);
  ctx.fillRect(0, floorY, W, 3 * s);
  if (env === 'booth' || env === 'garden') {
    for (let i = 0; i < 300; i++) {
      ctx.fillStyle = rgba(rng.pick(['#C9A27A', '#8A6A3C', '#E8C48E']), rng.range(0.15, 0.4));
      ctx.fillRect(rng.range(0, W), rng.range(floorY + 6 * s, H), rng.range(2, 6) * s, 1.2 * s);
    }
  }

  const vig = ctx.createRadialGradient(W / 2, oy + 1280 * s * 0.45, H * 0.3, W / 2, H * 0.5, H * 0.8);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.5)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

/** Rim pickups, drawn once per kind. */
export function paintItem(canvas: HTMLCanvasElement, kind: ItemKind, scale: number): void {
  const size = Math.ceil(56 * scale);
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.translate(28, 28);
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = INK;
  ctx.lineJoin = 'round';
  switch (kind) {
    case 'fruit': {
      ctx.fillStyle = '#E87339';
      ctx.beginPath();
      ctx.arc(0, 2, 17, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba('#FFFFFF', 0.12);
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * TAU;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 10, 2 + Math.sin(a) * 10, 1.2, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = rgba('#FFE2B8', 0.6);
      ctx.beginPath();
      ctx.ellipse(-6, -5, 5, 3, -0.6, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 2, 17, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = '#4D9F89';
      ctx.beginPath();
      ctx.ellipse(6, -16, 8, 4, -0.5, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5B3418';
      ctx.fillRect(-1.5, -20, 3, 7);
      break;
    }
    case 'gem':
    case 'jackpot': {
      const big = kind === 'jackpot';
      const s = big ? 1.25 : 1;
      if (big) {
        ctx.fillStyle = '#E9B949';
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = big ? '#C7413A' : '#4D9F89';
      ctx.beginPath();
      ctx.moveTo(0, -16 * s);
      ctx.lineTo(13 * s, -4 * s);
      ctx.lineTo(0, 15 * s);
      ctx.lineTo(-13 * s, -4 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = rgba('#FFFFFF', 0.45);
      ctx.beginPath();
      ctx.moveTo(0, -16 * s);
      ctx.lineTo(-13 * s, -4 * s);
      ctx.lineTo(0, -1 * s);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, -16 * s);
      ctx.lineTo(13 * s, -4 * s);
      ctx.lineTo(0, 15 * s);
      ctx.lineTo(-13 * s, -4 * s);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'shard': {
      ctx.fillStyle = '#C9E9E3';
      ctx.beginPath();
      ctx.moveTo(-3, -20);
      ctx.lineTo(9, -6);
      ctx.lineTo(5, 18);
      ctx.lineTo(-8, 12);
      ctx.lineTo(-10, -4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = rgba('#7FB8B0', 0.8);
      ctx.beginPath();
      ctx.moveTo(-3, -20);
      ctx.lineTo(9, -6);
      ctx.lineTo(5, 18);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-3, -20);
      ctx.lineTo(9, -6);
      ctx.lineTo(5, 18);
      ctx.lineTo(-8, 12);
      ctx.lineTo(-10, -4);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'coin': {
      ctx.fillStyle = '#9C7020';
      ctx.beginPath();
      ctx.ellipse(2, 2, 16, 16, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#E9B949';
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#9C7020';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 10.5, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = '#FFE29A';
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(2, 0);
      ctx.lineTo(0, 7);
      ctx.lineTo(-2, 0);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'treasure': {
      ctx.fillStyle = '#7A4A26';
      ctx.beginPath();
      ctx.roundRect(-18, -6, 36, 22, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#8E5A30';
      ctx.beginPath();
      ctx.moveTo(-18, -6);
      ctx.quadraticCurveTo(0, -24, 18, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E9B949';
      ctx.fillRect(-3, -8, 6, 12);
      ctx.strokeRect(-3, -8, 6, 12);
      ctx.fillRect(-18, 4, 36, 3);
      break;
    }
  }
}

/** Tiny textures for particles, one per kind. White, tinted at emit time. */
export function paintParticle(canvas: HTMLCanvasElement, kind: string): void {
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#FFFFFF';
  ctx.translate(8, 8);
  switch (kind) {
    case 'splinter':
      ctx.fillRect(-6, -1.2, 12, 2.4);
      break;
    case 'spark':
      ctx.fillRect(-7, -0.8, 14, 1.6);
      break;
    case 'shard':
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(4, 3);
      ctx.lineTo(-3, 5);
      ctx.closePath();
      ctx.fill();
      break;
    case 'frost':
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.rotate((i / 3) * Math.PI);
        ctx.fillRect(-5, -0.7, 10, 1.4);
        ctx.restore();
      }
      break;
    case 'star':
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        const r = i % 2 ? 2 : 6;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      break;
    case 'juice':
      ctx.beginPath();
      ctx.arc(0, 1, 4, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-3, 0);
      ctx.lineTo(0, -6);
      ctx.lineTo(3, 0);
      ctx.fill();
      break;
    case 'puff': {
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 8);
      grad.addColorStop(0, 'rgba(255,255,255,0.9)');
      grad.addColorStop(0.55, 'rgba(255,255,255,0.35)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(-8, -8, 16, 16);
      break;
    }
    default:
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, TAU);
      ctx.fill();
  }
}
