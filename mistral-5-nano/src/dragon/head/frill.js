// Cheek frill: broad, back-curved spines fanning out behind the jaw hinge from a raised cheek crest,
// joined by webs of skin with a scalloped free edge, plus one spine on each side of the lower jaw.
// The spines are rooted inside the head like the horns, and their roots take on the skin colour.
import * as THREE from 'three';
import { lerp, V3 } from '../../lib/math.js';
import { curvePts } from '../../lib/sweep.js';
import { horn } from './horns.js';

// +x side, from the top of the crest down. The first point sits on the skin.
const SPINES = [
  { path: [[.3,.01,.07],[.39,.05,-.05],[.47,.07,-.17],[.52,.06,-.28]], radius: .046 },
  { path: [[.31,-.04,.03],[.41,-.05,-.09],[.49,-.08,-.21],[.53,-.11,-.32]], radius: .042 },
  { path: [[.3,-.09,-.01],[.38,-.14,-.12],[.44,-.21,-.23],[.46,-.27,-.32]], radius: .037 },
  { path: [[.27,-.13,-.06],[.33,-.2,-.15],[.36,-.28,-.24],[.37,-.35,-.31]], radius: .032 },
];
const JAW_SPINE = { path: [[.2,-.15,.05],[.29,-.21,-.08],[.35,-.28,-.2],[.37,-.34,-.3]], radius: .045 };
const SPINE_FLAT = .45;                  // blades are thin across the fan and wide within it
const ROOT_TINT = [.06, .05, .03], TIP_TINT = [.24, .19, .13];
const spineTint = t => { const k = Math.pow(t, 2); return ROOT_TINT.map((c, n) => lerp(c, TIP_TINT[n], k)); };

const WEB_ROWS = 16, WEB_COLUMNS = 10, WEB_SAMPLES = 40;
const WEB_REACH = [.9, .66];            // how far up the spines the web reaches: at a spine, and midway between two
const WEB_BILLOW = .012;
const WEB_ROOT = .05;                    // the web starts this far before the skin point, inside the head

// Spine centreline as evenly spaced points, starting slightly inside the head.
function spineLine(path) {
  const [x, y, z] = path[0], dir = V3(...path[1]).sub(V3(...path[0])).normalize();
  return curvePts([V3(x, y, z).addScaledVector(dir, -WEB_ROOT), ...path.map(p => V3(...p))], WEB_SAMPLES);
}
const along = (line, s) => { const f = s * (line.length - 1), i = Math.min(line.length - 2, Math.floor(f)); return line[i].clone().lerp(line[i + 1], f - i); };

// A web of skin between two neighbouring spines, scalloped between them and billowing slightly.
function web(parent, a, b, material) {
  const cols = WEB_COLUMNS + 1, rows = WEB_ROWS + 1, pos = [], uv = [], idx = [];
  const normal = new THREE.Vector3().crossVectors(a[a.length - 1].clone().sub(a[0]), b[0].clone().sub(a[0])).normalize();
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    const c = k / WEB_COLUMNS, s = r / WEB_ROWS, bulge = Math.sin(Math.PI * c);
    const reach = s * lerp(WEB_REACH[0], WEB_REACH[1], bulge);
    const p = along(a, reach).lerp(along(b, reach), c).addScaledVector(normal, WEB_BILLOW * bulge * Math.sin(Math.PI * s));
    pos.push(p.x, p.y, p.z); uv.push(c, s);
    if (r < WEB_ROWS && k < WEB_COLUMNS) { const v = r * cols + k; idx.push(v, v + cols, v + 1, v + 1, v + cols, v + cols + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, material); mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh);
}

export function createFrill(head, jaw, M) {
  for (const side of [-1, 1]) {
    const mirror = path => path.map(([x, y, z]) => [x * side, y, z]);
    const lines = SPINES.map(s => {
      horn(head, mirror(s.path), { radius: s.radius, flat: SPINE_FLAT, rings: false, tint: spineTint }, M.hornMat);
      return spineLine(mirror(s.path));
    });
    for (let k = 0; k < lines.length - 1; k++) web(head, lines[k], lines[k + 1], M.membraneMat);
    horn(jaw, mirror(JAW_SPINE.path), { radius: JAW_SPINE.radius, flat: SPINE_FLAT, rings: false, tint: spineTint }, M.hornMat);
  }
}
