// Where the teeth are. Plain data with no imports, shared by the skull and jaw (fang notches) and teeth.js.
// z is along the head in head space (snout tip is about 1.38), len is the exposed length before jitter.
// Small teeth at the front, one big fang per jaw, uneven sizes behind them; a few are worn or broken.

export const UPPER_FANG_Z = .97;     // hangs down outside the lower jaw
export const LOWER_FANG_Z = 1.13;    // rises outside the upper lip, through a notch in it

export const UPPER_TEETH = [
  { z: 1.3, len: .022 }, { z: 1.265, len: .03 }, { z: 1.205, len: .042 }, { z: 1.07, len: .048 },
  { z: UPPER_FANG_Z, len: .125, fang: true },
  { z: .905, len: .05 }, { z: .855, len: .066 }, { z: .79, len: .074 }, { z: .735, len: .046, broken: true },
  { z: .675, len: .058 }, { z: .615, len: .05 }, { z: .56, len: .044 }, { z: .5, len: .038 }, { z: .445, len: .03 }, { z: .395, len: .022 },
];

// Lower teeth stand inside the upper lip and are mostly hidden while the mouth is shut.
export const LOWER_TEETH = [
  { z: 1.215, len: .026 }, { z: LOWER_FANG_Z, len: .1, fang: true },
  { z: 1.04, len: .044 }, { z: .97, len: .05 }, { z: .9, len: .058 }, { z: .83, len: .046 }, { z: .76, len: .052, broken: true },
  { z: .69, len: .045 }, { z: .62, len: .042 }, { z: .55, len: .036 }, { z: .48, len: .03 }, { z: .42, len: .024 },
];
