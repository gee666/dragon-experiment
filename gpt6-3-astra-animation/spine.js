'use strict';
// Stations along the curved bind spine, in centimetres. Skinning is a
// second pass on the loaded pose: the rib spring, strides, wet tail and
// jaw articulations still act before a turn travels through the animal.
const jointCount=36, jointSpacing=40;
function makeBackbone(){
 const vectors=()=>Array.from({length:jointCount},()=>new T.Vector3());
 const joints=Array.from({length:jointCount},()=>new T.Matrix4());
 const neutral=vectors(),bent=vectors(),path=vectors();
 const tangent=new T.Vector3(),axis=new T.Vector3(),d=new T.Vector3(),v=new T.Vector3();
 const spin=new T.Matrix4(),yaw=new T.Matrix4(),pitch=new T.Matrix4();
 const bind=[];
 function solve(t,q){
  if(!bind.length){
   let j=0;
   for(let i=0;i<jointCount;i++){
    const s=i*jointSpacing;
    while(j+2<arc.length&&arc[j+1]<s)j++;
    bind.push([j,clamp((s-arc[j])/(arc[j+1]-arc[j]))]);
   }
  }
  const {paddle,pull}=posture(q,t);
  const at=(dt,key)=>{
   const f=clamp((t+dt)*Hz,0,trajectory.length-1),i=Math.floor(f);
   return mix(trajectory[i][key],trajectory[min(i+1,trajectory.length-1)][key],f-i);
  };
  const courseChange=clamp(at(.2,'head')-at(-.26,'head'),-.8,.8);
  const spinRate=clamp((rollAt(t+.23)-rollAt(t-.23))*.64,-1,1);
  const coiling=q.flightFold===undefined?envelope(42.52,48.27,t,.63):0;
  const looping=coiling*(1-.94*pull);
  const wet=smooth(7,3,q.y)*(1-paddle);
  const turning=clamp(q.bank*1.8+courseChange,-1,1);
  const striking=max(envelope(77.77,79.33,t,.38),envelope(95.74,98.46,t,.49));
  const fire=max(...attacks.map(([time,i])=>envelope(-.83,3.58,(t-time)*fireRate(i),.71)));
  const roll=rollAt(t);
  // Sample the moving neutral axis before bending it. The original
  // tail doubles back twice, so using vertex x as a bone index fails.
  for(let i=0;i<jointCount;i++){
   const [j,u]=bind[i];
   neutral[i].set(...tailProbe(j,t,q)).lerp(d.set(...tailProbe(j+1,t,q)),u).multiplyScalar(100);
  }
  for(let i=0;i<jointCount;i++){
   const s=i*jointSpacing;
   const neck=1-smooth(60,250,s),girdle=smooth(214,482,s),lash=smooth(458,1250,s);
   const ahead=.164-.22*neck-.48*girdle-.37*lash;
   // A roll starts at the wing roots. Delay increases to the pelvis;
   // the lash catches up only after the shoulder has stopped turning.
   let twist=clamp(rollAt(t+ahead)-roll,-1.93,1.93);
   twist+=.83*(at(ahead,'bank')-q.bank)-.23*neck*turning;
   const local=1-.78*wet*lash;
   // Slower catch-up through the rear half avoids reversing the
   // tail as abruptly as the leading shoulder changes sides.
   const waveFront=(s-165)*.0098-.42*sin(rollAt(t-lash*.35));
   const sweep=spinRate*(.49*cos(waveFront)+.025);
   let side=sweep+.54*turning*cos((s-122)*.0084)+.41*courseChange*(1-2*girdle);
   let up=abs(spinRate)*(.36*sin(waveFront+.37)+.48*lash+.74*sin(PI*clamp(s/276)));
   // Follow the curvature of the loop. The forward sections are
   // already rounding the bend when the pelvis is still on the dive.
   const lag=.34*neck+.11-.48*girdle-.31*lash;
   const delta=at(lag,'tilt')-q.tilt;
   up-=looping*clamp(delta*.93,-.98,.45);
   up+=looping*(.59*sin(PI*clamp(s/284))+.2*neck);
   // Curvature continues beyond the pelvis. While the chest rounds
   // the loop, the distal vertebrae still follow the descending arc.
   up+=looping*(.76*smooth(473,1205,s)+.28*sin(.009*s-q.tilt));
   side+=coiling*(.24+.13*sin(q.tilt))*cos(s*.0097-.93*q.tilt);
   twist+=coiling*.36*sin(s*.0083-1.15*q.tilt);
   const beat=q.stroke-.0076*s;
   up+=(1-paddle)*(1-coiling)*(.135*(1-q.glide)*sin(beat)-.27*clamp(delta,-.7,.7));
   twist+=.08*sin(beat+.38)*(1-q.glide);
   // Lateral flexion is a travelling change in tangent, not an
   // offset of the tail. The neck leads the shoulder by a quarter beat.
   const phase=q.scull-1.28-.0118*s+.0046*max(0,s-510);
   const wave=(.49+.32*smooth(32,340,s)+.28*lash);
   // The low wing yanks the shoulder back. The pelvis follows,
   // then the far wing counters the yaw as the wrist comes free.
   const impact=t-.25*girdle-.32*lash;
   side-=.49*envelope(79.04,79.78,impact,.26)-.24*envelope(79.52,80.36,impact,.29);
   side=mix(side,wave*sin(phase)+.61*q.steer*cos(s*.006),paddle);
   up=mix(up,.33*cos(phase-.63)+.24*girdle-.23*neck,paddle);
   twist+=paddle*(.31*cos(phase)+.14*sin(q.scull-s*.006));
   if(q.flightFold!==undefined){
    up-=clamp(delta*.64,-.75,.42);
    up+=q.diveLoad*.089*sin((s-195)*.009);
   }
   const free=(1-smooth(0,.98,fire)*neck)*(1-striking*neck);
   tangent.subVectors(neutral[min(i+1,jointCount-1)],neutral[max(0,i-1)]).normalize();
   // Smooth the tangent over the throat/chest junction. A vertical
   // neck turning into broad ribs otherwise pinches the armpit.
   if(s<400)tangent.lerp(d.set(1,0,0),.63*(1-smooth(178,400,s))).normalize();
   axis.set(tangent.y,-tangent.x,0).normalize();
   spin.makeRotationAxis(tangent,twist*free);
   yaw.makeRotationAxis(axis,side*local*free);
   pitch.makeRotationZ(up*local*free);
   joints[i].copy(pitch).multiply(yaw).multiply(spin);
  }
  // Integrate both ways from the breastbone. Normalize the mean
  // tangent so even the tightest curl keeps each link's length.
  const rib=7;
  bent[rib].copy(neutral[rib]);
  // Integrating from a fixed rib would pin it in space. Carry it
  // across the track in quadrature with its sideways tangent.
  const drive=q.scull-1.28-.0118*rib*jointSpacing;
  bent[rib].z+=paddle*48*cos(drive);
  bent[rib].y-=paddle*18*sin(drive-.63);
  for(const step of [-1,1])for(let i=rib+step;i>=0&&i<jointCount;i+=step){
   const j=i-step;
   d.subVectors(neutral[i],neutral[j]);
   const length=d.length();
   v.copy(d).applyMatrix4(joints[j]);
   d.applyMatrix4(joints[i]).add(v).setLength(length);
   bent[i].copy(bent[j]).add(d);
  }
  // When the tail is streaming fast in air, distribute the bend
  // over several links. A tight local kink cannot propagate through
  // a heavy tail at this speed. Preserve the length of each link.
  const taut=max(envelope(81.1,84.11,t,.91),envelope(145.28,147.69,t,.53));
  if(taut>0){
   for(let j=7;j<jointCount;j++)path[j].copy(bent[j]);
   for(let i=14;i<jointCount;i++){
    d.subVectors(path[i],path[i-1]);
    const len=d.length();
    v.subVectors(path[min(i+6,jointCount-1)],path[max(0,i-7)]).setLength(len);
    d.lerp(v,taut*.95).setLength(len);
    bent[i].copy(bent[i-1]).add(d);
   }
  }
  // Keep the muzzle registered to its target during a snap or shot.
  const lock=max(fire,striking);
  const shift=v.subVectors(neutral[0],bent[0]).multiplyScalar(lock);
  for(let i=0;i<jointCount;i++){
   d.copy(neutral[i]).applyMatrix4(joints[i]);
   joints[i].setPosition(bent[i].sub(d).add(shift));
  }
 }
 // Shadow, surface intersection and visible skin use the same palette.
 function probe(point,s){
  const x=clamp(s/jointSpacing,0,jointCount-1),i=min(jointCount-2,Math.floor(x));
  d.fromArray(point).multiplyScalar(100);
  v.copy(d).applyMatrix4(joints[i]);
  return v.lerp(d.applyMatrix4(joints[i+1]),x-i).multiplyScalar(.01).toArray();
 }
 return {joints,solve,probe,neutral};
}
