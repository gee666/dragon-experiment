import * as THREE from 'three';
import { fireTex, smokeTex } from './materials.js';
import { V } from './helpers.js';

/* ============================================================
   FIRE EFFECTS — a roaring fire-breath: fast, dense jet particles with
   turbulence and a white-hot→orange→red colour ramp, darker trailing
   smoke, and a strong flickering mouth glow light.
   createFire(scene) returns { update(dt), emitFire, emitSmoke, mouthLight }
============================================================ */

function particleMaterial(tex, blending) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending,
    uniforms: { map: { value: tex } },
    vertexShader: `
      attribute float size; attribute float alpha; attribute vec3 pcolor;
      varying float vA; varying vec3 vC;
      void main(){
        vA = alpha; vC = pcolor;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size * (320.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D map; varying float vA; varying vec3 vC;
      void main(){
        vec4 t = texture2D(map, gl_PointCoord);
        gl_FragColor = vec4(vC, t.a * vA);
      }`
  });
}

class ParticlePool {
  constructor(scene, max, tex, blending) {
    this.max = max; this.particles = [];
    this.positions = new Float32Array(max * 3);
    this.colors = new Float32Array(max * 3);
    this.sizes = new Float32Array(max);
    this.alphas = new Float32Array(max);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('pcolor', new THREE.BufferAttribute(this.colors, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(this.sizes, 1));
    geo.setAttribute('alpha', new THREE.BufferAttribute(this.alphas, 1));
    this.points = new THREE.Points(geo, particleMaterial(tex, blending));
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.geo = geo;
  }
  emit(p) { if (this.particles.length < this.max) this.particles.push(p); }
  update(dt) {
    const alive = [];
    for (const p of this.particles) {
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vel.addScaledVector(p.accel, dt);
      if (p.homing && this.aim.live) {
        // steer back toward the live aim ray from the mouth, so the stream
        // bends and stays attached even while the head keeps moving
        guide.copy(this.aim.dir).multiplyScalar(p.t * p.reach)
          .add(this.aim.pos).sub(p.pos);
        const d = guide.length();
        if (d > 0.01) p.vel.addScaledVector(guide, p.steer * dt / d);
      }
      if (p.turb) {
        // cheap swirling turbulence so the jet flickers instead of gliding
        const w = p.t * p.turb.freq + p.turb.phase, a = p.turb.amp;
        p.vel.x += Math.sin(w * 1.7) * a * dt;
        p.vel.y += Math.sin(w * 2.3 + 1.9) * a * 0.6 * dt;
        p.vel.z += Math.cos(w * 1.3) * a * dt;
      }
      p.pos.addScaledVector(p.vel, dt);
      p.t = 1 - p.life / p.maxLife;
      alive.push(p);
    }
    this.particles = alive;
    for (let i = 0; i < this.max; i++) {
      if (i < alive.length) {
        const p = alive[i];
        this.positions.set([p.pos.x, p.pos.y, p.pos.z], i * 3);
        const c = p.colorFn(p.t);
        this.colors.set([c.r, c.g, c.b], i * 3);
        this.sizes[i] = p.sizeFn(p.t);
        this.alphas[i] = p.alphaFn(p.t);
      } else {
        this.alphas[i] = 0;
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.pcolor.needsUpdate = true;
    this.geo.attributes.size.needsUpdate = true;
    this.geo.attributes.alpha.needsUpdate = true;
  }
}

const lerpColor = (a, b, t) => a.clone().lerp(b, t);
const guide = new THREE.Vector3();   // scratch vector for homing steering
const FIRE_WHITE = new THREE.Color(0xfff8dc);   // white-hot core mid-column
const FIRE_GOLD = new THREE.Color(0xffd23e);
const FIRE_MID = new THREE.Color(0xff7a14);
const FIRE_END = new THREE.Color(0xb82200);     // dying red licks
const SMOKE_DARK = new THREE.Color(0x3c3631);
const SMOKE_FADE = new THREE.Color(0x1e1a17);

/** Gold→white-hot→orange→red ramp shared by every flame particle; the
 *  brightest band sits mid-column so the stream reads as one solid flame
 *  instead of a white flash at the jaws. */
function flameColor(t, start) {
  if (t < 0.35) return lerpColor(start, FIRE_WHITE, t / 0.35);
  if (t < 0.7) return lerpColor(FIRE_WHITE, FIRE_MID, (t - 0.35) / 0.35);
  return lerpColor(FIRE_MID, FIRE_END, (t - 0.7) / 0.3);
}

export function createFire(scene) {
  const mouthLight = new THREE.PointLight(0xff8830, 0, 26, 1.8);  // fire glow on face, chest and rock
  scene.add(mouthLight);
  // live mouth position/direction, refreshed every frame by animation.js;
  // fire particles steer toward it so the stream never detaches
  const aim = { pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1), live: false };

  const firePool = new ParticlePool(scene, 1600, fireTex, THREE.AdditiveBlending);
  const smokePool = new ParticlePool(scene, 450, smokeTex, THREE.NormalBlending);
  firePool.aim = aim;
  smokePool.aim = aim;

  /** One flame particle: a fast, tight jet core or a bigger lick that
   *  peels off it. Emitted densely enough that the sprites overlap into
   *  one continuous column — no visible separate dots. Gentle turbulence
   *  rolls the surface without scattering the column into beads.
   *  dtStep is the emission window this frame covers; particles are
   *  scattered along it so the column stays solid even at low frame rates. */
  function emitFireParticle(origin, dir, dtStep = 1 / 60) {
    const core = Math.random() < 0.6;
    // slower jet than a hose blast: particles stay near the head long
    // enough that the column never separates into detached puffs
    const speed = core ? 7.5 + Math.random() * 2 : 6 + Math.random() * 2.5;
    const spread = core ? 0.06 : 0.1;
    const vel = dir.clone().multiplyScalar(speed).add(V(
      (Math.random() - 0.5) * spread * speed,
      (Math.random() - 0.5) * spread * speed + 0.05,
      (Math.random() - 0.5) * spread * speed));
    const start = core ? FIRE_GOLD : FIRE_MID;   // gold core, orange curling edges
    firePool.emit({
      pos: origin.clone().addScaledVector(dir, Math.random() * speed * dtStep)
        .add(V((Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.12)),
      vel, accel: V(0, 0.45, 0),
      turb: { amp: core ? 1.8 : 2.6, freq: 5 + Math.random() * 3, phase: Math.random() * Math.PI * 2 },
      life: core ? 0.4 + Math.random() * 0.3 : 0.5 + Math.random() * 0.3, maxLife: 1,
      t: 0,
      colorFn: t => flameColor(t, start),
      sizeFn: t => (core ? 0.6 : 0.75) + t * 1.3,
      alphaFn: t => t < 0.05 ? t / 0.05 : 1 - Math.pow((t - 0.05) / 0.95, 1.6),
      homing: true, steer: 12, reach: speed * (core ? 0.55 : 0.65)
    });
  }
  function emitSmokeParticle(origin, dir, dtStep = 1 / 60) {
    const speed = 2.5 + Math.random() * 1.5;    // dark smoke billows at the far end of the column
    const vel = dir.clone().multiplyScalar(speed).add(V(
      (Math.random() - 0.5) * 1.0, 0.5 + Math.random() * 0.6, (Math.random() - 0.5) * 1.0));
    smokePool.emit({
      pos: origin.clone().addScaledVector(dir, 2.5 + Math.random() * 2.5 + Math.random() * speed * dtStep)
        .add(V((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.6)),
      vel, accel: V((Math.random() - 0.5) * 0.4, 0.6, (Math.random() - 0.5) * 0.4),
      turb: { amp: 1.6, freq: 2.5 + Math.random() * 2, phase: Math.random() * Math.PI * 2 },
      life: 2.2 + Math.random() * 1.3, maxLife: 1,
      t: 0,
      colorFn: t => lerpColor(SMOKE_DARK, SMOKE_FADE, t),
      sizeFn: t => 0.8 + t * 3.0,
      alphaFn: t => (t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.88) * 0.5,
      homing: true, steer: 3, reach: speed * 2
    });
  }

  return {
    mouthLight,
    emitFire: emitFireParticle,
    emitSmoke: emitSmokeParticle,
    setAim(pos, dir) {
      aim.pos.copy(pos); aim.dir.copy(dir); aim.live = true;
    },
    update(dt) {
      firePool.update(dt);
      smokePool.update(dt);
    }
  };
}