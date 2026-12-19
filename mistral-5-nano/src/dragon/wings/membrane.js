// One panel of wing membrane: a grid stretched between edge A (column c = 0) and edge B (c = 1), from the wrist
// (row s = 0) to its far end (s = 1). Each edge is either held by bone (or the body) or free. The free end is
// scalloped in towards the wrist and slightly ragged; the skin sags between the bones, carries soft creases
// fanning out from the wrist, and flutters and billows as the wing moves (see place()).
// Each vertex also carries `membrane` = (distance to the nearest held edge, distance to the nearest free edge, c, s),
// measured at rest, which the membrane material uses for thickness, hem and wrinkles.
// A panel can be pinned to a bone it passes close to (see pin()): there the skin is held at the bone's depth, so it
// runs into the bone instead of passing over it.
import * as THREE from 'three';
import { TAU, V3, smoothstep } from '../../lib/math.js';
import { seededRandom } from '../../lib/random.js';

export const EDGE = { held: 0, free: 1 };
const FAR = 10;                         // distance given when a panel has no edge of a kind

const SCALLOP_POWER = 3;                // the pull towards the wrist grows as s^SCALLOP_POWER
const BILLOW_REACH = 1.15;              // the sag rises over s in [0, 1 / BILLOW_REACH] and stays up to the end
// The free end wanders in and out by up to RAGGED.amount (wing units), a sum of waves across the panel, over the
// last rows only (weight s^RAGGED.power).
const RAGGED = { amount: .028, waves: [3, 7, 13, 23], power: 10 };
// Creases fanning out from the wrist: half-waves across the panel, depth, fade along it ((1 - s)^fade), and the
// stretch next to the wrist (s < start) where the panel is too narrow for them and they grow in.
const CREASES = { halfWaves: 9, depth: .006, fade: 2, slackDepth: .05, start: .1 };
// Flutter: waves across and along the panel running out to the free end; amplitude grows towards the end.
const FLUTTER = { across: 1.6, along: 2.2, speed: 6.5, power: 1.5 };
const SLACK_SAG = .5;                   // extra sag per unit of slack (fraction the free end is shorter than at rest)
const PIN_EDGE_COLUMNS = 3;             // a pin eases in over this many columns from the panel's own held edges

const STILL = { sag: 0, flutter: 0, time: 0 };

// edges: { a, b, end } kinds (EDGE.held / EDGE.free); seed: for the panel's own ragged edge and phases.
export function createMembranePanel(parent, material, { rows, cols, edges, seed }) {
  const stride = cols + 1, count = (rows + 1) * stride;
  const pos = new Float32Array(count * 3), uv = new Float32Array(count * 2), info = new Float32Array(count * 4), index = [];
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
    const k = i * stride + j;
    info[k * 4 + 2] = j / cols; info[k * 4 + 3] = i / rows;
    if (i < rows && j < cols) index.push(k, k + stride, k + 1, k + 1, k + stride, k + stride + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute('membrane', new THREE.BufferAttribute(info, 4));
  const normals = new Float32Array(count * 3);
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);

  const random = seededRandom(seed);
  const phases = RAGGED.waves.map(() => random() * TAU), creasePhase = random() * TAU, flutterPhase = random() * TAU;
  const ragged = Array.from({ length: stride }, (_, j) => {
    const c = j / cols;
    return RAGGED.amount * RAGGED.waves.reduce((sum, f, k) => sum + Math.sin(f * c * TAU + phases[k]) / (k + 1), 0) / 1.6;
  });

  // Per column: the bulge across the panel (0 at the edges) and the crease pattern.
  const across = Array.from({ length: stride }, (_, j) => Math.sin(Math.PI * j / cols));
  const creases = across.map((a, j) => a * Math.sin(Math.PI * CREASES.halfWaves * j / cols + creasePhase));

  const P = V3(0, 0, 0), toEnd = V3(0, 0, 0), normal = V3(0, 0, 0), e1 = V3(0, 0, 0), e2 = V3(0, 0, 0), toBone = V3(0, 0, 0);
  // Pins: per vertex, the nearest point of the pinned bone (wing coordinates) and how firmly it holds the skin.
  const pinPoint = new Float32Array(count * 3), pinWeight = new Float32Array(count);
  let pinned = false;
  let restSpan = 0;
  const endSpan = (A, B) => A[rows].distanceTo(B[rows]);

  // A, B: rows + 1 points along each edge. shape: { toward (scallop target), scallop, billow (rest sag) }.
  // motion: { sag (extra sag, may be negative), flutter (amplitude), time }.
  function place(A, B, { toward, scallop, billow }, motion = STILL) {
    e1.subVectors(A[rows], A[0]); e2.subVectors(B[rows], B[0]);
    normal.crossVectors(e1, e2).normalize();
    if (normal.z > 0) normal.negate();
    const slack = restSpan ? Math.max(0, 1 - endSpan(A, B) / restSpan) : 0;
    const sag = billow + motion.sag + SLACK_SAG * slack, crease = CREASES.depth + CREASES.slackDepth * slack;
    for (let i = 0; i <= rows; i++) {
      const s = i / rows, rise = Math.sin(Math.PI * Math.min(1, s * BILLOW_REACH)), edge = Math.pow(s, RAGGED.power);
      const fade = Math.pow(1 - s, CREASES.fade) * Math.min(1, s / CREASES.start), flutterRamp = Math.pow(s, FLUTTER.power);
      const pull = scallop * Math.pow(s, SCALLOP_POWER), wave = TAU * FLUTTER.along * s - FLUTTER.speed * motion.time + flutterPhase;
      for (let j = 0; j <= cols; j++) {
        const c = j / cols, bulge = across[j], k = (i * stride + j) * 3;
        P.lerpVectors(A[i], B[i], c).lerp(toward, pull * bulge);
        if (edges.end === EDGE.free) P.addScaledVector(toEnd.subVectors(toward, P).normalize(), ragged[j] * edge * bulge);
        let lift = sag * bulge * rise + crease * fade * creases[j];
        lift += motion.flutter * bulge * flutterRamp * Math.sin(TAU * FLUTTER.across * c + wave);
        P.addScaledVector(normal, lift);
        const w = pinned ? pinWeight[k / 3] : 0;
        if (w > 0) P.addScaledVector(normal, w * toBone.fromArray(pinPoint, k).sub(P).dot(normal));
        pos[k] = P.x; pos[k + 1] = P.y; pos[k + 2] = P.z;
      }
    }
    geometry.attributes.position.needsUpdate = true;
    gridNormals();
    geometry.computeBoundingSphere();
  }

  // Vertex normals from the grid: along the panel crossed with across it, by central differences (one-sided at the
  // borders), the same way round as the triangles face. Where the panel meets in a point (at the wrist) there is no
  // width to measure, and the vertex takes the normal of the next row.
  function gridNormals() {
    for (let i = rows; i >= 0; i--) for (let j = 0; j <= cols; j++) {
      const k = (i * stride + j) * 3;
      const a0 = (Math.max(0, i - 1) * stride + j) * 3, a1 = (Math.min(rows, i + 1) * stride + j) * 3;
      const c0 = (i * stride + Math.max(0, j - 1)) * 3, c1 = (i * stride + Math.min(cols, j + 1)) * 3;
      const ax = pos[a1] - pos[a0], ay = pos[a1 + 1] - pos[a0 + 1], az = pos[a1 + 2] - pos[a0 + 2];
      const cx = pos[c1] - pos[c0], cy = pos[c1 + 1] - pos[c0 + 1], cz = pos[c1 + 2] - pos[c0 + 2];
      const nx = ay * cz - az * cy, ny = az * cx - ax * cz, nz = ax * cy - ay * cx, length = Math.hypot(nx, ny, nz);
      if (length > 1e-9) { normals[k] = nx / length; normals[k + 1] = ny / length; normals[k + 2] = nz / length; }
      else if (i < rows) normals.copyWithin(k, k + stride * 3, k + stride * 3 + 3);
      else normal.toArray(normals, k);
    }
    geometry.attributes.normal.needsUpdate = true;
  }

  // Measures the distances to the held and free edges over the panel as it is now (call once, at rest).
  function measure(A, B) {
    restSpan = endSpan(A, B);
    const dist = (k0, k1) => Math.hypot(pos[k0 * 3] - pos[k1 * 3], pos[k0 * 3 + 1] - pos[k1 * 3 + 1], pos[k0 * 3 + 2] - pos[k1 * 3 + 2]);
    const fromA = new Float32Array(count), fromB = new Float32Array(count), fromEnd = new Float32Array(count);
    for (let i = 0; i <= rows; i++) {
      for (let j = 1; j <= cols; j++) fromA[i * stride + j] = fromA[i * stride + j - 1] + dist(i * stride + j, i * stride + j - 1);
      for (let j = cols - 1; j >= 0; j--) fromB[i * stride + j] = fromB[i * stride + j + 1] + dist(i * stride + j, i * stride + j + 1);
    }
    for (let i = rows - 1; i >= 0; i--) for (let j = 0; j <= cols; j++) fromEnd[i * stride + j] = fromEnd[(i + 1) * stride + j] + dist(i * stride + j, (i + 1) * stride + j);
    const nearest = (kind, k) => Math.min(edges.a === kind ? fromA[k] : FAR, edges.b === kind ? fromB[k] : FAR, edges.end === kind ? fromEnd[k] : FAR);
    for (let k = 0; k < count; k++) { info[k * 4] = nearest(EDGE.held, k); info[k * 4 + 1] = nearest(EDGE.free, k); }
    geometry.attributes.membrane.needsUpdate = true;
  }

  // Pins the panel, as it is placed now (at rest), to a bone: line is the bone's centre line (points, wing coordinates).
  // Skin that lies within `hold` of the line, measured in the panel's plane, is held at the line's depth; the hold
  // eases off out to `reach`. Next to its own held edges the panel stays where its bones put it.
  function pin(line, hold, reach) {
    const fromEdge = (kind, columns) => kind === EDGE.held ? Math.min(1, columns / PIN_EDGE_COLUMNS) : 1;
    const q = V3(0, 0, 0), d = V3(0, 0, 0), seg = V3(0, 0, 0), best = V3(0, 0, 0);
    for (let k = 0; k < count; k++) {
      P.fromArray(pos, k * 3);
      let nearest = Infinity;
      for (let m = 0; m < line.length - 1; m++) {
        seg.subVectors(line[m + 1], line[m]);
        const h = THREE.MathUtils.clamp(d.subVectors(P, line[m]).dot(seg) / Math.max(1e-9, seg.lengthSq()), 0, 1);
        q.copy(line[m]).addScaledVector(seg, h);
        d.subVectors(P, q); d.addScaledVector(normal, -d.dot(normal));
        if (d.lengthSq() < nearest) { nearest = d.lengthSq(); best.copy(q); }
      }
      best.toArray(pinPoint, k * 3);
      const j = k % stride;
      pinWeight[k] = (1 - smoothstep(hold, reach, Math.sqrt(nearest))) * fromEdge(edges.a, j) * fromEdge(edges.b, cols - j);
    }
    pinned = true;
  }

  // Texture coordinates from the vertex positions as they are now: chart(x, y, z) -> [u, v].
  function mapUV(chart) {
    for (let k = 0; k < count; k++) { const m = chart(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]); uv[k * 2] = m[0]; uv[k * 2 + 1] = m[1]; }
    geometry.attributes.uv.needsUpdate = true;
  }

  // Grid lines as point lists (current positions): either edge, the free end, or the outline all round.
  const vertex = (i, j) => { const k = (i * stride + j) * 3; return V3(pos[k], pos[k + 1], pos[k + 2]); };
  const column = j => Array.from({ length: rows + 1 }, (_, i) => vertex(i, j));
  const row = i => Array.from({ length: stride }, (_, j) => vertex(i, j));
  const outline = () => [...column(0), ...row(rows).slice(1), ...column(cols).reverse().slice(1), ...row(0).reverse().slice(1, -1)];

  // Middle of the panel at rest and its current sag direction, for the wing's motion (index.js).
  const centre = () => vertex(rows >> 1, cols >> 1);

  return { mesh, place, measure, pin, mapUV, column, row, outline, centre, normal, edges, rows, cols };
}
