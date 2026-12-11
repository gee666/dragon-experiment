import * as THREE from 'three';
import { SKIN_BACK_TINT, SKIN_BELLY_TINT, SKIN_TIP_TINT } from './materials.js';

/* ============================================================
   Shared geometry helpers used by the dragon body-part modules
============================================================ */

export const V = (x, y, z) => new THREE.Vector3(x, y, z);

const _tint = new THREE.Color();

/** Paint a per-vertex colour attribute from a function of the local position. */
function paintTints(geo, colorAt) {
  const p = geo.attributes.position, colors = [];
  for (let i = 0; i < p.count; i++) {
    colorAt(_tint, p.getX(i), p.getY(i), p.getZ(i));
    colors.push(_tint.r, _tint.g, _tint.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geo;
}

/** Countershade a geometry by local height: dark on top, light warm below.
 *  Used for blobs, cones and any mesh whose up axis is +y. */
export function tintByHeight(geo) {
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox;
  const minY = min.y, maxY = max.y;
  const span = Math.max(maxY - minY, 1e-6);
  return paintTints(geo, (tint, _x, y) => {
    const up = THREE.MathUtils.smoothstep((y - minY) / span, 0.2, 0.8);
    tint.copy(SKIN_BELLY_TINT).lerp(SKIN_BACK_TINT, up);
  });
}

/** Ellipsoid "blob" from a sphere, scaled and shadow-ready. */
export function blob(r, sx, sy, sz, mat) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), mat);
  tintByHeight(m.geometry);
  m.scale.set(sx, sy, sz);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

/** Tapered cylinder spanning from point a to point b. */
export function boneBetween(a, b, r1, r2, mat) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(r2, r1, len, 10);
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  m.castShadow = true;
  return m;
}

/** World units covered by one texture tile on body tubes (before the
 *  material's own repeat), keeping scale sizes square along any curve. */
export const BODY_TILE = 1.2;

/**
 * Smooth body tube — elliptical rings along a curve with per-ring
 * width/height shaping. Ring point at angle a:
 *   P + right·cos(a)·w + up·sin(a)·h
 * where right = +x and up = normalize(right × tangent), which keeps
 * rings square to curves lying in the YZ plane. radii interpolate
 * linearly through the control values; the mesh exposes
 * userData.radiusAt(t) for placing surface details.
 * opts.throatAt(t) swells the +sin(a) half of each ring (the front of
 * an upward-facing neck curve); opts.uvScaleAt(a) scales texture
 * density per ring angle so scale size can vary around the body;
 * opts.bellyDir(v) names the world direction the light belly faces, so
 * countershading stays correct on curves that run vertically or sideways.
 */
export function bodyTube(points, radii, mat, opts = {}) {
  const segments = opts.segments ?? 36, radial = opts.radial ?? 22;
  const widthAt = opts.widthAt ?? (() => 1);
  const heightAt = opts.heightAt ?? (() => 1);
  const throatAt = opts.throatAt ?? (() => 0);
  const bellyDir = opts.bellyDir ?? null;
  const uvScaleAt = opts.uvScaleAt ?? null;
  const curve = Array.isArray(points) ? new THREE.CatmullRomCurve3(points) : points;
  const len = curve.getLength();
  const radiusAt = t => {
    const f = t * (radii.length - 1);
    const i = Math.min(Math.floor(f), radii.length - 2);
    return THREE.MathUtils.lerp(radii[i], radii[i + 1], f - i);
  };
  const avgR = radii.reduce((s, r) => s + r, 0) / radii.length;
  const positions = [], uvs = [], colors = [], indices = [];
  const right = new THREE.Vector3(1, 0, 0);
  const tangent = new THREE.Vector3(), up = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const P = curve.getPoint(t);
    curve.getTangent(t, tangent);
    up.crossVectors(right, tangent).normalize();
    const r = radiusAt(t), w = r * widthAt(t), h = r * heightAt(t);
    const throat = throatAt(t);
    // belly direction for this ring: explicit world vector, or the ring's up
    const bx = bellyDir ? bellyDir.x : 0, by = bellyDir ? bellyDir.y : up.y, bz = bellyDir ? bellyDir.z : up.z;
    for (let j = 0; j <= radial; j++) {
      const a = j / radial * Math.PI * 2;
      const hA = h * (1 + throat * Math.max(0, Math.sin(a)));
      const ox = Math.cos(a) * w, oy = Math.sin(a) * hA * up.y, oz = Math.sin(a) * hA * up.z;
      positions.push(P.x + ox, P.y + oy, P.z + oz);
      const d = uvScaleAt ? uvScaleAt(a) : 1;
      uvs.push(j / radial * (Math.PI * 2 * avgR / BODY_TILE) * d, t * len / BODY_TILE * d);
      // countershading: dark toward the back, light warm toward the belly
      const tUp = THREE.MathUtils.smoothstep((ox * bx + oy * by + oz * bz) / Math.max(r, 1e-6), -0.5, 0.65);
      _tint.copy(SKIN_BELLY_TINT).lerp(SKIN_BACK_TINT, tUp);
      colors.push(_tint.r, _tint.g, _tint.b);
    }
  }
  for (let i = 0; i < segments; i++)
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j, b = a + radial + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true; m.receiveShadow = true;
  m.userData.radiusAt = radiusAt;
  return m;
}

/** Push every vertex along its normal by sculpt(point, normal) → distance,
 *  then refresh normals. Shapes anatomy into an existing surface. */
export function sculpt(mesh, fn) {
  const p = mesh.geometry.attributes.position, n = mesh.geometry.attributes.normal;
  const v = new THREE.Vector3(), nv = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); nv.fromBufferAttribute(n, i);
    v.addScaledVector(nv, fn(v, nv));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  p.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
  return mesh;
}

/**
 * Tapered tube — rings of decreasing radius along a curve.
 * Used for horns, muzzle, jaw, wing bones and frill spines.
 */
export function taperedTube(points, radii, mat, opts = {}) {
  const segSeg = opts.segments ?? 18, radialSeg = opts.radial ?? 12, ridge = opts.ridge ?? 0;
  const ridgeFreq = opts.ridgeFreq ?? 30;
  const tipTint = opts.tipTint ?? SKIN_TIP_TINT;
  const twist = opts.twist ?? 0;   // spiral twist of the ring pattern
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(segSeg, false);
  const radiusAt = t => {
    const f = t * (radii.length - 1);
    const i = Math.min(Math.floor(f), radii.length - 2);
    return THREE.MathUtils.lerp(radii[i], radii[i + 1], f - i);
  };
  const positions = [], colors = [], uvs = [], indices = [];
  const avgR = radii.reduce((s, r) => s + r, 0) / radii.length;
  const curveLen = curve.getLength();
  for (let i = 0; i <= segSeg; i++) {
    const t = i / segSeg;
    const P = curve.getPoint(t);
    let r = radiusAt(t);
    if (ridge) r *= 1 + ridge * Math.sin(t * ridgeFreq);   // growth-ring ridges
    const N = frames.normals[i], B = frames.binormals[i];
    // tips darken toward keratin
    _tint.setRGB(1, 1, 1).lerp(tipTint, THREE.MathUtils.smoothstep(t, 0.55, 1) * 0.7);
    for (let j = 0; j <= radialSeg; j++) {
      const a = j / radialSeg * Math.PI * 2 + t * twist;
      positions.push(
        P.x + r * (Math.cos(a) * N.x + Math.sin(a) * B.x),
        P.y + r * (Math.cos(a) * N.y + Math.sin(a) * B.y),
        P.z + r * (Math.cos(a) * N.z + Math.sin(a) * B.z));
      colors.push(_tint.r, _tint.g, _tint.b);
      uvs.push(j / radialSeg * (Math.PI * 2 * avgR / BODY_TILE), t * curveLen / BODY_TILE);
    }
  }
  for (let i = 0; i < segSeg; i++)
    for (let j = 0; j < radialSeg; j++) {
      const a = i * (radialSeg + 1) + j, b = a + radialSeg + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  return m;
}