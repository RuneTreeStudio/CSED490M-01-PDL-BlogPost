// The few controls the story needs, each on the one page that uses it.

import { $, $$ } from '../lib/dom.js';
import { invalidate } from '../lib/loop.js';
import { zaslavsky } from '../math/geometry.js';
import { preset, LINE1 } from '../math/presets.js';
import { bindChart } from '../figures/chart.js';
import { checkTask } from './state.js';
import { morph, morphSurface, targetOf } from './morph.js';
import { fmt } from './text.js';

/** Highlight a just-added neuron for a moment. */
function flash(pg, i) {
  pg.flash = i;
  clearTimeout(pg.flashTimer);
  if (i >= 0) pg.flashTimer = setTimeout(() => { pg.flash = -1; invalidate(pg); }, 1400);
}

/** Keep the add / remove buttons, keyboard pick and hover inside the neuron count. */
function syncCount(pg, add, rem, max) {
  const D = pg.neurons.length;
  add.disabled = D >= max;
  rem.disabled = D <= 1;
  if (pg.kb >= D) pg.kb = 0;
  if (pg.hoverLine >= D) pg.hoverLine = -1;
  invalidate(pg);
  checkTask(pg, 'count');
}

// Page II: add and remove neurons on the input line
export function bindLineControls(pg) {
  const add = $('#add1'), rem = $('#remove1');
  add.addEventListener('click', () => {
    const cur = targetOf(pg), D = cur.length;
    if (D >= LINE1.length) return;
    morph(pg, [...cur, { ...LINE1[D] }]);
    flash(pg, D);
    syncCount(pg, add, rem, LINE1.length);
  });
  rem.addEventListener('click', () => {
    const cur = targetOf(pg);
    if (cur.length <= 1) return;
    morph(pg, cur.slice(0, -1));
    flash(pg, -1);
    syncCount(pg, add, rem, LINE1.length);
  });
  syncCount(pg, add, rem, LINE1.length);
}

// Page VI: add and remove neurons; bowl or ridges
export function bindSculptControls(pg) {
  const add = $('#add'), rem = $('#remove'), MAX = 10;
  add.addEventListener('click', () => {
    const cur = targetOf(pg), D = cur.length;
    if (D >= MAX) return;
    // Until the reader moves a line, the bowl re-forms around its circle
    morph(pg, pg.edited ? [...cur, preset(D + 1, pg.kind)[D]] : preset(D + 1, pg.kind));
    flash(pg, D);
    syncCount(pg, add, rem, MAX);
  });
  rem.addEventListener('click', () => {
    const cur = targetOf(pg), D = cur.length;
    if (D <= 1) return;
    morph(pg, pg.edited ? cur.slice(0, -1) : preset(D - 1, pg.kind));
    flash(pg, -1);
    syncCount(pg, add, rem, MAX);
  });
  const shapes = $$('[data-surface]');
  shapes.forEach(b => b.addEventListener('click', () => {
    shapes.forEach(o => o.setAttribute('aria-pressed', String(o === b)));
    morphSurface(pg, b.dataset.surface);
  }));
  syncCount(pg, add, rem, MAX);
}

// Page VII: the D slider, the arrangements, the chart's readout and table
export function bindCeilingControls(pg) {
  const slider = $('#dslider'), dval = $('#dval');
  const rebuild = () => {
    const D = +slider.value;
    dval.textContent = D;
    pg.kb = 0;
    morph(pg, preset(D, pg.kind));
    checkTask(pg, 'count');
  };
  slider.addEventListener('input', rebuild);

  const kinds = $$('[data-kind]');
  kinds.forEach(b => b.addEventListener('click', () => {
    pg.kind = b.dataset.kind;
    kinds.forEach(o => o.setAttribute('aria-pressed', String(o === b)));
    rebuild();
  }));

  $('#numrows').innerHTML = Array.from({ length: 10 }, (_, i) => i + 1)
    .map(d => `<tr><td>${d}</td><td>${zaslavsky(d)}</td><td>${fmt(2 ** d)}</td></tr>`).join('');

  bindChart(pg, d => {
    if (+slider.value === d) return;
    slider.value = d;
    rebuild();
  });
}
