// The land around the crag, as a height function in metres (the cliff top is at y = 0):
// the crag's rock spur plunging into a deep valley, low forested hills on the valley floor, then ranges that
// grow taller and snowier with distance. Toward the setting sun the ranges stay lower, so it can set over them.
import { createNoise2D } from '../lib/noise.js';
import { smoothstep, lerp, angleDiff } from '../lib/math.js';
import { SUN_AZIMUTH } from './sun.js';

export const VALLEY_FLOOR = -330;
const TERRAIN_SEED = 51893;

// The rock spur under the cliff column; it runs out as a falling ridge toward RIDGE_DIRECTION.
// Lengths in metres; the spur only exists within `reach` of the cliff, and its rock is rough at two scales.
const CRAG = { top: -6.4, radius: 3.9, drop: 2.4, roughness: .16, roughScales: [23, 9], ridgeStretch: .28, blend: 18, reach: 900 };
const RIDGE_DIRECTION = [.6, -.8];
// Ranges: where they start to rise, how tall they get near and far, and their typical spacing.
const RANGES = { start: 450, rise: 2400, nearPeak: 700, farPeak: 2000, farFrom: 2500, farTo: 7000, wavelength: 2400, massWavelength: 6500, warp: 900, warpWavelength: 7000 };
const RIDGE_DETAIL = { wavelength: 650, amount: .45 };
const HILLS = { wavelength: 1700, height: 170 };
// The gap the sun sets through: half-width (radians) and how much lower the ranges are there.
const SUN_GAP = { azimuth: SUN_AZIMUTH * Math.PI / 180, width: .42, depth: .62 };

const noise = createNoise2D(TERRAIN_SEED);

// Smooth maximum: like Math.max but rounded over `k` metres, so the spur grows out of the valley floor.
function smax(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * .25;
}

function cragHeight(x, z) {
  const along = x * RIDGE_DIRECTION[0] + z * RIDGE_DIRECTION[1], across = x * RIDGE_DIRECTION[1] - z * RIDGE_DIRECTION[0];
  const reach = Math.hypot(across, along > 0 ? along * CRAG.ridgeStretch : along);
  const out = Math.max(0, reach - CRAG.radius);
  const [coarse, fine] = CRAG.roughScales;
  const rough = 1 + CRAG.roughness * (noise.eroded(x / coarse, z / coarse, 5) + .5 * noise.ridged(x / fine, z / fine, 3));
  return CRAG.top - CRAG.drop * out * rough;
}

function sunGap(x, z) {
  const off = angleDiff(Math.atan2(x, z), SUN_GAP.azimuth);
  return 1 - SUN_GAP.depth * Math.exp(-((off / SUN_GAP.width) ** 2));
}

// `detail` is the number of fine octaves; distant terrain gets fewer, since its mesh cannot show them anyway.
export function terrainHeight(x, z, detail = 6) {
  const r = Math.hypot(x, z);
  const warpX = x / RANGES.warpWavelength, warpZ = z / RANGES.warpWavelength;
  const wx = x + RANGES.warp * noise.fbm(warpX + 3.1, warpZ, 3), wz = z + RANGES.warp * noise.fbm(warpX, warpZ - 4.7, 3);
  const mass = .25 + .75 * smoothstep(-.25, .45, noise.fbm(wx / RANGES.massWavelength - 2.3, wz / RANGES.massWavelength + 1.9, 3));
  const crest = noise.ridged(wx / RANGES.wavelength, wz / RANGES.wavelength, 4);
  const carve = noise.eroded(x / RIDGE_DETAIL.wavelength, z / RIDGE_DETAIL.wavelength, detail);
  const peak = lerp(RANGES.nearPeak, RANGES.farPeak, smoothstep(RANGES.farFrom, RANGES.farTo, r)) * sunGap(x, z);
  const massif = mass * (.2 + .8 * crest ** 1.6) * (1 + RIDGE_DETAIL.amount * carve) * peak;
  const hills = HILLS.height * Math.max(0, .45 + noise.fbm(x / HILLS.wavelength + 9, z / HILLS.wavelength, 3) + .35 * noise.eroded(x / HILLS.wavelength * 3, z / HILLS.wavelength * 3, Math.min(detail, 5)));
  const valley = VALLEY_FLOOR + hills + Math.sqrt(smoothstep(RANGES.start, RANGES.rise, r)) * massif;
  return r < CRAG.reach ? smax(valley, cragHeight(x, z), CRAG.blend) : valley;
}
