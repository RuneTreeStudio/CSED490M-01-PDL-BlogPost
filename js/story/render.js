// Draw the views of a page that are stale. Called by the frame loop.

import { V } from '../lib/loop.js';
import { drawPlan } from '../figures/plan.js';
import { drawLift } from '../figures/lift.js';
import { drawNet } from '../figures/net.js';
import { drawRelu } from '../figures/relu.js';
import { drawLine } from '../figures/line.js';
import { drawChart } from '../figures/chart.js';
import { drawCensus } from '../figures/census.js';
import { CAPTION } from './text.js';
import { showReply } from './state.js';

export function render(pg, mask) {
  if (mask & V.plan && pg.planEl) drawPlan(pg.planEl, pg, pg.drawOpt);
  if (mask & V.lift && pg.liftEl) drawLift(pg.liftEl, pg);
  if (mask & V.chart && pg.chartEl) drawChart(pg.chartEl, pg);
  if (mask & V.net && pg.netEl) drawNet(pg.netEl, pg);
  if (mask & V.relu && pg.reluEl) drawRelu(pg.reluEl, pg);
  if (mask & V.line && pg.lineEl) drawLine(pg.lineEl, pg);
  if (mask & V.census && pg.censusEl) drawCensus(pg.censusEl, pg);
  if (mask & V.text) {
    // The cover's caption is written by its own animation (cover.js)
    if (pg.capEl && pg.id !== 'cover') {
      const html = CAPTION[pg.id](pg);
      if (html !== pg.capHTML) { pg.capHTML = html; pg.capEl.innerHTML = html; }
    }
    if (pg.done) showReply(pg);
  }
}

/** Which view an element is, for redrawing just that view when it resizes. */
export function viewOf(el) {
  if (el.matches('[data-plan]')) return V.plan;
  if (el.matches('[data-lift]')) return V.lift;
  if (el.matches('[data-chart]')) return V.chart;
  if (el.matches('[data-net]')) return V.net;
  if (el.matches('[data-relu]')) return V.relu;
  if (el.matches('[data-line]')) return V.line;
  return V.all;
}
