// Keratin for the horns, the cheek frill spines and the dorsal spines: layered horn, dark brown and rough with
// growth ridges where it leaves the skin, paler, smoother and polished towards an ivory tip. A tiling detail map
// adds fine fibres running lengthwise, darker pigment streaks, scratches and small chips.
//
// Geometry using this material needs `uv` (u along the horn, v once around it) and a float attribute `hornT`
// (0 at the root, 1 at the tip), which sets the polish and the growth bands round the base. Base colour comes from
// vertex colours (keratinTone).
import * as THREE from 'three';
import { clamp, lerp, keyed, smoothstep } from '../lib/math.js';
import { seededRandom } from '../lib/random.js';
import { tilingFbm } from '../lib/tilingNoise.js';
import { WORLD_SCALE_BUMP } from './skinMaterial.js';
import { addDragonLight } from './dragonLight.js';

// Colour along the horn (linear): where it meets the skin, the ridged base, the middle, the worn tip.
const TONE_STOPS = { root: [.03, .022, .015], base: [.075, .054, .035], mid: [.3, .24, .16], tip: [.66, .59, .45] };
const TONE_KEYS = [[0, 0], [.1, 1], [.55, 2], [1, 3]];
const TONES = [TONE_STOPS.root, TONE_STOPS.base, TONE_STOPS.mid, TONE_STOPS.tip];
const GROWTH_BAND_DARK = .45;            // how dark the grooves between growth ridges get

// Detail map: tile size, fibres and pigment streaks (lattice cells along, around), scratches and chips (pixels).
const DETAIL_SIZE = 512, DETAIL_SEED = 40217;
const FIBRES = { cells: [3, 64], octaves: 3 }, FINE_FIBRES = { cells: [8, 192], octaves: 2 }, PIGMENT = { cells: [2, 9], octaves: 3 };
const SCRATCHES = { count: 240, length: [6, 46], depth: [.35, 1] };
const GRAIN = { count: 420, length: [60, 360], wander: .04, depth: [.15, .45] };   // long dark fibres
const CHIPS = { count: 28, radius: [1.5, 4], stretch: 2.6 };   // small flakes, longer along the horn
const STREAK = { dark: .55, edges: [.22, .72] };   // pigment streaks: colour multiplier in the darkest streaks
const SCRATCH_PALE = .45, CHIP_DARK = .3, GRAIN_DARK = .6;

// Finish: roughness and relief from root to tip, a thin polish on the tip, warm, low specular.
const ROUGH = { root: .88, tip: .36 };
const POLISH = { clearcoat: .3, roughness: .25, from: .45 };   // clear coat fades in from this hornT
const FIBRE_DEPTH = .0016;               // world height of a full-range bump value
const TIP_RELIEF = .35;                  // share of the relief left at the tip
const SPECULAR = { intensity: .5, color: 0xffe0bc };
// Growth bands: rings round the horn from the root up to ZONE of its length, darker, rougher and sunken in between.
const GROWTH = { bands: 48, zone: .5, wobble: .18, uneven: .7, width: [.32, .49], dark: .32, rough: .1, depth: .002 };

// Base colour at f (0 root .. 1 tip), darkened in the groove between growth ridges (groove 0..1).
export function keratinTone(f, groove = 0, out = [0, 0, 0]) {
  const x = clamp(keyed(TONE_KEYS, clamp(f, 0, 1)), 0, TONES.length - 1), k = Math.min(TONES.length - 2, Math.floor(x)), s = x - k;
  const dark = 1 - GROWTH_BAND_DARK * groove;
  for (let c = 0; c < 3; c++) out[c] = lerp(TONES[k][c], TONES[k + 1][c], s) * dark;
  return out;
}

// Rasterises a line of the given strength into a wrapping single-channel image, tapering at both ends. wander bends
// it a little at every step (radians), so long fibres are not ruler straight.
function scratch(img, x0, y0, angle, length, strength, wander = 0, next = null) {
  const steps = Math.ceil(length * 2);
  for (let i = 0, x = x0, y = y0; i <= steps; i++) {
    if (wander) angle += (next() - .5) * wander;
    x += Math.cos(angle) * .5; y += Math.sin(angle) * .5;
    const taper = Math.sin(Math.PI * i / steps);
    const px = ((Math.round(x) % DETAIL_SIZE) + DETAIL_SIZE) % DETAIL_SIZE, py = ((Math.round(y) % DETAIL_SIZE) + DETAIL_SIZE) % DETAIL_SIZE;
    const k = py * DETAIL_SIZE + px;
    img[k] = Math.max(img[k], strength * taper);
  }
}

function chip(img, cx, cy, radius) {
  const r = Math.ceil(radius * CHIPS.stretch + 1);
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const d = Math.hypot(x / CHIPS.stretch, y) / radius;
    if (d >= 1) continue;
    const px = ((Math.round(cx) + x) % DETAIL_SIZE + DETAIL_SIZE) % DETAIL_SIZE, py = ((Math.round(cy) + y) % DETAIL_SIZE + DETAIL_SIZE) % DETAIL_SIZE;
    const k = py * DETAIL_SIZE + px;
    img[k] = Math.max(img[k], 1 - d * d);
  }
}

// Detail maps: colour multiplier (rgb), and height (R) with roughness multiplier (G). x runs along, y around.
function keratinDetail() {
  const next = seededRandom(DETAIL_SEED), n = DETAIL_SIZE * DETAIL_SIZE;
  const fibre = tilingFbm(next, FIBRES, DETAIL_SIZE), fine = tilingFbm(next, FINE_FIBRES, DETAIL_SIZE), pigment = tilingFbm(next, PIGMENT, DETAIL_SIZE);
  const scratches = new Float32Array(n), chips = new Float32Array(n), grain = new Float32Array(n);
  const between = ([lo, hi]) => lo + (hi - lo) * next();
  for (let i = 0; i < SCRATCHES.count; i++) scratch(scratches, next() * DETAIL_SIZE, next() * DETAIL_SIZE, next() * Math.PI * 2, between(SCRATCHES.length), between(SCRATCHES.depth));
  for (let i = 0; i < GRAIN.count; i++) scratch(grain, next() * DETAIL_SIZE, next() * DETAIL_SIZE, (next() - .5) * GRAIN.wander * 4, between(GRAIN.length), between(GRAIN.depth), GRAIN.wander, next);
  for (let i = 0; i < CHIPS.count; i++) chip(chips, next() * DETAIL_SIZE, next() * DETAIL_SIZE, between(CHIPS.radius));

  const color = new Uint8Array(n * 4), surface = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const streak = lerp(STREAK.dark, 1, smoothstep(STREAK.edges[0], STREAK.edges[1], pigment[i]));
    let m = streak * (.78 + .22 * fibre[i]) * (.9 + .1 * fine[i]) * (1 - GRAIN_DARK * grain[i]);
    m = lerp(m, 1, scratches[i] * SCRATCH_PALE) * (1 - CHIP_DARK * chips[i]);
    color.set([m * 255, m * .975 * 255, m * .94 * 255, 255], i * 4);
    const height = .55 + .22 * (fibre[i] - .5) + .16 * (fine[i] - .5) - .25 * grain[i] - .3 * scratches[i] - .45 * chips[i];
    const rough = .78 + .14 * fine[i] + .2 * scratches[i] + .25 * chips[i];
    surface.set([clamp(height, 0, 1) * 255, clamp(rough, 0, 1) * 255, 0, 255], i * 4);
  }
  const texture = data => {
    const t = new THREE.DataTexture(data, DETAIL_SIZE, DETAIL_SIZE, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
    t.anisotropy = 8; t.needsUpdate = true;
    return t;
  };
  return { color: texture(color), surface: texture(surface) };
}

function addPolish(shader) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float hornT;\nvarying float vHornT;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHornT = hornT;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vHornT;')
    .replace('#include <bumpmap_pars_fragment>', WORLD_SCALE_BUMP)
    .replace('#include <map_fragment>', `#include <map_fragment>
      float growthPhase = vHornT * ${GROWTH.bands.toFixed(1)} + ${GROWTH.uneven.toFixed(3)} * sin(vHornT * 23.) + ${GROWTH.wobble.toFixed(3)} * sin(vMapUv.y * 12.566);
      float growthGroove = smoothstep(${GROWTH.width[0].toFixed(3)}, ${GROWTH.width[1].toFixed(3)}, abs(fract(growthPhase) - .5)) * (1. - smoothstep(0., ${GROWTH.zone.toFixed(3)}, vHornT));
      diffuseColor.rgb *= 1. - ${GROWTH.dark.toFixed(3)} * growthGroove;`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = min(1., roughnessFactor * mix(${ROUGH.root.toFixed(3)}, ${ROUGH.tip.toFixed(3)}, smoothstep(0., 1., vHornT)) + ${GROWTH.rough.toFixed(3)} * growthGroove);`)
    .replace('#include <normal_fragment_maps>',
      `float growthHeight = -${GROWTH.depth.toFixed(4)} * growthGroove;
      normal = perturbNormalArb(-vViewPosition, normal, dHdxy_fwd() * mix(1., ${TIP_RELIEF.toFixed(3)}, vHornT) + vec2(dFdx(growthHeight), dFdy(growthHeight)), faceDirection);`)
    .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
      material.clearcoat *= smoothstep(${POLISH.from.toFixed(3)}, 1., vHornT);`);
  addDragonLight(shader);
}

export function createKeratinMaterial() {
  const detail = keratinDetail();
  const material = new THREE.MeshPhysicalMaterial({
    vertexColors: true, map: detail.color, bumpMap: detail.surface, bumpScale: FIBRE_DEPTH, roughnessMap: detail.surface, roughness: 1,
    metalness: 0, clearcoat: POLISH.clearcoat, clearcoatRoughness: POLISH.roughness,
    specularIntensity: SPECULAR.intensity, specularColor: SPECULAR.color,
  });
  material.onBeforeCompile = addPolish;
  return material;
}
