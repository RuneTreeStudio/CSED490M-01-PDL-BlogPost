// The network with one input: f(x) = Σ vᵢ · max(0, sᵢ·(x − cᵢ)) on x ∈ [-1, 1].

export const relu1 = (n, x) => Math.max(0, n.s * (x - n.c));
export const f1 = (ns, x) => ns.reduce((t, n) => t + n.v * relu1(n, x), 0);

/** The pieces of the input line between cutoffs, each with its on-off code. */
export function intervals(ns) {
  const cuts = [...new Set(ns.map(n => n.c).filter(c => c > -1 && c < 1))].sort((a, b) => a - b);
  const ends = [-1, ...cuts, 1], out = [];
  for (let k = 0; k < ends.length - 1; k++) {
    const x0 = ends[k], x1 = ends[k + 1];
    if (x1 - x0 < 1e-3) continue;
    const mid = (x0 + x1) / 2, bits = ns.map(n => (n.s * (mid - n.c) > 0 ? 1 : 0));
    out.push({ x0, x1, bits, code: bits.join(''), active: bits.reduce((a, b) => a + b, 0) });
  }
  return out;
}
