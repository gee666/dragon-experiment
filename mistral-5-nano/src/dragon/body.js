// Body: one continuous surface from tail tip to the back of the skull (tail, torso and neck).
// The cross-section is an ellipse per ring, shaped by the anatomy relief (muscles, ribs, folds) and welded
// smoothly around the roots of the legs and wings (bodyJoints.js). Rebuilt every frame by the animation.
import * as THREE from 'three';
import { TAU, V3, gauss, spline1, keyed, smoothstep } from '../lib/math.js';
import { sweep, frames } from '../lib/sweep.js';
import { anatomyRelief } from './bodyAnatomy.js';
import { createJoints } from './bodyJoints.js';
import { createBodyProbe } from './bodyProbe.js';
import { createNeckJoint } from './neckJoint.js';
import { createShoulderFlex } from './shoulderFlex.js';
import { layoutSpines } from './spineLayout.js';

// x, y, z, half-width, half-depth  (tail tip first, neck end last). The tail is as long as the torso, neck and
// head together: from the hips it rests across a boulder behind the dragon, drops to the rock and lies along the
// back of the cliff top (heights fitted to the rock under it), and its last third lifts off at the cliff edge, the
// tip held up and curling inward.
export const bodyCtrl=[
  [3.85,2.1,-3.45,.034,.032],[4.15,1.7,-3.9,.05,.048],[4.05,1.1,-4.45,.07,.066],[3.7,.55,-4.95,.094,.088],
  [3.15,.12,-5.55,.122,.114],[2.4,.182,-6,.155,.145],[1.45,.13,-6.1,.192,.18],[.5,.224,-5.9,.235,.22],
  [-.25,.3,-5.5,.29,.27],[-.5,1.3,-4.4,.35,.33],[-.28,1.24,-3.55,.44,.42],[-.05,1.32,-2.65,.54,.52],
  [0,1.76,-1.6,.64,.6],[0,1.94,-.55,.72,.76],
  [0,2.06,.45,.64,.8],[0,2.62,1.08,.5,.55],[0,3.3,1.32,.33,.355],[0,3.86,1.3,.27,.29],[0,4.16,1.46,.24,.26]
];
export const NC=bodyCtrl.length;
export const HIPS=12;                   // control point over the hind leg roots; the tail is everything before it
export const RADIAL=72;                 // vertices around one ring

// Ring spacing (world units) against the spine parameter ti: a little finer towards the thin tail tip, fine over the torso
// and neck where the muscles and folds are, and back to .054 at the neck end, where the nape is welded on.
const RING_SPACING=[[0,.055],[3,.07],[7,.08],[10.2,.065],[11.3,.032],[16.06,.03],[16.7,.05],[18,.054]];
const SPACING_STEPS=4000;
const UP=V3(0,1,0);
const BREATH_CENTRE=13.6,BREATH_WIDTH=1.1;
// Tensed neck muscles thicken the neck between these spine parameters (eased in and out), by `swell` at full tension.
const NECK_TENSION={rise:[14.6,15.4],fall:[17,17.8],swell:.07};
const TIP_ROUNDING=4;                   // rings over which the tail tip closes
const SHAPE_POWER=[.86,.92];            // flattening of the ellipse's sides and of its top and bottom
const BELLY_FLATTEN=.94;                // the underside is a little flatter than the back
const DORSAL_RIDGE=[.07,.2];            // height (fraction of depth) and angular width of the ridge along the spine
const CREASE_SHADE=3;                   // vertex colour darkening per unit of crease depth (ambient occlusion in folds)
// Skin mound each dorsal spine grows out of: height and length along the back (fractions of the spine's height and
// base length) and half width across the back (fraction of the spine's height, world units).
const SPINE_MOUND={height:.14,length:.6,width:.35};
const MOUND_REACH=3;                    // the mound is left out beyond this many angular half widths

// The unit cross-section (half-width and half-depth 1) at each of the RADIAL+1 angles around a ring, angle 0 on
// the spine, with the dorsal ridge; and the angle from the spine. The same for every ring, so worked out once.
const SECTION=(()=>{
  const x=new Float64Array(RADIAL+1),y=new Float64Array(RADIAL+1),angle=new Float64Array(RADIAL+1);
  for(let j=0;j<=RADIAL;j++){
    const a=j/RADIAL*TAU,s=Math.sin(a),c=Math.cos(a),aa=Math.abs(a>Math.PI?a-TAU:a);
    x[j]=Math.sign(s)*Math.pow(Math.abs(s),SHAPE_POWER[0]);
    y[j]=Math.sign(c)*Math.pow(Math.abs(c),SHAPE_POWER[1])*(c<0?BELLY_FLATTEN:1)+DORSAL_RIDGE[0]*gauss(aa,0,DORSAL_RIDGE[1]);
    angle[j]=aa;
  }
  return { x, y, angle };
})();

const restCurve=new THREE.CatmullRomCurve3(bodyCtrl.map(c=>V3(c[0],c[1],c[2])),false,'centripetal');
// Arc fractions of the rings, spaced by RING_SPACING.
const ringU=(()=>{
  const len=restCurve.getLength(),cum=new Float64Array(SPACING_STEPS+1);
  for(let k=1;k<=SPACING_STEPS;k++)cum[k]=cum[k-1]+len/SPACING_STEPS/keyed(RING_SPACING,restCurve.getUtoTmapping((k-.5)/SPACING_STEPS)*(NC-1));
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
const ringArc=Float64Array.from(ringU,u=>u*restCurve.getLength());
// First ring at or past `ti` on the rest spine.
export const ringAt=ti=>{let i=0;while(i<RINGS-1&&ringRestT[i]<ti)i++;return i;};
const anchorRing=ringAt(HIPS);
const spineLayout=layoutSpines(restCurve,NC);

// Per ring: height (world units) and angular half width of the skin mounds under the dorsal spines.
function spineMounds(){
  const { spines, arcAt }=spineLayout,height=new Float32Array(RINGS),width=new Float32Array(RINGS);
  const bodyH=bodyCtrl.map(c=>c[4]);
  for(let i=0;i<RINGS;i++){
    const s=arcAt(ringRestT[i]);let sum=0,wide=0;
    for(const sp of spines){
      const m=SPINE_MOUND.height*sp.height*gauss(s,sp.arc,SPINE_MOUND.length*sp.base);
      sum+=m;wide+=m*SPINE_MOUND.width*sp.height;
    }
    height[i]=sum;width[i]=sum>1e-6?wide/sum/spline1(bodyH,ringRestT[i]):1;
  }
  return { height, width };
}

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
  const mound=spineMounds(),shoulders=createShoulderFlex(ringRestT,RADIAL,restCurve,bodyW,bodyH);
  // Live control points; the animation moves these, then calls bodyPath() + body.userData.build().
  const ctrlNow=bodyCtrl.map(c=>V3(c[0],c[1],c[2]));
  // breath: chest and belly swell (fraction of their size); tension: 0..1, neck muscles bunched.
  function bodyPath(breath=0,tension=0){
    const curve=new THREE.CatmullRomCurve3(ctrlNow,false,'centripetal'),pts=[];
    const { rise, fall, swell }=NECK_TENSION;
    for(let i=0;i<RINGS;i++){
      const tp=curve.getUtoTmapping(ringU[i]),ti=tp*(NC-1),tip=Math.min(1,Math.sqrt(i/TIP_ROUNDING));
      const chest=1+breath*gauss(ti,BREATH_CENTRE,BREATH_WIDTH)+tension*swell*smoothstep(rise[0],rise[1],ti)*(1-smoothstep(fall[0],fall[1],ti));
      ringT[i]=ti;ringW[i]=spline1(bodyW,ti)*chest*tip;ringH[i]=spline1(bodyH,ti)*chest*tip;pts.push(curve.getPoint(tp));
    }
    return pts;
  }
  const current={points:null,F:null};
  // Offset (x, y) of vertex j of ring i from the ring's centre before the limbs are welded on, written into out.
  const section=(i,j,out)=>{
    const w=ringW[i],h=ringH[i],aa=SECTION.angle[j];
    const y=SECTION.y[j]*h+(aa<MOUND_REACH*mound.width[i]?mound.height[i]*gauss(aa,0,mound.width[i]):0);
    const r=relief[i*(RADIAL+1)+j]*shoulders.relief(i,j);
    out[0]=SECTION.x[j]*w*r;out[1]=y*r;
    return out;
  };
  const orient=points=>{current.points=points;current.F=bodyFrames(points);joints.prepare(section);neck.prepare();return current.F;};
  const joints=createJoints(current,RINGS,RADIAL),neck=createNeckJoint(current,ringArc,RADIAL);
  const raw=[0,0];
  const bodyShape=(i,t,a)=>{
    const j=Math.round(a/TAU*RADIAL);
    section(i,j,raw);
    return joints.weld(i,j,raw[0],raw[1],[0,0]);
  };
  const bodyTint=(t,a,i)=>{const m=Math.max(.45,1-CREASE_SHADE*crease[i*(RADIAL+1)+Math.round(a/TAU*RADIAL)]);return [m,m,m];};
  const body=sweep(dragon,{pts:bodyPath(0),radial:RADIAL,shape:bodyShape,tint:bodyTint,orient,refine:pos=>{joints.relax(pos);neck.settle();},warp:neck.warp,uv:(t,a)=>[t,a/TAU]});
  const probe=createBodyProbe(body,current,RADIAL);
  return { body, ctrlNow, bodyPath, ringH, folds, spineLayout, probe, aimHead:neck.aim, flexWing:shoulders.flex, joinHead:neck.join, addJoint:joints.add, jointDistance:joints.distance };
}
