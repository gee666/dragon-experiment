// Belly scutes, painted under the body where its skin is inside the belly band. Rows run across the belly, long on
// the chest, short up the throat and down the tail. Each row is a broad middle scute with narrower ones either side
// tucked under its edges (wider on the chest); towards the tail tip a row is one scute, like a snake's ventrals.
// Each scute overlaps the row behind it like a roof tile: its free (tail-side) edge is rounded and raised with a
// polished, paler lip, and it slopes down to a tucked base where dirt collects under the scute in front.
// Hard and smooth: glossier than the scales, duller where dusty.
import { clamp, lerp, hash3, keyed, smoothstep, fbm, gauss } from '../lib/math.js';
import { BELLY, skinTone } from './skinPalette.js';

// By spine parameter ti (0 = tail tip, 12 = hips, 18 = neck end, see bodyCtrl), world units.
export const BELLY_HALF_WIDTH = [[0, .022], [4, .06], [8, .15], [10, .23], [11, .3], [12, .4], [13, .48], [13.8, .55], [14.4, .48], [15, .34], [16, .22], [17, .18], [18, .16]];
const ROW_LENGTH = [[0, .022], [4, .035], [8, .065], [10, .095], [11.5, .12], [13, .14], [14, .15], [14.6, .13], [15.3, .095], [16.5, .075], [18, .07]];
// Half width of the middle scute as a fraction of the band's; at 1 or more the row is a single scute.
const MIDDLE_SHARE = [[0, 1.2], [8, 1.2], [10.5, .62], [14.3, .5], [15.5, .72], [18, .78]];
const SIDE_WIDTH = .16;                 // most width of a side scute; wider flanks get more of them
const ROW_JITTER = .3, SHARE_JITTER = .12;
const ROW_BOW = .3;                     // rows sweep towards the head at the sides: offset = ROW_BOW * lateral^2
const ROW_WOBBLE = { amount: .006, scale: [9, 2.5] };
const ARC = .28;                        // a scute's free edge bows out towards the tail by this fraction of its length
const LIP = .12;                        // fraction of a scute's length rounded over at its free edge
const SIDE_LIP = .012;                  // the lateral edges of a scute round over within this width (world units)
const TUCK = [.7, 1];                   // fraction of a scute's length hidden under the scute in front
const UNDER = .03;                      // width (world units) of the shadow where a scute tucks under its neighbour
const EDGE_FADE = [.8, 1];              // scutes flatten and take the flank's colour towards the band edge (fraction of the half width)
const DOME = .18;                       // scutes are a little higher along their middle
const EDGE_SOFT = .005;                 // the free edge rounds over in colour within this length (world units), no hard texel steps

// Look.
const BRIGHTNESS_JITTER = .07;
const WEAR = { lip: .5, rub: .55 };
const CHEST_RUB = { from: [13.1, 13.5], to: [14.3, 14.75], width: .15 };   // where the chest drags on rock
const GRIME = { scale: 3.5, amount: .35 };
const ROUGH = { plate: .36, worn: .28, tuck: .78, grime: .25 };
const FLANK_TONE = skinTone(0);         // the colour the scutes fade into at the band edge

export function createBellyPlates(surface) {
  // Row start positions along the belly midline, from the tail tip.
  const starts = [];
  for (let s = 0, k = 0, end = surface.length(.5); s < end; k++) {
    starts.push(s);
    s += keyed(ROW_LENGTH, surface.spineT(surface.uAt(s, .5))) * (1 + ROW_JITTER * (hash3(k, 0, 3) - .5));
  }
  starts.push(surface.length(.5) + 1);
  const rowAt = s => { let lo = 0, hi = starts.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (starts[m] <= s) lo = m; else hi = m; } return lo; };

  // The scute of row k at lateral distance lat: { id, g (0..1 across it), across (world distance to its nearer
  // lateral edge), inner (world distance to its inner edge, where it tucks under its neighbour; Infinity for the
  // middle scute) }.
  const scute = { id: 0, g: 0, across: 0, inner: Infinity };
  function scuteAt(k, lat, half) {
    const share = keyed(MIDDLE_SHARE, surface.spineT(surface.uAt(starts[k], .5))) * (1 + SHARE_JITTER * (hash3(k, 4, 9) - .5));
    const mid = share * half;
    if (lat < mid) { scute.id = 0; scute.g = .5 + .5 * lat / mid; scute.across = mid - lat; scute.inner = Infinity; return scute; }
    const count = Math.max(1, Math.ceil((half - mid) / SIDE_WIDTH)), width = (half - mid) / count, x = (lat - mid) / width, col = Math.min(count - 1, Math.floor(x));
    scute.id = col + 1; scute.g = x - col; scute.across = Math.min(scute.g, 1 - scute.g) * width; scute.inner = scute.g * width;
    return scute;
  }

  // Fills out = [r, g, b, height, roughness] for the belly pixel at (u, v); edge: half width of the band there.
  return function paintPlate(u, v, edge, out) {
    const lat = surface.lateral(u, v), ti = surface.spineT(u), half = Math.max(edge, 1e-3);
    const mid = surface.alongBelly(u), s = mid - ROW_BOW * lat * lat + ROW_WOBBLE.amount * fbm(lat * ROW_WOBBLE.scale[0], mid * ROW_WOBBLE.scale[1], 3.7);
    let k = rowAt(s), len = starts[k + 1] - starts[k], f = (s - starts[k]) / len;
    let p = scuteAt(k, lat, half);
    // The free edge bows out in the middle of the scute: its corners show the tucked base of the row behind.
    const bow = ARC * (2 * p.g - 1) ** 2;
    if (f < bow && k > 0) { k--; len = starts[k + 1] - starts[k]; f = (s - starts[k]) / len; p = scuteAt(k, lat, half); }
    else f = (f - bow) / (1 - bow);
    f = clamp(f, 0, 1);
    const id = hash3(k, p.id, 11);

    // Height: raised free edge, sloping down to the tucked base, domed middle, rounded lateral edges. Side scutes
    // tuck under the middle one (and the outer ones under the flank scales).
    let h = lerp(.95, .55, smoothstep(0, 1, f)) * (.6 + .4 * smoothstep(0, LIP, f));
    h *= 1 - DOME * (2 * p.g - 1) ** 2;
    const sideRoll = smoothstep(0, SIDE_LIP, p.across);
    const under = 1 - smoothstep(0, UNDER, p.inner);
    h *= (.55 + .45 * sideRoll) * (1 - .4 * under);
    const fade = smoothstep(EDGE_FADE[0], EDGE_FADE[1], lat / half), outerTuck = 1 - smoothstep(0, UNDER, half - lat);
    h = lerp(h, .4, fade * .5) * (1 - .4 * outerTuck);

    // Colour: worn paler on the free edge and where the chest rubs, darker where it tucks under, dusty patches.
    const rub = gauss(lat, 0, CHEST_RUB.width) * smoothstep(CHEST_RUB.from[0], CHEST_RUB.from[1], ti) * (1 - smoothstep(CHEST_RUB.to[0], CHEST_RUB.to[1], ti));
    const wear = clamp(WEAR.lip * (1 - smoothstep(0, .25, f)) + WEAR.rub * rub, 0, 1);
    const lipShadow = 1 - smoothstep(0, EDGE_SOFT / len, f);
    const tuck = clamp(smoothstep(TUCK[0], TUCK[1], f) * .55 + under * .5 + outerTuck * .5 + lipShadow * .4, 0, 1);
    const grime = GRIME.amount * clamp(fbm(mid * GRIME.scale, lat * GRIME.scale, 2.3) + .25, 0, 1);
    const bright = 1 + BRIGHTNESS_JITTER * (id - .5);
    for (let c = 0; c < 3; c++) {
      let shade = lerp(BELLY.plate[c] * bright, BELLY.worn[c], wear);
      shade = lerp(shade, BELLY.tuck[c], Math.max(tuck, grime * (1 - wear)));
      out[c] = lerp(shade, FLANK_TONE[c], fade * .7);
    }
    out[3] = clamp(h, 0, 1);
    out[4] = clamp(lerp(lerp(ROUGH.plate, ROUGH.worn, wear), ROUGH.tuck, tuck) + ROUGH.grime * grime, 0, 1);
    return out;
  };
}
