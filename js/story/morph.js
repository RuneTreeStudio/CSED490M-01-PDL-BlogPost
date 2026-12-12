// Smooth changes between arrangements.
//
// When a page's lines change wholesale (adding a neuron, switching arrangement,
// sliding D), the lines glide from where they are to where they are going, and
// the pieces, surface, network and caption follow them frame by frame.
// A new line sweeps in from beyond the edge of the square on its "off" side, so
// its crease grows out of the flat sheet instead of popping in. A new neuron on
// the input line grows its share from zero.
//
// The final state is always exactly the target, and the neuron count changes at
// once, so tasks and buttons never wait on an animation.

import { invalidate, tween } from '../lib/loop.js';
import { lerp, reducedMotion } from '../lib/dom.js';
import { lineParams } from '../math/geometry.js';
import { copyNeuron } from '../math/presets.js';
import { recompute } from './state.js';

const DUR = 520;
const lerpPt = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });

/** The same line pushed just past the square, with the whole square on its off side. */
function offstage(n) {
  const { w1, w2, b } = lineParams(n);
  const d = -(Math.abs(w1) + Math.abs(w2) + 0.1) - b;
  return { ...n, p1: { x: n.p1.x + d * w1, y: n.p1.y + d * w2 }, p2: { x: n.p2.x + d * w1, y: n.p2.y + d * w2 } };
}

/** The arrangement a page is heading for (its neurons, if nothing is moving). */
export const targetOf = pg => (pg.anim ? pg.anim.target : pg.neurons);

/** Glide the page's neurons to `target`. */
export function morph(pg, target) {
  target = target.map(copyNeuron);
  const prev = pg.anim;
  if (prev) prev.stop();

  if (reducedMotion.matches) {
    pg.anim = pg.ghost = null;
    pg.neurons = target;
    recompute(pg); invalidate(pg);
    return;
  }

  const from = pg.neurons;
  const start = target.map((n, i) => (from[i] ? copyNeuron(from[i]) : pg.oneD ? { ...n, v: 0 } : offstage(n)));
  const ghost = new Set();
  target.forEach((_, i) => { if (!from[i] || prev?.ghost.has(i)) ghost.add(i); });

  const anim = { target, ghost };
  const finish = () => {
    anim.stop();
    if (pg.anim !== anim) return;
    pg.anim = pg.ghost = null;
    pg.neurons = target.map(copyNeuron);
    recompute(pg); invalidate(pg);
  };
  anim.finish = finish;

  const frame = e => {
    pg.neurons = start.map((s, i) => {
      const t = target[i];
      return pg.oneD
        ? { ...t, c: lerp(s.c, t.c, e), v: lerp(s.v, t.v, e) }
        : { ...t, p1: lerpPt(s.p1, t.p1, e), p2: lerpPt(s.p2, t.p2, e), v: lerp(s.v, t.v, e) };
    });
    recompute(pg); invalidate(pg);
  };

  pg.anim = anim;
  pg.ghost = ghost.size ? ghost : null;
  frame(0); // the count changes now; the motion follows
  anim.stop = tween(DUR, (e, k) => (k >= 1 ? finish() : frame(e)));
}

/** Jump any running morph to its end (before the reader grabs a line). */
export function settle(pg) {
  pg.anim?.finish();
}

/** Tween the bowl ↔ ridges blend. */
export function morphSurface(pg, surface) {
  pg.surface = surface;
  const from = pg.ridge, to = surface === 'ridges' ? 1 : 0;
  pg.stopRidge?.();
  const step = e => { pg.ridge = lerp(from, to, e); recompute(pg); invalidate(pg); };
  if (reducedMotion.matches) return step(1);
  pg.stopRidge = tween(DUR, step);
}
