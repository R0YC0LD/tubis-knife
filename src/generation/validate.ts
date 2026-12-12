import { KNIFE_SPEED, KNIFE_WIDTH, MIN_WINDOW, RING_OFFSET, SIM_DT } from '../config/constants';
import { angleDiff, inArc, wrapAngle } from '../core/math';
import { LevelSim, blockerOffset, plateActive } from '../physics/sim';
import type { LevelSpec } from '../physics/types';

export interface BotResult {
  cleared: boolean;
  reason?: string;
  throws: number;
  /** Narrowest window the bot had to use, in seconds. */
  tightestWindow: number;
  seconds: number;
}

const MAX_WAIT = 8;

/**
 * Plays a level with a cautious bot: one knife in flight at a time, and only through a window at least
 * MIN_WINDOW seconds wide, aimed at its centre. If this bot clears the level, a human with average timing can too.
 */
export function playWithBot(spec: LevelSpec, minWindow = MIN_WINDOW): BotResult {
  const sim = new LevelSim(spec);
  const travel = KNIFE_SPEED * SIM_DT;
  const need = Math.ceil(minWindow / SIM_DT);
  let throws = 0;
  let tightest = Infinity;
  let guard = 0;

  while (sim.status === 'playing') {
    if (++guard > 400) return { cleared: false, reason: 'loop', throws, tightestWindow: tightest, seconds: sim.time };
    const { distance, impactAngle } = sim.layout;
    const mImpact = Math.ceil(distance / travel - 1e-9);
    const mRing = Math.ceil((distance - RING_OFFSET) / travel - 1e-9);
    const blockers = sim.phase.blockers;
    const mBlock = blockers.map((b) => Math.ceil((b.at * distance) / travel - 1e-9));
    const horizon = Math.ceil(MAX_WAIT / SIM_DT) + mImpact + need;

    const rot = sim.rot.clone();
    const ring = sim.ring?.clone();
    const ringAngle: number[] = [];
    const okImpact: boolean[] = [];
    const t0 = sim.time;
    const pad = (KNIFE_WIDTH / 2 / spec.radius) * 0.6;
    const ringR = spec.radius + RING_OFFSET;
    const ringPad = KNIFE_WIDTH / 2 / ringR;

    const impactOk = (j: number): boolean => {
      const local = wrapAngle(impactAngle - rot.angle);
      const t = t0 + j * SIM_DT;
      for (const p of sim.plates) {
        if (p.broken) continue;
        if ((p.kind === 'armor' || (p.kind === 'phase' && plateActive(p, t))) && inArc(local, p.start - pad, p.width + pad * 2)) return false;
      }
      for (const s of sim.stuck) if (Math.abs(angleDiff(s.angle, local)) < sim.sep) return false;
      return true;
    };

    const valid = (c: number): boolean => {
      if (!okImpact[c + mImpact]) return false;
      if (ring && sim.phase.ring) {
        const local = wrapAngle(impactAngle - ringAngle[c + mRing]);
        if (sim.phase.ring.segments.some((seg) => inArc(local, seg.start - ringPad, seg.width + ringPad * 2))) return false;
      }
      for (let i = 0; i < blockers.length; i++) {
        const t = t0 + (c + mBlock[i]) * SIM_DT;
        if (Math.abs(blockerOffset(blockers[i], t)) < blockers[i].halfWidth + KNIFE_WIDTH / 2) return false;
      }
      return true;
    };

    // Walk the future one step at a time; candidate throw c is known once state c + mImpact exists.
    let run = 0;
    let start = -1;
    let pick = -1;
    for (let j = 0; j <= horizon; j++) {
      if (j > 0) {
        rot.step(SIM_DT);
        ring?.step(SIM_DT);
      }
      ringAngle[j] = ring ? ring.angle : 0;
      okImpact[j] = impactOk(j);
      const c = j - mImpact;
      if (c < 0) continue;
      const ok = valid(c);
      if (ok) {
        if (run === 0) start = c;
        run++;
      }
      if (run >= need && (!ok || run >= need * 3)) {
        const end = ok ? c : c - 1;
        tightest = Math.min(tightest, (end - start + 1) * SIM_DT);
        pick = Math.floor((start + end) / 2);
        break;
      }
      if (!ok) run = 0;
    }
    if (pick < 0) return { cleared: false, reason: 'no-window', throws, tightestWindow: tightest, seconds: sim.time };

    for (let i = 0; i < pick; i++) sim.step();
    sim.throw();
    throws++;
    while (sim.flying.length > 0 && sim.status === 'playing') sim.step();
    if ((sim.status as LevelSim['status']) === 'failed') {
      const fail = sim.events.find((e) => e.type === 'fail');
      return { cleared: false, reason: `bot-hit-${fail && fail.type === 'fail' ? fail.reason : '?'}`, throws, tightestWindow: tightest, seconds: sim.time };
    }
    sim.events.length = 0;
  }
  return { cleared: sim.status === 'cleared', throws, tightestWindow: tightest, seconds: sim.time };
}
