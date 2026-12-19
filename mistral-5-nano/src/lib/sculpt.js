// Sculpt features for lofted surfaces. A feature is a polyline "brush" in local space with a gaussian
// falloff radius; it pushes the surface out (amount > 0) or in (amount < 0).
//   { path: [[x,y,z], ...], radius, amount, taper: [start, end]?, waves: { axis: [x,y,z], freq }? }
// taper scales the amount from the first to the last point; waves turns a ridge into parallel folds.
// Features are mirrored across x = 0, so only the +x side needs to be described.

function closestOnPath(path, x, y, z) {
  let best = Infinity, bestF = 0;
  for (let k = 0; k < path.length - 1; k++) {
    const a = path[k], b = path[k + 1];
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const len2 = dx * dx + dy * dy + dz * dz || 1e-9;
    let u = ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / len2;
    u = u < 0 ? 0 : u > 1 ? 1 : u;
    const qx = x - a[0] - dx * u, qy = y - a[1] - dy * u, qz = z - a[2] - dz * u, d2 = qx * qx + qy * qy + qz * qz;
    if (d2 < best) { best = d2; bestF = (k + u) / (path.length - 1); }
  }
  return { d2: best, f: bestF };
}

// Summed displacement of all features at a local point.
export function sculptAt(features, x, y, z) {
  const ax = Math.abs(x);
  let sum = 0;
  for (const ft of features) {
    const { d2, f } = closestOnPath(ft.path, ax, y, z);
    const falloff = Math.exp(-d2 / (ft.radius * ft.radius));
    if (falloff < 1e-4) continue;
    let amount = ft.amount;
    if (ft.taper) amount *= ft.taper[0] + (ft.taper[1] - ft.taper[0]) * f;
    if (ft.waves) {
      const w = ft.waves.axis;
      amount *= Math.sin(ft.waves.freq * (ax * w[0] + y * w[1] + z * w[2]));
    }
    sum += amount * falloff;
  }
  return sum;
}
