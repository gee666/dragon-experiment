// The cliff top the dragon stands on: rock column, top surface, cracks, loose rocks and boulders.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { random } from '../lib/random.js';
import { lerp, TAU } from '../lib/math.js';
import { organicGeometry, line } from '../lib/geometry.js';

export const cliffCenterZ=-2.35;

// Footprint of the dragon on the cliff top (world x, z, radius) keeps props out from under it.
const dragonFoot=[[0,-1.45,1.2],[0,-.4,1.2],[0,.6,1.1],[.95,-1.3,.55],[-.95,-1.3,.55],[.85,1.0,.5],[-.85,1.0,.5],[0,-3.3,.7],[1.45,-3.9,.55],[2.7,-3.15,.45],[3.25,-1.75,.4],[2.95,-.6,.35]];
export const nearDragon=(x,z)=>dragonFoot.some(([px,pz,r])=>(x-px)**2+(z-pz)**2<r*r);

// The cliff is built as a fractured, layered rock column rather than a flat pedestal.
function cliffRadius(angle,t) {
  return lerp(4.65,3.0,t)*(1+.065*Math.sin(angle*5+t*8)+.045*Math.sin(angle*11-t*5)+.025*Math.cos(angle*19+t*13))+.1*Math.sin(angle*27+t*31)*t;
}
function cliffPoint(angle,t,offset=0) {
  const r=cliffRadius(angle,t)+offset;
  return [Math.cos(angle)*r, -t*9 + .1*Math.sin(angle*7+t*20)*(1-t), Math.sin(angle)*r+cliffCenterZ];
}
function rockGeometry(detail=1, amount=.16) {
  let g=new THREE.DodecahedronGeometry(1,detail);
  g.deleteAttribute('normal');g.deleteAttribute('uv');g=mergeVertices(g);
  organicGeometry(g,amount,3.5);g.computeVertexNormals();
  const p=g.attributes.position,uv=[];
  for(let i=0;i<p.count;i++)uv.push(p.getX(i)*.5+.5,p.getY(i)*.5+.5);
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));return g;
}

export function createCliff(scene, { rockTexture }) {
  const cliffSideMat=new THREE.MeshStandardMaterial({map:rockTexture,color:0xa09a87,roughness:.94,metalness:.02,bumpMap:rockTexture,bumpScale:.16});
  {
    const rings=32,seg=144,pos=[],uv=[],idx=[];
    for(let j=0;j<=rings;j++) for(let i=0;i<=seg;i++) {
      const a=i/seg*TAU,t=j/rings,p=cliffPoint(a,t);pos.push(...p);uv.push(i/seg*4,t*3);
      if(j<rings&&i<seg){const k=j*(seg+1)+i;idx.push(k,k+1,k+seg+1,k+1,k+seg+2,k+seg+1);}
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
    const m=new THREE.Mesh(g,cliffSideMat);m.receiveShadow=true;m.castShadow=true;scene.add(m);
  }
  const topMat=new THREE.MeshStandardMaterial({map:rockTexture,color:0x8d8d73,roughness:.96,bumpMap:rockTexture,bumpScale:.1});
  {
    const rings=26,seg=144,pos=[],uv=[],idx=[];
    for(let j=0;j<=rings;j++) for(let i=0;i<=seg;i++) {
      const a=i/seg*TAU,t=j/rings,r=4.65*t*(1+.065*Math.sin(a*5)+.045*Math.sin(a*11)+.025*Math.cos(a*19));
      const x=Math.cos(a)*r,z=Math.sin(a)*r+cliffCenterZ;
      const y=.07*Math.sin(a*7)+.11*Math.sin(x*2.1+z*1.7)*t+.06*Math.sin(x*5.3-z*4.1)*t;
      pos.push(x,y,z);uv.push(x/9+.5,z/9+.5);
      if(j<rings&&i<seg){const k=j*(seg+1)+i;idx.push(k,k+1,k+seg+1,k+1,k+seg+2,k+seg+1);}
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
    const m=new THREE.Mesh(g,topMat);m.receiveShadow=true;scene.add(m);
  }
  const crackMat=new THREE.LineBasicMaterial({color:0x292c28,transparent:true,opacity:.7});
  for(let i=0;i<25;i++) {
    const a=(i/25)*TAU+.12*random(), pts=[];
    for(let j=0;j<9;j++){const t=.12+j/8*.78;pts.push(cliffPoint(a+.035*Math.sin(j*1.7+i),t,.025));}
    line(scene,pts,crackMat);
  }
  const rockMat=cliffSideMat.clone();rockMat.color.set(0x817e6e);
  for(let i=0;i<34;i++) {
    const a=random()*TAU,r=1.8+random()*2.6,x=Math.cos(a)*r,z=Math.sin(a)*r+cliffCenterZ;
    if(nearDragon(x,z))continue;
    const m=new THREE.Mesh(rockGeometry(1,.12),rockMat);
    const s=.12+random()*.38;m.position.set(x,.08+s*.35,z);m.scale.set(s*(.8+random()),s*.65,s*(.7+random()*.6));m.rotation.set(random()*2,random()*3,random()*2);m.castShadow=true;m.receiveShadow=true;scene.add(m);
  }
  // Broken boulders and wind-worn fins give the cliff weight and scale.
  for(let i=0;i<22;i++) {
    const a=(i/22)*TAU+.1*random(),t=.17+random()*.68,r=cliffRadius(a,t)*.92;
    const size=.35+random()*.7;
    const rock=new THREE.Mesh(rockGeometry(2,.2),cliffSideMat);
    rock.position.set(Math.cos(a)*r,-t*9+size*.15,Math.sin(a)*r+cliffCenterZ);
    rock.scale.set(size*(.65+random()*.7),size*(1.1+random()*1.6),size*.7);
    rock.rotation.set((random()-.5)*.5,-a+random()*.4,(random()-.5)*.4);
    rock.castShadow=true;rock.receiveShadow=true;scene.add(rock);
  }
}
