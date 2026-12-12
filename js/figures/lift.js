// The lifted view: the output f drawn as a height above the square, inside a 3D
// axes box like a plotting library's. The projection is orthographic, so
// parallel edges stay parallel and heights read straight off the grid.
// Yaw spins the box about the vertical axis; pitch tilts it away from straight down.
//
// It turns like a turntable: a sideways drag spins it, the tilt stays in a
// narrow band, and a flick coasts to a stop. Left alone on screen it rocks
// gently to show its depth; it holds still while the pointer is over it.

import { col, rgb, mix } from '../lib/color.js';
import { clamp, reducedMotion } from '../lib/dom.js';
import { V, invalidate, addTicker } from '../lib/loop.js';
import { lineParams, lineInBox } from '../math/geometry.js';
import { prepCanvas, lineColor, isSel } from './common.js';

function liftView(cam, W, H, zb) {
  const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const zmid = (zb.lo + zb.hi) / 2, hz = (zb.hi - zb.lo) / 2;
  // Scale for the worst yaw, so the box never zooms as it turns; room left for labels
  const sc = Math.min((W / 2 - 30) / Math.SQRT2, (H / 2 - 22) / (Math.SQRT2 * cp + hz * sp));
  const ox = W / 2, oy = H / 2;
  const P = (x, y, z) => {
    const rx = x * cy + y * sy, ry = x * sy - y * cy, zc = z - zmid;
    // depth: distance towards the viewer (who sits above, on the +ry side)
    return { sx: ox + rx * sc, sy: oy + (ry * cp - zc * sp) * sc, depth: ry * sp + zc * cp };
  };
  // Which walls face away from the viewer, and so are drawn behind the surface
  return { P, back: { xp: sy < 0, xm: sy > 0, yp: cy > 0, ym: cy < 0 } };
}

// The box grows to fit the tallest surface seen on this page and never shrinks,
// so it doesn't jitter while editing
function liftBox(pg) {
  let lo = 0, hi = 0;
  for (const p of pg.polys) for (const v of p.verts3D) { if (v.z < lo) lo = v.z; if (v.z > hi) hi = v.z; }
  const step = 0.5;
  const zb = { lo: Math.min(0, Math.floor(lo / step + 1e-6) * step), hi: Math.max(step, Math.ceil(hi / step - 1e-6) * step) };
  pg.zb = pg.zb ? { lo: Math.min(pg.zb.lo, zb.lo), hi: Math.max(pg.zb.hi, zb.hi) } : zb;
  return pg.zb;
}

const fmtTick = v => (Math.abs(v) < 1e-9 ? '0' : (v < 0 ? '−' : '') + String(+Math.abs(v).toFixed(1)).replace(/^0\./, '.'));
const G = [-1, -0.5, 0, 0.5, 1];
const TICK_FONT = '11px Newsreader, Georgia, serif';
const NAME_FONT = 'italic 14px Newsreader, Georgia, serif';
const SUB_FONT = '10px Newsreader, Georgia, serif';

export function drawLift(cv, pg) {
  const s = prepCanvas(cv); if (!s) return;
  const { ctx, W, H } = s, D = pg.neurons.length;
  const ink = col('--ink'), soft = col('--ink-soft'), stone = col('--stone'), edge = col('--edge'), deep = col('--paper-deep');
  const l0 = col('--lift0'), l1 = col('--lift1');
  const zb = liftBox(pg), view = liftView(pg.cam, W, H, zb), P = view.P, lo = zb.lo, hi = zb.hi;
  const Z = [];
  for (let z = lo; z <= hi + 1e-9; z += 0.5) Z.push(z);

  const poly = (pts, fill, stroke, lw = 1) => {
    ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q.sx, q.sy) : ctx.moveTo(q.sx, q.sy))); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  };
  const seg = (a, b, stroke, lw = 1) => {
    ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy);
    ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke();
  };

  // Back panels: the floor and the two walls facing away, each with a light grid
  const grid = rgb(stone), rim = rgb(edge);
  const floor = [P(-1, -1, lo), P(1, -1, lo), P(1, 1, lo), P(-1, 1, lo)];
  poly(floor, rgb(deep), null);
  G.forEach(g => { seg(P(g, -1, lo), P(g, 1, lo), grid); seg(P(-1, g, lo), P(1, g, lo), grid); });
  const walls = [];
  if (view.back.xp) walls.push(([a, z]) => P(1, a, z));
  if (view.back.xm) walls.push(([a, z]) => P(-1, a, z));
  if (view.back.yp) walls.push(([a, z]) => P(a, 1, z));
  if (view.back.ym) walls.push(([a, z]) => P(a, -1, z));
  walls.forEach(at => {
    const panel = [at([-1, lo]), at([1, lo]), at([1, hi]), at([-1, hi])];
    poly(panel, rgb(deep, 0.55), null);
    G.forEach(g => seg(at([g, lo]), at([g, hi]), grid));
    Z.forEach(z => seg(at([-1, z]), at([1, z]), grid));
    poly(panel, null, rim);
  });
  poly(floor, null, rim);

  // The neurons' cutoff lines, traced on the floor
  ctx.setLineDash([3, 3]);
  pg.neurons.forEach((n, i) => {
    const sg = lineInBox(lineParams(n)); if (!sg) return;
    const sel = isSel(pg, i);
    seg(P(sg[0].x, sg[0].y, lo), P(sg[1].x, sg[1].y, lo), rgb(lineColor(pg, i), sel ? 1 : 0.45), sel ? 2.4 : 1.2);
  });
  ctx.setLineDash([]);

  // The surface, far facets first, shaded by a fixed light
  const facets = pg.polys.map((p, i) => {
    const nl = Math.hypot(p.alpha1, p.alpha2, 1);
    const dot = Math.max(0.15, (-p.alpha1 * -0.45 + -p.alpha2 * -0.35 + 0.82) / nl);
    return { p, i, pts: p.verts3D.map(v => P(v.x, v.y, v.z)), c: P(p.cx, p.cy, p.cz), dot };
  }).sort((a, b) => a.c.depth - b.c.depth);
  for (const f of facets) {
    if (f.pts.length < 3) continue;
    const hov = f.i === pg.hover, r = f.p.active / Math.max(1, D);
    const base = mix(l0, l1, hov ? Math.min(1, r + 0.3) : r).map(v => v * (0.62 + 0.38 * f.dot));
    poly(f.pts, rgb(base, 0.94), hov ? rgb(ink) : rgb(ink, 0.22), hov ? 2 : 1);
    if (hov) {
      ctx.setLineDash([3, 3]); seg(P(f.p.cx, f.p.cy, lo), f.c, rgb(ink, 0.7), 1.2); ctx.setLineDash([]);
    }
  }

  // Axis labels: x1 and x2 ticks along the two front floor edges, f up the left side edge
  ctx.fillStyle = rgb(soft);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const name = (q, sub) => {
    ctx.font = NAME_FONT; ctx.fillText(sub ? 'x' : 'f', q.sx - (sub ? 3 : 0), q.sy);
    if (sub) { ctx.font = SUB_FONT; ctx.fillText(sub, q.sx + 4, q.sy + 4); }
  };
  const fy = view.back.yp ? -1 : 1, fx = view.back.xp ? -1 : 1; // the front floor edges
  ctx.font = TICK_FONT;
  // Inner grid lines only, so no label sits on a corner next to another axis's label
  [-0.5, 0, 0.5].forEach(g => {
    const a = P(g, fy * 1.16, lo); ctx.fillText(fmtTick(g), a.sx, a.sy);
    const b = P(fx * 1.16, g, lo); ctx.fillText(fmtTick(g), b.sx, b.sy);
  });
  name(P(0.55, fy * 1.42, lo), '1');
  name(P(fx * 1.42, 0.55, lo), '2');
  // f: up the side corner that sits furthest left on screen
  const corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, y]) => ({ x, y, q: P(x, y, lo) }));
  const side = corners.filter(c => (c.x === fx) !== (c.y === fy)).sort((a, b) => a.q.sx - b.q.sx)[0];
  ctx.textAlign = 'right'; ctx.font = TICK_FONT;
  Z.forEach(z => { const q = P(side.x, side.y, z); ctx.fillText(fmtTick(z), q.sx - 7, q.sy); });
  seg(P(side.x, side.y, lo), P(side.x, side.y, hi), rim);
  const top = P(side.x, side.y, hi);
  ctx.textAlign = 'center'; name({ sx: top.sx - 10, sy: top.sy - 13 });
}

const LIFT = { pitch: [0.42, 0.98], idleMs: 3000, amp: 0.36, periodMs: 10000, easeMs: 2500 };

export function bindLift(pg) {
  const cv = pg.liftEl, cam = pg.cam;
  let drag = null, vel = 0, idleAt = performance.now(), hovering = false, visible = false;
  let sway = null, running = false, timer = 0;

  const wake = () => { idleAt = performance.now(); sway = null; };
  const run = () => {
    clearTimeout(timer); timer = 0;
    if (!running && visible) { running = true; addTicker(tick); }
  };

  // One frame of motion. Returns false to let the loop sleep; when it is only
  // waiting to start rocking, a timer wakes it at the right moment instead.
  function tick(t, dt) {
    let moved = false;
    if (visible && !drag) {
      // Inertia: a released flick keeps turning and slows down
      if (Math.abs(vel) > 2e-5) {
        cam.yaw += vel * dt; vel *= Math.pow(0.9, dt / 16); moved = true; wake();
      } else {
        vel = 0;
        // Idle rocking about wherever the reader left it, eased in so it never jumps
        if (!hovering && !reducedMotion.matches) {
          const wait = idleAt + LIFT.idleMs - t;
          if (wait <= 0) {
            if (!sway) sway = { t0: t, base: cam.yaw };
            const e = t - sway.t0, ramp = e < LIFT.easeMs ? (1 - Math.cos(Math.PI * e / LIFT.easeMs)) / 2 : 1;
            cam.yaw = sway.base + LIFT.amp * ramp * Math.sin(2 * Math.PI * e / LIFT.periodMs);
            moved = true;
          } else {
            timer = setTimeout(run, wait);
          }
        }
      }
    }
    if (moved) { invalidate(pg, V.lift); return true; }
    running = false;
    return false;
  }

  new IntersectionObserver(([en]) => {
    visible = en.isIntersecting;
    if (visible) { wake(); run(); } else { clearTimeout(timer); timer = 0; }
  }).observe(cv);

  cv.addEventListener('pointerenter', () => { hovering = true; wake(); });
  cv.addEventListener('pointerleave', () => { hovering = false; wake(); run(); });
  cv.addEventListener('pointerdown', e => {
    drag = { x: e.clientX, t: e.timeStamp }; vel = 0; wake();
    cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing';
  });
  cv.addEventListener('pointermove', e => {
    if (!drag) return;
    const d = (e.clientX - drag.x) * 0.0085, dt = Math.max(1, e.timeStamp - drag.t);
    cam.yaw += d;
    vel = 0.75 * vel + 0.25 * (d / dt);
    drag = { x: e.clientX, t: e.timeStamp };
    wake(); invalidate(pg, V.lift);
  });
  const end = e => {
    if (!drag) return;
    // A drag that stopped before release doesn't coast
    if (e.type === 'pointercancel' || e.timeStamp - drag.t > 80) vel = 0;
    drag = null; cv.style.cursor = 'grab'; wake(); run();
  };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  cv.addEventListener('keydown', e => {
    const k = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.08], ArrowDown: [0, 0.08] }[e.key];
    if (!k) return;
    e.preventDefault(); vel = 0; wake();
    cam.yaw += k[0];
    cam.pitch = clamp(cam.pitch + k[1], LIFT.pitch[0], LIFT.pitch[1]);
    invalidate(pg, V.lift); run();
  });
}
