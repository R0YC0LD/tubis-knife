/** Shared Web Audio context, buses and the small set of synth voices that both music and effects are built from. */
export class AudioEngine {
  ctx: AudioContext | null = null;
  master!: GainNode;
  musicBus!: GainNode;
  sfxBus!: GainNode;
  private noise!: AudioBuffer;
  private volumes = { master: 0.8, music: 0.6, sfx: 0.9 };
  private suspendedByPage = false;

  get ready(): boolean {
    return !!this.ctx && this.ctx.state === 'running';
  }

  get now(): number {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  /** Must run inside a user gesture: browsers block audio until then. */
  unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor({ latencyHint: 'interactive' });
      const ctx = this.ctx;
      const lowCut = ctx.createBiquadFilter();
      lowCut.type = 'highpass';
      lowCut.frequency.value = 28;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 10;
      comp.ratio.value = 3.2;
      comp.attack.value = 0.003;
      comp.release.value = 0.22;
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -2;
      limiter.knee.value = 0;
      limiter.ratio.value = 20;
      limiter.attack.value = 0.001;
      limiter.release.value = 0.08;
      this.master = ctx.createGain();
      this.musicBus = ctx.createGain();
      this.sfxBus = ctx.createGain();
      this.musicBus.connect(this.master);
      this.sfxBus.connect(this.master);
      this.master.connect(lowCut);
      lowCut.connect(comp);
      comp.connect(limiter);
      limiter.connect(ctx.destination);

      // A short wooden-room reverb on a send, so hits and notes sit in a space instead of in the speaker.
      const reverb = ctx.createConvolver();
      reverb.buffer = this.roomImpulse(1.5);
      const reverbTone = ctx.createBiquadFilter();
      reverbTone.type = 'highpass';
      reverbTone.frequency.value = 240;
      const reverbOut = ctx.createGain();
      reverbOut.gain.value = 0.9;
      reverb.connect(reverbTone);
      reverbTone.connect(reverbOut);
      reverbOut.connect(this.master);
      const sfxSend = ctx.createGain();
      sfxSend.gain.value = 0.16;
      const musicSend = ctx.createGain();
      musicSend.gain.value = 0.24;
      this.sfxBus.connect(sfxSend);
      this.musicBus.connect(musicSend);
      sfxSend.connect(reverb);
      musicSend.connect(reverb);

      const len = ctx.sampleRate * 2;
      this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      let seed = 1234567;
      for (let i = 0; i < len; i++) {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        data[i] = (seed / 0x7fffffff) * 2 - 1;
      }
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended' && !this.suspendedByPage) void this.ctx.resume();
  }

  private roomImpulse(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    let seed = 987654;
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let smooth = 0;
      for (let i = 0; i < len; i++) {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        const white = (seed / 0x7fffffff) * 2 - 1;
        const t = i / len;
        // Highs die faster than lows, like soft furnishings in a tent.
        const k = 0.25 + 0.7 * t;
        smooth += (white - smooth) * (1 - k);
        const early = i < ctx.sampleRate * 0.03 ? 0.6 : 1;
        d[i] = smooth * Math.pow(1 - t, 2.6) * early;
      }
    }
    return buf;
  }

  /** A per-sound stereo position; every layer of one effect connects here. */
  voice(pan: number): AudioNode {
    const ctx = this.ctx!;
    if (!pan || !ctx.createStereoPanner) return this.sfxBus;
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    p.connect(this.sfxBus);
    return p;
  }

  setVolumes(v: { master: number; music: number; sfx: number }): void {
    this.volumes = { ...v };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // Squared so the slider feels even to the ear.
    this.master.gain.setTargetAtTime(this.volumes.master ** 2, t, 0.03);
    this.musicBus.gain.setTargetAtTime(this.volumes.music ** 2 * 0.55, t, 0.03);
    this.sfxBus.gain.setTargetAtTime(this.volumes.sfx ** 2, t, 0.03);
  }

  pageHidden(hidden: boolean): void {
    this.suspendedByPage = hidden;
    if (!this.ctx) return;
    if (hidden) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  env(g: GainNode, t: number, peak: number, attack: number, decay: number): void {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  osc(
    out: AudioNode,
    t: number,
    type: OscillatorType,
    freq: number,
    peak: number,
    attack: number,
    decay: number,
    opts: { to?: number; glide?: number; detune?: number; filter?: { type: BiquadFilterType; freq: number; q?: number; to?: number } } = {},
  ): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (opts.detune) o.detune.value = opts.detune;
    if (opts.to) o.frequency.exponentialRampToValueAtTime(Math.max(1, opts.to), t + (opts.glide ?? decay));
    let node: AudioNode = o;
    if (!opts.filter && (type === 'square' || type === 'sawtooth')) {
      // Raw square and saw waves alias and sound harsh on phone speakers.
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = Math.min(9000, freq * 9);
      o.connect(f);
      node = f;
    } else if (opts.filter) {
      const f = ctx.createBiquadFilter();
      f.type = opts.filter.type;
      f.frequency.setValueAtTime(opts.filter.freq, t);
      if (opts.filter.to) f.frequency.exponentialRampToValueAtTime(opts.filter.to, t + attack + decay);
      f.Q.value = opts.filter.q ?? 0.7;
      o.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(out);
    this.env(g, t, peak, attack, decay);
    o.start(t);
    o.stop(t + attack + decay + 0.05);
  }

  noiseBurst(
    out: AudioNode,
    t: number,
    peak: number,
    attack: number,
    decay: number,
    filter: { type: BiquadFilterType; freq: number; q?: number; to?: number },
    rate = 1,
  ): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = rate;
    const f = ctx.createBiquadFilter();
    f.type = filter.type;
    f.frequency.setValueAtTime(filter.freq, t);
    if (filter.to) f.frequency.exponentialRampToValueAtTime(filter.to, t + attack + decay);
    f.Q.value = filter.q ?? 0.8;
    const g = ctx.createGain();
    src.connect(f);
    f.connect(g);
    g.connect(out);
    this.env(g, t, peak, attack, decay);
    const offset = Math.random() * 1.7;
    src.start(t, offset);
    src.stop(t + attack + decay + 0.05);
  }

  /** Struck metal or glass: a few inharmonic partials decaying at different rates. */
  bell(out: AudioNode, t: number, freq: number, peak: number, decay: number, partials: number[] = [1, 2.76, 5.4]): void {
    partials.forEach((ratio, i) => {
      this.osc(out, t, 'sine', freq * ratio, peak / (1 + i * 1.6), 0.002, decay / (1 + i * 0.7));
    });
  }
}

export const engine = new AudioEngine();
