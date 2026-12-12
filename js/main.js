// Counting the pieces: an interactive explainer on how a one-layer ReLU network
// cuts the plane into flat pieces with straight lines.
//
//   lib/      dom helpers, theme colours, element sizes, the frame loop
//   math/     the geometry engine, starting arrangements, the one-input model
//   figures/  each figure's drawing and its pointer / keyboard handling
//   story/    page state, captions and replies, controls, smooth morphs, the cover
//   ui/       scroll-driven reveal, section tracking, the treasure-map trail

import { $, $$ } from './lib/dom.js';
import { resetColors } from './lib/color.js';
import { observeSize } from './lib/size.js';
import { V, invalidate, setRenderer } from './lib/loop.js';

import { bindPlan } from './figures/plan.js';
import { bindLift } from './figures/lift.js';
import { bindNet } from './figures/net.js';
import { bindRelu } from './figures/relu.js';
import { bindLine } from './figures/line.js';
import { bindCensus } from './figures/census.js';

import { createPage } from './story/state.js';
import { render, viewOf } from './story/render.js';
import { bindLineControls, bindSculptControls, bindCeilingControls } from './story/controls.js';
import { playCover, finishCover } from './story/cover.js';

import { watchSections } from './ui/scroll.js';
import { initTrail } from './ui/trail.js';

const root = document.documentElement;
const book = $('#book');
const pages = $$('.page', book);

// ---------------------------------------------------------------------------
// Pages and their figures
// ---------------------------------------------------------------------------
const PG = {};
for (const el of pages) PG[el.dataset.id] = createPage(el);
const all = Object.values(PG);
const redrawAll = () => all.forEach(pg => invalidate(pg, V.all));

setRenderer(render);

for (const pg of all) {
  if (pg.id === 'cover') { pg.drawOpt = { handles: false }; continue; }
  if (pg.netEl) bindNet(pg);
  if (pg.reluEl) bindRelu(pg);
  if (pg.lineEl) bindLine(pg);
  if (pg.planEl) bindPlan(pg);
  if (pg.liftEl) bindLift(pg);
  if (pg.censusEl) bindCensus(pg);
}
bindLineControls(PG.line);
bindSculptControls(PG.sculpt);
bindCeilingControls(PG.ceiling);

// Redraw just the view that changed size
for (const el of $$('canvas, svg.chart, svg[data-net], svg[data-relu], svg[data-line]', book)) {
  const pg = PG[el.closest('.page').dataset.id], view = viewOf(el);
  observeSize(el, () => invalidate(pg, view));
}

// ---------------------------------------------------------------------------
// Scrolling: reveal, current section, the trail
// ---------------------------------------------------------------------------
root.classList.add('js', 'ready');

const { goTo, IDS } = watchSections(pages, PG, {
  onEnter: pg => {
    invalidate(pg);
    if (pg.id === 'cover') playCover(pg);
  }
});
initTrail(book, pages);

// ---------------------------------------------------------------------------
// Theme, pixel density and fonts: anything that changes how pixels look
// ---------------------------------------------------------------------------
const retheme = () => { resetColors(); redrawAll(); };
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', retheme);
new MutationObserver(retheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

// Moving the window to a screen with a different pixel density
(function watchDensity() {
  matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`)
    .addEventListener('change', () => { redrawAll(); watchDensity(); }, { once: true });
})();

// Canvas text needs the web fonts; redraw once they arrive
document.fonts?.ready.then(redrawAll);

// ---------------------------------------------------------------------------
// Open at the section named in the address, or at the title page
// ---------------------------------------------------------------------------
const start = Math.max(0, IDS.indexOf(location.hash.slice(1)));
if (start > 0) {
  finishCover(PG.cover);
  goTo(start);
}
redrawAll();
