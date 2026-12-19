// Wings: arm and four finger bones with membranes stretched between them and down to the flank.
import * as THREE from 'three';
import { V3, keyed } from '../lib/math.js';
import { tube, claw, skinBlob, curvePts } from '../lib/sweep.js';

const WING_SCALE = 1.2;
// Wing arm radii (side, depth) along the bone: a thick muscular root that tapers to a slim humerus, a knob at
// the elbow, then the forearm.
const ARM_WIDTH = [[0,.2],[.08,.19],[.18,.145],[.3,.105],[.42,.085],[.47,.105],[.6,.072],[.9,.06],[1,.075]];
const ARM_DEPTH = [[0,.21],[.08,.2],[.18,.15],[.3,.11],[.42,.09],[.47,.11],[.6,.077],[.9,.065],[1,.08]];
const ARM_RINGS = 52;
// The body skin is welded around this stub at the arm root (see bodyJoints.js): ring index along the arm where
// the stub ends, its radii as a fraction of the arm's, and the width of the blend into the body.
const SHOULDER_STUB = { endRing: 11, inset: .88, blend: .34 };

function makeMembrane(parent,material,rows=24,cols=18){
  const n=(rows+1)*(cols+1),pos=new Float32Array(n*3),uv=new Float32Array(n*2),idx=[];
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){const k=i*(cols+1)+j;uv[k*2]=j/cols;uv[k*2+1]=i/rows;
    if(i<rows&&j<cols)idx.push(k,k+cols+1,k+1,k+1,k+cols+1,k+cols+2);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(idx);
  const m=new THREE.Mesh(g,material);m.castShadow=m.receiveShadow=true;parent.add(m);
  const P=V3(0,0,0),nrm=V3(0,0,0),e1=V3(0,0,0),e2=V3(0,0,0);
  // Stretches the membrane between edge A and edge B, pulled towards `toward` (scallop) and billowed out.
  m.userData.set=(A,B,toward,scallop,billow)=>{
    e1.subVectors(A[rows],A[0]);e2.subVectors(B[rows],B[0]);nrm.crossVectors(e1,e2).normalize();if(nrm.z>0)nrm.negate();
    for(let i=0;i<=rows;i++){const s=i/rows;for(let j=0;j<=cols;j++){
      const c=j/cols,sc=Math.sin(Math.PI*c),k=(i*(cols+1)+j)*3;
      P.lerpVectors(A[i],B[i],c).lerp(toward,scallop*sc*s*s*s).addScaledVector(nrm,billow*sc*Math.sin(Math.PI*Math.min(1,s*1.15)));
      pos[k]=P.x;pos[k+1]=P.y;pos[k+2]=P.z;}}
    g.attributes.position.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
  };
  return m;
}

export function createWings(dragon, M) {
  const { limbSkin, clawMat, membraneMat } = M;
  const wingParts=[];
  function createWing(s){
    const wing=new THREE.Group();wing.position.set(s*.4,2.6,.3);wing.scale.set(s*WING_SCALE,WING_SCALE,WING_SCALE);dragon.add(wing);
    const root=V3(0,0,0),elbow=V3(.95,.32,-.78),wrist=V3(1.55,1.9,-.3);
    const fingers=[
      [wrist,V3(2.5,2.75,-.45),V3(3.6,3.3,-.75)],
      [wrist,V3(2.7,1.95,-.8),V3(4.0,1.7,-1.25)],
      [wrist,V3(2.4,1.0,-1.05),V3(3.3,.2,-1.7)],
      [wrist,V3(1.95,.45,-1.2),V3(2.3,-.6,-1.9)]];
    const arm=[V3(-.2,-.08,.05),root,V3(.5,.1,-.48),elbow,V3(1.3,1.05,-.62),wrist];
    tube(wing,arm,ARM_WIDTH,ARM_DEPTH,limbSkin,{rings:ARM_RINGS,radial:14,up:V3(0,1,0)});
    const armPts=curvePts(arm,ARM_RINGS-1),stubT=SHOULDER_STUB.endRing/(ARM_RINGS-1);
    const stubRadius=t=>Math.min(keyed(ARM_WIDTH,t),keyed(ARM_DEPTH,t))*WING_SCALE*SHOULDER_STUB.inset;
    const shoulder={object:wing,a:armPts[0],b:armPts[SHOULDER_STUB.endRing],ra:stubRadius(0),rb:stubRadius(stubT),blend:SHOULDER_STUB.blend};
    const fk=[[0,.06],[.1,.05],[.45,.03],[.5,.036],[.56,.028],[1,.005]];
    for(const f of fingers)tube(wing,f,fk,fk,limbSkin,{rings:30,radial:10,up:V3(0,0,1)});
    skinBlob(wing,wrist,[.1,.1,.1],limbSkin);
    claw(wing,V3(1.62,2.0,-.22),V3(.15,.45,1).normalize(),V3(0,-1,0),.045,.2,clawMat);
    const edge=c=>curvePts(c,24),edges=fingers.map(edge);
    for(let k=0;k<3;k++)makeMembrane(wing,membraneMat).userData.set(edges[k],edges[k+1],wrist,.34,.1);
    makeMembrane(wing,membraneMat).userData.set(edge([wrist,V3(.8,1.1,.05),V3(.1,.15,.05)]),edge([wrist,elbow,root]),elbow,0,.03);
    // plagio: the rear membrane from the last finger to the flank, re-stretched every frame.
    wingParts.push({wing,s,plagio:makeMembrane(wing,membraneMat),edgeA:edges[3],root,elbow,wrist,shoulder});
  }
  createWing(-1);createWing(1);

  const _inv=new THREE.Matrix4(),_att=V3(0,0,0);
  function updateWingMembranes(){
    for(const w of wingParts){
      w.wing.updateMatrix();_inv.copy(w.wing.matrix).invert();
      _att.set(w.s*.62,1.72,-1.55).applyMatrix4(_inv);
      w.plagio.userData.set(w.edgeA,curvePts([w.wrist,w.elbow,w.root,_att.clone()],24),w.elbow,.2,.05);
    }
  }
  return { wingParts, updateWingMembranes };
}
