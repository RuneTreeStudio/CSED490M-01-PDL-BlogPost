// The network: inputs → hidden ReLU neurons → f. Edge width follows |w|.
// Pointing at a neuron highlights its line in the other views; pointing at a
// piece lights up the neurons that are on there.

import { setMarkup, setAttr } from '../lib/dom.js';
import { invalidate } from '../lib/loop.js';
import { sizeOf } from '../lib/size.js';
import { lineParams } from '../math/geometry.js';
import { count } from '../story/text.js';
import { local, lineVar, isSel } from './common.js';

function netGeom(svg, D, named, ni = 2) {
  const { w: W, h: H } = sizeOf(svg), lab = named ? 18 : 0;
  const sp = D > 1 ? Math.min(78, (H - 40 - lab) / (D - 1)) : 0;
  const rh = D > 1 ? Math.max(5, Math.min(14, sp * 0.36)) : 14;
  const ri = Math.max(9.5, Math.min(14, W * 0.085));
  return {
    W, H, rh, ri, xi: W * 0.17, xh: W * 0.52, xo: W * 0.85,
    hy: i => H / 2 - lab / 2 + (i - (D - 1) / 2) * sp,
    iy: k => (ni === 1 ? H / 2 : H / 2 + (k ? 1 : -1) * Math.min(56, H * 0.18))
  };
}

const label = (x, y, t, sub, cls = '') =>
  `<text class="${cls}" x="${x}" y="${y}" text-anchor="middle" dy=".32em">${t}${sub ? `<tspan dy="4" font-size="10">${sub}</tspan>` : ''}</text>`;

export function drawNet(svg, pg) {
  const D = pg.neurons.length, ni = pg.oneD ? 1 : 2, g = netGeom(svg, D, pg.named, ni);
  if (!g.W || !g.H) return;
  const hp = pg.polys[pg.hover], bits = hp ? hp.bits : null;
  let edges = '', nodes = '';
  pg.neurons.forEach((n, i) => {
    const ws = pg.oneD ? [0.75] : (lp => [lp.w1, lp.w2])(lineParams(n)), y = g.hy(i), c = lineVar(pg, i), sel = isSel(pg, i);
    const on = bits ? bits[i] === 1 : null, r = g.rh;
    const inOp = on === null ? (sel ? 0.95 : 0.5) : on ? 0.9 : 0.14;
    ws.forEach((w, k) => {
      edges += `<line x1="${g.xi}" y1="${g.iy(k)}" x2="${g.xh}" y2="${y}" style="stroke:${c};stroke-width:${(0.6 + 2.2 * Math.abs(w)).toFixed(2)};opacity:${inOp}"/>`;
    });
    edges += `<line x1="${g.xh}" y1="${y}" x2="${g.xo}" y2="${g.H / 2}" style="stroke:${on ? c : 'var(--ink-soft)'};stroke-width:${on ? 2.2 : 1.2};opacity:${on === null ? 0.5 : on ? 1 : 0.14}"/>`;
    if (sel) nodes += `<circle cx="${g.xh}" cy="${y}" r="${r + 4.5}" style="fill:none;stroke:${c};stroke-width:1.5;opacity:.55"/>`;
    nodes += `<circle cx="${g.xh}" cy="${y}" r="${r}" style="fill:${on ? c : 'var(--paper)'};stroke:${c};stroke-width:${sel ? 2.6 : 1.6}"/>`;
    nodes += `<path d="M${g.xh - r * 0.56} ${y + r * 0.3}H${g.xh}L${g.xh + r * 0.56} ${y - r * 0.4}" style="fill:none;stroke:${on ? 'var(--paper)' : c};stroke-width:${r > 8 ? 1.7 : 1.2};stroke-linecap:round;stroke-linejoin:round"/>`;
    if (pg.named) nodes += label(g.xh, y + r + 13, 'h', i + 1, 'hl');
  });
  for (let k = 0; k < ni; k++) nodes += `<circle class="io" cx="${g.xi}" cy="${g.iy(k)}" r="${g.ri}"/>` + label(g.xi, g.iy(k) - 1, 'x', ni === 1 ? '' : k + 1);
  nodes += `<circle class="io" cx="${g.xo}" cy="${g.H / 2}" r="${g.ri}"/>` + label(g.xo, g.H / 2 - 1, 'f');
  setMarkup(svg, edges + nodes);
  setAttr(svg, 'aria-label', `The network: ${ni === 1 ? 'input x' : 'inputs x1 and x2'}, ${count(D, 'hidden neuron')}, and the output f. Point at a neuron to see its line.`);
}

export function bindNet(pg) {
  const svg = pg.netEl;
  const pick = e => {
    const D = pg.neurons.length, g = netGeom(svg, D, pg.named, pg.oneD ? 1 : 2), p = local(svg, e);
    let best = -1, bd = Math.max(g.rh + 8, 16);
    for (let i = 0; i < D; i++) {
      const d = Math.hypot(p.x - g.xh, p.y - g.hy(i));
      if (d < bd) { bd = d; best = i; }
    }
    if (best !== pg.hoverLine) { pg.hoverLine = best; invalidate(pg); }
  };
  svg.addEventListener('pointermove', pick);
  svg.addEventListener('pointerdown', pick);
  svg.addEventListener('pointerleave', e => {
    if (e.pointerType === 'mouse' && pg.hoverLine !== -1) { pg.hoverLine = -1; invalidate(pg); }
  });
}
