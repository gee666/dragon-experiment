// Loose stones and grit: broken chips (rockShapes.js) collected in the joints, around the feet of the boulders
// and on the ledges of the wall, with a few loose stones on open rock. A handful of shapes, instanced.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { seededRandom } from '../../lib/random.js';
import { TAU } from '../../lib/math.js';
import { rockShape } from './rockShapes.js';
import { topHeight, jointDistance } from './topSurface.js';
import { CLIFF_CENTER_Z, isClearGround } from './layout.js';

const GRAVEL_SEED = 19087;
const CHIP_SHAPES = 3;             // small chips: coarse shapes; loose stones get one finer shape of their own
const CREASE_ANGLE = 40 * Math.PI / 180;
const CANDIDATES = 9000;
// Chance a candidate spot keeps a chip: in a joint, at a boulder's foot, on open rock.
const KEEP = { joint: .5, jointReach: .1, boulder: .55, boulderReach: [.85, 1.5], open: .025 };
const CHIP = { size: [.012, .045], big: [.06, .13], bigChance: .08, flatten: [.45, .8], sunk: .35 };
const LEDGE_CHIPS = 6;             // chips scattered around each wall ledge
const LEDGE_SPREAD = .1;

function chipGeometry(next, detail) {
  const g = toCreasedNormals(rockShape(next, detail, 4 + Math.floor(next() * 3)), CREASE_ANGLE);
  g.setAttribute('cavity', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
  return g;
}

// boulders: from planBoulders; ledges: [[x, y, z]] on the wall.
export function createGravel(material, boulders, ledges) {
  const next = seededRandom(GRAVEL_SEED), spots = [];
  const keepChance = (x, z) => {
    let chance = KEEP.open;
    if (jointDistance(x, z) < KEEP.jointReach) chance = KEEP.joint;
    for (const b of boulders) {
      const d = Math.hypot(x - b.x, z - b.z) / b.radius;
      if (d < KEEP.boulderReach[0]) return 0;
      if (d < KEEP.boulderReach[1]) chance = Math.max(chance, KEEP.boulder);
    }
    return chance;
  };
  for (let n = 0; n < CANDIDATES; n++) {
    const a = next() * TAU, r = Math.sqrt(next()) * 4.8, x = Math.cos(a) * r, z = CLIFF_CENTER_Z + Math.sin(a) * r;
    if (next() > keepChance(x, z) || !isClearGround(x, z, .04)) continue;
    spots.push([x, topHeight(x, z), z]);
  }
  for (const [lx, ly, lz] of ledges) for (let n = 0; n < LEDGE_CHIPS; n++) {
    spots.push([lx + (next() - .5) * LEDGE_SPREAD, ly, lz + (next() - .5) * LEDGE_SPREAD]);
  }
  const big = spots.map(() => next() < CHIP.bigChance), bigCount = big.filter(Boolean).length;
  const meshes = [
    ...Array.from({ length: CHIP_SHAPES }, () => new THREE.InstancedMesh(chipGeometry(next, 0), material, spots.length - bigCount)),
    new THREE.InstancedMesh(chipGeometry(next, 1), material, bigCount),
  ];
  const counts = meshes.map(() => 0), dummy = new THREE.Object3D();
  spots.forEach(([x, y, z], n) => {
    const [lo, hi] = big[n] ? CHIP.big : CHIP.size, size = lo + (hi - lo) * next() ** 2;
    const flat = CHIP.flatten[0] + (CHIP.flatten[1] - CHIP.flatten[0]) * next();
    dummy.position.set(x, y - size * flat * CHIP.sunk, z);
    dummy.rotation.set((next() - .5) * .5, next() * TAU, (next() - .5) * .5);
    dummy.scale.set(size, size * flat, size * (.7 + .3 * next()));
    dummy.updateMatrix();
    const k = big[n] ? CHIP_SHAPES : n % CHIP_SHAPES;
    meshes[k].setMatrixAt(counts[k]++, dummy.matrix);
  });
  meshes.forEach((mesh, k) => { mesh.count = counts[k]; mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere(); });
  return meshes;
}
