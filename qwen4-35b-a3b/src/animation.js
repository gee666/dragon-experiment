import * as THREE from 'three';
import { LID_OPEN, LID_CLOSED } from './head.js';

/* ============================================================
   ANIMATION — living idle (breathing, wandering gaze, blinks,
   tail flicks, weight shift, wing settling), an articulated
   wing beat with a power downstroke and folded upstroke, and a
   rear-back → inhale → thrust fire-breath sequence. Drives
   every module through the handles built in main.js.
   startAnimation(world) returns { flap(), breatheFire() }.
============================================================ */

const WING_FOLD_Z = 0.6;          // folded baseline wing roll (rad)
const ELBOW_FOLD_REST = 0.16;     // relaxed joint bend at rest
const WRIST_FOLD_REST = 0.14;
const FLAP_DURATION = 2.6;        // seconds
const FLAP_FREQUENCY = 1.9;       // beats per second — heavy, powerful beat
const DOWNSTROKE_FRACTION = 0.45; // power stroke gets 45% of the beat, the
                                  // slower upstroke the rest
const FIRE_DURATION = 2.8;        // seconds — short dramatic wind-up, then FIRE
const FIRE_RATE = 1600;           // fire particles per second at full open
const SMOKE_RATE = 130;           // smoke particles per second at full open

const easeInOut = u => u * u * (3 - 2 * u);

/** Wing height through one beat: +1 top, -1 bottom. Fast powerful
 *  downstroke, slower upstroke — a real beat is not a sine wave. */
function strokeShape(phase) {
  const p = phase - Math.floor(phase);
  if (p < DOWNSTROKE_FRACTION) return 1 - 2 * easeInOut(p / DOWNSTROKE_FRACTION);
  return -1 + 2 * easeInOut((p - DOWNSTROKE_FRACTION) / (1 - DOWNSTROKE_FRACTION));
}

export function startAnimation(world) {
  const { REVIEW, torso, neck, wings, tail, fire, env } = world;
  const head = neck.head;
  const lids = head.lids;
  const bellyBase = torso.belly.map(m => m.scale.y);

  const clock = new THREE.Clock();
  let flapT = -1;      // >=0 while flapping
  let fireT = -1;      // >=0 while breathing fire
  let emitAccum = 0, smokeAccum = 0;
  let breathPhase = 0; // advanced irregularly so the breath never loops in phase

  // wandering idle targets, re-rolled on random intervals
  const look = { yaw: 0, pitch: 0 }, lookTarget = { yaw: 0.1, pitch: 0.04 };
  let tilt = 0, tiltTarget = 0.03, wingDrift = 0.02, wingTarget = 0.03;
  let lookTimer = 2, tiltTimer = 4, wingTimer = 6;
  let blinkTimer = 2.5, blinkT = -1, lidAngle = LID_OPEN;
  let flickTimer = 5, flickT = -1;

  const mouthPos = new THREE.Vector3(), breathDir = new THREE.Vector3();
  const rand = (a, b) => a + Math.random() * (b - a);
  const approach = (cur, target, k, dt) => cur + (target - cur) * (1 - Math.exp(-k * dt));

  function animate() {
    requestAnimationFrame(animate);
    const rawDt = clock.getDelta();
    const dt = Math.min(rawDt, 0.05);          // smoothed step for idle easing
    // real-time step for the state machines and particles, so the flap and
    // the fire breath play at wall-clock speed even on slow machines (a
    // heavy clamp would stretch them into slow motion at low frame rates)
    const simDt = Math.min(rawDt, 0.25);
    const t = REVIEW ? 0 : clock.elapsedTime;   // freeze idle sway in review views so shots stay sharp

    /* --- advance idle life (only off-review, so review shots stay sharp) --- */
    if (!REVIEW) {
      breathPhase += simDt * Math.PI * 2 * 0.3 * (1 + 0.25 * Math.sin(t * 0.11) + 0.12 * Math.sin(t * 0.037 + 2));
      lookTimer -= simDt;
      if (lookTimer <= 0) {
        lookTarget.yaw = rand(-0.45, 0.45); lookTarget.pitch = rand(-0.16, 0.2);
        lookTimer = rand(1.8, 4.5);
      }
      tiltTimer -= simDt;
      if (tiltTimer <= 0) { tiltTarget = rand(-0.1, 0.1); tiltTimer = rand(3, 7); }
      wingTimer -= simDt;
      if (wingTimer <= 0) { wingTarget = rand(-0.05, 0.08); wingTimer = rand(4, 9); }
      look.yaw = approach(look.yaw, lookTarget.yaw, 1.2, dt);
      look.pitch = approach(look.pitch, lookTarget.pitch, 1.2, dt);
      tilt = approach(tilt, tiltTarget, 0.9, dt);
      wingDrift = approach(wingDrift, wingTarget, 0.7, dt);

      blinkTimer -= simDt;
      if (blinkTimer <= 0 && blinkT < 0) { blinkT = 0; blinkTimer = rand(2.5, 6.5); }
      if (blinkT >= 0) {
        blinkT += simDt;
        const u = blinkT / 0.24;
        if (u >= 1) { blinkT = -1; lidAngle = LID_OPEN; }
        else lidAngle = THREE.MathUtils.lerp(LID_OPEN, LID_CLOSED, Math.sin(u * Math.PI));
      }

      flickTimer -= simDt;
      if (flickTimer <= 0 && flickT < 0) { flickT = 0; flickTimer = rand(4, 9); }
      if (flickT >= 0) { flickT += simDt; if (flickT > 1) flickT = -1; }
    }
    const breathe = Math.sin(breathPhase);

    /* --- fire-breath state machine: rear back and inhale, thrust and roar --- */
    let fireNeckX = 0, fireHeadX = 0, jawOpen = 0, fireOpen = 0, chestInflate = 0;
    if (fireT >= 0) {
      fireT += simDt;
      const k = fireT / FIRE_DURATION;
      if (k >= 1) { fireT = -1; }
      else {
        const S = THREE.MathUtils.smoothstep;
        const rear = S(k, 0, 0.1) * (1 - S(k, 0.2, 0.32));          // quick draw back to inhale
        const thrust = S(k, 0.22, 0.32) * (1 - S(k, 0.6, 0.85));    // drive forward into the blast
        jawOpen = S(k, 0.1, 0.24) * (1 - S(k, 0.68, 0.9));
        fireOpen = S(k, 0.3, 0.38) * (1 - S(k, 0.62, 0.86));      // ignition once the head has swung forward (~0.9s after the click)
        chestInflate = S(k, 0.02, 0.1) * (1 - S(k, 0.18, 0.3));     // chest swells while inhaling
        fireNeckX = -0.32 * rear + 0.1 * thrust;
        fireHeadX = -0.18 * rear + 0.05 * thrust + fireOpen * 0.025 * Math.sin(t * 26); // roar shudder
        if (fireOpen > 0.05) {
          head.mouthEmitter.getWorldPosition(mouthPos);
          head.group.getWorldDirection(breathDir);
          // aim slightly downward so the flame stretches forward against the
          // darker mountains instead of vanishing into the bright sky
          breathDir.y -= 0.2;
          breathDir.normalize();
          fire.setAim(mouthPos, breathDir);   // keep already-emitted fire attached to the moving mouth
          emitAccum += simDt * FIRE_RATE * fireOpen;
          while (emitAccum >= 1) { emitAccum -= 1; fire.emitFire(mouthPos, breathDir, simDt); }
          smokeAccum += simDt * SMOKE_RATE * fireOpen;
          while (smokeAccum >= 1) { smokeAccum -= 1; fire.emitSmoke(mouthPos, breathDir, simDt); }
          fire.mouthLight.position.copy(mouthPos).addScaledVector(breathDir, 0.6);
          fire.mouthLight.intensity = (18 + Math.random() * 12 + Math.sin(t * 31) * 5) * fireOpen;
          fire.mouthLight.color.setHSL(0.055 + Math.random() * 0.03, 1, 0.55);
        }
      }
    }
    if (fireT < 0) fire.mouthLight.intensity *= 0.85;

    /* --- wing beat: articulated fold, body reaction --- */
    let flapLift = 0, flapPitch = 0, flapHeave = 0, flapHeadPitch = 0, tailAmp = 1;
    let elbowFold = ELBOW_FOLD_REST + breathe * 0.02, wristFold = WRIST_FOLD_REST;
    if (flapT >= 0) {
      flapT += simDt;
      const k = flapT / FLAP_DURATION;
      if (k >= 1) { flapT = -1; }
      else {
        const env2 = Math.sin(Math.min(k * 1.15, 1) * Math.PI);     // ease in/out over the whole burst
        const phase = flapT * FLAP_FREQUENCY;
        const stroke = strokeShape(phase);
        flapLift = env2 * (0.75 * stroke + 0.25);                   // beats around the raised rest pose
        // elbow folds on the upstroke and spreads on the power stroke;
        // the wrist follows a beat behind so the membrane ripples
        elbowFold += env2 * (0.5 - 0.42 * stroke);
        wristFold += env2 * (0.28 - 0.25 * strokeShape(phase - 0.09));
        // the body answers each stroke: rises on the downstroke, the chest
        // heaves, head and tail counterbalance
        const p = phase - Math.floor(phase);
        const downWeight = p < DOWNSTROKE_FRACTION ? Math.sin((p / DOWNSTROKE_FRACTION) * Math.PI) : 0;
        flapLift += env2 * 0.18 * downWeight;
        flapPitch = -0.07 * env2 * stroke;
        flapHeave = env2 * downWeight;
        flapHeadPitch = env2 * 0.06 * stroke;
        tailAmp = 1 + env2 * 1.3;
      }
    }

    /* --- torso: breathing, weight shift, beat reaction --- */
    const weightShift = Math.sin(t * 0.21) * 0.6 + Math.sin(t * 0.083 + 1.7) * 0.4;
    torso.group.position.y = 1.55 + breathe * 0.03 + Math.sin(t * 0.13 + 0.6) * 0.01
      + flapLift * 0.22 + chestInflate * 0.02;
    torso.group.rotation.z = weightShift * 0.02 + Math.sin(t * 0.5) * 0.008;
    torso.group.rotation.x = Math.sin(t * 0.16 + 2.2) * 0.012 + flapPitch;

    // the fused body scales around its foot-level pivot, so the breath
    // swells the barrel while the feet stay planted on the rock
    torso.chest.scale.set(
      1 + breathe * 0.035 + chestInflate * 0.05,
      1 + breathe * 0.055 + chestInflate * 0.07 + flapHeave * 0.04,
      1 + breathe * 0.035 + chestInflate * 0.05);
    for (let i = 0; i < bellyBase.length; i++)
      torso.belly[i].scale.y = bellyBase[i] * (1 + breathe * 0.1 + chestInflate * 0.12);

    /* --- neck, head, gaze, blinks --- */
    neck.group.rotation.x = -0.02 + look.pitch * 0.45 + breathe * 0.012 + fireNeckX - flapHeadPitch;
    neck.group.rotation.y = look.yaw * 0.5 + Math.sin(t * 0.13) * 0.04;
    head.group.rotation.x = look.pitch * 0.5 + Math.sin(t * 0.27) * 0.02 + fireHeadX + flapHeadPitch;
    head.group.rotation.y = look.yaw * 0.7 + Math.sin(t * 0.09 + 1) * 0.05;
    head.group.rotation.z = tilt + breathe * 0.008;
    for (const lid of lids) lid.rotation.x = lidAngle;

    let jawTarget = 0.03 + Math.sin(t * 0.9) * 0.03;                // idle jaw drift
    jawTarget = jawTarget * (1 - jawOpen) + jawOpen * 0.78;
    head.jawGroup.rotation.x = approach(head.jawGroup.rotation.x, jawTarget, 10, dt);

    /* --- wings: settled idle drift plus the articulated beat --- */
    const twitch = Math.sin(t * 0.9) * 0.03;
    const rZ = WING_FOLD_Z + flapLift + wingDrift + twitch;
    const rY = 0.55 + Math.sin(t * 0.6) * 0.03 - wingDrift * 0.5;
    wings.right.rotation.z = rZ;
    wings.left.rotation.z = -rZ;
    wings.right.rotation.y = rY;
    wings.left.rotation.y = -rY;
    // joint folds mirror across the mirrored left wing
    const wristSweep = 0.15 + wingDrift * 0.4;
    const rigs = wings.rigs;
    rigs.right.elbow.rotation.z = elbowFold;
    rigs.left.elbow.rotation.z = -elbowFold;
    rigs.right.wrist.rotation.z = wristFold;
    rigs.left.wrist.rotation.z = -wristFold;
    rigs.right.wrist.rotation.y = wristSweep;
    rigs.left.wrist.rotation.y = -wristSweep;

    /* --- tail: idle sway plus the occasional flick --- */
    const flickImpulse = flickT >= 0 ? Math.exp(-flickT * 4) * Math.sin(flickT * 18) * 0.45 : 0;
    for (let i = 0; i < tail.segs.length; i++) {
      const ph = t * 1.1 - i * 0.42;
      tail.segs[i].rotation.y = Math.sin(ph) * 0.05 * (1 + i * 0.16) * tailAmp
        + flickImpulse * Math.max(0, i - 4) * 0.12;
      tail.segs[i].rotation.x = Math.sin(ph * 0.7) * 0.028 * (1 + i * 0.08) * tailAmp;
    }

    /* --- particles & ambient drift --- */
    fire.update(simDt);
    env.update(t, simDt);

    world.controls.update();
    world.render();
  }
  animate();

  return {
    flap() { flapT = 0; },
    breatheFire() { fireT = 0; }
  };
}