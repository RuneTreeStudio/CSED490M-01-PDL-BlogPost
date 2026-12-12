// The frame loop: one requestAnimationFrame drives every animation and redraw.
//
// - invalidate(page, views) marks parts of a page as needing a redraw. Only the
//   views named are redrawn, so a turning surface doesn't rebuild the network
//   diagram or the caption 60 times a second.
// - Pages far off screen are not drawn at all; their pending redraws wait until
//   the page comes near the viewport (setVisible).
// - Tickers are per-frame callbacks (tweens, inertia, idle rocking). A ticker
//   keeps running while it returns true.
// - The loop sleeps whenever there is nothing to do.

import { easeInOutCubic } from './dom.js';

/** Bit flags for the views a page can hold. */
export const V = {
  plan: 1, lift: 2, net: 4, relu: 8, line: 16, chart: 32, census: 64, text: 128,
  all: 255
};

const dirty = new Map();   // page -> view mask
const tickers = new Set();
let renderer = () => {};
let raf = 0;
let last = 0;

export function setRenderer(fn) { renderer = fn; }

function kick() {
  if (!raf) raf = requestAnimationFrame(frame);
}

function frame(t) {
  raf = 0;
  const dt = last ? Math.min(50, t - last) : 16;
  last = t;

  for (const fn of tickers) {
    if (fn(t, dt) === false) tickers.delete(fn);
  }

  for (const [pg, mask] of dirty) {
    if (!pg.visible) continue;
    dirty.delete(pg);
    renderer(pg, mask);
  }

  if (tickers.size) kick();
  else last = 0;
}

/** Mark views of a page as stale; they redraw on the next frame (if on screen). */
export function invalidate(pg, mask = V.all) {
  dirty.set(pg, (dirty.get(pg) || 0) | mask);
  if (pg.visible) kick();
}

/** Called as a page comes near the viewport or leaves it. */
export function setVisible(pg, visible) {
  pg.visible = visible;
  if (visible && dirty.has(pg)) kick();
}

/** Run fn(t, dt) every frame for as long as it returns true. Returns a stop function. */
export function addTicker(fn) {
  tickers.add(fn);
  kick();
  return () => tickers.delete(fn);
}

/**
 * Animate from 0 to 1 over `dur` ms, calling step(eased, raw) each frame.
 * Returns a stop function.
 */
export function tween(dur, step, ease = easeInOutCubic) {
  let t0 = null;
  return addTicker(t => {
    t0 ??= t;
    const k = Math.min(1, (t - t0) / dur);
    step(ease(k), k);
    return k < 1;
  });
}
