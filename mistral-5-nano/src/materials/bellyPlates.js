// Belly plates, painted inside the belly cells of the body's scale field. Rows run across the belly: long on the
// chest, short up the throat and down the tail, each a little different. Every row is split into a few staggered
// plates, so the neck never reads as stacked rings. Each plate overlaps the one behind it like a roof tile: low and
// dirty where it tucks under the plate in front, raised with a worn, rounded lip at its free (tail-side) edge.
import { clamp, lerp, hash3, keyed, smoothstep, fbm, gauss } from '../lib/math.js';

// By spine parameter ti (0 = tail tip, 12 = neck end, see bodyCtrl), world units.
export const BELLY_HALF_WIDTH = [[0, .03], [2, .08], [4, .2], [5, .3], [6, .4], [7, .48], [7.8, .55], [8.4, .48], [9, .34], [10, .22], [11, .18], [12, .16]];
const ROW_LENGTH = [[0, .03], [2, .05], [4, .09], [5.5, .13], [7, .15], [8, .17], [8.6, .14], [9.3, .1], [10.5, .08], [12, .075]];
const PLATE_WIDTH = [[0, .05], [4, .08], [6, .11], [8, .13], [8.8, .1], [9.6, .075], [10.5, .06], [12, .055]];
const ROW_JITTER = .45, WIDTH_JITTER = .35, STAGGER_JITTER = .3;
const SPLIT_CHANCE = .22;               // some plates are split into two shorter ones
const ROW_BOW = .35;                    // row edges sweep towards the tail at the sides: offset = ROW_BOW * lateral^2
const ROW_WOBBLE = { amount: .012, scale: [9, 2.5] };
const LIP = .07;                        // fraction of a plate's length rounded over at its free edge
const TUCK = [.62, 1];                  // fraction of a plate's length hidden under the plate in front (dirt collects here)
const COLUMN_GROOVE = .0035;            // half width of the seams between plates of one row
const DOME = .2;                        // plates are a little higher along their middle
const EDGE_FADE = [.72, 1.08];          // plates darken and flatten towards the band edge (fraction of the half width)
const SCRATCHES = 2, SCRATCH_WIDTH = .0011;

// Colours (sRGB 0..1).
const PLATE = [.31, .28, .22], WORN = [.46, .43, .36], DIRT = [.12, .1, .072], SIDE = [.22, .2, .15];
const GRIME = { scale: 4, amount: .42 };
const CHEST_RUB = { from: [7.1, 7.5], to: [8.3, 8.75], width: .15, amount: .5 };   // where the chest drags on rock
const BRIGHTNESS_JITTER = .34, HUE_JITTER = .06;
const ROUGH = { plate: .66, worn: .5, dirt: .88 };

export function createBellyPlates(surface) {
  // Row start positions along the belly midline, from the tail tip.
  const starts = [];
  for (let s = 0, k = 0, end = surface.length(.5); s < end; k++) {
    starts.push(s);
    s += keyed(ROW_LENGTH, surface.spineT(surface.uAt(s, .5))) * (1 + ROW_JITTER * (hash3(k, 0, 3) - .5));
  }
  starts.push(surface.length(.5) + 1);
  const rowAt = s => { let lo = 0, hi = starts.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (starts[m] <= s) lo = m; else hi = m; } return lo; };

  // Fills out = [r, g, b, height, roughness] for the belly pixel at (u, v); point is the surface point there.
  return function paintPlate(u, v, point, out) {
    const lat = surface.lateral(u, v), ti = surface.spineT(u), half = keyed(BELLY_HALF_WIDTH, ti);
    const mid = surface.alongBelly(u), s = mid - ROW_BOW * lat * lat + ROW_WOBBLE.amount * fbm(lat * ROW_WOBBLE.scale[0], mid * ROW_WOBBLE.scale[1], 3.7);
    const k = rowAt(s);
    let len = starts[k + 1] - starts[k], f = clamp((s - starts[k]) / len, 0, 1);
    const width = keyed(PLATE_WIDTH, ti) * (1 + WIDTH_JITTER * (hash3(k, 1, 5) - .5));
    const shift = (k & 1 ? .5 : 0) + STAGGER_JITTER * (hash3(k, 2, 5) - .5);
    const cx = lat / width + shift, col = Math.floor(cx), g = cx - col;
    const split = hash3(k, col, 17) < SPLIT_CHANCE, half2 = split && f >= .5;
    if (split) f = half2 ? f * 2 - 1 : f * 2;
    const id = hash3(k * 2 + (half2 ? 1 : 0), col, 11);
    const across = Math.min(g, 1 - g) * width;

    // Height: raised free edge, sloping down to the tucked part, rounded lip, domed middle, seams between plates.
    let h = lerp(.95, .32, smoothstep(0, 1, f)) * (.72 + .28 * smoothstep(0, LIP, f));
    h *= 1 - DOME * (2 * g - 1) ** 2;
    const seam = 1 - smoothstep(0, COLUMN_GROOVE, across);
    h *= 1 - .45 * seam;
    const edge = smoothstep(EDGE_FADE[0], EDGE_FADE[1], lat / half);
    h = lerp(h, .55, edge * .5);

    // Colour: each plate its own shade, worn pale on the free edge and where the chest rubs, dirt where it tucks.
    if (split) len *= .5;
    const bright = 1 + BRIGHTNESS_JITTER * (id - .5), hue = HUE_JITTER * (hash3(k, col, 13) - .5);
    const rub = CHEST_RUB.amount * gauss(lat, 0, CHEST_RUB.width) * smoothstep(CHEST_RUB.from[0], CHEST_RUB.from[1], ti) * (1 - smoothstep(CHEST_RUB.to[0], CHEST_RUB.to[1], ti));
    const wear = clamp((1 - smoothstep(0, .3, f)) * .55 + rub, 0, 1);
    const grime = GRIME.amount * clamp(fbm(point[0] * GRIME.scale, point[1] * GRIME.scale, point[2] * GRIME.scale) + .2, 0, 1);
    const dirt = clamp(smoothstep(TUCK[0], TUCK[1], f) * .8 + grime + seam * .6, 0, 1);
    let scratch = 0;
    for (let q = 0; q < SCRATCHES; q++) {
      const angle = hash3(k, col, 20 + q) * Math.PI, ox = hash3(col, k, 30 + q) * width, oy = hash3(k, col, 40 + q) * len;
      const d = Math.abs((g * width - ox) * Math.sin(angle) - (f * len - oy) * Math.cos(angle));
      scratch = Math.max(scratch, 1 - smoothstep(0, SCRATCH_WIDTH, d));
    }
    for (let c = 0; c < 3; c++) {
      let shade = PLATE[c] * bright * (1 + (c === 0 ? hue : c === 2 ? -hue : 0));
      shade = lerp(shade, WORN[c], wear);
      shade = lerp(shade, DIRT[c], dirt * (1 - wear * .5));
      shade = lerp(shade, WORN[c], scratch * .45);
      out[c] = lerp(shade, SIDE[c], edge * .6);
    }
    out[3] = h;
    out[4] = clamp(lerp(lerp(ROUGH.plate, ROUGH.worn, wear), ROUGH.dirt, dirt * .7), 0, 1);
    return out;
  };
}
