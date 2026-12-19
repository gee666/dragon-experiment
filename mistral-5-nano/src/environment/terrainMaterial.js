// Shading for the mountains: rock on steep faces with horizontal strata, snow on the high ledges, dark conifer
// forest low down, scree and alpine grass in between. Lit by the low sun (with the baked mountain shadows)
// and the sky, then faded into haze and valley mist with distance (atmosphere.js).
import * as THREE from 'three';
import { ATMOSPHERE_GLSL, atmosphereUniforms } from './atmosphere.js';

const f = v => v.toFixed(5);
const rgb = hex => { const c = new THREE.Color(hex); return `vec3(${f(c.r)}, ${f(c.g)}, ${f(c.b)})`; };

const ROCK = { dark: 0x3b3833, light: 0x8a8174, strataSpacing: 14 };
const SNOW = { color: 0xf2f4f8, line: 560, lineJitter: 380, maxSlope: .5 };
const FOREST = { color: 0x2c3a26, line: 120, lineJitter: 260, maxSlope: .62 };
const MEADOW = { color: 0x3f4130, scree: 0x6a645a };
// Water-cut gullies streaking down steep faces: widths and lengths (m) of the two sizes, and how dark they get.
const GULLIES = { width: 70, length: 420, wideWidth: 190, wideLength: 900, darken: .5 };
const FOREST_PATCHES = 650;                              // size (m) of forest stands and clearings
const RELIEF = { scale: 140, fine: 31, depth: 3 };      // fine bumps (m) added per pixel
const SKY_LIGHT = .9;                                    // strength of the light from the sky dome
// Sizes (m) of the colour variation: snow and tree lines wander broadly, rock and scree vary at mid and fine scale.
const VARIATION = { broad: 1300, mid: 230, fine: 41 };

const vertexShader = /* glsl */`
attribute float sunlight;
varying vec3 vWorld;
varying vec3 vNormal;
varying float vSunlight;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.);
  vWorld = world.xyz;
  vNormal = normal;
  vSunlight = sunlight;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const fragmentShader = /* glsl */`
uniform sampler2D uNoise;
varying vec3 vWorld;
varying vec3 vNormal;
varying float vSunlight;
${ATMOSPHERE_GLSL}

vec3 bumpNormal(vec3 n, float height) {
  vec3 sx = dFdx(vWorld), sy = dFdy(vWorld);
  vec3 r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1);
  vec3 grad = sign(det) * (dFdx(height) * r1 + dFdy(height) * r2);
  return normalize(abs(det) * n - grad);
}

void main() {
  vec3 n = normalize(vNormal);
  float steep = smoothstep(.3, .7, 1. - n.y);
  // Steep faces take their relief from the side (stretched into horizontal rock bands), flat ground from above.
  vec2 side = abs(n.x) > abs(n.z) ? vWorld.zy : vWorld.xy;
  float top = texture2D(uNoise, vWorld.xz / ${f(RELIEF.scale)}).b + .5 * texture2D(uNoise, vWorld.xz / ${f(RELIEF.fine)}).g;
  float bands = texture2D(uNoise, side * vec2(1. / ${f(RELIEF.scale)}, 1. / ${f(ROCK.strataSpacing)})).b;
  float face = bands + .5 * texture2D(uNoise, side / ${f(RELIEF.fine)}).g;
  float gully = smoothstep(.5, .8, texture2D(uNoise, side / vec2(${f(GULLIES.width)}, ${f(GULLIES.length)})).r)
    + .7 * smoothstep(.55, .85, texture2D(uNoise, side / vec2(${f(GULLIES.wideWidth)}, ${f(GULLIES.wideLength)}) + .37).g);
  gully *= smoothstep(.15, .5, 1. - n.y);
  n = bumpNormal(n, (mix(top, face, steep) - gully) * ${f(RELIEF.depth)});

  float slope = 1. - n.y;
  float broad = texture2D(uNoise, vWorld.xz / ${f(VARIATION.broad)}).r;
  float mid = texture2D(uNoise, vWorld.xz / ${f(VARIATION.mid)}).g;
  float fine = texture2D(uNoise, vWorld.xz / ${f(VARIATION.fine)}).b;

  vec3 rock = mix(${rgb(ROCK.dark)}, ${rgb(ROCK.light)}, clamp(mid * .6 + bands * .55 - .1, 0., 1.)) * (1. - ${f(GULLIES.darken)} * min(gully, 1.));
  vec3 ground = mix(${rgb(MEADOW.color)}, ${rgb(MEADOW.scree)}, smoothstep(.3, .7, fine));
  vec3 albedo = mix(rock, ground, (1. - smoothstep(.22, .48, slope)) * .8);

  float treeLine = ${f(FOREST.line)} + (broad - .5) * ${f(FOREST.lineJitter)};
  float forest = (1. - smoothstep(treeLine - 60., treeLine + 40., vWorld.y)) * (1. - smoothstep(${f(FOREST.maxSlope - .15)}, ${f(FOREST.maxSlope)}, slope));
  forest *= smoothstep(.2, .38, texture2D(uNoise, vWorld.xz / ${f(FOREST_PATCHES)}).g);
  albedo = mix(albedo, ${rgb(FOREST.color)} * (.55 + .9 * fine), forest);

  float snowLine = ${f(SNOW.line)} + (broad - .5) * ${f(SNOW.lineJitter)};
  float snow = smoothstep(snowLine - 80., snowLine + 80., vWorld.y + 120. * (fine - .5));
  snow *= 1. - smoothstep(${f(SNOW.maxSlope - .12)}, ${f(SNOW.maxSlope)}, slope + .2 * (mid - .5));
  albedo = mix(albedo, ${rgb(SNOW.color)}, snow);

  // Sun (with the mountains' shadows; tree crowns shade the forest floor) and the sky dome.
  float sun = max(dot(n, uSunDirection), 0.) * vSunlight * mix(1., .6, forest);
  vec3 skyLight = mix(uHorizonAway, uZenith * 1.6, .55) * (.6 + .4 * n.y);
  vec3 col = albedo * (uSunRadiance * sun / 3.14159 + skyLight * ${f(SKY_LIGHT)});
  gl_FragColor = vec4(applyAtmosphere(col, vWorld, uNoise), 1.);
}`;

export function createTerrainMaterial(noiseTexture) {
  return new THREE.ShaderMaterial({
    uniforms: { ...atmosphereUniforms, uNoise: { value: noiseTexture } },
    vertexShader, fragmentShader,
  });
}
