// Figure 7: the polynomial ceiling. The most pieces D lines can make (Zaslavsky)
// against the 2^D on-off patterns, with the current arrangement's own count.
// Pointing shows a readout for that D; clicking picks it.

import { setMarkup } from '../lib/dom.js';
import { sizeOf } from '../lib/size.js';
import { zaslavsky } from '../math/geometry.js';
import { fmt, count } from '../story/text.js';
import { local } from './common.js';

function chartGeom(svg) {
  const { w: W, h: H } = sizeOf(svg), L = 34, R = 14, T = 12, B = 46;
  const pw = W - L - R, ph = H - T - B;
  return { W, H, L, R, T, B, pw, ph, x: d => L + ((d - 1) / 9) * pw, y: v => T + ph - (v / 64) * ph };
}

/** The D (1–10) nearest a pointer's x position. */
const dAt = (g, px) => Math.max(1, Math.min(10, Math.round(((px - g.L) / g.pw) * 9) + 1));

export function drawChart(svg, pg) {
  const g = chartGeom(svg); if (g.pw <= 0 || g.ph <= 0) return;
  const { W, H, L, T, pw, ph, x, y } = g, D = pg.neurons.length, act = pg.polys.length, zb = zaslavsky(D);
  const narrow = W < 420;
  let s = `<defs><clipPath id="plotclip"><rect x="${L - 6}" y="${T - 7}" width="${pw + 12}" height="${ph + 14}"/></clipPath></defs>`;
  for (const v of [0, 16, 32, 48, 64]) {
    s += `<line class="grid" x1="${L}" x2="${L + pw}" y1="${y(v)}" y2="${y(v)}"/><text class="tick" x="${L - 8}" y="${y(v)}" dy=".32em" text-anchor="end">${v}</text>`;
  }
  for (let d = 1; d <= 10; d++) {
    if (narrow && d % 2 && d !== D) continue;
    s += `<text class="tick${d === D ? ' cur' : ''}" x="${x(d)}" y="${T + ph + 20}" text-anchor="middle">${d}</text>`;
  }
  s += `<text class="axis" x="${L + pw}" y="${H - 4}" text-anchor="end">Lines, D</text>`;
  s += `<line class="curl" x1="${x(D)}" x2="${x(D)}" y1="${T}" y2="${T + ph}"/>`;
  const xh = pg.chartHover ?? -1; // keep the crosshair through redraws
  s += `<line class="xh" x1="${xh >= 0 ? x(xh) : 0}" x2="${xh >= 0 ? x(xh) : 0}" y1="${T}" y2="${T + ph}" visibility="${xh >= 0 ? 'visible' : 'hidden'}"/>`;
  const pat = [], bnd = [];
  for (let d = 1; d <= 10; d++) { pat.push(`${x(d)},${y(2 ** d)}`); bnd.push(`${x(d)},${y(zaslavsky(d))}`); }
  s += `<g clip-path="url(#plotclip)"><polyline class="pat" points="${pat.join(' ')}"/>`;
  for (let d = 1; d <= 6; d++) s += `<circle class="pring" cx="${x(d)}" cy="${y(2 ** d)}" r="4"/>`;
  s += `</g>`;
  s += narrow
    ? `<text class="lab" x="${L + pw}" y="${T + 12}" text-anchor="end">2<tspan dy="-5" font-size="10">D</tspan><tspan dy="5">: ${fmt(2 ** 10)} at D = 10</tspan></text>`
    : `<text class="lab" x="${x(6) + 10}" y="${T + 12}">2<tspan dy="-5" font-size="10">D</tspan><tspan dy="5"> reaches ${fmt(2 ** 10)} at D = 10</tspan></text>`;
  s += `<polyline class="bound" points="${bnd.join(' ')}"/>`;
  for (let d = 1; d <= 10; d++) s += `<circle class="bdot" cx="${x(d)}" cy="${y(zaslavsky(d))}" r="${d === D ? 6 : 4}"/>`;
  s += `<circle class="adot" cx="${x(D)}" cy="${y(act)}" r="5"/>`;
  const lx = D > 7 ? x(D) - 10 : x(D) + 10, anchor = D > 7 ? 'end' : 'start';
  s += `<text class="val" x="${lx}" y="${y(zb) - 8}" text-anchor="${anchor}">${zb}</text>`;
  if (act !== zb) s += `<text class="val" x="${lx}" y="${y(act) + 16}" text-anchor="${anchor}">${act}</text>`;
  setMarkup(svg, s);
}

/** The hover readout, and click-to-pick (onPick receives the chosen D). */
export function bindChart(pg, onPick) {
  const svg = pg.chartEl, tip = svg.parentElement.querySelector('.tip');
  const row = (k, v, label, shape) => `<p><span class="lk" style="--k:var(${k})${shape}"></span><strong>${v}</strong><span>${label}</span></p>`;
  const crosshair = d => {
    pg.chartHover = d;
    const xh = svg.querySelector('.xh'); if (!xh) return;
    if (d < 0) { xh.setAttribute('visibility', 'hidden'); return; }
    const x = chartGeom(svg).x(d);
    xh.setAttribute('x1', x); xh.setAttribute('x2', x); xh.setAttribute('visibility', 'visible');
  };

  svg.addEventListener('pointermove', e => {
    const g = chartGeom(svg), p = local(svg, e), d = dAt(g, p.x);
    crosshair(d);
    let h = `<p class="head">With ${count(d, 'line')}</p>` + row('--terracotta', zaslavsky(d), 'most pieces', '') + row('--teal', fmt(2 ** d), 'on-off patterns', '');
    if (d === pg.neurons.length) h += row('--ink', pg.polys.length, 'in this arrangement', ';height:8px;width:8px;border-radius:50%');
    if (tip.innerHTML !== h) tip.innerHTML = h;
    tip.hidden = false;
    const tw = tip.offsetWidth, left = g.x(d) + 14 + tw > p.w ? g.x(d) - 14 - tw : g.x(d) + 14;
    tip.style.left = `${left}px`;
    tip.style.top = `${Math.max(0, p.y - 40)}px`;
  });
  svg.addEventListener('pointerleave', () => { tip.hidden = true; crosshair(-1); });
  svg.addEventListener('click', e => onPick(dAt(chartGeom(svg), local(svg, e).x)));
}
