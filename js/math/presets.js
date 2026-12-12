// Starting arrangements of lines (two inputs) and neurons (one input).

import { clamp } from '../lib/dom.js';

/** Ten lines in general position: no two parallel, no three through one point. */
const GENERAL = [
  { p1: { x: -0.92, y: -0.35 }, p2: { x: 0.88, y: 0.48 }, v: 0.85 },
  { p1: { x: -0.45, y: 0.92 }, p2: { x: 0.52, y: -0.92 }, v: 0.85 },
  { p1: { x: 0.88, y: -0.38 }, p2: { x: -0.78, y: 0.42 }, v: 0.85 },
  { p1: { x: -0.92, y: 0.65 }, p2: { x: 0.92, y: 0.55 }, v: 0.75 },
  { p1: { x: -0.68, y: -0.92 }, p2: { x: -0.52, y: 0.92 }, v: 0.75 },
  { p1: { x: 0.62, y: 0.92 }, p2: { x: 0.58, y: -0.92 }, v: 0.70 },
  { p1: { x: -0.92, y: -0.65 }, p2: { x: 0.92, y: -0.58 }, v: 0.70 },
  { p1: { x: -0.90, y: 0.10 }, p2: { x: 0.15, y: 0.90 }, v: 0.65 },
  { p1: { x: 0.90, y: -0.10 }, p2: { x: -0.15, y: -0.90 }, v: 0.65 },
  { p1: { x: -0.20, y: 0.92 }, p2: { x: 0.92, y: -0.20 }, v: 0.65 }
];

const edge = v => clamp(v, -0.92, 0.92);

/**
 * `count` neurons arranged as:
 *  'bowl'       – tangent to a circle, lifting the sheet into a faceted bowl
 *  'parallel'   – all parallel
 *  'concurrent' – all through one point
 *  'general'    – general position (the default)
 */
export function preset(count, kind) {
  const out = [];
  for (let i = 0; i < count; i++) {
    if (kind === 'bowl') {
      const a = (2 * Math.PI * i) / count + 0.2, r = 0.24 + (i % 2) * 0.14;
      const cx = r * Math.cos(a), cy = r * Math.sin(a), tx = -Math.sin(a), ty = Math.cos(a);
      out.push({
        p1: { x: edge(cx - tx * 0.85), y: edge(cy - ty * 0.85) },
        p2: { x: edge(cx + tx * 0.85), y: edge(cy + ty * 0.85) },
        v: 0.8
      });
    } else if (kind === 'parallel') {
      const o = -0.68 + (1.36 * (i + 0.5)) / count;
      out.push({ p1: { x: -0.88, y: edge(o - 0.22) }, p2: { x: 0.88, y: edge(o + 0.22) }, v: 0.85 });
    } else if (kind === 'concurrent') {
      const a = (Math.PI * i) / count + 0.18, dx = 0.88 * Math.cos(a), dy = 0.88 * Math.sin(a);
      out.push({ p1: { x: -dx, y: -dy }, p2: { x: dx, y: dy }, v: 0.85 });
    } else {
      const t = GENERAL[i % GENERAL.length];
      out.push({ p1: { ...t.p1 }, p2: { ...t.p2 }, v: t.v });
    }
  }
  return out;
}

/** One input: neuron i is h = max(0, s·(x − c)), cutoff at x = c, output weight v. */
export const LINE1 = [
  { c: -0.45, s: 1, v: 0.9 }, { c: 0.15, s: -1, v: 0.8 }, { c: 0.5, s: 1, v: 1.6 },
  { c: -0.78, s: -1, v: 0.7 }, { c: 0.78, s: 1, v: -1.4 }, { c: -0.12, s: 1, v: -0.7 }
];

/** A deep copy of a neuron (one or two inputs). */
export const copyNeuron = n => (n.p1 ? { ...n, p1: { ...n.p1 }, p2: { ...n.p2 } } : { ...n });
