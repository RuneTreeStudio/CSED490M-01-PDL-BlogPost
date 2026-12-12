// The plan: the square seen from above, cut into pieces by each neuron's line.
// Drag a ring to move one end of a line, drag a line to slide it, point at a
// piece to read its plane. Keyboard: number keys pick a line, arrows move it,
// Shift + arrows turn it.

import { col, rgb, mix } from '../lib/color.js';
import { clamp } from '../lib/dom.js';
import { invalidate } from '../lib/loop.js';
import { lineParams, lineInBox, inPoly } from '../math/geometry.js';
import { recompute, checkTask } from '../story/state.js';
import { settle } from '../story/morph.js';
import { prepCanvas, frame, toS, toW, local, lineColor, isSel, pieceShade } from './common.js';

function path(ctx, pts) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

export function drawPlan(cv, pg, opt = {}) {
  const s = prepCanvas(cv); if (!s) return;
  const { ctx, W, H } = s, fr = frame(W, H), D = pg.neurons.length;
  const t0 = col('--tint0'), t1 = col('--tint1'), ink = col('--ink');

  // The pieces, tinted by how many neurons are on
  pg.polys.forEach((p, i) => {
    path(ctx, p.verts.map(v => toS(fr, v.x, v.y)));
    ctx.fillStyle = rgb(mix(t0, t1, pieceShade(p.active, D, i === pg.hover)));
    ctx.fill();
  });
  const hp = pg.polys[pg.hover];
  if (hp) { path(ctx, hp.verts.map(v => toS(fr, v.x, v.y))); ctx.strokeStyle = rgb(ink); ctx.lineWidth = 2; ctx.stroke(); }

  ctx.strokeStyle = rgb(col('--edge')); ctx.lineWidth = 1.25;
  ctx.strokeRect(fr.ox, fr.oy, fr.size, fr.size);

  // On-off codes, each digit underlined in its line's colour
  if (pg.named && D >= 1 && D <= 3) {
    ctx.font = '500 12px "JetBrains Mono", ui-monospace, monospace';
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    const cw = ctx.measureText('0').width;
    pg.polys.forEach((p, i) => {
      if (p.area < 0.045) return;
      const [cx, cy] = toS(fr, p.cx, p.cy);
      let x = cx - (cw * D + (D - 1) * 2) / 2;
      p.bits.forEach((b, k) => {
        ctx.fillStyle = rgb(ink, i === pg.hover ? 1 : 0.78);
        ctx.fillText(String(b), x, cy);
        ctx.fillStyle = rgb(lineColor(pg, k));
        ctx.fillRect(x, cy + 8, cw, 2);
        x += cw + 2;
      });
    });
  }

  // The lines, and the handles at their ends
  const paper = col('--paper');
  ctx.lineCap = 'round';
  pg.neurons.forEach((n, i) => {
    const seg = lineInBox(lineParams(n)), c = lineColor(pg, i), sel = isSel(pg, i);
    if (seg) {
      const a = toS(fr, seg[0].x, seg[0].y), b = toS(fr, seg[1].x, seg[1].y);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
      ctx.strokeStyle = rgb(c);
      ctx.lineWidth = sel ? 3.6 : pg.named ? 2.4 : 1.6;
      ctx.stroke();
    }
    if (opt.handles === false || pg.ghost?.has(i)) return;
    for (const p of [n.p1, n.p2]) {
      const [x, y] = toS(fr, p.x, p.y);
      ctx.beginPath();
      if (sel || pg.named) { // a ring you can grab
        ctx.arc(x, y, sel ? 8 : 6.5, 0, Math.PI * 2);
        ctx.fillStyle = rgb(paper); ctx.fill();
        ctx.lineWidth = 2.2; ctx.strokeStyle = rgb(c); ctx.stroke();
      } else { // unnamed lines: a quiet bead until pointed at
        ctx.arc(x, y, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = rgb(c); ctx.fill();
      }
    }
  });

  if (opt.partial) { // the cover's line being drawn in
    const { n, k, f } = opt.partial, seg = lineInBox(lineParams(n));
    if (seg) {
      const a = toS(fr, seg[0].x, seg[0].y), b = toS(fr, seg[1].x, seg[1].y);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f);
      ctx.strokeStyle = rgb(lineColor(pg, k)); ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.stroke();
    }
  }
}

export function bindPlan(pg) {
  const cv = pg.planEl;
  let drag = null;

  const pos = e => { const p = local(cv, e); return { sx: p.x, sy: p.y, fr: frame(p.w, p.h) }; };

  // A handle within 20px, else a line within 12px, else nothing
  function hit(p) {
    let best = null, bd = 20;
    pg.neurons.forEach((n, i) => {
      if (pg.ghost?.has(i)) return;
      for (const k of ['p1', 'p2']) {
        const [x, y] = toS(p.fr, n[k].x, n[k].y), d = Math.hypot(p.sx - x, p.sy - y);
        if (d < bd) { bd = d; best = { i, k }; }
      }
    });
    if (best) return best;
    const [wx, wy] = toW(p.fr, p.sx, p.sy);
    if (Math.abs(wx) > 1 || Math.abs(wy) > 1) return null;
    let li = -1, ld = (12 / p.fr.size) * 2;
    pg.neurons.forEach((n, i) => {
      const lp = lineParams(n), d = Math.abs(lp.w1 * wx + lp.w2 * wy + lp.b);
      if (d < ld) { ld = d; li = i; }
    });
    return li < 0 ? null : { i: li, k: 'line', wx, wy, o1: { ...pg.neurons[li].p1 }, o2: { ...pg.neurons[li].p2 } };
  }
  const pieceAt = p => { const [wx, wy] = toW(p.fr, p.sx, p.sy); return pg.polys.findIndex(q => inPoly(wx, wy, q.verts)); };

  cv.addEventListener('pointerdown', e => {
    settle(pg);
    const p = pos(e), h = hit(p);
    if (h) {
      drag = { ...h, moved: false };
      cv.setPointerCapture(e.pointerId);
      pg.hoverLine = pg.kb = h.i; pg.hover = -1;
      cv.style.cursor = 'grabbing';
      e.preventDefault();
    } else {
      pg.hover = pieceAt(p);
    }
    invalidate(pg);
  });

  cv.addEventListener('pointermove', e => {
    const p = pos(e);
    if (drag) {
      let [wx, wy] = toW(p.fr, p.sx, p.sy);
      wx = clamp(wx); wy = clamp(wy);
      const n = pg.neurons[drag.i];
      if (drag.k === 'line') {
        const dx = wx - drag.wx, dy = wy - drag.wy;
        n.p1 = { x: clamp(drag.o1.x + dx), y: clamp(drag.o1.y + dy) };
        n.p2 = { x: clamp(drag.o2.x + dx), y: clamp(drag.o2.y + dy) };
      } else {
        const o = drag.k === 'p1' ? 'p2' : 'p1';
        if (Math.hypot(wx - n[o].x, wy - n[o].y) > 0.12) n[drag.k] = { x: wx, y: wy };
      }
      drag.moved = pg.edited = true;
      recompute(pg); invalidate(pg);
      return;
    }
    if (e.pointerType !== 'mouse') return;
    const h = hit(p), hl = h ? h.i : -1, hv = h ? -1 : pieceAt(p);
    cv.style.cursor = h ? 'grab' : 'default';
    if (hl !== pg.hoverLine || hv !== pg.hover) { pg.hoverLine = hl; pg.hover = hv; invalidate(pg); }
  });

  const end = () => {
    if (!drag) return;
    const moved = drag.moved;
    drag = null; cv.style.cursor = 'grab';
    if (moved) checkTask(pg, 'edit');
    invalidate(pg);
  };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  cv.addEventListener('pointerleave', e => {
    if (drag || e.pointerType !== 'mouse') return;
    pg.hover = pg.hoverLine = -1; cv.style.cursor = 'default'; invalidate(pg);
  });

  cv.addEventListener('focus', () => { pg.kbFocus = true; invalidate(pg); });
  cv.addEventListener('blur', () => { pg.kbFocus = false; invalidate(pg); });
  cv.addEventListener('keydown', e => {
    if (/^[0-9]$/.test(e.key)) {
      const i = (e.key === '0' ? 10 : +e.key) - 1;
      if (i < pg.neurons.length) { pg.kb = i; invalidate(pg); }
      e.preventDefault(); return;
    }
    const dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    const d = dirs[e.key];
    if (!d) return;
    settle(pg);
    const n = pg.neurons[pg.kb];
    if (!n) return;
    e.preventDefault();
    if (e.shiftKey) {
      const a = (d[0] ? -d[0] : d[1]) * (Math.PI / 45), mx = (n.p1.x + n.p2.x) / 2, my = (n.p1.y + n.p2.y) / 2;
      const rot = q => ({
        x: clamp(mx + (q.x - mx) * Math.cos(a) - (q.y - my) * Math.sin(a)),
        y: clamp(my + (q.x - mx) * Math.sin(a) + (q.y - my) * Math.cos(a))
      });
      n.p1 = rot(n.p1); n.p2 = rot(n.p2);
    } else {
      n.p1 = { x: clamp(n.p1.x + d[0] * 0.04), y: clamp(n.p1.y + d[1] * 0.04) };
      n.p2 = { x: clamp(n.p2.x + d[0] * 0.04), y: clamp(n.p2.y + d[1] * 0.04) };
    }
    pg.edited = true;
    recompute(pg); invalidate(pg); checkTask(pg, 'edit');
  });
}
