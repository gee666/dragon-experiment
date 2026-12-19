// Scale maps painted for one lofted surface (u = along, v = around, mirrored left/right, or wrapping all the
// way around without a mirror when `wrap` is set), with scale size
// and type varying over the surface. Seeds are spread by variable-radius dart throwing in true surface
// distances, so plates and fine scales stay round wherever the loft stretches. Each scale is a shingle that
// overlaps the next one downstream like a roof tile (see SHINGLE below).
// Returns { color, surface }: `surface` packs height in R (bump map) and roughness in G (roughness map).
import * as THREE from 'three';
import { clamp, lerp, hash3, fbm, smoothstep } from '../lib/math.js';

const GRID = [160, 96];               // surface samples along u and over half of v, for distances on the surface
const SEED_SPACING = .92;             // neighbouring seeds keep this fraction of the sum of their radii apart
const CANDIDATE_DENSITY = 2.2;        // dart-throwing candidates per seed area
const POWER_WEIGHT = .62;             // power-distance weight (fraction of the radius) for pixels no shingle reaches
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

// Overlap: every scale is a shingle shaped like a rounded diamond (COVER radii wide, stretched by STRETCH, give or
// take STRETCH_JITTER, and pushed SHIFT radii downstream of its seed) whose free edge points downstream. Where shingles overlap, the one further upstream lies
// on top, so each scale shows its rounded free edge and slides under the free edge of the scale in front of it.
const SHINGLE = { cover: 1.95, stretch: 1.12, stretchJitter: .2, shift: .45, keyJitter: .002 };
const TUCK_REACH = .55;               // how far (in radii) below an upstream scale's free edge the tucked shadow reaches

// paint(cell, out) fills and returns out = [r, g, b, height, roughness], colour in 0..1 sRGB.
// cell = { seed, covered, r, x, y, edge, cover, texel, u, v } is reused between pixels: seed is the scale on top at the pixel (with
// its layout `kind` and surface `point`), r its radius; x, y the position on its shingle (x downstream, y across,
// both -1..1 over the shingle); edge the distance (world units) in from its own free edge; cover the distance out
// from the free edge of the scale in front of it, which overlaps it (Infinity when none is near); texel the size of a
// pixel on the surface (world units). A pixel no shingle
// reaches is a crevice (covered false): it gets the nearest seed with edge = cover = 0.
// flow: free edges point towards +u (1) or -u (-1).
// candidateGrid: finer grids fill surfaces with many small scales more evenly (slower).
// wrap: v runs once around the surface (0..1) with no mirror; layout and paint then see v over the full turn.
export function makeScaleField({ width, height, position, layout, fixedSeeds = [], paint, flow = 1, salt = 1, candidateGrid = CANDIDATE_GRID, wrap = false }) {
  const metric = sampleMetric(position, wrap);
  const placed = spreadSeeds(metric, layout, fixedSeeds, salt, candidateGrid, wrap);
  for (const p of placed) {
    p.point = metric.point(clamp(p.u, 0, 1), wrapV(p.v, wrap));
    p.key = -flow * p.u + SHINGLE.keyJitter * hash3(p.u * 913, p.v * 917, salt);
    p.stretch = SHINGLE.stretch * (1 + SHINGLE.stretchJitter * (hash3(p.u * 619, p.v * 613, salt) - .5));
  }
  const seeds = wrap ? withWraps(placed) : withMirrors(placed);
  const rows = wrap ? height : height / 2, n = width * rows;
  const lu = new Float32Array(n), lv = new Float32Array(n);
  for (let y = 0; y < rows; y++) for (let x = 0; x < width; x++) {
    const u = (x + .5) / width, v = (y + .5) / height, k = y * width + x;
    lu[k] = metric.lu(u, v); lv[k] = metric.lv(u, v);
  }
  // Calls visit(k, du, dv) for every pixel within `reach` radii of seed s; du, dv are world offsets from the seed.
  const around = (s, reach, visit) => {
    const su = clamp(s.u, 0, 1), sv = wrap ? s.v : clamp(Math.abs(s.v), 0, .5), far = s.r * reach * 1.3;
    const ru = far / metric.lu(su, sv), rv = far / metric.lv(su, sv);
    const x0 = Math.max(0, Math.floor((s.u - ru) * width)), x1 = Math.min(width - 1, Math.ceil((s.u + ru) * width));
    const y0 = Math.max(0, Math.floor((s.v - rv) * height)), y1 = Math.min(rows - 1, Math.ceil((s.v + rv) * height));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const k = y * width + x;
      visit(k, ((x + .5) / width - s.u) * lu[k], ((y + .5) / height - s.v) * lv[k]);
    }
  };
  // Distance from the centre of seed s's shingle, measured in its own shape: a superellipse of power 1.5, a diamond
  // with rounded corners.
  const shingleDistance = (s, du, dv) => {
    const a = Math.abs(flow * du - SHINGLE.shift * s.r) / s.stretch, b = Math.abs(dv);
    return Math.cbrt((a * Math.sqrt(a) + b * Math.sqrt(b)) ** 2);
  };
  const reach = SHINGLE.cover * SHINGLE.stretch * (1 + SHINGLE.stretchJitter / 2) + SHINGLE.shift;

  // The topmost shingle over each pixel, and the nearest seed (power distance) for pixels no shingle reaches.
  const topId = new Int32Array(n).fill(-1), topKey = new Float32Array(n).fill(-Infinity);
  const nearId = new Int32Array(n).fill(-1), nearScore = new Float32Array(n).fill(Infinity);
  seeds.forEach((s, id) => {
    const w = (POWER_WEIGHT * s.r) ** 2, R = SHINGLE.cover * s.r;
    around(s, reach, (k, du, dv) => {
      const score = du * du + dv * dv - w;
      if (score < nearScore[k]) { nearScore[k] = score; nearId[k] = id; }
      if (s.key > topKey[k] && shingleDistance(s, du, dv) < R) { topKey[k] = s.key; topId[k] = id; }
    });
  });
  // How far each pixel lies from the free edge of the nearest scale overlapping its own from upstream.
  const cover = new Float32Array(n).fill(Infinity);
  seeds.forEach((s, id) => {
    const R = SHINGLE.cover * s.r;
    around(s, reach + TUCK_REACH, (k, du, dv) => {
      if (topId[k] < 0 || topId[k] === id || s.key <= topKey[k]) return;
      const g = shingleDistance(s, du, dv) - R;
      if (g < cover[k]) cover[k] = g;
    });
  });

  const color = new Uint8Array(width * height * 4), surface = new Uint8Array(width * height * 4);
  const out = [0, 0, 0, 0, 0], cell = { seed: seeds[0], covered: false, r: 1, x: 0, y: 0, edge: 0, cover: 0, texel: 0, u: 0, v: 0 };
  for (let y = 0; y < rows; y++) for (let x = 0; x < width; x++) {
    const k = y * width + x, u = (x + .5) / width, v = (y + .5) / height, covered = topId[k] >= 0;
    const s = seeds[covered ? topId[k] : nearId[k]];
    cell.u = u; cell.v = v; cell.covered = covered; cell.texel = Math.max(lu[k] / width, lv[k] / height);
    // Out of every seed's reach (rare): a crevice, coloured like the last scale painted.
    if (!s) { cell.x = cell.y = cell.edge = cell.cover = 0; }
    else {
      cell.seed = s;
      const du = (u - s.u) * lu[k], dv = (v - s.v) * lv[k], R = SHINGLE.cover * s.r;
      cell.r = s.r;
      cell.x = (flow * du - SHINGLE.shift * s.r) / s.stretch / R; cell.y = dv / R;
      cell.edge = covered ? Math.max(0, R - shingleDistance(s, du, dv)) : 0;
      cell.cover = covered ? cover[k] : 0;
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

// Relief of one shingle, from its cell. Returns { height (0..1, in units of the scale's own size), tuck (0..1, in
// the shadow just under the free edge of the scale in front), rim (0..1, along its own raised free edge), keel
// (0..1, on the ridge along its middle), crevice (no scale here) }. look: { tilt (how much it rises towards its free edge, vs a plain
// dome), keel (ridge height, 0 for none), keelWidth (fraction of the width) }.
const LIP = .16;                      // the free edge rolls over within this fraction of the radius
const SOFT_TEXELS = { lip: 1.6, tuck: 2.5, rim: 2.5 };   // ... but never within fewer texels (no beaded, stair-stepped edges)
const RIM = .3;                       // the worn, raised band along the free edge, fraction of the radius
const EDGE_SHADE = .7;                 // how dark the rolled-over edge gets, as a share of the tucked shade
const CREVICE = .4;                   // height left in a crevice, fraction of a scale's lowest point
const shingleOut = { height: 0, tuck: 0, rim: 0, keel: 0, crevice: false };
export function shingleShape(cell, { tilt = .6, keel = 0, keelWidth = .2 } = {}) {
  const r = cell.r, across = 1 - Math.min(1, cell.y * cell.y);
  const lip = Math.max(LIP * r, SOFT_TEXELS.lip * cell.texel), tuckReach = Math.max(TUCK_REACH * r, SOFT_TEXELS.tuck * cell.texel);
  const lift = smoothstep(-.75, .75, cell.x), roll = smoothstep(0, lip, cell.edge);
  const ridge = keel ? Math.exp(-((cell.y / keelWidth) ** 2)) * smoothstep(-.8, .1, cell.x) : 0;
  const tuck = 1 - smoothstep(0, tuckReach, cell.cover);
  let h = lerp(.55 + .35 * across, (.25 + .75 * lift) * (.8 + .2 * across), tilt) + keel * ridge;
  h *= (.35 + .65 * roll) * (1 - .45 * tuck);
  if (!cell.covered) h *= CREVICE;
  // The very edge shades down like the tucked skin under it, so the two meet without a hard step in colour.
  shingleOut.height = clamp(h, 0, 1); shingleOut.tuck = Math.max(tuck, EDGE_SHADE * (1 - roll)); shingleOut.crevice = !cell.covered; shingleOut.keel = ridge * roll;
  shingleOut.rim = roll * (1 - smoothstep(lip, lip + Math.max(RIM * r, SOFT_TEXELS.rim * cell.texel), cell.edge)) * smoothstep(-.2, .5, cell.x);
  return shingleOut;
}

export const mottle = (p, scale) => fbm(p[0] * scale, p[1] * scale, p[2] * scale);
