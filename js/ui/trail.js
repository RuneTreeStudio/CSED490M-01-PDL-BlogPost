// The trail: a dotted line, like one on a treasure map, that runs down the
// gutter of each section, swings out between sections, curls into a few small
// loops and ends in an X. It draws itself in as the reader scrolls down.
//
// The dots are seen through a mask: a solid copy of the same path whose dash
// grows along its length, so the trail draws itself dot by dot, loops and all.
//
// Performance: the path is rebuilt only when the layout it follows actually
// changes; scrolling just updates one dash length, at most once per frame, and
// reads no layout.

import { $, $$ } from '../lib/dom.js';

export function initTrail(book, pages) {
  const trail = $('.trail', book);
  const mask = $('mask', trail);
  const dots = $('.dots', trail), reveal = $('.reveal', trail);
  const startMark = $('.start', trail), endMark = $('.end', trail);

  let anchors = [], total = 0, bookTop = 0, docH = 0, lastKey = '', lastLen = -1;

  // Positions inside the book, ignoring the rise animation's transforms
  function boxIn(el) {
    let x = 0, y = 0, n = el;
    while (n && n !== book) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    return { l: x, t: y, r: x + el.offsetWidth, b: y + el.offsetHeight };
  }

  function build() {
    const W = book.offsetWidth, H = book.scrollHeight;
    bookTop = book.getBoundingClientRect().top + window.scrollY;
    docH = document.documentElement.scrollHeight;

    // For each section: the gutter it runs down, and its content's top and bottom
    const S = pages.map(el => {
      const kids = $$('.spread > *', el).map(boxIn), plate = $('.spread > .plate', el);
      const texts = $$('.spread > :not(.plate)', el).map(boxIn), pb = plate && boxIn(plate);
      const L = Math.min(...kids.map(k => k.l)), R = Math.max(...kids.map(k => k.r));
      const textR = Math.max(...texts.map(k => k.r));
      const twoCol = pb && pb.l > textR + 16;
      return {
        top: Math.min(...kids.map(k => k.t)), bot: Math.max(...kids.map(k => k.b)), L, R,
        gx: twoCol ? (textR + pb.l) / 2 : Math.max(8, L - 12),
        amp: twoCol ? Math.min(14, (pb.l - textR) / 4) : 4
      };
    });

    // Nothing moved: keep the path we have
    const key = `${W}x${H}|` + S.map(s => `${s.top},${s.bot},${s.L},${s.R},${s.gx}`).join('|');
    if (key === lastKey) return update();
    lastKey = key;

    trail.setAttribute('width', W); trail.setAttribute('height', H);
    trail.setAttribute('viewBox', `0 0 ${W} ${H}`);
    // The mask only needs to cover the trail itself
    mask.setAttribute('x', -100); mask.setAttribute('y', -100);
    mask.setAttribute('width', W + 200); mask.setAttribute('height', H + 200);

    const P = [], loops = [], gutter = [];
    S.forEach((s, i) => {
      // Down the gutter in gentle S-bends
      const n = Math.max(2, Math.round((s.bot - s.top) / 170));
      for (let k = 0; k <= n; k++) {
        P.push([s.gx + s.amp * Math.sin(k * 1.9 + i), s.top + (s.bot - s.top) * k / n]);
        gutter.push(P[P.length - 1]);
      }
      const nx = S[i + 1];
      if (!nx) return;
      // Between sections: swing out across the empty band, curling on every other crossing
      const gap = nx.top - s.bot, ym = (s.bot + nx.top) / 2, out = i % 2 ? -1 : 1;
      if (gap < 150) return; // too tight to swing out (as on narrow screens): carry straight on down
      const sx = out > 0 ? s.L + (s.R - s.L) * 0.72 : s.L + (s.R - s.L) * 0.12;
      const r = Math.min(60, gap * 0.22), loop = i % 2 === 0 && r >= 18;
      // Every other crossing curls once, on the way out, up into the empty space above
      if (loop) loops.push({ at: P.length, r, up: true });
      // Out at yo, back at yr, with a rounded U-turn between them (never above or below them)
      const yo = ym - gap * (loop ? 0.08 : 0.22), yr = ym + gap * 0.22, yc = (yo + yr) / 2, rho = Math.min(70, (yr - yo) * 0.4);
      P.push([(s.gx + sx) / 2, yo], [sx - out * rho * 0.2, yc - rho], [sx + out * rho * 0.75, yc], [sx - out * rho * 0.2, yc + rho], [(sx + nx.gx) / 2, yr]);
    });

    // The X at the end of the trail, and a small ring where it starts
    const last = P[P.length - 1], ex = [last[0], last[1] + 34], first = P[0];
    P.push([last[0] + 6, last[1] + 18]);
    const base = densify(P);
    const pts = addLoops(base.pts, loops.map(o => ({ idx: base.at[o.at], r: o.r, up: o.up })));
    const d = polyline(pts);
    dots.setAttribute('d', d);
    reveal.setAttribute('d', d);

    // Length along the trail at each gutter point; between them the scroll draws
    // evenly, so a crossing (and its loop) draws in step with scrolling through the gap
    const cum = cumulative(pts);
    total = cum[cum.length - 1];
    anchors = [];
    let from = 0;
    for (const g of gutter) {
      let best = from, bd = Infinity;
      for (let i = from; i < pts.length; i++) {
        const dd = (pts[i][0] - g[0]) ** 2 + (pts[i][1] - g[1]) ** 2;
        if (dd < bd) { bd = dd; best = i; }
        if (dd < 1) break;
      }
      anchors.push([g[1], cum[best]]);
      from = best;
    }
    anchors.push([ex[1], total]);

    const k = 9, f = v => v.toFixed(1);
    endMark.setAttribute('d', `M${f(ex[0] - k)},${f(ex[1] - k)}L${f(ex[0] + k)},${f(ex[1] + k)}M${f(ex[0] + k)},${f(ex[1] - k)}L${f(ex[0] - k)},${f(ex[1] + k)}`);
    startMark.setAttribute('d', `M${f(first[0] + 5)},${f(first[1] - 9)}a5,5 0 1,0 0.01,0`);
    lastLen = -1;
    update();
  }

  // Draw the trail along its own path, up to the point level with a little below mid-screen
  function update() {
    if (!anchors.length) return;
    const sy = window.scrollY, vh = window.innerHeight;
    const y = sy + vh * 0.72 - bookTop, A = anchors;
    let len = 0;
    // At the bottom of the page the trail finishes, so the X always shows
    if (sy + vh >= docH - 4 || y >= A[A.length - 1][0]) len = total;
    else if (y > A[0][0]) {
      let i = 1;
      while (A[i][0] < y) i++;
      const [y0, s0] = A[i - 1], [y1, s1] = A[i];
      len = s0 + (s1 - s0) * (y - y0) / ((y1 - y0) || 1);
    }
    len = Math.round(len);
    if (len === lastLen) return;
    lastLen = len;
    reveal.setAttribute('stroke-dasharray', `${len} ${Math.ceil(total + 100)}`);
    endMark.style.opacity = len >= total - 1 ? '' : '0';
  }

  let scrollRaf = 0, buildRaf = 0;
  const onScroll = () => { if (!scrollRaf) scrollRaf = requestAnimationFrame(() => { scrollRaf = 0; update(); }); };
  const queueBuild = () => { if (!buildRaf) buildRaf = requestAnimationFrame(() => { buildRaf = 0; build(); }); };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  const ro = new ResizeObserver(queueBuild);
  ro.observe(book);
  for (const el of $$('.spread', book)) ro.observe(el);
  document.fonts?.ready.then(queueBuild);
  queueBuild();

  return { rebuild: queueBuild };
}

// ---------------------------------------------------------------------------
// Path helpers
// ---------------------------------------------------------------------------

function cumulative(pts) {
  const L = [0];
  for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return L;
}

const polyline = P => P.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('');

// Centripetal Catmull-Rom through the points, sampled every few pixels.
// (The centripetal form never overshoots or kinks where points are unevenly spaced.)
function densify(P) {
  const out = [], at = [], dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2;
    const d1 = Math.sqrt(dist(p0, p1)), d2 = Math.sqrt(dist(p1, p2)), d3 = Math.sqrt(dist(p2, p3));
    const c1 = d1 < 1e-6 ? [0, 1].map(j => p1[j] + (p2[j] - p1[j]) / 3)
      : [0, 1].map(j => (d1 * d1 * p2[j] - d2 * d2 * p0[j] + (2 * d1 * d1 + 3 * d1 * d2 + d2 * d2) * p1[j]) / (3 * d1 * (d1 + d2)));
    const c2 = d3 < 1e-6 ? [0, 1].map(j => p2[j] + (p1[j] - p2[j]) / 3)
      : [0, 1].map(j => (d3 * d3 * p1[j] - d2 * d2 * p3[j] + (2 * d3 * d3 + 3 * d3 * d2 + d2 * d2) * p2[j]) / (3 * d3 * (d3 + d2)));
    at[i] = out.length;
    const n = Math.max(2, Math.ceil(dist(p1, p2) / 4));
    for (let k = 0; k < n; k++) {
      const t = k / n, u = 1 - t;
      out.push([0, 1].map(j => u * u * u * p1[j] + 3 * u * u * t * c1[j] + 3 * u * t * t * c2[j] + t * t * t * p2[j]));
    }
  }
  at[P.length - 1] = out.length;
  out.push(P[P.length - 1]);
  return { pts: out, at };
}

// Point on a dense polyline at arc length s, given cumulative lengths L
function pointAt(pts, L, s) {
  let lo = 0, hi = L.length - 1;
  s = Math.max(0, Math.min(L[hi], s));
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= s) lo = m; else hi = m; }
  const f = (s - L[lo]) / ((L[hi] - L[lo]) || 1);
  return [pts[lo][0] + (pts[hi][0] - pts[lo][0]) * f, pts[lo][1] + (pts[hi][1] - pts[lo][1]) * f];
}

// Curl the line into small loops, like a hand-drawn cursive "l". Over t in [-π, π]
// the point slides back along the line and lifts off it, then comes back down onto
// the line heading the same way it was going, so the loop joins without a corner.
// The slide (a) is about 0.4 of the swing back (w), so the two strands cross in a
// clear X well above the line, at about 70 degrees, rather than running together.
function addLoops(pts, loops) {
  const L = cumulative(pts);
  const out = [];
  let i = 0;
  loops.map(o => ({ ...o, s0: L[o.idx] })).sort((a, b) => a.s0 - b.s0).forEach(({ s0, r, up }) => {
    const a = r * 0.5, w = r * 1.3, from = s0 - a * Math.PI, to = s0 + a * Math.PI;
    if (from < 0 || to > L[L.length - 1]) return;
    while (i < pts.length && L[i] < from) out.push(pts[i++]);
    // Unit tangent and the chosen side's normal of the line at a given length
    const frame = sg => {
      const p = pointAt(pts, L, sg), q = pointAt(pts, L, sg + 1), b = pointAt(pts, L, sg - 1);
      let ux = q[0] - b[0], uy = q[1] - b[1];
      const len = Math.hypot(ux, uy) || 1;
      ux /= len; uy /= len;
      let nx = -uy, ny = ux;
      if ((ny < 0) !== up) { nx = -nx; ny = -ny; }
      return { p, ux, uy, nx, ny };
    };
    // The ends follow the line (so they join it smoothly); the middle is built in the
    // fixed frame at the loop's centre, so a bend in the line can't twist the loop.
    const c = frame(s0), n = Math.ceil((2 * Math.PI * (a + w)) / 3);
    for (let k = 0; k <= n; k++) {
      const t = -Math.PI + 2 * Math.PI * k / n, d = a * t - w * Math.sin(t), h = 0.8 * r * (1 + Math.cos(t));
      const f = frame(s0 + d), beta = (1 + Math.cos(t)) / 2;
      const onLine = [f.p[0] + f.nx * h, f.p[1] + f.ny * h];
      const rigid = [c.p[0] + c.ux * d + c.nx * h, c.p[1] + c.uy * d + c.ny * h];
      out.push([onLine[0] + (rigid[0] - onLine[0]) * beta, onLine[1] + (rigid[1] - onLine[1]) * beta]);
    }
    while (i < pts.length && L[i] <= to) i++;
  });
  while (i < pts.length) out.push(pts[i++]);
  return out;
}
