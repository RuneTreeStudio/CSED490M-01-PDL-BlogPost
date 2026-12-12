// Figure 5's census: all eight on-off patterns, the missing one struck through.
// Pointing at (or focusing) a pattern highlights its piece in the square.

import { $$ } from '../lib/dom.js';
import { invalidate } from '../lib/loop.js';
import { NAMED } from './common.js';

export function drawCensus(el, pg) {
  const D = pg.neurons.length, have = new Set(pg.polys.map(p => p.code));
  const key = `${D}:${[...have].sort().join()}`;
  if (key !== pg.censusKey) {
    pg.censusKey = key;
    let h = '';
    for (let m = 0; m < 2 ** D; m++) {
      const c = m.toString(2).padStart(D, '0');
      const bits = [...c].map((b, k) => `<b style="--c:var(${NAMED[k]})">${b}</b>`).join('');
      h += have.has(c)
        ? `<button class="c" data-code="${c}" aria-label="Pattern ${c}, has a piece">${bits}</button>`
        : `<span class="c gone" role="img" aria-label="Pattern ${c}, no piece">${bits}</span>`;
    }
    el.innerHTML = h;
  }
  const hc = pg.polys[pg.hover] ? pg.polys[pg.hover].code : null;
  for (const b of $$('button.c', el)) b.classList.toggle('on', b.dataset.code === hc);
}

export function bindCensus(pg) {
  const el = pg.censusEl;
  const pick = t => {
    const b = t.closest?.('button.c'); if (!b) return;
    pg.hover = pg.polys.findIndex(p => p.code === b.dataset.code);
    invalidate(pg);
  };
  const clear = () => { pg.hover = -1; invalidate(pg); };
  el.addEventListener('pointerover', e => pick(e.target));
  el.addEventListener('focusin', e => pick(e.target));
  el.addEventListener('click', e => pick(e.target));
  el.addEventListener('pointerleave', clear);
  el.addEventListener('focusout', clear);
}
