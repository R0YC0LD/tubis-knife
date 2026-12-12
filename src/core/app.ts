import { engine } from '../audio/engine';
import { music } from '../audio/music';
import type { ModeId } from '../config/modes';
import type { PracticeSetup } from '../generation/director';
import { setLang } from '../localization/i18n';
import { SaveManager, type Settings } from '../storage/save';
import type { RunSummary } from '../systems/progress';

type Handler = (payload?: any) => void;

/** Tiny event bus between the Phaser scene and the DOM screens. */
class Bus {
  private map = new Map<string, Set<Handler>>();
  on(name: string, fn: Handler): () => void {
    if (!this.map.has(name)) this.map.set(name, new Set());
    this.map.get(name)!.add(fn);
    return () => this.map.get(name)?.delete(fn);
  }
  emit(name: string, payload?: unknown): void {
    this.map.get(name)?.forEach((fn) => fn(payload));
  }
}

export interface StartRequest {
  mode: ModeId;
  continueRun?: boolean;
  practice?: PracticeSetup;
}

export interface AppEvents {
  'run:start': StartRequest;
  'run:over': RunSummary;
  'run:pause': void;
  'run:resume': void;
  'run:quit': void;
  'settings:changed': Settings;
}

export const bus = new Bus();
export const saves = new SaveManager(safeStorage());

function safeStorage(): Storage {
  try {
    const k = '__tk_probe';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    return localStorage;
  } catch {
    const mem = new Map<string, string>();
    return {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
      clear: () => mem.clear(),
      key: () => null,
      length: 0,
    } as Storage;
  }
}

export function settings(): Settings {
  return saves.profile.settings;
}

export function applySettings(): void {
  const s = settings();
  setLang(s.lang);
  engine.setVolumes({ master: s.master, music: s.music, sfx: s.sfx });
  bus.emit('settings:changed', s);
}

export function vibrate(pattern: number | number[]): void {
  if (!settings().vibration) return;
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(pattern);
    } catch {
      /* some browsers throw outside a gesture */
    }
  }
}

let unlocked = false;
/** Runs on the first pointer or key press anywhere: starts audio inside a user gesture. */
export function installAudioUnlock(): void {
  const go = () => {
    engine.unlock();
    if (!unlocked && engine.ctx) {
      unlocked = true;
      music.resume();
    }
  };
  for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, go, { capture: true, passive: true });
}

export function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
