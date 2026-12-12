// Figure 2: one input. f against x, each neuron's share faint, and the input
// line split into pieces below. Drag a cutoff point to move its kink.
// Keyboard: number keys pick a neuron, arrows move its cutoff.

import { col, rgb, mix } from '../lib/color.js';
import { clamp, setMarkup } from '../lib/dom.js';
import { invalidate } from '../lib/loop.js';
import { sizeOf } from '../lib/size.js';
import { relu1, f1 } from '../math/line1d.js';
import { recompute, checkTask } from '../story/state.js';
import { settle } from '../story/morph.js';
import { local, lineVar, isSel, pieceShade } from './common.js';

function lineGeom(svg, pg) {
  const { w: W, h: H } = sizeOf(svg), L = 36, R = 16, T = 26, SH = 30, B = 40;
  const pw = W - L - R, sTop = H - B - SH, ph = sTop - 14 - T;
  const xs = [-1, 1, ...pg.neurons.map(n => n.c)];
  let lo = 0, hi = 0.5;
  for (const x of xs) {
    lo = Math.min(lo, f1(pg.neurons, x)); hi = Math.max(hi, f1(pg.neurons, x));
    for (const n of pg.neurons) { lo = Math.min(lo, n.v * relu1(n, x)); hi = Math.max(hi, n.v * relu1(n, x)); }
  }
  const pad = (hi - lo) * 0.08;
  lo -= pad; hi += pad;
  return {
    W, H, L, T, pw, ph, sTop, SH,
    x: v => L + ((v + 1) / 2) * pw,
    xi: px => ((px - L) / pw) * 2 - 1,
    y: v => T + ph - ((v - lo) / (hi - lo)) * ph
  };
}

export function drawLine(svg, pg) {
  const g = lineGeom(svg, pg); if (g.pw <= 0 || g.ph <= 0) return;
  const { L, T, pw, sTop, SH, x, y } = g, ns = pg.neurons, D = ns.length;
  const t0 = col('--tint0'), t1 = col('--tint1');
  let s = `<line class="axis" x1="${L}" x2="${L + pw}" y1="${y(0)}" y2="${y(0)}"/>`;
  s += `<text class="note" x="${L}" y="${T - 10}">f(x)</text><text x="${L - 8}" y="${y(0)}" dy=".32em" text-anchor="end">0</text>`;
  // Each neuron's cutoff, carried from the input line up through the graph
  ns.forEach((n, i) => {
    const sel = isSel(pg, i);
    s += `<line class="cutl" x1="${x(n.c)}" x2="${x(n.c)}" y1="${T}" y2="${sTop + SH}" style="stroke:${lineVar(pg, i)};opacity:${sel ? 0.95 : 0.35};stroke-width:${sel ? 2.2 : 1.2}"/>`;
  });
  // The pieces of the input line, tinted by how many neurons are on
  pg.polys.forEach((q, k) => {
    const hov = k === pg.hover;
    s += `<rect x="${x(q.x0)}" y="${sTop}" width="${x(q.x1) - x(q.x0)}" height="${SH}" style="fill:${rgb(mix(t0, t1, pieceShade(q.active, D, hov)))};stroke:${hov ? 'var(--ink)' : 'var(--edge)'};stroke-width:${hov ? 2 : 1}"/>`;
    const wpx = x(q.x1) - x(q.x0);
    if (pg.named && D <= 3 && wpx > 12 * D + 10) {
      let cx = (x(q.x0) + x(q.x1)) / 2 - (8 * D) / 2;
      q.bits.forEach((b, i) => {
        s += `<text class="cd" x="${cx}" y="${sTop + SH / 2 - 1}" dy=".32em">${b}</text><rect x="${cx}" y="${sTop + SH / 2 + 8}" width="7" height="2" style="fill:${lineVar(pg, i)}"/>`;
        cx += 8;
      });
    }
  });
  // Each neuron's share v·h, faint, then their sum f, bold
  const kinks = [-1, ...ns.map(n => n.c).filter(c => c > -1 && c < 1).sort((a, b) => a - b), 1];
  const pts = fn => kinks.map(v => `${x(v)},${y(fn(v))}`).join(' ');
  ns.forEach((n, i) => {
    s += `<polyline class="comp" points="${pts(v => n.v * relu1(n, v))}" style="stroke:${lineVar(pg, i)};opacity:${isSel(pg, i) ? 0.95 : 0.5}"/>`;
  });
  s += `<polyline class="f" points="${pts(v => f1(ns, v))}"/>`;
  ns.forEach((n, i) => {
    const sel = isSel(pg, i);
    s += `<circle cx="${x(n.c)}" cy="${sTop + SH / 2}" r="${sel ? 8.5 : 7}" style="fill:var(--paper);stroke:${lineVar(pg, i)};stroke-width:2.2"/>`;
  });
  for (const t of [-1, 0, 1]) s += `<text x="${x(t)}" y="${sTop + SH + 17}" text-anchor="${t === -1 ? 'start' : t === 1 ? 'end' : 'middle'}">${t < 0 ? '−1' : t}</text>`;
  s += `<text class="note" x="${L + pw}" y="${sTop + SH + 36}" text-anchor="end">input x</text>`;
  setMarkup(svg, s);
}

export function bindLine(pg) {
  const svg = pg.lineEl;
  let drag = -1;
  const at = e => { const g = lineGeom(svg, pg), px = local(svg, e).x; return { g, px, xv: g.xi(px) }; };
  const nearest = (g, px) => {
    let best = -1, bd = 12;
    pg.neurons.forEach((n, i) => { const d = Math.abs(g.x(n.c) - px); if (d < bd) { bd = d; best = i; } });
    return best;
  };
  const pieceAt = xv => pg.polys.findIndex(q => xv >= q.x0 && xv <= q.x1);

  svg.addEventListener('pointerdown', e => {
    settle(pg);
    const { g, px, xv } = at(e), i = nearest(g, px);
    if (i >= 0) {
      drag = i; pg.hoverLine = pg.kb = i; pg.hover = -1;
      svg.setPointerCapture(e.pointerId); svg.style.cursor = 'grabbing'; e.preventDefault();
    } else pg.hover = pieceAt(xv);
    invalidate(pg);
  });
  svg.addEventListener('pointermove', e => {
    const { g, px, xv } = at(e);
    if (drag >= 0) {
      pg.neurons[drag].c = Math.round(clamp(xv) * 100) / 100;
      pg.edited = true; recompute(pg); invalidate(pg); return;
    }
    if (e.pointerType !== 'mouse') return;
    const i = nearest(g, px), hv = i >= 0 ? -1 : pieceAt(xv);
    svg.style.cursor = i >= 0 ? 'ew-resize' : 'default';
    if (i !== pg.hoverLine || hv !== pg.hover) { pg.hoverLine = i; pg.hover = hv; invalidate(pg); }
  });
  const end = () => {
    if (drag < 0) return;
    drag = -1; svg.style.cursor = 'ew-resize'; checkTask(pg, 'edit'); invalidate(pg);
  };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);
  svg.addEventListener('pointerleave', e => {
    if (drag < 0 && e.pointerType === 'mouse') { pg.hover = pg.hoverLine = -1; invalidate(pg); }
  });
  svg.addEventListener('focus', () => { pg.kbFocus = true; invalidate(pg); });
  svg.addEventListener('blur', () => { pg.kbFocus = false; invalidate(pg); });
  svg.addEventListener('keydown', e => {
    if (/^[1-9]$/.test(e.key)) {
      const i = +e.key - 1;
      if (i < pg.neurons.length) { pg.kb = i; invalidate(pg); }
      e.preventDefault(); return;
    }
    const d = { ArrowLeft: -0.04, ArrowDown: -0.04, ArrowRight: 0.04, ArrowUp: 0.04 }[e.key];
    if (d === undefined) return;
    settle(pg);
    const n = pg.neurons[pg.kb];
    if (!n) return;
    e.preventDefault();
    n.c = Math.round(clamp(n.c + d) * 100) / 100;
    pg.edited = true; recompute(pg); invalidate(pg); checkTask(pg, 'edit');
  });
}
