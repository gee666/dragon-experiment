// A deterministic world: the same dragon can be inspected after a reload.
// NOTE: every procedural texture/prop draws from this one sequence, so the order in
// which things are built (see main.js) decides how the scene looks.
let seed = 73421;
export const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
// Advances the sequence as if `count` numbers had been drawn, so removing a consumer leaves everything after it unchanged.
export const skipRandom = count => { for (let i = 0; i < count; i++) random(); };
// A separate, private sequence (mulberry32) for detail that must not disturb the shared one above.
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// A number in [lo, hi) drawn from the sequence `next` (one of the private sequences above).
export const randomBetween = (next, [lo, hi]) => lo + (hi - lo) * next();
export const peekSeed = () => seed; // DBG
