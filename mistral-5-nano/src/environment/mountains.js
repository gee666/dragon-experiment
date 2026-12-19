// The land around the crag out to the horizon: rings of terrain around the cliff, fine near it and coarser with
// distance (each vertex covers about the same share of the screen), split into sectors so the parts behind
// the camera are culled. Heights come from terrainHeight.js, shading from terrainMaterial.js.
import * as THREE from 'three';
import { terrainHeight } from './terrainHeight.js';
import { createSunShadowBaker } from './terrainShadow.js';
import { createTerrainMaterial } from './terrainMaterial.js';
import { sunDirection } from './sun.js';

// Concentric zones: radius range (m), segments around (each a multiple of the zone inside it, so the rings
// meet without cracks), ring spacing as a share of the radius (at least minStep m), sectors, and height detail.
const ZONES = [
  { from: 2.5, to: 70, segments: 160, step: .03, minStep: .3, sectors: 1, detail: 7 },
  { from: 70, to: 1100, segments: 640, step: .022, minStep: 0, sectors: 8, detail: 7 },
  { from: 1100, to: 9500, segments: 1280, step: .024, minStep: 0, sectors: 16, detail: 5 },
];

function ringRadii({ from, to, step, minStep }) {
  const radii = [from];
  while (radii[radii.length - 1] < to) radii.push(Math.min(to, radii[radii.length - 1] + Math.max(minStep, radii[radii.length - 1] * step)));
  return radii;
}

// Positions of one zone as a (segments + 1) x rings grid; the inner ring is copied from the zone inside,
// interpolated along its edges, so both share exactly the same line.
function zonePositions(zone, radii, innerRing, innerSegments) {
  const columns = zone.segments + 1, positions = new Float32Array(columns * radii.length * 3);
  for (let j = 0; j < radii.length; j++) for (let i = 0; i < columns; i++) {
    const k = (j * columns + i) * 3;
    if (j === 0 && innerRing) {
      const at = i * innerSegments / zone.segments, i0 = Math.floor(at), i1 = Math.min(innerSegments, i0 + 1), f = at - i0;
      for (let c = 0; c < 3; c++) positions[k + c] = innerRing[i0 * 3 + c] + (innerRing[i1 * 3 + c] - innerRing[i0 * 3 + c]) * f;
      continue;
    }
    const angle = i / zone.segments * Math.PI * 2, x = Math.sin(angle) * radii[j], z = Math.cos(angle) * radii[j];
    positions[k] = x; positions[k + 1] = terrainHeight(x, z, zone.detail); positions[k + 2] = z;
  }
  return positions;
}

// Normals from the neighbouring grid points (wrapping around the ring), so sectors shade seamlessly.
function zoneNormals(positions, columns, rows) {
  const normals = new Float32Array(positions.length), at = (i, j) => (j * columns + i) * 3;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3();
  for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) {
    const left = at(i === 0 ? columns - 2 : i - 1, j), right = at(i === columns - 1 ? 1 : i + 1, j);
    const inner = at(i, Math.max(0, j - 1)), outer = at(i, Math.min(rows - 1, j + 1));
    a.fromArray(positions, outer).sub(b.fromArray(positions, inner));
    b.fromArray(positions, right).sub(n.fromArray(positions, left));
    n.crossVectors(a, b).normalize().toArray(normals, at(i, j));
  }
  return normals;
}

function sectorMesh(material, positions, normals, sunlight, columns, rows, first, last) {
  const width = last - first + 1, pick = (source, size) => {
    const out = new Float32Array(width * rows * size);
    for (let j = 0; j < rows; j++) out.set(source.subarray((j * columns + first) * size, (j * columns + last + 1) * size), j * width * size);
    return out;
  };
  const index = [];
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < width - 1; i++) {
    const k = j * width + i;
    index.push(k, k + width, k + 1, k + 1, k + width, k + width + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pick(positions, 3), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(pick(normals, 3), 3));
  geometry.setAttribute('sunlight', new THREE.BufferAttribute(pick(sunlight, 1), 1));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return new THREE.Mesh(geometry, material);
}

export function createMountains(scene, noiseTexture) {
  const material = createTerrainMaterial(noiseTexture);
  const group = new THREE.Group(), bakeSunlight = createSunShadowBaker(sunDirection);
  let innerRing = null, innerSegments = 0;
  for (const zone of ZONES) {
    const radii = ringRadii(zone), columns = zone.segments + 1, rows = radii.length;
    const positions = zonePositions(zone, radii, innerRing, innerSegments);
    const normals = zoneNormals(positions, columns, rows);
    const sunlight = bakeSunlight(positions);
    const span = zone.segments / zone.sectors;
    for (let s = 0; s < zone.sectors; s++) group.add(sectorMesh(material, positions, normals, sunlight, columns, rows, s * span, (s + 1) * span));
    innerRing = positions.subarray((rows - 1) * columns * 3);
    innerSegments = zone.segments;
  }
  scene.add(group);
  return group;
}
