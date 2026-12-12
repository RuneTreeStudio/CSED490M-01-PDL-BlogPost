// Helpers shared by the figures: line colours, selection, canvas set-up and the
// mapping between the square [-1, 1]² and screen pixels.

import { col } from '../lib/color.js';
import { sizeOf } from '../lib/size.js';

export const NAMED = ['--terracotta', '--teal', '--ochre'];
const token = (pg, i) => (pg.named && i < 3 ? NAMED[i] : '--ink-soft');
export const lineColor = (pg, i) => col(token(pg, i));
export const lineVar = (pg, i) => `var(${token(pg, i)})`;

/** Is line i highlighted: pointed at, just added, or picked from the keyboard? */
export const isSel = (pg, i) => i === pg.hoverLine || i === pg.flash || (pg.kbFocus && i === pg.kb);

const contexts = new WeakMap();

/** Size a canvas for the screen's pixel density and clear it. */
export function prepCanvas(cv) {
  const { w: W, h: H } = sizeOf(cv);
  if (!W || !H) return null;
  const dpr = window.devicePixelRatio || 1, w = Math.round(W * dpr), h = Math.round(H * dpr);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  let ctx = contexts.get(cv);
  if (!ctx) { ctx = cv.getContext('2d'); contexts.set(cv, ctx); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  return { ctx, W, H };
}

/** Pointer position relative to an element. */
export function local(el, e) {
  const r = el.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
}

// The square, inset by PAD and centred in the view
export const PAD = 12;
export function frame(W, H) {
  const size = Math.min(W, H) - PAD * 2;
  return { size, ox: (W - size) / 2, oy: (H - size) / 2 };
}
export const toS = (fr, x, y) => [fr.ox + ((x + 1) / 2) * fr.size, fr.oy + ((1 - y) / 2) * fr.size];
export const toW = (fr, sx, sy) => [((sx - fr.ox) / fr.size) * 2 - 1, 1 - ((sy - fr.oy) / fr.size) * 2];

/** Tint for a piece: deeper the more neurons are on, deeper still when pointed at. */
export const pieceShade = (active, D, hov) => {
  const r = (active / Math.max(1, D)) * 0.85;
  return hov ? Math.min(1, r + 0.28) : r;
};
