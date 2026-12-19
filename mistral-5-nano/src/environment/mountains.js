import * as THREE from 'three';
import { random } from '../lib/random.js';

// One band of distant ridges: a heightfield strip with eroded peaks.
function mountainLayer(scene, rockTexture, z, base, height, color, phase) {
  const nx=220, nz=64, depth=22, pos=[], uv=[], colors=[], idx=[];
  const peaks=[];
  for(let i=0;i<17;i++) peaks.push({x:-76+i*9+(random()-.5)*5,w:2.8+random()*4,h:.28+random()*.62});
  const ridge=(x,v,zz)=>{
    let h=.04;
    for(const p of peaks) h+=p.h*Math.exp(-Math.pow((x-p.x)/p.w,2)*1.4);
    const crest=Math.pow(Math.max(0,Math.sin(Math.PI*v)),1.25);
    const erosion=.055*Math.sin(x*.63+phase)+.035*Math.sin(x*1.43+phase*2)+.018*Math.sin(x*3.9+v*17);
    const detail=(.045*Math.sin(x*2.3+zz*1.4)+.028*Math.sin(x*5.1-zz*2.2)+.016*Math.cos(x*8.7+zz*3.1))*Math.sin(v*Math.PI);
    return base+height*(h+erosion)*crest+detail*height*crest;
  };
  for(let j=0;j<=nz;j++) for(let i=0;i<=nx;i++) {
    const x=-75+i/nx*150,v=j/nz,zz=z+(v-.5)*depth;
    const y=ridge(x,v,zz);pos.push(x,y,zz);uv.push(x/28,v*2.5);
    const shade=.78+.22*Math.sin(v*Math.PI)+.06*Math.sin(x*.4)+.025*Math.sin(zz*2.3);
    colors.push(shade,shade,shade);
    if(i<nx&&j<nz){const k=j*(nx+1)+i;idx.push(k,k+nx+1,k+1,k+1,k+nx+1,k+nx+2);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();
  const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color,roughness:1,metalness:0,vertexColors:true,side:THREE.DoubleSide,map:rockTexture,bumpMap:rockTexture,bumpScale:.35}));m.receiveShadow=true;scene.add(m);
  return m;
}

export function createMountains(scene, { rockTexture }) {
  return [
    mountainLayer(scene,rockTexture,-48,-27,32,0x71858a,1.2),
    mountainLayer(scene,rockTexture,-34,-25,27,0x5e7478,3.8),
    mountainLayer(scene,rockTexture,-23,-23,23,0x4d6265,6.1),
  ];
}
