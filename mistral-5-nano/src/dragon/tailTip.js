// The tail ends in a bony spade: a flat, arrow-shaped blade of horn with two barbs sweeping back either side of
// the tail. A thick stem along its midline swallows the end of the tail (the tail tip runs on inside it) and rises
// into a keel on top that carries on the row of dorsal spines. Thin, chipped edges with concentric growth ridges,
// dark at the stem and pale, worn at the rim. It follows the animated tail every frame.
import * as THREE from 'three';
import { lerp, clamp, smoothstep, gauss, fbm, V3 } from '../lib/math.js';
import { ringAt, RADIAL } from './body.js';

// Outline of the +x half (x across, z forward from where the tail enters), from the point round to the notch.
const OUTLINE = [[0, .62], [.05, .52], [.11, .4], [.17, .28], [.205, .17], [.2, .08], [.17, .02], [.25, -.14], [.12, -.03], [.06, -.005], [0, .01]];
const CENTRE = [0, .18];               // the outline is sampled by angle around this point
const ANGLES = 96, RINGS = 12;         // samples around the outline and from the centre out to the rim (per face)
const HALF_THICK = .04;                // half thickness of the blade at its centre (the rim is sharp)
const EDGE = .003;                     // half thickness left at the rim
const UNDERSIDE = .75;                 // the underside is flatter than the top
const STEM = { radius: .045, width: .05, fade: [.1, .5] };   // the thick midline the tail runs into
const KEEL = { height: .035, width: .018, span: [.0, .5] };  // ridge on top along the midline
const GROWTH = { count: 9, depth: .14 };
const CHIPS = [[.9, .04], [1.75, .06], [-1.2, .05], [-2.05, .03]];   // [angle, depth] notches worn into the rim
const TINT = { stem: [.01, .009, .007], blade: [.025, .02, .014], rim: [.08, .066, .048] };   // linear
const ATTACH_TI = .35;                 // ti of the tail ring the notch sits on
const SIZE = 1.2;                      // scale of the whole spade (the outline above is in world units at 1)
const ROLL = .9;                       // the blade is turned this far (radians) about the tail, so it shows its face from the side

// Distance from CENTRE to the outline along the ray at angle a (0 = forward, +PI/2 = +x).
function outlineRadius(a) {
  const dx = Math.sin(a), dz = Math.cos(a), pts = OUTLINE.map(([x, z]) => [Math.sign(dx || 1) * x - CENTRE[0], z - CENTRE[1]]);
  let best = Infinity;
  for (let k = 0; k < pts.length - 1; k++) {
    const [ax, az] = pts[k], [bx, bz] = pts[k + 1], ex = bx - ax, ez = bz - az, den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = (ax * ez - az * ex) / den, f = (ax * dz - az * dx) / den;
    if (t > 0 && f >= 0 && f <= 1) best = Math.min(best, t);
  }
  return best === Infinity ? 0 : best;
}

function spadeGeometry() {
  const pos = [], col = [], idx = [], rows = 2 * (RINGS + 1);
  for (let row = 0; row < rows; row++) {
    const top = row <= RINGS, rho = top ? row / RINGS : (rows - 1 - row) / RINGS, sign = top ? 1 : -1;
    for (let k = 0; k < ANGLES; k++) {
      const a = k / ANGLES * 2 * Math.PI - Math.PI;
      const chip = CHIPS.reduce((m, [at, depth]) => Math.max(m, depth * gauss(a, at, .06)), 0);
      const r = outlineRadius(a) * (1 - chip) * rho, x = Math.sin(a) * r + CENTRE[0], z = Math.cos(a) * r + CENTRE[1];
      const growth = 1 + GROWTH.depth * Math.sin(rho * GROWTH.count * Math.PI + .8 * fbm(a * 1.5, 0, 2));
      const stem = STEM.radius * gauss(x, 0, STEM.width) * (1 - smoothstep(STEM.fade[0], STEM.fade[1], z));
      const keel = top ? KEEL.height * gauss(x, 0, KEEL.width) * smoothstep(KEEL.span[0], .12, z) * (1 - smoothstep(.3, KEEL.span[1] + .12, z)) : 0;
      const blade = HALF_THICK * Math.pow(Math.max(0, 1 - rho * rho), .7) * growth + EDGE;
      pos.push(x, sign * (Math.max(blade, stem) + keel) * (top ? 1 : UNDERSIDE), z);
      const toRim = Math.pow(rho, 2.2), dark = smoothstep(.06, 0, Math.abs(x)) * (1 - smoothstep(.05, .35, z));
      const band = 1 - .12 * smoothstep(.3, 1, Math.sin(rho * GROWTH.count * Math.PI));
      col.push(...TINT.blade.map((c, n) => clamp(lerp(lerp(c, TINT.rim[n], toRim), TINT.stem[n], dark) * band, 0, 1)));
      if (row < rows - 1) { const v = row * ANGLES + k, n = row * ANGLES + (k + 1) % ANGLES; idx.push(v, v + ANGLES, n, n, v + ANGLES, n + ANGLES); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  // Each centre is one point repeated round the fan: give all its copies the face's own normal.
  const normal = g.attributes.normal;
  for (const [row, ny] of [[0, 1], [rows - 1, -1]]) for (let k = 0; k < ANGLES; k++) normal.setXYZ(row * ANGLES + k, 0, ny, 0);
  return g;
}

export function createTailTip(dragon, M, { body }) {
  const mesh = new THREE.Mesh(spadeGeometry(), M.hornMat);
  mesh.castShadow = mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; dragon.add(mesh);
  const attach = ringAt(ATTACH_TI), stride = RADIAL + 1;
  const centre = V3(0, 0, 0), tip = V3(0, 0, 0), x = V3(0, 0, 0), y = V3(0, 0, 0), z = V3(0, 0, 0), up = V3(0, 0, 0);
  const cosR = Math.cos(ROLL), sinR = Math.sin(ROLL);
  const ringCentre = (P, i, out) => {
    out.set(0, 0, 0);
    for (let j = 0; j < RADIAL; j++) { const k = (i * stride + j) * 3; out.x += P[k]; out.y += P[k + 1]; out.z += P[k + 2]; }
    return out.multiplyScalar(1 / RADIAL);
  };
  function updateTailTip() {
    const P = body.geometry.attributes.position.array, U = body.userData.frames.U[attach];
    ringCentre(P, attach, centre); ringCentre(P, 0, tip);
    z.subVectors(tip, centre).normalize();
    up.copy(U).addScaledVector(z, -U.dot(z)).normalize();
    x.crossVectors(up, z);
    y.copy(up).multiplyScalar(cosR).addScaledVector(x, -sinR);
    x.crossVectors(y, z);
    mesh.matrix.makeBasis(x.multiplyScalar(SIZE), y.multiplyScalar(SIZE), z.multiplyScalar(SIZE)).setPosition(centre);
  }
  updateTailTip();
  return { updateTailTip };
}
