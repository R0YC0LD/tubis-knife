import { MUSIC_BPM } from '../config/constants';
import { createRng, hashString } from '../core/rng';
import { engine } from './engine';

export type TrackId = 'menu' | 'normal' | 'calm' | 'intense' | 'boss' | 'gold' | 'mystery' | 'zen' | 'rush' | 'gameover' | 'record';

type Layer = 'drums' | 'bass' | 'harmony' | 'lead' | 'sparkle';

interface TrackDef {
  root: number;
  /** One chord per bar, semitones above root. 8 bars, loops cleanly. */
  chords: number[][];
  /** Scale used for melody, semitones above root. */
  scale: number[];
  kick: string;
  snare: string;
  hat: string;
  tom?: string;
  bassStyle: 'root' | 'walk' | 'drive' | 'drone';
  harmony: 'pad' | 'arp' | 'stab' | 'none';
  lead: 'pluck' | 'bell' | 'reed';
  density: number;
  swing: number;
}

const STEP = 60 / MUSIC_BPM / 4;

const TRACKS: Record<TrackId, TrackDef> = {
  menu: {
    root: 146.83,
    chords: [[0, 3, 7], [8, 12, 15], [10, 14, 17], [7, 10, 14], [0, 3, 7], [5, 8, 12], [10, 14, 17], [7, 11, 14]],
    scale: [0, 2, 3, 5, 7, 9, 10],
    kick: 'x.......x.......', snare: '....x.......x..x', hat: '..x...x...x...x.',
    bassStyle: 'root', harmony: 'arp', lead: 'pluck', density: 0.35, swing: 0.12,
  },
  normal: {
    root: 110,
    chords: [[0, 3, 7], [5, 8, 12], [7, 11, 14], [0, 3, 7], [8, 12, 15], [5, 8, 12], [7, 11, 14, 17], [0, 3, 7]],
    scale: [0, 2, 3, 5, 7, 8, 11],
    kick: 'x.......x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.',
    bassStyle: 'walk', harmony: 'stab', lead: 'pluck', density: 0.5, swing: 0.1,
  },
  calm: {
    root: 174.61,
    chords: [[0, 4, 7, 11], [2, 6, 9], [-1, 2, 7, 11], [-3, 0, 4, 7], [0, 4, 7, 11], [2, 6, 9, 14], [4, 7, 11, 14], [2, 6, 9]],
    scale: [0, 2, 4, 6, 7, 9, 11],
    kick: 'x...............', snare: '........x.......', hat: '....x.......x...',
    bassStyle: 'root', harmony: 'pad', lead: 'bell', density: 0.22, swing: 0,
  },
  intense: {
    root: 146.83,
    chords: [[0, 3, 7], [-2, 2, 5], [-4, 0, 3], [-5, -1, 2], [0, 3, 7], [-2, 2, 5], [-4, 0, 3], [-5, -1, 2, 5]],
    scale: [0, 2, 3, 5, 7, 8, 10],
    kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx',
    bassStyle: 'drive', harmony: 'stab', lead: 'reed', density: 0.62, swing: 0,
  },
  boss: {
    root: 73.42,
    chords: [[0, 4, 7], [1, 4, 8], [0, 4, 7], [-2, 1, 5], [0, 4, 7], [1, 4, 8], [-5, -2, 2], [-5, -1, 2, 7]],
    scale: [0, 1, 4, 5, 7, 8, 10],
    kick: 'x..x..x...x..x..', snare: '....x.......x...', hat: '..x...x...x...x.', tom: '..........x.x.xx',
    bassStyle: 'drone', harmony: 'stab', lead: 'reed', density: 0.55, swing: 0,
  },
  gold: {
    root: 196,
    chords: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14], [7, 11, 14, 17]],
    scale: [0, 2, 4, 7, 9],
    kick: 'x.......x.x.....', snare: '....x.......x...', hat: 'x.xxx.xxx.xxx.xx',
    bassStyle: 'walk', harmony: 'arp', lead: 'bell', density: 0.55, swing: 0.16,
  },
  mystery: {
    root: 164.81,
    chords: [[0, 7, 14], [1, 5, 8, 13], [0, 7, 14], [-2, 2, 6, 10], [0, 7, 14], [1, 5, 8, 13], [3, 6, 10], [-1, 3, 6]],
    scale: [0, 2, 4, 6, 8, 10],
    kick: 'x..x............', snare: '................', hat: '........x.......',
    bassStyle: 'drone', harmony: 'pad', lead: 'bell', density: 0.2, swing: 0,
  },
  zen: {
    root: 130.81,
    chords: [[0, 7, 14], [5, 12, 16], [2, 9, 14], [7, 14, 19], [0, 7, 14], [9, 16, 21], [5, 12, 17], [7, 14, 19]],
    scale: [0, 2, 4, 7, 9],
    kick: '................', snare: '................', hat: '........x.......',
    bassStyle: 'drone', harmony: 'pad', lead: 'bell', density: 0.12, swing: 0,
  },
  rush: {
    root: 123.47,
    chords: [[0, 3, 7], [3, 7, 10], [-2, 2, 5], [5, 8, 12], [0, 3, 7], [3, 7, 10], [7, 10, 14], [7, 11, 14, 17]],
    scale: [0, 2, 3, 5, 7, 9, 10],
    kick: 'x.x.x.x.x.x.x.x.', snare: '....x.......x.x.', hat: 'xxxxxxxxxxxxxxxx', tom: '............xxxx',
    bassStyle: 'drive', harmony: 'arp', lead: 'pluck', density: 0.7, swing: 0,
  },
  gameover: {
    root: 110,
    chords: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [7, 11, 14], [0, 3, 7], [-4, 0, 3], [-7, -3, 0], [7, 11, 14]],
    scale: [0, 2, 3, 5, 7, 8, 11],
    kick: '................', snare: '................', hat: '................',
    bassStyle: 'root', harmony: 'pad', lead: 'bell', density: 0.15, swing: 0,
  },
  record: {
    root: 196,
    chords: [[0, 4, 7], [5, 9, 12], [9, 12, 16], [7, 11, 14], [0, 4, 7, 12], [5, 9, 12], [7, 11, 14, 17], [0, 4, 7, 12]],
    scale: [0, 2, 4, 5, 7, 9, 11],
    kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.',
    bassStyle: 'walk', harmony: 'arp', lead: 'bell', density: 0.4, swing: 0.1,
  },
};

interface Channel {
  id: TrackId;
  gain: GainNode;
  layers: Record<Layer, GainNode>;
  dead: boolean;
}

const freqOf = (root: number, semis: number) => root * Math.pow(2, semis / 12);

export class MusicDirector {
  private channels: Channel[] = [];
  private current: TrackId | null = null;
  private timer: number | null = null;
  private nextTime = 0;
  private step = 0;
  private intensity = 0;
  private melodies = new Map<string, (number | null)[]>();

  play(id: TrackId, fade = 1.2): void {
    if (!engine.ready) {
      this.current = id;
      return;
    }
    if (this.current === id && this.channels.some((c) => c.id === id && !c.dead)) return;
    this.current = id;
    const ctx = engine.ctx!;
    const t = ctx.currentTime;
    for (const c of this.channels) {
      if (c.dead) continue;
      c.dead = true;
      c.gain.gain.cancelScheduledValues(t);
      c.gain.gain.setValueAtTime(c.gain.gain.value, t);
      c.gain.gain.linearRampToValueAtTime(0, t + fade);
      const node = c.gain;
      window.setTimeout(() => node.disconnect(), (fade + 0.5) * 1000);
    }
    this.channels = this.channels.filter((c) => !c.dead || c.gain.gain.value > 0.001);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(1, t + fade);
    gain.connect(engine.musicBus);
    const layers = {} as Record<Layer, GainNode>;
    for (const l of ['drums', 'bass', 'harmony', 'lead', 'sparkle'] as Layer[]) {
      layers[l] = ctx.createGain();
      layers[l].connect(gain);
    }
    this.channels.push({ id, gain, layers, dead: false });
    this.applyIntensity();
    this.ensureRunning();
  }

  /** 0 = base groove, 1 = full band. Driven by combo, overdrive and boss phase. */
  setIntensity(v: number): void {
    const next = Math.max(0, Math.min(1, v));
    if (Math.abs(next - this.intensity) < 0.05) return;
    this.intensity = next;
    this.applyIntensity();
  }

  private applyIntensity(): void {
    if (!engine.ctx) return;
    const t = engine.ctx.currentTime;
    for (const c of this.channels) {
      if (c.dead) continue;
      c.layers.drums.gain.setTargetAtTime(0.85 + this.intensity * 0.15, t, 0.4);
      c.layers.bass.gain.setTargetAtTime(0.9, t, 0.4);
      c.layers.harmony.gain.setTargetAtTime(0.7, t, 0.4);
      c.layers.lead.gain.setTargetAtTime(0.35 + this.intensity * 0.65, t, 0.6);
      c.layers.sparkle.gain.setTargetAtTime(this.intensity > 0.45 ? (this.intensity - 0.45) * 1.6 : 0, t, 0.6);
    }
  }

  stop(fade = 0.6): void {
    this.current = null;
    if (!engine.ctx) return;
    const t = engine.ctx.currentTime;
    for (const c of this.channels) {
      c.dead = true;
      c.gain.gain.cancelScheduledValues(t);
      c.gain.gain.setValueAtTime(c.gain.gain.value, t);
      c.gain.gain.linearRampToValueAtTime(0, t + fade);
    }
  }

  /** Call after the audio context unlocks, to start whatever was requested before. */
  resume(): void {
    if (this.current && !this.channels.some((c) => !c.dead)) {
      const id = this.current;
      this.current = null;
      this.play(id, 1.5);
    }
  }

  private ensureRunning(): void {
    if (this.timer !== null) return;
    this.nextTime = engine.now + 0.08;
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  private schedule(): void {
    if (!engine.ready) return;
    const horizon = engine.now + 0.14;
    if (this.nextTime < engine.now - 0.2) this.nextTime = engine.now + 0.05;
    while (this.nextTime < horizon) {
      for (const c of this.channels) if (!c.dead) this.playStep(c, this.step, this.nextTime);
      this.nextTime += STEP;
      this.step++;
    }
    this.channels = this.channels.filter((c) => !c.dead || c.gain.gain.value > 0.001);
  }

  private melody(id: TrackId, bar: number, def: TrackDef): (number | null)[] {
    const key = `${id}:${bar}`;
    const cached = this.melodies.get(key);
    if (cached) return cached;
    const rng = createRng(hashString(key));
    const chord = def.chords[bar];
    const line: (number | null)[] = [];
    let last = chord[0] + 12;
    for (let s = 0; s < 16; s++) {
      const strong = s % 4 === 0;
      const play = strong ? rng.chance(def.density + 0.3) : rng.chance(def.density * 0.6);
      if (!play) {
        line.push(null);
        continue;
      }
      const pool = strong ? chord.map((n) => n + 12) : def.scale.map((n) => n + 12);
      let pick = pool[0];
      let best = Infinity;
      for (const n of pool) {
        const d = Math.abs(n - last) + rng.range(0, 5);
        if (d < best) {
          best = d;
          pick = n;
        }
      }
      last = pick;
      line.push(pick);
    }
    // Bars 4 and 8 answer bar 1: repetition is what makes a loop feel written.
    if (bar === 4 || bar === 7) {
      const first = this.melody(id, 0, def);
      for (let s = 0; s < 8; s++) line[s] = first[s];
    }
    this.melodies.set(key, line);
    return line;
  }

  private playStep(c: Channel, step: number, time: number): void {
    const def = TRACKS[c.id];
    const e = engine;
    const s = step % 16;
    const bar = Math.floor(step / 16) % 8;
    const t = time + (s % 2 === 1 ? def.swing * STEP : 0);
    const chord = def.chords[bar];
    const L = c.layers;

    if (def.kick[s] === 'x') e.osc(L.drums, t, 'sine', 115, 0.7, 0.002, 0.16, { to: 42, glide: 0.12 });
    if (def.snare[s] === 'x') {
      e.noiseBurst(L.drums, t, 0.22, 0.002, 0.14, { type: 'bandpass', freq: 1900, q: 0.7 });
      e.osc(L.drums, t, 'triangle', 190, 0.12, 0.001, 0.06);
    }
    if (def.hat[s] === 'x') e.noiseBurst(L.drums, t, s % 4 === 0 ? 0.07 : 0.045, 0.001, 0.035, { type: 'highpass', freq: 7500 });
    if (def.tom && def.tom[s] === 'x') e.osc(L.drums, t, 'sine', s > 13 ? 82 : 110, 0.45, 0.002, 0.22, { to: 60 });

    const bassNote = (semi: number, len: number, peak = 0.32) =>
      e.osc(L.bass, t, 'triangle', freqOf(def.root, semi - 12), peak, 0.004, len, { filter: { type: 'lowpass', freq: 700 } });
    switch (def.bassStyle) {
      case 'root':
        if (s === 0) bassNote(chord[0], STEP * 7);
        if (s === 8) bassNote(chord[0] + 7, STEP * 6, 0.24);
        break;
      case 'walk':
        if (s % 4 === 0) bassNote([chord[0], chord[1], chord[2], chord[1]][s / 4], STEP * 3.4);
        break;
      case 'drive':
        if (s % 2 === 0) bassNote(chord[0] + (s % 8 === 6 ? 12 : 0), STEP * 1.6, 0.26);
        break;
      case 'drone':
        if (s === 0) {
          e.osc(L.bass, t, 'sawtooth', freqOf(def.root, chord[0] - 12), 0.12, 0.15, STEP * 15, { filter: { type: 'lowpass', freq: 380 } });
          bassNote(chord[0], STEP * 4, 0.3);
        }
        if (s === 10) bassNote(chord[0], STEP * 2, 0.22);
        break;
    }

    switch (def.harmony) {
      case 'pad':
        if (s === 0) {
          for (const n of chord) {
            const f = freqOf(def.root, n);
            e.osc(L.harmony, t, 'sawtooth', f, 0.035, 0.35, STEP * 15, { detune: -6, filter: { type: 'lowpass', freq: 900 } });
            e.osc(L.harmony, t, 'sawtooth', f, 0.035, 0.35, STEP * 15, { detune: 6, filter: { type: 'lowpass', freq: 900 } });
          }
        }
        break;
      case 'arp': {
        const n = chord[[0, 1, 2, 1][Math.floor(s / 2) % 4]] + (s >= 8 ? 12 : 0);
        if (s % 2 === 0) e.osc(L.harmony, t, 'sawtooth', freqOf(def.root, n + 12), 0.05, 0.003, STEP * 1.8, { filter: { type: 'lowpass', freq: 2600, to: 700 } });
        break;
      }
      case 'stab':
        if (s === 2 || s === 6 || s === 10 || s === 14) {
          for (const n of chord) e.osc(L.harmony, t, 'square', freqOf(def.root, n + 12), 0.022, 0.004, STEP * 1.2, { filter: { type: 'lowpass', freq: 1600 } });
        }
        break;
    }

    const note = this.melody(c.id, bar, def)[s];
    if (note !== null && note !== undefined) {
      const f = freqOf(def.root, note + (def.root < 100 ? 12 : 0));
      if (def.lead === 'pluck') {
        e.osc(L.lead, t, 'sawtooth', f, 0.07, 0.003, STEP * 2.6, { filter: { type: 'lowpass', freq: 3400, to: 650 } });
        e.osc(L.lead, t, 'triangle', f * 2, 0.025, 0.003, STEP * 1.6);
      } else if (def.lead === 'bell') {
        e.bell(L.lead, t, f * 2, 0.06, STEP * 6, [1, 2.0, 3.0]);
      } else {
        e.osc(L.lead, t, 'square', f, 0.045, 0.02, STEP * 2.2, { filter: { type: 'lowpass', freq: 1800, q: 2 } });
        e.osc(L.lead, t, 'sawtooth', f, 0.03, 0.02, STEP * 2.2, { detune: 9, filter: { type: 'lowpass', freq: 1500 } });
      }
    }
    // Combo layer: an octave-up countermelody and shaker that only appears when the player is on a roll.
    if (s % 2 === 1) e.noiseBurst(L.sparkle, t, 0.03, 0.002, 0.03, { type: 'bandpass', freq: 9000, q: 1 });
    if (s % 4 === 2) {
      const n = chord[(s / 2 + bar) % chord.length] + 24;
      e.bell(L.sparkle, t, freqOf(def.root, n), 0.035, STEP * 3, [1, 2]);
    }
  }
}

export const music = new MusicDirector();
