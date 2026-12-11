import * as THREE from 'three';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { skinMat, bellyMat, hornMat, SKIN_BACK_TINT, SKIN_BELLY_TINT } from './materials.js';
import { V, blob, sculpt, BODY_TILE } from './helpers.js';

/* ============================================================
   TORSO — one continuous sculpted body: chest, shoulders, waist,
   hips and all four legs are fused into a SINGLE implicit
   (metaball) surface, so skin flows from back over shoulder into
   leg with no seam, crease or outline at the joints — the way a
   horse's shoulder swells out of its barrel. Spine ridge, ribs and
   sternum are then sculpted onto that surface, and the back spines
   and belly plates ride on top of it. Wings and tail attach to the
   returned group.
   Returns { group, chest, belly } — the animation module needs `chest`
   for the breathing effect and `belly` (the belly plates) so they can
   swell with the same breath.
============================================================ */

// gaussian bump centred on c with spread s, for shaping the body profile
const bump = (t, c, s) => Math.exp(-((t - c) ** 2) / (2 * s * s));

/* ---- metaball body surface ----
   The field lives in a unit cube mapped onto a box of half-extent
   MC_HALF_EXTENT centred on MC_CENTER (torso-local space). A ball of
   design radius r is given strength (SUBTRACT + isolation)·r², so an
   isolated ball's surface lands at r; chains sample every ~0.35·r so
   neighbouring fields fuse the tube to that same radius. */
const MC_RESOLUTION = 128;
const MC_HALF_EXTENT = 2.5;
const MC_CENTER = V(0, 0, -0.5);
const BALL_SUBTRACT = 40;
const BALL_ISO = 80;                      // MarchingCubes default isolation level
// Field distances are normalised across the whole box, so ball strengths
// carry the box size: a chain ball of target radius rt spaced h apart, and
// an isolated ball of radius rm, both land their surface at that radius.
const NORM = 2 * MC_HALF_EXTENT;
const isolatedBallStrength = rm => (BALL_ISO + BALL_SUBTRACT) * (rm / NORM) ** 2;

/** Numerically solve each ball's strength on its chain: a point one target
 *  radius off ball i must sit exactly at the isolation level, counting every
 *  chain ball whose field reaches that far. The fused tube then follows the
 *  chain's radius profile instead of flattening to one middle radius. */
function calibrateChain(chain) {
  const n = chain.pts.length;
  const seg = chain.len / (n - 1);
  chain.strengths = [];
  for (let i = 0; i < n; i++) {
    const rt = chain.rads[i] / NORM;
    let lo = 0.001, hi = 400;
    for (let k = 0; k < 30; k++) {
      const s = (lo + hi) / 2;
      let f = 0;
      for (let j = 0; j < n; j++) {
        const a = (j - i) * seg / NORM;
        const v = s / (rt * rt + a * a) - BALL_SUBTRACT;
        if (v > 0) f += v;
      }
      if (f > BALL_ISO) hi = s; else lo = s;
    }
    chain.strengths.push((lo + hi) / 2);
  }
}

// pivot baked into the geometry so breathing scales around the planted feet
const FOOT_PIVOT = V(0, 1.3, 0.4);

// anatomy under the skin: spine ridge, ribs, chest and sternum swellings
const RIDGE_HEIGHT = 0.05, RIDGE_WIDTH = 0.14;   // spine ridge along the back
const RIB_SPACING = 0.7, RIB_DEPTH = 0.015;      // faint rib bands on the sides
const CHEST_MASS = 0.035, STERNUM_MASS = 0.05;  // muscle swelling amplitudes
const SCAPULA_HEIGHT = 0.09;    // shoulder-blade ridge over each shoulder
const SHOULDER_MASS = 0.045;    // flat slanted shoulder-muscle swell
const SPINE_DIP = 0.08, SPINE_RISE = 0.11;      // dip behind shoulders, rise over hips
const BELLY_TUCK = 0.1, CHEST_DEPTH = 0.05;     // underline: tucked belly, deep chest

/** Anatomy under the skin, in torso-local design coordinates. */
function bodyAnatomy(v) {
  let d = RIDGE_HEIGHT
    * Math.exp(-(v.x * v.x) / (RIDGE_WIDTH * RIDGE_WIDTH))
    * THREE.MathUtils.smoothstep(v.y, 0.15, 0.7);
  d += RIB_DEPTH
    * Math.pow(Math.max(0, Math.cos((v.z - 0.35) * Math.PI * 2 / RIB_SPACING)), 2)
    * THREE.MathUtils.smoothstep(Math.abs(v.x), 0.15, 0.5)
    * THREE.MathUtils.smoothstep(0.55 - v.y, 0, 0.7)
    * THREE.MathUtils.smoothstep(v.z + 1.2, 0, 1.0);          // fade out at the hips
  d += CHEST_MASS * Math.exp(-((Math.abs(v.x) - 0.55) ** 2 + (v.y + 0.35) ** 2 + (v.z - 0.75) ** 2) / (2 * 0.7 ** 2));
  // faint sternum column down the centre of the chest front so it reads
  // as a curved surface, not a flat panel
  d += STERNUM_MASS
    * Math.exp(-(v.x * v.x) / (2 * 0.35 ** 2))
    * Math.exp(-((v.y + 0.3) ** 2) / (2 * 0.8 ** 2))
    * Math.exp(-((v.z - 1.5) ** 2) / (2 * 0.7 ** 2));
  // shoulder-blade ridge: a bony line over the top of each shoulder
  d += SCAPULA_HEIGHT
    * Math.exp(-((Math.abs(v.x) - 0.5) ** 2) / (2 * 0.24 ** 2))
    * Math.exp(-((v.y - 1.2) ** 2) / (2 * 0.45 ** 2))
    * Math.exp(-((v.z - 0.75) ** 2) / (2 * 0.55 ** 2));
  // shoulder muscle: a flat swell slanting from the shoulder blade down and
  // forward toward the elbow, so the flank reads as one long muscle, not a ball
  d += SHOULDER_MASS * Math.exp(-((Math.abs(v.x) - 0.72) ** 2) / (2 * 0.28 ** 2)
    - ((v.y - 0.55 - 0.5 * (v.z - 0.8)) ** 2) / (2 * 0.42 ** 2)
    - ((v.z - 0.8) ** 2) / (2 * 0.55 ** 2));
  // spine line: slight dip behind the shoulder blades, rise over the hips
  d += THREE.MathUtils.smoothstep(v.y, 0.5, 1.1)
    * (SPINE_RISE * bump(v.z, -1.35, 0.4) - SPINE_DIP * bump(v.z, 0.7, 0.35));
  // underline: deep chest, tucked belly between the ribcage and hips
  d += THREE.MathUtils.smoothstep(-v.y, 0.0, 0.6)
    * (CHEST_DEPTH * bump(v.z, 0.85, 0.4) - BELLY_TUCK * bump(v.z, -0.25, 0.5));
  return d;
}

/* ---- body and leg shapes the metaballs are laid along ---- */

/* Cross-section shaping: the fused metaball tube is round, so after the
   surface is built every ring is reshaped to the ellipse these functions
   describe — a tall keel-like chest (h ≈ 1.45×w), a waist a third narrower
   than shoulders and hips, and hips that are wide but a smaller mass.
   The pair is tuned so the mean (w+h)/2 tracks the old round-tube radius,
   keeping the neck, wing and tail attachments where they were. */
const widthAt = t => 0.92 + 0.16 * bump(t, 0.22, 0.15) - 0.28 * bump(t, 0.5, 0.12)
  + 0.24 * bump(t, 0.74, 0.13);
const heightAt = t => 1.06 + 0.5 * bump(t, 0.22, 0.16) - 0.24 * bump(t, 0.5, 0.13)
  + 0.1 * bump(t, 0.74, 0.15);

// radius the metaball chains are calibrated to: the mean of the two
// ellipse semi-axis multipliers, so the tube fuses at the body's average size
const baseRadiusAt = t => {
  const radii = [0.36, 0.66, 0.98, 1.0, 0.72, 0.76, 0.6, 0.22];
  const f = t * (radii.length - 1);
  const i = Math.min(Math.floor(f), radii.length - 2);
  return THREE.MathUtils.lerp(radii[i], radii[i + 1], f - i);
};
const bodyRadiusAt = t => baseRadiusAt(t) * (widthAt(t) + heightAt(t)) / 2;

/** Target half-width and half-height of the body ellipse at parameter t. */
const semiAxesAt = t => {
  const b = baseRadiusAt(t);
  return { w: b * widthAt(t), h: b * heightAt(t) };
};

// ends converge inside the neck base and the first tail blob; the whole
// barrel is carried high so the belly clears the rock on long legs
const bodyCurve = new THREE.CatmullRomCurve3([
  V(0, 0.87, 1.5), V(0, 0.79, 1.25), V(0, 0.65, 0.8), V(0, 0.53, 0.2),
  V(0, 0.45, -0.5), V(0, 0.43, -1.3), V(0, 0.4, -2.0), V(0, 0.4, -2.55)
]);

/* ---- elliptical cross-section pass ----
   Pushes every vertex of the fused surface radially (in the xy plane about
   the body curve) so each ring matches the target ellipse instead of the
   round tube. Fades out at the neck and tail ends, and far from the body
   axis, so legs and shoulder masses keep their round fused forms. */
const curveSamples = bodyCurve.getPoints(400);   // z descending with t

function ellipseReshape(mesh) {
  const pos = mesh.geometry.attributes.position;
  const zMax = curveSamples[0].z, zMin = curveSamples[curveSamples.length - 1].z;
  const v = new THREE.Vector3(), P = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    // ring parameter from z: curve z is monotonic, so invert linearly
    const t = THREE.MathUtils.clamp((zMax - v.z) / (zMax - zMin), 0, 1);
    bodyCurve.getPoint(t, P);
    const dx = v.x - P.x, dy = v.y - P.y;
    const rho = Math.hypot(dx, dy);
    if (rho < 1e-6) continue;
    const { w, h } = semiAxesAt(t);
    // ellipse radius at this ring angle, from the semi-axes
    const R = w * h / Math.hypot(h * dx / rho, w * dy / rho);
    const endFade = THREE.MathUtils.smoothstep(t, 0.0, 0.05)
      * (1 - THREE.MathUtils.smoothstep(t, 0.85, 0.97));
    const axisFade = 1 - THREE.MathUtils.smoothstep(rho, bodyRadiusAt(t) * 1.8, bodyRadiusAt(t) * 2.9);
    const d = (R - rho) * endFade * axisFade;
    v.x += dx / rho * d; v.y += dy / rho * d;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
}

// legs grow out of the chest and hips with a visible joint zig-zag in the
// side view: front leg bends elbow-back then forearm-forward, hind leg bends
// knee-forward then shin-back to a raised hock. Thick at the root, slimmer
// through the lower leg, slightly thicker at wrist/ankle.
const FRONT_LEG = {
  curve: new THREE.CatmullRomCurve3([
    V(0.84, 0.88, 1.02),   // shoulder, tucked in so the mass slants into the ribcage
    V(0.92, 0.45, 0.76),   // upper arm sweeping back and down
    V(1.05, -0.12, 0.58),  // elbow pointing backward
    V(1.07, -0.68, 0.86),  // forearm coming back down and forward
    V(1.08, -1.02, 0.98),  // wrist, a touch thicker than the forearm
    V(1.08, -1.3, 1.02)    // ankle tucking into the foot
  ]),
  radii: [0.5, 0.44, 0.36, 0.26, 0.28, 0.17]   // muscular upper arm, slim shin
};
const HIND_LEG = {
  curve: new THREE.CatmullRomCurve3([
    V(0.76, 0.88, -1.4),   // hip
    V(0.82, 0.32, -1.08),  // thick thigh angling forward and down
    V(0.83, -0.22, -0.96), // knee, forward of the hip
    V(0.84, -0.78, -1.42), // shin angling back to a raised hock
    V(0.84, -1.3, -1.72)   // ankle tucking into the foot
  ]),
  radii: [0.66, 0.54, 0.34, 0.22, 0.15]   // heavy thigh, slim shin to the hock
};

// muscle masses that swell the barrel into shoulders and rump before the
// legs take over — isolated balls, so their radius reads directly
const MUSCLE_BALLS = [
  // shoulder muscle: a slanted chain hugging the ribcage, running from the
  // top of the back down and forward toward the elbow — not one round ball
  { p: V(0.58, 0.82, 0.68), r: 0.4 }, { p: V(0.68, 0.48, 0.76), r: 0.38 },
  { p: V(0.76, 0.12, 0.84), r: 0.34 }, { p: V(0.8, -0.15, 0.9), r: 0.32 },
  { p: V(0.7, 0.55, 1.05), r: 0.4 },
  { p: V(0.6, 0.53, -1.3), r: 0.56 }, { p: V(0.68, 0.12, -1.12), r: 0.46 },
  // bridge swells filling the valley between each shoulder and the chest
  // front, so the front leg grows out of the chest with no C-shaped crease
  { p: V(0.55, 0.8, 1.0), r: 0.38 }, { p: V(0.68, 0.5, 1.0), r: 0.36 }
];
// centred swell where the neck column meets the chest, so the throat
// flows out of the body instead of standing on it as a separate circle
const NECK_ROOT_BALLS = [
  { p: V(0, 1.25, 1.0), r: 0.5 },
  { p: V(0, 0.9, 1.2), r: 0.55 },  // fills the valley between neck root and shoulder swells
  { p: V(0, 0.65, 1.4), r: 0.55 }  // softens the mid-chest basin into one continuous swell
];

/** Sample a curve into evenly spaced balls carrying the chain's radius profile. */
function sampleChain(curve, radiusFn, spacing) {
  const len = curve.getLength();
  const n = Math.max(2, Math.round(len / spacing));
  const pts = [], rads = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push(curve.getPoint(t));
    rads.push(radiusFn(t));
  }
  return { pts, rads, len };
}

/** Linear interpolation through a list of control radii. */
const lerpRadii = (radii, t) => {
  const f = t * (radii.length - 1);
  const i = Math.min(Math.floor(f), radii.length - 2);
  return THREE.MathUtils.lerp(radii[i], radii[i + 1], f - i);
};

/** Lay one chain of metaballs into the field. Ball radii are sqrt(r·spacing)
 *  so fused neighbours hold the intended surface radius r. */
function addChainBalls(mc, chain, mirror) {
  for (const s of mirror ? [1, -1] : [1]) {
    for (let i = 0; i < chain.pts.length; i++) {
      const p = chain.pts[i];
      mc.addBall(
        (p.x * s) / (2 * MC_HALF_EXTENT) + 0.5,
        p.y / (2 * MC_HALF_EXTENT) + 0.5,
        (p.z - MC_CENTER.z) / (2 * MC_HALF_EXTENT) + 0.5,
        chain.strengths[i],
        BALL_SUBTRACT);
    }
  }
}

/* ---- chain-parameterised UVs: scales stay square-sized on every part ---- */

const CHAIN_TILE = BODY_TILE;   // world units per texture tile, matching bodyTube

export function buildTorso() {
  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0, 1.55, 0);

  /* ---- the fused body surface ---- */
  const mc = new MarchingCubes(MC_RESOLUTION, skinMat, false, false, 120000);
  const bodyChain = sampleChain(bodyCurve, bodyRadiusAt, 0.32);
  const frontChain = sampleChain(FRONT_LEG.curve, t => lerpRadii(FRONT_LEG.radii, t), 0.26);
  const hindChain = sampleChain(HIND_LEG.curve, t => lerpRadii(HIND_LEG.radii, t), 0.26);
  for (const c of [bodyChain, frontChain, hindChain]) calibrateChain(c);
  addChainBalls(mc, bodyChain, false);
  addChainBalls(mc, frontChain, true);
  addChainBalls(mc, hindChain, true);
  for (const s of [1, -1])
    for (const m of MUSCLE_BALLS)
      mc.addBall(
        (m.p.x * s) / (2 * MC_HALF_EXTENT) + 0.5,
        m.p.y / (2 * MC_HALF_EXTENT) + 0.5,
        (m.p.z - MC_CENTER.z) / (2 * MC_HALF_EXTENT) + 0.5,
        isolatedBallStrength(m.r), BALL_SUBTRACT);
  for (const m of NECK_ROOT_BALLS)
    mc.addBall(
      m.p.x / (2 * MC_HALF_EXTENT) + 0.5,
      m.p.y / (2 * MC_HALF_EXTENT) + 0.5,
      (m.p.z - MC_CENTER.z) / (2 * MC_HALF_EXTENT) + 0.5,
      isolatedBallStrength(m.r), BALL_SUBTRACT);
  mc.update();

  // unit-cube local coords → torso-local design coords
  const geo = mc.geometry;
  geo.scale(MC_HALF_EXTENT, MC_HALF_EXTENT, MC_HALF_EXTENT);
  geo.translate(MC_CENTER.x, MC_CENTER.y, MC_CENTER.z);
  ellipseReshape(mc);
  sculpt(mc, bodyAnatomy);

  /* ---- planar scale UVs and countershade, painted on the drawn vertices ---- */
  const drawn = mc.count;
  const pos = geo.attributes.position;
  const uvs = new Float32Array(drawn * 2), colors = new Float32Array(drawn * 3);
  const tint = new THREE.Color();
  const v = new THREE.Vector3();
  for (let i = 0; i < drawn; i++) {
    v.fromBufferAttribute(pos, i);
    // one continuous oblique planar projection over the whole fused body:
    // no torso/leg texture seam anywhere, and both uv axes span the body's
    // width and height so scales stay even-sized on barrel and legs alike
    uvs[i * 2] = (v.x + v.z) / CHAIN_TILE;
    uvs[i * 2 + 1] = (v.y + 0.5 * v.z) / CHAIN_TILE;
    // countershade by height over the body: pale underneath, dark over the
    // spine. Height bands (not a direction blend) keep the flank free of
    // any circular tint boundary.
    const tUp = THREE.MathUtils.smoothstep(v.y, -0.9, 0.7);
    tint.copy(SKIN_BELLY_TINT).lerp(SKIN_BACK_TINT, tUp);
    colors[i * 3] = tint.r; colors[i * 3 + 1] = tint.g; colors[i * 3 + 2] = tint.b;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  // pivot at the feet so breathing swells the barrel without sliding the
  // feet; the mesh position cancels the geometry shift so the body still
  // sits exactly where the neck, wings and tail expect it
  geo.translate(FOOT_PIVOT.x, FOOT_PIVOT.y, FOOT_PIVOT.z);
  mc.position.set(-FOOT_PIVOT.x, -FOOT_PIVOT.y, -FOOT_PIVOT.z);
  geo.computeBoundingSphere();
  mc.castShadow = true; mc.receiveShadow = true;
  bodyGroup.add(mc);

  /* ---- back spines riding the top of the body ---- */
  const right = new THREE.Vector3(1, 0, 0);
  const tangent = new THREE.Vector3(), up = new THREE.Vector3();
  const SPINE_COUNT = 14;
  for (let i = 0; i < SPINE_COUNT; i++) {
    const u = i / (SPINE_COUNT - 1), t = 0.12 + u * 0.76;
    const P = bodyCurve.getPoint(t);
    bodyCurve.getTangent(t, tangent);
    up.crossVectors(right, tangent).normalize();
    const r = semiAxesAt(t).h - 0.06;   // sunk a touch: the fused surface is smoother than the old ribbed tube
    const s = new THREE.Mesh(
      new THREE.ConeGeometry(0.115 - u * 0.055, 0.5 - u * 0.24, 6), hornMat);
    s.position.set(P.x, P.y + up.y * r, P.z + up.z * r);
    s.rotation.x = -0.4;
    s.castShadow = true;
    bodyGroup.add(s);
  }

  /* ---- overlapping belly plates, chest to tail ---- */
  const bellyPlates = [];
  for (let i = 0; i < 8; i++) {
    const u = i / 7, t = 0.15 + u * 0.7;
    const P = bodyCurve.getPoint(t);
    // plates sit half-sunk in the fused belly so they lie flat instead of
    // hanging as coins; long in z so they overlap like shingles
    const drop = semiAxesAt(t).h - 0.03;
    const p = blob(0.2, 1.9 - u * 0.45, 0.25, 1.1 - u * 0.2, bellyMat);
    p.position.set(P.x, P.y - drop, P.z);
    bodyGroup.add(p);
    bellyPlates.push(p);
  }

  return { group: bodyGroup, chest: mc, belly: bellyPlates };
}