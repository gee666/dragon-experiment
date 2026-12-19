// Dust blown off the cliff top by the downstroke of the wings: puffs rise from the rock around the dragon and roll
// outward, slowing and spreading as they drift away in the wind.
import * as THREE from 'three';
import { seededRandom, randomBetween } from '../lib/random.js';
import { createParticles, PUFF_GLSL } from './particles.js';

const DUST_SEED = 23887;
// Pool size, puffs per second at full gust, where they rise (ring around the dragon, m; dragon centre on the rock),
// outward and upward speed (m/s), life (s), sizes (m), drag (1/s), wind drift (m/s), opacity.
const DUST = { pool: 500, rate: 340, centre: [0, -.9], ring: [1.1, 3.6], out: [2.4, 5], up: [.3, 1.2], life: [1.4, 2.6],
  size: [.35, .6], endSize: [1.6, 2.8], drag: 1.6, wind: [-.25, .2], opacity: .24, rimMargin: .15, lift: .06 };

const DUST_FRAGMENT = /* glsl */`
${PUFF_GLSL}
uniform vec3 uColor;
uniform float uOpacity;
void main() {
  float d = puff(.8, .3, .6);
  float fade = smoothstep(0., .1, vAge) * pow(1. - vAge, 1.6);
  gl_FragColor = vec4(uColor, d * fade * uOpacity);
}`;

// crag: { topHeight, insideRim } from createCliff.
export function createDust(scene, { smokeTexture, noiseTexture }, crag) {
  const next = seededRandom(DUST_SEED);
  const dust = createParticles(scene, DUST.pool, {
    map: smokeTexture, noise: noiseTexture, fragmentShader: DUST_FRAGMENT, growth: .5,
    uniforms: { uColor: { value: new THREE.Color(.3, .24, .18) }, uOpacity: { value: DUST.opacity } },
  });
  let due = 0;

  function emit(count, gust) {
    for (let n = 0; n < count; n++) {
      const angle = next() * Math.PI * 2, r = randomBetween(next, DUST.ring);
      const dx = Math.cos(angle), dz = Math.sin(angle), x = DUST.centre[0] + dx * r, z = DUST.centre[1] + dz * r;
      if (crag.insideRim(x, z) < DUST.rimMargin) continue;
      const out = randomBetween(next, DUST.out) * gust;
      dust.spawn(x, crag.topHeight(x, z) + DUST.lift, z, dx * out, randomBetween(next, DUST.up) * gust, dz * out,
        randomBetween(next, DUST.life), randomBetween(next, DUST.size), randomBetween(next, DUST.endSize), next());
    }
  }

  // gust: 0..1, the wind thrown by the wings this frame.
  function update(dt, time, gust, halfHeight) {
    due += dt * DUST.rate * gust;
    const count = Math.floor(due); due -= count;
    if (count) emit(count, gust);
    const { velocity: v, age } = dust, slow = Math.exp(-DUST.drag * dt);
    for (let i = 0; i < dust.count; i++) {
      if (age[i] >= 1) continue;
      v[i * 3] = v[i * 3] * slow + DUST.wind[0] * (1 - slow);
      v[i * 3 + 1] *= slow;
      v[i * 3 + 2] = v[i * 3 + 2] * slow + DUST.wind[1] * (1 - slow);
    }
    dust.advance(dt);
    dust.commit(time, halfHeight);
  }
  return { update };
}
