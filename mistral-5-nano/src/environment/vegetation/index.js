// High-mountain plants on the crag: tufts of thin dry grass growing out of the joints, along the rim, at the feet
// of the boulders and on the ledges of the wall, and small houseleek rosettes tucked into the joints. Moss is
// painted into the hollows by the rock shader. Nothing grows under the dragon or its tail.
// Uses a private random sequence (lib/random.js seededRandom), so it never shifts the shared one.
import * as THREE from 'three';
import { seededRandom } from '../../lib/random.js';
import { createNoise2D } from '../../lib/noise.js';
import { TAU, smoothstep } from '../../lib/math.js';
import { CLIFF_CENTER_Z } from '../crag/layout.js';
import { grassTuftGeometry, rosetteGeometry } from './plantShapes.js';
import { createGrassMaterial, createRosetteMaterial, advanceWind } from './plantMaterials.js';

const PLANT_SEED = 33719;
const TUFT_SHAPES = 3, ROSETTE_SHAPES = 2;
const CANDIDATES = 7000;
// Chance a candidate spot grows a tuft: in a joint, along the rim, at a boulder's foot, on open rock.
const TUFT_CHANCE = { joint: .22, jointReach: .1, rim: .22, rimReach: .5, boulder: .3, boulderReach: [.95, 1.4], open: .01 };
const TUFT_SCALE = [.55, 1.35];
// Grass grows in patches: a broad noise (size in m) thins it out between them.
const PATCHES = { scale: 2.2, edges: [-.25, .35] };
const TUFT_TILT = .2;
const LEDGE_TUFT_CHANCE = .7;
const ROSETTE_CLUSTERS = { chance: .06, jointReach: .07, size: [3, 7], spread: .08, scale: [.8, 1.5] };
const SINK = .012;                 // plants are set this far into the ground

// crag: from createCliff (topHeight, jointDistance, insideRim, isClearGround, boulders, ledges).
export function createVegetation(scene, crag) {
  const next = seededRandom(PLANT_SEED), patches = createNoise2D(PLANT_SEED), tufts = [], rosettes = [];
  const boulderDistance = (x, z) => Math.min(...crag.boulders.map(b => Math.hypot(x - b.x, z - b.z) / b.radius));
  for (let n = 0; n < CANDIDATES; n++) {
    const a = next() * TAU, r = Math.sqrt(next()) * 4.8, x = Math.cos(a) * r, z = CLIFF_CENTER_Z + Math.sin(a) * r;
    if (!crag.isClearGround(x, z, .06)) continue;
    const toBoulder = boulderDistance(x, z);
    if (toBoulder < TUFT_CHANCE.boulderReach[0]) continue;
    const joint = crag.jointDistance(x, z);
    let chance = TUFT_CHANCE.open;
    if (joint < TUFT_CHANCE.jointReach) chance = TUFT_CHANCE.joint;
    if (crag.insideRim(x, z) < TUFT_CHANCE.rimReach) chance = Math.max(chance, TUFT_CHANCE.rim);
    if (toBoulder < TUFT_CHANCE.boulderReach[1]) chance = Math.max(chance, TUFT_CHANCE.boulder);
    chance *= smoothstep(PATCHES.edges[0], PATCHES.edges[1], patches.fbm(x / PATCHES.scale, z / PATCHES.scale, 3));
    const roll = next();
    if (roll < chance) tufts.push([x, crag.topHeight(x, z), z]);
    else if (joint < ROSETTE_CLUSTERS.jointReach && roll < chance + ROSETTE_CLUSTERS.chance) {
      const size = ROSETTE_CLUSTERS.size[0] + Math.floor(next() * (ROSETTE_CLUSTERS.size[1] - ROSETTE_CLUSTERS.size[0] + 1));
      for (let k = 0; k < size; k++) {
        const rx = x + (next() - .5) * 2 * ROSETTE_CLUSTERS.spread, rz = z + (next() - .5) * 2 * ROSETTE_CLUSTERS.spread;
        if (crag.isClearGround(rx, rz, .03) && boulderDistance(rx, rz) > 1) rosettes.push([rx, crag.topHeight(rx, rz), rz]);
      }
    }
  }
  for (const ledge of crag.ledges) if (next() < LEDGE_TUFT_CHANCE) tufts.push(ledge);

  const grass = createGrassMaterial(), succulent = createRosetteMaterial();
  instance(scene, tufts, TUFT_SHAPES, () => grassTuftGeometry(next), grass, TUFT_SCALE, next, true);
  instance(scene, rosettes, ROSETTE_SHAPES, () => rosetteGeometry(next), succulent, ROSETTE_CLUSTERS.scale, next, false);
}

// Spreads the spots over a few instanced shapes, each turned, tilted and sized at random.
function instance(scene, spots, shapes, makeShape, material, [lo, hi], next, windy) {
  const dummy = new THREE.Object3D();
  for (let k = 0; k < shapes; k++) {
    const mine = spots.filter((_, n) => n % shapes === k);
    const mesh = new THREE.InstancedMesh(makeShape(), material, mine.length);
    mine.forEach(([x, y, z], n) => {
      dummy.position.set(x, y - SINK, z);
      dummy.rotation.set((next() - .5) * 2 * TUFT_TILT, next() * TAU, (next() - .5) * 2 * TUFT_TILT);
      dummy.scale.setScalar(lo + (hi - lo) * next());
      dummy.updateMatrix();
      mesh.setMatrixAt(n, dummy.matrix);
    });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    if (windy) mesh.onBeforeRender = advanceWind;
    scene.add(mesh);
  }
}
