// Cloud layers painted into the sky dome: a broken band of mid-level cloud and high streaks of cirrus.
// Each is a flat deck at some altitude, so it thins into streaks toward the horizon, drifting slowly. Cloud is
// lit by the low sun through its own thickness: edges facing the sun glow gold, the far side of the sky turns
// pink, thick cores stay grey-violet, and distant cloud fades into the haze over the horizon.
import * as THREE from 'three';

const f = v => v.toFixed(6);
const rgb = hex => { const c = new THREE.Color(hex); return `vec3(${f(c.r)}, ${f(c.g)}, ${f(c.b)})`; };

// altitude (m), tile size (m), stretch (x, z), coverage threshold and softness of the noise, opacity, drift (tiles/s).
// Highest first, so lower cloud is painted over it.
const LAYERS = [
  { altitude: 8000, scale: 21000, stretch: [.6, 2.5], coverage: .62, softness: .3, opacity: .55, drift: [.0006, 0] },
  { altitude: 2400, scale: 7000, stretch: [1, 1.3], coverage: .52, softness: .25, opacity: .97, drift: [.0016, .0004] },
];
const LIGHT = {
  probe: 220,            // how far toward the sun (m) the cloud is sampled to see how much light gets through
  absorption: 1.6,
  direct: .2, forward: .45, forwardG: .62,
  ambient: .6,
  gold: 0xffc68a, pink: 0xf7999b,
  banks: .55,            // how strongly the coverage varies from bank to bank
  hazeDistance: 60000,   // cloud this far away is mostly lost in the haze
};

export const CLOUDS_GLSL = /* glsl */`
float cloudField(vec2 p) {
  return texture2D(uNoise, p).r * .6 + texture2D(uNoise, p * 2.9 + vec2(.37, .11)).g * .3 + texture2D(uNoise, p * 8.3 + vec2(.71, .53)).b * .1;
}

vec3 cloudLayer(vec3 sky, vec3 dir, float altitude, float scale, vec2 stretch, float coverage, float softness, float opacity, vec2 drift) {
  if (dir.y < .004) return sky;
  float dist = altitude / dir.y;
  vec2 p = dir.xz * dist / scale * stretch + drift * uTime;
  // Coverage drifts over a larger scale, so cloud gathers in banks with clear sky between them.
  coverage += ${f(LIGHT.banks)} * (texture2D(uNoise, p * .21 + vec2(.5, .2)).r - .5);
  float density = smoothstep(coverage, coverage + softness, cloudField(p));
  if (density < .002) return sky;
  vec2 towardSun = normalize(uSunDirection.xz) * stretch * ${f(LIGHT.probe)} / scale;
  float lit = exp(-${f(LIGHT.absorption)} * smoothstep(coverage, coverage + softness, cloudField(p + towardSun)));
  float c = dot(dir, uSunDirection);
  vec3 tint = mix(${rgb(LIGHT.pink)}, ${rgb(LIGHT.gold)}, smoothstep(-.4, .9, c));
  vec3 direct = uSunRadiance * tint * lit * (${f(LIGHT.direct)} + ${f(LIGHT.forward)} * hgPhase(c, ${f(LIGHT.forwardG)}));
  vec3 ambient = mix(uHorizonAway, uZenith, .45) * ${f(LIGHT.ambient)};
  vec3 cloud = ambient * (1. - .35 * density) + direct * (1. - .4 * density);
  cloud = mix(hazeColor(dir), cloud, exp(-dist / ${f(LIGHT.hazeDistance)}));
  return mix(sky, cloud, density * opacity * smoothstep(.004, .05, dir.y));
}

vec3 applyClouds(vec3 sky, vec3 dir) {
${LAYERS.map(l => `  sky = cloudLayer(sky, dir, ${f(l.altitude)}, ${f(l.scale)}, vec2(${f(l.stretch[0])}, ${f(l.stretch[1])}), ${f(l.coverage)}, ${f(l.softness)}, ${f(l.opacity)}, vec2(${f(l.drift[0])}, ${f(l.drift[1])}));`).join('\n')}
  return sky;
}
`;
