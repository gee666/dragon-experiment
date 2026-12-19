// Body: one continuous surface from tail tip to the back of the skull (tail, torso and neck).
// The cross-section is an ellipse per ring, shaped by the anatomy relief (muscles, ribs, folds) and welded
// smoothly around the roots of the legs and wings (bodyJoints.js). Rebuilt every frame by the animation.
import * as THREE from 'three';
import { TAU, V3, gauss, spline1, keyed } from '../lib/math.js';
import { sweep, frames } from '../lib/sweep.js';
import { anatomyRelief } from './bodyAnatomy.js';
import { createJoints } from './bodyJoints.js';

export const bodyCtrl=[ // x, y, z, half-width, half-depth  (tail tip first, neck end last)
  [2.95,.24,-.75,.03,.028],[3.25,.24,-1.9,.085,.075],[2.7,.27,-3.3,.155,.14],[1.45,.38,-4.05,.235,.215],
  [.3,.74,-3.65,.335,.315],[-.05,1.3,-2.65,.46,.45],[0,1.76,-1.6,.64,.6],[0,1.94,-.55,.72,.76],
  [0,2.06,.45,.64,.8],[0,2.62,1.08,.5,.55],[0,3.3,1.32,.33,.355],[0,3.86,1.3,.27,.29],[0,4.16,1.46,.24,.26]
];
export const NC=bodyCtrl.length;
export const RADIAL=72;                 // vertices around one ring

// Ring spacing (world units) against the arc fraction of the rest spine: coarse on the tail, fine over the torso
// and neck where the muscles and folds are, and back to .054 at the neck end, where the nape is welded on.
const RING_SPACING=[[0,.09],[.4,.07],[.5,.032],[.93,.03],[.96,.05],[1,.054]];
const SPACING_STEPS=4000;
const FRAME_ANCHOR=6;                   // control point (hips) from which torso and neck are swept with "up" kept upright
const UP=V3(0,1,0);
const BREATH_CENTRE=7.6,BREATH_WIDTH=1.1;
const TIP_ROUNDING=4;                   // rings over which the tail tip closes
const SHAPE_POWER=[.86,.92];            // flattening of the ellipse's sides and of its top and bottom
const BELLY_FLATTEN=.94;                // the underside is a little flatter than the back
const DORSAL_RIDGE=[.07,.2];            // height (fraction of depth) and angular width of the ridge along the spine
const CREASE_SHADE=3;                   // vertex colour darkening per unit of crease depth (ambient occlusion in folds)

const restCurve=new THREE.CatmullRomCurve3(bodyCtrl.map(c=>V3(c[0],c[1],c[2])),false,'centripetal');
// Arc fractions of the rings, spaced by RING_SPACING.
const ringU=(()=>{
  const len=restCurve.getLength(),cum=new Float64Array(SPACING_STEPS+1);
  for(let k=1;k<=SPACING_STEPS;k++)cum[k]=cum[k-1]+len/SPACING_STEPS/keyed(RING_SPACING,(k-.5)/SPACING_STEPS);
  const n=Math.round(cum[SPACING_STEPS]),out=new Float64Array(n+1);
  for(let i=0,k=0;i<=n;i++){
    const want=i/n*cum[SPACING_STEPS];
    while(k<SPACING_STEPS-1&&cum[k+1]<want)k++;
    out[i]=Math.min(1,(k+(want-cum[k])/Math.max(1e-9,cum[k+1]-cum[k]))/SPACING_STEPS);
  }
  return out;
})();
export const RINGS=ringU.length;
// Rest spine parameter (0..NC-1) of each ring.
export const ringRestT=Float64Array.from(ringU,u=>restCurve.getUtoTmapping(u)*(NC-1));
// First ring at or past `ti` on the rest spine.
export const ringAt=ti=>{let i=0;while(i<RINGS-1&&ringRestT[i]<ti)i++;return i;};
// Ring nearest to arc fraction u of the rest spine.
export const ringAtArc=u=>{let i=0;while(i<RINGS-1&&ringU[i+1]<=u)i++;return i+1<RINGS&&ringU[i+1]-u<u-ringU[i]?i+1:i;};
const anchorRing=ringAt(FRAME_ANCHOR);

// Behind the hips "up" is world up; from the hips forward the frames are rotation minimising, so the
// section never rolls over along the curled tail and the back stays on top along torso and neck.
function bodyFrames(points){
  const F=frames(points.slice(anchorRing),UP),T=[],U=[],S=[];
  for(let i=0;i<anchorRing;i++){
    const t=points[i+1].clone().sub(points[Math.max(0,i-1)]).normalize(),u=UP.clone().addScaledVector(t,-UP.dot(t)).normalize();
    T.push(t);U.push(u);S.push(new THREE.Vector3().crossVectors(u,t).normalize());
  }
  return {T:T.concat(F.T),U:U.concat(F.U),S:S.concat(F.S)};
}

// The body mesh starts without its skin: the skin is painted for the finished surface, once the limbs are welded on.
export function createBody(dragon) {
  const bodyW=bodyCtrl.map(c=>c[3]),bodyH=bodyCtrl.map(c=>c[4]);
  const ringT=new Float32Array(RINGS),ringW=new Float32Array(RINGS),ringH=new Float32Array(RINGS);
  const { relief, crease, folds }=anatomyRelief(ringRestT,RADIAL,restCurve,bodyW,bodyH);
  // Live control points; the animation moves these, then calls bodyPath() + body.userData.build().
  const ctrlNow=bodyCtrl.map(c=>V3(c[0],c[1],c[2]));
  function bodyPath(breath=0){
    const curve=new THREE.CatmullRomCurve3(ctrlNow,false,'centripetal'),pts=[];
    for(let i=0;i<RINGS;i++){
      const tp=curve.getUtoTmapping(ringU[i]),ti=tp*(NC-1),chest=1+breath*gauss(ti,BREATH_CENTRE,BREATH_WIDTH),tip=Math.min(1,Math.sqrt(i/TIP_ROUNDING));
      ringT[i]=ti;ringW[i]=spline1(bodyW,ti)*chest*tip;ringH[i]=spline1(bodyH,ti)*chest*tip;pts.push(curve.getPoint(tp));
    }
    return pts;
  }
  const current={points:null,F:null};
  const orient=points=>{current.points=points;current.F=bodyFrames(points);joints.prepare();return current.F;};
  const joints=createJoints(current);
  const bodyShape=(i,t,a)=>{
    const j=Math.round(a/TAU*RADIAL),w=ringW[i],h=ringH[i],s=Math.sin(a),c=Math.cos(a),aa=Math.abs(a>Math.PI?a-TAU:a);
    let x=Math.sign(s)*Math.pow(Math.abs(s),SHAPE_POWER[0])*w;
    let y=Math.sign(c)*Math.pow(Math.abs(c),SHAPE_POWER[1])*h*(c<0?BELLY_FLATTEN:1)+h*DORSAL_RIDGE[0]*gauss(aa,0,DORSAL_RIDGE[1]);
    const r=relief[i*(RADIAL+1)+j];
    return joints.weld(i,x*r,y*r);
  };
  const bodyTint=(t,a,i)=>{const m=Math.max(.45,1-CREASE_SHADE*crease[i*(RADIAL+1)+Math.round(a/TAU*RADIAL)]);return [m,m,m];};
  const body=sweep(dragon,{pts:bodyPath(0),radial:RADIAL,shape:bodyShape,tint:bodyTint,orient,uv:(t,a)=>[t,a/TAU]});
  return { body, ctrlNow, bodyPath, ringH, folds, addJoint:joints.add, jointDistance:joints.distance };
}
