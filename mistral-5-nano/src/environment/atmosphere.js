// The air at golden hour: one set of colours shared by the sky, the haze over the mountains and the
// mist in the valley, so distant ranges melt into the sky colour behind them.
// Distances are in metres (the dragon is about 7 m long); colours are sRGB hex scaled by linear intensities.
import * as THREE from 'three';
import { VALLEY_FLOOR } from './terrainHeight.js';
import { SUN_COLOR, SUN_INTENSITY, sunDirection } from './sun.js';

const SKY = {
  zenith: [0x24457e, .6],                   // deep blue overhead
  horizonAway: [0x9aa8c4, .32],              // pale mauve horizon opposite the sun
  horizonToSun: [0xffb070, .72],             // golden horizon under the sun
  beltOfVenus: [0xe0909a, .18],              // pink band low in the sky opposite the sun
  ground: [0x2a3036, .25],                   // below the horizon, seen only in reflections
};
const SUN_GLOW = { tight: .055, tightG: .93, wide: .095, wideG: .7 };   // forward scattering around the sun
const HAZE = { density: 1.6e-4, falloff: 1 / 1400, base: 0 };        // thins out with height
const MIST = { density: 2.2e-3, falloff: 1 / 60, color: [0x8f9cb3, .34], patchScale: 1 / 2200 };

const linear = ([hex, scale]) => new THREE.Color(hex).multiplyScalar(scale);
const f = v => v.toFixed(7);

// Uniform objects are shared by every material that uses ATMOSPHERE_GLSL.
export const atmosphereUniforms = {
  uSunDirection: { value: sunDirection },
  uSunRadiance: { value: new THREE.Color(SUN_COLOR).multiplyScalar(SUN_INTENSITY) },
  uZenith: { value: linear(SKY.zenith) },
  uHorizonAway: { value: linear(SKY.horizonAway) },
  uHorizonToSun: { value: linear(SKY.horizonToSun) },
  uBeltOfVenus: { value: linear(SKY.beltOfVenus) },
  uGround: { value: linear(SKY.ground) },
  uMistColor: { value: linear(MIST.color) },
};

// Sky colour by direction, the haze and valley mist laid over anything at a distance (height fog, integrated
// along the view ray). Needs `cameraPosition` and a noise texture `uNoise` (for patchy mist).
export const ATMOSPHERE_GLSL = /* glsl */`
uniform vec3 uSunDirection;
uniform vec3 uSunRadiance;
uniform vec3 uZenith;
uniform vec3 uHorizonAway;
uniform vec3 uHorizonToSun;
uniform vec3 uBeltOfVenus;
uniform vec3 uGround;
uniform vec3 uMistColor;

float hgPhase(float c, float g) {
  float g2 = g * g;
  return (1. - g2) / (12.566371 * pow(1. + g2 - 2. * g * c, 1.5));
}

// Sky colour without the sun's glow: golden horizon under the sun, mauve and pink opposite, blue overhead.
vec3 skyBase(vec3 dir) {
  float e = clamp(dir.y, 0., 1.);
  float toSun = .5 + .5 * dot(normalize(dir.xz + 1e-5), normalize(uSunDirection.xz));
  vec3 horizon = mix(uHorizonAway, uHorizonToSun, pow(toSun, 6.));
  vec3 col = mix(horizon, uZenith, smoothstep(0., 1., pow(e, .5)));
  return col + uBeltOfVenus * pow(1. - toSun, 2.) * exp(-pow((e - .09) / .07, 2.));
}

// Light scattered toward the eye around the sun.
vec3 sunGlow(vec3 dir) {
  float c = dot(dir, uSunDirection);
  return uSunRadiance * (${f(SUN_GLOW.tight)} * hgPhase(c, ${f(SUN_GLOW.tightG)}) + ${f(SUN_GLOW.wide)} * hgPhase(c, ${f(SUN_GLOW.wideG)}));
}

// Sky without sun disc and clouds. Below the horizon it keeps the horizon colour.
vec3 skyGradient(vec3 dir) {
  return skyBase(dir) + sunGlow(dir) * (1. - .7 * smoothstep(0., .5, dir.y));
}

// What the air itself looks like when looking through a lot of it along dir: the horizon colour, with the
// glow only where dir really points near the sun (looking down into the valley it fades).
vec3 hazeColor(vec3 dir) {
  return skyBase(normalize(vec3(dir.x, .015, dir.z))) + sunGlow(dir);
}

// Valley mist: cool where it lies in shadow, glowing toward the sun.
vec3 mistColor(vec3 dir) {
  return uMistColor + uSunRadiance * .08 * hgPhase(dot(dir, uSunDirection), .6);
}

// Optical depth of exponential height fog between the camera and a point dist away along rd.
float heightFogDepth(vec3 ro, vec3 rd, float dist, float density, float falloff, float base) {
  float b = falloff * rd.y;
  float along = abs(b * dist) > 1e-4 ? (1. - exp(-b * dist)) / b : dist;
  return density * exp(-falloff * (ro.y - base)) * along;
}

vec3 applyAtmosphere(vec3 col, vec3 worldPos, sampler2D noiseMap) {
  vec3 toPoint = worldPos - cameraPosition;
  float dist = length(toPoint);
  vec3 rd = toPoint / dist;
  float patches = 1.8 * smoothstep(.3, .75, texture2D(noiseMap, worldPos.xz * ${f(MIST.patchScale)}).g);
  float mist = heightFogDepth(cameraPosition, rd, dist, ${f(MIST.density)} * patches, ${f(MIST.falloff)}, ${f(VALLEY_FLOOR)});
  float haze = heightFogDepth(cameraPosition, rd, dist, ${f(HAZE.density)}, ${f(HAZE.falloff)}, ${f(HAZE.base)});
  col = mix(mistColor(rd), col, exp(-mist));
  return mix(hazeColor(rd), col, exp(-haze));
}
`;

// Fog for ordinary materials near the camera (the cliff and the dragon): only a breath of haze.
export const NEAR_FOG = { color: 0x9a96a0, density: .0035 };
