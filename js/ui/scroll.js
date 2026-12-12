// The book is one continuous scroll. Three observers watch the sections:
//  - reveal:  each section builds in as it enters view (from below when scrolling
//             down, from above when scrolling back up), and replays only after
//             it has left the screen completely;
//  - reading: the section crossing the middle of the screen is the current one,
//             named in the address bar;
//  - nearby:  sections near the viewport are drawn; the rest wait.

import { $, $$, reducedMotion } from '../lib/dom.js';
import { setVisible, invalidate } from '../lib/loop.js';

export function watchSections(pages, PG, { onEnter } = {}) {
  const IDS = pages.map(p => p.dataset.id);
  let cur = -1;

  const reveal = new IntersectionObserver(entries => {
    for (const en of entries) {
      const el = en.target;
      if (en.isIntersecting) {
        if (!el.classList.contains('in-view')) {
          el.classList.toggle('from-above', en.boundingClientRect.top < 0);
          el.classList.add('in-view');
        }
      } else if (en.intersectionRatio === 0) {
        el.classList.remove('in-view', 'from-above');
      }
    }
  }, { rootMargin: '0px 0px -12% 0px' });

  const reading = new IntersectionObserver(entries => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      const i = pages.indexOf(en.target);
      if (i === cur) continue;
      cur = i;
      document.body.dataset.page = IDS[i];
      try {
        history.replaceState(null, '', i ? `#${IDS[i]}` : location.pathname + location.search);
      } catch { /* sandboxed frames may refuse */ }
      onEnter?.(PG[IDS[i]]);
    }
  }, { rootMargin: '-50% 0px -50% 0px' });

  const nearby = new IntersectionObserver(entries => {
    for (const en of entries) setVisible(PG[en.target.dataset.id], en.isIntersecting);
  }, { rootMargin: '50% 0px 50% 0px' });

  for (const el of pages) { reveal.observe(el); reading.observe(el); nearby.observe(el); }

  // Jumping to a section (from the address, or a contents link)
  function goTo(i, focus, smooth) {
    const el = pages[Math.max(0, Math.min(pages.length - 1, i))];
    const pg = PG[el.dataset.id];
    setVisible(pg, true); invalidate(pg);
    el.scrollIntoView({ behavior: smooth && !reducedMotion.matches ? 'smooth' : 'instant', block: 'start' });
    if (focus) $('h1, h2', el)?.focus({ preventScroll: true });
  }
  for (const a of $$('[data-go]')) {
    a.addEventListener('click', e => { e.preventDefault(); goTo(+a.dataset.go, true, true); });
  }
  window.addEventListener('hashchange', () => {
    const i = IDS.indexOf(location.hash.slice(1));
    if (i >= 0) goTo(i, false, true);
  });

  return { goTo, IDS };
}
