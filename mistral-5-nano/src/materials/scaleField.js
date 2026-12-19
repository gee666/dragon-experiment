// Scale maps painted for one lofted surface (u = along, v = around, mirrored left/right, or wrapping all the
// way around without a mirror when `wrap` is set), with scale size
// and type varying over the surface. Seeds are spread by variable-radius dart throwing in true surface
// distances, so plates and fine scales stay round wherever the loft stretches; cells are a power diagram,
// which gives polygonal plates with straight seams.
// Returns { color, surface }: `surface` packs height in R (bump map) and roughness in G (roughness map).
import * as THREE from 'three';
import { clamp, lerp, hash3, fbm, smoothstep } from '../lib/math.js';

const GRID = [160, 96];               // surface samples along u and over half of v, for distances on the surface
const SEED_SPACING = .92;             // neighbouring seeds keep this fraction of the sum of their radii apart
const CANDIDATE_DENSITY = 2.2;        // dart-throwing candidates per seed area
const POWER_WEIGHT = .62;             // power-diagram weight (fraction of the radius) so big plates claim more room
const SPLAT_REACH = 2.4;              // a seed competes for pixels within this many radii
const GROOVE = { min: .0009, ratio: .06 };   // half width of the seams between scales
const ANISOTROPY = 8;
const CANDIDATE_GRID = [720, 260];     // default dart-throwing candidate grid (along u, over half of v)

// Painted span of v: half the surface (mirrored) or all of it (wrapped). wrapV maps any v into that span.
const vSpan = wrap => wrap ? 1 : .5;
const wrapV = (v, wrap) => wrap ? v - Math.floor(v) : clamp(v, 0, .5);

// Positions of the surface on a coarse grid and the length of one unit of u and v there.
function sampleMetric(position, wrap) {
  const [gu, gv] = GRID, span = vSpan(wrap), pos = new Float32Array((gu + 1) * (gv + 1) * 3);
  for (let i = 0; i <= gu; i++) for (let j = 0; j <= gv; j++) pos.set(position(i / gu, j / gv * span), (i * (gv + 1) + j) * 3);
  const row = j => wrap ? (j + gv) % gv : j;
  const lu = new Float32Array((gu + 1) * (gv + 1)), lv = new Float32Array((gu + 1) * (gv + 1));
  const dist = (a, b) => Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2]);
  for (let i = 0; i <= gu; i++) for (let j = 0; j <= gv; j++) {
    const k = i * (gv + 1) + j, i0 = Math.max(0, i - 1), i1 = Math.min(gu, i + 1);
    const j0 = wrap ? j - 1 : Math.max(0, j - 1), j1 = wrap ? j + 1 : Math.min(gv, j + 1);
    lu[k] = Math.max(1e-3, dist(i1 * (gv + 1) + j, i0 * (gv + 1) + j) / ((i1 - i0) / gu));
    lv[k] = Math.max(1e-3, dist(i * (gv + 1) + row(j1), i * (gv + 1) + row(j0)) / ((j1 - j0) / gv * span));
  }
  const sample = (arr, u, v, stride = 1, c = 0) => {
    const x = clamp(u, 0, 1) * gu, y = wrapV(v, wrap) / span * gv, i = Math.min(gu - 1, x | 0), j = Math.min(gv - 1, y | 0), fx = x - i, fy = y - j;
    const at = (a, b) => arr[(a * (gv + 1) + b) * stride + c];
    return lerp(lerp(at(i, j), at(i + 1, j), fx), lerp(at(i, j + 1), at(i + 1, j + 1), fx), fy);
  };
  return {
    lu: (u, v) => sample(lu, u, v), lv: (u, v) => sample(lv, u, v),
    point: (u, v) => [0, 1, 2].map(c => sample(pos, u, v, 3, c)),
  };
}

// Variable-radius dart throwing. layout(u, v, point) -> { r, kind }; fixed seeds are placed first.
function spreadSeeds(metric, layout, fixed, salt, [CU, CV], wrap) {
  // Candidates on a fine grid (CU x CV), denser where the wanted scales are small; big ones are tried first.
  const candidates = [], span = vSpan(wrap);
  for (let i = 0; i < CU; i++) for (let j = 0; j < CV; j++) {
    const u = (i + hash3(i, j, salt)) / CU, v = (j + hash3(j, i, salt + 1)) / CV * span;
    const { r, kind } = layout(u, v, metric.point(u, v)), area = metric.lu(u, v) / CU * metric.lv(u, v) / CV * span;
    if (hash3(i, j, salt + 2) < CANDIDATE_DENSITY * area / (Math.PI * r * r)) candidates.push({ u, v, r, kind, order: r + .002 * hash3(i, j, salt + 3) });
  }
  candidates.sort((a, b) => b.order - a.order);
  const rMax = Math.max(...fixed.map(s => s.r), candidates.length ? candidates[0].r : 0);

  const seeds = [], buckets = new Map(), BU = 96, BV = 48;
  const key = (u, v) => (clamp(u * BU | 0, 0, BU - 1)) * BV + clamp(v / span * BV | 0, 0, BV - 1);
  // Around a wrapped surface, neighbours are looked for across the seam too.
  const dvAround = (a, b) => wrap ? a - b - Math.round(a - b) : a - b;
  const fits = s => {
    const lu = metric.lu(s.u, s.v), lv = metric.lv(s.u, s.v), reach = SEED_SPACING * (s.r + rMax);
    const du = Math.ceil(reach / lu * BU) + 1, dv = Math.ceil(reach / lv / span * BV) + 1;
    const bu = clamp(s.u * BU | 0, 0, BU - 1), bv = clamp(s.v / span * BV | 0, 0, BV - 1);
    const j0 = wrap ? bv - Math.min(dv, BV >> 1) : Math.max(0, bv - dv), j1 = wrap ? j0 + Math.min(2 * dv, BV - 1) : Math.min(BV - 1, bv + dv);
    for (let i = Math.max(0, bu - du); i <= Math.min(BU - 1, bu + du); i++) for (let jj = j0; jj <= j1; jj++) {
      const j = (jj + BV) % BV;
      for (const o of buckets.get(i * BV + j) || []) {
        const d = Math.hypot((s.u - o.u) * lu, dvAround(s.v, o.v) * lv);
        if (d < SEED_SPACING * (s.r + o.r)) return false;
      }
    }
    return true;
  };
  const add = s => { seeds.push(s); const k = key(s.u, s.v); if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(s); };
  for (const s of fixed) if (fits(s)) add(s);
  for (const c of candidates) if (fits(c)) add(c);
  return seeds;
}

// Mirror copies across v = 0 and v = .5 so seams line up on the midlines. A seed lying on a midline is its own
// mirror there and gets no copy (a duplicate would make its whole cell a seam).
function withMirrors(seeds) {
  return seeds.flatMap(s => [s, ...[{ ...s, v: -s.v }, { ...s, v: 1 - s.v }].filter(m => m.v !== s.v)]);
}
// Copies one turn either way, so scales on a wrapped surface run on across the seam at v = 0.
function withWraps(seeds) {
  return seeds.flatMap(s => [s, { ...s, v: s.v - 1 }, { ...s, v: s.v + 1 }]);
}

// paint(cell, out) fills and returns out = [r, g, b, height, roughness], colour in 0..1 sRGB.
// cell = { seed, other, d1, r, edge, groove, u, v } is reused between pixels: seed is the scale the pixel
// belongs to (with its layout `kind` and surface `point`), other the neighbour across the nearest seam, d1 the
// distance to the seed's centre, edge the distance to the seam.
// candidateGrid: finer grids fill surfaces with many small scales more evenly (slower).
// wrap: v runs once around the surface (0..1) with no mirror; layout and paint then see v over the full turn.
export function makeScaleField({ width, height, position, layout, fixedSeeds = [], paint, salt = 1, candidateGrid = CANDIDATE_GRID, wrap = false }) {
  const metric = sampleMetric(position, wrap);
  const placed = spreadSeeds(metric, layout, fixedSeeds, salt, candidateGrid, wrap);
  for (const p of placed) p.point = metric.point(clamp(p.u, 0, 1), wrapV(p.v, wrap));
  const seeds = wrap ? withWraps(placed) : withMirrors(placed);
  const rows = wrap ? height : height / 2, n = width * rows;
  const lu = new Float32Array(n), lv = new Float32Array(n);
  for (let y = 0; y < rows; y++) for (let x = 0; x < width; x++) {
    const u = (x + .5) / width, v = (y + .5) / height, k = y * width + x;
    lu[k] = metric.lu(u, v); lv[k] = metric.lv(u, v);
  }
  const best = new Float32Array(n).fill(Infinity), second = new Float32Array(n).fill(Infinity);
  const bestId = new Int32Array(n).fill(-1), secondId = new Int32Array(n).fill(-1);
  seeds.forEach((s, id) => {
    const reach = s.r * SPLAT_REACH, su = clamp(s.u, 0, 1), sv = wrap ? s.v : clamp(Math.abs(s.v), 0, .5);
    const ru = reach / metric.lu(su, sv) * 1.3, rv = reach / metric.lv(su, sv) * 1.3;
    const x0 = Math.max(0, Math.floor((s.u - ru) * width)), x1 = Math.min(width - 1, Math.ceil((s.u + ru) * width));
    const y0 = Math.max(0, Math.floor((s.v - rv) * height)), y1 = Math.min(rows - 1, Math.ceil((s.v + rv) * height));
    const w = (POWER_WEIGHT * s.r) ** 2;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const k = y * width + x, du = ((x + .5) / width - s.u) * lu[k], dv = ((y + .5) / height - s.v) * lv[k];
      const score = du * du + dv * dv - w;
      if (score < best[k]) { second[k] = best[k]; secondId[k] = bestId[k]; best[k] = score; bestId[k] = id; }
      else if (score < second[k]) { second[k] = score; secondId[k] = id; }
    }
  });
  const color = new Uint8Array(width * height * 4), surface = new Uint8Array(width * height * 4);
  const out = [0, 0, 0, 0, 0], cell = { seed: null, other: null, d1: 0, r: 1, edge: 1, groove: 1, u: 0, v: 0 };
  for (let y = 0; y < rows; y++) for (let x = 0; x < width; x++) {
    const k = y * width + x, u = (x + .5) / width, v = (y + .5) / height, s = seeds[bestId[k]];
    cell.u = u; cell.v = v; cell.seed = s || null; cell.other = seeds[secondId[k]] || null;
    if (!s) { cell.d1 = 0; cell.r = 1; cell.edge = 1; cell.groove = 1; }
    else {
      const du = (u - s.u) * lu[k], dv = (v - s.v) * lv[k], o = seeds[secondId[k]];
      const sep = o ? Math.max(1e-5, Math.hypot((o.u - s.u) * lu[k], (o.v - s.v) * lv[k])) : 1;
      cell.d1 = Math.hypot(du, dv); cell.r = s.r;
      cell.edge = o ? (second[k] - best[k]) / (2 * sep) : s.r;
      cell.groove = Math.max(GROOVE.min, GROOVE.ratio * s.r);
    }
    const rgbhr = paint(cell, out);
    for (const row of wrap ? [y] : [y, height - 1 - y]) {
      const p = (row * width + x) * 4;
      color[p] = clamp(rgbhr[0] * 255, 0, 255); color[p + 1] = clamp(rgbhr[1] * 255, 0, 255); color[p + 2] = clamp(rgbhr[2] * 255, 0, 255); color[p + 3] = 255;
      surface[p] = clamp(rgbhr[3] * 255, 0, 255); surface[p + 1] = clamp(rgbhr[4] * 255, 0, 255); surface[p + 2] = 0; surface[p + 3] = 255;
    }
  }
  const texture = (data, srgb) => {
    const t = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
    t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
    t.anisotropy = ANISOTROPY; t.flipY = false;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { color: texture(color, true), surface: texture(surface, false) };
}

// Shared look of one scale: domed, separated by dark seams, a little wear on top. Used by paint callbacks.
export function scaleShape({ d1, r, edge, groove }, flatness = 0) {
  const inside = smoothstep(0, groove * 2, edge);
  const dome = 1 - clamp(d1 / (r * 1.25), 0, 1) ** 2;
  return { inside, height: inside * lerp(.55 + .45 * dome, .85 + .15 * dome, flatness), seam: 1 - smoothstep(0, groove * 1.2, edge) };
}

export const mottle = (p, scale) => fbm(p[0] * scale, p[1] * scale, p[2] * scale);
