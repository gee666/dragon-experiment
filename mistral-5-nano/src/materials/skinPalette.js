// The one colour scheme of the dragon's skin, shared by every painted skin so the parts match: a dark bronze-green
// back, olive-bronze sides, warmer and lighter low on the flanks, and warm ochre belly scutes. finishScale weathers
// a scale the same way everywhere: grime in the tucked bases and crevices, dust where the skin is low, raised free
// edges worn paler with a faint bronze sheen, and roughness that varies from dull dusty patches to a soft gloss.
import { clamp, lerp } from '../lib/math.js';

// Colours (sRGB 0..1), from the top of the back to the underside.
export const TONE = { back: [.082, .102, .062], upper: [.13, .148, .088], flank: [.205, .198, .128], low: [.28, .25, .17] };
const TONE_STOPS = [[0, TONE.back], [.3, TONE.upper], [.6, TONE.flank], [1, TONE.low]];
export const BELLY = { plate: [.37, .32, .228], worn: [.46, .42, .33], tuck: [.2, .172, .12] };
export const DUST = [.4, .37, .3];
const GRIME = [.05, .044, .03];
const SHEEN = [.4, .37, .26];           // worn, polished free edges
const KEEL_WEAR = [.34, .31, .2];       // keels and ridges rubbed paler

// How much each effect changes a scale.
const WEATHER = { crevice: .7, tuckGrime: .55, rimSheen: .2, keelWear: .45, dustInTuck: .6 };
const ROUGH = { rim: -.1, keel: -.08, dust: .22, tuck: .16, crevice: .95 };

// Skin colour by exposure: 1 = top of the back, 0 = low on the flanks (just above the belly).
export function skinTone(exposure, out = [0, 0, 0]) {
  const t = clamp(1 - exposure, 0, 1);
  let k = 0;
  while (k < TONE_STOPS.length - 2 && t > TONE_STOPS[k + 1][0]) k++;
  const [a, ca] = TONE_STOPS[k], [b, cb] = TONE_STOPS[k + 1], f = clamp((t - a) / (b - a), 0, 1);
  for (let c = 0; c < 3; c++) out[c] = lerp(ca[c], cb[c], f);
  return out;
}

// Fills out[0..2] (colour) and out[4] (roughness) for a scale of colour `base` with relief `shape` (shingleShape).
// weather: { dust (0..1), rough (base roughness) }.
export function finishScale(out, base, shape, { dust = 0, rough = .62 }) {
  const crevice = shape.crevice ? 1 : 0;
  for (let c = 0; c < 3; c++) {
    let v = lerp(base[c], KEEL_WEAR[c], shape.keel * WEATHER.keelWear);
    v = lerp(v, SHEEN[c], shape.rim * WEATHER.rimSheen);
    v = lerp(v, DUST[c], clamp(dust * (1 - WEATHER.dustInTuck + WEATHER.dustInTuck * shape.tuck), 0, 1));
    out[c] = lerp(v, GRIME[c], Math.max(crevice * WEATHER.crevice, shape.tuck * WEATHER.tuckGrime));
  }
  out[4] = clamp(rough + ROUGH.rim * shape.rim + ROUGH.keel * shape.keel + ROUGH.dust * dust + ROUGH.tuck * shape.tuck, 0, 1);
  if (crevice) out[4] = ROUGH.crevice;
  return out;
}
