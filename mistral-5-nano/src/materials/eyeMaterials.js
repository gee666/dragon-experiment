// Eye material: a fiery slit-pupil iris that glows faintly, seen through a glossy clear coat. The iris is
// drawn with a parallax offset, as if it sat deep behind the cornea, so the eye looks deep from any angle. The top
// of the eye lies in the shadow of the brow.
import * as THREE from 'three';
import { random } from '../lib/random.js';
import { TAU, hash3 } from '../lib/math.js';
import { canvasTexture } from './canvasTexture.js';

const IRIS_SIZE = 512;
const IRIS_GRADIENT = [[0,'#ffe27a'],[.12,'#ffc23a'],[.3,'#f28c1a'],[.52,'#c9560d'],[.7,'#7c2c07'],[.84,'#2c0d03'],[1,'#070201']];
const FIBERS = 420;                       // these strokes draw from the shared random sequence; keep the count
const FLECKS = 360;
const COLLARETTE = { radius: .17, width: .012, color: 'rgba(255,232,150,.4)' };
const PUPIL = { width: .045, height: .34, blur: .03 };
const LIMBUS = { start: .76, color: 'rgba(4,1,0,.85)' };
const IRIS_GLOW = .45;
const EYE_REFLECTION = .8;              // strength of the environment in the clear coat: catchlights
const IRIS_DEPTH = .28;                  // how deep the iris sits behind the cornea, in eye radii
const BROW_SHADOW = { amount: .4, from: .1, to: .85 };   // the brow shades the top of the eye (eye-local height)

function paintIris(ctx, s) {
  const c = s / 2, g = ctx.createRadialGradient(c, c, 0, c, c, c);
  for (const [at, col] of IRIS_GRADIENT) g.addColorStop(at, col);
  ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
  // Radial fibres.
  for (let i = 0; i < FIBERS; i++) {
    const a = random() * TAU, r0 = s * (.08 + random() * .1), r1 = s * (.3 + random() * .18);
    ctx.beginPath(); ctx.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0); ctx.lineTo(c + Math.cos(a + .05) * r1, c + Math.sin(a + .05) * r1);
    ctx.strokeStyle = random() < .5 ? 'rgba(255,214,120,.18)' : 'rgba(60,18,0,.24)'; ctx.lineWidth = (1 + random()) * s / 256; ctx.stroke();
  }
  // Dark crypts and bright flecks.
  for (let i = 0; i < FLECKS; i++) {
    const a = hash3(i, 1, 3) * TAU, r = s * (.12 + hash3(i, 2, 3) * .3), size = s * (.003 + hash3(i, 3, 3) * .008);
    ctx.fillStyle = hash3(i, 4, 3) < .6 ? 'rgba(50,12,0,.45)' : 'rgba(255,236,170,.35)';
    ctx.beginPath(); ctx.ellipse(c + Math.cos(a) * r, c + Math.sin(a) * r, size * 2.2, size, a, 0, TAU); ctx.fill();
  }
  // Bright ring around the pupil.
  ctx.beginPath();
  for (let k = 0; k <= 64; k++) {
    const a = k / 64 * TAU, r = s * COLLARETTE.radius * (1 + .12 * (hash3(k % 64, 5, 3) - .5));
    k ? ctx.lineTo(c + Math.cos(a) * r * .55, c + Math.sin(a) * r) : ctx.moveTo(c + Math.cos(a) * r * .55, c + Math.sin(a) * r);
  }
  ctx.strokeStyle = COLLARETTE.color; ctx.lineWidth = s * COLLARETTE.width; ctx.stroke();
  // Dark limbal ring at the edge.
  const limbus = ctx.createRadialGradient(c, c, c * LIMBUS.start, c, c, c);
  limbus.addColorStop(0, 'rgba(4,1,0,0)'); limbus.addColorStop(1, LIMBUS.color);
  ctx.fillStyle = limbus; ctx.fillRect(0, 0, s, s);
  // Slit pupil with a soft edge.
  ctx.shadowColor = 'rgba(0,0,0,.95)'; ctx.shadowBlur = s * PUPIL.blur; ctx.fillStyle = '#020101';
  ctx.beginPath(); ctx.ellipse(c, c, s * PUPIL.width, s * PUPIL.height, 0, 0, TAU); ctx.fill();
}

// Samples the iris where the view ray meets a plane IRIS_DEPTH behind the surface (eye-local space).
function addIrisParallax(shader) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vIrisPos;\nvarying vec3 vIrisCamera;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvIrisPos = position;\nvIrisCamera = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vIrisPos;\nvarying vec3 vIrisCamera;')
    .replace('#include <map_fragment>', `
      vec3 irisRay = normalize(vIrisPos - vIrisCamera);
      vec2 irisUv = vIrisPos.xy * .5 + .5 + irisRay.xy / max(.35, abs(irisRay.z)) * ${IRIS_DEPTH.toFixed(3)} * .5 * smoothstep(.2, .8, vIrisPos.z);
      float browShade = 1. - ${BROW_SHADOW.amount.toFixed(3)} * smoothstep(${BROW_SHADOW.from.toFixed(3)}, ${BROW_SHADOW.to.toFixed(3)}, vIrisPos.y);
      diffuseColor *= texture2D(map, irisUv);
      diffuseColor.rgb *= browShade;`)
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= texture2D(emissiveMap, irisUv).rgb * browShade;');
}

export function createEyeMaterial(renderer, environment) {
  const iris = canvasTexture(renderer, IRIS_SIZE, paintIris);
  iris.wrapS = iris.wrapT = THREE.ClampToEdgeWrapping;
  const eyeMat = new THREE.MeshPhysicalMaterial({
    map: iris, emissiveMap: iris, emissive: 0xffffff, emissiveIntensity: IRIS_GLOW, roughness: .35,
    clearcoat: 1, clearcoatRoughness: .03, envMap: environment, envMapIntensity: EYE_REFLECTION,
  });
  eyeMat.onBeforeCompile = addIrisParallax;
  return eyeMat;
}
