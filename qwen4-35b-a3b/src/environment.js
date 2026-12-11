import * as THREE from 'three';
import { fireTex, smokeTex, radialTexture } from './materials.js';

/* ============================================================
   ENVIRONMENT — sunset sky dome with sun glow, layered jagged
   mountain ranges, a rocky strata cliff with boulders, a drifting
   sea of clouds below and floating embers.
   buildEnvironment(scene) returns { update(t, dt) } for the
   ambient drift, called from the render loop.
============================================================ */

const SUN_POS = new THREE.Vector3(-40, 16, -130);

function noise(x, y, z) {
  return Math.sin(x * 1.7 + y * 0.9) * Math.sin(y * 1.3 + z * 1.9) * Math.sin(z * 2.1 + x * 1.1)
    + 0.5 * Math.sin(x * 3.7 + 1.3) * Math.sin(y * 4.1 + 2.1) * Math.sin(z * 3.3 + 0.7);
}

/* ---- cliff side: horizontal strata bands, speckle, cracks ---- */
function makeCliffTextures() {
  const S = 512;
  const bands = ['#7d6c59', '#6a594a', '#84735f', '#59493c', '#75634f', '#4c3f34', '#8a7862'];
  const col = document.createElement('canvas'); col.width = col.height = S;
  const bmp = document.createElement('canvas'); bmp.width = bmp.height = S;
  const c = col.getContext('2d'), b = bmp.getContext('2d');
  c.fillStyle = bands[0]; c.fillRect(0, 0, S, S);
  b.fillStyle = '#808080'; b.fillRect(0, 0, S, S);

  // stacked strata bands
  let y = 0;
  while (y < S) {
    const h = 14 + Math.random() * 46;
    const face = bands[Math.floor(Math.random() * bands.length)];
    c.fillStyle = face; c.fillRect(0, y, S, h);
    const g = 110 + Math.floor(Math.random() * 50);
    b.fillStyle = `rgb(${g},${g},${g})`; b.fillRect(0, y, S, h);
    // darker seam at each band boundary
    c.fillStyle = 'rgba(28,20,15,.5)'; c.fillRect(0, y, S, 2);
    b.fillStyle = 'rgba(30,30,30,.7)'; b.fillRect(0, y, S, 2);
    y += h;
  }
  // speckled grain
  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * S, py = Math.random() * S;
    const dark = Math.random() < 0.5;
    c.fillStyle = dark ? `rgba(35,26,20,${0.05 + Math.random() * 0.12})`
                       : `rgba(210,195,175,${0.04 + Math.random() * 0.08})`;
    c.fillRect(x, py, 1 + Math.random() * 3, 1 + Math.random() * 2);
    const bg = dark ? 60 : 190;
    b.fillStyle = `rgba(${bg},${bg},${bg},.25)`;
    b.fillRect(x, py, 1 + Math.random() * 3, 1 + Math.random() * 2);
  }
  // a few vertical cracks crossing the strata
  for (let i = 0; i < 26; i++) {
    let x = Math.random() * S, py = Math.random() * S;
    c.strokeStyle = 'rgba(24,17,12,.55)'; c.lineWidth = 1 + Math.random() * 1.6;
    b.strokeStyle = 'rgba(25,25,25,.6)'; b.lineWidth = 2;
    c.beginPath(); b.beginPath(); c.moveTo(x, py); b.moveTo(x, py);
    for (let k = 0; k < 6; k++) {
      x += (Math.random() - 0.5) * 22; py += 18 + Math.random() * 30;
      c.lineTo(x, py); b.lineTo(x, py);
    }
    c.stroke(); b.stroke();
  }
  const map = new THREE.CanvasTexture(col);
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(bmp);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  return { map, bump };
}

/* ---- cliff top: weathered rock with cracks, gravel, moss and scorch ---- */
function makeGroundTexture() {
  const S = 512;
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const bv = document.createElement('canvas'); bv.width = bv.height = S;
  const g = cv.getContext('2d'), b = bv.getContext('2d');
  g.fillStyle = '#6e5f4d'; g.fillRect(0, 0, S, S);
  b.fillStyle = '#8a8a8a'; b.fillRect(0, 0, S, S);
  for (let i = 0; i < 1200; i++) {          // weathered mottling
    const r = 1 + Math.random() * 8;
    g.fillStyle = Math.random() < 0.5
      ? `rgba(40,32,25,${0.05 + Math.random() * 0.1})`
      : `rgba(170,152,126,${0.04 + Math.random() * 0.09})`;
    g.beginPath(); g.arc(Math.random() * S, Math.random() * S, r, 0, Math.PI * 2); g.fill();
    const bg = Math.random() < 0.5 ? 95 : 175;
    b.fillStyle = `rgba(${bg},${bg},${bg},0.3)`;
    b.beginPath(); b.arc(Math.random() * S, Math.random() * S, r, 0, Math.PI * 2); b.fill();
  }
  for (let i = 0; i < 1100; i++) {          // loose gravel flecks
    const x = Math.random() * S, y = Math.random() * S, r = 0.5 + Math.random() * 1.7;
    const l = 90 + Math.random() * 95;
    g.fillStyle = `rgba(${l + 45},${l + 28},${l + 5},0.55)`;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    b.fillStyle = `rgba(${Math.min(255, l + 90)},${Math.min(255, l + 90)},${Math.min(255, l + 90)},0.6)`;
    b.beginPath(); b.arc(x, y, r, 0, Math.PI * 2); b.fill();
  }
  for (let i = 0; i < 42; i++) {            // hairline cracks branching across the rock
    let x = Math.random() * S, y = Math.random() * S, ang = Math.random() * Math.PI * 2;
    const dark = Math.random() < 0.5;
    g.strokeStyle = dark ? 'rgba(30,23,17,.6)' : 'rgba(50,40,30,.45)';
    g.lineWidth = 0.8 + Math.random() * 1.4;
    b.strokeStyle = 'rgba(40,40,40,.65)'; b.lineWidth = 1.6;
    g.beginPath(); b.beginPath(); g.moveTo(x, y); b.moveTo(x, y);
    for (let k = 0; k < 7; k++) {
      ang += (Math.random() - 0.5) * 1.3;
      x += Math.cos(ang) * (8 + Math.random() * 16);
      y += Math.sin(ang) * (8 + Math.random() * 16);
      g.lineTo(x, y); b.lineTo(x, y);
    }
    g.stroke(); b.stroke();
  }
  for (let i = 0; i < 26; i++) {            // patches of dry moss / lichen
    g.fillStyle = `rgba(96,102,58,${0.06 + Math.random() * 0.12})`;
    g.beginPath(); g.arc(Math.random() * S, Math.random() * S, 4 + Math.random() * 14, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 5; i++) {             // scorch marks near the middle
    const x = S * (0.3 + Math.random() * 0.4), y = S * (0.3 + Math.random() * 0.4);
    const grad = g.createRadialGradient(x, y, 2, x, y, 18 + Math.random() * 20);
    grad.addColorStop(0, 'rgba(22,16,12,.5)');
    grad.addColorStop(1, 'rgba(22,16,12,0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, 38, 0, Math.PI * 2); g.fill();
  }
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const bump = new THREE.CanvasTexture(bv);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  return { map, bump };
}

/* ---- gritty grey bump canvas for boulders: fine grain, shallow pits
   and hairline cracks so surfaces read rough, not smooth plastic ---- */
function makeRockBumpTexture() {
  const S = 256;
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const b = cv.getContext('2d');
  b.fillStyle = '#8a8a8a'; b.fillRect(0, 0, S, S);
  for (let i = 0; i < 3200; i++) {          // fine grain speckle
    const l = 60 + Math.floor(Math.random() * 140);
    b.fillStyle = `rgba(${l},${l},${l},0.35)`;
    b.fillRect(Math.random() * S, Math.random() * S, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
  for (let i = 0; i < 90; i++) {            // shallow weathered pits
    const x = Math.random() * S, y = Math.random() * S, r = 1.5 + Math.random() * 4;
    const grad = b.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(45,45,45,.55)');
    grad.addColorStop(1, 'rgba(45,45,45,0)');
    b.fillStyle = grad;
    b.beginPath(); b.arc(x, y, r, 0, Math.PI * 2); b.fill();
  }
  for (let i = 0; i < 30; i++) {            // hairline cracks
    let x = Math.random() * S, y = Math.random() * S, ang = Math.random() * Math.PI * 2;
    b.strokeStyle = 'rgba(40,40,40,.5)'; b.lineWidth = 1;
    b.beginPath(); b.moveTo(x, y);
    for (let k = 0; k < 5; k++) {
      ang += (Math.random() - 0.5) * 1.4;
      x += Math.cos(ang) * (4 + Math.random() * 8);
      y += Math.sin(ang) * (4 + Math.random() * 8);
      b.lineTo(x, y);
    }
    b.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/* ---- soft fluffy cloud puff texture: big lobes piled with smaller
   ones so the silhouette reads as cauliflower, not a smooth blob ---- */
function makeCloudTexture() {
  const S = 256;
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const puff = (x, y, r, a) => {
    const grad = g.createRadialGradient(x, y, r * 0.15, x, y, r);
    grad.addColorStop(0, `rgba(255,255,255,${a})`);
    grad.addColorStop(0.55, `rgba(255,255,255,${a * 0.5})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  };
  for (let i = 0; i < 15; i++) {          // main billowing lobes
    const a = Math.random() * Math.PI * 2, d = Math.random() * S * 0.24;
    puff(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d * 0.5 - S * 0.03,
         S * (0.11 + Math.random() * 0.14), 0.42);
  }
  for (let i = 0; i < 34; i++) {          // smaller lobes piled on top
    const a = Math.random() * Math.PI * 2, d = Math.random() * S * 0.3;
    puff(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d * 0.55 - S * 0.04,
         S * (0.035 + Math.random() * 0.075), 0.34);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ---- rough boulder geometry: rounded form, chipped noisy surface,
   baked crevice shadows and lichen patches ---- */
function makeRockGeometry() {
  const geo = new THREE.IcosahedronGeometry(1, 4);
  const pos = geo.attributes.position;
  const sx = 0.8 + Math.random() * 0.5, sy = 0.55 + Math.random() * 0.4, sz = 0.8 + Math.random() * 0.5;
  const seed = Math.random() * 10;
  const colors = [];
  const cBase = new THREE.Color(0x8a6f52);   // warm dusk stone
  const cDark = new THREE.Color(0x503f30);   // crevice shadow
  const cLich = new THREE.Color(0x70714a);   // dry moss / lichen
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    // gentle lumps at several scales, small amplitudes so the silhouette
    // stays rounded instead of crumpled paper
    const chip = noise(x * 3.1 + seed, y * 3.1, z * 3.1) * 0.055
               + noise(x * 7.0, y * 7.0 + seed, z * 7.0) * 0.03
               + noise(x * 13.0, y * 13.0, z * 13.0 + seed) * 0.018;
    const k = 1 + noise(x * 1.4, y * 1.4, z * 1.4) * 0.26 + chip;
    pos.setXYZ(i, x * k * sx, y * k * sy, z * k * sz);
    const crevice = THREE.MathUtils.clamp(0.45 - y * 0.55 + noise(x * 2 + seed, y * 2, z * 2) * 0.5, 0, 1);
    const c = cBase.clone().lerp(cDark, crevice * 0.6);
    if (noise(x * 5 + seed, y * 5, z * 5) > 0.4) c.lerp(cLich, 0.35);
    c.multiplyScalar(0.92 + Math.random() * 0.16);   // gritty per-vertex grain
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/* ---- jagged mountain ridge panel: a shaded grid strip with baked
   sun/shade tint, gully streaks, snow-lit tops and a haze-faded base ---- */
function makeRidgeGeometry(width, baseHeight, amp, panelColor, sunAxis, hazeCol) {
  const cols = 120, rows = 14;
  const f = [4 + Math.random() * 3, 8 + Math.random() * 5, 17 + Math.random() * 9,
             40 + Math.random() * 20, 90 + Math.random() * 40];
  const ph = Array.from({ length: 5 }, () => Math.random() * 9);
  // sharp ridged crests: low exponents keep peak tips pointy, not round
  const heights = [];
  let maxH = 0;
  for (let i = 0; i <= cols; i++) {
    const u = i / cols - 0.5;
    const edge = THREE.MathUtils.smoothstep(Math.min(i, cols - i) / (cols * 0.3), 0, 1);
    const endH = baseHeight * 0.35;   // ends taper low so gaps show sky behind
    // amp swells and slackens along the ridge so peaks vary peak to peak
    const ampLocal = amp * (0.65 + 0.6 * (0.5 + 0.5 * noise(u * 2.6, 7.7, 0)));
    const h = endH + (baseHeight - endH + ampLocal * (
      Math.sin(u * f[0] + ph[0]) * 0.5
      + Math.pow(Math.abs(Math.sin(u * f[1] + ph[1])), 0.55) * 0.75
      + Math.pow(Math.abs(Math.sin(u * f[2] + ph[2])), 0.6) * 0.4
      + Math.pow(Math.abs(Math.sin(u * f[3] + ph[3])), 0.7) * 0.2
      + Math.sin(u * f[4] + ph[4]) * 0.1)) * edge;
    heights.push(h);
    maxH = Math.max(maxH, h);
  }
  // signed slope per column over a wider span: broad lit/shadow flanks
  // rather than fine vertical corduroy stripes
  const slopes = heights.map((h, i) => {
    const lo = heights[Math.max(i - 3, 0)], hi = heights[Math.min(i + 3, cols)];
    return THREE.MathUtils.clamp((hi - lo) / (amp * 2.2), -1, 1);
  });
  const snowLine = maxH * 0.88;
  const positions = [], colors = [], indices = [];
  const litSnowCol = new THREE.Color(0xfff3e0);                           // sun-facing snow
  const shadeSnowCol = new THREE.Color(0x8d97bd).lerp(panelColor, 0.35);  // blue-grey shaded snow
  const litCol = panelColor.clone().lerp(new THREE.Color(0xf2a35e), 0.6);   // last warm light
  const shadeCol = panelColor.clone().lerp(new THREE.Color(0x2b2445), 0.65); // deep shadow
  for (let i = 0; i <= cols; i++) {
    const x = -width / 2 + width * i / cols;
    const lit = Math.max(slopes[i] * sunAxis, 0);        // flank facing the sun
    const shade = Math.max(-slopes[i] * sunAxis, 0);     // flank turned away
    for (let j = 0; j < rows; j++) {
      const fy = j / (rows - 1);
      const y = -18 + (heights[i] + 18) * fy;
      positions.push(x, y, 0);
      const t = Math.pow(fy, 0.6);                       // haze rises from the base
      const c = hazeCol.clone().lerp(panelColor, t);
      // broken angular rock: sheared ridged noise so structure runs
      // diagonally along the face instead of vertical rain streaks
      const gully = 0.88 + 0.26 * Math.pow(Math.max(0.5 + 0.5 * noise(x * 1.1 + y * 0.4, y * 0.9, 1.2), 0), 1.5);
      const crag = 0.94 + 0.1 * Math.pow(Math.max(0.5 + 0.5 * noise(x * 2.9, y * 2.2 + x * 0.5, 4), 0), 2);
      c.multiplyScalar(gully * crag);
      const flank = THREE.MathUtils.smoothstep(fy, 0.35, 0.95);   // light only on upper slopes
      const patch = 0.45 + 0.55 * (0.5 + 0.5 * noise(x * 0.9, y * 0.6, 6));  // light patches broken up in x and y
      c.lerp(litCol, lit * 0.42 * flank * patch);
      c.lerp(shadeCol, shade * 0.5 * flank * patch);
      // small crisp caps on the highest summits only: alt restricts to
      // genuinely tall columns, a steep fy band keeps snow in the top few
      // percent of the face, and a sharp noise threshold breaks it into
      // small patches — no vertical smears down the rock
      const alt = THREE.MathUtils.clamp((heights[i] - snowLine) / (maxH - snowLine + 0.001), 0, 1);
      const cap = THREE.MathUtils.smoothstep(fy, 0.8, 1.0);
      const patchNoise = 0.5 + 0.5 * noise(x * 2.2 + y * 0.8, y * 2.0, 8);
      const cover = alt * cap * (0.5 + 0.5 * patchNoise);
      const snow = THREE.MathUtils.smoothstep(cover, 0.5, 0.62);
      if (snow > 0.01) {
        const sc = shadeSnowCol.clone().lerp(litSnowCol, THREE.MathUtils.clamp(lit + 0.45, 0, 1));
        c.lerp(sc, snow * 0.9);
      }
      colors.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows - 1; j++) {
      const a = i * rows + j, b = a + 1, c = (i + 1) * rows + j, d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

export function buildEnvironment(scene) {
  /* ---- sky (sunset gradient dome + glow around the sun) ---- */
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: {
      top:     { value: new THREE.Color(0x35306b) },   // dusk violet-blue
      mid:     { value: new THREE.Color(0xd84e28) },   // saturated orange-red band
      horizon: { value: new THREE.Color(0xffc478) },   // golden glow
      low:     { value: new THREE.Color(0xa85a62) },   // mauve haze below the horizon
      sunDir:  { value: SUN_POS.clone().normalize() },
      sunCol:  { value: new THREE.Color(0xffd9a0) }
    },
    vertexShader: `varying vec3 vP; void main(){ vP = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform vec3 top, mid, horizon, low, sunDir, sunCol; varying vec3 vP;
      void main(){
        vec3 d = normalize(vP);
        vec3 c = mix(horizon, mid, smoothstep(-0.03, 0.12, d.y));
        c = mix(c, top, smoothstep(0.04, 0.4, d.y));
        c = mix(c, low, smoothstep(-0.02, -0.4, d.y));
        float s = max(dot(d, sunDir), 0.0);
        c += sunCol * (pow(s, 5.0) * 0.34 + pow(s, 42.0) * 0.7);
        gl_FragColor = vec4(c, 1.0);
      }`
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(220, 40, 24), skyMat));

  /* ---- setting sun: bright core + warm glow + wide haze ---- */
  const sunParts = [
    { map: radialTexture('rgba(255,252,238,1)', 'rgba(255,216,150,.9)', 0.3), scale: 12 },
    { map: radialTexture('rgba(255,228,172,.85)', 'rgba(255,160,80,.4)', 0.1), scale: 36 },
    { map: radialTexture('rgba(255,192,122,.5)', 'rgba(255,142,70,.18)', 0.04), scale: 95 }
  ];
  for (const p of sunParts) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: p.map, blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    }));
    s.position.copy(SUN_POS);
    s.scale.setScalar(p.scale);
    scene.add(s);
  }

  /* ---- clouds lit from below, drifting near the horizon ---- */
  const cloudGroup = new THREE.Group();
  scene.add(cloudGroup);
  for (let i = 0; i < 9; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: smokeTex, color: 0xf8bb8d, transparent: true,
      opacity: 0.28 + Math.random() * 0.22, depthWrite: false
    }));
    const a = Math.random() * Math.PI * 2, d = 70 + Math.random() * 30;
    s.position.set(Math.cos(a) * d, 10 + Math.random() * 16, Math.sin(a) * d);
    s.scale.set(24 + Math.random() * 18, 6 + Math.random() * 4, 1);
    s.material.rotation = (Math.random() - 0.5) * 0.2;
    s.userData.drift = 0.15 + Math.random() * 0.2;
    cloudGroup.add(s);
  }

  /* ---- cliff: displaced cylinder with strata texture ---- */
  const { map: cliffMap, bump: cliffBump } = makeCliffTextures();
  cliffMap.repeat.set(3, 1.4); cliffBump.repeat.set(3, 1.4);
  const cliffGeo = new THREE.CylinderGeometry(3.4, 5.6, 13, 96, 40);
  {
    const pos = cliffGeo.attributes.position;
    const colors = [];
    const cTop = new THREE.Color(0x9d8873), cBot = new THREE.Color(0x5a4c40);
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const isTop = y > 6.4;
      if (!isTop) {
        const angle = Math.atan2(z, x);
        const strata = Math.sin(y * 2.4 + noise(x * 0.5, 0, z * 0.5) * 1.5);
        const d = noise(x * 0.5, y * 0.4, z * 0.5) * 0.62
                + noise(x * 1.3, y * 1.1, z * 1.3) * 0.28
                + Math.pow(Math.max(strata, 0), 2) * 0.34      // rock ledges
                + Math.sin(angle * 6 + y * 0.7) * 0.16;        // vertical gullies
        const rad = Math.sqrt(x * x + z * z) || 1;
        x += (x / rad) * d; z += (z / rad) * d;
      } else {
        y += noise(x * 0.9, 0, z * 0.9) * 0.12;   // gentle uneven top
      }
      pos.setXYZ(i, x, y, z);
      const t = THREE.MathUtils.clamp((y + 6.5) / 13, 0, 1);
      const c = cBot.clone().lerp(cTop, t);
      const v = 0.9 + noise(x * 2, y * 2, z * 2) * 0.14;
      colors.push(c.r * v, c.g * v, c.b * v);
    }
    cliffGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    cliffGeo.computeVertexNormals();
  }
  const cliffSideMat = new THREE.MeshStandardMaterial({
    map: cliffMap, bumpMap: cliffBump, bumpScale: 0.9, vertexColors: true,
    roughness: 0.96, metalness: 0.02
  });
  const { map: groundMap, bump: groundBump } = makeGroundTexture();
  groundMap.repeat.set(2, 2); groundBump.repeat.set(2, 2);
  const groundMat = new THREE.MeshStandardMaterial({
    map: groundMap, bumpMap: groundBump, bumpScale: 0.5,
    roughness: 0.97, metalness: 0.02, color: 0xd8c8b2
  });
  const cliff = new THREE.Mesh(cliffGeo, [cliffSideMat, groundMat, groundMat]);
  cliff.position.y = -6.5;
  cliff.receiveShadow = true;
  cliff.castShadow = true;
  scene.add(cliff);

  /* ---- boulders on the cliff top, sunk into the ground with pebbles
     and dust gathered around each base, kept clear of the feet ---- */
  const rockGeos = Array.from({ length: 5 }, makeRockGeometry);
  const rockBump = makeRockBumpTexture();
  rockBump.repeat.set(2, 2);
  const rockMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.96, metalness: 0.02,
    bumpMap: rockBump, bumpScale: 0.5
  });
  const rockBases = [];
  for (let i = 0; i < 8; i++) {
    const rock = new THREE.Mesh(rockGeos[i % rockGeos.length], rockMat);
    const r = (0.22 + Math.random() * 0.45) * (0.8 + Math.random() * 0.7);
    rock.scale.setScalar(r);
    const a = Math.random() * Math.PI * 2, d = 1.7 + Math.random() * 1.5;
    const px = Math.cos(a) * d, pz = Math.sin(a) * d;
    rock.position.set(px, -r * 0.25, pz);   // sunk a third into the ground
    rock.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    rock.castShadow = rock.receiveShadow = true;
    scene.add(rock);
    rockBases.push({ x: px, z: pz, r });
  }
  /* ---- soft dust settling around each boulder base ---- */
  const dustTex = radialTexture('rgba(118,100,82,.4)', 'rgba(118,100,82,.14)', 0.55);
  const dustMat = new THREE.MeshBasicMaterial({ map: dustTex, transparent: true, depthWrite: false });
  const dustGeo = new THREE.PlaneGeometry(1, 1);
  for (const b of rockBases) {
    const dust = new THREE.Mesh(dustGeo, dustMat);
    dust.rotation.x = -Math.PI / 2;
    dust.position.set(b.x, 0.08, b.z);
    dust.scale.setScalar(b.r * 4.5);
    scene.add(dust);
  }
  /* ---- pebbles clustered around the boulder bases plus loose gravel ---- */
  const BASE_PEBBLES = 10, GRAVEL = 40;
  const gravel = new THREE.InstancedMesh(rockGeos[0], rockMat, BASE_PEBBLES * rockBases.length + GRAVEL);
  const gPos = new THREE.Vector3(), gQuat = new THREE.Quaternion(), gEul = new THREE.Euler(), gScale = new THREE.Vector3();
  const gMat4 = new THREE.Matrix4();
  let gi = 0;
  for (const b of rockBases) {
    for (let k = 0; k < BASE_PEBBLES; k++) {
      const a = Math.random() * Math.PI * 2, d = b.r * (0.8 + Math.random() * 1.1);
      gPos.set(b.x + Math.cos(a) * d, 0.01, b.z + Math.sin(a) * d);
      gEul.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      gQuat.setFromEuler(gEul);
      gScale.setScalar(0.03 + Math.random() * 0.07);
      gMat4.compose(gPos, gQuat, gScale);
      gravel.setMatrixAt(gi++, gMat4);
    }
  }
  for (let i = 0; i < GRAVEL; i++) {
    const a = Math.random() * Math.PI * 2, d = 0.5 + Math.random() * 2.7;
    gPos.set(Math.cos(a) * d, 0.01, Math.sin(a) * d);
    gEul.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    gQuat.setFromEuler(gEul);
    gScale.setScalar(0.03 + Math.random() * 0.08);
    gMat4.compose(gPos, gQuat, gScale);
    gravel.setMatrixAt(gi++, gMat4);
  }
  gravel.castShadow = gravel.receiveShadow = true;
  scene.add(gravel);

  /* ---- layered jagged mountain ranges, hazier with distance ---- */
  const sunDir2 = new THREE.Vector2(SUN_POS.x, SUN_POS.z).normalize();
  const layers = [
    { dist: 85,  count: 12, color: 0x54445c, hMin: 10, hMax: 20, amp: 6,  overlap: 1.9, haze: new THREE.Color(0x8a6058) },
    { dist: 125, count: 11, color: 0x5e4e6c, hMin: 17, hMax: 30, amp: 9,  overlap: 1.8, haze: new THREE.Color(0x7d6a90) },
    { dist: 170, count: 10, color: 0x8078a0, hMin: 26, hMax: 44, amp: 13, overlap: 1.5, haze: new THREE.Color(0x76719c) }
  ];
  for (const L of layers) {
    const spacing = (Math.PI * 2 * L.dist) / L.count;
    for (let i = 0; i < L.count; i++) {
      const base = L.hMin + Math.random() * (L.hMax - L.hMin);
      const a = (i / L.count) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
      const px = Math.cos(a) * L.dist * (1 + (Math.random() - 0.5) * 0.14);
      const pz = Math.sin(a) * L.dist * (1 + (Math.random() - 0.5) * 0.14);
      const tint = new THREE.Color(L.color).multiplyScalar(0.86 + Math.random() * 0.28);
      // sun axis along this panel's local x, for ridge-flank lighting
      const sunAxis = -Math.sin(a) * sunDir2.x + Math.cos(a) * sunDir2.y;
      const geo = makeRidgeGeometry(spacing * L.overlap, base, L.amp,
        tint, sunAxis, L.haze);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
      m.position.set(px, 0, pz);
      m.lookAt(0, 0, 0);
      m.rotation.y += (Math.random() - 0.5) * 0.12;   // break up aligned panel edges
      scene.add(m);
    }
  }

  /* ---- sea of clouds below the cliff: a billowy displaced floor the
     sun lights from above, fading into haze with the scene fog ---- */
  const cloudSea = new THREE.Group();
  cloudSea.position.y = -1.6;   // sit deeper below the cliff so it reads very high
  scene.add(cloudSea);
  {
    const SEG = 320;                        // dense grid: no visible facets up close
    const geo = new THREE.PlaneGeometry(420, 420, SEG, SEG);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = [];
    const lowCol = new THREE.Color(0x3d3158);          // deep blue-violet valleys
    const highCol = new THREE.Color(0xd2946e);         // dusky gold-lit tops, not white
    const sunFlat = new THREE.Vector2(SUN_POS.x, SUN_POS.z).normalize();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      // rolling base plus billowing cauliflower mounds and fine crinkle;
      // all terms are smooth so no creases form between grid cells
      const billow = Math.abs(noise(x * 0.22, 5.1, z * 0.22));
      const y = -6
        + 3.4 * noise(x * 0.045, 0, z * 0.045)
        + 1.7 * noise(x * 0.1, 3.1, z * 0.1)
        + 2.2 * THREE.MathUtils.smoothstep(billow, 0, 1.1)   // fat rounded cloud tops
        + 0.5 * noise(x * 0.24, 9.4, z * 0.24)      // soft mid detail
        + 0.3 * noise(x * 0.45, 2.7, z * 0.45);     // gentle surface break-up
      pos.setY(i, y);
      const t = Math.pow(THREE.MathUtils.clamp((y + 8.5) / 8, 0, 1), 1.3);
      const c = lowCol.clone().lerp(highCol, t);
      const mottle = 0.82 + 0.3 * (0.5 + 0.5 * noise(x * 0.45, 2.2, z * 0.45));
      colors.push(c.r * mottle, c.g * mottle, c.b * mottle);
    }
    // second pass: bake sun/shade from the billow slopes so the tops read
    // as 3D cauliflower, not flat satin dunes
    const W = SEG + 1;                                // vertices per row
    const sunL = new THREE.Vector3(sunFlat.x * 0.8, 0.6, sunFlat.y * 0.8).normalize();
    const nrm = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      const row = Math.floor(i / W), col = i % W;
      const xl = pos.getX(row * W + Math.max(col - 1, 0)), yl = pos.getY(row * W + Math.max(col - 1, 0));
      const xr = pos.getX(row * W + Math.min(col + 1, W - 1)), yr = pos.getY(row * W + Math.min(col + 1, W - 1));
      const zd = pos.getZ(Math.max(row - 1, 0) * W + col), yd = pos.getY(Math.max(row - 1, 0) * W + col);
      const zu = pos.getZ(Math.min(row + 1, SEG - 1) * W + col), yu = pos.getY(Math.min(row + 1, SEG - 1) * W + col);
      const dx = (xr - xl) / Math.max(pos.getX(row * W + Math.min(col + 1, W - 1)) - xl, 0.001);
      const dz = (yu - yd) / Math.max(zu - zd, 0.001);
      nrm.set(-dx, 1, -dz).normalize();
      const lit = Math.max(nrm.dot(sunL), 0);
      const sm = (1 - lit) * 0.35;                 // shade side drifts to blue-violet
      const j = i * 3;
      colors[j]     = colors[j]     * (0.6 + 0.65 * lit) * (1 - sm) + 0.36 * sm;
      colors[j + 1] = colors[j + 1] * (0.6 + 0.6 * lit)  * (1 - sm) + 0.28 * sm;
      colors[j + 2] = colors[j + 2] * (0.62 + 0.5 * lit) * (1 - sm) + 0.52 * sm;
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const floor = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      vertexColors: true
    }));
    floor.position.y = -1;
    cloudSea.add(floor);
  }
  // soft fluffy puffs riding on the floor for volume near the cliff;
  // sun-side puffs glow rosy gold, shade-side ones stay blue-violet
  const puffTex = makeCloudTexture();
  const litTop = new THREE.Color(0xe8a070), valleyCol = new THREE.Color(0x6f5f95);
  const puffSunFlat = new THREE.Vector2(SUN_POS.x, SUN_POS.z).normalize();
  for (let i = 0; i < 38; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: puffTex, transparent: true, depthWrite: false
    }));
    const a = Math.random() * Math.PI * 2, d = 10 + Math.random() * 47;
    const px = Math.cos(a) * d, pz = Math.sin(a) * d;
    s.position.set(px, -6 + Math.random() * 5, pz);
    const w = 10 + Math.random() * 14;
    s.scale.set(w, w * (0.55 + Math.random() * 0.25), 1);   // flatter, cloud-like
    const sunT = THREE.MathUtils.clamp(
      0.5 + 0.5 * (px * puffSunFlat.x + pz * puffSunFlat.y) / 55, 0, 1);
    s.material.color = valleyCol.clone().lerp(litTop, Math.random() * 0.5 + sunT * 0.5);
    s.material.opacity = 0.2 + Math.random() * 0.2;
    s.userData.drift = 0.08 + Math.random() * 0.14;
    cloudSea.add(s);
  }
  // lighter wisps hugging the cliff base so it melts into the clouds
  for (let i = 0; i < 8; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: puffTex, color: 0xf6c8a0, transparent: true,
      opacity: 0.1 + Math.random() * 0.1, depthWrite: false
    }));
    const a = Math.random() * Math.PI * 2, d = 4.5 + Math.random() * 7;
    s.position.set(Math.cos(a) * d, -2.5 - Math.random() * 2.5, Math.sin(a) * d);
    s.scale.setScalar(9 + Math.random() * 9);
    s.userData.drift = 0.05 + Math.random() * 0.1;
    cloudSea.add(s);
  }

  /* ---- floating embers around the scene ---- */
  const EMBERS = 90;
  const emberGeo = new THREE.BufferGeometry();
  {
    const p = new Float32Array(EMBERS * 3);
    for (let i = 0; i < EMBERS; i++) {
      p[i * 3]     = (Math.random() - 0.5) * 24;
      p[i * 3 + 1] = Math.random() * 10 - 2;
      p[i * 3 + 2] = (Math.random() - 0.5) * 24;
    }
    emberGeo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  }
  const embers = new THREE.Points(emberGeo, new THREE.PointsMaterial({
    map: fireTex, color: 0xff9540, size: 0.09, transparent: true, opacity: 0.8,
    blending: THREE.AdditiveBlending, depthWrite: false
  }));
  scene.add(embers);

  /* ---- ambient drift, called every frame ---- */
  function update(t, dt) {
    // embers rising
    {
      const p = emberGeo.attributes.position;
      for (let i = 0; i < EMBERS; i++) {
        let y = p.getY(i) + dt * (0.15 + (i % 5) * 0.05);
        let x = p.getX(i) + Math.sin(t * 0.5 + i) * dt * 0.2;
        if (y > 9) { y = -2; x = (Math.random() - 0.5) * 24; p.setZ(i, (Math.random() - 0.5) * 24); }
        p.setY(i, y); p.setX(i, x);
      }
      p.needsUpdate = true;
    }
    // cloud puffs drift and wrap around the scene
    for (const s of cloudSea.children) {
      if (!s.isSprite) continue;
      s.position.x += dt * s.userData.drift;
      if (s.position.x > 52) s.position.x = -52;
    }
    for (const s of cloudGroup.children) {
      s.position.x += dt * s.userData.drift;
      if (s.position.x > 100) s.position.x = -100;
    }
  }

  return { update };
}