// Figure 1: the ReLU graph. The off half and the on half, the cutoff at zero,
// and an input z the reader drags along the axis (or steps with the arrow keys).

import { setMarkup, setAttr } from '../lib/dom.js';
import { V, invalidate } from '../lib/loop.js';
import { sizeOf } from '../lib/size.js';
import { checkTask } from '../story/state.js';
import { signed } from '../story/text.js';
import { local } from './common.js';

function reluGeom(svg) {
  const { w: W, h: H } = sizeOf(svg), L = 40, R = 18, T = 14, B = 52;
  const pw = W - L - R, ph = H - T - B;
  return {
    W, H, L, T, pw, ph,
    x: z => L + ((z + 2) / 4) * pw,
    y: v => T + ph - ((v + 0.28) / 2.46) * ph,
    z: px => ((px - L) / pw) * 4 - 2
  };
}

export function drawRelu(svg, pg) {
  const g = reluGeom(svg); if (g.pw <= 0 || g.ph <= 0) return;
  const { L, T, pw, ph, x, y } = g, z = pg.z, out = Math.max(0, z), base = T + ph;
  let s = `<rect class="off" x="${L}" y="${T}" width="${x(0) - L}" height="${ph}"/><rect class="on" x="${x(0)}" y="${T}" width="${L + pw - x(0)}" height="${ph}"/>`;
  for (const v of [1, 2]) s += `<line class="grid" x1="${L}" x2="${L + pw}" y1="${y(v)}" y2="${y(v)}"/>`;
  s += `<line class="axis" x1="${L}" x2="${L + pw}" y1="${y(0)}" y2="${y(0)}"/><line class="axis" x1="${L}" x2="${L}" y1="${T}" y2="${base}"/>`;
  for (const v of [0, 1, 2]) s += `<text x="${L - 8}" y="${y(v)}" dy=".32em" text-anchor="end">${v}</text>`;
  for (const t of [-2, -1, 0, 1, 2]) s += `<text x="${x(t)}" y="${base + 18}" text-anchor="${t === -2 ? 'start' : t === 2 ? 'end' : 'middle'}">${t < 0 ? '−' + -t : t}</text>`;
  s += `<text class="cutnote" x="${x(0)}" y="${base + 40}" text-anchor="middle">the cutoff, z = 0</text>`;
  s += `<text class="note" x="${L + pw}" y="${base + 40}" text-anchor="end">input z</text>`;
  s += `<text class="note" x="${L + 8}" y="${T + 16}">max(0, z)</text>`;
  // The input line split into its two pieces, coded as on the pages that follow
  const band = (y(0) + base) / 2;
  for (const [zc, b] of [[-1, '0'], [1, '1']]) s += `<text class="cd" x="${x(zc)}" y="${band}" dy=".32em" text-anchor="middle">${b}</text><rect class="cdbar" x="${x(zc) - 4}" y="${band + 8}" width="8" height="2"/>`;
  s += `<line class="cut" x1="${x(0)}" x2="${x(0)}" y1="${T}" y2="${base}"/>`;
  if (out > 0) s += `<line class="guide" x1="${x(z)}" x2="${x(z)}" y1="${y(0)}" y2="${y(out)}"/><line class="guide" x1="${L}" x2="${x(z)}" y1="${y(out)}" y2="${y(out)}"/>`;
  s += `<text class="note" x="${x(-1)}" y="${y(0) - 14}" text-anchor="middle">off: the output is 0</text>`;
  s += `<text class="note" x="${x(1.05)}" y="${y(0.42)}">on: the output is z</text>`;
  s += `<polyline class="curve" points="${x(-2)},${y(0)} ${x(0)},${y(0)} ${x(2)},${y(2)}"/>`;
  s += `<circle class="handle" cx="${x(z)}" cy="${y(0)}" r="9"/><circle class="pt" cx="${x(z)}" cy="${y(out)}" r="5"/>`;
  const right = z < 1.1;
  if (out > 0) s += `<text class="val" x="${x(z) + (right ? 12 : -12)}" y="${y(out) - 12}" text-anchor="${right ? 'start' : 'end'}">${out.toFixed(2)}</text>`;
  setMarkup(svg, s);
  setAttr(svg, 'aria-valuenow', z.toFixed(2));
  setAttr(svg, 'aria-valuetext', `z = ${signed(z)}, output ${out.toFixed(2)}`);
}

export function bindRelu(pg) {
  const svg = pg.reluEl;
  let dragging = false;
  const set = z => {
    pg.z = Math.round(Math.max(-1.95, Math.min(1.95, z)) * 100) / 100;
    invalidate(pg, V.relu | V.text);
    checkTask(pg, 'edit');
  };
  const fromPointer = e => set(reluGeom(svg).z(local(svg, e).x));
  svg.addEventListener('pointerdown', e => { dragging = true; svg.setPointerCapture(e.pointerId); fromPointer(e); e.preventDefault(); });
  svg.addEventListener('pointermove', e => { if (dragging) fromPointer(e); });
  svg.addEventListener('pointerup', () => { dragging = false; });
  svg.addEventListener('pointercancel', () => { dragging = false; });
  svg.addEventListener('keydown', e => {
    const step = e.shiftKey ? 0.5 : 0.1;
    const k = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step }[e.key];
    if (k !== undefined) { e.preventDefault(); set(pg.z + k); }
    else if (e.key === 'Home') { e.preventDefault(); set(-2); }
    else if (e.key === 'End') { e.preventDefault(); set(2); }
  });
}
