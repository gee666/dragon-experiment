import * as THREE from 'three';
import { random } from '../lib/random.js';

// Drifting cloud banks (sprites) behind the cliff.
export function createClouds(scene, { smokeTexture }) {
  const clouds=[];
  for(let i=0;i<30;i++) {
    const mat=new THREE.SpriteMaterial({map:smokeTexture,color:i%3===0?0xe0b79a:0xa7b6bb,transparent:true,opacity:.12+random()*.13,depthWrite:false});
    const s=new THREE.Sprite(mat); s.position.set((random()-.5)*55,3+random()*15,-18-random()*30);
    const w=6+random()*13;s.scale.set(w,w*.32,1);s.userData.speed=.08+random()*.12;scene.add(s);clouds.push(s);
  }
  return clouds;
}

export function updateClouds(clouds, dt) {
  for(const c of clouds){c.position.x+=c.userData.speed*dt;if(c.position.x>35)c.position.x=-35;}
}
