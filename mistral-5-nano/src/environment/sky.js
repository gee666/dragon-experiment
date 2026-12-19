import * as THREE from 'three';

// Where the sun glows in the sky (the wing membranes glow when it is behind them).
export const SUN_GLOW_POSITION = [-22, 13, -42];

// Gradient sky dome and the soft glow of the low sun.
export function createSky(scene, { glowTexture }) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(110,48,24), new THREE.ShaderMaterial({
    side:THREE.BackSide, depthWrite:false,
    uniforms:{ top:{value:new THREE.Color(0x344b5b)}, mid:{value:new THREE.Color(0x8d9d9e)}, bottom:{value:new THREE.Color(0xe0b18a)} },
    vertexShader:`varying vec3 vP; void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 vP; uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; void main(){float h=normalize(vP).y; vec3 c=mix(bottom,mid,smoothstep(-.18,.18,h)); c=mix(c,top,smoothstep(.12,.75,h)); gl_FragColor=vec4(c,1.);}`
  }));
  scene.add(sky);
  const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map:glowTexture, color:0xffd39b, transparent:true, opacity:.52, blending:THREE.AdditiveBlending, depthWrite:false }));
  sunGlow.position.set(...SUN_GLOW_POSITION); sunGlow.scale.set(18,18,1); scene.add(sunGlow);
  return { sky, sunGlow };
}
