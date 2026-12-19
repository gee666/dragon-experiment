// Firelight: one light just in front of the mouth that lights the face, neck and chest, and one out along the jet
// that throws orange over the rocks below it, both flickering with the flame. While the dragon draws breath a
// faint glow stirs in its throat. The lights always exist (at zero) so turning them on never recompiles shaders.
import * as THREE from 'three';
import { createNoise2D } from '../lib/noise.js';

const FLICKER_SEED = 4471;
// colour, intensity at full flame (candela), range (m), distance from the mouth along the jet (m), drop below it (m).
const MOUTH_LIGHT = { color: 0xffa24a, intensity: 70, range: 10, along: .7, drop: .15 };
const JET_LIGHT = { color: 0xff6a1e, intensity: 200, range: 18, along: 3.4, drop: .4 };
const THROAT_GLOW = { intensity: 3.5, along: -.15 };
const FLICKER = { slow: 7, fast: 23, slowAmount: .22, fastAmount: .12 };

export function createFireLight(scene) {
  const noise = createNoise2D(FLICKER_SEED);
  const light = ({ color, range }) => { const l = new THREE.PointLight(color, 0, range, 2); scene.add(l); return l; };
  const mouthLight = light(MOUTH_LIGHT), jetLight = light(JET_LIGHT);

  // mouth, aim: where the flame leaves the mouth and its direction (fireBreath.js); cues: { fire, throatGlow }.
  function update(time, mouth, aim, cues) {
    const flicker = 1 + FLICKER.slowAmount * noise.noise(time * FLICKER.slow, .5) + FLICKER.fastAmount * noise.noise(time * FLICKER.fast, 4.5);
    const glowing = cues.fire > 0 ? 0 : cues.throatGlow;
    mouthLight.position.copy(mouth).addScaledVector(aim, glowing ? THROAT_GLOW.along : MOUTH_LIGHT.along);
    mouthLight.position.y -= MOUTH_LIGHT.drop;
    mouthLight.intensity = (MOUTH_LIGHT.intensity * cues.fire + THROAT_GLOW.intensity * glowing) * flicker;
    jetLight.position.copy(mouth).addScaledVector(aim, JET_LIGHT.along);
    jetLight.position.y -= JET_LIGHT.drop;
    jetLight.intensity = JET_LIGHT.intensity * cues.fire * flicker;
  }
  return { update };
}
