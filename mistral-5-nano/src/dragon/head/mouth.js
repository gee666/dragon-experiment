// Mouth interior: a throat funnel that darkens towards the gullet, and the cheek webs, skin that
// stretches between upper and lower jaw at the corners of the mouth. The webs follow the jaw every frame.
import * as THREE from 'three';
import { lerp, TAU, V3, keyed } from '../../lib/math.js';
import { sweep } from '../../lib/sweep.js';
import { withColor } from '../../lib/geometry.js';
import { skullSurface, PALATE_ANGLE } from './skull.js';
import { jawSurface, JAW_MOUTH_ANGLE } from './jaw.js';

const THROAT_PATH_Z = [.34, -.3], THROAT_RINGS = 24, THROAT_RADIAL = 32;
const THROAT_CENTER_Y = -.085;
const THROAT_WIDTH = [[0,.17],[.5,.12],[1,.05]];
const THROAT_HEIGHT = [[0,.11],[.5,.08],[1,.04]];
const THROAT_COLOR_MOUTH = [.17, .045, .04], THROAT_COLOR_DEEP = [.012, .003, .003];

const WEB_COLUMNS = 14, WEB_ROWS = 8;
const WEB_UPPER_Z = [-.04, .27];          // along the skull (head space)
const WEB_LOWER_Z = [.0, .38];            // along the jaw (jaw space)
const WEB_INSET = .985;                   // keeps the web just inside the lips when the mouth is shut
const WEB_SAG = .16;                      // how far the middle of the web folds in towards the tongue
const WEB_EDGE_CURL = .07;                // the free front edge curves back into the mouth corner

function createThroat(head, M) {
  const pts = Array.from({ length: THROAT_RINGS }, (_, i) => V3(0, THROAT_CENTER_Y, lerp(THROAT_PATH_Z[0], THROAT_PATH_Z[1], i / (THROAT_RINGS - 1))));
  sweep(head, {
    pts, radial: THROAT_RADIAL, material: M.throatMat,
    shape: (i, t, a) => [Math.sin(a) * keyed(THROAT_WIDTH, t), Math.cos(a) * keyed(THROAT_HEIGHT, t)],
    tint: t => { const k = Math.pow(t, .45); return THROAT_COLOR_MOUTH.map((c, n) => lerp(c, THROAT_COLOR_DEEP[n], k)); },
  });
}

// One cheek web per side. Returns an update(jawMatrix) that re-stretches it.
function createCheekWeb(head, M, side) {
  const cols = WEB_COLUMNS + 1, rows = WEB_ROWS + 1, count = cols * rows;
  const upper = [], lowerRest = [];
  for (let k = 0; k < cols; k++) {
    const f = k / WEB_COLUMNS;
    const zu = lerp(WEB_UPPER_Z[0], WEB_UPPER_Z[1], f), zl = lerp(WEB_LOWER_Z[0], WEB_LOWER_Z[1], f);
    const au = side > 0 ? PALATE_ANGLE : TAU - PALATE_ANGLE, al = side > 0 ? JAW_MOUTH_ANGLE : TAU - JAW_MOUTH_ANGLE;
    const u = skullSurface.evaluate((zu - skullSurface.z0) / (skullSurface.z1 - skullSurface.z0), au);
    upper.push(V3(u[0] * WEB_INSET, u[1], u[2]));
    const l = jawSurface.evaluate((zl - jawSurface.z0) / (jawSurface.z1 - jawSurface.z0), al);
    lowerRest.push(V3(l[0] * WEB_INSET, l[1], l[2]));
  }
  const pos = new Float32Array(count * 3), uv = new Float32Array(count * 2), idx = [];
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    const v = r * cols + k; uv[v * 2] = k / WEB_COLUMNS * 2; uv[v * 2 + 1] = r / WEB_ROWS;
    if (r < WEB_ROWS && k < WEB_COLUMNS) {
      const a = v, b = v + 1, c = v + cols, d = v + cols + 1;
      if (side > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
  withColor(g);
  const outer = new THREE.Mesh(g, M.limbSkin), inner = new THREE.Mesh(g, M.mouthLiningMat);
  outer.castShadow = true; outer.receiveShadow = inner.receiveShadow = true;
  head.add(outer, inner);
  const lower = lowerRest.map(p => p.clone()), p = V3(0, 0, 0);
  return jawMatrix => {
    for (let k = 0; k < cols; k++) lower[k].copy(lowerRest[k]).applyMatrix4(jawMatrix);
    for (let r = 0; r < rows; r++) {
      const f = r / WEB_ROWS, sag = Math.sin(Math.PI * f);
      for (let k = 0; k < cols; k++) {
        p.lerpVectors(upper[k], lower[k], f);
        p.x *= 1 - WEB_SAG * sag;
        p.z -= WEB_EDGE_CURL * sag * Math.pow(k / WEB_COLUMNS, 3);
        const v = (r * cols + k) * 3; pos[v] = p.x; pos[v + 1] = p.y; pos[v + 2] = p.z;
      }
    }
    g.attributes.position.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
  };
}

export function createMouth(head, jaw, M) {
  createThroat(head, M);
  const webs = [-1, 1].map(side => createCheekWeb(head, M, side));
  function updateMouth() {
    jaw.updateMatrix();
    for (const update of webs) update(jaw.matrix);
  }
  updateMouth();
  return updateMouth;
}
