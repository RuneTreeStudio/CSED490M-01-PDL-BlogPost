// Geometry engine: line arrangements in the square [-1, 1]², Sutherland–Hodgman
// clipping, and the shallow ReLU network f(x) = Σ vᵢ · max(0, wᵢ·x + bᵢ).
//
// A neuron is { p1, p2, v }: its cutoff line runs through p1 and p2, and v is
// its output weight.

const EPS = 1e-9;
const SQUARE = [{ x: -1, y: -1 }, { x: 1, y: -1 }, { x: 1, y: 1 }, { x: -1, y: 1 }];

/** w1·x + w2·y + b = 0, unit normal pointing 90° counter-clockwise from p1→p2. */
export function lineParams(n) {
  const dx = n.p2.x - n.p1.x, dy = n.p2.y - n.p1.y, len = Math.hypot(dx, dy) || 1e-6;
  const w1 = -dy / len, w2 = dx / len;
  return { w1, w2, b: -(w1 * n.p1.x + w2 * n.p1.y) };
}

/** Keep the part of a convex polygon where sign·(w1·x + w2·y + b) ≥ 0. */
export function clipHalf(poly, w1, w2, b, sign) {
  const out = [], n = poly.length;
  for (let i = 0; i < n; i++) {
    const cur = poly[i], prev = poly[(i + n - 1) % n];
    const dc = sign * (w1 * cur.x + w2 * cur.y + b), dp = sign * (w1 * prev.x + w2 * prev.y + b);
    if (dc >= -EPS) {
      if (dp < -EPS) { const t = dp / (dp - dc); out.push({ x: prev.x + t * (cur.x - prev.x), y: prev.y + t * (cur.y - prev.y) }); }
      out.push(cur);
    } else if (dp >= -EPS) {
      const t = dp / (dp - dc); out.push({ x: prev.x + t * (cur.x - prev.x), y: prev.y + t * (cur.y - prev.y) });
    }
  }
  return out;
}

/** Area and centroid of a simple polygon. */
export function polyGeom(v) {
  if (v.length < 3) return { area: 0, cx: 0, cy: 0 };
  let a2 = 0, cx = 0, cy = 0;
  for (let i = 0; i < v.length; i++) {
    const p = v[i], q = v[(i + 1) % v.length], c = p.x * q.y - q.x * p.y;
    a2 += c; cx += (p.x + q.x) * c; cy += (p.y + q.y) * c;
  }
  const area = Math.abs(a2) / 2;
  return area < 1e-6 ? { area: 0, cx: 0, cy: 0 } : { area, cx: cx / (3 * a2), cy: cy / (3 * a2) };
}

/** Overall height scale, so surfaces stay a similar size as neurons are added. */
export const heightScale = D => (1.15 / Math.pow(Math.max(1, D), 0.55)) * 0.85;

/**
 * Output-weight sign pattern. `ridge` runs from 0 (bowl: every weight +1) to
 * 1 (ridges: every other weight −0.9); values between morph one into the other.
 */
export const weight = (i, ridge = 0) => (i % 2 ? 1 - 1.9 * ridge : 1);

/**
 * Cut the square by every neuron's line. Returns one region per non-empty
 * on-off pattern, with its polygon, centroid, code and the plane f takes on it:
 * f = alpha1·x1 + alpha2·x2 + beta.
 */
export function regions(neurons, ridge = 0) {
  const lps = neurons.map(lineParams);
  let regs = [{ verts: SQUARE, bits: [] }];

  for (const { w1, w2, b } of lps) {
    const next = [];
    for (const r of regs) {
      // Skip clipping when the line misses the region entirely
      let pos = false, neg = false;
      for (const p of r.verts) {
        const d = w1 * p.x + w2 * p.y + b;
        if (d > EPS) pos = true; else if (d < -EPS) neg = true;
        if (pos && neg) break;
      }
      if (!(pos && neg)) {
        next.push({ verts: r.verts, bits: [...r.bits, pos ? 1 : 0] });
        continue;
      }
      for (const bit of [0, 1]) {
        const p = clipHalf(r.verts, w1, w2, b, bit ? 1 : -1);
        if (polyGeom(p).area > 1e-4) next.push({ verts: p, bits: [...r.bits, bit] });
      }
    }
    regs = next;
  }

  const sc = heightScale(neurons.length);
  return regs.map(r => {
    const g = polyGeom(r.verts);
    let a1 = 0, a2 = 0, be = 0, active = 0;
    r.bits.forEach((bit, i) => {
      if (!bit) return;
      active++;
      const e = weight(i, ridge) * neurons[i].v * sc;
      a1 += e * lps[i].w1; a2 += e * lps[i].w2; be += e * lps[i].b;
    });
    // Within a region the same neurons are on, so f is exactly this plane there
    const z = (x, y) => a1 * x + a2 * y + be;
    return {
      verts: r.verts, area: g.area, cx: g.cx, cy: g.cy, cz: z(g.cx, g.cy),
      verts3D: r.verts.map(v => ({ x: v.x, y: v.y, z: z(v.x, v.y) })),
      bits: r.bits, code: r.bits.join(''), active,
      alpha1: a1, alpha2: a2, beta: be
    };
  });
}

/** Zaslavsky: the most pieces D lines can cut the plane into. */
export const zaslavsky = D => 1 + D + (D * (D - 1)) / 2;

/** Is (x, y) inside the convex, counter-clockwise polygon v? */
export function inPoly(x, y, v) {
  for (let i = 0; i < v.length; i++) {
    const a = v[i], b = v[(i + 1) % v.length];
    if ((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x) < -1e-7) return false;
  }
  return v.length >= 3;
}

/** The segment of a line that lies inside the square, or null. */
export function lineInBox(lp) {
  const pts = [];
  const add = (x, y) => { if (!pts.some(p => Math.hypot(p.x - x, p.y - y) < 1e-6)) pts.push({ x, y }); };
  if (Math.abs(lp.w2) > 1e-6) for (const x of [-1, 1]) { const y = -(lp.w1 * x + lp.b) / lp.w2; if (y >= -1.0001 && y <= 1.0001) add(x, y); }
  if (Math.abs(lp.w1) > 1e-6) for (const y of [-1, 1]) { const x = -(lp.w2 * y + lp.b) / lp.w1; if (x >= -1.0001 && x <= 1.0001) add(x, y); }
  return pts.length >= 2 ? [pts[0], pts[1]] : null;
}

/** On-off patterns of D neurons that have no piece in the square. */
export function missingCodes(D, polys) {
  const have = new Set(polys.map(p => p.code)), out = [];
  for (let m = 0; m < 2 ** D; m++) {
    const c = m.toString(2).padStart(D, '0');
    if (!have.has(c)) out.push(c);
  }
  return out;
}
