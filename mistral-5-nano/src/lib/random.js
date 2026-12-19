// A deterministic world: the same dragon can be inspected after a reload.
// NOTE: every procedural texture/prop draws from this one sequence, so the order in
// which things are built (see main.js) decides how the scene looks.
let seed = 73421;
export const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
// Advances the sequence as if `count` numbers had been drawn, so removing a consumer leaves everything after it unchanged.
export const skipRandom = count => { for (let i = 0; i < count; i++) random(); };
