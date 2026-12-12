// Colours come from the CSS tokens, resolved for the current theme, so the
// canvases always match the stylesheet. Resolved values are cached until the
// theme changes (see resetColors).

let probe = null;
let cache = new Map();

/** A CSS custom property (e.g. '--ink') as an [r, g, b] triple. */
export function col(name) {
  let c = cache.get(name);
  if (!c) {
    if (!probe) {
      probe = document.createElement('i');
      probe.style.display = 'none';
      document.body.appendChild(probe);
    }
    probe.style.color = `var(${name})`;
    const m = getComputedStyle(probe).color.match(/[\d.]+/g) || [0, 0, 0];
    c = m.slice(0, 3).map(Number);
    cache.set(name, c);
  }
  return c;
}

export const resetColors = () => { cache = new Map(); };

export const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
