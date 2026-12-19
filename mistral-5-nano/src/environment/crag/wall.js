// The rock pinnacle under the cliff top: granite split by vertical joints and horizontal sheeting joints into
// blocks, each standing out or set back from its neighbours, so the wall breaks into ledges, overhangs and deep
// vertical cracks. Block edges are rounded by weathering. The top rounds over from the rim, the pinnacle narrows a
// little below it, then flares into buttresses whose foot drapes over the mountainside below and finally tucks into
// it. Hangs from the rim ring of the top surface, so the two meet without a gap.
import * as THREE from 'three';
import { seededRandom } from '../../lib/random.js';
import { TAU, fbm, smoothstep } from '../../lib/math.js';
import { CLIFF_CENTER_Z } from './layout.js';
import { wallFoot } from './wallFoot.js';

const WALL_SEED = 83311;
// Rows below the rim: fine down to `fineDepth`, then growing coarser to `bottomDepth` (m).
const ROWS = { fineStep: .065, fineDepth: 7, growth: 1.09, maxStep: .7, bottomDepth: 19 };
const RIM_ROUND = { depth: .28, out: [-.04, .16] };  // the rim rounds over outward (by a varying amount) within this depth
const JOINTS = { count: 31, jitter: .3, bandJitter: .035 };  // vertical joints (angle jitter in radians per band)
// Sheeting joints between bands: depths below the top (m), jitter, and how far they dip across the pinnacle.
const BANDS = { depths: [.85, 2.2, 3.1, 4.6, 6, 7.8, 10, 13], jitter: .3, dip: .3, dipDirection: 1.1, wave: .22, waveCount: 3 };
const BLOCK = { offset: [-.3, .2], lean: .1, bulge: .03 };    // block faces: set back / stand out, lean, bowed face
// Blocks one above the other mostly line up into pillars: share of a block's offset that is its own, not its pillar's.
const BLOCK_INDEPENDENCE = .4;
const BAND_OFFSET = [.06, -.1];    // the top band stands out over the one below (an overhang under the rim)
const BAND_SPREAD = .07;           // other bands stand out or back by up to this much
const ROUND = { width: .14, depth: .11, sheet: .45 };         // weathered block edges and open joints (sheet joints shallower)
const WAIST = { amount: .3, from: -.7, to: -3.2 };            // the pinnacle narrows below the top
const FLARE = { amount: .7, from: -3.2, to: -9, slope: .2 };    // and widens toward its foot
const BUTTRESS = { chance: .3, amount: .9, from: -2, to: -7 };
const ROUGH = { amount: .17, scale: 1.7, fineAmount: .035, fineScale: .45 };
const CAVITY = { joint: .5, recess: 1.2, overhang: 2, overhangReach: .9 };
// Ledges where plants can take hold: up-facing vertices this far below the rim.
const LEDGE = { minUp: .75, depth: [.45, 6.5], spacing: .5 };

function rowDepths() {
  const depths = [0];
  let step = ROWS.fineStep;
  while (depths[depths.length - 1] < ROWS.bottomDepth) {
    const d = depths[depths.length - 1];
    if (d > ROWS.fineDepth) step = Math.min(ROWS.maxStep, step * ROWS.growth);
    depths.push(d + step);
  }
  return depths;
}

function buildBlocks(next) {
  const joints = Array.from({ length: JOINTS.count }, (_, m) => (m + .5 + (next() - .5) * 2 * JOINTS.jitter) / JOINTS.count * TAU);
  const bands = [0, ...BANDS.depths.map(d => d + (next() - .5) * 2 * BANDS.jitter)];
  const blockOffset = () => BLOCK.offset[0] + (BLOCK.offset[1] - BLOCK.offset[0]) * next();
  const pillars = joints.map(blockOffset);
  const blocks = bands.map((_, k) => {
    const bandOffset = BAND_OFFSET[k] ?? (next() - .5) * 2 * BAND_SPREAD;
    return joints.map((__, m) => ({
      offset: bandOffset + pillars[m] + (blockOffset() - pillars[m]) * BLOCK_INDEPENDENCE,
      lean: (next() - .5) * 2 * BLOCK.lean,
      shift: (next() - .5) * 2 * JOINTS.bandJitter,
      buttress: next() < BUTTRESS.chance,
    }));
  });
  return { joints, bands, blocks };
}

// rim: the top's outer ring (x, y, z per vertex, in order of angle). Returns { mesh, ledges: [[x, y, z]] }.
export function createWall(material, rim) {
  const next = seededRandom(WALL_SEED), { joints, bands, blocks } = buildBlocks(next);
  const columns = rim.length / 3, depths = rowDepths(), rows = depths.length;
  const pos = new Float32Array(columns * rows * 3), cavity = new Float32Array(columns * rows);
  const blockAt = (k, a) => {
    let m = joints.length - 1;
    for (let q = 0; q < joints.length; q++) if (a >= joints[q] + blocks[k][q].shift) m = q;
    const start = joints[m] + blocks[k][m].shift, end = m + 1 < joints.length ? joints[m + 1] + blocks[k][m + 1].shift : joints[0] + TAU;
    const along = ((a - start) % TAU + TAU) % TAU, span = ((end - start) % TAU + TAU) % TAU;
    return { block: blocks[k][m], along, span };
  };
  for (let i = 0; i < columns; i++) {
    const rx = rim[i * 3], rimY = rim[i * 3 + 1], rz = rim[i * 3 + 2] - CLIFF_CENTER_Z;
    const a = (Math.atan2(rz, rx) + TAU) % TAU, rimRadius = Math.hypot(rx, rz), c = Math.cos(a), s = Math.sin(a);
    const rimOut = RIM_ROUND.out[0] + (RIM_ROUND.out[1] - RIM_ROUND.out[0]) * (.5 + .5 * fbm(c * 2.6, s * 2.6, 4.2));
    const foot = wallFoot(c, s);
    const dip = BANDS.dip * Math.sin(a - BANDS.dipDirection) + BANDS.wave * Math.sin(a * BANDS.waveCount + 2.1);
    for (let j = 0; j < rows; j++) {
      const k3 = (j * columns + i) * 3;
      if (j === 0) { pos[k3] = rim[i * 3]; pos[k3 + 1] = rimY; pos[k3 + 2] = rim[i * 3 + 2]; continue; }
      const depth = depths[j], y = rimY - depth, below = depth + dip;
      let k = 0;
      while (k + 1 < bands.length && below > bands[k + 1]) k++;
      const { block, along, span } = blockAt(k, a);
      const bandTop = bands[k], bandBottom = bands[k + 1] ?? Infinity;
      // Distances (m) to the nearest joints across and along the wall, for the rounded block edges.
      const toJoint = Math.min(along, span - along) * rimRadius, toSheet = Math.min(below - bandTop, bandBottom - below);
      const edge = d => { const t = Math.max(0, 1 - d / ROUND.width); return t * t; };
      const pull = ROUND.depth * Math.min(1.4, edge(toJoint) + (k > 0 ? ROUND.sheet * edge(toSheet) : 0));
      const face = block.offset + block.lean * (below - bandTop) + BLOCK.bulge * Math.sin(Math.PI * along / span) - pull;
      const ramp = smoothstep(0, RIM_ROUND.depth * 1.3, depth);
      const roundOver = rimOut * Math.sin(Math.min(depth / RIM_ROUND.depth, 1) * Math.PI / 2);
      const profile = -WAIST.amount * smoothstep(WAIST.from, WAIST.to, y)
        + FLARE.amount * smoothstep(FLARE.from, FLARE.to, y) ** 1.5 + FLARE.slope * Math.max(0, FLARE.to - y)
        + (block.buttress ? BUTTRESS.amount * smoothstep(BUTTRESS.from, BUTTRESS.to, y) : 0);
      const px = c * rimRadius, pz = s * rimRadius;
      const rough = ROUGH.amount * fbm(px / ROUGH.scale, y / ROUGH.scale, pz / ROUGH.scale)
        + ROUGH.fineAmount * fbm(px / ROUGH.fineScale, y / ROUGH.fineScale, pz / ROUGH.fineScale);
      const r = foot(rimRadius + roundOver + ramp * (face + profile + rough), y, face + rough);
      pos[k3] = c * r; pos[k3 + 1] = y; pos[k3 + 2] = CLIFF_CENTER_Z + s * r;
      // Shade: open joints, blocks set back, and the band just under a block that stands out above it.
      const above = k > 0 ? blockAt(k - 1, a).block.offset : block.offset;
      const overhang = Math.max(0, above - block.offset) * CAVITY.overhang * (1 - smoothstep(0, CAVITY.overhangReach, below - bandTop));
      cavity[j * columns + i] = Math.min(1, ramp * (CAVITY.joint * pull / ROUND.depth + Math.max(0, -face) * CAVITY.recess + overhang));
    }
  }
  const index = [];
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < columns; i++) {
    const a = j * columns + i, b = j * columns + (i + 1) % columns, c = a + columns, d = b + columns;
    index.push(a, b, c, b, d, c);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('cavity', new THREE.BufferAttribute(cavity, 1));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return { mesh, ledges: findLedges(geometry, rows, columns, depths) };
}

// Up-facing spots on the wall, at most one per LEDGE.spacing.
function findLedges(geometry, rows, columns, depths) {
  const normal = geometry.attributes.normal, pos = geometry.attributes.position, ledges = [];
  for (let j = 1; j < rows; j++) {
    if (depths[j] < LEDGE.depth[0] || depths[j] > LEDGE.depth[1]) continue;
    for (let i = 0; i < columns; i++) {
      const v = j * columns + i;
      if (normal.getY(v) < LEDGE.minUp) continue;
      const p = [pos.getX(v), pos.getY(v), pos.getZ(v)];
      if (ledges.every(q => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) > LEDGE.spacing)) ledges.push(p);
    }
  }
  return ledges;
}
