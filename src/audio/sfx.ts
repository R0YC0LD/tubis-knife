import type { HitSound } from '../data/materials';
import { engine } from './engine';

export type SfxId =
  | 'throw' | 'throwRare'
  | 'hitWood' | 'hitMetal' | 'hitCrystal' | 'hitIce' | 'hitCeramic' | 'hitStone' | 'hitFruit' | 'hitSoft'
  | 'clash' | 'armorBounce' | 'ringBounce' | 'blockerBounce' | 'phaseBounce'
  | 'perfect' | 'critical' | 'gate' | 'combo' | 'coin' | 'gem' | 'shard' | 'jackpot' | 'treasure' | 'lucky'
  | 'breakWood' | 'breakMetal' | 'breakCrystal' | 'breakStone' | 'breakFruit' | 'breakSoft'
  | 'shatterPlate' | 'phaseBreak' | 'bossIntro' | 'bossDefeat' | 'eventStart' | 'overdrive'
  | 'focusIn' | 'focusOut' | 'gameOver' | 'newRecord' | 'uiTap' | 'uiBack' | 'uiToggle'
  | 'purchase' | 'denied' | 'achievement' | 'levelIn' | 'tick' | 'timeUp' | 'rareItem';

const vary = (amount = 0.05) => 1 + (Math.random() * 2 - 1) * amount;
let lastPlayed: Partial<Record<SfxId, number>> = {};

export function hitSfx(kind: HitSound): SfxId {
  const map: Record<HitSound, SfxId> = {
    wood: 'hitWood', metal: 'hitMetal', crystal: 'hitCrystal', ice: 'hitIce', ceramic: 'hitCeramic', stone: 'hitStone', fruit: 'hitFruit', soft: 'hitSoft',
  };
  return map[kind];
}

export function breakSfx(kind: HitSound): SfxId {
  if (kind === 'wood') return 'breakWood';
  if (kind === 'metal') return 'breakMetal';
  if (kind === 'crystal' || kind === 'ice' || kind === 'ceramic') return 'breakCrystal';
  if (kind === 'fruit') return 'breakFruit';
  if (kind === 'soft') return 'breakSoft';
  return 'breakStone';
}

export function playSfx(id: SfxId, opts: { pitch?: number; gain?: number; step?: number } = {}): void {
  if (!engine.ready) return;
  const now = engine.now;
  // Same sound twice inside 15 ms only adds loudness, not information.
  if ((lastPlayed[id] ?? -1) > now - 0.015) return;
  lastPlayed[id] = now;
  const e = engine;
  const hit = id.startsWith('hit') || id.startsWith('break') || id === 'clash' || id.endsWith('Bounce');
  const o = e.voice(hit ? (Math.random() - 0.5) * 0.3 : 0);
  const t = now + 0.002;
  const p = (opts.pitch ?? 1) * vary(0.04);
  const g = opts.gain ?? 1;
  if (id.startsWith('hit')) {
    // Shared body under every material: a low thump for weight and a tiny click for the tip.
    e.osc(o, t, 'sine', 78 * p, 0.26 * g, 0.002, 0.15, { to: 44 });
    e.noiseBurst(o, t, 0.07 * g, 0.0005, 0.012, { type: 'highpass', freq: 6500 });
  }
  switch (id) {
    case 'throw':
      e.noiseBurst(o, t, 0.22 * g, 0.01, 0.12, { type: 'bandpass', freq: 1400 * p, to: 4200 * p, q: 1.4 });
      break;
    case 'throwRare':
      e.noiseBurst(o, t, 0.2 * g, 0.01, 0.14, { type: 'bandpass', freq: 1100 * p, to: 5200 * p, q: 2 });
      e.osc(o, t, 'sine', 900 * p, 0.05 * g, 0.01, 0.18, { to: 1800 * p });
      break;
    case 'hitWood':
      e.osc(o, t, 'sine', 170 * p, 0.55 * g, 0.002, 0.11, { to: 90 * p });
      e.noiseBurst(o, t, 0.35 * g, 0.001, 0.06, { type: 'bandpass', freq: 1900 * p, q: 1.2 });
      e.osc(o, t, 'triangle', 420 * p, 0.12 * g, 0.001, 0.05);
      break;
    case 'hitMetal':
      e.bell(o, t, 860 * p, 0.22 * g, 0.5, [1, 2.41, 3.93, 5.6]);
      e.noiseBurst(o, t, 0.25 * g, 0.001, 0.04, { type: 'highpass', freq: 3000 });
      e.osc(o, t, 'sine', 140 * p, 0.3 * g, 0.002, 0.08, { to: 80 });
      break;
    case 'hitCrystal':
      e.bell(o, t, 1560 * p, 0.2 * g, 0.7, [1, 2.0, 3.01, 4.2]);
      e.noiseBurst(o, t, 0.12 * g, 0.001, 0.03, { type: 'highpass', freq: 5000 });
      break;
    case 'hitIce':
      e.noiseBurst(o, t, 0.4 * g, 0.001, 0.07, { type: 'highpass', freq: 3500 * p });
      e.bell(o, t + 0.01, 2300 * p, 0.08 * g, 0.25, [1, 1.5, 2.7]);
      e.osc(o, t, 'sine', 210 * p, 0.25 * g, 0.002, 0.06, { to: 120 });
      break;
    case 'hitCeramic':
      e.osc(o, t, 'square', 1250 * p, 0.08 * g, 0.001, 0.05, { filter: { type: 'bandpass', freq: 2400, q: 3 } });
      e.noiseBurst(o, t, 0.32 * g, 0.001, 0.05, { type: 'bandpass', freq: 3200 * p, q: 2 });
      e.bell(o, t, 1900 * p, 0.06 * g, 0.18);
      break;
    case 'hitStone':
      e.osc(o, t, 'sine', 120 * p, 0.55 * g, 0.002, 0.09, { to: 60 });
      e.noiseBurst(o, t, 0.45 * g, 0.001, 0.08, { type: 'lowpass', freq: 2200 * p });
      break;
    case 'hitFruit':
      e.noiseBurst(o, t, 0.4 * g, 0.004, 0.12, { type: 'lowpass', freq: 1200 * p, to: 300 });
      e.osc(o, t, 'sine', 240 * p, 0.3 * g, 0.004, 0.1, { to: 110 });
      break;
    case 'hitSoft':
      e.osc(o, t, 'sine', 200 * p, 0.45 * g, 0.002, 0.08, { to: 110 });
      e.noiseBurst(o, t, 0.2 * g, 0.002, 0.06, { type: 'bandpass', freq: 900 * p, q: 1 });
      break;
    case 'clash':
      e.bell(o, t, 1320 * p, 0.3 * g, 0.6, [1, 1.47, 2.83, 4.1]);
      e.noiseBurst(o, t, 0.5 * g, 0.001, 0.09, { type: 'highpass', freq: 2500 });
      break;
    case 'armorBounce':
      e.bell(o, t, 520 * p, 0.32 * g, 0.4, [1, 2.2, 3.7]);
      e.osc(o, t, 'sine', 90, 0.4 * g, 0.002, 0.15, { to: 50 });
      break;
    case 'ringBounce':
      e.bell(o, t, 740 * p, 0.25 * g, 0.35, [1, 2.9]);
      e.noiseBurst(o, t, 0.25 * g, 0.001, 0.05, { type: 'highpass', freq: 2000 });
      break;
    case 'blockerBounce':
      e.osc(o, t, 'sine', 160, 0.5 * g, 0.002, 0.14, { to: 70 });
      e.noiseBurst(o, t, 0.3 * g, 0.001, 0.1, { type: 'lowpass', freq: 1500 });
      break;
    case 'phaseBounce':
      e.osc(o, t, 'triangle', 330 * p, 0.25 * g, 0.002, 0.25, { to: 160 });
      e.bell(o, t, 990 * p, 0.12 * g, 0.3);
      break;
    case 'perfect':
      e.bell(o, t, 1318 * p, 0.14 * g, 0.4, [1, 2]);
      e.bell(o, t + 0.06, 1760 * p, 0.12 * g, 0.5, [1, 2]);
      break;
    case 'critical':
      e.osc(o, t, 'sawtooth', 440 * p, 0.12 * g, 0.004, 0.2, { filter: { type: 'lowpass', freq: 3000, to: 600 } });
      e.bell(o, t, 1980 * p, 0.12 * g, 0.4);
      break;
    case 'gate':
      e.bell(o, t, 1046 * p, 0.12 * g, 0.3);
      e.bell(o, t + 0.05, 1568 * p, 0.12 * g, 0.4);
      break;
    case 'combo': {
      const step = opts.step ?? 0;
      const scale = [0, 2, 3, 5, 7, 8, 11, 12];
      const f = 523.25 * Math.pow(2, scale[step % scale.length] / 12) * Math.pow(2, Math.floor(step / scale.length) % 2);
      e.osc(o, t, 'triangle', f, 0.08 * g, 0.003, 0.12);
      break;
    }
    case 'coin':
      e.osc(o, t, 'square', 1568 * p, 0.05 * g, 0.002, 0.06, { filter: { type: 'lowpass', freq: 5000 } });
      e.osc(o, t + 0.05, 'square', 2093 * p, 0.05 * g, 0.002, 0.12, { filter: { type: 'lowpass', freq: 5000 } });
      break;
    case 'gem':
      e.bell(o, t, 1760 * p, 0.12 * g, 0.45, [1, 2.01, 3]);
      break;
    case 'shard':
      e.bell(o, t, 2489 * p, 0.09 * g, 0.4, [1, 1.5]);
      e.noiseBurst(o, t, 0.08 * g, 0.001, 0.03, { type: 'highpass', freq: 6000 });
      break;
    case 'jackpot':
    case 'rareItem':
      [0, 4, 7, 12, 16].forEach((st, i) => e.bell(o, t + i * 0.07, 784 * Math.pow(2, st / 12), 0.12 * g, 0.6, [1, 2]));
      break;
    case 'treasure':
      [0, 7, 12].forEach((st, i) => e.osc(o, t + i * 0.09, 'triangle', 523 * Math.pow(2, st / 12), 0.12 * g, 0.004, 0.35));
      e.noiseBurst(o, t, 0.15 * g, 0.01, 0.3, { type: 'bandpass', freq: 600, q: 0.6 });
      break;
    case 'lucky':
      e.bell(o, t, 2093 * p, 0.08 * g, 0.3, [1, 2]);
      break;
    case 'breakWood':
      for (let i = 0; i < 4; i++) e.noiseBurst(o, t + i * 0.025, 0.4 * g, 0.001, 0.12, { type: 'bandpass', freq: (900 + i * 400) * p, q: 1.2 });
      e.osc(o, t, 'sine', 110 * p, 0.6 * g, 0.003, 0.3, { to: 45 });
      break;
    case 'breakMetal':
      e.bell(o, t, 420 * p, 0.3 * g, 1.1, [1, 2.33, 3.9, 6.1]);
      e.noiseBurst(o, t, 0.5 * g, 0.002, 0.25, { type: 'highpass', freq: 1800, to: 600 });
      e.osc(o, t, 'sine', 70, 0.6 * g, 0.004, 0.35, { to: 38 });
      break;
    case 'breakCrystal':
      for (let i = 0; i < 6; i++) e.bell(o, t + i * 0.03, (1700 + Math.random() * 1500) * p, 0.07 * g, 0.5, [1, 2.7]);
      e.noiseBurst(o, t, 0.5 * g, 0.001, 0.3, { type: 'highpass', freq: 3000, to: 8000 });
      e.osc(o, t, 'sine', 90, 0.4 * g, 0.004, 0.25, { to: 45 });
      break;
    case 'breakStone':
      e.noiseBurst(o, t, 0.7 * g, 0.003, 0.4, { type: 'lowpass', freq: 1600 * p, to: 200 });
      e.osc(o, t, 'sine', 80 * p, 0.7 * g, 0.004, 0.35, { to: 36 });
      break;
    case 'breakFruit':
      e.noiseBurst(o, t, 0.6 * g, 0.005, 0.3, { type: 'lowpass', freq: 1400, to: 250 });
      e.osc(o, t, 'sine', 150, 0.5 * g, 0.005, 0.2, { to: 60 });
      break;
    case 'breakSoft':
      e.noiseBurst(o, t, 0.5 * g, 0.004, 0.25, { type: 'bandpass', freq: 700, q: 0.8 });
      e.osc(o, t, 'sine', 120, 0.5 * g, 0.004, 0.25, { to: 50 });
      break;
    case 'shatterPlate':
      for (let i = 0; i < 3; i++) e.noiseBurst(o, t + i * 0.03, 0.3 * g, 0.001, 0.1, { type: 'bandpass', freq: 2500 + i * 900, q: 2 });
      break;
    case 'phaseBreak':
      e.noiseBurst(o, t, 0.6 * g, 0.004, 0.5, { type: 'lowpass', freq: 3000, to: 300 });
      e.osc(o, t, 'sawtooth', 220, 0.18 * g, 0.01, 0.6, { to: 55, filter: { type: 'lowpass', freq: 1200 } });
      e.osc(o, t, 'sine', 55, 0.6 * g, 0.01, 0.6);
      break;
    case 'bossIntro':
      e.osc(o, t, 'sawtooth', 73.4, 0.22 * g, 0.4, 1.2, { filter: { type: 'lowpass', freq: 300, to: 1400 } });
      e.osc(o, t, 'sawtooth', 110, 0.16 * g, 0.4, 1.2, { detune: 8, filter: { type: 'lowpass', freq: 300, to: 1400 } });
      for (let i = 0; i < 3; i++) e.osc(o, t + i * 0.36, 'sine', 90, 0.6 * g, 0.004, 0.3, { to: 42 });
      break;
    case 'bossDefeat':
      e.osc(o, t, 'sine', 60, 0.8 * g, 0.005, 0.8, { to: 30 });
      e.noiseBurst(o, t, 0.6 * g, 0.004, 0.8, { type: 'lowpass', freq: 3000, to: 200 });
      [0, 4, 7, 12].forEach((st, i) => e.osc(o, t + 0.3 + i * 0.1, 'triangle', 392 * Math.pow(2, st / 12), 0.12 * g, 0.006, 0.6));
      break;
    case 'eventStart':
      e.osc(o, t, 'triangle', 587, 0.12 * g, 0.005, 0.18);
      e.osc(o, t + 0.12, 'triangle', 880, 0.12 * g, 0.005, 0.3);
      e.noiseBurst(o, t, 0.1 * g, 0.01, 0.25, { type: 'bandpass', freq: 3000, q: 0.5 });
      break;
    case 'overdrive':
      e.osc(o, t, 'sawtooth', 110, 0.16 * g, 0.02, 0.5, { to: 440, filter: { type: 'lowpass', freq: 600, to: 4000 } });
      e.osc(o, t, 'sawtooth', 165, 0.1 * g, 0.02, 0.5, { to: 660, filter: { type: 'lowpass', freq: 600, to: 4000 } });
      break;
    case 'focusIn':
      e.noiseBurst(o, t, 0.3 * g, 0.02, 0.4, { type: 'lowpass', freq: 3000, to: 250 });
      e.osc(o, t, 'sine', 330, 0.12 * g, 0.02, 0.4, { to: 110 });
      break;
    case 'focusOut':
      e.noiseBurst(o, t, 0.2 * g, 0.02, 0.25, { type: 'lowpass', freq: 300, to: 3000 });
      break;
    case 'gameOver':
      [7, 3, 0, -5].forEach((st, i) => e.osc(o, t + i * 0.16, 'triangle', 330 * Math.pow(2, st / 12), 0.14 * g, 0.006, 0.4));
      break;
    case 'newRecord':
      [0, 4, 7, 12, 7, 12, 16].forEach((st, i) => e.osc(o, t + i * 0.08, 'triangle', 523 * Math.pow(2, st / 12), 0.12 * g, 0.004, 0.25));
      e.bell(o, t + 0.56, 2093, 0.1 * g, 0.9, [1, 2]);
      break;
    case 'uiTap':
      e.osc(o, t, 'triangle', 660 * p, 0.08 * g, 0.002, 0.05);
      e.noiseBurst(o, t, 0.06 * g, 0.001, 0.02, { type: 'highpass', freq: 4000 });
      break;
    case 'uiBack':
      e.osc(o, t, 'triangle', 440 * p, 0.08 * g, 0.002, 0.06, { to: 330 });
      break;
    case 'uiToggle':
      e.osc(o, t, 'square', 990 * p, 0.04 * g, 0.001, 0.03, { filter: { type: 'lowpass', freq: 3000 } });
      break;
    case 'purchase':
      e.noiseBurst(o, t, 0.15 * g, 0.002, 0.08, { type: 'bandpass', freq: 3500, q: 1 });
      [0, 7, 12].forEach((st, i) => e.osc(o, t + 0.04 + i * 0.06, 'square', 1046 * Math.pow(2, st / 12), 0.05 * g, 0.002, 0.15, { filter: { type: 'lowpass', freq: 4000 } }));
      break;
    case 'denied':
      e.osc(o, t, 'square', 180, 0.06 * g, 0.004, 0.12, { filter: { type: 'lowpass', freq: 900 } });
      e.osc(o, t + 0.1, 'square', 150, 0.06 * g, 0.004, 0.14, { filter: { type: 'lowpass', freq: 900 } });
      break;
    case 'achievement':
      [0, 5, 9, 12].forEach((st, i) => e.bell(o, t + i * 0.08, 880 * Math.pow(2, st / 12), 0.09 * g, 0.5, [1, 2]));
      break;
    case 'levelIn':
      e.noiseBurst(o, t, 0.16 * g, 0.08, 0.2, { type: 'bandpass', freq: 500, to: 2000, q: 1 });
      break;
    case 'tick':
      e.osc(o, t, 'square', 1800, 0.03 * g, 0.001, 0.02, { filter: { type: 'lowpass', freq: 4000 } });
      break;
    case 'timeUp':
      e.osc(o, t, 'sawtooth', 220, 0.12 * g, 0.004, 0.5, { filter: { type: 'lowpass', freq: 1200 } });
      e.osc(o, t, 'sawtooth', 233, 0.12 * g, 0.004, 0.5, { filter: { type: 'lowpass', freq: 1200 } });
      break;
  }
}

export function resetSfxHistory(): void {
  lastPlayed = {};
}
