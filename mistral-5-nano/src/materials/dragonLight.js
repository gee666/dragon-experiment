// Light that only the dragon receives, added to its skin, horn and claw materials (scene lights reach everything,
// so these could not be added as lights without also changing the cliff):
//  - a rim of low sunlight from the real sun's direction (behind and to the left of the default view). It lights
//    the edges that face the sun, strongest at grazing angles and when the sun is behind the dragon, warm gold on
//    the scales and a soft sheen on their gloss.
//  - the sky fill is tinted cool and scaled, so the side away from the sun stays blue and lower in value than the
//    sunlit side while keeping its colour and scales.
import * as THREE from 'three';
import { rimLightDirection, SUN_COLOR } from '../environment/sun.js';

const RIM = { intensity: 14, edgePower: 2.2, edgeBoost: 2.4, behindFloor: .35, sheen: .5 };
const FILL_TINT = [.6, .68, .82];         // multiplies the sky's light on the dragon (indirect diffuse)

const uniforms = {
  uRimDirection: { value: rimLightDirection },
  uRimColor: { value: new THREE.Color(SUN_COLOR).multiplyScalar(RIM.intensity) },
  uFillTint: { value: new THREE.Vector3(...FILL_TINT) },
};

const f = v => v.toFixed(4);

const HEAD = /* glsl */`
uniform vec3 uRimDirection;
uniform vec3 uRimColor;
uniform vec3 uFillTint;
`;

const RIM_LIGHT = /* glsl */`
#include <lights_fragment_end>
{
  vec3 rimL = normalize((viewMatrix * vec4(uRimDirection, 0.)).xyz);
  float rimFacing = saturate(dot(geometryNormal, rimL));
  float rimEdge = pow(1. - saturate(dot(geometryNormal, geometryViewDir)), ${f(RIM.edgePower)});
  float rimBehind = mix(${f(RIM.behindFloor)}, 1., saturate(dot(-geometryViewDir, rimL)));
  float rimAmount = rimFacing * (1. + ${f(RIM.edgeBoost)} * rimEdge * rimBehind);
  reflectedLight.directDiffuse += uRimColor * BRDF_Lambert(material.diffuseColor) * rimAmount;
  reflectedLight.directSpecular += uRimColor * rimFacing * rimEdge * rimBehind * ${f(RIM.sheen)} * (1. - material.roughness);
  reflectedLight.indirectDiffuse *= uFillTint;
}
`;

// Adds the rim and the cool fill to a lit material's shader (call from onBeforeCompile).
export function addDragonLight(shader) {
  Object.assign(shader.uniforms, uniforms);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${HEAD}`)
    .replace('#include <lights_fragment_end>', RIM_LIGHT);
}

// Wraps a material so it receives the dragon's own light, keeping any onBeforeCompile it already has.
export function withDragonLight(material) {
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => { before.call(material, shader, renderer); addDragonLight(shader); };
  material.customProgramCacheKey = () => `${key}|dragonLight`;
  return material;
}

export const dragonLightUniforms = uniforms;
