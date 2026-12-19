// The cliff top is broken into slabs along a network of joints: a jittered grid of cells (Voronoi), each cell a
// slab with its own height and tilt. Near the rim some slabs have broken off and sit lower, so the edge steps down.
// The same cells are handed to the rock shader (as a uniform table), which draws the joints as sharp cracks
// exactly where the geometry has its grooves.
import { seededRandom } from '../../lib/random.js';
import { CLIFF_CENTER_Z, insideRim } from './layout.js';

const SLAB_SEED = 22817;
const CELL = 1.35;                 // slab size (m)
const CELLS = 10;                  // cells along each side of the grid, centred on the cliff
const JITTER = .4;                 // cell centres wander this share of a cell from the grid
const HEIGHT_SPREAD = .12;         // slab heights vary +- this much
const TILT = .08;                  // slab tilt, height change per metre
// Slabs near the rim (centre within `reach` of it) break off with this chance and drop by `drop`.
const BROKEN_RIM = { reach: 1.3, chance: .6, drop: [.15, .5] };

const ORIGIN_X = -CELLS / 2 * CELL, ORIGIN_Z = CLIFF_CENTER_Z - CELLS / 2 * CELL;

function buildCells() {
  const next = seededRandom(SLAB_SEED), cells = [];
  for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) {
    const x = ORIGIN_X + (i + .5 + (next() - .5) * 2 * JITTER) * CELL;
    const z = ORIGIN_Z + (j + .5 + (next() - .5) * 2 * JITTER) * CELL;
    let height = (next() - .5) * 2 * HEIGHT_SPREAD;
    const tiltX = (next() - .5) * 2 * TILT, tiltZ = (next() - .5) * 2 * TILT;
    const broken = next() < BROKEN_RIM.chance, drop = BROKEN_RIM.drop[0] + (BROKEN_RIM.drop[1] - BROKEN_RIM.drop[0]) * next();
    if (broken && insideRim(x, z) < BROKEN_RIM.reach) height -= drop;
    cells.push({ x, z, height, tiltX, tiltZ });
  }
  return cells;
}
export const slabCells = buildCells();

const cellIndex = (i, j) => Math.min(CELLS - 1, Math.max(0, j)) * CELLS + Math.min(CELLS - 1, Math.max(0, i));

// Slab under (x, z), the neighbour across the nearest joint, and the distance to that joint (m).
const _slab = { cell: null, neighbour: null, edge: 0 };
export function slabAt(x, z) {
  const gi = Math.floor((x - ORIGIN_X) / CELL), gj = Math.floor((z - ORIGIN_Z) / CELL);
  let best = Infinity, first = null;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    const c = slabCells[cellIndex(gi + di, gj + dj)], d = (x - c.x) ** 2 + (z - c.z) ** 2;
    if (d < best) { best = d; first = c; }
  }
  let edge = Infinity, neighbour = first;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    const c = slabCells[cellIndex(gi + di, gj + dj)];
    if (c === first) continue;
    const ex = c.x - first.x, ez = c.z - first.z, len = Math.hypot(ex, ez);
    const e = (((first.x + c.x) / 2 - x) * ex + ((first.z + c.z) / 2 - z) * ez) / len;
    if (e < edge) { edge = e; neighbour = c; }
  }
  _slab.cell = first; _slab.neighbour = neighbour; _slab.edge = edge;
  return _slab;
}

export const slabHeight = (c, x, z) => c.height + c.tiltX * (x - c.x) + c.tiltZ * (z - c.z);

// For the shader: the cell centres in grid order, and the GLSL that finds the distance to the nearest joint.
export const slabUniforms = {
  uSlabCells: { value: new Float32Array(slabCells.flatMap(c => [c.x, c.z])) },
};
export const SLAB_GLSL = /* glsl */`
uniform vec2 uSlabCells[${CELLS * CELLS}];
vec2 slabCell(ivec2 g) { g = clamp(g, ivec2(0), ivec2(${CELLS - 1})); return uSlabCells[g.y * ${CELLS} + g.x]; }
float slabJoint(vec2 q) {
  ivec2 g = ivec2(floor((q - vec2(${ORIGIN_X.toFixed(5)}, ${ORIGIN_Z.toFixed(5)})) / ${CELL.toFixed(5)}));
  float best = 1e9; vec2 first = vec2(0.);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = slabCell(g + ivec2(i, j)); vec2 d = q - c;
    if (dot(d, d) < best) { best = dot(d, d); first = c; }
  }
  float edge = 1e9;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = slabCell(g + ivec2(i, j)); vec2 e = c - first;
    if (dot(e, e) < 1e-8) continue;
    edge = min(edge, dot((first + c) * .5 - q, e) / length(e));
  }
  return edge;
}
`;
