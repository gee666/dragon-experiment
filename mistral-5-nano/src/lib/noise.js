// Seeded 2D gradient noise with analytic derivatives, and the fractal sums built from it.
// Each generator has its own private random sequence, so it never disturbs the shared one (random.js).
import { seededRandom } from './random.js';

const LATTICE = 256;
// Each octave is turned by about 37 degrees so the lattice axes never line up into visible grid patterns.
const OCTAVE_COS = .8, OCTAVE_SIN = .6, LACUNARITY = 2.03;
const GRADIENT_SCALE = 1.4;   // stretches the gradient noise to about -1..1

export function createNoise2D(seed) {
  const next = seededRandom(seed);
  const perm = new Uint16Array(LATTICE * 2), gradX = new Float32Array(LATTICE), gradY = new Float32Array(LATTICE);
  for (let i = 0; i < LATTICE; i++) {
    const angle = next() * Math.PI * 2;
    perm[i] = i; gradX[i] = Math.cos(angle) * GRADIENT_SCALE; gradY[i] = Math.sin(angle) * GRADIENT_SCALE;
  }
  for (let i = LATTICE - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < LATTICE; i++) perm[i + LATTICE] = perm[i];
  const sample = { value: 0, dx: 0, dy: 0 };

  // Value in about -1..1 and its gradient (quintic fade, so the slope is continuous). Returns a shared object.
  function noised(x, y) {
    const xf = Math.floor(x), yf = Math.floor(y), fx = x - xf, fy = y - yf;
    const xi = xf & 255, yi = yf & 255;
    const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10), uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const dux = 30 * fx * fx * (fx * (fx - 2) + 1), duy = 30 * fy * fy * (fy * (fy - 2) + 1);
    const ia = perm[xi + perm[yi]], ib = perm[xi + 1 + perm[yi]], ic = perm[xi + perm[yi + 1]], id = perm[xi + 1 + perm[yi + 1]];
    const a = gradX[ia] * fx + gradY[ia] * fy, b = gradX[ib] * (fx - 1) + gradY[ib] * fy;
    const c = gradX[ic] * fx + gradY[ic] * (fy - 1), d = gradX[id] * (fx - 1) + gradY[id] * (fy - 1);
    const k = a - b - c + d;
    sample.value = a + (b - a) * ux + (c - a) * uy + k * ux * uy;
    sample.dx = gradX[ia] + (gradX[ib] - gradX[ia]) * ux + (gradX[ic] - gradX[ia]) * uy + (gradX[ia] - gradX[ib] - gradX[ic] + gradX[id]) * ux * uy
      + dux * (b - a + k * uy);
    sample.dy = gradY[ia] + (gradY[ib] - gradY[ia]) * ux + (gradY[ic] - gradY[ia]) * uy + (gradY[ia] - gradY[ib] - gradY[ic] + gradY[id]) * ux * uy
      + duy * (c - a + k * ux);
    return sample;
  }
  const noise = (x, y) => noised(x, y).value;

  // Plain fractal sum, about -1..1.
  function fbm(x, y, octaves) {
    let sum = 0, amp = .5, norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += amp * noise(x, y); norm += amp; amp *= .5;
      const rx = OCTAVE_COS * x - OCTAVE_SIN * y, ry = OCTAVE_SIN * x + OCTAVE_COS * y;
      x = rx * LACUNARITY + 13.7; y = ry * LACUNARITY - 7.1;
    }
    return sum / norm;
  }

  // Sharp crests (0..1): each octave is folded into ridges, and weighted by the octave above it so detail
  // gathers along the crest lines and the valleys between them stay smooth.
  function ridged(x, y, octaves) {
    let sum = 0, amp = .5, weight = 1, norm = 0;
    for (let i = 0; i < octaves; i++) {
      let n = 1 - Math.abs(noise(x, y)); n *= n;
      sum += amp * n * weight; norm += amp;
      weight = Math.min(1, n * 1.6); amp *= .5;
      const rx = OCTAVE_COS * x - OCTAVE_SIN * y, ry = OCTAVE_SIN * x + OCTAVE_COS * y;
      x = rx * LACUNARITY + 5.3; y = ry * LACUNARITY + 11.9;
    }
    return sum / norm;
  }

  // Eroded fractal sum (about -1..1): finer octaves are damped where the coarser ones are already steep, so
  // slopes stay clean and long gullies and spurs form, like water-carved rock.
  function eroded(x, y, octaves) {
    let sum = 0, amp = .5, gx = 0, gy = 0, norm = 0;
    for (let i = 0; i < octaves; i++) {
      const n = noised(x, y);
      gx += n.dx; gy += n.dy;
      sum += amp * n.value / (1 + gx * gx + gy * gy); norm += amp;
      amp *= .5;
      const rx = OCTAVE_COS * x - OCTAVE_SIN * y, ry = OCTAVE_SIN * x + OCTAVE_COS * y;
      x = rx * LACUNARITY - 3.3; y = ry * LACUNARITY + 8.8;
    }
    return sum / norm;
  }

  return { noise, noised, fbm, ridged, eroded };
}
