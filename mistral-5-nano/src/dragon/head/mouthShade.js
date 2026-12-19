// Shading inside the mouth, as vertex colour multipliers on the deep red of the mouth materials (mouthMaterials.js):
// gums paler and pinker along the tooth rows, darker towards the midline of the palate and under the tongue, and
// fading to purple-black towards the back of the mouth and the throat. Shared by the skull, the jaw and the tongue.
// The lips close over a dark seam, so the closed mouth shows a shadowed line rather than a red one.
import { lerp } from '../../lib/math.js';

const OPEN = .5;                          // most of the mouth lining, against the gums at 1
const GUM = [1.15, .86, .92];
const MIDLINE = .65;
const DEEP = [.12, .085, .12];

// back, gum and midline are 0..1. Returns out = [r, g, b].
// Darkening (multiplier) of the seam between the lips, phi past the lip edge (section angle).
const SEAM = { amount: .75, at: .025, spread: .05 };
export const lipSeam = past => 1 - SEAM.amount * Math.exp(-(((past - SEAM.at) / SEAM.spread) ** 2));

export function mouthShade(back, gum, midline, out = [0, 0, 0]) {
  for (let c = 0; c < 3; c++) out[c] = lerp(lerp(OPEN, GUM[c], gum) * lerp(1, MIDLINE, midline), DEEP[c], back);
  return out;
}
