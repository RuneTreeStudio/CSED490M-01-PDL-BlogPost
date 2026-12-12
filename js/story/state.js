// Page state: what each section shows, and how it is kept consistent.

import { $ } from '../lib/dom.js';
import { regions } from '../math/geometry.js';
import { intervals } from '../math/line1d.js';
import { preset, LINE1 } from '../math/presets.js';
import { TASK, REPLY, missing } from './text.js';

/** What each section starts with. */
export const CONFIG = {
  cover:    { D: 0, kind: 'general', named: true },
  relu:     { D: 0, kind: 'general', named: true },
  line:     { D: 1, kind: 'line',    named: true },
  hinge:    { D: 1, kind: 'general', named: true },
  crossing: { D: 2, kind: 'general', named: true },
  missing:  { D: 3, kind: 'general', named: true },
  sculpt:   { D: 6, kind: 'bowl',    named: false },
  ceiling:  { D: 8, kind: 'general', named: false }
};

export function createPage(el) {
  const id = el.dataset.id, c = CONFIG[id], oneD = c.kind === 'line';
  const pg = {
    id, el,
    kind: c.kind,
    named: c.named,
    oneD,
    surface: 'bowl',
    ridge: 0,                // 0 = bowl, 1 = ridges; tweened in between
    neurons: oneD ? LINE1.slice(0, c.D).map(n => ({ ...n })) : preset(c.D, c.kind),
    polys: [],
    hover: -1,               // index of the piece pointed at
    hoverLine: -1,           // index of the line / neuron pointed at
    flash: -1,               // a just-added neuron, highlighted briefly
    kb: 0,                   // the line picked from the keyboard
    kbFocus: false,
    ghost: null,             // lines still sliding in (their handles are hidden)
    anim: null,              // the running morph, if any
    z: -0.8,                 // figure 1's input
    cam: { yaw: -0.62, pitch: 0.64 },
    zb: null,                // the lifted view's box, grown to fit and never shrunk
    done: false,
    edited: false,
    visible: false,
    drawOpt: {},

    planEl: $('[data-plan]', el),
    liftEl: $('[data-lift]', el),
    chartEl: $('[data-chart]', el),
    netEl: $('[data-net]', el),
    reluEl: $('[data-relu]', el),
    lineEl: $('[data-line]', el),
    capEl: $('[data-cap]', el),
    taskEl: $('.task', el),
    replyEl: $('.reply', el),
    censusEl: $('.census', el)
  };
  recompute(pg);
  pg.missing0 = id === 'missing' ? missing(pg).join() : '';
  return pg;
}

/** Re-cut the square (or the input line) after the neurons changed. */
export function recompute(pg) {
  pg.polys = pg.oneD ? intervals(pg.neurons) : regions(pg.neurons, pg.ridge);
  if (pg.hover >= pg.polys.length) pg.hover = -1;
}

export function showReply(pg) {
  if (!pg.replyEl) return;
  const t = REPLY[pg.id](pg);
  if (pg.replyEl.textContent !== t) pg.replyEl.textContent = t;
  pg.replyEl.classList.add('show');
}

/** Mark the page's task done the first time its test passes. */
export function checkTask(pg, ev) {
  if (pg.done || !TASK[pg.id] || !TASK[pg.id](pg, ev)) return;
  pg.done = true;
  pg.taskEl.classList.add('done');
  showReply(pg);
}
