// Material for every painted scale skin (body, legs, toes, wing arms and fingers, head). The relief in the bump map
// is in world units, so scales keep the same depth from far away and close up (three.js's own bump mapping scales
// the relief with the screen size of the texture, which flattens the scales in close-ups). Its slope is taken from
// texel differences and interpolated, so the relief stays smooth when a texel covers many screen pixels.
import * as THREE from 'three';
import { addDragonLight } from './dragonLight.js';

const MAX_SLOPE = 3;                    // steepest relief, height per unit across the skin
// roughness scales the painted roughness map: a little gloss, so single scales catch the low sun.
const LOOK = { roughness: .8, metalness: 0, clearcoat: .06, clearcoatRoughness: .55, specularIntensity: .9, specularColor: 0xfff0dc };

// Replaces three.js's bump mapping chunk (bumpmap_pars_fragment); shared with the horn material.
export const WORLD_SCALE_BUMP = /* glsl */`
uniform sampler2D bumpMap;
uniform float bumpScale;
// Height change per screen pixel, from the height slope across the texture (central differences, one texel apart or
// one screen footprint apart where the texture is minified).
vec2 dHdxy_fwd() {
  vec2 uv = vBumpMapUv, dx = dFdx(uv), dy = dFdy(uv);
  vec2 texel = 1. / vec2(textureSize(bumpMap, 0));
  vec2 stepUV = max(texel, .5 * (abs(dx) + abs(dy)));
  float hu = texture2D(bumpMap, uv + vec2(stepUV.x, 0.)).x - texture2D(bumpMap, uv - vec2(stepUV.x, 0.)).x;
  float hv = texture2D(bumpMap, uv + vec2(0., stepUV.y)).x - texture2D(bumpMap, uv - vec2(0., stepUV.y)).x;
  vec2 slope = bumpScale * vec2(hu, hv) / (2. * stepUV);
  return vec2(dot(slope, dx), dot(slope, dy));
}
// Mikkelsen's surface gradient with the screen derivatives of the position kept in world scale.
vec3 perturbNormalArb(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection) {
  vec3 sx = dFdx(surf_pos), sy = dFdy(surf_pos);
  vec3 r1 = cross(sy, surf_norm), r2 = cross(surf_norm, sx);
  float det = dot(sx, r1) * faceDirection;
  vec3 grad = sign(det) * (dHdxy.x * r1 + dHdxy.y * r2) / max(abs(det), 1e-14);
  float slope = length(grad);
  if (slope > ${MAX_SLOPE.toFixed(2)}) grad *= ${MAX_SLOPE.toFixed(2)} / slope;
  return normalize(surf_norm - grad);
}
`;

// maps: { color, surface } from makeScaleField; reliefDepth: world height of a full-range bump value;
// look: overrides of the default finish (clear coat, specular) for drier or glossier skins.
export function createSkinMaterial(maps, reliefDepth, look = {}) {
  const material = new THREE.MeshPhysicalMaterial({
    ...LOOK, ...look, map: maps.color, bumpMap: maps.surface, bumpScale: reliefDepth, roughnessMap: maps.surface, vertexColors: true,
  });
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <bumpmap_pars_fragment>', WORLD_SCALE_BUMP);
    addDragonLight(shader);
  };
  return material;
}
