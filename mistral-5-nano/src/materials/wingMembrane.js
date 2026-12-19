// Wing membrane material: thin leathery skin, darker and thicker along the bones, with a thickened hem on the free
// edges that is nibbled ragged, raised blood vessels (from the painted maps, wingMembraneMap.js), fine wrinkles
// running along the bones, creases fanning out from the wrist and a leathery grain.
// Light passing through: a light (or the low sun glowing in the sky) that is behind the membrane as seen from the
// camera shines through it deep red, only in the thin middle of each panel; near bones, body and edges, and along
// vessels, folds and a fine capillary net, the skin stays dark. Lit from the front it is dark leather. The cool sky
// light from the camera side is dimmed as on the rest of the dragon (dragonLight.js), so sunlit skin does not wash
// out pale pink. The membrane never shadows itself (SHADOW_TOWARD_SUN), so its far side still gets the light through.
// Uses the per-vertex `membrane` attribute (dragon/wings/membrane.js): distance to the held edges, to the free
// edges, and the panel coordinates c, s. Lengths below are in wing units.
import * as THREE from 'three';
import { SUN_GLOW_POSITION } from '../environment/sky.js';
import { keyLightDirection } from '../environment/sun.js';
import { dragonDirectLights } from './dragonLight.js';

const BONE = { reach: .17, darken: .55, glowReach: .28 };   // darker skin near bones and the body; how far it stays too thick to glow
const HEM = { width: .012, thickness: 1, tint: .45, color: '0.012, 0.008, 0.006', height: .0022 };
const RAGGED = { depth: .02, scale: 38, sharpness: 3 };     // bites out of the free edges
const VEIN_HEIGHT = .0018;
const WRINKLES = { spacing: .02, reach: .07, depth: .0011 };  // along the bones
const FAN = { halfWaves: 34, depth: .0009, fade: 3 };        // from the wrist
const GRAIN = { scale: 150, depth: .00035 };
const MAX_SLOPE = 2;                                          // steepest relief (height per unit across the skin)
const FOLD_THICKNESS = .12;                                  // folded skin is thicker where light passes through
// Uneven skin: thickness varies by `amount` over noise at these scales (per wing unit), and a fine net of capillaries.
const UNEVEN = { amount: .5, scales: [5, 14, 40], weights: [.5, .3, .2] };
const CAPILLARIES = { scale: 55, width: [.9, .98], thickness: .3 };
// Transmission: optical depth of thin and of fully thick skin, absorption per colour (red passes most), a diffuse
// share (the skin scatters the light that comes through it, so a panel glows whenever the light is on its far side),
// the glow when the light is right behind (a narrow lobe) with a wider halo and a broad glow, and sky light.
const TRANSLUCENCY = { thin: .7, thick: 3.2, absorb: '1.0, 3.2, 6.5', diffuse: .02, forward: 3.5, forwardPower: 220, halo: .2, haloPower: 24, glow: .45, glowPower: 3, sky: .01 };
const BASE_LUMA = .033;                                     // mean linear brightness of the painted skin
const MOTTLE_THROUGH = .5;                                  // how much of its mottling shows in the light coming through
const SKY_SUN = { color: 0xffc890, intensity: 1.4 };
const LOOK = { roughness: 1, metalness: 0, alphaTest: .5 };

const f = v => v.toFixed(6);
const RE_DIRECT = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';

const FRAGMENT_HEAD = /* glsl */`
uniform sampler2D uMembraneData;
uniform float uChartSize;
uniform vec3 uSkySunDirection;
uniform vec3 uSkySunColor;
varying vec4 vMembrane;
float membraneHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float membraneNoise(vec2 p) {
  vec2 i = floor(p), u = fract(p); u = u * u * (3. - 2. * u);
  return mix(mix(membraneHash(i), membraneHash(i + vec2(1., 0.)), u.x), mix(membraneHash(i + vec2(0., 1.)), membraneHash(i + vec2(1., 1.)), u.x), u.y);
}
// Bump from the screen derivatives of a height and of the position, both in world units (Mikkelsen's surface
// gradient, kept in world scale). Seen edge-on the surface keeps a minimum weight, so the result never vanishes.
vec3 membranePerturb(vec3 sx, vec3 sy, vec3 n, vec2 dh, float face) {
  float lx = max(length(sx), 1e-9), ly = max(length(sy), 1e-9);
  sx /= lx; sy /= ly;
  vec3 r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1) * face;
  return normalize(max(abs(det), .05) * n - sign(det) * (dh.x / lx * r1 + dh.y / ly * r2));
}
void membraneTransmit(vec3 L, vec3 lightColor, vec3 V, vec3 N, vec3 transmittance, inout ReflectedLight light) {
  float back = saturate(-dot(N, L));
  float behind = saturate(dot(-V, L));
  float forward = (${f(TRANSLUCENCY.forward)} * pow(behind, ${f(TRANSLUCENCY.forwardPower)}) + ${f(TRANSLUCENCY.halo)} * pow(behind, ${f(TRANSLUCENCY.haloPower)})
    + ${f(TRANSLUCENCY.glow)} * pow(behind, ${f(TRANSLUCENCY.glowPower)})) * smoothstep(0., .15, back);
  light.directDiffuse += lightColor * transmittance * (${f(TRANSLUCENCY.diffuse)} * back + forward);
}
`;

const SKIN = /* glsl */`
#include <map_fragment>
vec2 membraneChart = vMapUv * uChartSize;
float boneNear = exp(-vMembrane.x / ${f(BONE.reach)});
float hem = exp(-vMembrane.y / ${f(HEM.width)});
vec4 membraneData = texture2D(uMembraneData, vMapUv);
// Folds (-1..1, faded out where they would alias): wrinkles along the bones and creases fanning from the wrist.
float wrinkleFold = sin(vMembrane.x * 6.2832 / ${f(WRINKLES.spacing)} + 2.5 * membraneNoise(membraneChart * 4.)) * exp(-vMembrane.x / ${f(WRINKLES.reach)})
  * (.35 + .65 * membraneNoise(membraneChart * 9. + 3.)) * (1. - smoothstep(.2, .5, fwidth(vMembrane.x) / ${f(WRINKLES.spacing)}));
float fanFold = sin(vMembrane.z * 3.1416 * ${f(FAN.halfWaves)} + 3. * membraneNoise(membraneChart * 2.)) * pow(max(0., 1. - vMembrane.w), ${f(FAN.fade)})
  * (1. - smoothstep(.2, .5, fwidth(vMembrane.z) * ${f(FAN.halfWaves)}));
float uneven = 0.;
${UNEVEN.scales.map((sc, k) => `uneven += ${f(UNEVEN.weights[k])} * membraneNoise(membraneChart * ${f(sc)} + ${f(k * 17)});`).join('\n')}
float capillary = 1. - abs(2. * membraneNoise(membraneChart * ${f(CAPILLARIES.scale)}) - 1.);
capillary = smoothstep(${f(CAPILLARIES.width[0])}, ${f(CAPILLARIES.width[1])}, capillary) * (1. - smoothstep(.3, .6, length(fwidth(membraneChart)) * ${f(CAPILLARIES.scale)}));
float membraneThickness = clamp(max(membraneData.b, max(exp(-vMembrane.x / ${f(BONE.glowReach)}), hem * ${f(HEM.thickness)}))
  + ${f(FOLD_THICKNESS)} * (abs(wrinkleFold) + abs(fanFold)) + ${f(UNEVEN.amount)} * (2. * uneven - 1.) + ${f(CAPILLARIES.thickness)} * capillary, 0., 1.);
float membraneMottle = mix(1., clamp(dot(diffuseColor.rgb, vec3(1. / 3.)) / ${f(BASE_LUMA)}, .5, 1.6), ${f(MOTTLE_THROUGH)});
vec3 membraneTransmittance = exp(-vec3(${TRANSLUCENCY.absorb}) * (${f(TRANSLUCENCY.thin)} + membraneThickness * ${f(TRANSLUCENCY.thick)})) * membraneMottle;
diffuseColor.rgb *= mix(1., ${f(BONE.darken)}, boneNear);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${HEM.color}), hem * ${f(HEM.tint)});
// Relief, differentiated here: screen derivatives are only reliable before any fragment is discarded.
float grain = (membraneNoise(membraneChart * ${f(GRAIN.scale)}) - .5) * (1. - smoothstep(.3, .8, length(fwidth(membraneChart)) * ${f(GRAIN.scale)}));
float relief = membraneData.r * ${f(VEIN_HEIGHT)} + wrinkleFold * ${f(WRINKLES.depth)} + fanFold * ${f(FAN.depth)} + grain * ${f(GRAIN.depth)} + hem * ${f(HEM.height)};
vec3 surfaceDx = dFdx(-vViewPosition), surfaceDy = dFdy(-vViewPosition);
// No steeper than MAX_SLOPE; this also keeps out the odd invalid derivative along the edges of triangles.
vec2 reliefLimit = vec2(length(surfaceDx), length(surfaceDy)) * ${f(MAX_SLOPE)};
vec2 reliefSlope = clamp(vec2(dFdx(relief), dFdy(relief)), -reliefLimit, reliefLimit);
float bite = pow(membraneNoise(membraneChart * ${f(RAGGED.scale)}) * membraneNoise(membraneChart * ${f(RAGGED.scale * .37)} + 7.), ${f(RAGGED.sharpness)}) * 4.;
if (vMembrane.y < ${f(RAGGED.depth)} * bite) discard;
`;

const RELIEF = /* glsl */`
#include <normal_fragment_maps>
normal = membranePerturb(surfaceDx, surfaceDy, normal, reliefSlope, faceDirection);
`;

// For each light: what shines through, then (bumps must not catch light from behind the skin) what is reflected.
const LIGHT_THROUGH = /* glsl */`
		membraneTransmit(directLight.direction, directLight.color, geometryViewDir, nonPerturbedNormal, membraneTransmittance, reflectedLight);
		directLight.color *= smoothstep(0., .1, dot(nonPerturbedNormal, directLight.direction));
		`;

// The shadow lookup is offset towards the sun on both sides of the skin, so the membrane never shadows itself: the
// side facing away from the sun still receives the light that comes through it.
const SHADOW_TOWARD_SUN = /* glsl */`
vec3 shadowWorldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
shadowWorldNormal *= dot(shadowWorldNormal, uShadowLightDirection) < 0. ? -1. : 1.;
`;

const SKY_LIGHT = /* glsl */`
#include <lights_fragment_end>
membraneTransmit(normalize((viewMatrix * vec4(uSkySunDirection, 0.)).xyz), uSkySunColor, geometryViewDir, nonPerturbedNormal, membraneTransmittance, reflectedLight);
#if NUM_HEMI_LIGHTS > 0
for (int i = 0; i < NUM_HEMI_LIGHTS; i++) reflectedLight.indirectDiffuse += ${f(TRANSLUCENCY.sky)} * membraneTransmittance * getHemisphereLightIrradiance(hemisphereLights[i], -nonPerturbedNormal);
#endif
`;

// maps: { color, data } from paintWingMembrane; chartSize: wing units across the chart.
export function createWingMembraneMaterial(maps, chartSize) {
  const material = new THREE.MeshStandardMaterial({ ...LOOK, map: maps.color, roughnessMap: maps.data, side: THREE.DoubleSide });
  const uniforms = {
    uMembraneData: { value: maps.data },
    uChartSize: { value: chartSize },
    uSkySunDirection: { value: new THREE.Vector3(...SUN_GLOW_POSITION).normalize() },
    uSkySunColor: { value: new THREE.Color(SKY_SUN.color).multiplyScalar(SKY_SUN.intensity) },
    uShadowLightDirection: { value: keyLightDirection },
  };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 membrane;\nvarying vec4 vMembrane;\nuniform vec3 uShadowLightDirection;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMembrane = membrane;')
      .replace('#include <shadowmap_vertex>', THREE.ShaderChunk.shadowmap_vertex.replace('vec3 shadowWorldNormal = inverseTransformDirection( transformedNormal, viewMatrix );', SHADOW_TOWARD_SUN));
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_HEAD}`)
      .replace('#include <map_fragment>', SKIN)
      .replace('#include <normal_fragment_maps>', RELIEF)
      .replace('#include <lights_fragment_begin>', dragonDirectLights(1).replaceAll(RE_DIRECT, LIGHT_THROUGH + RE_DIRECT))
      .replace('#include <lights_fragment_end>', SKY_LIGHT);
  };
  return material;
}
