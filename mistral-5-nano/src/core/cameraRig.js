// Mouse-wheel zoom toward the point under the pointer, smoothed over a few frames, plus collision so the
// orbiting camera never ends up inside the dragon or under the cliff. Orbit and pan dragging stay with OrbitControls;
// a pan slides camera and target together, so it skips collision and the view never jumps toward an occluder.
// Zooming only slides the camera; it never turns it, and the camera stays put once the zoom has settled.
import * as THREE from 'three';
import { resetView } from './camera.js';
import { createCameraCollision } from './cameraCollision.js';

const ZOOM_PER_WHEEL_PIXEL = .0016;  // log-scale zoom per pixel of wheel delta (~15% per notch)
const MAX_ZOOM_PER_EVENT = .4;       // caps fast trackpads and high-resolution wheels
const ZOOM_RESPONSE = 13;            // how quickly queued zoom is applied (1/s)
const ZOOM_SETTLED = 1e-4;           // queued zoom below this is dropped, so the camera comes to rest
const MIN_SURFACE_DISTANCE = .3;     // closest the camera gets to the point being zoomed at
const MOVED_EPSILON = 1e-12;         // squared distance below which the camera counts as not moved

const _ndc = new THREE.Vector2(), _ray = new THREE.Ray(), _offset = new THREE.Vector3(), _forward = new THREE.Vector3();
const _targetBefore = new THREE.Vector3();

export function createCameraRig({ camera, controls, colliders }) {
  const collision = createCameraCollision(colliders);
  const canvas = controls.domElement;
  // `wanted` is where orbit and zoom put the camera; `placed` is where it really is after collision.
  const anchor = new THREE.Vector3(), wanted = camera.position.clone(), placed = camera.position.clone();
  let pendingZoom = 0, wantedRadius = camera.position.distanceTo(controls.target);

  function rayThroughPointer(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    _ndc.set((clientX - rect.left) / rect.width * 2 - 1, -(clientY - rect.top) / rect.height * 2 + 1);
    _ray.origin.copy(camera.position);
    _ray.direction.set(_ndc.x, _ndc.y, .5).unproject(camera).sub(camera.position).normalize();
    return _ray;
  }

  // Captured before OrbitControls sees the wheel, so its own centred dolly never runs. Pinch zoom stays with it.
  // The anchor is a fixed point in the world on the ray under the pointer: the surface it hits, or a point at
  // orbit distance over empty sky.
  function onWheel(event) {
    if (event.target !== canvas) return;
    event.preventDefault(); event.stopImmediatePropagation();
    const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
    const step = THREE.MathUtils.clamp(pixels * ZOOM_PER_WHEEL_PIXEL, -MAX_ZOOM_PER_EVENT, MAX_ZOOM_PER_EVENT);
    if (Math.sign(step) !== Math.sign(pendingZoom)) pendingZoom = 0;
    const ray = rayThroughPointer(event.clientX, event.clientY);
    const hit = collision.pick(ray, controls.maxDistance * 2);
    if (hit) anchor.copy(hit.point); else ray.at(wantedRadius, anchor);
    pendingZoom += step;
  }
  addEventListener('wheel', onWheel, { capture: true, passive: false });

  // Scales camera and target about the anchor, like a map. The anchor lies on the pointer ray and the view
  // direction is unchanged, so the anchor keeps its place under the pointer.
  function zoomBy(factor) {
    const reach = camera.position.distanceTo(anchor);
    if (factor < 1 && reach * factor < MIN_SURFACE_DISTANCE) { factor = Math.min(1, MIN_SURFACE_DISTANCE / reach); pendingZoom = 0; }
    if (factor > 1 && reach * factor > controls.maxDistance) { factor = Math.max(1, controls.maxDistance / reach); pendingZoom = 0; }
    camera.position.sub(anchor).multiplyScalar(factor).add(anchor);
    controls.target.sub(anchor).multiplyScalar(factor).add(anchor);
    // Move the pivot just inside whatever is at screen centre, so dragging orbits around it. The view does not change.
    _forward.subVectors(controls.target, camera.position).normalize();
    _ray.origin.copy(camera.position); _ray.direction.copy(_forward);
    const pivot = collision.pivotAlong(_ray, controls.maxDistance);
    const radius = Math.min(pivot ? pivot.distance : camera.position.distanceTo(controls.target), controls.maxDistance);
    controls.target.copy(camera.position).addScaledVector(_forward, Math.max(radius, controls.minDistance));
  }

  // Collision is only resolved when orbit or zoom moves the camera. When nothing is being moved the camera stays
  // exactly where it is, even if the animated dragon moves around it.
  function update(dt) {
    // Start from the wanted spot (undoing the collision push), unless something else moved the camera.
    const movedElsewhere = camera.position.distanceToSquared(placed) > MOVED_EPSILON;
    if (movedElsewhere) wanted.copy(camera.position);
    camera.position.copy(wanted);
    _targetBefore.copy(controls.target);
    controls.update();
    if (controls.target.distanceToSquared(_targetBefore) > MOVED_EPSILON) {
      wanted.copy(camera.position); placed.copy(camera.position);
    }
    if (pendingZoom !== 0) {
      const step = pendingZoom * (1 - Math.exp(-ZOOM_RESPONSE * dt));
      pendingZoom -= step;
      if (Math.abs(pendingZoom) < ZOOM_SETTLED) pendingZoom = 0;
      zoomBy(Math.exp(step));
    }
    wantedRadius = camera.position.distanceTo(controls.target);
    if (movedElsewhere || camera.position.distanceToSquared(wanted) > MOVED_EPSILON) {
      wanted.copy(camera.position);
      _offset.subVectors(wanted, controls.target).divideScalar(wantedRadius);
      collision.placeCamera(controls.target, _offset, wantedRadius, placed);
    }
    camera.position.copy(placed);
    camera.lookAt(controls.target);
  }

  function reset() {
    pendingZoom = 0;
    resetView(camera, controls);
  }

  return { update, reset };
}
