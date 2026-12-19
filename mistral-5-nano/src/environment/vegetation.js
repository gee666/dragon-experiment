// Moss patches, grass blades and ferns on the cliff top (kept out from under the dragon).
import * as THREE from 'three';
import { random } from '../lib/random.js';
import { TAU } from '../lib/math.js';
import { blob, taperedTube } from '../lib/geometry.js';
import { cliffCenterZ, nearDragon } from './cliff.js';

export function createVegetation(scene) {
  const mossMat=new THREE.MeshStandardMaterial({color:0x45533a,roughness:1});
  for(let i=0;i<28;i++) {
    const a=random()*TAU,r=2+random()*2.3,x=Math.cos(a)*r,z=Math.sin(a)*r+cliffCenterZ;
    if(nearDragon(x,z))continue;
    blob(scene,[x,.06,z],[.25+random()*.55,.025+random()*.025,.18+random()*.45],mossMat,.12,16);
  }
  // Individual grass blades catch the sun around the edge.
  const bladeGeo=new THREE.BufferGeometry();
  bladeGeo.setAttribute('position',new THREE.Float32BufferAttribute([
    -.025,0,0,.025,0,0,-.018,.45,.035,.018,.45,.035,0,.95,.12,
    -.018,.45,.035,0,.95,.12,0,.45,.015,0,.45,.015,.018,.45,.035
  ],3));bladeGeo.setIndex([0,1,2,1,3,2,2,3,4,2,4,5,5,4,6,6,4,7]);bladeGeo.computeVertexNormals();
  const grassMat=new THREE.MeshStandardMaterial({color:0x69734b,roughness:.9,side:THREE.DoubleSide});
  const grasses=new THREE.InstancedMesh(bladeGeo,grassMat,520);const dummy=new THREE.Object3D();
  for(let i=0;i<520;i++) {
    const a=random()*TAU,r=1.5+random()*3.1,x=Math.cos(a)*r,z=Math.sin(a)*r+cliffCenterZ;
    dummy.position.set(x,.07,z);dummy.rotation.set((random()-.5)*.25,random()*TAU,(random()-.5)*.35);
    const h=nearDragon(x,z)?.001:.08+random()*.25;dummy.scale.set(.8+random()*.8,h,.8+random()*.8);dummy.updateMatrix();grasses.setMatrixAt(i,dummy.matrix);
    grasses.setColorAt(i,new THREE.Color().setHSL(.19+random()*.05,.18+random()*.15,.28+random()*.12));
  }
  grasses.castShadow=true;scene.add(grasses);
  // Low ferns cluster in the cracks, their fronds arching away from the stone.
  const fernMat=new THREE.MeshStandardMaterial({color:0x526542,roughness:.9,side:THREE.DoubleSide});
  for(let f=0;f<18;f++) {
    const a=random()*TAU,r=2.2+random()*1.8,x=Math.cos(a)*r,z=Math.sin(a)*r+cliffCenterZ;
    if(nearDragon(x,z))continue;
    const fern=new THREE.Group();fern.position.set(x,.08,z);fern.rotation.y=random()*TAU;scene.add(fern);
    for(let k=0;k<7;k++) {
      const frond=new THREE.Group();frond.rotation.y=k/7*TAU+random()*.2;frond.rotation.z=-.15-random()*.35;fern.add(frond);
      taperedTube(frond,[[0,0,0],[0,.22,.28],[0,.32,.58]],[.018,.014,.003],fernMat,10,5);
      for(let j=1;j<5;j++) {
        const t=j/5,leaf=blob(frond,[0,.12+t*.2,.12+t*.47],[.035,.012,.13],fernMat,.02,10);
        leaf.rotation.x=-.3;leaf.rotation.z=(j%2?1:-1)*.5;
      }
    }
  }
}
