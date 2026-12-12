// The words: live captions under each figure, each page's task test, and the
// reply a reader earns by doing it.

import { lineParams, missingCodes, zaslavsky } from '../math/geometry.js';
import { NAMED } from '../figures/common.js';

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const fmt = n => n.toLocaleString('en-US');
export const num = n => (n <= 10 ? WORDS[n] : fmt(n));
export const count = (n, w) => `${num(n)} ${w}${n === 1 ? '' : 's'}`;
export const cap1 = t => t.charAt(0).toUpperCase() + t.slice(1);
export const signed = v => (v < 0 ? '−' : '') + Math.abs(v).toFixed(2);
export const lead = pg => cap1(`${count(pg.neurons.length, 'line')}, ${count(pg.polys.length, 'piece')}`);
export const missing = pg => missingCodes(pg.neurons.length, pg.polys);

const codeHTML = (code, pg) =>
  `<span class="code">${[...code].map((b, k) => `<b style="--c:var(${pg.named && k < 3 ? NAMED[k] : '--edge'})">${b}</b>`).join('')}</span>`;

function planeHTML(p) {
  if (!p.active) return '<span class="m"><i>f</i> = 0</span>, flat on the floor';
  const terms = [[p.alpha1, '<i>x</i><sub>1</sub>'], [p.alpha2, '<i>x</i><sub>2</sub>'], [p.beta, '']];
  const body = terms.map(([v, x], k) => (k ? (v < 0 ? ' − ' : ' + ') : v < 0 ? '−' : '') + Math.abs(v).toFixed(2) + x).join('');
  return `the plane <span class="m"><i>f</i> = ${body}</span>`;
}

const neuronLead = pg => cap1(`${count(pg.neurons.length, 'neuron')}, ${count(pg.neurons.length, 'line')}, ${count(pg.polys.length, 'piece')}`);

function neuronHTML(pg, i) {
  const lp = lineParams(pg.neurons[i]);
  const t = (v, x, first) => (first ? (v < 0 ? '−' : '') : v < 0 ? ' − ' : ' + ') + Math.abs(v).toFixed(2) + x;
  return `<span class="m"><i>h</i><sub>${i + 1}</sub> = max(0, ${t(lp.w1, '<i>x</i><sub>1</sub>', true)}${t(lp.w2, '<i>x</i><sub>2</sub>')}${t(lp.b, '')})</span>; its line is where the sum inside is zero.`;
}

const neuronNote = pg => (pg.hoverLine >= 0 && pg.neurons[pg.hoverLine] ? ` ${neuronHTML(pg, pg.hoverLine)}` : '');
const hovered = pg => (pg.hover >= 0 && pg.polys[pg.hover] ? ` Piece ${codeHTML(pg.polys[pg.hover].code, pg)} is ${planeHTML(pg.polys[pg.hover])}.` : '');

// ---------------------------------------------------------------------------
// Captions, rewritten live as the reader works the figure
// ---------------------------------------------------------------------------
export const CAPTION = {
  cover: pg => `${lead(pg)}.`,
  relu: pg => {
    const z = pg.z;
    if (Math.abs(z) < 0.005) return 'At the cutoff, <span class="m"><i>z</i> = 0</span>, the output is exactly zero.';
    return z < 0
      ? `At <span class="m"><i>z</i> = ${signed(z)}</span> the neuron is off: <span class="m">max(0, ${signed(z)}) = 0</span>.`
      : `At <span class="m"><i>z</i> = ${signed(z)}</span> the neuron is on: <span class="m">max(0, ${signed(z)}) = ${signed(z)}</span>.`;
  },
  line: pg => {
    const D = pg.neurons.length, n = pg.polys.length;
    let note = ' The thin lines are each neuron’s share, <span class="m"><i>v</i><sub>i</sub><i>h</i><sub>i</sub></span>; the thick line is their sum, <i>f</i>.';
    const i = pg.hoverLine, q = pg.polys[pg.hover];
    if (i >= 0 && pg.neurons[i]) {
      const nn = pg.neurons[i], c = signed(nn.c), a = Math.abs(nn.c).toFixed(2);
      const inside = nn.s > 0 ? `<i>x</i> ${nn.c < 0 ? '+' : '−'} ${a}` : `${c} − <i>x</i>`;
      note = ` <span class="m"><i>h</i><sub>${i + 1}</sub> = max(0, ${inside})</span>, with its cutoff at <span class="m"><i>x</i> = ${c}</span>.`;
    } else if (q) note = ` Piece ${codeHTML(q.code, pg)}: ${q.active ? `${count(q.active, 'neuron')} on` : 'every neuron off'}, so <i>f</i> is one straight segment here.`;
    return `${cap1(`${count(D, 'neuron')}, ${count(D, 'cutoff point')}, ${count(n, 'piece')}`)}, out of ${fmt(2 ** D)} on-off patterns.${note}`;
  },
  hinge: pg => `${neuronLead(pg)}.${neuronNote(pg) || hovered(pg) || ` ${neuronHTML(pg, 0)}`}`,
  crossing: pg => `${neuronLead(pg)}.${neuronNote(pg) || hovered(pg)}`,
  missing: pg => {
    const n = missing(pg).length;
    return `${neuronLead(pg)}, eight patterns. The struck-through ${n === 1 ? 'pattern has' : 'patterns have'} no piece.${neuronNote(pg)}`;
  },
  sculpt: pg => `${neuronLead(pg)}, lifted into ${pg.surface === 'bowl' ? 'a bowl' : 'ridges'}.${neuronNote(pg)}`,
  ceiling: pg => {
    const D = pg.neurons.length, act = pg.polys.length, zb = zaslavsky(D);
    let note = '';
    if (pg.kind === 'parallel') note = ' Parallel lines can only ever make <span class="m"><i>D</i> + 1</span>.';
    else if (pg.kind === 'concurrent') note = ' Lines through one point make <span class="m">2<i>D</i></span>.';
    else if (act < zb) note = ` The ceiling is ${zb}; some crossings fall outside the square.`;
    return `The most pieces <i>D</i> lines can make, against the <span class="m">2<sup><i>D</i></sup></span> on-off patterns. This arrangement of ${count(D, 'line')} makes ${count(act, 'piece')} inside the square.${note}`;
  }
};

// ---------------------------------------------------------------------------
// Tasks: has the reader done what the page asked? (Never blocks scrolling on.)
// ---------------------------------------------------------------------------
export const TASK = {
  relu: pg => pg.z > 0,
  line: pg => pg.neurons.length >= 3,
  hinge: (pg, ev) => ev === 'edit',
  crossing: (pg, ev) => ev === 'edit' && pg.polys.length < 4,
  missing: (pg, ev) => ev === 'edit' && missing(pg).join() !== pg.missing0,
  sculpt: pg => pg.neurons.length >= 8,
  ceiling: pg => pg.neurons.length === 10
};

// ---------------------------------------------------------------------------
// Replies, shown once a task is done and kept current afterwards
// ---------------------------------------------------------------------------
export const REPLY = {
  relu: () => 'Below the cutoff the output is pinned at zero; above it, the output is z itself. Everything that follows is built from this one bend.',
  line: pg => {
    const D = pg.neurons.length;
    return `${cap1(count(D, 'neuron'))}, at most ${num(D + 1)} pieces. Each new cutoff splits just one interval in two, so a line never holds more than D + 1 pieces, out of ${fmt(2 ** D)} on-off patterns. Turn the page to add a second input.`;
  },
  hinge: () => 'Every position of the line is a different choice of w₁, w₂ and b. Yet there are always two pieces, and the sheet bends only along the line.',
  crossing: pg => (pg.polys.length < 4
    ? `${cap1(count(pg.polys.length, 'piece'))}. The fourth pattern hasn’t become impossible; its piece now lies outside the square.`
    : 'Four pieces again: the crossing is back inside the square.'),
  missing: pg => {
    const m = missing(pg);
    if (m.length > 1) return `Now ${num(m.length)} patterns are missing, because a crossing point has left the square. Bring it back inside and one returns.`;
    if (m.join() === pg.missing0) return 'The first pattern is missing again. Some pattern is always left out: three lines never make all eight.';
    return 'A different pattern is missing now. You can choose which one, but you can never keep all eight.';
  },
  sculpt: () => 'Rounder, but every piece is still perfectly flat. A shallow network only gets smoother by adding pieces.',
  ceiling: () => 'Ten neurons: at most 56 pieces, out of 1,024 on-off patterns. Almost every pattern is impossible.'
};
