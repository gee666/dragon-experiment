// The low golden-hour sun. The sky, the terrain (its shadows and the gap the sun sets through), the scene lights
// and the wing membranes all take its position from here.
import * as THREE from 'three';

// Azimuth is measured from +z toward +x, elevation above the horizon (degrees). From the default view the sun
// sits just beyond the left edge of the frame, so its glow fills the left of the sky.
export const SUN_AZIMUTH = -100;
const SUN_ELEVATION = 8;
export const SUN_COLOR = 0xffb27a;
export const SUN_INTENSITY = 8;              // sunlight on the dragon, the cliff and the terrain
// The key light on the dragon and the cliff is swung this far toward the default camera (degrees, about the
// vertical) and lifted a little, a usual film-lighting cheat: the dragon's chest and face catch the sun from the
// default view instead of showing only their shadowed side.
const KEY_TURN = 65;
const KEY_LIFT = 1;
// The dragon's rim light (materials/dragonLight.js) comes from the sun's side but higher, so it also runs along the
// tops of the head, the back, the wing arms and the tail, not only along the edges facing the low sun.
const RIM_ELEVATION = 30;

const direction = (azimuth, elevation) => new THREE.Vector3().setFromSphericalCoords(1,
  THREE.MathUtils.degToRad(90 - elevation), THREE.MathUtils.degToRad(azimuth));

export const sunDirection = direction(SUN_AZIMUTH, SUN_ELEVATION);
export const keyLightDirection = direction(SUN_AZIMUTH + KEY_TURN, SUN_ELEVATION + KEY_LIFT);
export const rimLightDirection = direction(SUN_AZIMUTH, RIM_ELEVATION);
