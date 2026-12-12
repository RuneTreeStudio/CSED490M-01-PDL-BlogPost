// The cover: three lines draw in one after another, and the count ticks
// 1, 2, 4, 7 pieces.

import { reducedMotion, easeOutCubic } from '../lib/dom.js';
import { V, invalidate, addTicker } from '../lib/loop.js';
import { preset } from '../math/presets.js';
import { recompute } from './state.js';
import { lead } from './text.js';

const DELAY = 450, DUR = 650, GAP = 280;
let played = false;

const caption = pg => { pg.capEl.textContent = `${lead(pg)}.`; };

/** Show the finished cover straight away (when the reader arrives mid-book). */
export function finishCover(pg) {
  played = true;
  pg.neurons = preset(3, 'general');
  pg.drawOpt = { handles: false };
  recompute(pg); caption(pg); invalidate(pg, V.plan);
}

export function playCover(pg) {
  if (played) return;
  played = true;
  const all = preset(3, 'general');
  if (reducedMotion.matches) return finishCover(pg);

  let t0 = null, k = -1;
  pg.neurons = []; recompute(pg); caption(pg);
  addTicker(ts => {
    t0 ??= ts;
    const t = ts - t0 - DELAY;
    const done = all.filter((_, i) => t >= i * (DUR + GAP) + DUR).length;
    if (done !== k) { k = done; pg.neurons = all.slice(0, k); recompute(pg); caption(pg); }
    pg.drawOpt = { handles: false };
    if (k < 3) {
      const f = Math.max(0, Math.min(1, (t - k * (DUR + GAP)) / DUR));
      if (f > 0) pg.drawOpt.partial = { n: all[k], k, f: easeOutCubic(f) };
    }
    invalidate(pg, V.plan);
    return k < 3;
  });
}
