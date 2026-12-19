// Nostril: a raised narial boss near the snout tip with a flared, comma-shaped opening facing up and
// out. Sculpted into the skull surface (boss, rim, deep opening); a dark lining sits at the bottom of the hole.
// The boss is part of the base skull; rim and opening are snapped onto the surface that carries it.
const CENTER = [.112, .137, 1.245];        // middle of the opening (+x side)
const OPENING = { length: .036, width: .017, yaw: -.35 };   // teardrop opening; yaw turns its tail back and inwards
const RIM_POINTS = 14;
const RIM = { radius: .008, amount: .01, flare: .9 };         // flare: extra rim height on the outer back side
export const NOSTRIL_BOSS = { path: [[.085,.125,1.18],[.11,.12,1.29]], radius: .042, amount: .022 };
const HOLLOW = { radius: .011, amount: -.034 };

export const NOSTRIL = {
  center: CENTER, opening: OPENING,
  lining: [CENTER[0] - .006, CENTER[1] - .012, CENTER[2] + .004], liningSize: [.01, .008, .02], liningTilt: [-.3, -.35],
};

// Point on the teardrop outline, f = 0..1 around it, in the plane of the snout surface (x across, z along).
function outline(f) {
  const th = f * 2 * Math.PI, tail = .5 + .5 * Math.cos(th);      // tail at th = 0 points back
  const along = -Math.cos(th) * OPENING.length * .5, across = Math.sin(th) * OPENING.width * .5 * (1 - .55 * tail);
  const c = Math.cos(OPENING.yaw), s = Math.sin(OPENING.yaw);
  return [across * c - along * s, along * c + across * s];
}

// Rim and opening as sculpt features, snapped onto `surface` (the skull with the boss but without the nostril).
export function nostrilFeatures(surface) {
  const [cx, cy, cz] = CENTER, features = [];
  const snap = (dx, dz) => { const { t, a } = surface.project(cx + dx, cy, cz + dz); return surface.frame(t, a).point.toArray(); };
  for (let k = 0; k < RIM_POINTS; k++) {
    const [dx, dz] = outline(k / RIM_POINTS), [ex, ez] = outline((k + 1) / RIM_POINTS);
    const outer = Math.max(0, dx) / (OPENING.width * .5);         // the side facing away from the midline flares most
    features.push({ path: [snap(dx, dz), snap(ex, ez)], radius: RIM.radius, amount: RIM.amount * (1 + RIM.flare * outer) });
  }
  const [bx, bz] = outline(0), [fx, fz] = outline(.5);
  features.push({ path: [snap(bx * .6, bz * .6), snap(fx * .5, fz * .5)], radius: HOLLOW.radius, amount: HOLLOW.amount, taper: [.45, 1] });
  return features;
}
