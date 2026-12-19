// Fractal value noise that tiles seamlessly over a width x height grid, stretched to the full 0..1 range.
// The lattice can have a different cell count across and down, so the noise can be streaky along one axis.

// next: a private random sequence (random.js); cells: lattice cells across the tile for the first octave, a number
// or [across, down]; octaves: how many octaves, each with twice the cells. Returns a Float32Array, row by row.
export function tilingFbm(next, { cells, octaves }, width, height = width) {
  const [cellsX, cellsY] = Array.isArray(cells) ? cells : [cells, cells];
  const out = new Float32Array(width * height);
  let amp = 1;
  for (let o = 0; o < octaves; o++, amp *= .5) {
    const nx = cellsX << o, ny = cellsY << o, lattice = new Float32Array(nx * ny).map(() => next());
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const fx = x / width * nx, fy = y / height * ny, ix = Math.floor(fx), iy = Math.floor(fy);
      let tx = fx - ix, ty = fy - iy; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      const x1 = (ix + 1) % nx, y1 = (iy + 1) % ny;
      const a = lattice[iy * nx + ix], b = lattice[iy * nx + x1], c = lattice[y1 * nx + ix], d = lattice[y1 * nx + x1];
      out[y * width + x] += amp * (a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty);
    }
  }
  let lo = Infinity, hi = -Infinity;
  for (const v of out) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  return out.map(v => (v - lo) / (hi - lo));
}
