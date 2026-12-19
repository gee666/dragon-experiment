// Bony armour plates of the head (snout, brow, crown and every scute knob), painted into the head scale maps. Unlike
// the soft overlapping scales, a plate is dry bone under thin skin: a flat top that breaks into a crisp bevel at its
// edge, small pits and a few scratches, dust packed into the cracks between plates and into the pits, a dull top
// and a faint sheen only along the raised edges where it is worn smooth.
import { clamp, lerp, hash3, smoothstep } from '../../lib/math.js';
import { DUST } from '../../materials/skinPalette.js';

// Relief, in units of the plate's own size (1 = the top), and in plate radii across the plate.
const TOP = { height: .82, dome: .12 };      // flat top with a slight crown
const BEVEL = { width: .11, texels: 1.2 };   // the edge rolls off within this fraction of the radius (never under these texels)
const CRACK = { width: .22, texels: 2 };     // dark, dusty groove next to the plate in front's edge
const PITS = { count: 6, radius: [.05, .12], depth: .32 };
const SCRATCHES = { count: 2, width: .016, depth: .1, length: .5 };

// Look.
const CRACK_COLOR = DUST.map(c => c * .45);  // dust and grime packed into the cracks
const CRACK_FILL = .8, PIT_FILL = .6;        // how much of that fills the cracks and the pits
const EDGE_WEAR = { width: .3, pale: .3 };    // raised edges worn paler, within this fraction of the radius
const SCRATCH_PALE = .2;
const TOP_DUST = .12;                         // a film of dust over the dull tops
const ROUGH = { top: .84, edge: .52, pit: .92, crack: .96 };

// A plate's pits and scratches, from its seed (plate coordinates: -1..1 across the shingle).
function plateMarks(s) {
  if (s.marks) return s.marks;
  const h = n => hash3(s.u * 937 + n, s.v * 941, n * 13 + 5);
  const pits = Array.from({ length: PITS.count }, (_, k) => ({
    x: 1.3 * h(k) - .65, y: 1.3 * h(k + 20) - .65, r: lerp(PITS.radius[0], PITS.radius[1], h(k + 40)),
  }));
  const scratches = Array.from({ length: SCRATCHES.count }, (_, k) => {
    const a = h(k + 60) * Math.PI;
    return { nx: Math.cos(a), ny: Math.sin(a), c: .8 * h(k + 70) - .4, along: .8 * h(k + 80) - .4 };
  });
  return (s.marks = { pits, scratches });
}

// Fills out = [r, g, b, height (plate size units), roughness] for a plate pixel. shape: shingleShape of the cell
// (for crevices); base: the plate's colour.
export function paintPlate(cell, out, base, shape) {
  const s = cell.seed, { pits, scratches } = plateMarks(s), r = cell.r;
  const bevel = smoothstep(0, Math.max(BEVEL.width * r, BEVEL.texels * cell.texel), cell.edge);
  const crack = shape.crevice ? 1 : 1 - smoothstep(0, Math.max(CRACK.width * r, CRACK.texels * cell.texel), cell.cover);
  const rr = cell.x * cell.x + cell.y * cell.y;
  let pit = 0, scratch = 0;
  for (const p of pits) { const d = Math.hypot(cell.x - p.x, cell.y - p.y) / p.r; if (d < 1) pit = Math.max(pit, 1 - d * d); }
  for (const l of scratches) {
    const across = Math.abs(cell.x * l.nx + cell.y * l.ny - l.c), along = cell.x * -l.ny + cell.y * l.nx - l.along;
    if (across < SCRATCHES.width && Math.abs(along) < SCRATCHES.length / 2) scratch = Math.max(scratch, 1 - across / SCRATCHES.width);
  }
  const wear = bevel * (1 - smoothstep(0, EDGE_WEAR.width * r, cell.edge - BEVEL.width * r)) * (1 - crack);
  const height = (TOP.height + TOP.dome * (1 - Math.min(1, rr))) * bevel * (1 - .6 * crack) - PITS.depth * pit - SCRATCHES.depth * scratch;

  for (let c = 0; c < 3; c++) {
    let v = lerp(base[c], DUST[c], TOP_DUST);
    v = lerp(v, base[c] * (1 + EDGE_WEAR.pale), wear);
    v = lerp(v, DUST[c], scratch * SCRATCH_PALE);
    v = lerp(v, CRACK_COLOR[c], pit * PIT_FILL);
    out[c] = lerp(v, CRACK_COLOR[c], Math.max(crack, 1 - bevel) * CRACK_FILL);
  }
  out[3] = clamp(height, 0, 1);
  out[4] = lerp(lerp(lerp(ROUGH.top, ROUGH.edge, wear), ROUGH.pit, Math.max(pit, scratch)), ROUGH.crack, crack);
  return out;
}
