// How the dragon takes the light, added to its skin, horn and claw materials (scene lights reach everything, so
// these could not be done with lights without also changing the cliff). The drama comes from the sun alone:
//  - the sun itself (directional light 0) lights the dragon a little more strongly than the cliff.
//  - a rim of low sunlight along the edges that face the real sun (behind and to the left of the default view),
//    strongest at grazing angles and when the sun is behind the dragon. It only shows where the sunlight is not
//    shadowed (the key light's shadow stands in for it), so nothing in shadow glows.
//  - the sky's light on the dragon (hemisphere, reflections of the sky, and the cool sky light from the camera side)
//    is dimmed and tinted cool, so the side away from the sun stays dark, blue and low in value.
import * as THREE from 'three';
import { rimLightDirection, SUN_COLOR } from '../environment/sun.js';

const RIM = { intensity: 22, edgePower: 2.4, behindFloor: .3, sheen: .12 };
const FILL_TINT = [.4, .47, .62];      // multiplies the sky's light on the dragon (indirect diffuse)
// Directional lights other than the sun (the sky light and the bounce, lighting.js) are scaled by this on the dragon.
// three.js puts shadow-casting lights first, so the sun is directional light 0.
const SKY_DIRECT = .35;
// The sun on the dragon is this much stronger than on the cliff, so its sunlit faces carry the picture.
const SUN_BOOST = 1.3;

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

// The lights_fragment_begin chunk with, in the directional light loop: how much of the sun gets through its shadow
// (dragonSunShadow), the sun scaled by sunBoost and the other directional lights dimmed by SKY_DIRECT.
const SUN_INFO = 'getDirectionalLightInfo( directionalLight, directLight );';
const RE_DIRECT = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
// sunBoost: how much stronger the sun is on this material than on the cliff.
export function dragonDirectLights(sunBoost = SUN_BOOST) {
  const chunk = THREE.ShaderChunk.lights_fragment_begin, at = chunk.indexOf(SUN_INFO) + SUN_INFO.length;
  const loop = chunk.slice(at).replace(RE_DIRECT, `
		#if ( UNROLLED_LOOP_INDEX == 0 )
		dragonSunShadow = dot(directLight.color, vec3(1.)) / max(dot(dragonUnshadowed, vec3(1.)), 1e-6);
		directLight.color *= ${f(sunBoost)};
		#else
		directLight.color *= ${f(SKY_DIRECT)};
		#endif
		${RE_DIRECT}`);
  return `float dragonSunShadow = 1.;\nvec3 dragonUnshadowed;\n${chunk.slice(0, at)}\ndragonUnshadowed = directLight.color;${loop}`;
}

const RIM_LIGHT = /* glsl */`
#include <lights_fragment_end>
{
  vec3 rimL = normalize((viewMatrix * vec4(uRimDirection, 0.)).xyz);
  float rimFacing = saturate(dot(geometryNormal, rimL));
  float rimEdge = pow(1. - saturate(dot(geometryNormal, geometryViewDir)), ${f(RIM.edgePower)});
  float rimBehind = mix(${f(RIM.behindFloor)}, 1., saturate(dot(-geometryViewDir, rimL)));
  float rimAmount = rimFacing * rimEdge * rimBehind * saturate(dragonSunShadow);
  reflectedLight.directDiffuse += uRimColor * BRDF_Lambert(material.diffuseColor) * rimAmount;
  reflectedLight.directSpecular += uRimColor * rimAmount * ${f(RIM.sheen)} * (1. - material.roughness);
  reflectedLight.indirectDiffuse *= uFillTint;
}
`;

// Adds the rim, the dimmed sky light and the cool fill to a lit material's shader (call from onBeforeCompile).
export function addDragonLight(shader) {
  Object.assign(shader.uniforms, uniforms);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${HEAD}`)
    .replace('#include <lights_fragment_begin>', dragonDirectLights())
    .replace('#include <lights_fragment_end>', RIM_LIGHT);
}

// Wraps a material so it takes the light like the rest of the dragon, keeping any onBeforeCompile it already has.
export function withDragonLight(material) {
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => { before.call(material, shader, renderer); addDragonLight(shader); };
  material.customProgramCacheKey = () => `${key}|dragonLight`;
  return material;
}

