// A small tiling noise texture for shaders (cloud shapes, mist patches, rock detail): three independent fractal
// noise channels, each stretched to the full 0..1 range. Uses its own random sequence (not the shared one).
import * as THREE from 'three';
import { seededRandom } from '../lib/random.js';
import { tilingFbm } from '../lib/tilingNoise.js';

const SIZE = 256;
const NOISE_SEED = 90411;
// Per channel: lattice cells across the tile for the first octave, and how many octaves.
const CHANNELS = [{ cells: 4, octaves: 6 }, { cells: 6, octaves: 5 }, { cells: 16, octaves: 4 }];

export function createNoiseTexture() {
  const next = seededRandom(NOISE_SEED);
  const channels = CHANNELS.map(c => tilingFbm(next, c, SIZE));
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
