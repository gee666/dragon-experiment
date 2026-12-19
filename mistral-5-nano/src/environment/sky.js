// The sky dome: golden-hour gradient, the low sun and its glow, and the cloud layers (clouds.js).
// A second copy without the sun disc, and with dark land below the horizon, lights the reflections (renderer.js).
import * as THREE from 'three';
import { ATMOSPHERE_GLSL, atmosphereUniforms } from './atmosphere.js';
import { CLOUDS_GLSL } from './clouds.js';
import { sunDirection } from './sun.js';

// Direction of the glowing sun in the sky (the wing membranes glow when it is behind them).
export const SUN_GLOW_POSITION = sunDirection.toArray();

const DOME_RADIUS = 10500;              // beyond the farthest mountains, inside the camera's far plane
const SUN_DISC = { radius: .0105, brightness: 9 };   // angular radius (radians), times the sunlight

const vertexShader = /* glsl */`
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const fragmentShader = /* glsl */`
uniform sampler2D uNoise;
uniform float uTime;
uniform float uForReflections;
varying vec3 vWorld;
${ATMOSPHERE_GLSL}
${CLOUDS_GLSL}
void main() {
  vec3 dir = normalize(vWorld - cameraPosition);
  vec3 col = skyGradient(dir);
  float disc = smoothstep(${Math.cos(SUN_DISC.radius * 1.2).toFixed(8)}, ${Math.cos(SUN_DISC.radius).toFixed(8)}, dot(dir, uSunDirection));
  col += uSunRadiance * ${SUN_DISC.brightness.toFixed(3)} * disc * (1. - uForReflections);
  col = applyClouds(col, dir);
  // Below the horizon: haze over far land (beyond the last ranges), or dark land in reflections.
  vec3 land = mix(hazeColor(dir), uGround, uForReflections * smoothstep(0., -.25, dir.y));
  gl_FragColor = vec4(mix(col, land, smoothstep(0., -.03, dir.y)), 1.);
}`;

function skyMesh(noiseTexture, time, forReflections) {
  const material = new THREE.ShaderMaterial({
    uniforms: { ...atmosphereUniforms, uNoise: { value: noiseTexture }, uTime: time, uForReflections: { value: forReflections ? 1 : 0 } },
    vertexShader, fragmentShader, side: THREE.BackSide, depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(DOME_RADIUS, 64, 32), material);
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  return mesh;
}

// Returns { update(dt), environmentScene }: update drifts the clouds; environmentScene is what reflections see.
export function createSky(scene, noiseTexture) {
  const time = { value: 0 };
  scene.add(skyMesh(noiseTexture, time, false));
  const environmentScene = new THREE.Scene();
  environmentScene.add(skyMesh(noiseTexture, time, true));
  return { update: dt => { time.value += dt; }, environmentScene };
}
