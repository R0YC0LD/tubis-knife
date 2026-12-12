import Phaser from 'phaser';
import { engine } from '../audio/engine';
import { music, type TrackId } from '../audio/music';
import { breakSfx, hitSfx, playSfx } from '../audio/sfx';
import { KNIFE_LENGTH, KNIFE_SPEED, SIM_DT, TARGET_X, TARGET_Y, VIEW_H, VIEW_W } from '../config/constants';
import { MODES, type ModeId, type ModeRules } from '../config/modes';
import { applyFrameAspect, viewExtra } from '../config/viewport';
import { bus, saves, settings, todayKey, vibrate, type StartRequest } from '../core/app';
import { createRng, hashString } from '../core/rng';
import { BOSS_BY_ID } from '../data/bosses';
import { EVENT_BY_ID } from '../data/events';
import { KNIFE_BY_ID } from '../data/knives';
import { MATERIALS, MATERIAL_BY_ID } from '../data/materials';
import { TargetView } from '../entities/targetView';
import { KNIFE_TEX_H, KNIFE_TIP_Y } from '../effects/knifeArt';
import { paintBackground } from '../effects/sceneryArt';
import { TextureCache } from '../effects/textures';
import { GameDirector, type PracticeSetup } from '../generation/director';
import { t, tl } from '../localization/i18n';
import { LevelSim, blockerOffset, type SimEvent } from '../physics/sim';
import type { LevelSpec, MusicMood } from '../physics/types';
import { commitRun } from '../systems/progress';
import { PerformanceManager } from '../systems/performance';
import { RunState, type Popup } from '../systems/run';
import { Hud, txt } from '../ui/hud';

type Mode = 'menu' | 'intro' | 'playing' | 'clearing' | 'failed' | 'paused' | 'over';

interface Debris {
  obj: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  va: number;
  life: number;
  max: number;
}

const MOOD_TRACK: Record<MusicMood, TrackId> = {
  normal: 'normal', calm: 'calm', intense: 'intense', boss: 'boss', gold: 'gold', mystery: 'mystery',
};

const LEVELS_BACK_ON_MISS = 3;
const PARTICLE_COUNT = { hit: 11, break: 52 };

export class PlayScene extends Phaser.Scene {
  private tex!: TextureCache;
  private perf!: PerformanceManager;
  private hud!: Hud;
  private hudCam!: Phaser.Cameras.Scene2D.Camera;
  private world!: Phaser.GameObjects.Container;
  private bgLayer!: Phaser.GameObjects.Container;
  private midLayer!: Phaser.GameObjects.Container;
  private targetLayer!: Phaser.GameObjects.Container;
  private flyLayer!: Phaser.GameObjects.Container;
  private fxLayer!: Phaser.GameObjects.Container;
  private popLayer!: Phaser.GameObjects.Container;
  private bg?: Phaser.GameObjects.Image;
  private bgKey = '';
  private dark!: Phaser.GameObjects.Rectangle;
  private blockersG!: Phaser.GameObjects.Graphics;
  private trailG!: Phaser.GameObjects.Graphics;
  private banner!: Phaser.GameObjects.Container;
  private bannerTitle!: Phaser.GameObjects.Text;
  private bannerSub!: Phaser.GameObjects.Text;

  private state: Mode = 'menu';
  private rules: ModeRules = MODES.endless;
  private modeId: ModeId = 'endless';
  private run?: RunState;
  private director?: GameDirector;
  private spec?: LevelSpec;
  /** Levels already built this run with the score and coins at their start, so a miss can step back. */
  private levelLog = new Map<number, { spec: LevelSpec; score: number; coins: number }>();
  private sim?: LevelSim;
  private target?: TargetView;
  private flying = new Map<number, Phaser.GameObjects.Image>();
  private ready?: Phaser.GameObjects.Image;
  private debris: Debris[] = [];
  private rings: Phaser.GameObjects.Graphics[] = [];
  private streakGfx?: Phaser.GameObjects.Graphics;
  private emitters = new Map<string, Phaser.GameObjects.Particles.ParticleEmitter>();
  private popups: Phaser.GameObjects.Text[] = [];
  private simTarget = 0;
  private lastPerf = 0;
  private pending: number[] = [];
  private hitStop = 0;
  private timeLeft?: number;
  private runStart = 0;
  private renderScale = 1;
  private extra = -1;
  private particleScale = 1;
  private knifeId = 'booth';
  private suffix = 0;
  private dailyKey?: string;
  private lastTick = 0;

  constructor() {
    super('play');
  }

  create(): void {
    this.tex = new TextureCache(this);
    this.perf = new PerformanceManager(() => this.applyQuality());
    this.world = this.add.container(0, 0);
    this.bgLayer = this.add.container(0, 0);
    this.midLayer = this.add.container(0, 0);
    this.targetLayer = this.add.container(0, 0);
    this.flyLayer = this.add.container(0, 0);
    this.fxLayer = this.add.container(0, 0);
    this.popLayer = this.add.container(0, 0);
    this.world.add([this.bgLayer, this.midLayer, this.targetLayer, this.flyLayer, this.fxLayer, this.popLayer]);
    this.dark = this.add.rectangle(VIEW_W / 2, VIEW_H / 2, VIEW_W, VIEW_H, 0x05070a, 0);
    this.bgLayer.add(this.dark);
    this.blockersG = this.add.graphics();
    this.trailG = this.add.graphics();
    this.midLayer.add(this.blockersG);
    this.flyLayer.add(this.trailG);

    this.hud = new Hud(this, this.tex);
    this.banner = this.add.container(VIEW_W / 2, 760).setAlpha(0);
    this.bannerTitle = txt(this, 0, 0, '', 46, { display: true, align: 'center' });
    this.bannerSub = txt(this, 0, 46, '', 24, { align: 'center', color: '#E9B949' });
    this.banner.add([this.bannerTitle, this.bannerSub]);
    this.hud.root.add(this.banner);

    this.hudCam = this.cameras.add(0, 0, this.scale.width, this.scale.height);
    this.cameras.main.ignore(this.hud.root);
    this.hudCam.ignore(this.world);
    this.applyQuality();

    this.hud.pauseZone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
      if (this.state === 'playing' || this.state === 'intro') this.pause();
    });
    this.hud.focusZone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
      this.useFocus();
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const ev = p.event as PointerEvent | TouchEvent | undefined;
      this.requestThrow(ev?.timeStamp ?? performance.now());
    });
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Space') {
        e.preventDefault();
        this.requestThrow(e.timeStamp);
      } else if (e.code === 'KeyF') this.useFocus();
      else if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.state === 'playing' || this.state === 'intro') this.pause();
        else if (this.state === 'paused') bus.emit('run:resume');
      }
    });

    bus.on('run:start', (req: StartRequest) => this.startRun(req));
    bus.on('run:resume', () => this.resume());
    bus.on('run:quit', () => this.quitToMenu());
    bus.on('run:restart', () => this.restartRun());
    bus.on('settings:changed', () => this.applyQuality());
    bus.on('knife:equipped', () => this.refreshKnife());
    bus.on('fps:changed', () => this.applyFps());
    document.addEventListener('visibilitychange', () => {
      engine.pageHidden(document.hidden);
      if (document.hidden && (this.state === 'playing' || this.state === 'intro')) this.pause();
      this.lastPerf = performance.now();
    });
    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        this.applyQuality();
        this.scale.refresh();
      }, 150);
    });
    window.addEventListener('blur', () => {
      if (this.state === 'playing') this.pause();
    });

    this.applyFps();
    this.refreshKnife();
    this.showMenu();
    this.game.events.emit('ready');
  }

  // ---------- quality, frame rate ----------

  private applyQuality(): void {
    const s = settings();
    const prof = this.perf.profile(s.quality);
    this.particleScale = prof.particles * (s.effects === 'reduced' ? 0.4 : 1);
    const rs = Math.round(prof.renderScale * 4) / 4;
    const extra = viewExtra();
    if (rs === this.renderScale && extra === this.extra && this.scale.width === Math.round(VIEW_W * rs)) return;
    this.renderScale = rs;
    this.extra = extra;
    applyFrameAspect(extra);
    this.scale.setGameSize(Math.round(VIEW_W * rs), Math.round((VIEW_H + extra) * rs));
    this.hud.layout(extra);
    this.dark.setSize(VIEW_W, VIEW_H + extra * 2).setPosition(VIEW_W / 2, VIEW_H / 2);
    for (const cam of [this.cameras.main, this.hudCam]) {
      cam.setSize(this.scale.width, this.scale.height);
      cam.setZoom(rs);
      cam.centerOn(VIEW_W / 2, VIEW_H / 2);
    }
    this.tex.setScale(rs);
    this.hud.setKnife(this.knifeId);
    this.bgKey = '';
    if (this.spec) this.paintBg(this.spec.env, !!(this.spec.eventId === 'eclipse'));
    if (this.target && this.sim) this.rebuildTarget();
    else if (this.state === 'menu') this.showMenu();
  }

  private applyFps(): void {
    const cap = settings().fps;
    this.game.loop.setFPSLimit(cap || 0);
  }

  private refreshKnife(): void {
    this.knifeId = saves.profile.equipped;
    this.hud.setKnife(this.knifeId);
    if (this.ready) this.ready.setTexture(this.tex.knife(this.knifeId));
  }

  // ---------- menu demo ----------

  private showMenu(): void {
    this.state = 'menu';
    this.clearLevel();
    this.hud.setVisible(false);
    const seen = saves.profile.materialsSeen;
    const pool = MATERIALS.filter((m) => seen.includes(m.id) || m.unlock <= 1);
    const rng = createRng((Date.now() / 1000) | 0);
    const material = rng.pick(pool);
    const spec: LevelSpec = {
      index: 0, seed: rng.int(1, 1e9), materialId: material.id, radius: 135, difficulty: 1, rest: true,
      mechanics: [], gravity: false, music: 'calm', env: material.env,
      phases: [{
        knives: 0, rotation: { behavior: 'sine', speed: 0.9, dir: 1, period: 6 }, plates: [], items: [], blockers: [],
        prestuck: [0.3, 1.9, 3.3, 4.6],
      }],
    };
    this.spec = spec;
    this.sim = new LevelSim(spec);
    this.paintBg(spec.env, false);
    this.rebuildTarget();
    this.simTarget = this.sim.realTime;
    music.play('menu');
  }

  // ---------- run lifecycle ----------

  private startRun(req: StartRequest): void {
    this.modeId = req.mode;
    this.rules = MODES[req.mode];
    const p = saves.profile;
    let seed = (crypto.getRandomValues(new Uint32Array(1))[0] >>> 0) || 1;
    let level = 1;
    this.dailyKey = undefined;
    if (req.mode === 'daily') {
      this.dailyKey = todayKey();
      seed = hashString(`tubis-daily-${this.dailyKey}`);
    }
    const resume = req.continueRun && p.activeRun && p.activeRun.mode === req.mode ? p.activeRun : undefined;
    if (resume) {
      seed = resume.seed;
      level = resume.level;
    }
    this.director = new GameDirector(seed, this.rules, req.practice as PracticeSetup | undefined);
    this.levelLog.clear();
    this.run = new RunState(this.rules, seed);
    if (resume) {
      this.run.score = resume.score;
      this.run.coins = resume.coins;
      this.run.coinsBanked = resume.coins;
      this.run.focusCharges = resume.focusCharges;
      this.run.bestCombo = resume.bestCombo;
      this.run.perfects = resume.perfects;
      for (let n = 1; n < level; n++) this.director.build(n);
    }
    this.runStart = performance.now();
    this.hud.setVisible(true);
    if (!p.seenTutorial) this.hud.showHint(`${t('tapToThrow')}\n${t('focusHint')}`);
    this.startLevel(level);
  }

  private restartRun(): void {
    if (this.run && this.spec && this.state !== 'over') {
      this.startLevel(this.spec.index, true);
      return;
    }
    bus.emit('run:start', { mode: this.modeId, practice: this.director?.practice });
  }

  private startLevel(n: number, retry = false, title = t('tryAgain')): void {
    const run = this.run!;
    const logged = this.levelLog.get(n);
    const spec = logged ? logged.spec : this.director!.build(n);
    this.spec = spec;
    if (retry && logged) run.rewindTo(logged.score, logged.coins);
    run.startLevel(spec);
    if (!logged) this.levelLog.set(n, { spec, score: run.score, coins: run.coins });
    if (this.modeId !== 'practice') {
      saves.profile.activeRun = {
        mode: this.modeId, seed: run.seed, level: n, score: run.score, coins: run.coins, focusCharges: run.focusCharges,
        bestCombo: run.bestCombo, perfects: run.perfects, savedAt: new Date().toISOString(),
      };
      saves.save();
    }
    const frenzy = spec.eventId === 'frenzy';
    this.sim = new LevelSim(spec, { forgiving: this.rules.forgiving, throwCooldown: frenzy ? 0.04 : this.rules.throwCooldown });
    this.simTarget = this.sim.realTime;
    this.lastPerf = performance.now();
    this.pending = [];
    this.timeLeft = spec.timeLimit;
    this.paintBg(spec.env, spec.eventId === 'eclipse');
    this.clearLevel();
    this.rebuildTarget();
    this.spawnReady(true);

    const root = this.target!.root;
    root.setScale(0.55).setAlpha(0);
    root.y -= 60;
    this.tweens.add({ targets: root, scale: 1, alpha: 1, y: root.y + 60, duration: 260, ease: 'Back.easeOut' });
    this.state = 'intro';
    this.time.delayedCall(200, () => {
      if (this.state === 'intro') {
        this.state = 'playing';
        this.lastPerf = performance.now();
      }
    });

    const event = spec.eventId ? EVENT_BY_ID[spec.eventId] : undefined;
    if (retry) {
      this.showBanner(title, `${t('level')} ${spec.index}`);
      playSfx('levelIn');
    } else if (spec.bossId) {
      this.showBanner(tl(BOSS_BY_ID[spec.bossId].name), t('bossIncoming').toUpperCase());
      playSfx('bossIntro');
      vibrate([20, 40, 20]);
    } else if (event && (!run.eventsCompleted.includes(event.id) || event.span === 1)) {
      this.showBanner(tl(event.name), tl(event.blurb));
      playSfx('eventStart');
    } else if (spec.novelty) {
      this.showBanner(tl(MATERIAL_BY_ID[spec.materialId].name), t('newCombo'));
      playSfx('levelIn');
    } else if (spec.rest) {
      this.showBanner(t('restLevel'), '');
      playSfx('levelIn');
    } else playSfx('levelIn');
    const fast = this.modeId === 'speed' || spec.eventId === 'frenzy' || spec.eventId === 'rhythmRush';
    const track = spec.bossId || spec.music === 'gold' || spec.music === 'mystery' ? MOOD_TRACK[spec.music] : this.modeId === 'zen' ? 'zen' : fast ? 'rush' : MOOD_TRACK[spec.music];
    music.play(track);
    this.updateMusicIntensity();
  }

  private rebuildTarget(): void {
    const sim = this.sim!;
    const spec = this.spec!;
    this.target?.destroy();
    this.suffix = (this.suffix + 1) % 2;
    this.target = new TargetView(this, this.tex, spec, sim.layout.targetY + (this.state === 'menu' ? 90 : 0), this.knifeId, String(this.suffix));
    this.targetLayer.add(this.target.root);
    this.target.setPhase(sim.phase, sim.plates, sim.items, sim.stuck);
    if (sim.time > 0 && this.target.mysteryHidden && sim.stuck.some((s) => !s.pre)) this.target.hit(true);
  }

  private clearLevel(): void {
    for (const img of this.flying.values()) img.destroy();
    this.flying.clear();
    this.ready?.destroy();
    this.ready = undefined;
    this.blockersG.clear();
    this.trailG.clear();
  }

  private paintBg(env: string, eclipse: boolean): void {
    const key = `${env}@${this.renderScale}@${this.extra}`;
    if (key !== this.bgKey) {
      this.bgKey = key;
      const tk = this.tex.replace('bg', (c) => paintBackground(c, env, this.renderScale, hashString(env), this.extra));
      if (this.bg) this.bg.setTexture(tk);
      else {
        this.bg = this.add.image(VIEW_W / 2, VIEW_H / 2, tk);
        this.bgLayer.addAt(this.bg, 0);
      }
      this.bg.setScale(1 / this.renderScale);
    }
    this.tweens.add({ targets: this.dark, fillAlpha: eclipse ? 0.62 : 0, duration: 400 });
  }

  private spawnReady(instant = false): void {
    const sim = this.sim!;
    if (sim.toThrow <= 0) {
      this.ready?.destroy();
      this.ready = undefined;
      return;
    }
    const { launchY, direction } = sim.layout;
    if (!this.ready) {
      this.ready = this.add.image(TARGET_X, launchY, this.tex.knife(this.knifeId)).setOrigin(0.5, KNIFE_TIP_Y / KNIFE_TEX_H).setScale(1 / this.tex.scale);
      this.flyLayer.add(this.ready);
    }
    this.ready.setTexture(this.tex.knife(this.knifeId)).setRotation(direction > 0 ? Math.PI : 0).setAlpha(1);
    const restY = launchY;
    if (instant) this.ready.setPosition(TARGET_X, restY);
    else {
      this.ready.setPosition(TARGET_X, restY - direction * 70).setAlpha(0.2);
      this.tweens.add({ targets: this.ready, y: restY, alpha: 1, duration: 90, ease: 'Quad.easeOut' });
    }
  }

  private showBanner(title: string, sub: string): void {
    this.bannerTitle.setText(title);
    this.bannerSub.setText(sub);
    this.tweens.killTweensOf(this.banner);
    this.banner.setAlpha(0).setY(790);
    this.tweens.chain({
      targets: this.banner,
      tweens: [
        { alpha: 1, y: 760, duration: 220, ease: 'Cubic.easeOut' },
        { alpha: 1, duration: 650 },
        { alpha: 0, y: 740, duration: 260, ease: 'Cubic.easeIn' },
      ],
    });
  }

  // ---------- input ----------

  private requestThrow(timeStamp: number): void {
    if (this.state !== 'playing' || !this.sim) return;
    const ts = Math.min(timeStamp, performance.now());
    const t = this.simTarget + Math.max(0, (ts - this.lastPerf) / 1000);
    this.pending.push(t);
    if (!saves.profile.seenTutorial) {
      saves.profile.seenTutorial = true;
      this.hud.hideHint();
    }
  }

  private useFocus(): void {
    if (this.state !== 'playing' || !this.sim || !this.run) return;
    if (this.run.focusCharges <= 0 || this.sim.focusLeft > 0) return;
    if (this.sim.startFocus()) {
      if (this.rules.focusCharges < 90) this.run.focusCharges--;
      this.run.focusUsed++;
      playSfx('focusIn');
      this.cameras.main.flash(120, 233, 185, 73, false);
    }
  }

  private pause(): void {
    if (!this.run) return;
    this.state = 'paused';
    music.setIntensity(0);
    bus.emit('run:pause');
  }

  private resume(): void {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.lastPerf = performance.now();
    this.updateMusicIntensity();
  }

  private quitToMenu(): void {
    if (this.run && this.state === 'over') {
      saves.profile.activeRun = undefined;
      saves.save();
    } else if (this.run) {
      // Records count what was banked at the start of this level; Continue replays the level from there.
      const checkpoint = saves.profile.activeRun;
      this.run.rewindLevel();
      commitRun(saves.profile, this.run, this.modeId, (performance.now() - this.runStart) / 1000, this.dailyKey);
      if (checkpoint) saves.profile.activeRun = checkpoint;
      saves.save();
    }
    this.run = undefined;
    this.director = undefined;
    this.showMenu();
  }

  // ---------- frame ----------

  update(_time: number, delta: number): void {
    const now = performance.now();
    const s = settings();
    this.perf.frame(delta, s.quality === 'auto', s.fps ? 1000 / s.fps : 0);
    if (s.devStats) {
      const r = this.game.renderer as unknown as { drawCount?: number };
      this.hud.setDev(`${this.perf.fps.toFixed(0)} fps  ${this.perf.frameMs.toFixed(2)} ms  ~${this.perf.refreshHz} Hz\nscale ${this.renderScale}  objects ${this.children.length + this.world.length}${r.drawCount !== undefined ? `  draws ${r.drawCount}` : ''}`);
      if (this.state === 'menu') this.hud.root.setVisible(true);
    } else this.hud.setDev(null);

    const dt = Math.min(delta / 1000, 0.1);
    const sim = this.sim;
    if (!sim) return;

    if (this.state === 'menu') {
      this.simTarget += dt;
      sim.advanceTo(this.simTarget);
    } else if (this.state === 'playing' || this.state === 'intro') {
      if (this.hitStop > 0) {
        this.hitStop -= dt;
      } else if (this.state === 'playing') {
        const target = this.simTarget + dt;
        const throws = this.pending.filter((t) => t <= target).sort((a, b) => a - b);
        this.pending = this.pending.filter((t) => t > target);
        sim.advanceTo(target, throws.map((t) => Math.max(t, sim.realTime)));
        this.simTarget = target;
        this.run!.tick(dt * sim.worldScale);
        if (this.timeLeft !== undefined) {
          this.timeLeft -= dt;
          if (this.timeLeft < 3 && Math.ceil(this.timeLeft) !== this.lastTick) {
            this.lastTick = Math.ceil(this.timeLeft);
            playSfx('tick');
          }
          if (this.timeLeft <= 0 && sim.status === 'playing') {
            sim.status = 'failed';
            playSfx('timeUp');
            this.showBanner(t('timeUp'), '');
            this.onFail(null);
          }
        }
        this.handleEvents(sim.drainEvents());
        if (sim.focusLeft <= 0 && this.wasFocus) playSfx('focusOut');
        this.wasFocus = sim.focusLeft > 0;
      }
    }
    this.lastPerf = now;
    this.render(dt);
  }

  private wasFocus = false;

  private render(dt: number): void {
    const sim = this.sim!;
    const target = this.target;
    const extra = (this.state === 'playing' ? sim.alpha(this.simTarget) : 0) * SIM_DT * sim.worldScale;
    if (target && this.state !== 'clearing') {
      const angle = sim.rot.angle + sim.rot.omega * extra;
      const ring = sim.ring ? sim.ring.angle + sim.ring.omega * extra : 0;
      target.setAngles(angle, ring, sim.time, sim.rot.telegraph(), sim.plates);
    }
    const { launchY, direction } = sim.layout;
    this.trailG.clear();
    const od = this.run && this.run.overdriveLeft > 0;
    const def = KNIFE_BY_ID[this.knifeId];
    for (const k of sim.flying) {
      const img = this.flying.get(k.id);
      if (!img) continue;
      const y = launchY + direction * (k.s + KNIFE_SPEED * extra);
      img.y = y;
      const trailColor = od ? 0xe87339 : def?.trail ? Phaser.Display.Color.HexStringToColor(def.trail).color : 0xf4e6c9;
      const tail = y - direction * KNIFE_LENGTH;
      for (let i = 0; i < 4; i++) {
        this.trailG.fillStyle(trailColor, (od || def?.trail ? 0.32 : 0.16) * (1 - i / 4));
        const w = 10 - i * 2;
        this.trailG.fillRect(TARGET_X - w / 2, tail - direction * i * 26, w, -direction * 26);
      }
    }
    this.drawBlockers(sim);
    this.updateDebris(dt);
    if (this.run && this.spec && this.state !== 'menu') this.updateHud();
  }

  private drawBlockers(sim: LevelSim): void {
    const g = this.blockersG;
    g.clear();
    const blockers = sim.phase.blockers;
    if (!blockers.length || this.state === 'clearing') return;
    const { launchY, direction, distance } = sim.layout;
    for (const b of blockers) {
      const y = launchY + direction * b.at * distance;
      const x = TARGET_X + blockerOffset(b, sim.time);
      g.lineStyle(3, 0xf4e6c9, 0.18);
      g.lineBetween(TARGET_X - b.amp - 30, y, TARGET_X + b.amp + 30, y);
      g.fillStyle(0x101923, 1);
      g.fillRoundedRect(x - b.halfWidth - 3, y - 17, b.halfWidth * 2 + 6, 34, 9);
      g.fillStyle(0x8e2f22, 1);
      g.fillRoundedRect(x - b.halfWidth, y - 14, b.halfWidth * 2, 28, 7);
      g.fillStyle(0xf4e6c9, 1);
      for (let i = -1; i <= 1; i++) g.fillRect(x + i * b.halfWidth * 0.55 - 3, y - 14, 6, 28);
      g.fillStyle(0xffffff, 0.25);
      g.fillRect(x - b.halfWidth + 3, y - 12, b.halfWidth * 2 - 6, 5);
    }
  }

  private updateHud(): void {
    const run = this.run!;
    const sim = this.sim!;
    const spec = this.spec!;
    const total = sim.phase.knives;
    this.hud.update({
      score: run.score,
      coins: run.coins,
      level: spec.index,
      combo: run.combo,
      multiplier: run.multiplier,
      comboFrac: Math.max(0, run.comboTimer / 1.7),
      knivesLeft: sim.toThrow + (this.state === 'playing' ? 0 : 0),
      knivesTotal: total,
      focusCharges: run.focusCharges,
      focusMax: this.rules.focusCharges,
      focusActive: sim.focusLeft > 0,
      overdrive: run.overdrive,
      overdriveActive: run.overdriveLeft > 0,
      timeFrac: spec.timeLimit && this.timeLeft !== undefined ? Math.max(0, this.timeLeft / spec.timeLimit) : undefined,
      bossName: spec.bossId ? tl(BOSS_BY_ID[spec.bossId].name) : undefined,
      phase: spec.bossId ? [sim.phaseIndex + 1, spec.phases.length] : undefined,
    });
  }

  private updateMusicIntensity(): void {
    if (!this.run || !this.sim || !this.spec) return;
    const combo = Math.min(1, this.run.combo / 20);
    const boss = this.spec.bossId ? this.sim.phaseIndex / Math.max(1, this.spec.phases.length - 1) : 0;
    music.setIntensity(Math.max(combo, boss * 0.8, this.run.overdriveLeft > 0 ? 1 : 0));
  }

  // ---------- events ----------

  private impactPoint(): { x: number; y: number } {
    const sim = this.sim!;
    return { x: TARGET_X, y: sim.layout.impactY };
  }

  private handleEvents(events: SimEvent[]): void {
    const run = this.run!;
    const spec = this.spec!;
    const sim = this.sim!;
    const material = MATERIAL_BY_ID[spec.materialId];
    for (const ev of events) {
      const popups = run.onEvent(ev, spec);
      switch (ev.type) {
        case 'throw': {
          const img = this.ready ?? this.add.image(TARGET_X, sim.layout.launchY, this.tex.knife(this.knifeId)).setOrigin(0.5, KNIFE_TIP_Y / KNIFE_TEX_H).setScale(1 / this.tex.scale);
          this.tweens.killTweensOf(img);
          img.setAlpha(1).setY(sim.layout.launchY);
          if (!img.parentContainer) this.flyLayer.add(img);
          this.flying.set(ev.id, img);
          this.ready = undefined;
          this.streak(TARGET_X, sim.layout.launchY, sim.layout.impactY);
          this.spawnReady();
          const def = KNIFE_BY_ID[this.knifeId];
          playSfx(def && def.trail ? 'throwRare' : 'throw', { pitch: def?.pitch ?? 1 });
          break;
        }
        case 'stick': {
          const img = this.flying.get(ev.id);
          img?.destroy();
          this.flying.delete(ev.id);
          this.target?.addStuck(ev.id, ev.angle, false);
          this.target?.hit(sim.layout.direction < 0);
          const p = this.impactPoint();
          this.burst(material.particle, material.colors, p.x, p.y, PARTICLE_COUNT.hit, sim.layout.direction < 0 ? -90 : 90, 70);
          this.burst('puff', ['#F4E6C9', material.colors[2] ?? '#F4E6C9', '#F4E6C9'], p.x, p.y, 4, sim.layout.direction < 0 ? 90 : -90, 160);
          this.ring(p.x, p.y, ev.perfect ? 0xe9b949 : 0xf4e6c9, ev.perfect ? 1.5 : 0.9, ev.perfect ? 5 : 3);
          if (ev.perfect) this.ring(p.x, p.y, 0xf4e6c9, 2.1, 2);
          playSfx(hitSfx(material.hit), { pitch: 1 + Math.min(run.combo, 30) * 0.004 });
          if (run.combo >= 3) playSfx('combo', { step: run.combo - 3, gain: 0.7 });
          if (ev.perfect) playSfx('perfect');
          if (ev.critical) playSfx('critical');
          if (ev.gate) playSfx('gate');
          vibrate(8);
          this.updateMusicIntensity();
          break;
        }
        case 'item': {
          const idx = sim.items.findIndex((it) => !it.alive && it.angle === ev.angle);
          const pos = idx >= 0 ? this.target?.collectItem(idx) : null;
          const sfx = ev.kind === 'jackpot' ? 'jackpot' : ev.kind === 'treasure' ? 'treasure' : ev.kind === 'gem' ? 'gem' : ev.kind === 'shard' ? 'shard' : 'coin';
          playSfx(sfx, { pitch: 1 + ev.chain * 0.05 });
          if (pos) {
            const col: [string, string, string, string] = ev.kind === 'fruit' ? ['#E87339', '#B5401E', '#FFC48A', '#4D9F89'] : ['#E9B949', '#9C7020', '#FFE29A', '#F4E6C9'];
            this.burst(ev.kind === 'fruit' ? 'juice' : 'star', col, pos.x, pos.y, 10, 0, 360);
          }
          break;
        }
        case 'shatter': {
          const released = new Set(ev.released);
          const imgs = this.target?.detachStuck((a) => released.has(a)) ?? [];
          for (const img of imgs) this.addDebris(img, 0.9);
          const p = this.impactPoint();
          this.burst('shard', material.colors, p.x, p.y, 14, sim.layout.direction < 0 ? -90 : 90, 120);
          playSfx('shatterPlate');
          break;
        }
        case 'phase': {
          this.hitStop = 0.08;
          const imgs = this.target?.detachStuck() ?? [];
          for (const img of imgs) this.addDebris(img, 1);
          this.target?.setPhase(sim.phase, sim.plates, sim.items, sim.stuck);
          playSfx('phaseBreak');
          this.shake(180, 0.008);
          this.burst(material.particle, material.colors, TARGET_X, sim.layout.targetY, PARTICLE_COUNT.break, 0, 360);
          this.updateMusicIntensity();
          vibrate([15, 30, 25]);
          break;
        }
        case 'bounce': {
          const img = this.flying.get(ev.id);
          this.flying.delete(ev.id);
          if (img) this.addDebris(img, 0.7, true);
          playSfx(ev.reason === 'knife' ? 'clash' : ev.reason === 'armor' ? 'armorBounce' : ev.reason === 'ring' ? 'ringBounce' : ev.reason === 'blocker' ? 'blockerBounce' : 'phaseBounce');
          this.spawnReady();
          break;
        }
        case 'fail':
          this.onFail(ev);
          break;
        case 'cleared':
          this.onCleared();
          break;
      }
      for (const p of popups) this.popup(p);
    }
  }

  private onFail(ev: Extract<SimEvent, { type: 'fail' }> | null): void {
    const sim = this.sim!;
    const endsRun = this.modeId === 'hardcore';
    this.state = 'failed';
    if (endsRun) {
      saves.profile.activeRun = undefined;
      saves.save();
    }
    if (ev) {
      const img = this.flying.get(ev.id);
      this.flying.delete(ev.id);
      if (img) this.addDebris(img, 1.1, true);
      const y = sim.layout.launchY + sim.layout.direction * ev.s;
      this.burst('spark', ['#F4E6C9', '#E9B949', '#FFFFFF', '#E87339'], TARGET_X, y, 18, sim.layout.direction < 0 ? 90 : -90, 140);
      playSfx(ev.reason === 'knife' ? 'clash' : ev.reason === 'armor' ? 'armorBounce' : ev.reason === 'ring' ? 'ringBounce' : ev.reason === 'blocker' ? 'blockerBounce' : 'phaseBounce');
    }
    for (const img of this.flying.values()) this.addDebris(img, 1, true);
    this.flying.clear();
    this.shake(260, 0.012);
    vibrate([40, 50, 80]);
    this.cameras.main.flash(160, 142, 47, 34, false);
    music.setIntensity(0);
    if (endsRun) this.time.delayedCall(780, () => this.finishRun(true));
    else this.time.delayedCall(950, () => {
      if (this.state !== 'failed' || !this.spec) return;
      const first = Math.min(...this.levelLog.keys());
      const target = Math.max(first, this.spec.index - LEVELS_BACK_ON_MISS);
      this.startLevel(target, true, target < this.spec.index ? t('retryLevel') : t('tryAgain'));
    });
  }

  private finishRun(emit: boolean): void {
    const run = this.run;
    if (!run) return;
    const summary = commitRun(saves.profile, run, this.modeId, (performance.now() - this.runStart) / 1000, this.dailyKey);
    saves.save();
    this.state = 'over';
    if (emit) {
      music.play(summary.newRecord ? 'record' : 'gameover', 1.5);
      if (summary.newRecord) playSfx('newRecord');
      else playSfx('gameOver');
      bus.emit('run:over', summary);
    }
  }

  private onCleared(): void {
    const run = this.run!;
    const spec = this.spec!;
    this.state = 'clearing';
    const coins = run.onCleared(spec, this.timeLeft);
    const material = MATERIAL_BY_ID[spec.materialId];
    const boss = !!spec.bossId;
    this.hitStop = 0;
    this.blockersG.clear();
    this.ready?.destroy();
    this.ready = undefined;
    const freeze = boss ? 140 : 70;
    this.time.delayedCall(freeze, () => {
      const target = this.target;
      if (!target) return;
      const frags = target.fragments(boss ? 10 : material.breakStyle === 'shards' ? 9 : 7);
      const cx = target.root.x;
      const cy = target.root.y;
      for (const f of frags) {
        const img = this.add.image(cx, cy, f.key).setScale(1 / this.tex.scale);
        this.fxLayer.add(img);
        const speed = Phaser.Math.Between(260, 520) * (boss ? 1.3 : 1);
        this.debris.push({ obj: img, vx: f.ox * speed, vy: f.oy * speed - 260, va: Phaser.Math.FloatBetween(-6, 6), life: 0, max: 0.9 });
      }
      for (const img of target.detachStuck()) this.addDebris(img, 1.2);
      target.hideBody();
      this.burst(material.particle, material.colors, cx, cy, Math.round(PARTICLE_COUNT.break * (boss ? 1.8 : 1)), 0, 360);
      this.burst('puff', ['#F4E6C9', material.colors[2] ?? '#F4E6C9', material.colors[1] ?? '#F4E6C9'], cx, cy, boss ? 18 : 10, 0, 360);
      this.ring(cx, cy, 0xf4e6c9, boss ? 6 : 4.2, 6);
      playSfx(breakSfx(material.hit));
      if (boss) playSfx('bossDefeat');
      this.shake(boss ? 320 : 160, boss ? 0.014 : 0.007);
      this.punchZoom(boss ? 0.07 : 0.035);
      vibrate(boss ? [30, 40, 60] : 18);
      if (coins > 0) this.popup({ text: '', key: 'item', value: coins }, cx, cy - 40);
      this.time.delayedCall(boss ? 900 : 430, () => {
        if (this.state !== 'clearing') return;
        target.destroy();
        if (this.target === target) this.target = undefined;
        this.startLevel(spec.index + 1);
      });
    });
  }

  // ---------- effects ----------

  private shake(ms: number, intensity: number): void {
    if (!settings().shake) return;
    this.cameras.main.shake(ms, intensity);
  }

  private punchZoom(amount: number): void {
    if (settings().effects === 'reduced') return;
    const cam = this.cameras.main;
    const base = this.renderScale;
    this.tweens.killTweensOf(cam);
    cam.setZoom(base);
    this.tweens.add({ targets: cam, zoom: base * (1 + amount), duration: 70, yoyo: true, ease: 'Quad.easeOut', onComplete: () => cam.setZoom(base) });
  }

  private emitter(kind: string, color: string): Phaser.GameObjects.Particles.ParticleEmitter {
    const key = `${kind}|${color}`;
    let e = this.emitters.get(key);
    if (e) return e;
    const tint = Phaser.Display.Color.HexStringToColor(color).color;
    const gravity = kind === 'ember' || kind === 'star' ? -60 : kind === 'dust' ? 120 : 900;
    e = kind === 'puff'
      ? this.add.particles(0, 0, this.tex.particle(kind), {
        emitting: false,
        lifespan: { min: 420, max: 820 },
        speed: { min: 25, max: 110 },
        scale: { start: 1.6, end: 3.6 },
        alpha: { start: 0.42, end: 0 },
        gravityY: -40,
        tint,
      })
      : this.add.particles(0, 0, this.tex.particle(kind), {
        emitting: false,
        lifespan: { min: 320, max: 700 },
        speed: { min: 120, max: 420 },
        scale: { start: kind === 'dust' ? 1.2 : 0.9, end: 0.2 },
        alpha: { start: 1, end: 0 },
        rotate: { min: 0, max: 360 },
        gravityY: gravity,
        tint,
      });
    this.fxLayer.add(e);
    this.emitters.set(key, e);
    return e;
  }

  /** Expanding ring at an impact; drawn from a small reused pool so hits do not allocate. */
  private ring(x: number, y: number, color: number, size: number, width = 4): void {
    if (settings().effects === 'reduced') return;
    let g = this.rings.find((r) => !r.visible);
    if (!g) {
      if (this.rings.length >= 8) return;
      g = this.add.graphics();
      this.fxLayer.add(g);
      this.rings.push(g);
    }
    const ring = g;
    ring.clear().lineStyle(width, color, 1).strokeCircle(0, 0, 40);
    ring.setPosition(x, y).setScale(size * 0.3).setAlpha(0.85).setVisible(true);
    this.tweens.add({ targets: ring, scale: size, alpha: 0, duration: 260, ease: 'Cubic.easeOut', onComplete: () => ring.setVisible(false) });
  }

  private streak(x: number, fromY: number, toY: number): void {
    if (settings().effects === 'reduced') return;
    const g = this.streakGfx ?? (this.streakGfx = this.add.graphics());
    if (!g.parentContainer) this.flyLayer.addAt(g, 0);
    this.tweens.killTweensOf(g);
    g.clear().fillStyle(0xf4e6c9, 1).fillRect(x - 3, Math.min(fromY, toY), 6, Math.abs(toY - fromY));
    g.setAlpha(0.16).setVisible(true);
    this.tweens.add({ targets: g, alpha: 0, duration: 160, ease: 'Quad.easeOut', onComplete: () => g.setVisible(false) });
  }

  private burst(kind: string, colors: string[], x: number, y: number, count: number, dirDeg: number, spreadDeg: number): void {
    const n = Math.max(1, Math.round(count * this.particleScale));
    const palette = [colors[0], colors[1], colors[2]];
    for (let i = 0; i < 3; i++) {
      const e = this.emitter(kind, palette[i]);
      const half = spreadDeg / 2;
      e.setConfig({ ...e.config, angle: { min: dirDeg - half, max: dirDeg + half } } as never);
      e.explode(Math.ceil(n / 3), x, y);
    }
  }

  private addDebris(img: Phaser.GameObjects.Image, life: number, bounce = false): void {
    if (img.parentContainer !== this.fxLayer) {
      img.parentContainer?.remove(img);
      this.fxLayer.add(img);
    }
    img.setOrigin(0.5, 0.5);
    const sim = this.sim;
    const dir = sim ? sim.layout.direction : -1;
    const side = Math.random() < 0.5 ? -1 : 1;
    const vx = bounce ? side * Phaser.Math.Between(160, 320) : Phaser.Math.Between(-260, 260);
    const vy = bounce ? dir * Phaser.Math.Between(160, 250) - 200 : Phaser.Math.Between(-420, -160);
    this.debris.push({ obj: img, vx, vy, va: side * Phaser.Math.FloatBetween(8, 16), life: 0, max: life });
  }

  private updateDebris(dt: number): void {
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.life += dt;
      d.vy += 1500 * dt;
      d.obj.x += d.vx * dt;
      d.obj.y += d.vy * dt;
      d.obj.rotation += d.va * dt;
      d.obj.setAlpha(Math.max(0, 1 - Math.max(0, d.life - d.max * 0.6) / (d.max * 0.4)));
      if (d.life >= d.max || d.obj.y > VIEW_H + this.extra + 200) {
        d.obj.destroy();
        this.debris.splice(i, 1);
      }
    }
  }

  private popup(p: Popup, x = TARGET_X, y?: number): void {
    const sim = this.sim;
    const py = y ?? (sim ? sim.layout.impactY + (sim.layout.direction < 0 ? 60 : -60) : TARGET_Y);
    let text = this.popups.find((tx) => !tx.visible);
    if (!text) {
      text = txt(this, 0, 0, '', 30, { display: true, stroke: '#101923', strokeThickness: 6 });
      this.popLayer.add(text);
      this.popups.push(text);
    }
    const label = p.key === 'item' ? `+${p.value}` : p.value !== undefined ? `${t(p.key)} +${p.value}` : t(p.key);
    const color = p.key === 'perfect' || p.key === 'item' || p.key === 'jackpot' || p.key === 'treasure' ? '#E9B949' : p.key === 'critical' || p.key === 'overdrive' ? '#E87339' : '#F4E6C9';
    const offset = this.popups.filter((tx) => tx.visible).length * 34;
    text.setText(label).setColor(color).setVisible(true).setAlpha(1).setScale(0.6).setPosition(x + Phaser.Math.Between(-30, 30), py + (sim && sim.layout.direction > 0 ? -offset : offset));
    if (p.key === 'overdrive') playSfx('overdrive');
    if (p.key === 'jackpot' || p.key === 'treasure') {
      text.setFontSize(40);
      this.cameras.main.flash(120, 233, 185, 73, false);
    } else text.setFontSize(30);
    const tx = text;
    this.tweens.add({ targets: tx, scale: 1, duration: 120, ease: 'Back.easeOut' });
    this.tweens.add({ targets: tx, y: tx.y - 70, alpha: 0, delay: 380, duration: 420, ease: 'Cubic.easeIn', onComplete: () => tx.setVisible(false) });
  }
}
