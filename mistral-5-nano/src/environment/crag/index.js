// The crag the dragon stands on: the slabbed top, the rock pinnacle under it, boulders and loose gravel.
// Everything solid is added straight to the scene, where the dragon's feet and the camera look for the ground.
// Uses private random sequences only (lib/random.js seededRandom), so it never shifts the shared one.
import { createRockMaterial } from '../../materials/rockMaterial.js';
import { SLAB_GLSL, slabUniforms } from './slabs.js';
import { createTopSurface, topHeight, jointDistance } from './topSurface.js';
import { createWall } from './wall.js';
import { planBoulders, createBoulders } from './boulders.js';
import { createGravel } from './gravel.js';
import { isClearGround, insideRim } from './layout.js';

// Returns what the plants need to find their footing: { topHeight, jointDistance, insideRim, isClearGround,
// boulders: [{ x, z, radius }], ledges: [[x, y, z]] }.
export function createCliff(scene, noiseTexture) {
  const topMaterial = createRockMaterial(noiseTexture, { glsl: SLAB_GLSL, uniforms: slabUniforms });
  const rockMaterial = createRockMaterial(noiseTexture);
  const boulders = planBoulders();
  const top = createTopSurface(topMaterial, boulders);
  const wall = createWall(rockMaterial, top.rim);
  scene.add(top.mesh, wall.mesh, createBoulders(rockMaterial, boulders));
  for (const gravel of createGravel(rockMaterial, boulders, wall.ledges)) scene.add(gravel);
  return { topHeight, jointDistance, insideRim, isClearGround, boulders, ledges: wall.ledges };
}
