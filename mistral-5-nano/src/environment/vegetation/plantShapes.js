// Geometry of the cliff-top plants. A grass tuft is a bunch of thin, tapering blades fanning out from one root,
// mostly dry and straw coloured with a little green left at the base. A rosette is a houseleek-like succulent:
// whorls of thick pointed leaves, grey-green with red tips. Both have vertex colours; a grass tuft also has a
// per-blade `sway` phase for the wind (plantMaterials.js).
import * as THREE from 'three';
import { TAU } from '../../lib/math.js';

export const TUFT_HEIGHT = .42;    // tallest blade of a tuft at scale 1 (the wind bends blades by height over this)
const TUFT = { blades: [22, 34], rootRadius: .035, height: [.35, 1], lean: [.06, .55], droop: [0, .25], twist: 1.2 };
const BLADE = { rows: [0, .2, .42, .64, .84, 1], width: [.0035, .0065], tipWidth: .0003, taper: .8 };
// Blade colours from base to tip, green and dry; share of dry blades; normals lean toward this blend of up and out.
const GREEN = [0x3c4824, 0x58642f, 0x7a8047];
const DRY = [0x4f4a2c, 0x857a55, 0xb2a27a];
const DRY_SHARE = .72;
const SOFT_NORMAL = { blade: .3, out: .35, up: .8 };

const ROSETTE = { whorls: [{ leaves: 11, length: .036, rise: .2 }, { leaves: 8, length: .027, rise: .55 }, { leaves: 6, length: .017, rise: 1 }] };
const LEAF = { width: .38, thickness: .18, curl: .25 };
const ROSETTE_COLOURS = { base: 0x4c6338, tip: 0x7a4634, heart: 0x8fa462 };

const colour = hex => new THREE.Color(hex);
const GREEN_C = GREEN.map(colour), DRY_C = DRY.map(colour);
const gradient = (stops, s, out) => {
  const t = s * (stops.length - 1), k = Math.min(stops.length - 2, Math.floor(t));
  return out.copy(stops[k]).lerp(stops[k + 1], t - k);
};
const between = (next, [a, b]) => a + (b - a) * next();

function geometryFrom(pos, nrm, col, index, extra) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  for (const [name, values] of Object.entries(extra)) g.setAttribute(name, new THREE.Float32BufferAttribute(values, 1));
  g.setIndex(index);
  return g;
}

export function grassTuftGeometry(next) {
  const pos = [], nrm = [], col = [], sway = [], index = [];
  const up = new THREE.Vector3(0, 1, 0), c = new THREE.Color(), dryC = new THREE.Color();
  const blades = Math.round(between(next, TUFT.blades));
  for (let b = 0; b < blades; b++) {
    const a = next() * TAU, out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const root = out.clone().multiplyScalar(TUFT.rootRadius * Math.sqrt(next()));
    const h = TUFT_HEIGHT * between(next, TUFT.height), lean = between(next, TUFT.lean) * (.5 + root.length() / TUFT.rootRadius);
    const droop = between(next, TUFT.droop), wide = between(next, BLADE.width), phase = next() * TAU;
    const across = new THREE.Vector3(-out.z, 0, out.x).applyAxisAngle(up, (next() - .5) * TUFT.twist);
    const dry = next() < DRY_SHARE, dryness = dry ? .55 + .45 * next() : .25 * next();
    const normal = new THREE.Vector3().crossVectors(across, up).multiplyScalar(SOFT_NORMAL.blade)
      .addScaledVector(out, SOFT_NORMAL.out).addScaledVector(up, SOFT_NORMAL.up).normalize();
    const first = pos.length / 3;
    for (const s of BLADE.rows) {
      const centre = root.clone().addScaledVector(up, h * (s - droop * s * s * s)).addScaledVector(out, h * (lean * s ** 1.3 + droop * s * s));
      const w = wide * (1 - s) ** BLADE.taper + BLADE.tipWidth;
      for (const side of [-1, 1]) {
        const p = centre.clone().addScaledVector(across, side * w);
        pos.push(p.x, p.y, p.z); nrm.push(normal.x, normal.y, normal.z); sway.push(phase);
        gradient(GREEN_C, s, c).lerp(gradient(DRY_C, s, dryC), dryness);
        col.push(c.r, c.g, c.b);
      }
    }
    for (let r = 0; r < BLADE.rows.length - 1; r++) {
      const k = first + r * 2;
      index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  return geometryFrom(pos, nrm, col, index, { sway });
}

export function rosetteGeometry(next) {
  const pos = [], nrm = [], col = [], index = [];
  const base = colour(ROSETTE_COLOURS.base), tip = colour(ROSETTE_COLOURS.tip), heart = colour(ROSETTE_COLOURS.heart), c = new THREE.Color();
  ROSETTE.whorls.forEach((whorl, w) => {
    const offset = next() * TAU;
    for (let l = 0; l < whorl.leaves; l++) {
      const a = offset + l / whorl.leaves * TAU, dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), side = new THREE.Vector3(-dir.z, 0, dir.x);
      const len = whorl.length * (.85 + .3 * next()), rise = whorl.rise * (.8 + .4 * next());
      const first = pos.length / 3;
      for (const s of [0, .45, 1]) {
        const reach = len * s, centre = dir.clone().multiplyScalar(reach).setY(reach * rise + LEAF.curl * len * s * s * rise);
        const half = len * LEAF.width * Math.sin(Math.PI * Math.min(s, .999)) ** .7;
        const ridge = len * LEAF.thickness * (1 - s);
        for (const [k, lift] of [[-1, 0], [0, ridge], [1, 0]]) {
          const p = centre.clone().addScaledVector(side, k * half).setY(centre.y + lift);
          const n = new THREE.Vector3(-dir.x * rise, 1, -dir.z * rise).addScaledVector(side, k * .4).normalize();
          pos.push(p.x, p.y, p.z); nrm.push(n.x, n.y, n.z);
          c.copy(base).lerp(tip, s * s * s).lerp(heart, w / (ROSETTE.whorls.length - 1) * .6 * (1 - s));
          col.push(c.r, c.g, c.b);
        }
      }
      for (let r = 0; r < 2; r++) {
        const k = first + r * 3;
        index.push(k, k + 3, k + 1, k + 1, k + 3, k + 4, k + 1, k + 4, k + 2, k + 2, k + 4, k + 5);
      }
    }
  });
  return geometryFrom(pos, nrm, col, index, {});
}
