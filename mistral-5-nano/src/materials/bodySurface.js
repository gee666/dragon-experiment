// Measures the body surface at rest for painting its skin. Texture u runs along the body (ring fraction, tail tip
// at 0), v around it (0 = spine, .5 = belly midline). Distances are true surface distances, taken from the swept
// mesh, so painted scales and plates keep their size wherever the rings are stretched or welded around a limb.
import { clamp, lerp } from '../lib/math.js';

// folds: per-vertex fold mask (0..1) of the body.
export function measureBodySurface(geometry, rings, radial, ringRestT, folds) {
  const P = geometry.attributes.position.array, stride = radial + 1, half = radial / 2, cols = half + 1;
  const at = (i, j) => (i * stride + j) * 3;
  const dist = (a, b) => Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]);
  // along: distance from the tail tip along each line of vertices; lateral: distance around from the belly midline.
  const along = new Float32Array(rings * cols), lateral = new Float32Array(rings * cols), fold = new Float32Array(rings * cols);
  for (let i = 0; i < rings; i++) for (let j = 0; j < cols; j++) fold[i * cols + j] = folds[i * stride + j];
  for (let i = 1; i < rings; i++) for (let j = 0; j < cols; j++) along[i * cols + j] = along[(i - 1) * cols + j] + dist(at(i, j), at(i - 1, j));
  for (let i = 0; i < rings; i++) for (let j = half - 1; j >= 0; j--) lateral[i * cols + j] = lateral[i * cols + j + 1] + dist(at(i, j), at(i, j + 1));

  const cell = (u, v) => {
    const x = clamp(u, 0, 1) * (rings - 1), y = clamp(v, 0, .5) * radial;
    const i = Math.min(rings - 2, Math.floor(x)), j = Math.min(half - 1, Math.floor(y));
    return { i, j, fx: x - i, fy: y - j };
  };
  const sample = (arr, u, v) => {
    const { i, j, fx, fy } = cell(u, v), k = i * cols + j;
    return lerp(lerp(arr[k], arr[k + cols], fx), lerp(arr[k + 1], arr[k + cols + 1], fx), fy);
  };
  return {
    position(u, v) {
      const { i, j, fx, fy } = cell(u, v), a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1);
      return [0, 1, 2].map(k => lerp(lerp(P[a + k], P[b + k], fx), lerp(P[c + k], P[d + k], fx), fy));
    },
    along: (u, v) => sample(along, u, v),
    // Along the belly midline: the reference for the rows of belly plates.
    alongBelly: u => sample(along, u, .5),
    lateral: (u, v) => sample(lateral, u, v),
    // Skin fold mask (0 = open skin, 1 = in a fold).
    fold: (u, v) => sample(fold, u, v),
    // Spine parameter (0..NC-1) at u.
    spineT: u => { const x = clamp(u, 0, 1) * (rings - 1), i = Math.min(rings - 2, Math.floor(x)); return lerp(ringRestT[i], ringRestT[i + 1], x - i); },
    // Length of the line of vertices at v (from the tail tip to the neck end).
    length: v => along[(rings - 1) * cols + Math.round(clamp(v, 0, .5) * radial)],
    // u at a distance s along the line of vertices at v.
    uAt(s, v) {
      const j = Math.round(clamp(v, 0, .5) * radial);
      let lo = 0, hi = rings - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (along[m * cols + j] < s) lo = m; else hi = m; }
      const a = along[lo * cols + j], b = along[hi * cols + j];
      return (lo + clamp((s - a) / Math.max(1e-6, b - a), 0, 1)) / (rings - 1);
    },
  };
}
