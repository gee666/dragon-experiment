// Materials for the plants. Thin leaves are drawn from both sides with their own soft normals (not flipped on the
// back face, which would turn the far side of every blade black). Grass bends in the wind: a steady lean with
// slow gusts rolling across the cliff top and a quick flutter per blade, stronger toward the tips.
import * as THREE from 'three';
import { TUFT_HEIGHT } from './plantShapes.js';

const f = v => v.toFixed(5);
const WIND = { direction: [-.8, .6], lean: .35, gust: .5, gustSpeed: 1.3, gustWave: .9, flutter: .14, flutterSpeed: 7.5, strength: .07 };
const GRASS = { roughness: .82 };
const ROSETTE = { roughness: .55 };

const windUniforms = { uWindTime: { value: 0 } };

const WIND_VERTEX = /* glsl */`
#include <begin_vertex>
float windBend = clamp(position.y / ${f(TUFT_HEIGHT)}, 0., 1.);
windBend *= windBend;
mat3 tuftTurn = mat3(1.);
vec3 tuftAt = vec3(0.);
#ifdef USE_INSTANCING
  tuftTurn = mat3(instanceMatrix);
  tuftAt = instanceMatrix[3].xyz;
#endif
vec2 windDir = normalize(vec2(${f(WIND.direction[0])}, ${f(WIND.direction[1])}));
float gustPhase = uWindTime * ${f(WIND.gustSpeed)} - dot(tuftAt.xz, windDir) * ${f(WIND.gustWave)};
float wind = ${f(WIND.lean)} + ${f(WIND.gust)} * (.6 * sin(gustPhase) + .4 * sin(gustPhase * 2.3 + 1.7))
  + ${f(WIND.flutter)} * sin(uWindTime * ${f(WIND.flutterSpeed)} + sway);
vec3 windPush = vec3(windDir.x, 0., windDir.y) * wind * ${f(WIND.strength)} * windBend;
transformed += transpose(tuftTurn) * windPush / dot(tuftTurn[0], tuftTurn[0]);
transformed.y -= length(windPush) * windBend * .5;
`;

const keepAuthoredNormals = shader => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>',
    THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
};

export function createGrassMaterial() {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: GRASS.roughness });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, windUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWindTime;\nattribute float sway;')
      .replace('#include <begin_vertex>', WIND_VERTEX);
    keepAuthoredNormals(shader);
  };
  material.customProgramCacheKey = () => 'grass';
  return material;
}

export function createRosetteMaterial() {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: ROSETTE.roughness });
  material.onBeforeCompile = keepAuthoredNormals;
  material.customProgramCacheKey = () => 'rosette';
  return material;
}

// Advances the wind; call before rendering (the grass meshes do this themselves, see vegetation/index.js).
export const advanceWind = () => { windUniforms.uWindTime.value = performance.now() / 1000; };
