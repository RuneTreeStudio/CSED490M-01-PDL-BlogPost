// Element sizes, kept current by one shared ResizeObserver.
//
// Drawing code reads sizes from this cache instead of asking the layout engine
// (clientWidth, getBoundingClientRect) in the middle of a frame, which would
// force a synchronous reflow every time a figure redraws.

const sizes = new WeakMap();
const handlers = new WeakMap();

const ro = new ResizeObserver(entries => {
  for (const en of entries) {
    const { width: w, height: h } = en.contentRect;
    const prev = sizes.get(en.target);
    sizes.set(en.target, { w, h });
    if (!prev || prev.w !== w || prev.h !== h) handlers.get(en.target)?.();
  }
});

/** Current { w, h } of an element in CSS pixels. */
export function sizeOf(el) {
  let s = sizes.get(el);
  if (!s) {
    const r = el.getBoundingClientRect();
    s = { w: r.width, h: r.height };
    sizes.set(el, s);
  }
  return s;
}

/** Track an element's size, calling onResize whenever it changes. */
export function observeSize(el, onResize) {
  if (onResize) handlers.set(el, onResize);
  ro.observe(el);
}
