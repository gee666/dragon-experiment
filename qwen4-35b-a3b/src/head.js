import * as THREE from 'three';
import { V, blob, taperedTube, bodyTube, tintByHeight, BODY_TILE } from './helpers.js';
import { membraneMat, SKIN_BELLY_TINT, SKIN_BACK_TINT } from './materials.js';

/* ============================================================
   HEAD — angular predator skull: flat-topped wedge snout,
   deep-set slit-pupil eyes, interlocking fangs, ridged ivory
   horns and leathery frill fans.
   Returns { group, jawGroup, mouthEmitter, lids }
============================================================ */

/* --- head detail helpers --- */
function roughen(geo, amp, freq) {
  const p = geo.attributes.position, n = geo.attributes.normal;
  const v = new THREE.Vector3(), nv = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); nv.fromBufferAttribute(n, i);
    const d = amp * (Math.sin(v.x * freq + 1.3) * Math.sin(v.y * freq * 1.31 + 2.1) * Math.sin(v.z * freq * 0.87 + 0.7)
      + 0.5 * Math.sin(v.x * freq * 2.7) * Math.sin(v.y * freq * 2.3 + 0.4) * Math.sin(v.z * freq * 2.9 + 1.9));
    v.addScaledVector(nv, d);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
}
function headBlob(r, sx, sy, sz, mat, rough = 0) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 22), mat);
  tintByHeight(m.geometry);
  if (rough) roughen(m.geometry, rough, 5.5);
  m.scale.set(sx, sy, sz);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

/* ---- one-piece skull surface ----
   Cross-section keys along the snout axis (z): z, centerY, half-width,
   top half-height, bottom half-height, superellipse flatness. The whole
   head is lofted through these, so brow, sockets, cheekbones and the
   nasal ridge are shapes IN this one surface, not pieces stuck on it. */
const SKULL_KEYS = [
  [-0.62, 0.04, 0.04, 0.05, 0.05, 2.0],
  [-0.46, 0.04, 0.235, 0.235, 0.195, 2.4],
  [-0.20, 0.02, 0.30, 0.27, 0.24, 2.6],
  [0.10, 0.00, 0.285, 0.235, 0.21, 2.8],
  [0.40, -0.02, 0.255, 0.195, 0.175, 3.0],
  [0.70, -0.04, 0.215, 0.155, 0.14, 3.2],
  [0.95, -0.05, 0.17, 0.125, 0.12, 3.4],
  [1.10, -0.06, 0.145, 0.105, 0.105, 4.0],
  [1.17, -0.06, 0.115, 0.088, 0.09, 3.6],
  [1.22, -0.06, 0.06, 0.05, 0.055, 3.0]
];
const SKULL_Z0 = SKULL_KEYS[0][0], SKULL_Z1 = SKULL_KEYS.at(-1)[0];

/** Piecewise smooth interpolation across the SKULL_KEYS columns. */
function skullAt(z, col) {
  const K = SKULL_KEYS;
  if (z <= K[0][0]) return K[0][col];
  for (let i = 0; i < K.length - 1; i++) {
    if (z <= K[i + 1][0]) {
      const t = (z - K[i][0]) / (K[i + 1][0] - K[i][0]);
      return THREE.MathUtils.lerp(K[i][col], K[i + 1][col], t * t * (3 - 2 * t));
    }
  }
  return K.at(-1)[col];
}

const angFall = (deg, c, s) => { const d = ((deg - c + 540) % 360) - 180; return Math.exp(-(d * d) / (s * s)); };
const zFall = (z, c, w) => Math.exp(-((z - c) * (z - c)) / (w * w));

/** Anatomical relief sculpted into the skull rings, in radial units.
 *  Angle in degrees on the right half: 0 = side, 90 = top crown,
 *  180 = belly. Mirrored left/right via deg. */
function skullRelief(a, z) {
  const deg = Math.cos(a) >= 0 ? THREE.MathUtils.radToDeg(a) : -THREE.MathUtils.radToDeg(a);
  const ad = Math.abs(deg);
  let d = 0;
  // heavy brow ridge flowing forward into paired ridges along the snout
  const browAmp = 0.085 * THREE.MathUtils.smoothstep(z, -0.08, 0.14)
    * (1 - 0.5 * THREE.MathUtils.smoothstep(z, 0.55, 0.95))
    * (1 - THREE.MathUtils.smoothstep(z, 0.98, 1.14));
  const browC = 50 + 13 * THREE.MathUtils.smoothstep(z, 0.25, 0.8);
  d += browAmp * angFall(ad, browC, 17);
  // deep eye socket under the overhanging brow
  d -= 0.07 * angFall(ad, 44, 16) * zFall(z, 0.36, 0.16);
  // bony lower-lid rim below the socket
  d += 0.014 * angFall(ad, 25, 11) * zFall(z, 0.36, 0.15);
  // cheekbone swelling behind the eye, into the jaw hinge
  d += 0.03 * angFall(ad, 82, 26) * zFall(z, 0.02, 0.3);
  // nasal ridge down the bridge of the snout
  const nasalWin = THREE.MathUtils.smoothstep(z, 0.15, 0.35) * (1 - THREE.MathUtils.smoothstep(z, 1.0, 1.15));
  d += (0.022 - 0.013 * THREE.MathUtils.smoothstep(z, 0.5, 1.05)) * angFall(ad, 90, 18) * nasalWin;
  // nostril hollows near the tip
  d -= 0.013 * angFall(ad, 56, 13) * zFall(z, 1.0, 0.07);
  // lip crease along the lower flank where the jaws meet
  const lipWin = THREE.MathUtils.smoothstep(z, -0.25, -0.05) * (1 - THREE.MathUtils.smoothstep(z, 0.95, 1.12));
  d -= 0.01 * angFall(ad, 143, 15) * lipWin;
  // weathered bony studs stepping along the top of the skull and snout
  const topWin = THREE.MathUtils.smoothstep(z, -0.52, -0.38) * (1 - THREE.MathUtils.smoothstep(z, 0.88, 1.04));
  const studRow = Math.pow(Math.max(0, Math.sin(z * 26 + 0.6)), 4);
  d += 0.024 * studRow * angFall(ad, 90, 27) * topWin;
  // short worn ridges across the cheek
  const cheekWin = THREE.MathUtils.smoothstep(z, -0.28, -0.12) * (1 - THREE.MathUtils.smoothstep(z, 0.2, 0.36));
  d += 0.018 * Math.pow(Math.max(0, Math.sin(z * 19 + 2.1)), 3) * angFall(ad, 118, 24) * cheekWin;
  return d;
}

/** The single continuous skull mesh: lofted rings with sculpted relief,
 *  capped at both ends, cylindrical UVs (denser scales on the flanks). */
function buildSkullMesh() {
  const zSeg = 56, aSeg = 30;
  const positions = [], uvs = [], colors = [], indices = [];
  const tint = new THREE.Color(), avgR = 0.22;
  for (let i = 0; i <= zSeg; i++) {
    const z = THREE.MathUtils.lerp(SKULL_Z0, SKULL_Z1, i / zSeg);
    const w = skullAt(z, 2), cy = skullAt(z, 1), hT = skullAt(z, 3), hB = skullAt(z, 4), n = skullAt(z, 5);
    for (let j = 0; j <= aSeg; j++) {
      const a = j / aSeg * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), e = 2 / n;
      let x = w * Math.sign(ca) * Math.abs(ca) ** e;
      let y = cy + (sa >= 0 ? hT : hB) * Math.sign(sa) * Math.abs(sa) ** e;
      const rel = skullRelief(a, z), rl = Math.max(Math.hypot(x, y - cy), 1e-6);
      x += x / rl * rel; y += (y - cy) / rl * rel;
      positions.push(x, y, z);
      uvs.push(j / aSeg * (Math.PI * 2 * avgR / BODY_TILE) * (1 + 0.35 * Math.abs(ca)),
        (z - SKULL_Z0) * 1.2 / BODY_TILE);
      tint.copy(SKIN_BELLY_TINT).lerp(SKIN_BACK_TINT, THREE.MathUtils.smoothstep(sa, -0.5, 0.65));
      colors.push(tint.r, tint.g, tint.b);
    }
  }
  for (let i = 0; i < zSeg; i++)
    for (let j = 0; j < aSeg; j++) {
      const a = i * (aSeg + 1) + j, b = a + aSeg + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  // cap fans at the tiny end rings, centre nudged along z to dome them
  for (const [ringIdx, zc, dz, flip] of [[0, SKULL_Z0, -0.03, true], [zSeg, SKULL_Z1, 0.03, false]]) {
    const center = positions.length / 3;
    positions.push(0, skullAt(zc, 1), zc + dz);
    uvs.push(0.5, (zc - SKULL_Z0) * 1.2 / BODY_TILE);
    tint.copy(SKIN_BELLY_TINT).lerp(SKIN_BACK_TINT, 0.5);
    colors.push(tint.r, tint.g, tint.b);
    for (let j = 0; j < aSeg; j++) {
      const a = ringIdx * (aSeg + 1) + j;
      if (flip) indices.push(center, a + 1, a); else indices.push(center, a, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, headSkinMat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

function makeHeadSkinTextures() {
  const S = 1024, rows = 44, cols = 44, rw = S / cols, rh = S / rows;
  const col = document.createElement('canvas'); col.width = col.height = S;
  const bmp = document.createElement('canvas'); bmp.width = bmp.height = S;
  const rgh = document.createElement('canvas'); rgh.width = rgh.height = S;
  const c = col.getContext('2d'), b = bmp.getContext('2d'), r = rgh.getContext('2d');
  c.fillStyle = '#8a3324'; c.fillRect(0, 0, S, S);   // same palette family as the body
  b.fillStyle = '#7d7d7d'; b.fillRect(0, 0, S, S);
  r.fillStyle = '#b2b2b2'; r.fillRect(0, 0, S, S);
  for (let y = 0; y < rows; y++) {
    for (let x = -1; x <= cols; x++) {
      const px = x * rw + (y % 2 ? rw / 2 : 0) + (Math.sin(x * 7.3 + y * 3.1) * 0.5 + 0.5) * rw * 0.3;
      const py = y * rh + (Math.sin(x * 2.7 + y * 9.7) * 0.5 + 0.5) * rh * 0.3;
      const j = Math.sin(x * 12.9898 + y * 78.233) * 0.5 + 0.5;
      const light = 0.72 + j * 0.55;
      const g1 = c.createRadialGradient(px, py - rh * 0.25, 1, px, py, rw * 0.75);
      g1.addColorStop(0, `rgb(${Math.min(190 * light, 255) | 0},${Math.min(92 * light, 255) | 0},${(60 * light) | 0})`);
      g1.addColorStop(0.6, `rgb(${(146 * light) | 0},${(60 * light) | 0},${(42 * light) | 0})`);
      g1.addColorStop(1, `rgb(${(84 * light) | 0},${(30 * light) | 0},${(22 * light) | 0})`);
      c.fillStyle = g1;
      c.beginPath(); c.ellipse(px, py, rw * 0.6, rh * 0.7, j * 0.6, 0, Math.PI * 2); c.fill();
      const bg = b.createRadialGradient(px, py - rh * 0.25, 1, px, py, rw * 0.75);
      bg.addColorStop(0, 'rgba(242,242,242,.95)');
      bg.addColorStop(0.62, 'rgba(160,160,160,.9)');
      bg.addColorStop(1, 'rgba(58,58,58,.9)');
      b.fillStyle = bg;
      b.beginPath(); b.ellipse(px, py, rw * 0.6, rh * 0.7, j * 0.6, 0, Math.PI * 2); b.fill();
      const rg = r.createRadialGradient(px, py, 1, px, py, rw * 0.7);
      rg.addColorStop(0, 'rgba(105,105,105,.9)');
      rg.addColorStop(1, 'rgba(196,196,196,.9)');
      r.fillStyle = rg;
      r.beginPath(); r.ellipse(px, py, rw * 0.6, rh * 0.7, j * 0.6, 0, Math.PI * 2); r.fill();
    }
  }
  // fine cracks between scale clusters
  c.lineWidth = 1.1; c.strokeStyle = 'rgba(22,7,4,.4)';
  b.lineWidth = 1.4; b.strokeStyle = 'rgba(50,50,50,.55)';
  for (let i = 0; i < 120; i++) {
    let x = Math.random() * S, y = Math.random() * S;
    c.beginPath(); b.beginPath(); c.moveTo(x, y); b.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += (Math.random() - 0.5) * 46; y += (Math.random() - 0.5) * 46; c.lineTo(x, y); b.lineTo(x, y); }
    c.stroke(); b.stroke();
  }
  // mottled pigmentation
  for (let i = 0; i < 500; i++) {
    const x = Math.random() * S, y = Math.random() * S, r = 1 + Math.random() * 7;
    c.fillStyle = `rgba(28,8,5,${0.04 + Math.random() * 0.09})`;
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  }
  // derive a normal map from the bump canvas (sobel)
  const nrm = document.createElement('canvas'); nrm.width = nrm.height = S;
  const nc = nrm.getContext('2d');
  const src = b.getImageData(0, 0, S, S).data;
  const out = nc.createImageData(S, S);
  const hAt = (x, y) => src[((((y + S) % S) * S + ((x + S) % S)) * 4)] / 255;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (hAt(x + 1, y) - hAt(x - 1, y)) * 2.2, dy = (hAt(x, y + 1) - hAt(x, y - 1)) * 2.2;
    const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
    const i = (y * S + x) * 4;
    out.data[i] = (-dx * inv * 0.5 + 0.5) * 255;
    out.data[i + 1] = (-dy * inv * 0.5 + 0.5) * 255;
    out.data[i + 2] = inv * 255;
    out.data[i + 3] = 255;
  }
  nc.putImageData(out, 0, 0);
  const map = new THREE.CanvasTexture(col);
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const nmap = new THREE.CanvasTexture(nrm);
  nmap.wrapS = nmap.wrapT = THREE.RepeatWrapping; nmap.anisotropy = 8;
  const roughnessMap = new THREE.CanvasTexture(rgh);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  return { map, nmap, roughnessMap };
}

const headSkinTex = makeHeadSkinTextures();
headSkinTex.map.repeat.set(2.5, 2.5); headSkinTex.nmap.repeat.set(2.5, 2.5);
headSkinTex.roughnessMap.repeat.set(2.5, 2.5);

/* ---- head-only materials ---- */
const headSkinMat = new THREE.MeshStandardMaterial({
  map: headSkinTex.map, normalMap: headSkinTex.nmap, roughnessMap: headSkinTex.roughnessMap,
  normalScale: new THREE.Vector2(1.15, 1.15),
  roughness: 1.0, metalness: 0.05, vertexColors: true,
  color: 0xffe2d2, side: THREE.DoubleSide   // a touch warmer than the body
});
const pitMat = new THREE.MeshStandardMaterial({ color: 0x240b07, roughness: 0.72 });          // dark pigment (lip seam, sockets, nostrils)
const gumMat = new THREE.MeshStandardMaterial({ color: 0x5e1f16, roughness: 0.45 });          // gums
const irisMat = new THREE.MeshStandardMaterial({ color: 0xd08a14, emissive: 0xc06a00, emissiveIntensity: 0.85, roughness: 0.15, metalness: 0.1 });
const glintMat = new THREE.MeshBasicMaterial({ color: 0xfff4dc });   // wet catchlight on the cornea
const corneaMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.03, transparent: true,
  opacity: 0.18, clearcoat: 1, clearcoatRoughness: 0.03, depthWrite: false });
const toothMat = new THREE.MeshStandardMaterial({ color: 0xeccf96, roughness: 0.42, metalness: 0.0, vertexColors: true }); // warm aged ivory
const mouthMat = new THREE.MeshStandardMaterial({ color: 0x4a0f0a, roughness: 0.6 });
const tongueMat = new THREE.MeshStandardMaterial({ color: 0x8a3c30, roughness: 0.45 });
const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0a0500, roughness: 0.08, metalness: 0.2 });
// horns: warm ivory at the base darkening toward the tip (vertex colours)
const hornBoneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.05, side: THREE.DoubleSide });
const HORN_BASE = new THREE.Color(0xe0a878), HORN_TIP = new THREE.Color(0x241a12);
const TOOTH_TIP = new THREE.Color(0xc9863c);   // warm amber — slightly translucent fang tips

// eyelid rest angles: open tilts the lid cap back over the brow, closed
// swings it down over the eye for a blink
export const LID_OPEN = -0.95, LID_CLOSED = 0.5;

/** Paint horn-base→tip gradient onto a geometry between local y lo..hi. */
function paintHornGradient(geo, lo, hi) {
  const p = geo.attributes.position, colors = [], c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const t = THREE.MathUtils.clamp((p.getY(i) - lo) / (hi - lo), 0, 1);
    c.copy(HORN_BASE).lerp(HORN_TIP, Math.pow(t, 1.15));
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geo;
}

/** Ridged tapered horn sweeping along a curve, ivory→dark gradient. */
function horn(points, radii, opts = {}) {
  const mesh = taperedTube(points, radii, hornBoneMat,
    { segments: opts.segments ?? 16, radial: 8, ridge: opts.ridge ?? 0.12,
      ridgeFreq: opts.ridgeFreq ?? 30, twist: opts.twist ?? 0 });
  const geo = mesh.geometry;
  geo.computeBoundingBox();
  paintHornGradient(geo, geo.boundingBox.min.y, geo.boundingBox.max.y);
  return mesh;
}

/** Small cone spike with the same ivory→dark gradient. */
function hornSpike(r, h) {
  const geo = new THREE.ConeGeometry(r, h, 6);
  paintHornGradient(geo, -h / 2, h / 2);
  const m = new THREE.Mesh(geo, hornBoneMat);
  m.castShadow = true;
  return m;
}

/** Curved fang: tapered tube bent toward -z, pointing -y (down) or +y (up). */
function fang(len, r, up = false) {
  const s = up ? 1 : -1;
  return taperedTube(
    [V(0, 0, 0), V(0, s * len * 0.5, -len * 0.07), V(0, s * len, -len * 0.18)],
    [r, r * 0.5, 0.002], toothMat, { segments: 8, radial: 6, tipTint: TOOTH_TIP });
}

/** Leathery fan of membrane in the local XY plane, opening toward +x. */
function frillFan(len, spread) {
  const rings = 5, segs = 16;
  const pos = [], uvs = [], idx = [];
  for (let i = 0; i <= rings; i++) {
    const rr = len * i / rings;
    for (let j = 0; j <= segs; j++) {
      const a = -spread / 2 + spread * j / segs;
      const r = rr * (1 + 0.05 * Math.sin(j / segs * Math.PI * 5));   // scalloped outer edge
      pos.push(Math.cos(a) * r, Math.sin(a) * r, -0.22 * len * Math.pow(i / rings, 1.5) * Math.cos(a * 0.9));
      uvs.push(i / rings, j / segs);
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
    const a = i * (segs + 1) + j, b = a + segs + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, headMembraneMat);
  m.castShadow = true;
  return m;
}

/* Head frill membrane: same leathery look as the wings, less glow. */
const headMembraneMat = membraneMat.clone();
headMembraneMat.emissiveIntensity = 0.22;
headMembraneMat.side = THREE.DoubleSide;

export function buildHead() {
  const headGroup = new THREE.Group();
  const lids = [];

  /* --- skull + snout: ONE continuous sculpted surface --- */
  headGroup.add(buildSkullMesh());

  /* The snout bridge, scale plates and nose tip are now shapes sculpted
     into the skull surface (skullRelief), so no extra pieces here. */

  /* --- eyes: set into the sculpted sockets under the brow ridge --- */
  for (const s of [1, -1]) {
    const eyePos = V(s * 0.183, 0.105, 0.36);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.062, 22, 16), irisMat);
    eye.scale.set(1.25, 0.78, 0.95);   // almond: wide along the snout, squashed tall
    eye.position.copy(eyePos);
    eye.rotation.y = s * 0.5;
    headGroup.add(eye);
    // thin slit pupil: narrow vertically-stretched line down the iris
    const dir = V(Math.sin(s * 0.5), 0, Math.cos(s * 0.5));
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), pupilMat);
    pupil.scale.set(0.24, 1.3, 0.6);
    pupil.position.copy(eyePos).addScaledVector(dir, 0.04);
    pupil.rotation.y = s * 0.5;
    headGroup.add(pupil);
    // wet cornea catching the light
    const cornea = new THREE.Mesh(new THREE.SphereGeometry(0.064, 18, 12), corneaMat);
    cornea.position.copy(eyePos);
    headGroup.add(cornea);
    // wet catchlight glinting off the upper corner of the eye
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), glintMat);
    glint.position.copy(eyePos).add(V(s * 0.03, 0.01, 0.052));
    headGroup.add(glint);
    // thin skin lid cap hinged at the eye centre, swung back while open
    const lid = new THREE.Mesh(
      new THREE.SphereGeometry(0.082, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), headSkinMat);
    lid.position.copy(eyePos);
    lid.rotation.x = LID_OPEN;
    headGroup.add(lid);
    lids.push(lid);
    // small forward-swept horn growing out of the brow ridge
    const browHorn = hornSpike(0.03, 0.12);
    browHorn.position.set(s * 0.21, 0.22, 0.36);
    browHorn.rotation.set(0.65, 0, s * -0.55);
    headGroup.add(browHorn);
  }

  /* --- nostrils and cheek spikes (cheekbone and lip line are sculpted
     into the skull surface now) --- */
  for (const s of [1, -1]) {
    // nostril: recessed slit sitting in the sculpted nostril hollow
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), pitMat);
    nostril.scale.set(1.1, 0.5, 1.9);
    nostril.position.set(s * 0.1, 0.045, 1.0);
    nostril.rotation.y = s * -0.45;
    headGroup.add(nostril);
    // cheek spikes sweeping back past the jaw hinge
    for (let i = 0; i < 2; i++) {
      const cs = hornSpike(0.036 - i * 0.008, 0.2 - i * 0.05);
      cs.position.set(s * (0.18 + i * 0.02), -0.05 - i * 0.08, -0.12 - i * 0.06);
      cs.rotation.set(-2.6 + i * 0.25, 0, s * 0.8);
      headGroup.add(cs);
    }
  }

  /* --- crown crest: midline spikes stepping down the skull --- */
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    const c = hornSpike(0.03 - t * 0.008, 0.16 - Math.abs(t - 0.4) * 0.1);
    c.position.set(0, 0.235 + t * 0.045, 0.2 - t * 0.62);
    c.rotation.x = -0.5 + t * 0.3;
    headGroup.add(c);
  }

  /* --- mouth interior (so the open jaw isn't hollow) --- */
  const mouthCavity = blob(0.17, 0.9, 0.5, 1.8, mouthMat);
  mouthCavity.position.set(0, -0.09, 0.42);
  headGroup.add(mouthCavity);

  /* --- upper teeth: gum line, interlocking fang row, front canines --- */
  const snoutHalfW = t => 0.26 - 0.12 * t;
  const snoutY = t => 0.02 - 0.08 * t;
  for (const s of [1, -1]) {
    const gum = taperedTube(
      [V(s * 0.1, -0.07, 0.95), V(s * 0.15, -0.075, 0.6), V(s * 0.19, -0.045, 0.28), V(s * 0.2, 0.0, 0.08)],
      [0.017, 0.022, 0.022, 0.016], gumMat, { segments: 10, radial: 6 });
    headGroup.add(gum);
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const tooth = fang(0.08 + 0.065 * t + (i % 2) * 0.03, 0.018 + 0.009 * t);
      tooth.position.set(s * snoutHalfW(t) * 0.74, snoutY(t) - snoutHalfW(t) * 0.38, 0.12 + 0.9 * t);
      tooth.rotation.set(-0.15, 0, s * 0.08);
      tooth.castShadow = true;
      headGroup.add(tooth);
    }
    // long front canine hanging between the lower tusks
    const canine = fang(0.24, 0.032);
    canine.position.set(s * 0.1, -0.08, 1.0);
    canine.rotation.set(-0.22, 0, s * 0.1);
    canine.castShadow = true;
    headGroup.add(canine);
    // small inner palate teeth toward the midline
    for (let i = 0; i < 3; i++) {
      const t = i / 2;
      const tooth = fang(0.055 + t * 0.02, 0.014);
      tooth.position.set(s * (0.05 + t * 0.03), -0.03 - t * 0.02, 0.4 + t * 0.32);
      tooth.rotation.x = 0.15;
      headGroup.add(tooth);
    }
  }

  /* --- lower jaw: hinged, bony, strong angular ramus --- */
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -0.08, 0.08);
  headGroup.add(jawGroup);

  const jawBone = bodyTube(
    [V(0, -0.03, -0.1), V(0, -0.1, 0.25), V(0, -0.13, 0.6), V(0, -0.11, 0.9)],
    [0.23, 0.16, 0.115, 0.085], headSkinMat, {
      segments: 22, radial: 14,
      widthAt: () => 1.12,
      heightAt: () => 0.9,
      bellyDir: V(0, -1, 0)
    });
  jawGroup.add(jawBone);

  for (const s of [1, -1]) {
    // adductor muscle mass filling the cheek above the jaw hinge
    const muscle = headBlob(0.09, 0.55, 0.9, 1.4, headSkinMat, 0.006);
    muscle.position.set(s * 0.145, 0.03, -0.02);
    muscle.rotation.z = s * -0.2;
    jawGroup.add(muscle);
    // angular ramus rising back under the eye — the strong jaw corner
    const ramus = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.24, 6), headSkinMat);
    tintByHeight(ramus.geometry);
    ramus.scale.z = 0.7;
    ramus.position.set(s * 0.13, 0.05, -0.06);
    ramus.rotation.set(-0.55, 0, s * 0.35);
    ramus.castShadow = true;
    jawGroup.add(ramus);
    // lower lip seam hugging the tooth line
    const lip = taperedTube(
      [V(s * 0.05, -0.06, 0.86), V(s * 0.1, -0.055, 0.58), V(s * 0.145, -0.04, 0.28), V(s * 0.14, 0.01, 0.0)],
      [0.01, 0.013, 0.014, 0.01], pitMat, { segments: 10, radial: 6 });
    jawGroup.add(lip);
    // lower gum line just inside the lip
    const gum = taperedTube(
      [V(s * 0.05, -0.03, 0.82), V(s * 0.09, -0.035, 0.55), V(s * 0.125, -0.02, 0.26), V(s * 0.12, 0.03, 0.02)],
      [0.014, 0.018, 0.019, 0.014], gumMat, { segments: 8, radial: 6 });
    jawGroup.add(gum);
  }

  // lower teeth rising to interlock with the upper row
  for (const s of [1, -1]) {
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      const w = (0.16 - 0.08 * t) * 1.12;
      const tooth = fang(0.06 + 0.055 * t + (i % 2) * 0.025, 0.016 + 0.008 * t, true);
      tooth.position.set(s * w * 0.62, -0.03 + 0.03 * t, 0.1 + 0.76 * t);
      tooth.rotation.set(0.12, 0, s * -0.08);
      tooth.castShadow = true;
      jawGroup.add(tooth);
    }
    // long front tusk reaching past the upper lip line
    const tusk = fang(0.16, 0.028, true);
    tusk.position.set(s * 0.075, -0.02, 0.84);
    tusk.rotation.set(0.18, 0, s * 0.08);
    tusk.castShadow = true;
    jawGroup.add(tusk);
  }

  const tongue = headBlob(0.075, 0.85, 0.3, 2.4, tongueMat, 0.008);
  tongue.position.set(0, -0.055, 0.4);
  jawGroup.add(tongue);
  const tongueGroove = headBlob(0.016, 0.6, 0.35, 6.5, pitMat);
  tongueGroove.position.set(0, -0.03, 0.42);
  jawGroup.add(tongueGroove);
  for (const s of [1, -1]) {
    const fork = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.08, 6), tongueMat);
    fork.position.set(s * 0.022, -0.05, 0.6);
    fork.rotation.set(Math.PI / 2 - 0.4, 0, s * 0.35);
    jawGroup.add(fork);
  }

  // chin beard — rides with the jaw
  for (const s of [0, 1, -1]) {
    const bs = hornSpike(0.026, 0.17);
    bs.position.set(s * 0.06, -0.19, 0.62);
    bs.rotation.x = -2.8;
    bs.rotation.z = s * 0.15;
    jawGroup.add(bs);
  }

  /* --- horns: thick ridged sweeps + secondary horns --- */
  for (const s of [1, -1]) {
    const mainHorn = horn(
      [V(0, 0, 0), V(0.05, 0.3, -0.12), V(0.13, 0.58, -0.42), V(0.2, 0.74, -0.88)],
      [0.085, 0.066, 0.04, 0.008], { ridge: 0.22, ridgeFreq: 46, twist: 0.9, segments: 22 });
    mainHorn.position.set(s * 0.19, 0.24, -0.12);
    mainHorn.rotation.set(-0.5, s * -0.15, s * -0.42);
    headGroup.add(mainHorn);

    const horn2 = horn(
      [V(0, 0, 0), V(0, 0.18, -0.1), V(0, 0.3, -0.28)],
      [0.05, 0.03, 0.006], { ridge: 0.17, ridgeFreq: 30, twist: 0.7, segments: 12 });
    horn2.position.set(s * 0.28, 0.14, -0.28);
    horn2.rotation.set(-0.75, 0, s * -0.6);
    headGroup.add(horn2);

    /* --- frill: leathery fan with bony support ribs behind the jaw hinge --- */
    const frill = new THREE.Group();
    const fan = frillFan(0.58, 2.3);
    frill.add(fan);
    for (const a of [-0.85, -0.28, 0.28, 0.85]) {   // radial support ribs
      const rib = horn(
        [V(0.06, 0, -0.02),
         V(Math.cos(a) * 0.27, Math.sin(a) * 0.27, -0.06),
         V(Math.cos(a) * 0.52, Math.sin(a) * 0.52, -0.13)],
        [0.016, 0.01, 0.004], { ridge: 0.06, segments: 8 });
      frill.add(rib);
    }
    frill.position.set(s * 0.31, 0.1, -0.16);
    frill.rotation.set(-0.12, s === 1 ? 0.95 : Math.PI - 0.95, 0.55);
    headGroup.add(frill);
  }

  /* --- fire breath emitter (attached at the mouth) --- */
  const mouthEmitter = new THREE.Object3D();
  mouthEmitter.position.set(0, -0.12, 1.16);
  headGroup.add(mouthEmitter);

  return { group: headGroup, jawGroup, mouthEmitter, lids };
}