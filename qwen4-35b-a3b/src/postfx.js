import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/* ============================================================
   POSTFX — the "camera and film" layer: ambient occlusion for
   soft contact shadows in creases, subtle depth of field for
   air and distance, bloom for glowing highlights, tone output
   and a cinematic grade (contrast, split tone, vignette).
   createPostFX(renderer, scene, camera, controls)
   returns { render(), resize(w, h) }.
============================================================ */

const GTAO_RADIUS_PX = 1.5;      // screen-space AO reach in pixels — creases only
const GTAO_BLEND = 0.5;          // how much AO darkens the picture
const DOF_APERTURE = 0.00012;   // bokeh strength — gentle, subject stays crisp
const DOF_MAXBLUR = 0.005;      // cap so far mountains soften but never smear
const BLOOM_STRENGTH = 0.45;
const BLOOM_RADIUS = 0.55;
const BLOOM_THRESHOLD = 0.82;    // only sun, fire, eyes and sunlit edges glow

/* Final grade, applied after tone mapping in display space. */
const gradeShader = {
  uniforms: {
    tDiffuse:   { value: null },
    contrast:   { value: 1.08 },
    saturation: { value: 1.10 },
    vignette:   { value: 0.28 }
  },
  vertexShader: `varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float contrast, saturation, vignette;
    varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      c = (c - 0.5) * contrast + 0.5;                       // deep shadows, punchy mids
      float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(lum), c, saturation);                    // richer colour
      vec3 shadowTint = vec3(0.97, 0.98, 1.05);             // cool deep shadows
      vec3 highTint   = vec3(1.05, 1.00, 0.95);             // warm highlights
      c *= mix(shadowTint, highTint, smoothstep(0.12, 0.8, lum));
      float d = distance(vUv, vec2(0.5));
      c *= 1.0 - vignette * smoothstep(0.42, 0.98, d);      // corner falloff
      gl_FragColor = vec4(c, 1.0);
    }`
};

export function createPostFX(renderer, scene, camera, controls) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  // HDR half-float target with MSAA: smooth thin edges, bright values survive for bloom
  const target = new THREE.WebGLRenderTarget(size.x, size.y, {
    type: THREE.HalfFloatType, samples: 4
  });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));

  /* Soft contact shadows where light cannot reach: under the jaw,
     between legs and belly, where wings meet the back, rock cracks. */
  const gtao = new GTAOPass(scene, camera, size.x, size.y);
  gtao.blendIntensity = GTAO_BLEND;
  gtao.updateGtaoMaterial({
    radius: GTAO_RADIUS_PX, distanceExponent: 1.5, thickness: 1.0,
    scale: 1.0, samples: 12, distanceFallOff: 1.0, screenSpaceRadius: true
  });
  gtao.updatePdMaterial({
    lumaPhi: 10, depthPhi: 2, normalPhi: 3,
    radius: 3, radiusExponent: 1, rings: 2, samples: 12
  });
  // soft sprites (clouds, sun glow) are not occluders: hide them from the
  // AO normal/depth pass so their quads don't cast fake crevice shadows
  const sprites = [];
  scene.traverse(o => { if (o.isSprite) sprites.push(o); });
  const renderOverride = gtao.renderOverride.bind(gtao);
  gtao.renderOverride = (r, material, target, cc, ca) => {
    const isNormalPass = material === gtao.normalMaterial;
    if (isNormalPass) for (const s of sprites) s.visible = false;
    renderOverride(r, material, target, cc, ca);
    if (isNormalPass) for (const s of sprites) s.visible = true;
  };
  composer.addPass(gtao);

  /* Subtle depth of field: the dragon stays crisp, far ridges soften.
     Focus tracks the orbit target every frame. */
  const bokeh = new BokehPass(scene, camera, {
    focus: 12, aperture: DOF_APERTURE, maxblur: DOF_MAXBLUR
  });
  composer.addPass(bokeh);

  /* Bloom: setting sun, fire breath, glowing eyes, sunlit membranes. */
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y),
    BLOOM_STRENGTH, BLOOM_RADIUS, BLOOM_THRESHOLD);
  composer.addPass(bloom);

  composer.addPass(new OutputPass());
  composer.addPass(new ShaderPass(gradeShader));

  function render() {
    bokeh.uniforms.focus.value = camera.position.distanceTo(controls.target);
    composer.render();
  }

  function resize(w, h) {
    composer.setSize(w, h);
  }

  return { render, resize };
}