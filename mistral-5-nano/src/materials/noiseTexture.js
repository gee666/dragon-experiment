// A small tiling noise texture for shaders (cloud shapes, mist patches, rock detail): three independent fractal
// noise channels, each stretched to the full 0..1 range. Uses its own random sequence (not the shared one).
import * as THREE from 'three';
import { seededRandom } from '../lib/random.js';

const SIZE = 256;
const NOISE_SEED = 90411;
// Per channel: lattice cells across the tile for the first octave, and how many octaves.
const CHANNELS = [{ cells: 4, octaves: 6 }, { cells: 6, octaves: 5 }, { cells: 16, octaves: 4 }];

function tilingFbm(next, { cells, octaves }) {
  const out = new Float32Array(SIZE * SIZE);
  let amp = 1;
  for (let o = 0; o < octaves; o++, amp *= .5) {
    const n = cells << o, lattice = new Float32Array(n * n).map(() => next());
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const fx = x / SIZE * n, fy = y / SIZE * n, ix = Math.floor(fx), iy = Math.floor(fy);
      let tx = fx - ix, ty = fy - iy; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      const x1 = (ix + 1) % n, y1 = (iy + 1) % n;
      const a = lattice[iy * n + ix], b = lattice[iy * n + x1], c = lattice[y1 * n + ix], d = lattice[y1 * n + x1];
      out[y * SIZE + x] += amp * (a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty);
    }
  }
  let lo = Infinity, hi = -Infinity;
  for (const v of out) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  return out.map(v => (v - lo) / (hi - lo));
}

export function createNoiseTexture() {
  const next = seededRandom(NOISE_SEED);
  const channels = CHANNELS.map(c => tilingFbm(next, c));
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let i = 0; i < SIZE * SIZE; i++) {
    for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.round(channels[c][i] * 255);
    data[i * 4 + 3] = 255;
  }
  const texture = new THREE.DataTexture(data, SIZE, SIZE);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
