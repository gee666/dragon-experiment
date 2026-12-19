// Keeps the orbiting camera out of the dragon and the cliff: a ray from the orbit target to the camera
// finds the surfaces in between, and the camera is moved just outside them.
import * as THREE from 'three';
import { buildTriangleBVH } from '../lib/triangleBVH.js';

const COLLIDER_REACH = 14;       // scene meshes farther than this from the origin (mountains, sky) never block the view
const SURFACE_CLEARANCE = .16;   // closest the camera may get to a surface, keeps the near plane out of it
const SEARCH_BEYOND = 2;         // how far past the wanted radius to look for the surface the target is buried in
const PIVOT_DEPTH = .15;         // an orbit pivot sits this far inside the surface it was placed on (at most half its thickness)
const SURFACE_EPSILON = 1e-3;    // step past a surface so a ray does not hit it again
const BVH_MIN_TRIANGLES = 1500;  // smaller meshes are cheap enough to ray cast directly
const GROUND_PROBE_LIFT = .6;    // the ground check looks down from this far above the camera (or the target, if higher)

const _sphere = new THREE.Sphere(), _inverse = new THREE.Matrix4(), _localRay = new THREE.Ray(), _localEnd = new THREE.Vector3();
const _normal = new THREE.Vector3(), _edge = new THREE.Vector3(), _instanceMatrix = new THREE.Matrix4();
const _justInside = new THREE.Vector3(), _rayEnd = new THREE.Vector3(), _sides = [];
const _probe = new THREE.Ray(), _down = new THREE.Vector3(0, -1, 0);

// Meshes with several material groups (skull, jaw) share one side setting across them.
const materialsOf = mesh => Array.isArray(mesh.material) ? mesh.material : [mesh.material];
const sideOf = mesh => materialsOf(mesh)[0].side;

// Meshes the camera must stay out of: { solids, ground }. `ground` (cliff, rocks) is the part of `solids` the camera
// must also stay above. Inside-out linings (BackSide) are skipped: their outer twin covers them, and so are see-through
// sheets on the dragon (the contact shadows under its feet).
export function collectColliders(scene, dragonGroup) {
  scene.updateMatrixWorld();
  const dragon = [], ground = [];
  dragonGroup.traverse(o => { if (o.isMesh && !materialsOf(o)[0].transparent) dragon.push(o); });
  for (const o of scene.children) {
    if (!o.isMesh || o.isInstancedMesh || materialsOf(o)[0].transparent) continue;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    _sphere.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
    if (_sphere.radius < COLLIDER_REACH && _sphere.center.length() < COLLIDER_REACH) ground.push(o);
  }
  const solids = [...dragon, ...ground].filter(m => sideOf(m) !== THREE.BackSide);
  for (const m of solids) {
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    if (m.isInstancedMesh && !m.boundingSphere) m.computeBoundingSphere();
  }
  return { solids, ground: ground.filter(m => solids.includes(m)) };
}

export function createCameraCollision({ solids, ground }) {
  const raycaster = new THREE.Raycaster(), rawHits = [], hits = [];
  // Big meshes get a BVH. Geometry that is re-swept every frame drops it on first use and falls back to three.js.
  const bvhs = new Map();
  for (const mesh of solids) {
    const { geometry } = mesh, triangles = (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;
    if (mesh.isInstancedMesh || triangles < BVH_MIN_TRIANGLES || bvhs.has(geometry)) continue;
    bvhs.set(geometry, { bvh: buildTriangleBVH(geometry), version: geometry.attributes.position.version });
  }
  const bvhFor = geometry => {
    const entry = bvhs.get(geometry);
    if (!entry) return null;
    if (entry.version === geometry.attributes.position.version) return entry.bvh;
    bvhs.delete(geometry); return null;
  };

  // Every surface crossing along the ray within `far`, sorted by distance: { distance, point, object, entering }.
  // `entering` is true when the ray goes into a solid; thin sheets (wing membranes) always count as entering.
  function cast(ray, far, bothSides, meshes = solids) {
    hits.length = 0;
    for (const mesh of meshes) {
      const { geometry } = mesh, side = sideOf(mesh);
      const sphere = mesh.isInstancedMesh ? mesh.boundingSphere : geometry.boundingSphere;
      _sphere.copy(sphere).applyMatrix4(mesh.matrixWorld);
      if (!ray.intersectsSphere(_sphere) || ray.origin.distanceTo(_sphere.center) > far + _sphere.radius) continue;
      const cull = !bothSides && side === THREE.FrontSide, sheet = side === THREE.DoubleSide;
      const bvh = bvhFor(geometry);
      if (bvh) castBVH(mesh, bvh, ray, far, cull, sheet);
      else castThree(mesh, ray, far, cull, sheet);
    }
    return hits.sort((p, q) => p.distance - q.distance);
  }

  function addHit(object, point, worldNormal, ray, sheet) {
    hits.push({ distance: ray.origin.distanceTo(point), point: point.clone(), object, entering: sheet || worldNormal.dot(ray.direction) < 0 });
  }

  function castBVH(mesh, bvh, ray, far, cull, sheet) {
    _inverse.copy(mesh.matrixWorld).invert();
    _localRay.copy(ray).applyMatrix4(_inverse);
    _localEnd.copy(ray.at(far, _rayEnd)).applyMatrix4(_inverse);
    bvh.intersectRay(_localRay, _localRay.origin.distanceTo(_localEnd), cull, (point, a, b, c) => {
      _normal.subVectors(c, b).cross(_edge.subVectors(a, b)).transformDirection(mesh.matrixWorld);
      addHit(mesh, point.clone().applyMatrix4(mesh.matrixWorld), _normal, ray, sheet);
    });
  }

  // Sides are forced to double only for the duration of the cast; they are restored before anything renders.
  function castThree(mesh, ray, far, cull, sheet) {
    const materials = materialsOf(mesh);
    materials.forEach((m, i) => { _sides[i] = m.side; });
    if (!cull) for (const m of materials) m.side = THREE.DoubleSide;
    raycaster.ray.copy(ray); raycaster.far = far;
    rawHits.length = 0; mesh.raycast(raycaster, rawHits);
    materials.forEach((m, i) => { m.side = _sides[i]; });
    for (const hit of rawHits) {
      if (!hit.face) continue;
      _normal.copy(hit.face.normal);
      if (hit.instanceId !== undefined) { mesh.getMatrixAt(hit.instanceId, _instanceMatrix); _normal.transformDirection(_instanceMatrix); }
      addHit(mesh, hit.point, _normal.transformDirection(mesh.matrixWorld), ray, sheet);
    }
  }

  // Cheap test that lets far-away views skip the ray cast: is the point inside any collider's bounding sphere?
  function nearAnyCollider(point) {
    for (const mesh of solids) {
      _sphere.copy(mesh.isInstancedMesh ? mesh.boundingSphere : mesh.geometry.boundingSphere).applyMatrix4(mesh.matrixWorld);
      if (_sphere.distanceToPoint(point) < SURFACE_CLEARANCE) return true;
    }
    return false;
  }

  // Distance from the target along `direction` where the camera can sit, as close to `radius` as possible.
  // Walks outward: leaving a solid (the target is buried in it) or meeting an obstacle too close to the target
  // moves the start of the free stretch past it; the first obstacle after that ends the free stretch.
  function resolveRadius(target, direction, radius) {
    _probe.origin.copy(target); _probe.direction.copy(direction);
    let freeFrom = SURFACE_CLEARANCE;
    for (const hit of cast(_probe, radius + SEARCH_BEYOND, true)) {
      const freeTo = hit.distance - SURFACE_CLEARANCE;
      if (hit.entering && freeTo >= freeFrom) return THREE.MathUtils.clamp(radius, freeFrom, freeTo);
      freeFrom = Math.max(freeFrom, hit.distance + SURFACE_CLEARANCE);
    }
    return Math.max(radius, freeFrom);
  }

  // The cliff top is an open surface, so a target sitting on it cannot tell whether the camera went under it:
  // a short look straight down settles that and lifts the camera back above.
  function keepAboveGround(position, target) {
    _probe.origin.set(position.x, Math.max(position.y, target.y) + GROUND_PROBE_LIFT, position.z); _probe.direction.copy(_down);
    const floor = cast(_probe, _probe.origin.y - position.y + SURFACE_CLEARANCE, false, ground)[0];
    if (floor && floor.point.y + SURFACE_CLEARANCE > position.y) position.y = floor.point.y + SURFACE_CLEARANCE;
  }

  // Puts the camera at `radius` from the target along `direction`, or as close to that as surfaces allow.
  function placeCamera(target, direction, radius, position) {
    position.copy(target).addScaledVector(direction, radius);
    if (!nearAnyCollider(position)) return;
    position.copy(target).addScaledVector(direction, resolveRadius(target, direction, radius));
    keepAboveGround(position, target);
  }

  // Nearest visible surface along a ray (front faces only, as rendered).
  function pick(ray, far) {
    return cast(ray, far, false)[0] || null;
  }

  // A point just inside the first visible surface along the ray: { distance, object }, or null if nothing is hit.
  const _through = new THREE.Ray();
  function pivotAlong(ray, far) {
    const hit = pick(ray, far);
    if (!hit) return null;
    const { distance: surface, object } = hit;
    _through.origin.copy(ray.at(surface + SURFACE_EPSILON, _justInside)); _through.direction.copy(ray.direction);
    const exits = cast(_through, PIVOT_DEPTH * 2, true);
    const thickness = exits.length ? exits[0].distance : PIVOT_DEPTH * 2;
    return { distance: surface + Math.min(PIVOT_DEPTH, thickness / 2), object };
  }

  return { placeCamera, pick, pivotAlong };
}
