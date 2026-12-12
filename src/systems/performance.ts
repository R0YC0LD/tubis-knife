import type { Quality } from '../storage/save';

export interface QualityProfile {
  renderScale: number;
  particles: number;
  detail: boolean;
}

const PROFILES: Record<Exclude<Quality, 'auto'>, QualityProfile> = {
  low: { renderScale: 1, particles: 0.35, detail: false },
  medium: { renderScale: 1.25, particles: 0.65, detail: true },
  high: { renderScale: 1.5, particles: 1, detail: true },
  ultra: { renderScale: 2, particles: 1.3, detail: true },
};

export function deviceScaleCap(): number {
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const h = typeof window !== 'undefined' ? window.innerHeight * dpr : 1280;
  // No point rendering more pixels than the screen can show.
  return Math.max(1, Math.min(2, h / 1280 + 0.05));
}

/**
 * Measures real frame times. In auto mode it steps quality down after sustained slow frames,
 * and back up only after a long stretch of headroom, so it does not oscillate.
 */
export class PerformanceManager {
  private samples: number[] = [];
  private slowFor = 0;
  private fastFor = 0;
  autoLevel: Exclude<Quality, 'auto'> = 'high';
  fps = 0;
  frameMs = 0;
  /** Estimated display refresh rate, from the fastest steady frames seen. */
  refreshHz = 60;
  private minMs = Infinity;

  constructor(private readonly onAutoChange: (q: Exclude<Quality, 'auto'>) => void) {
    const cap = deviceScaleCap();
    this.autoLevel = cap >= 1.5 ? 'high' : cap >= 1.25 ? 'medium' : 'low';
  }

  profile(q: Quality): QualityProfile {
    const p = PROFILES[q === 'auto' ? this.autoLevel : q];
    return { ...p, renderScale: Math.min(p.renderScale, deviceScaleCap()) };
  }

  frame(deltaMs: number, auto: boolean, targetMs: number): void {
    if (deltaMs <= 0 || deltaMs > 250) return;
    this.samples.push(deltaMs);
    if (this.samples.length > 60) this.samples.shift();
    const avg = this.samples.reduce((a, b) => a + b, 0) / this.samples.length;
    this.frameMs = avg;
    this.fps = 1000 / avg;
    if (this.samples.length === 60) {
      const sorted = [...this.samples].sort((a, b) => a - b);
      this.minMs = Math.min(this.minMs * 1.001, sorted[10]);
      this.refreshHz = Math.round(1000 / Math.max(this.minMs, 4));
    }
    if (!auto) return;
    const budget = Math.max(targetMs, 1000 / Math.min(this.refreshHz, 144)) * 1.25;
    if (avg > budget) {
      this.slowFor += deltaMs;
      this.fastFor = 0;
    } else {
      this.fastFor += deltaMs;
      this.slowFor = Math.max(0, this.slowFor - deltaMs * 0.5);
    }
    const order: Exclude<Quality, 'auto'>[] = ['low', 'medium', 'high', 'ultra'];
    const i = order.indexOf(this.autoLevel);
    if (this.slowFor > 2500 && i > 0) {
      this.autoLevel = order[i - 1];
      this.slowFor = 0;
      this.samples = [];
      this.onAutoChange(this.autoLevel);
    } else if (this.fastFor > 30000 && i < 2) {
      this.autoLevel = order[i + 1];
      this.fastFor = 0;
      this.samples = [];
      this.onAutoChange(this.autoLevel);
    }
  }
}
