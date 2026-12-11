import * as THREE from 'three';

/* ============================================================
   Shared procedural textures + body materials
   (head-specific materials live in head.js)
============================================================ */

/** Soft radial gradient sprite texture, used for the sun, fire and smoke. */
export function radialTexture(inner, outer, soft = 0.35) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 128 * soft * 0.15, 64, 64, 64);
  grad.addColorStop(0, inner); grad.addColorStop(0.45, outer); grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Derive a tangent-space normal map from a grayscale bump canvas (sobel). */
function normalFromBump(src, strength = 2.2) {
  const S = src.width;
  const out = document.createElement('canvas'); out.width = out.height = S;
  const nc = out.getContext('2d');
  const data = src.getContext('2d').getImageData(0, 0, S, S).data;
  const img = nc.createImageData(S, S);
  const h = (x, y) => data[((((y + S) % S) * S + ((x + S) % S)) * 4)] / 255;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (h(x + 1, y) - h(x - 1, y)) * strength, dy = (h(x, y + 1) - h(x, y - 1)) * strength;
    const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
    const i = (y * S + x) * 4;
    img.data[i] = (-dx * inv * 0.5 + 0.5) * 255;
    img.data[i + 1] = (-dy * inv * 0.5 + 0.5) * 255;
    img.data[i + 2] = inv * 255;
    img.data[i + 3] = 255;
  }
  nc.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(out);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

function canvas(size) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  return cv;
}

function makeSkinTextures() {
  const S = 512;
  const col = canvas(S), bmp = canvas(S), rgh = canvas(S);
  const c = col.getContext('2d'), b = bmp.getContext('2d'), r = rgh.getContext('2d');
  c.fillStyle = '#8a3324'; c.fillRect(0, 0, S, S);          // warm ember red base
  b.fillStyle = '#7d7d7d'; b.fillRect(0, 0, S, S);
  r.fillStyle = '#b2b2b2'; r.fillRect(0, 0, S, S);          // mostly rough, map-modulated
  // fine base scales so most of the body reads as calm texture
  const rows = 20, cols = 20, rw = S / cols, rh = S / rows;
  for (let y = 0; y < rows; y++) {
    for (let x = -1; x <= cols; x++) {
      // jittered hex layout
      const px = x * rw + (y % 2 ? rw / 2 : 0) + (Math.sin(x * 7.3 + y * 3.1) * 0.5 + 0.5) * rw * 0.3;
      const py = y * rh + (Math.sin(x * 2.7 + y * 9.7) * 0.5 + 0.5) * rh * 0.3;
      const j = Math.sin(x * 12.9898 + y * 78.233) * 0.5 + 0.5;
      // mixed scale sizes: most medium, a few noticeably larger
      const rad = rw * (j > 0.86 ? 0.8 : 0.58) * (0.85 + j * 0.25);
      const light = 0.8 + j * 0.4;
      // colour: gently lit crown, soft rim — calm, not chain-mail busy
      const g1 = c.createRadialGradient(px, py - rh * 0.22, 1, px, py, rad);
      g1.addColorStop(0, `rgb(${Math.min(176 * light, 255) | 0},${Math.min(86 * light, 255) | 0},${(56 * light) | 0})`);
      g1.addColorStop(0.6, `rgb(${(138 * light) | 0},${(56 * light) | 0},${(38 * light) | 0})`);
      g1.addColorStop(1, `rgb(${(80 * light) | 0},${(27 * light) | 0},${(20 * light) | 0})`);
      c.fillStyle = g1;
      c.beginPath(); c.ellipse(px, py, rad, rad * 0.82, j * 0.6, 0, Math.PI * 2); c.fill();
      // bump: rounded dome with a shadowed gap around it
      const bg = b.createRadialGradient(px, py - rh * 0.15, 1, px, py, rad * 1.05);
      bg.addColorStop(0, 'rgba(228,228,228,.9)');
      bg.addColorStop(0.62, 'rgba(152,152,152,.85)');
      bg.addColorStop(1, 'rgba(88,88,88,.85)');
      b.fillStyle = bg;
      b.beginPath(); b.ellipse(px, py, rad, rad * 0.82, j * 0.6, 0, Math.PI * 2); b.fill();
      // roughness: scale crowns slightly polished, gaps matte
      const rg = r.createRadialGradient(px, py, 1, px, py, rad);
      rg.addColorStop(0, 'rgba(105,105,105,.9)');
      rg.addColorStop(1, 'rgba(196,196,196,.9)');
      r.fillStyle = rg;
      r.beginPath(); r.ellipse(px, py, rad, rad * 0.82, j * 0.6, 0, Math.PI * 2); r.fill();
    }
  }
  // a few bigger armour plates scattered over the scale field
  for (let i = 0; i < 6; i++) {
    const px = Math.random() * S, py = Math.random() * S;
    const rad = rw * (1.8 + Math.random() * 1.0), a = Math.random() * Math.PI;
    const pg = c.createRadialGradient(px, py - rad * 0.3, 1, px, py, rad);
    pg.addColorStop(0, 'rgba(178,88,58,.22)');
    pg.addColorStop(0.7, 'rgba(140,60,40,.13)');
    pg.addColorStop(1, 'rgba(70,24,16,.18)');
    c.fillStyle = pg;
    c.beginPath(); c.ellipse(px, py, rad, rad * 0.75, a, 0, Math.PI * 2); c.fill();
    b.fillStyle = 'rgba(222,222,222,.3)';
    b.beginPath(); b.ellipse(px, py, rad, rad * 0.75, a, 0, Math.PI * 2); b.fill();
    r.fillStyle = 'rgba(96,96,96,.4)';
    r.beginPath(); r.ellipse(px, py, rad, rad * 0.75, a, 0, Math.PI * 2); r.fill();
  }
  // large soft patches: subtle mottling so no area is one flat tone
  for (let i = 0; i < 55; i++) {
    const x = Math.random() * S, y = Math.random() * S, rM = 12 + Math.random() * 34;
    const warm = Math.random() < 0.45;
    const mg = c.createRadialGradient(x, y, 1, x, y, rM);
    mg.addColorStop(0, warm ? 'rgba(205,120,78,.07)' : 'rgba(38,12,8,.08)');
    mg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = mg;
    c.beginPath(); c.arc(x, y, rM, 0, Math.PI * 2); c.fill();
  }
  // thin darker seams between scale clusters, drawn wrapped so tiles stay seamless
  const seams = [];
  for (let i = 0; i < 60; i++) {
    let x = Math.random() * S, y = Math.random() * S;
    const pts = [[x, y]];
    for (let k = 0; k < 4; k++) {
      x += (Math.random() - 0.5) * 46; y += (Math.random() - 0.5) * 46;
      pts.push([x, y]);
    }
    seams.push(pts);
  }
  for (const pts of seams) for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
    c.lineWidth = 1.1; c.strokeStyle = 'rgba(28,9,6,.4)';
    b.lineWidth = 1.4; b.strokeStyle = 'rgba(60,60,60,.6)';
    r.lineWidth = 1.4; r.strokeStyle = 'rgba(205,205,205,.35)';
    c.beginPath(); b.beginPath(); r.beginPath();
    c.moveTo(pts[0][0] + ox, pts[0][1] + oy);
    b.moveTo(pts[0][0] + ox, pts[0][1] + oy);
    r.moveTo(pts[0][0] + ox, pts[0][1] + oy);
    for (let k = 1; k < pts.length; k++) {
      c.lineTo(pts[k][0] + ox, pts[k][1] + oy);
      b.lineTo(pts[k][0] + ox, pts[k][1] + oy);
      r.lineTo(pts[k][0] + ox, pts[k][1] + oy);
    }
    c.stroke(); b.stroke(); r.stroke();
  }
  const map = new THREE.CanvasTexture(col);
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const normalMap = normalFromBump(bmp);
  const roughnessMap = new THREE.CanvasTexture(rgh);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  return { map, normalMap, roughnessMap };
}

export const skinTex = makeSkinTextures();

/** Lighter, larger overlapping belly plates — warm tan, crocodile-style. */
function makeBellyTextures() {
  const S = 512;
  const col = canvas(S), bmp = canvas(S), rgh = canvas(S);
  const c = col.getContext('2d'), b = bmp.getContext('2d'), r = rgh.getContext('2d');
  c.fillStyle = '#7a5636'; c.fillRect(0, 0, S, S);   // dark seams show through
  b.fillStyle = '#3c3c3c'; b.fillRect(0, 0, S, S);
  r.fillStyle = '#c4c4c4'; r.fillRect(0, 0, S, S);
  const rows = 5, cols = 4, pw = S / cols, ph = S / rows;
  for (let y = 0; y < rows; y++) {
    for (let x = -1; x <= cols; x++) {
      const px = x * pw + (y % 2 ? pw / 2 : 0) + (Math.sin(x * 5.1 + y * 8.7) * 0.5 + 0.5) * pw * 0.15;
      const py = y * ph + (Math.sin(x * 3.3 + y * 6.1) * 0.5 + 0.5) * ph * 0.15;
      const j = Math.sin(x * 21.7 + y * 47.3) * 0.5 + 0.5;
      const w = pw * 0.56, h = ph * 0.62;
      const warm = 0.85 + j * 0.35;
      // plate: lighter along the top edge, warmer toward the body
      const g1 = c.createLinearGradient(px, py - h, px, py + h);
      g1.addColorStop(0, `rgb(${(206 * warm) | 0},${(166 * warm) | 0},${(116 * warm) | 0})`);
      g1.addColorStop(0.55, `rgb(${(178 * warm) | 0},${(132 * warm) | 0},${(86 * warm) | 0})`);
      g1.addColorStop(1, `rgb(${(134 * warm) | 0},${(94 * warm) | 0},${(58 * warm) | 0})`);
      c.fillStyle = g1;
      c.beginPath(); c.ellipse(px, py, w, h, 0, 0, Math.PI * 2); c.fill();
      // speckles on the plate
      for (let k = 0; k < 6; k++) {
        c.fillStyle = `rgba(90,58,30,${0.08 + Math.random() * 0.1})`;
        c.beginPath();
        c.arc(px + (Math.random() - 0.5) * w * 1.4, py + (Math.random() - 0.5) * h * 1.4,
          1.5 + Math.random() * 4, 0, Math.PI * 2);
        c.fill();
      }
      // bump: domed plate, lower than its neighbour so edges overlap
      const bg = b.createRadialGradient(px, py - h * 0.3, 1, px, py, w * 1.15);
      bg.addColorStop(0, 'rgba(235,235,235,.95)');
      bg.addColorStop(0.7, 'rgba(150,150,150,.9)');
      bg.addColorStop(1, 'rgba(60,60,60,.9)');
      b.fillStyle = bg;
      b.beginPath(); b.ellipse(px, py, w, h, 0, 0, Math.PI * 2); b.fill();
      r.fillStyle = 'rgba(112,112,112,.85)';
      r.beginPath(); r.ellipse(px, py, w * 0.95, h * 0.95, 0, 0, Math.PI * 2); r.fill();
    }
  }
  const map = new THREE.CanvasTexture(col);
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const normalMap = normalFromBump(bmp, 1.8);
  const roughnessMap = new THREE.CanvasTexture(rgh);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  return { map, normalMap, roughnessMap };
}

const bellyTex = makeBellyTextures();

/** Keratin for spines and spikes: pale at the root, blackened toward the tip. */
function makeHornTexture() {
  const W = 128, H = 256;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const grad = g.createLinearGradient(0, H, 0, 0);   // base (v=0) → tip (v=1)
  grad.addColorStop(0, '#8a715a');
  grad.addColorStop(0.45, '#5c4634');
  grad.addColorStop(0.8, '#2a1e16');
  grad.addColorStop(1, '#15100c');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  // faint vertical keratin striations
  for (let i = 0; i < 16; i++) {
    const x = Math.random() * W;
    g.strokeStyle = Math.random() < 0.5 ? 'rgba(255,235,210,.07)' : 'rgba(10,6,4,.12)';
    g.lineWidth = 1 + Math.random() * 2;
    g.beginPath(); g.moveTo(x, H);
    let cx = x;
    for (let y = H; y > 0; y -= 32) {
      cx += (Math.random() - 0.5) * 8;
      g.lineTo(cx, y);
    }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function makeMembraneTexture() {
  const W = 512, H = 256;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const grad = g.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, '#4a160c');     // deep red-brown near the body
  grad.addColorStop(0.55, '#6d2a16');
  grad.addColorStop(1, '#8f4526');     // richer, warmer toward the tips
  g.fillStyle = grad; g.fillRect(0, 0, W, H);

  for (let i = 0; i < 220; i++) {      // soft mottling
    const r = 2 + Math.random() * 9;
    g.fillStyle = Math.random() < 0.5
      ? `rgba(30,10,6,${0.04 + Math.random() * 0.08})`
      : `rgba(190,110,70,${0.03 + Math.random() * 0.06})`;
    g.beginPath(); g.arc(Math.random() * W, Math.random() * H, r, 0, Math.PI * 2); g.fill();
  }

  // fine veins running along the fingers (u axis), subtly darker, with branches
  const vein = (x0, y0, len, width, alpha, drift) => {
    g.strokeStyle = `rgba(46,14,8,${alpha})`;
    g.lineWidth = width;
    g.beginPath(); g.moveTo(x0, y0);
    let x = x0, y = y0;
    const steps = 5 + (Math.random() * 4 | 0);
    for (let k = 0; k < steps; k++) {
      x += len / steps;
      y += (Math.random() - 0.5) * drift;
      g.lineTo(x, y);
    }
    g.stroke();
  };
  for (let i = 0; i < 9; i++) {
    const y0 = 14 + i * (H - 28) / 8 + (Math.random() - 0.5) * 8;
    vein(-6, y0, W + 12, 1.6, 0.3, 10);
    for (let b = 0; b < 3; b++) {   // small branches leaving a main vein
      const bx = W * (0.2 + Math.random() * 0.65);
      vein(bx, y0 + (bx / W - 0.5) * 10, 30 + Math.random() * 60, 0.8, 0.24, 6);
    }
  }

  // fine leather wrinkles crossing the veins: dark crease with a lit ridge
  const wr = canvas(256);
  const w = wr.getContext('2d');
  w.fillStyle = '#808080'; w.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {
    const x0 = Math.random() * 256, y0 = Math.random() * 256;
    const len = 14 + Math.random() * 34, a = Math.random() * Math.PI;
    const dx = Math.cos(a) * len, dy = Math.sin(a) * len;
    const bend = (Math.random() - 0.5) * len * 0.5;
    w.strokeStyle = 'rgba(40,40,40,.5)';
    w.lineWidth = 1.2 + Math.random();
    w.beginPath(); w.moveTo(x0, y0);
    w.quadraticCurveTo(x0 + dx * 0.5 - dy * 0.15 + bend * 0.2, y0 + dy * 0.5 + dx * 0.15, x0 + dx, y0 + dy);
    w.stroke();
    // matching crease on the colour map, offset a pixel to catch the light
    g.strokeStyle = 'rgba(40,14,8,.14)';
    g.lineWidth = 1 + Math.random();
    g.beginPath(); g.moveTo(x0 / 2, y0 / 2);
    g.quadraticCurveTo((x0 + dx * 0.5 - dy * 0.15 + bend * 0.2) / 2, (y0 + dy * 0.5 + dx * 0.15) / 2, (x0 + dx) / 2, (y0 + dy) / 2);
    g.stroke();
    g.strokeStyle = 'rgba(215,150,105,.10)';
    g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(x0 / 2 + 1, y0 / 2 + 1);
    g.quadraticCurveTo((x0 + dx * 0.5 - dy * 0.15 + bend * 0.2) / 2 + 1, (y0 + dy * 0.5 + dx * 0.15) / 2 + 1, (x0 + dx) / 2 + 1, (y0 + dy) / 2 + 1);
    g.stroke();
  }

  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  const normalMap = normalFromBump(wr, 1.6);
  return { map: t, normalMap };
}

/** Warm glow toward the panel edges — sun shining through thin leathery skin. */
function makeMembraneGlowTexture() {
  const S = 128;
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const grad = g.createRadialGradient(S / 2, S / 2, 8, S / 2, S / 2, S * 0.56);
  grad.addColorStop(0, '#5a2412');
  grad.addColorStop(0.6, '#a2481f');
  grad.addColorStop(1, '#ffb066');
  g.fillStyle = grad; g.fillRect(0, 0, S, S);
  return new THREE.CanvasTexture(cv);
}

/** Edges a touch more translucent than the panel centre. */
function makeMembraneAlphaTexture() {
  const S = 128;
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const grad = g.createRadialGradient(S / 2, S / 2, 8, S / 2, S / 2, S * 0.56);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.65, '#d2d2d2');
  grad.addColorStop(1, '#8e8e8e');
  g.fillStyle = grad; g.fillRect(0, 0, S, S);
  return new THREE.CanvasTexture(cv);
}

const membraneTex = makeMembraneTexture();
membraneTex.map.repeat.set(2, 2); membraneTex.normalMap.repeat.set(2, 2);

export const fireTex = radialTexture('rgba(255,255,235,1)', 'rgba(255,150,40,.7)', 0.1);
export const smokeTex = radialTexture('rgba(200,195,190,.85)', 'rgba(120,115,112,.4)', 0.05);

/* ---- shared body materials ---- */

// vertex tints painted by helpers.js: dark cool back, light warm belly/throat
export const SKIN_BACK_TINT = new THREE.Color(0xbfb2ac);
export const SKIN_BELLY_TINT = new THREE.Color(0xfff0da);
// tips of tapered limbs and wing fingers darken toward keratin
export const SKIN_TIP_TINT = new THREE.Color(0x5f4a42);

export const skinMat = new THREE.MeshStandardMaterial({
  map: skinTex.map, normalMap: skinTex.normalMap, roughnessMap: skinTex.roughnessMap,
  normalScale: new THREE.Vector2(0.95, 0.95),
  roughness: 1.0, metalness: 0.05, vertexColors: true,
  color: 0xffffff, side: THREE.DoubleSide
});
for (const t of [skinTex.map, skinTex.normalMap, skinTex.roughnessMap]) t.repeat.set(2, 2);

export const bellyMat = new THREE.MeshStandardMaterial({
  map: bellyTex.map, normalMap: bellyTex.normalMap, roughnessMap: bellyTex.roughnessMap,
  normalScale: new THREE.Vector2(0.9, 0.9),
  roughness: 1.0, metalness: 0.04, vertexColors: true, side: THREE.DoubleSide
});
bellyTex.map.repeat.set(1, 1);
bellyTex.normalMap.repeat.set(1, 1);
bellyTex.roughnessMap.repeat.set(1, 1);

// spines and spikes: blackened keratin tips via the horn gradient texture
export const hornMat = new THREE.MeshStandardMaterial({
  map: makeHornTexture(), roughness: 0.28, metalness: 0.12, side: THREE.DoubleSide
});
export const clawMat = new THREE.MeshStandardMaterial({
  color: 0x2a1d15, roughness: 0.22, metalness: 0.12
});
export const membraneMat = new THREE.MeshStandardMaterial({
  map: membraneTex.map, normalMap: membraneTex.normalMap,
  normalScale: new THREE.Vector2(1.05, 1.05),
  side: THREE.DoubleSide, transparent: true,
  roughness: 0.72, metalness: 0.0,
  emissive: 0xff8a3c, emissiveIntensity: 0.38, emissiveMap: makeMembraneGlowTexture(),
  alphaMap: makeMembraneAlphaTexture()
});