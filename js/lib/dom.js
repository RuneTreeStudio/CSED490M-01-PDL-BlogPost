// Small DOM and math helpers shared by every module.

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/** Clamp to the draggable part of the square by default. */
export const clamp = (v, a = -0.95, b = 0.95) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;

export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

export const easeInOutCubic = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const easeOutCubic = t => 1 - (1 - t) ** 3;

/** Replace an element's markup only when it actually changed. */
const lastMarkup = new WeakMap();
export function setMarkup(el, html) {
  if (lastMarkup.get(el) === html) return;
  lastMarkup.set(el, html);
  el.innerHTML = html;
}

/** Set an attribute only when its value changes (avoids needless style work). */
export function setAttr(el, name, value) {
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}
