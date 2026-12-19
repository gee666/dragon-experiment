// Head: lofted skull with brow ridges and eye sockets, a separate hinged jaw, mouth interior and teeth.
// Eyes, nostrils and horns are added by headDetails.js.
import * as THREE from 'three';
import { lerp, clamp, TAU, V3, fbm, gauss, keyed, hash3 } from '../lib/math.js';
import { organicGeometry } from '../lib/geometry.js';
import { sweep } from '../lib/sweep.js';

export const HZ0=-.44,HZ1=1.38; // skull extent along local z (back of skull .. snout tip)
export const headW=[[0,.03],[.05,.2],[.13,.3],[.24,.34],[.34,.32],[.44,.265],[.58,.215],[.75,.195],[.88,.19],[.95,.165],[.985,.1],[1,.02]];
const headTop=[[0,.03],[.05,.2],[.13,.28],[.25,.31],[.37,.315],[.47,.25],[.6,.2],[.78,.17],[.9,.165],[.96,.135],[.985,.08],[1,.02]];
const headBot=[[0,.03],[.05,.2],[.14,.25],[.24,.2],[.33,.1],[.42,.045],[.98,.03],[1,.02]];
const jawW=[[0,.03],[.06,.2],[.2,.26],[.4,.225],[.65,.185],[.85,.165],[.95,.14],[.99,.07],[1,.02]];
const jawBot=[[0,.03],[.06,.15],[.22,.19],[.45,.145],[.7,.115],[.9,.105],[.97,.08],[1,.02]];
const cosSpace=(n,z0,z1)=>Array.from({length:n},(_,k)=>V3(0,0,lerp(z0,z1,(1-Math.cos(Math.PI*k/(n-1)))/2)));
const tz=t=>(1-Math.cos(Math.PI*t))/2;
const headTint=(t0,a)=>{const t=tz(t0),c=Math.cos(a),m=.9+.14*fbm(c*2,Math.sin(a)*2,t*5)-.1*Math.max(0,c)*(1-t);return [m*1.02,m,m*.95];};

export function createHead(dragon, M) {
  const head=new THREE.Group();head.rotation.order='YXZ';dragon.add(head);
  sweep(head,{pts:cosSpace(64,HZ0,HZ1),radial:48,material:M.limbSkin,mouthMaterial:M.mouthMat,tint:headTint,vrep:2,
    shape:(i,t0,a)=>{
      const t=tz(t0),s=Math.sin(a),c=Math.cos(a),aa=Math.abs(a>Math.PI?a-TAU:a);
      const w=keyed(headW,t),ht=keyed(headTop,t),hb=keyed(headBot,t),p=lerp(2.1,2.9,clamp((t-.35)/.4,0,1));
      const x=Math.sign(s)*Math.pow(Math.abs(s),2/p)*w;
      let y=Math.sign(c)*Math.pow(Math.abs(c),2/p)*(c>0?ht:hb);
      const r=1+.1*gauss(t,.4,.055)*gauss(aa,.78,.32)-.08*gauss(t,.445,.04)*gauss(aa,1.32,.2)
        +.07*gauss(t,.27,.09)*gauss(aa,1.85,.35)+.07*gauss(t,.935,.025)*gauss(aa,.62,.22)
        +.035*gauss(aa,0,.16)*clamp((t-.45)*4,0,1)+.025*gauss(aa,2.0,.25)*clamp((t-.4)*5,0,1)
        +.018*fbm(c*3,s*3,t*14);
      y+=.035*gauss(t,.4,.06)*gauss(aa,.7,.35);
      return [x*r,y*r];
    },
    mouth:(t0,a)=>Math.abs(a>Math.PI?a-TAU:a)>2.3&&tz(t0)>.36&&tz(t0)<.96});
  const jaw=new THREE.Group();jaw.position.set(0,-.045,-.07);head.add(jaw);
  sweep(jaw,{pts:cosSpace(56,-.1,1.31),radial:40,material:M.limbSkin,mouthMaterial:M.mouthMat,tint:headTint,vrep:2,
    shape:(i,t0,a)=>{
      const t=tz(t0),s=Math.sin(a),c=Math.cos(a),w=keyed(jawW,t),aa=Math.abs(a>Math.PI?a-TAU:a);
      const x=Math.sign(s)*Math.pow(Math.abs(s),.8)*w,y=Math.sign(c)*Math.pow(Math.abs(c),.8)*(c>0?.035:keyed(jawBot,t));
      const r=1+.015*fbm(c*3+4,s*3,t*12)+.04*gauss(t,.2,.1)*gauss(aa,1.9,.4);
      return [x*r,y*r];
    },
    mouth:(t0,a)=>Math.abs(a>Math.PI?a-TAU:a)<.95&&tz(t0)>.06&&tz(t0)<.95});
  const throat=new THREE.Mesh(new THREE.SphereGeometry(1,20,14),M.throatMat);throat.position.set(0,-.06,.12);throat.scale.set(.19,.13,.3);head.add(throat);
  const tongue=new THREE.Mesh(organicGeometry(new THREE.SphereGeometry(1,24,14),.02,6),M.tongueMat);tongue.position.set(0,.025,.48);tongue.scale.set(.11,.03,.36);jaw.add(tongue);

  // Teeth
  const toothGeo=new THREE.ConeGeometry(.5,1,8,4);toothGeo.rotateX(Math.PI);toothGeo.translate(0,-.5,0);
  {const p=toothGeo.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i);p.setZ(i,p.getZ(i)-.25*y*y);}toothGeo.computeVertexNormals();}
  function teeth(parent,list){
    const m=new THREE.InstancedMesh(toothGeo,M.toothMat,list.length),d=new THREE.Object3D();
    list.forEach((q,k)=>{d.position.set(...q.p);d.rotation.set(0,0,q.rz);d.scale.set(q.r,q.l,q.r*1.2);d.updateMatrix();m.setMatrixAt(k,d.matrix);});
    m.castShadow=true;parent.add(m);return m;
  }
  const upperTeeth=[],lowerTeeth=[];
  for(const s of [-1,1]){
    for(let k=0;k<12;k++){const t=.4+k*.048,fang=k===9,l=fang?.13:.045+.025*hash3(k,s,3);
      upperTeeth.push({p:[s*keyed(headW,t)*.96,-.015,lerp(HZ0,HZ1,t)],l,r:l*(fang?.24:.3),rz:-s*.08});}
    for(let k=0;k<11;k++){const t=.12+k*.075,fang=k===8,l=fang?.11:.04+.02*hash3(k,s,5);
      lowerTeeth.push({p:[s*keyed(jawW,t)*.8,.03,lerp(-.1,1.31,t)],l,r:l*(fang?.25:.3),rz:Math.PI+s*.06});}
  }
  teeth(head,upperTeeth);teeth(jaw,lowerTeeth);

  // Keeps the back of the skull attached to the end of the (animated) neck.
  const headOffset=V3(0,.03,-.2),_ho=V3(0,0,0);
  function placeHead(neckEnd){_ho.copy(headOffset).applyQuaternion(head.quaternion);head.position.copy(neckEnd).sub(_ho);}
  return { head, jaw, placeHead };
}
