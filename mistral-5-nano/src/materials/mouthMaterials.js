// Inside of the mouth: wet, glossy mucous membrane in deep red-purple. The palate and the mouth floor take their
// shading from vertex colours (gums paler and pinker, darker towards the throat, see skull.js and jaw.js); a tiling
// relief map adds fine wrinkles and pores, and coarse papillae on the tongue. The sky reaches only a little way into
// the mouth: its light and reflections are dimmed inside, and more so where the vertex colours are dark (deep inside).
import * as THREE from 'three';
import { seededRandom } from '../lib/random.js';
import { tilingFbm } from '../lib/tilingNoise.js';
import { WORLD_SCALE_BUMP } from './skinMaterial.js';

const RELIEF_SIZE = 256, RELIEF_SEED = 51713;
const PORES = { cells: 24, octaves: 2 }, WRINKLES = { cells: [3, 14], octaves: 3 };
const PORE_SHARE = .55;                  // pores against wrinkles in the relief

// Colours (sRGB), finish, relief depth (world units) and how often the relief map repeats over each surface's UVs.
const LINING = { color: 0x561522, roughness: .3, clearcoat: .9, clearcoatRoughness: .12, relief: .0012, repeat: [60, 40] };
const TONGUE = { color: 0x681c2a, roughness: .45, clearcoat: .6, clearcoatRoughness: .25, relief: .0025, repeat: [5, 6] };
const CHEEK = { color: 0x3e1019, roughness: .32, clearcoat: .8, clearcoatRoughness: .15, relief: .0012, repeat: [6, 3] };
const THROAT = { roughness: .35, clearcoat: .7, clearcoatRoughness: .15 };
const WET = { specularIntensity: 1, specularColor: 0xffffff };
const SKY_INSIDE = { open: .4, deep: .08 };   // share of the sky light inside: in the open part, and deep in the throat

function reliefTexture() {
  const next = seededRandom(RELIEF_SEED);
  const pores = tilingFbm(next, PORES, RELIEF_SIZE), wrinkles = tilingFbm(next, WRINKLES, RELIEF_SIZE);
  const data = new Uint8Array(RELIEF_SIZE * RELIEF_SIZE * 4);
  for (let i = 0; i < pores.length; i++) {
    const h = PORE_SHARE * pores[i] + (1 - PORE_SHARE) * wrinkles[i];
    data.set([h * 255, h * 255, h * 255, 255], i * 4);
  }
  const t = new THREE.DataTexture(data, RELIEF_SIZE, RELIEF_SIZE, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

// Dims the sky inside the mouth: hemisphere fill, sky light and reflections (image-based light).
const DIM_SKY = /* glsl */`#include <lights_fragment_maps>
  #ifdef USE_COLOR
    float skyInside = mix(${SKY_INSIDE.deep.toFixed(3)}, ${SKY_INSIDE.open.toFixed(3)}, clamp(dot(vColor.rgb, vec3(1. / 3.)), 0., 1.));
  #else
    float skyInside = ${SKY_INSIDE.open.toFixed(3)};
  #endif
  irradiance *= skyInside; iblIrradiance *= skyInside; radiance *= skyInside;
  #ifdef USE_CLEARCOAT
    clearcoatRadiance *= skyInside;
  #endif`;

// look: colour and finish, plus relief depth and repeat when it has the relief map.
function wetMaterial(relief, { relief: depth, repeat, ...look }, extra) {
  const material = new THREE.MeshPhysicalMaterial({ ...WET, ...look, ...extra });
  if (depth) {
    material.bumpMap = relief.clone(); material.bumpMap.repeat.set(...repeat); material.bumpMap.needsUpdate = true;
    material.bumpScale = depth;
  }
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_maps>', DIM_SKY);
    if (depth) shader.fragmentShader = shader.fragmentShader.replace('#include <bumpmap_pars_fragment>', WORLD_SCALE_BUMP);
  };
  return material;
}

export function createMouthMaterials() {
  const relief = reliefTexture();
  return {
    mouthMat: wetMaterial(relief, LINING, { vertexColors: true, side: THREE.DoubleSide }),
    tongueMat: wetMaterial(relief, TONGUE, { vertexColors: true }),
    mouthLiningMat: wetMaterial(relief, CHEEK, { side: THREE.BackSide }),
    throatMat: wetMaterial(relief, THROAT, { vertexColors: true, side: THREE.BackSide }),
  };
}
