// Skeleton shared by the offline sculptor and the runtime.
// Rest pose: every joint frame is axis aligned. +X forward, +Y up, +Z right side of the body.
export const V = {
  add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],
  mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s], dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
  cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
  len:a=>Math.hypot(a[0],a[1],a[2]), norm:a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},
  mix:(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t],
};
export const HEAD_POS=[3.06,5.78,0], HEAD_PITCH=-0.16, HEAD_SCALE=1.34, JAW_OPEN=0.24;
export const HINGE=[.06,-.10,0]; // head-local
const cH=Math.cos(HEAD_PITCH), sH=Math.sin(HEAD_PITCH);
export const headToBody=p=>[HEAD_POS[0]+HEAD_SCALE*(cH*p[0]-sH*p[1]),HEAD_POS[1]+HEAD_SCALE*(sH*p[0]+cH*p[1]),HEAD_POS[2]+HEAD_SCALE*p[2]];
const cJ=Math.cos(-JAW_OPEN), sJ=Math.sin(-JAW_OPEN);
export const jawToHead=p=>{const x=p[0]-HINGE[0],y=p[1]-HINGE[1];return[HINGE[0]+cJ*x-sJ*y,HINGE[1]+sJ*x+cJ*y,p[2]]};

export const WR=[.42,5.95,2.5];
export const FINGERS=[
  {d:V.norm([.30,.62,.74]),L:5.5,r:.12},
  {d:V.norm([-.30,.55,.80]),L:6.2,r:.108},
  {d:V.norm([-.72,.20,.68]),L:5.6,r:.10},
  {d:V.norm([-.93,-.28,.34]),L:4.6,r:.092},
];
export const FJ=[0,.38,.70];
export const BONES=[];
const B=(name,parent,pos,side=false)=>BONES.push({name,parent,pos,side});
B('hips',null,[-1.6,2.55,0]);
B('sp1','hips',[-.7,2.66,0]); B('sp2','sp1',[.1,2.78,0]); B('chest','sp2',[.7,2.95,0]);
const NECK=[[1.42,3.28],[1.90,3.58],[2.24,3.98],[2.40,4.45],[2.46,4.92],[2.62,5.38]];
NECK.forEach((p,i)=>B('n'+i,i?'n'+(i-1):'chest',[p[0],p[1],0]));
B('head','n5',HEAD_POS); B('jaw','head',headToBody(HINGE));
const TAIL=[[-2.35,2.42],[-2.95,2.22],[-3.55,1.95],[-4.15,1.66],[-4.8,1.36],[-5.45,1.08],[-6.1,.85],[-6.75,.67],[-7.4,.55],[-8.05,.48],[-8.7,.45],[-9.35,.46]];
TAIL.forEach((p,i)=>B('t'+i,i?'t'+(i-1):'hips',[p[0],p[1],0]));
B('fu','chest',[.82,2.48,.70],1); B('fl','fu',[.36,1.62,.88],1); B('fh','fl',[1.0,.80,.86],1); B('ft','fh',[1.34,.24,.88],1);
B('hu','hips',[-1.55,2.35,.50],1); B('hl','hu',[-.62,1.52,1.02],1); B('hh','hl',[-1.72,.98,.92],1); B('ht','hh',[-1.22,.24,.98],1);
B('wh','chest',[.25,3.38,.42],1); B('wf','wh',[-.72,4.45,1.32],1); B('ww','wf',WR,1);
FINGERS.forEach((f,i)=>FJ.forEach((t,j)=>B(`f${i}${j}`,j?`f${i}${j-1}`:'ww',V.add(WR,V.mul(f.d,t*f.L)),1)));
export const BI=Object.fromEntries(BONES.map((b,i)=>[b.name,i]));
export const BP=n=>BONES[BI[n]].pos;
// centre line of the whole spine, tail tip to skull: x,y,rTop,rBot,rSide
export const SPINE=[
 [-10.0,.50,.02,.02,.02],[-9.35,.46,.06,.06,.06],[-8.7,.45,.09,.085,.09],[-8.05,.48,.12,.11,.12],[-7.4,.55,.155,.14,.15],[-6.75,.67,.19,.175,.18],
 [-6.1,.85,.225,.21,.215],[-5.45,1.08,.265,.255,.25],[-4.8,1.36,.305,.305,.29],[-4.15,1.66,.345,.36,.335],[-3.55,1.95,.385,.415,.38],
 [-2.95,2.22,.43,.47,.43],[-2.35,2.42,.47,.54,.485],[-1.7,2.55,.49,.60,.52],[-1.0,2.62,.51,.62,.53],[-.3,2.70,.55,.78,.63],
 [.35,2.82,.60,1.0,.72],[.95,3.02,.58,1.06,.70],[1.42,3.28,.50,.92,.57],[1.90,3.58,.42,.70,.46],[2.24,3.98,.37,.55,.385],
 [2.40,4.45,.36,.48,.375],[2.46,4.92,.355,.45,.365],[2.62,5.38,.35,.42,.36],[2.93,5.70,.33,.33,.33],[3.2,5.86,.22,.22,.22]];
