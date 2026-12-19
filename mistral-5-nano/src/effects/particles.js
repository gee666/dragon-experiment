// A pool of soft particles drawn as screen-facing points: flame, smoke and dust share it. Each particle has a
// position, a velocity (moved by its effect on the CPU), an age (0 at birth, 1 at death) and a size that grows from
// its start to its end size over its life. The sprite's shape is a soft falloff map broken up by drifting noise,
// turned per particle, so overlapping puffs read as billowing gas instead of round dots.
// (SSAOPass hides THREE.Points from its depth pass, so these do not darken the scene behind them.)
import * as THREE from 'three';

const MIN_DEPTH = .05;                 // points closer than this to the camera are sized as if this far away

const VERTEX = /* glsl */`
attribute vec2 aSize;
attribute float aAge;
attribute float aSeed;
uniform float uHalfHeight;
uniform float uGrowth;
varying float vAge;
varying float vSeed;
void main() {
  vAge = aAge; vSeed = aSeed;
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  gl_Position = projectionMatrix * mv;
  float size = mix(aSize.x, aSize.y, pow(clamp(aAge, 0., 1.), uGrowth));
  gl_PointSize = aAge < 1. ? size * projectionMatrix[1][1] * uHalfHeight / max(${MIN_DEPTH.toFixed(3)}, -mv.z) : 0.;
}`;

// puff(): density of the sprite at this fragment (0..1). churn: how fast the sprite turns; breakup: how much of it the
// noise eats away; detail: how fine the noise is.
export const PUFF_GLSL = /* glsl */`
uniform sampler2D uMap;
uniform sampler2D uNoise;
uniform float uTime;
varying float vAge;
varying float vSeed;
float puff(float churn, float breakup, float detail) {
  vec2 p = gl_PointCoord - .5;
  float a = vSeed * 6.2832 + uTime * churn * (vSeed - .5);
  p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
  float base = texture2D(uMap, p + .5).a * (1. - smoothstep(.42, .5, length(p)));
  float n = texture2D(uNoise, p * detail + vec2(vSeed * 5.3, vSeed * 9.1) + uTime * vec2(.05, -.08)).r;
  return base * smoothstep(breakup, 1., n + base * .6);
}`;

// material options: { map, noise, fragmentShader (uses PUFF_GLSL), uniforms, blending, growth }.
export function createParticles(scene, count, { map, noise, fragmentShader, uniforms = {}, blending = THREE.NormalBlending, growth = .6 }) {
  const position = new Float32Array(count * 3), size = new Float32Array(count * 2), age = new Float32Array(count).fill(1);
  const seed = new Float32Array(count), velocity = new Float32Array(count * 3), life = new Float32Array(count).fill(1);
  const geometry = new THREE.BufferGeometry();
  const attribute = (name, array, width) => geometry.setAttribute(name, new THREE.BufferAttribute(array, width).setUsage(THREE.DynamicDrawUsage));
  attribute('position', position, 3); attribute('aSize', size, 2); attribute('aAge', age, 1); attribute('aSeed', seed, 1);
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader, blending, transparent: true, depthWrite: false,
    uniforms: { uMap: { value: map }, uNoise: { value: noise }, uTime: { value: 0 }, uHalfHeight: { value: 1 }, uGrowth: { value: growth }, ...uniforms },
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);

  let cursor = 0;
  // Starts a particle (reusing the oldest slot) and returns its index.
  function spawn(x, y, z, vx, vy, vz, lifetime, startSize, endSize, particleSeed) {
    const i = cursor; cursor = (cursor + 1) % count;
    position[i * 3] = x; position[i * 3 + 1] = y; position[i * 3 + 2] = z;
    velocity[i * 3] = vx; velocity[i * 3 + 1] = vy; velocity[i * 3 + 2] = vz;
    size[i * 2] = startSize; size[i * 2 + 1] = endSize; age[i] = 0; life[i] = lifetime; seed[i] = particleSeed;
    return i;
  }
  // Moves every live particle along its velocity and ages it. Dead ones keep age >= 1.
  function advance(dt) {
    for (let i = 0; i < count; i++) {
      if (age[i] >= 1) continue;
      age[i] = Math.min(1, age[i] + dt / life[i]);
      position[i * 3] += velocity[i * 3] * dt; position[i * 3 + 1] += velocity[i * 3 + 1] * dt; position[i * 3 + 2] += velocity[i * 3 + 2] * dt;
    }
  }
  // After the effect has moved its particles: uploads them, and sets the time and the screen height for sizing.
  function commit(time, halfHeight) {
    material.uniforms.uTime.value = time; material.uniforms.uHalfHeight.value = halfHeight;
    for (const name of ['position', 'aSize', 'aAge', 'aSeed']) geometry.attributes[name].needsUpdate = true;
  }
  return { count, position, velocity, age, life, spawn, advance, commit, points };
}
