// Weathered granite for the crag, painted in world space so every rock (top, wall, boulders, gravel) matches:
// grey-brown stone with light and dark grains, hairline fractures, dark water streaks down steep faces, crusts of
// pale green-grey and orange lichen on exposed faces, and dark moss in the joints and hollows of the top.
// Geometry carries a `cavity` attribute (0..1, joints, recesses, contact with the ground) that darkens the stone,
// keeps lichen off it and lets moss grow there. Relief is added by bump mapping from the same noise.
// slabs: { glsl, uniforms } (slabs.js) to draw the joints between the slabs of the top as sharp cracks.
import * as THREE from 'three';

const f = v => v.toFixed(5);
const rgb = hex => { const c = new THREE.Color(hex); return `vec3(${f(c.r)}, ${f(c.g)}, ${f(c.b)})`; };

const STONE = { dark: 0x3a3530, light: 0x7a7268, warm: [1.04, 1, .95], cool: [.95, .99, 1.04] };
const SCALES = { big: 6.5, mid: 1.5, fine: .38, grain: .075 };       // noise sizes (m)
const UNTILE = 1.37;               // scale ratio of the second sample that hides the tiling of the fine noise
const GRAIN = { light: .28, darkFleck: .38 };
const FRACTURE = { width: .012, patches: [.56, .68], dark: .5 };
const JOINT = { width: .012, dark: .7, patches: [.3, .6] };
const STREAK = { width: .35, length: 3.5, dark: .32 };
const LICHEN = { pale: 0x7a7d69, orange: 0xa8782f, paleCover: [.6, .64], orangeCover: [.73, .75], orangeScale: .6, orangePatches: [.55, .7] };
const MOSS = { color: 0x343c1e, cover: [.38, .75], minUp: [.45, .8], patches: [.3, .6], bump: .004 };
const CAVITY_DARK = .6;
const ROUGHNESS = { stone: [.8, .95], lichen: .92, moss: 1 };
const BUMP = { depth: .012, maxSlope: 2.2 };

const vertexPars = /* glsl */`
attribute float cavity;
varying vec3 vRockPos;
varying vec3 vRockNormal;
varying float vCavity;
`;
const vertexMain = /* glsl */`
#include <worldpos_vertex>
vec4 rockWorld = vec4(transformed, 1.);
vec3 rockNormal = objectNormal;
#ifdef USE_INSTANCING
  rockWorld = instanceMatrix * rockWorld;
  rockNormal = mat3(instanceMatrix) * rockNormal;
#endif
vRockPos = (modelMatrix * rockWorld).xyz;
vRockNormal = normalize(mat3(modelMatrix) * rockNormal);
vCavity = cavity;
`;

const fragmentPars = slabGlsl => /* glsl */`
uniform sampler2D uRockNoise;
varying vec3 vRockPos;
varying vec3 vRockNormal;
varying float vCavity;
${slabGlsl}
vec4 rockNoise(vec3 p, vec3 w) {
  return texture2D(uRockNoise, p.zy) * w.x + texture2D(uRockNoise, p.xz) * w.y + texture2D(uRockNoise, p.xy) * w.z;
}
// Two samples at unrelated scales and turned against each other, so the small tiling texture never repeats visibly.
vec4 rockNoiseMixed(vec3 p, vec3 w) {
  vec3 q = vec3(.8 * p.x - .6 * p.z, p.y, .6 * p.x + .8 * p.z) * ${f(1 / UNTILE)} + 17.3;
  return .5 * (rockNoise(p, w) + rockNoise(q, w));
}
// Bump mapping from a height in world units (Mikkelsen's surface gradient), slope capped so cracks stay crisp.
vec3 rockBump(vec3 surfPos, vec3 n, float h) {
  vec3 sx = dFdx(surfPos), sy = dFdy(surfPos);
  vec3 r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1);
  vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) / max(abs(det), 1e-12);
  float slope = length(grad);
  if (slope > ${f(BUMP.maxSlope)}) grad *= ${f(BUMP.maxSlope)} / slope;
  return normalize(n - grad);
}
`;

const fragmentColor = slabs => /* glsl */`
#include <color_fragment>
vec3 rockN = normalize(vRockNormal);
vec3 triW = pow(abs(rockN), vec3(4.)); triW /= triW.x + triW.y + triW.z;
vec4 nBig = rockNoise(vRockPos / ${f(SCALES.big)}, triW);
vec4 nMid = rockNoise(vRockPos / ${f(SCALES.mid)}, triW);
vec4 nFine = rockNoiseMixed(vRockPos / ${f(SCALES.fine)}, triW);
vec4 nGrain = rockNoiseMixed(vRockPos / ${f(SCALES.grain)}, triW);
float up = rockN.y;

// Hairline fractures where a noise channel crosses its middle (in patches), and the joints between the top's slabs.
float fractureBlur = fwidth(nFine.r) * 1.5 + 1e-4;
float crack = (1. - smoothstep(${f(FRACTURE.width)}, ${f(FRACTURE.width)} + fractureBlur, abs(nFine.r - .5)))
  * smoothstep(${f(FRACTURE.patches[0])}, ${f(FRACTURE.patches[1])}, nMid.b) * ${f(FRACTURE.dark)};
float joint = 0.;
${slabs ? `
float jointDistance = slabJoint(vRockPos.xz);
joint = (1. - smoothstep(${f(JOINT.width)}, ${f(JOINT.width)} + fwidth(jointDistance) * 1.5 + 1e-4, jointDistance)) * smoothstep(.35, .7, up)
  * smoothstep(${f(JOINT.patches[0])}, ${f(JOINT.patches[1])}, nMid.r * .6 + nFine.g * .4);
crack = max(crack, joint * ${f(JOINT.dark)});` : ''}

float tone = clamp((nBig.r - .5) * 1.6 + (nMid.r - .5) * .9 + .5, 0., 1.);
vec3 stone = mix(${rgb(STONE.dark)}, ${rgb(STONE.light)}, tone);
stone *= mix(vec3(${STONE.warm.map(f)}), vec3(${STONE.cool.map(f)}), nBig.g);
stone *= 1. - ${f(GRAIN.light)} * .5 + ${f(GRAIN.light)} * smoothstep(.3, .7, nGrain.g);
stone *= 1. - ${f(GRAIN.darkFleck)} * smoothstep(.68, .76, nGrain.r);
// Water streaks down steep faces.
vec2 streakAt = abs(rockN.x) > abs(rockN.z) ? vRockPos.zy : vRockPos.xy;
float streak = texture2D(uRockNoise, streakAt / vec2(${f(STREAK.width)}, ${f(STREAK.length)})).g;
stone *= 1. - ${f(STREAK.dark)} * (1. - abs(up)) * smoothstep(.45, .8, streak);

// Lichen crusts on exposed stone, moss in the hollows and joints of the top.
float exposed = 1. - vCavity;
float paleLichen = smoothstep(${f(LICHEN.paleCover[0])}, ${f(LICHEN.paleCover[1])}, nBig.b * .45 + nMid.b * .4 + nFine.g * .15) * exposed * smoothstep(-.4, .3, up);
float orangeLichen = smoothstep(${f(LICHEN.orangeCover[0])}, ${f(LICHEN.orangeCover[1])}, rockNoise(vRockPos / ${f(LICHEN.orangeScale)}, triW).r)
  * smoothstep(${f(LICHEN.orangePatches[0])}, ${f(LICHEN.orangePatches[1])}, nBig.b) * exposed * smoothstep(0., .6, up);
float moss = smoothstep(${f(MOSS.cover[0])}, ${f(MOSS.cover[1])}, vCavity + (nMid.g - .5) * .7 + joint * .3)
  * smoothstep(${f(MOSS.minUp[0])}, ${f(MOSS.minUp[1])}, up) * smoothstep(${f(MOSS.patches[0])}, ${f(MOSS.patches[1])}, nBig.r * .5 + nFine.r * .5);
stone = mix(stone, ${rgb(LICHEN.pale)} * (.8 + .4 * nGrain.r), paleLichen * .6);
stone = mix(stone, ${rgb(LICHEN.orange)} * (.75 + .5 * nGrain.g), orangeLichen * .9);
stone *= (1. - ${f(CAVITY_DARK)} * vCavity * (1. - moss)) * (1. - crack);
stone = mix(stone, ${rgb(MOSS.color)} * (.55 + .8 * nGrain.b), moss);
diffuseColor.rgb *= stone;

float rockRoughness = mix(${f(ROUGHNESS.stone[0])}, ${f(ROUGHNESS.stone[1])}, nFine.g);
rockRoughness = mix(rockRoughness, ${f(ROUGHNESS.lichen)}, max(paleLichen, orangeLichen));
rockRoughness = mix(rockRoughness, ${f(ROUGHNESS.moss)}, moss);
float rockRelief = ((nMid.g * .5 + nFine.b * .3 + nGrain.b * .2 - crack) * (1. - .7 * moss) + moss * nGrain.r * ${f(MOSS.bump / BUMP.depth)}) * ${f(BUMP.depth)};
`;

export function createRockMaterial(noiseTexture, slabs = null) {
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uRockNoise: { value: noiseTexture } }, slabs ? slabs.uniforms : {});
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${vertexPars}`)
      .replace('#include <worldpos_vertex>', vertexMain);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${fragmentPars(slabs ? slabs.glsl : '')}`)
      .replace('#include <color_fragment>', fragmentColor(!!slabs))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rockRoughness;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = rockBump(-vViewPosition, normal, rockRelief);');
  };
  material.customProgramCacheKey = () => (slabs ? 'rock-slabs' : 'rock');
  return material;
}
