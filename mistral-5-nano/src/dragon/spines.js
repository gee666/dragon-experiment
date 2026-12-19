// Dorsal spines follow the animated spine every frame.
import * as THREE from 'three';
import { lerp, clamp, V3, hash3 } from '../lib/math.js';
import { RINGS } from './body.js';

export function createSpines(dragon, M, { body, ringH, bodyPath }) {
  const spikeGeo=new THREE.ConeGeometry(.36,1,10,8);spikeGeo.translate(0,.5,0);
  {const p=spikeGeo.attributes.position,cols=[];
    for(let i=0;i<p.count;i++){const y=p.getY(i);p.setX(i,p.getX(i)*.34);p.setZ(i,p.getZ(i)-.5*y*y);const k=Math.pow(clamp(y,0,1),2.2);cols.push(lerp(.035,.3,k),lerp(.03,.26,k),lerp(.025,.2,k));}
    spikeGeo.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));spikeGeo.computeVertexNormals();}
  const spikeRings=[];for(let i=10;i<RINGS-8;i+=4)spikeRings.push(i);
  const spikeVar=spikeRings.map((_,k)=>.85+.3*hash3(k,1,7));
  const spikes=new THREE.InstancedMesh(spikeGeo,M.hornMat,spikeRings.length);spikes.castShadow=spikes.receiveShadow=true;dragon.add(spikes);
  const _m4=new THREE.Matrix4(),_bx=V3(0,0,0),_by=V3(0,0,0),_bz=V3(0,0,0);
  function updateSpikes(pts){
    const F=body.userData.frames,cb=Math.cos(.35),sb=Math.sin(.35);
    spikeRings.forEach((i,k)=>{
      const sz=Math.min(.34,ringH[i]*.55)*spikeVar[k],U=F.U[i],T=F.T[i],p=pts[i],h=ringH[i]*.98;
      _by.copy(U).multiplyScalar(cb).addScaledVector(T,-sb).multiplyScalar(sz);
      _bz.copy(T).multiplyScalar(cb).addScaledVector(U,sb).multiplyScalar(sz);
      _bx.copy(F.S[i]).multiplyScalar(sz);
      _m4.makeBasis(_bx,_by,_bz).setPosition(p.x+U.x*h,p.y+U.y*h,p.z+U.z*h);spikes.setMatrixAt(k,_m4);
    });
    spikes.instanceMatrix.needsUpdate=true;spikes.computeBoundingSphere();
  }
  updateSpikes(bodyPath(0));
  return { spikes, updateSpikes };
}
