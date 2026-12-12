import type { BossDef } from '../data/bosses';
import type { MaterialDef } from '../data/materials';
import { TAU } from '../core/math';
import { createRng, type Rng } from '../core/rng';

export const INK = '#101923';

type Ctx = CanvasRenderingContext2D;

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  if (amt >= 0) {
    r += (255 - r) * amt;
    g += (255 - g) * amt;
    b += (255 - b) * amt;
  } else {
    r *= 1 + amt;
    g *= 1 + amt;
    b *= 1 + amt;
  }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

export function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export { shade };

function wobblyCircle(ctx: Ctx, r: number, rng: Rng, amount: number, points = 48): void {
  const offs = Array.from({ length: 6 }, () => rng.range(0, TAU));
  ctx.beginPath();
  for (let i = 0; i <= points; i++) {
    const a = (i / points) * TAU;
    const rr = r * (1 + amount * (Math.sin(a * 3 + offs[0]) * 0.5 + Math.sin(a * 7 + offs[1]) * 0.3 + Math.sin(a * 13 + offs[2]) * 0.2));
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function crackLine(ctx: Ctx, rng: Rng, x: number, y: number, angle: number, len: number, segs: number, jitter: number): [number, number] {
  ctx.moveTo(x, y);
  let a = angle;
  for (let i = 0; i < segs; i++) {
    a += rng.range(-jitter, jitter);
    x += Math.cos(a) * (len / segs);
    y += Math.sin(a) * (len / segs);
    ctx.lineTo(x, y);
  }
  return [x, y];
}

function speckle(ctx: Ctx, rng: Rng, r: number, count: number, colors: string[], size: [number, number]): void {
  for (let i = 0; i < count; i++) {
    const a = rng.range(0, TAU);
    const d = Math.sqrt(rng.next()) * r;
    ctx.fillStyle = rng.pick(colors);
    const s = rng.range(size[0], size[1]);
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * d, Math.sin(a) * d, s, s * rng.range(0.5, 1), rng.range(0, TAU), 0, TAU);
    ctx.fill();
  }
}

function hex(ctx: Ctx, x: number, y: number, s: number): void {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + Math.PI / 6;
    const px = x + Math.cos(a) * s;
    const py = y + Math.sin(a) * s;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function gearShape(ctx: Ctx, x: number, y: number, r: number, teeth: number, depth: number): void {
  ctx.beginPath();
  for (let i = 0; i < teeth * 4; i++) {
    const a = (i / (teeth * 4)) * TAU;
    const rr = i % 4 < 2 ? r : r - depth;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/** Engraved line: dark groove with a light lip offset toward the light. */
function engrave(ctx: Ctx, path: () => void, dark: string, light: string, w: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.translate(w * 0.5, w * 0.5);
  ctx.strokeStyle = light;
  ctx.lineWidth = w;
  ctx.beginPath();
  path();
  ctx.stroke();
  ctx.translate(-w, -w);
  ctx.strokeStyle = dark;
  ctx.beginPath();
  path();
  ctx.stroke();
  ctx.restore();
}

type Painter = (ctx: Ctx, r: number, m: MaterialDef, rng: Rng) => void;

const P: Record<string, Painter> = {
  log(ctx, r, m, rng) {
    const [base, dark, light, deep] = m.colors;
    ctx.fillStyle = base;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    const rings = rng.int(9, 13);
    for (let i = rings; i > 0; i--) {
      const rr = (i / rings) * r * 0.86;
      wobblyCircle(ctx, rr, rng, 0.025);
      ctx.fillStyle = i % 2 ? shade(base, -0.04) : shade(base, 0.05);
      ctx.fill();
      ctx.strokeStyle = rgba(deep, 0.35 + (i % 3) * 0.08);
      ctx.lineWidth = r * 0.012 * rng.range(0.7, 1.6);
      ctx.stroke();
    }
    ctx.fillStyle = shade(light, 0.1);
    ctx.beginPath();
    ctx.ellipse(r * 0.03, -r * 0.02, r * 0.05, r * 0.04, 0.4, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba(deep, 0.7);
    ctx.lineWidth = r * 0.014;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) crackLine(ctx, rng, 0, 0, rng.range(0, TAU), r * rng.range(0.3, 0.55), 6, 0.3);
    ctx.stroke();
    ctx.lineWidth = r * 0.11;
    ctx.strokeStyle = dark;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.94, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = rgba(deep, 0.9);
    ctx.lineWidth = r * 0.012;
    for (let i = 0; i < 70; i++) {
      const a = rng.range(0, TAU);
      ctx.beginPath();
      ctx.arc(0, 0, r * rng.range(0.9, 0.99), a, a + rng.range(0.05, 0.2));
      ctx.stroke();
    }
  },
  bamboo(ctx, r, m, rng) {
    const [base, dark, light, deep] = m.colors;
    ctx.fillStyle = shade(deep, -0.3);
    ctx.fillRect(-r, -r, r * 2, r * 2);
    const stalks: [number, number, number][] = [];
    for (let tries = 0; tries < 400 && stalks.length < 26; tries++) {
      const sr = r * rng.range(0.14, 0.22);
      const a = rng.range(0, TAU);
      const d = Math.sqrt(rng.next()) * (r * 0.92 - sr);
      const x = Math.cos(a) * d;
      const y = Math.sin(a) * d;
      if (stalks.some(([sx, sy, ss]) => Math.hypot(sx - x, sy - y) < ss + sr - r * 0.01)) continue;
      stalks.push([x, y, sr]);
    }
    for (const [x, y, sr] of stalks) {
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.arc(x, y, sr, 0, TAU);
      ctx.fill();
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.arc(x - sr * 0.04, y - sr * 0.04, sr * 0.86, 0, TAU);
      ctx.fill();
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.arc(x - sr * 0.06, y - sr * 0.06, sr * 0.62, 0, TAU);
      ctx.fill();
      ctx.fillStyle = shade(deep, -0.2);
      ctx.beginPath();
      ctx.arc(x, y, sr * 0.42, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = '#8A6A3C';
    ctx.lineWidth = r * 0.07;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = rgba('#F4E6C9', 0.35);
    ctx.lineWidth = r * 0.01;
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.59, Math.sin(a) * r * 0.59);
      ctx.lineTo(Math.cos(a + 0.08) * r * 0.65, Math.sin(a + 0.08) * r * 0.65);
      ctx.stroke();
    }
  },
  coconut(ctx, r, m, rng) {
    const [base, dark, light, flesh] = m.colors;
    ctx.fillStyle = base;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.lineCap = 'round';
    for (let i = 0; i < 900; i++) {
      const a = rng.range(0, TAU);
      const d = Math.sqrt(rng.next()) * r;
      const len = r * rng.range(0.04, 0.1);
      const dir = a + Math.PI / 2 + rng.range(-0.6, 0.6);
      ctx.strokeStyle = rng.pick([dark, light, shade(base, -0.15), shade(light, 0.15)]);
      ctx.lineWidth = r * rng.range(0.006, 0.014);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * d, Math.sin(a) * d);
      ctx.lineTo(Math.cos(a) * d + Math.cos(dir) * len, Math.sin(a) * d + Math.sin(dir) * len);
      ctx.stroke();
    }
    ctx.fillStyle = rgba(flesh, 0.9);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.5;
      ctx.fillStyle = shade(dark, -0.4);
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * r * 0.16, Math.sin(a) * r * 0.16, r * 0.07, r * 0.055, a, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba(light, 0.5);
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * r * 0.16 - r * 0.015, Math.sin(a) * r * 0.16 - r * 0.015, r * 0.025, r * 0.018, a, 0, TAU);
      ctx.fill();
    }
  },
  ice(ctx, r, m, rng) {
    const [base, dark, light, deep] = m.colors;
    ctx.fillStyle = base;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = rgba(i % 2 ? light : dark, 0.16);
      ctx.beginPath();
      const cx = rng.range(-r, r) * 0.7;
      const cy = rng.range(-r, r) * 0.7;
      const n = rng.int(4, 6);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU + rng.range(-0.3, 0.3);
        const d = r * rng.range(0.2, 0.45);
        if (k === 0) ctx.moveTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
        else ctx.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = rgba('#FFFFFF', 0.7);
    ctx.lineWidth = r * 0.01;
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = rng.range(0, TAU);
      const [ex, ey] = crackLine(ctx, rng, Math.cos(a) * r, Math.sin(a) * r, a + Math.PI + rng.range(-0.5, 0.5), r * rng.range(0.4, 0.9), 7, 0.35);
      crackLine(ctx, rng, ex, ey, rng.range(0, TAU), r * 0.15, 3, 0.4);
    }
    ctx.stroke();
    ctx.strokeStyle = rgba(deep, 0.35);
    ctx.lineWidth = r * 0.006;
    ctx.stroke();
    for (let i = 0; i < 26; i++) {
      const a = rng.range(0, TAU);
      const d = Math.sqrt(rng.next()) * r * 0.9;
      const s = r * rng.range(0.01, 0.03);
      ctx.strokeStyle = rgba('#FFFFFF', 0.6);
      ctx.lineWidth = r * 0.006;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * d, Math.sin(a) * d, s, 0, TAU);
      ctx.stroke();
    }
    speckle(ctx, rng, r, 140, [rgba('#FFFFFF', 0.55), rgba(light, 0.6)], [r * 0.003, r * 0.009]);
  },
  lavaRock(ctx, r, m, rng) {
    const [base, dark, light, glow] = m.colors;
    ctx.fillStyle = base;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    speckle(ctx, rng, r, 260, [dark, light, shade(base, 0.08)], [r * 0.01, r * 0.035]);
    const cracks: (() => void)[] = [];
    for (let i = 0; i < 6; i++) {
      const seedA = rng.range(0, TAU);
      const sub = createRng(rng.int(0, 1e9));
      cracks.push(() => {
        const s2 = createRng(sub.seed);
        const [ex, ey] = crackLine(ctx, s2, Math.cos(seedA) * r * 0.1, Math.sin(seedA) * r * 0.1, seedA, r * 0.85, 9, 0.35);
        crackLine(ctx, s2, ex * 0.6, ey * 0.6, seedA + 0.9, r * 0.3, 4, 0.4);
      });
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [w, c] of [[0.05, shade(dark, -0.4)], [0.03, '#B5401E'], [0.014, glow], [0.005, '#FFD08A']] as [number, string][]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = r * w;
      ctx.beginPath();
      cracks.forEach((f) => f());
      ctx.stroke();
    }
  },
  obsidian(ctx, r, m, rng) {
    const [base, dark, light, sheen] = m.colors;
    ctx.fillStyle = base;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    for (let i = 0; i < 14; i++) {
      const cx = rng.range(-r, r);
      const cy = rng.range(-r, r);
      const rr = r * rng.range(0.25, 0.7);
      const a0 = rng.range(0, TAU);
      ctx.strokeStyle = rgba(i % 3 === 0 ? sheen : light, rng.range(0.12, 0.3));
      ctx.lineWidth = r * rng.range(0.006, 0.02);
      ctx.beginPath();
      ctx.arc(cx, cy, rr, a0, a0 + rng.range(0.4, 1.2));
      ctx.stroke();
      ctx.strokeStyle = rgba(dark, 0.6);
      ctx.beginPath();
      ctx.arc(cx + r * 0.01, cy + r * 0.01, rr, a0, a0 + rng.range(0.3, 1));
      ctx.stroke();
    }
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = rgba(sheen, 0.07);
      ctx.beginPath();
      ctx.moveTo(rng.range(-r, r), -r);
      ctx.lineTo(rng.range(-r, r), r);
      ctx.lineTo(rng.range(-r, r), r);
      ctx.closePath();
      ctx.fill();
    }
  },
  marble(ctx, r, m, rng) {
    const [base, dark, light, vein] = m.colors;
    ctx.fillStyle = base;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    speckle(ctx, rng, r, 60, [rgba(light, 0.6), rgba(dark, 0.15)], [r * 0.05, r * 0.15]);
    ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      let x = rng.range(-r, r);
      let y = -r;
      let a = Math.PI / 2 + rng.range(-0.7, 0.7);
      const w = r * rng.range(0.004, 0.02);
      ctx.strokeStyle = rgba(i < 2 ? vein : dark, i < 2 ? 0.7 : 0.45);
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 24; k++) {
        a += rng.range(-0.35, 0.35);
        x += Math.cos(a) * r * 0.1;
        y += Math.sin(a) * r * 0.1;
        ctx.lineTo(x, y);
        if (rng.chance(0.12)) {
          ctx.moveTo(x, y);
          crackLine(ctx, rng, x, y, a + rng.range(-1.2, 1.2), r * 0.2, 4, 0.4);
          ctx.moveTo(x, y);
        }
      }
      ctx.stroke();
    }
    ctx.strokeStyle = rgba(dark, 0.3);
    ctx.lineWidth = r * 0.02;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.88, 0, TAU);
    ctx.stroke();
  },
  granite(ctx, r, m, rng) {
    const [base, dark, light, deep] = m.colors;
    ctx.fillStyle = base;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    speckle(ctx, rng, r, 1400, [dark, light, deep, '#C9A27A', shade(base, 0.2)], [r * 0.004, r * 0.022]);
    ctx.strokeStyle = rgba(deep, 0.25);
    ctx.lineWidth = r * 0.025;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.82, 0, TAU);
    ctx.stroke();
  },
  crystal(ctx, r, m, rng) {
    const [base, dark, light, gold] = m.colors;
    ctx.fillStyle = '#6E6258';
    ctx.fillRect(-r, -r, r * 2, r * 2);
    speckle(ctx, rng, r, 200, ['#5A4F47', '#857868', '#9C8E7C'], [r * 0.008, r * 0.02]);
    wobblyCircle(ctx, r * 0.8, rng, 0.04);
    ctx.fillStyle = '#E6DCCB';
    ctx.fill();
    wobblyCircle(ctx, r * 0.74, rng, 0.05);
    ctx.fillStyle = dark;
    ctx.fill();
    const spikes = 30;
    for (let ring = 0; ring < 3; ring++) {
      for (let i = 0; i < spikes; i++) {
        const a = (i / spikes) * TAU + ring * 0.11 + rng.range(-0.04, 0.04);
        const outer = r * (0.72 - ring * 0.17);
        const inner = outer - r * rng.range(0.2, 0.3);
        const w = rng.range(0.07, 0.12);
        const tip = [Math.cos(a) * inner, Math.sin(a) * inner];
        ctx.fillStyle = ring === 2 ? light : rng.pick([base, light, shade(base, -0.15)]);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - w) * outer, Math.sin(a - w) * outer);
        ctx.lineTo(tip[0], tip[1]);
        ctx.lineTo(Math.cos(a + w) * outer, Math.sin(a + w) * outer);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = rgba('#FFFFFF', 0.35);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - w) * outer, Math.sin(a - w) * outer);
        ctx.lineTo(tip[0], tip[1]);
        ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.fillStyle = rgba(gold, 0.9);
    for (let i = 0; i < 5; i++) {
      const a = rng.range(0, TAU);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.12, Math.sin(a) * r * 0.12, r * 0.02, 0, TAU);
      ctx.fill();
    }
  },
  goldDisc(ctx, r, m, rng) {
    metalDisc(ctx, r, m, rng, 'machined');
  },
  copperDisc(ctx, r, m, rng) {
    metalDisc(ctx, r, m, rng, 'hammered');
  },
  rustMetal(ctx, r, m, rng) {
    const [base, dark, light, steel] = m.colors;
    ctx.fillStyle = steel;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    for (let i = 0; i < 18; i++) {
      wobblyBlob(ctx, rng, rng.range(-r, r) * 0.8, rng.range(-r, r) * 0.8, r * rng.range(0.1, 0.35));
      ctx.fillStyle = rng.pick([base, dark, light, shade(base, -0.2)]);
      ctx.fill();
    }
    speckle(ctx, rng, r, 400, [dark, light, '#C9773F'], [r * 0.003, r * 0.012]);
    ctx.strokeStyle = rgba('#DDE3E0', 0.25);
    ctx.lineWidth = r * 0.005;
    for (let i = 0; i < 12; i++) {
      const x = rng.range(-r, r);
      const y = rng.range(-r, r);
      const a = rng.range(0, TAU);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3);
      ctx.stroke();
    }
    rivetRing(ctx, r * 0.86, 16, r * 0.035, '#6F5544');
    rivetRing(ctx, r * 0.3, 8, r * 0.03, '#6F5544');
  },
  gear(ctx, r, m, rng) {
    const [base, dark, light, accent] = m.colors;
    ctx.fillStyle = shade(dark, -0.2);
    ctx.fillRect(-r, -r, r * 2, r * 2);
    gearShape(ctx, 0, 0, r * 0.98, 22, r * 0.09);
    ctx.fillStyle = base;
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = r * 0.015;
    ctx.stroke();
    ctx.fillStyle = shade(base, -0.12);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.74, 0, TAU);
    ctx.fill();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.26;
      ctx.fillStyle = shade(dark, -0.35);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.25, Math.sin(a) * r * 0.25);
      ctx.arc(0, 0, r * 0.66, a, a + 0.62);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.24, 0, TAU);
    ctx.fill();
    ctx.fillStyle = base;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.16, 0, TAU);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.fillRect(-r * 0.02, -r * 0.2, r * 0.04, r * 0.08);
    rivetRing(ctx, r * 0.2, 6, r * 0.018, dark);
    speckle(ctx, rng, r * 0.95, 120, [rgba(light, 0.3), rgba(dark, 0.3)], [r * 0.003, r * 0.01]);
  },
  armoredWheel(ctx, r, m, rng) {
    const [base, dark, light, accent] = m.colors;
    ctx.fillStyle = base;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    const plates = 8;
    for (let i = 0; i < plates; i++) {
      const a = (i / plates) * TAU;
      ctx.fillStyle = i % 2 ? shade(base, 0.08) : shade(base, -0.06);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r * 0.97, a + 0.02, a + TAU / plates - 0.02);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = dark;
      ctx.lineWidth = r * 0.02;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.stroke();
      ctx.strokeStyle = rgba(light, 0.5);
      ctx.lineWidth = r * 0.008;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a + 0.03) * r * 0.3, Math.sin(a + 0.03) * r * 0.3);
      ctx.lineTo(Math.cos(a + 0.012) * r, Math.sin(a + 0.012) * r);
      ctx.stroke();
    }
    ctx.strokeStyle = rgba(accent, 0.85);
    ctx.lineWidth = r * 0.035;
    ctx.setLineDash([r * 0.08, r * 0.08]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.82, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.22, 0, TAU);
    ctx.fill();
    rivetRing(ctx, r * 0.9, 24, r * 0.025, dark);
    rivetRing(ctx, r * 0.26, 8, r * 0.02, dark);
    speckle(ctx, rng, r, 200, [rgba(dark, 0.35)], [r * 0.003, r * 0.009]);
  },
  vinyl(ctx, r, m, rng) {
    const [base, dark, light, label] = m.colors;
    ctx.fillStyle = base;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    for (let rr = r * 0.36; rr < r * 0.97; rr += r * 0.012) {
      ctx.strokeStyle = rng.chance(0.08) ? rgba(light, 0.9) : rgba(dark, 0.8);
      ctx.lineWidth = r * 0.004;
      ctx.beginPath();
      ctx.arc(0, 0, rr, 0, TAU);
      ctx.stroke();
    }
    for (const g of [0.55, 0.72]) {
      ctx.strokeStyle = shade(dark, -0.3);
      ctx.lineWidth = r * 0.02;
      ctx.beginPath();
      ctx.arc(0, 0, r * g, 0, TAU);
      ctx.stroke();
    }
    ctx.fillStyle = label;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.32, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#F4E6C9';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.32, -0.5, 0.5);
    ctx.arc(0, 0, r * 0.18, 0.5, -0.5, true);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba('#102D38', 0.6);
    ctx.lineWidth = r * 0.012;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.2, r * (0.08 + i * 0.05));
      ctx.lineTo(r * 0.12 - i * r * 0.04, r * (0.08 + i * 0.05));
      ctx.stroke();
    }
    ctx.fillStyle = shade(base, -0.5);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.035, 0, TAU);
    ctx.fill();
  },
  ceramicPlate(ctx, r, m, rng) {
    const [base, dark, light, blue] = m.colors;
    ctx.fillStyle = base;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.fillStyle = shade(base, -0.05);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba(dark, 0.6);
    ctx.lineWidth = r * 0.012;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = blue;
    ctx.lineWidth = r * 0.03;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.88, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = blue;
    const sc = 18;
    for (let i = 0; i < sc; i++) {
      const a = (i / sc) * TAU;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78, r * 0.05, a + Math.PI * 0.5, a + Math.PI * 1.5);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(Math.cos(a + TAU / sc / 2) * r * 0.72, Math.sin(a + TAU / sc / 2) * r * 0.72, r * 0.012, 0, TAU);
      ctx.fill();
    }
    const petals = rng.int(6, 8);
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * TAU;
      ctx.fillStyle = rgba(blue, 0.85);
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * r * 0.22, Math.sin(a) * r * 0.22, r * 0.17, r * 0.07, a, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba(light, 0.6);
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * r * 0.24, Math.sin(a) * r * 0.24, r * 0.09, r * 0.025, a, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#E9B949';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.07, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba(dark, 0.5);
    ctx.lineWidth = r * 0.004;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) crackLine(ctx, rng, rng.range(-r, r) * 0.7, rng.range(-r, r) * 0.7, rng.range(0, TAU), r * 0.12, 4, 0.5);
    ctx.stroke();
  },
  petrifiedWood(ctx, r, m, rng) {
    const [base, dark, light, mineral] = m.colors;
    ctx.fillStyle = base;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    const rings = rng.int(10, 14);
    for (let i = rings; i > 0; i--) {
      wobblyCircle(ctx, (i / rings) * r * 0.88, rng, 0.05);
      ctx.fillStyle = rng.pick([base, shade(base, 0.08), shade(base, -0.08), shade(mineral, 0.3), light]);
      ctx.fill();
      ctx.strokeStyle = rgba(dark, 0.4);
      ctx.lineWidth = r * 0.008;
      ctx.stroke();
    }
    ctx.strokeStyle = rgba(mineral, 0.9);
    ctx.lineWidth = r * 0.02;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) crackLine(ctx, rng, 0, 0, rng.range(0, TAU), r * rng.range(0.5, 0.9), 8, 0.25);
    ctx.stroke();
    ctx.strokeStyle = rgba('#FFFFFF', 0.35);
    ctx.lineWidth = r * 0.006;
    ctx.stroke();
    speckle(ctx, rng, r, 160, [rgba(dark, 0.4), rgba(light, 0.5)], [r * 0.004, r * 0.012]);
    ctx.lineWidth = r * 0.09;
    ctx.strokeStyle = shade(dark, -0.1);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.95, 0, TAU);
    ctx.stroke();
  },
  honeycomb(ctx, r, m, rng) {
    const [base, dark, light, deep] = m.colors;
    ctx.fillStyle = dark;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    const s = r * 0.13;
    const w = s * Math.sqrt(3);
    for (let row = -9; row <= 9; row++) {
      for (let col = -9; col <= 9; col++) {
        const x = col * w + (row % 2 ? w / 2 : 0);
        const y = row * s * 1.5;
        if (Math.hypot(x, y) > r + s) continue;
        const capped = rng.chance(0.35);
        hex(ctx, x, y, s * 0.88);
        ctx.fillStyle = capped ? light : base;
        ctx.fill();
        if (!capped) {
          hex(ctx, x + s * 0.06, y + s * 0.06, s * 0.6);
          ctx.fillStyle = rgba(deep, 0.55);
          ctx.fill();
          ctx.fillStyle = rgba('#FFF4D0', 0.6);
          ctx.beginPath();
          ctx.ellipse(x - s * 0.3, y - s * 0.3, s * 0.12, s * 0.07, -0.6, 0, TAU);
          ctx.fill();
        } else {
          ctx.strokeStyle = rgba(deep, 0.3);
          ctx.lineWidth = r * 0.005;
          ctx.stroke();
        }
      }
    }
  },
  watermelon(ctx, r, m, rng) {
    const [rind, rindDark, rindLight, flesh] = m.colors;
    ctx.fillStyle = rind;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU;
      ctx.strokeStyle = rindDark;
      ctx.lineWidth = r * 0.05;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.95, a, a + 0.08);
      ctx.stroke();
    }
    ctx.fillStyle = rindLight;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.88, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#EEF0D2';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.82, 0, TAU);
    ctx.fill();
    ctx.fillStyle = flesh;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.76, 0, TAU);
    ctx.fill();
    speckle(ctx, rng, r * 0.74, 90, [rgba('#F07A6E', 0.6), rgba('#B52F28', 0.4)], [r * 0.01, r * 0.04]);
    for (let ring = 0; ring < 2; ring++) {
      const n = ring ? 9 : 14;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + ring * 0.2 + rng.range(-0.08, 0.08);
        const d = r * (ring ? 0.32 : 0.55);
        ctx.fillStyle = '#1C1612';
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * d, Math.sin(a) * d, r * 0.035, r * 0.02, a, 0, TAU);
        ctx.fill();
        ctx.fillStyle = rgba('#FFFFFF', 0.4);
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * d - r * 0.008, Math.sin(a) * d - r * 0.008, r * 0.01, r * 0.006, a, 0, TAU);
        ctx.fill();
      }
    }
  },
  pomegranate(ctx, r, m, rng) {
    const [skin, dark, light, pith] = m.colors;
    ctx.fillStyle = skin;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.fillStyle = pith;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.84, 0, TAU);
    ctx.fill();
    const chambers = 6;
    for (let c = 0; c < chambers; c++) {
      const a0 = (c / chambers) * TAU + 0.08;
      const a1 = ((c + 1) / chambers) * TAU - 0.08;
      for (let i = 0; i < 60; i++) {
        const a = rng.range(a0, a1);
        const d = r * rng.range(0.18, 0.78);
        const s = r * rng.range(0.04, 0.06);
        const x = Math.cos(a) * d;
        const y = Math.sin(a) * d;
        ctx.fillStyle = shade(skin, -0.25);
        ctx.beginPath();
        ctx.ellipse(x + s * 0.15, y + s * 0.15, s, s * 0.8, a, 0, TAU);
        ctx.fill();
        ctx.fillStyle = rng.pick([light, '#C7413A', '#B5302C']);
        ctx.beginPath();
        ctx.ellipse(x, y, s * 0.9, s * 0.72, a, 0, TAU);
        ctx.fill();
        ctx.fillStyle = rgba('#FFFFFF', 0.55);
        ctx.beginPath();
        ctx.arc(x - s * 0.3, y - s * 0.3, s * 0.18, 0, TAU);
        ctx.fill();
      }
    }
    ctx.lineWidth = r * 0.09;
    ctx.strokeStyle = dark;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.93, 0, TAU);
    ctx.stroke();
  },
  meteor(ctx, r, m, rng) {
    const [base, dark, light, hot] = m.colors;
    ctx.fillStyle = base;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    speckle(ctx, rng, r, 500, [dark, light, shade(base, 0.12)], [r * 0.005, r * 0.02]);
    for (let i = 0; i < 11; i++) {
      const a = rng.range(0, TAU);
      const d = Math.sqrt(rng.next()) * r * 0.8;
      const cr = r * rng.range(0.05, 0.18);
      const x = Math.cos(a) * d;
      const y = Math.sin(a) * d;
      ctx.fillStyle = shade(dark, -0.2);
      ctx.beginPath();
      ctx.arc(x, y, cr, 0, TAU);
      ctx.fill();
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.arc(x + cr * 0.18, y + cr * 0.18, cr * 0.85, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = rgba(light, 0.8);
      ctx.lineWidth = r * 0.01;
      ctx.beginPath();
      ctx.arc(x, y, cr, Math.PI * 0.1, Math.PI * 0.9);
      ctx.stroke();
    }
    speckle(ctx, rng, r, 30, ['#D8D2C8', rgba(hot, 0.8)], [r * 0.006, r * 0.012]);
  },
  ancientSeal(ctx, r, m, rng) {
    const [base, dark, light, red] = m.colors;
    ctx.fillStyle = base;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    speckle(ctx, rng, r, 400, [rgba(dark, 0.35), rgba(light, 0.5)], [r * 0.004, r * 0.016]);
    for (const rr of [0.9, 0.66, 0.36]) engrave(ctx, () => ctx.arc(0, 0, r * rr, 0, TAU), shade(dark, -0.2), light, r * 0.018);
    const glyphs = 16;
    for (let i = 0; i < glyphs; i++) {
      const a = (i / glyphs) * TAU;
      const g = createRng(rng.int(0, 1e9));
      engrave(
        ctx,
        () => {
          const cx = Math.cos(a) * r * 0.78;
          const cy = Math.sin(a) * r * 0.78;
          const s = r * 0.06;
          for (let k = 0; k < 3; k++) {
            const x1 = cx + g.range(-s, s);
            const y1 = cy + g.range(-s, s);
            ctx.moveTo(x1, y1);
            ctx.lineTo(cx + g.range(-s, s), cy + g.range(-s, s));
          }
        },
        shade(dark, -0.2),
        light,
        r * 0.014,
      );
    }
    engrave(ctx, () => {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        ctx.moveTo(Math.cos(a) * r * 0.12, Math.sin(a) * r * 0.12);
        ctx.lineTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3);
      }
    }, shade(dark, -0.2), light, r * 0.02);
    ctx.fillStyle = red;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.1, 0, TAU);
    ctx.fill();
  },
  clockwork(ctx, r, m, rng) {
    const [base, dark, light, steel] = m.colors;
    ctx.fillStyle = base;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    const gears: [number, number, number, number][] = [
      [-0.35, -0.25, 0.32, 14], [0.32, -0.3, 0.24, 11], [0.25, 0.36, 0.3, 13], [-0.32, 0.4, 0.2, 9], [0, 0, 0.18, 10],
    ];
    for (const [gx, gy, gr, teeth] of gears) {
      gearShape(ctx, gx * r, gy * r, gr * r, teeth, gr * r * 0.18);
      ctx.fillStyle = shade(base, rng.range(-0.25, 0.1));
      ctx.fill();
      ctx.strokeStyle = dark;
      ctx.lineWidth = r * 0.01;
      ctx.stroke();
      ctx.fillStyle = shade(dark, -0.2);
      ctx.beginPath();
      ctx.arc(gx * r, gy * r, gr * r * 0.25, 0, TAU);
      ctx.fill();
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.arc(gx * r - r * 0.005, gy * r - r * 0.005, gr * r * 0.1, 0, TAU);
      ctx.fill();
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      ctx.strokeStyle = steel;
      ctx.lineWidth = r * (i % 3 === 0 ? 0.04 : 0.018);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8);
      ctx.lineTo(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92);
      ctx.stroke();
    }
    ctx.strokeStyle = rgba(dark, 0.7);
    ctx.lineWidth = r * 0.015;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.95, 0, TAU);
    ctx.stroke();
  },
  cosmicCore(ctx, r, m, rng) {
    const [base, dark, light, gold] = m.colors;
    ctx.fillStyle = dark;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.lineCap = 'round';
    for (let arm = 0; arm < 3; arm++) {
      for (let i = 0; i < 140; i++) {
        const tt = i / 140;
        const a = arm * (TAU / 3) + tt * 4.2;
        const d = r * (0.12 + tt * 0.8);
        ctx.fillStyle = rgba(i % 5 === 0 ? gold : tt < 0.5 ? light : base, 0.35 * (1 - tt * 0.6));
        ctx.beginPath();
        ctx.arc(Math.cos(a) * d + rng.range(-1, 1) * r * 0.04, Math.sin(a) * d + rng.range(-1, 1) * r * 0.04, r * (0.05 - tt * 0.03), 0, TAU);
        ctx.fill();
      }
    }
    speckle(ctx, rng, r, 160, ['#FFFFFF', '#F4E6C9', rgba('#C9D6EE', 0.8)], [r * 0.003, r * 0.009]);
    ctx.fillStyle = gold;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.11, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#FFF4D0';
    ctx.beginPath();
    ctx.arc(-r * 0.02, -r * 0.02, r * 0.05, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba(gold, 0.7);
    ctx.lineWidth = r * 0.008;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.14, Math.sin(a) * r * 0.14);
      ctx.lineTo(Math.cos(a) * r * 0.22, Math.sin(a) * r * 0.22);
      ctx.stroke();
    }
  },
};

function wobblyBlob(ctx: Ctx, rng: Rng, x: number, y: number, r: number): void {
  const n = 9;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU;
    const rr = r * rng.range(0.6, 1.1);
    if (i === 0) ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
}

function rivetRing(ctx: Ctx, rr: number, count: number, size: number, dark: string): void {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU;
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(x + size * 0.25, y + size * 0.25, size, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#C8CDC9';
    ctx.beginPath();
    ctx.arc(x, y, size * 0.85, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#F4F6F2';
    ctx.beginPath();
    ctx.arc(x - size * 0.3, y - size * 0.3, size * 0.3, 0, TAU);
    ctx.fill();
  }
}

function metalDisc(ctx: Ctx, r: number, m: MaterialDef, rng: Rng, style: 'machined' | 'hammered'): void {
  const [base, dark, light, accent] = m.colors;
  ctx.fillStyle = base;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  if (style === 'machined') {
    for (let rr = r * 0.1; rr < r; rr += r * 0.008) {
      ctx.strokeStyle = rng.chance(0.5) ? rgba(light, 0.35) : rgba(dark, 0.25);
      ctx.lineWidth = r * 0.004;
      ctx.beginPath();
      ctx.arc(0, 0, rr, 0, TAU);
      ctx.stroke();
    }
    const pts = 8;
    ctx.fillStyle = shade(base, -0.18);
    ctx.beginPath();
    for (let i = 0; i < pts * 2; i++) {
      const a = (i / (pts * 2)) * TAU - Math.PI / 2;
      const d = i % 2 ? r * 0.12 : r * 0.3;
      if (i === 0) ctx.moveTo(Math.cos(a) * d, Math.sin(a) * d);
      else ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba(light, 0.8);
    ctx.lineWidth = r * 0.008;
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.06, 0, TAU);
    ctx.fill();
  } else {
    for (let i = 0; i < 160; i++) {
      const a = rng.range(0, TAU);
      const d = Math.sqrt(rng.next()) * r * 0.92;
      const s = r * rng.range(0.03, 0.07);
      const x = Math.cos(a) * d;
      const y = Math.sin(a) * d;
      ctx.fillStyle = rgba(dark, 0.22);
      ctx.beginPath();
      ctx.ellipse(x + s * 0.2, y + s * 0.2, s, s * 0.8, a, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba(light, 0.28);
      ctx.beginPath();
      ctx.ellipse(x - s * 0.2, y - s * 0.2, s * 0.6, s * 0.45, a, 0, TAU);
      ctx.fill();
    }
    for (let i = 0; i < 7; i++) {
      const a = rng.range(0, TAU);
      wobblyBlob(ctx, rng, Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, r * rng.range(0.06, 0.14));
      ctx.fillStyle = rgba(accent, 0.7);
      ctx.fill();
    }
  }
  ctx.strokeStyle = shade(dark, -0.1);
  ctx.lineWidth = r * 0.03;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.93, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = rgba(light, 0.6);
  ctx.lineWidth = r * 0.012;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.89, 0, TAU);
  ctx.stroke();
}

type CrestPainter = (ctx: Ctx, r: number, m: MaterialDef, rng: Rng) => void;

const CRESTS: Record<BossDef['crest'], CrestPainter> = {
  rivets(ctx, r) {
    ctx.fillStyle = rgba('#262E2D', 0.85);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.28, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#E87339';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.15, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#FFC48A';
    ctx.beginPath();
    ctx.arc(-r * 0.03, -r * 0.03, r * 0.06, 0, TAU);
    ctx.fill();
    rivetRing(ctx, r * 0.36, 10, r * 0.03, '#3B2A1A');
  },
  crown(ctx, r) {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      ctx.fillStyle = i % 2 ? '#E4F3F4' : '#BFE0E6';
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.17) * r * 0.42, Math.sin(a - 0.17) * r * 0.42);
      ctx.lineTo(Math.cos(a) * r * 0.12, Math.sin(a) * r * 0.12);
      ctx.lineTo(Math.cos(a + 0.17) * r * 0.42, Math.sin(a + 0.17) * r * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = rgba('#2F6573', 0.6);
      ctx.lineWidth = r * 0.008;
      ctx.stroke();
    }
    ctx.fillStyle = '#4F8794';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.1, 0, TAU);
    ctx.fill();
  },
  magma(ctx, r, _m, rng) {
    ctx.fillStyle = '#B5401E';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.26, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#E87339';
    wobblyBlob(ctx, rng, 0, 0, r * 0.2);
    ctx.fill();
    ctx.fillStyle = '#FFD08A';
    wobblyBlob(ctx, rng, -r * 0.03, -r * 0.03, r * 0.09);
    ctx.fill();
  },
  clock(ctx, r) {
    ctx.fillStyle = '#F4E6C9';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.34, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#102D38';
    ctx.lineWidth = r * 0.02;
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      ctx.lineWidth = r * (i % 3 === 0 ? 0.025 : 0.01);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.26, Math.sin(a) * r * 0.26);
      ctx.lineTo(Math.cos(a) * r * 0.31, Math.sin(a) * r * 0.31);
      ctx.stroke();
    }
    ctx.lineCap = 'round';
    ctx.lineWidth = r * 0.03;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(r * 0.12, -r * 0.14);
    ctx.moveTo(0, 0);
    ctx.lineTo(-r * 0.05, r * 0.22);
    ctx.stroke();
    ctx.fillStyle = '#8E2F22';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.035, 0, TAU);
    ctx.fill();
  },
  facets(ctx, r) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      ctx.fillStyle = i % 2 ? '#C9E9E3' : '#7FB8B0';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3);
      ctx.lineTo(Math.cos(a + TAU / 6) * r * 0.3, Math.sin(a + TAU / 6) * r * 0.3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = '#3D6D69';
    ctx.lineWidth = r * 0.012;
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * TAU;
      ctx.lineTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3);
    }
    ctx.stroke();
  },
  eye(ctx, r) {
    ctx.fillStyle = '#F4E6C9';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.4, r * 0.2, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#8E7CC3';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.15, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#121218';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.04, r * 0.12, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-r * 0.06, -r * 0.06, r * 0.025, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#121218';
    ctx.lineWidth = r * 0.02;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.4, r * 0.2, 0, 0, TAU);
    ctx.stroke();
  },
  battlement(ctx, r) {
    ctx.fillStyle = '#9C7020';
    const n = 12;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU;
      const a1 = a0 + TAU / n / 2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.42, a0, a1);
      ctx.arc(0, 0, r * 0.3, a1, a0, true);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#6B4A12';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#FFE29A';
    ctx.fillRect(-r * 0.05, -r * 0.16, r * 0.1, r * 0.32);
    ctx.fillRect(-r * 0.16, -r * 0.05, r * 0.32, r * 0.1);
  },
  bolt(ctx, r) {
    ctx.fillStyle = '#F4E6C9';
    ctx.strokeStyle = '#4D2312';
    ctx.lineWidth = r * 0.015;
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate((i / 3) * TAU);
      ctx.beginPath();
      ctx.moveTo(r * 0.04, -r * 0.08);
      ctx.lineTo(r * 0.18, -r * 0.44);
      ctx.lineTo(r * 0.1, -r * 0.3);
      ctx.lineTo(r * 0.2, -r * 0.3);
      ctx.lineTo(r * 0.06, r * 0.0);
      ctx.lineTo(r * 0.1, -r * 0.14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  },
  runes(ctx, r) {
    ctx.strokeStyle = '#8E2F22';
    ctx.lineWidth = r * 0.03;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.22, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = r * 0.016;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.22, Math.sin(a) * r * 0.22);
      ctx.lineTo(Math.cos(a + TAU / 3) * r * 0.22, Math.sin(a + TAU / 3) * r * 0.22);
      ctx.stroke();
    }
  },
  void(ctx, r) {
    ctx.fillStyle = '#05070D';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.3, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#E9B949';
    ctx.lineWidth = r * 0.012;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.3, 0, TAU);
    ctx.stroke();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      ctx.fillStyle = '#C9D6EE';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.4, r * 0.025, 0, TAU);
      ctx.fill();
    }
  },
  hive(ctx, r) {
    ctx.fillStyle = '#6B3F0C';
    hex(ctx, 0, 0, r * 0.3);
    ctx.fill();
    ctx.fillStyle = '#E2A43A';
    hex(ctx, 0, 0, r * 0.22);
    ctx.fill();
    ctx.fillStyle = '#2A1A08';
    for (let i = 0; i < 3; i++) ctx.fillRect(-r * 0.12, -r * 0.08 + i * r * 0.07, r * 0.24, r * 0.03);
  },
  eclipse(ctx, r) {
    ctx.fillStyle = '#F4E6C9';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.34, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#121218';
    ctx.beginPath();
    ctx.arc(r * 0.07, -r * 0.04, r * 0.31, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#E9B949';
    ctx.lineWidth = r * 0.01;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.38, Math.sin(a) * r * 0.38);
      ctx.lineTo(Math.cos(a) * r * (i % 2 ? 0.44 : 0.5), Math.sin(a) * r * (i % 2 ? 0.44 : 0.5));
      ctx.stroke();
    }
  },
};

/** Paints the rotating face of a target: everything that turns with it. Lighting is a separate static layer. */
export function paintFace(canvas: HTMLCanvasElement, radius: number, scale: number, m: MaterialDef, seed: number, crest?: BossDef['crest']): void {
  const r = radius * scale;
  const size = Math.ceil(r * 2 + 4);
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.clip();
  const rng = createRng(seed);
  (P[m.id] ?? P.log)(ctx, r, m, rng);
  if (crest) CRESTS[crest](ctx, r, m, rng);
  ctx.restore();
}

/** Static light layer: shading from the upper-left, edge darkening and the outline. Does not rotate. */
export function paintShade(canvas: HTMLCanvasElement, radius: number, scale: number): void {
  const r = radius * scale;
  const pad = 6 * scale;
  const size = Math.ceil(r * 2 + pad * 2);
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(size / 2, size / 2);
  const hl = ctx.createRadialGradient(-r * 0.45, -r * 0.5, r * 0.05, -r * 0.2, -r * 0.2, r * 1.2);
  hl.addColorStop(0, 'rgba(255,246,225,0.30)');
  hl.addColorStop(0.45, 'rgba(255,246,225,0.04)');
  hl.addColorStop(0.75, 'rgba(16,25,35,0.10)');
  hl.addColorStop(1, 'rgba(16,25,35,0.42)');
  ctx.fillStyle = hl;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  ctx.lineWidth = r * 0.05;
  ctx.strokeStyle = 'rgba(255,246,225,0.22)';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.965, Math.PI * 0.95, Math.PI * 1.6);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(16,25,35,0.35)';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.965, Math.PI * 0.05, Math.PI * 0.7);
  ctx.stroke();
  ctx.lineWidth = 3.5 * scale;
  ctx.strokeStyle = 'rgba(16,25,35,0.9)';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.stroke();
}

/** Thickness of the disc seen slightly from above: a darker band peeking out below-right. */
export function paintWall(canvas: HTMLCanvasElement, radius: number, scale: number, m: MaterialDef): void {
  const r = radius * scale;
  const depth = 13 * scale;
  const size = Math.ceil(r * 2 + depth * 2 + 8 * scale);
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(size / 2, size / 2);
  ctx.fillStyle = 'rgba(8,12,18,0.35)';
  ctx.beginPath();
  ctx.ellipse(depth * 0.9, depth * 2.1, r * 1.02, r * 1.0, 0, 0, TAU);
  ctx.fill();
  const [, dark] = m.colors;
  for (let i = depth; i > 0; i -= Math.max(1, scale)) {
    ctx.fillStyle = shade(dark, -0.15 - (i / depth) * 0.35);
    ctx.beginPath();
    ctx.arc(i * 0.35, i, r, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(16,25,35,0.9)';
  ctx.lineWidth = 3 * scale;
  ctx.beginPath();
  ctx.arc(depth * 0.35, depth, r, 0, TAU);
  ctx.stroke();
}
