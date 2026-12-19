// Fire breath: a thick jet of flame poured from between the jaws, white-yellow at the mouth, orange and red further
// out, churning as it slows and rising as it cools, each flame puff rolling over into dark smoke where it dies.
// Between bursts a thin wisp of smoke curls from the mouth. Flame is additive and brighter than white, so the bloom
// pass makes it glow; smoke is drawn first and the flame over it.
import * as THREE from 'three';
import { seededRandom, randomBetween } from '../lib/random.js';
import { createNoise2D } from '../lib/noise.js';
import { createParticles, PUFF_GLSL } from './particles.js';

const FIRE_SEED = 70913;

// Flame puffs: pool size, emitted per second at full flame, launch speed (m/s), cone half angle (radians), life (s),
// size at the mouth and at the end (m), drag (1/s), rise as they cool (m/s²), churn (m/s² of swirl at the end).
const FLAME = { pool: 1000, rate: 440, speed: [10, 13.5], spread: .1, life: [.7, 1.1], size: [.24, .4], endSize: [1.6, 2.6],
  drag: 1.45, rise: 2.8, churn: 22, churnScale: 1.3, mouthJitter: .05, brightness: .55, opacity: .34 };
// The breath comes in surges, so the jet rolls out in billows: emission and launch speed swell and drop with noise
// at this rate (per second), by these shares.
const SURGE = { rate: 5.5, emission: .75, speed: .18 };
// Smoke: pool size, share of dying flame puffs that turn into smoke, life, sizes, rise, drag, wind drift (m/s),
// wisps per second from the mouth at rest and right after the flame.
const SMOKE = { pool: 1000, fromFlame: .8, life: [2.2, 3.6], size: [.7, 1.1], endSize: [2.8, 4.2], rise: .9, drag: .9,
  wind: [-.35, .26], idleRate: .4, afterRate: 16, wispLife: [1.8, 2.8], wispSize: [.12, .2], wispEndSize: [.7, 1.1], wispSpeed: [.25, .5] };
// The flame leaves from below the fire origin (the tip of the upper jaw), between the jaws, and points down with the
// open jaw by this share of its angle.
const MOUTH_OFFSET = [0, -.07, -.06];
const JAW_AIM = .4;

const FLAME_FRAGMENT = /* glsl */`
${PUFF_GLSL}
uniform float uBrightness;
uniform float uOpacity;
// Colour (linear, brighter than white near the mouth) by age: white-yellow, yellow-orange, orange-red, dull red.
vec3 heat(float a) {
  vec3 c = mix(vec3(6., 4.8, 2.6), vec3(4.4, 1.7, .35), smoothstep(.02, .16, a));
  c = mix(c, vec3(2.4, .5, .07), smoothstep(.14, .4, a));
  return mix(c, vec3(.6, .08, .015), smoothstep(.4, .8, a));
}
void main() {
  float d = puff(2.2, .42 + .3 * vAge, 1.1);
  float fade = smoothstep(0., .05, vAge) * (1. - smoothstep(.55, 1., vAge));
  gl_FragColor = vec4(heat(vAge) * uBrightness, d * fade * uOpacity);
}`;

const SMOKE_FRAGMENT = /* glsl */`
${PUFF_GLSL}
uniform vec3 uSoot;
uniform vec3 uAsh;
uniform float uOpacity;
void main() {
  float d = puff(.5, .3, .6);
  float fade = smoothstep(0., .12, vAge) * pow(1. - vAge, 1.4);
  gl_FragColor = vec4(mix(uSoot, uAsh, smoothstep(0., .7, vAge)), d * fade * uOpacity);
}`;

// textures: { glowTexture, smokeTexture } (sceneTextures.js) and the noise texture; dragon: { head, jaw, fireOrigin }.
export function createFireBreath(scene, { glowTexture, smokeTexture, noiseTexture }, { head, jaw, fireOrigin }) {
  const next = seededRandom(FIRE_SEED), surgeNoise = createNoise2D(FIRE_SEED);
  const smoke = createParticles(scene, SMOKE.pool, {
    map: smokeTexture, noise: noiseTexture, fragmentShader: SMOKE_FRAGMENT, growth: .55,
    uniforms: { uSoot: { value: new THREE.Color(.02, .017, .015) }, uAsh: { value: new THREE.Color(.2, .18, .165) }, uOpacity: { value: .62 } },
  });
  const flame = createParticles(scene, FLAME.pool, {
    map: glowTexture, noise: noiseTexture, fragmentShader: FLAME_FRAGMENT, blending: THREE.AdditiveBlending, growth: .7,
    uniforms: { uBrightness: { value: FLAME.brightness }, uOpacity: { value: FLAME.opacity } },
  });
  smoke.points.renderOrder = 1; flame.points.renderOrder = 2;

  const mouth = new THREE.Vector3(), aim = new THREE.Vector3(), headTurn = new THREE.Quaternion(), side = new THREE.Vector3(), up = new THREE.Vector3();
  const ageBefore = new Float32Array(FLAME.pool);
  let flameDue = 0, smokeDue = 0;

  // Where the flame leaves the mouth and which way it goes, as posed this frame.
  function findMouth() {
    fireOrigin.updateWorldMatrix(true, false);
    mouth.set(...MOUTH_OFFSET); fireOrigin.localToWorld(mouth);
    const a = jaw.rotation.x * JAW_AIM;
    head.getWorldQuaternion(headTurn);
    aim.set(0, -Math.sin(a), Math.cos(a)).applyQuaternion(headTurn);
    side.set(1, 0, 0).applyQuaternion(headTurn); up.crossVectors(aim, side);
  }

  function emitFlame(count, strength, surge) {
    for (let n = 0; n < count; n++) {
      const angle = next() * Math.PI * 2, cone = FLAME.spread * Math.sqrt(next());
      const speed = randomBetween(next, FLAME.speed) * (.75 + .25 * strength) * (1 + SURGE.speed * surge);
      const sx = Math.cos(angle) * cone, sy = Math.sin(angle) * cone, j = FLAME.mouthJitter;
      flame.spawn(
        mouth.x + (next() - .5) * j, mouth.y + (next() - .5) * j, mouth.z + (next() - .5) * j,
        (aim.x + side.x * sx + up.x * sy) * speed, (aim.y + side.y * sx + up.y * sy) * speed, (aim.z + side.z * sx + up.z * sy) * speed,
        randomBetween(next, FLAME.life), randomBetween(next, FLAME.size), randomBetween(next, FLAME.endSize) * (.6 + .4 * strength), next());
    }
  }

  function emitWisps(count) {
    for (let n = 0; n < count; n++) {
      const speed = randomBetween(next, SMOKE.wispSpeed);
      smoke.spawn(mouth.x, mouth.y, mouth.z, aim.x * speed + (next() - .5) * .2, .3 + next() * .3, aim.z * speed + (next() - .5) * .2,
        randomBetween(next, SMOKE.wispLife), randomBetween(next, SMOKE.wispSize), randomBetween(next, SMOKE.wispEndSize), next());
    }
  }

  function moveFlame(dt, time) {
    const { position: p, velocity: v, age } = flame, slow = Math.exp(-FLAME.drag * dt), k = FLAME.churnScale;
    for (let i = 0; i < flame.count; i++) {
      if (age[i] >= 1) continue;
      const a = age[i], x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], swirl = FLAME.churn * a * dt;
      v[i * 3] = v[i * 3] * slow + swirl * Math.sin(y * k + time * 4.1 + i);
      v[i * 3 + 1] = v[i * 3 + 1] * slow + swirl * .7 * Math.sin(z * k + time * 3.3 + i * 1.7) + FLAME.rise * a * dt;
      v[i * 3 + 2] = v[i * 3 + 2] * slow + swirl * Math.sin(x * k + time * 3.7 + i * 2.3);
    }
    ageBefore.set(age);
    flame.advance(dt);
    for (let i = 0; i < flame.count; i++) {
      if (ageBefore[i] < 1 && age[i] >= 1 && next() < SMOKE.fromFlame) {
        smoke.spawn(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], v[i * 3] * .35, v[i * 3 + 1] * .35 + SMOKE.rise * .5, v[i * 3 + 2] * .35,
          randomBetween(next, SMOKE.life), randomBetween(next, SMOKE.size), randomBetween(next, SMOKE.endSize), next());
      }
    }
  }

  function moveSmoke(dt) {
    const { velocity: v, age } = smoke, slow = Math.exp(-SMOKE.drag * dt);
    for (let i = 0; i < smoke.count; i++) {
      if (age[i] >= 1) continue;
      v[i * 3] = v[i * 3] * slow + SMOKE.wind[0] * (1 - slow);
      v[i * 3 + 1] = v[i * 3 + 1] * slow + SMOKE.rise * (1 - slow);
      v[i * 3 + 2] = v[i * 3 + 2] * slow + SMOKE.wind[1] * (1 - slow);
    }
    smoke.advance(dt);
  }

  // cues: { fire (0..1 flame strength), mouthSmoke (0..1) }; halfHeight: half the drawing buffer height (px).
  function update(dt, time, cues, halfHeight) {
    findMouth();
    const surge = surgeNoise.noise(time * SURGE.rate, .5);
    flameDue += dt * FLAME.rate * cues.fire * (1 + SURGE.emission * surge);
    const flames = Math.floor(flameDue); flameDue -= flames;
    if (flames) emitFlame(flames, cues.fire, surge);
    smokeDue += dt * (SMOKE.idleRate + SMOKE.afterRate * cues.mouthSmoke) * (1 - cues.fire);
    const wisps = Math.floor(smokeDue); smokeDue -= wisps;
    if (wisps) emitWisps(wisps);
    moveFlame(dt, time);
    moveSmoke(dt);
    flame.commit(time, halfHeight); smoke.commit(time, halfHeight);
  }

  return { update, mouth, aim };
}
