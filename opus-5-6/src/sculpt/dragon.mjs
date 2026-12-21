import {V,SPINE,FINGERS,FJ,WR,BP,HEAD_POS,HEAD_PITCH,HEAD_SCALE,JAW_OPEN,HINGE,headToBody,jawToHead} from '../rig.mjs';
import {Sweep,Ell,sminK,smaxK,ss} from './field.mjs';
const spineBones=['t11','t10','t9','t8','t7','t6','t5','t4','t3','t2','t1','t0','hips','sp1','sp2','chest','n0','n1','n2','n3','n4','n5','head'];
class Spine extends Sweep{ // bones run root->tip in both directions from the hips
  weights(x,y,z,out,g){const s=this.near(x,y,z).s,J=this.bj,n=J.length;const hi=12;
    const centers=J.map((v,i)=>i<hi?(v+(i?J[i-1]:0))/2:i===hi?(J[11]+J[13])/2:(v+(i<n-1?J[i+1]:v+.3))/2);
    let i=0;while(i<n-1&&s>centers[i+1])i++;
    if(s<=centers[0]){out[idx[0]]=(out[idx[0]]||0)+g;return} if(i===n-1){out[idx[i]]=(out[idx[i]]||0)+g;return}
    const f=ss(0,1,(s-centers[i])/(centers[i+1]-centers[i]));out[idx[i]]=(out[idx[i]]||0)+g*(1-f);out[idx[i+1]]=(out[idx[i+1]]||0)+g*f}
}
import {BI} from '../rig.mjs';
const idx=spineBones.map(b=>BI[b]);
export const spine=new Spine(SPINE.map(p=>[p[0],p[1],0,p[2],p[3],p[4]]),{bones:spineBones,planar:true,p:2.15,k:.1,sub:6});

const SW=(pts,bones,k=.08,o={})=>new Sweep(pts,{bones:[].concat(bones),k,...o});
export const body=[];let mass=1;const P=(...a)=>{for(const q of a){if(mass!==1){if(q.c&&q.S)for(const c of q.c)for(let i=3;i<6;i++)c[i]*=mass;else if(q.r)q.r=q.r.map(v=>v*mass);q.br*=mass}body.push(q)}};
// --- shoulder girdle and chest
P(SW([[.45,3.38,.36,.14],[.62,3.05,.50,.24],[.80,2.62,.60,.27],[.86,2.32,.66,.22]],'chest',.16));          // scapula
P(SW([[1.45,2.72,.20,.26],[1.12,2.42,.36,.30],[.85,2.22,.58,.24]],'chest',.18));                          // pectoral
P(SW([[1.75,3.62,.22,.12],[1.35,3.12,.38,.17],[.95,2.75,.58,.18]],['n0','chest'],.12));                    // brachiocephalic strap
P(SW([[.30,3.42,.34,.17],[-.25,3.24,.34,.19],[-.9,2.98,.26,.10]],['chest','sp2'],.16));                      // wing back muscle
P(SW([[.15,3.32,.42,.12],[.10,2.95,.56,.16],[.05,2.55,.56,.10]],['chest','sp2'],.14));                       // wing depressor along the flank
P(new Ell([-1.62,2.72,.30],[.42,.26,.24],{bones:['hips'],k:.18}));                                          // pelvis crest
for(let i=0;i<6;i++){const x=.48-i*.27,l=1-i*.09;P(SW([[x+.02,3.05,.50,.05],[x-.06,2.72,.655-i*.024,.055],[x-.10,2.30+i*.04,.60-i*.026,.055],[x-.04,2.0+i*.08,.43-i*.02,.04]],i<2?'chest':i<4?'sp2':'sp1',.10));}  // ribs
mass=1.34;// --- foreleg
P(SW([[.80,2.62,.66,.28],[.62,2.12,.80,.235],[.40,1.68,.88,.175]],['fu'],.14));
P(SW([[.50,2.55,.72,.18],[.32,2.10,.84,.165],[.27,1.68,.89,.11]],['fu'],.10));                             // triceps
P(SW([[.98,2.40,.72,.13],[.80,2.02,.84,.15],[.55,1.68,.90,.10]],['fu'],.08));                              // biceps
P(new Ell([.27,1.60,.89],[.12,.12,.10],{bones:['fl','fu'],k:.08}));                                         // elbow
P(SW([[.36,1.62,.88,.165],[.56,1.36,.89,.175],[.80,1.06,.87,.13],[1.0,.80,.86,.112]],['fl'],.08));
P(SW([[.48,1.66,.96,.08],[.68,1.32,.985,.09],[.90,.98,.93,.055],[1.02,.78,.90,.045]],['fl'],.05));          // extensor
P(SW([[.40,1.45,.82,.09],[.60,1.16,.80,.08],[.90,.82,.80,.045]],['fl'],.05));
P(new Ell([1.0,.80,.86],[.125,.12,.135],{bones:['fl','fh'],k:.07}));                                        // wrist
P(SW([[1.0,.78,.86,.115],[1.14,.52,.87,.12,.12,.135],[1.30,.28,.88,.125,.11,.19]],['fh'],.07));
function toes(base,bone,palm,spec,R){
  for(const [ang,len,off] of spec){const c=Math.cos(ang),s=Math.sin(ang),b=V.add(base,[off[0],0,off[1]]);
    const q=(f,y)=>[b[0]+c*len*f,y,b[2]+s*len*f];
    const pts=[[...q(-.12,base[1]+.02),R*1.0],[...q(.22,base[1]+.085),R*1.12],[...q(.40,base[1]+.075),R*.92],[...q(.62,base[1]+.03),R*.96],[...q(.82,base[1]-.05),R*.80],[...q(1.0,base[1]-.085),R*.74]];
    P(SW(pts,[palm,bone],.05,{mask:1}));
    P(new Ell(q(.24,base[1]+.12),[R*.9,R*.75,R*.85],{bones:[bone],k:.05,mask:1}),new Ell(q(.64,base[1]+.075),[R*.75,R*.6,R*.78],{bones:[bone],k:.04,mask:1}));
    P(new Ell(q(.90,base[1]-.10),[R*1.0,R*.6,R*.85],{bones:[bone],k:.04,mask:1}));                         // toe pad
    toeTips.push({p:q(1.0,base[1]-.07),d:[c,0,s],bone,R});
  }}
export const toeTips=[];
const FT=[[-.62,.40,[-.02,-.13]],[-.20,.52,[.04,-.055]],[.20,.52,[.04,.055]],[.62,.42,[-.02,.13]]];
toes([1.36,.21,.88],'ft','fh',FT,.092);
P(SW([[1.14,.42,.76,.07],[1.02,.27,.68,.06],[.95,.17,.64,.05]],['fh'],.05,{mask:1}));toeTips.push({p:[.95,.16,.64],d:V.norm([-.75,0,-.45]),bone:'fh',R:.07});
P(new Ell([1.30,.17,.88],[.17,.09,.17],{bones:['fh','ft'],k:.06,mask:1}));
mass=1.24;// --- hind leg
P(SW([[-1.72,2.55,.36,.42],[-1.28,2.12,.68,.44],[-.86,1.72,.92,.30],[-.64,1.54,1.0,.20]],['hu'],.20));
P(SW([[-2.12,2.35,.30,.28],[-1.80,1.92,.62,.29],[-1.25,1.60,.88,.20],[-.90,1.46,.98,.13]],['hu'],.16));      // hamstrings
P(SW([[-1.25,2.70,.42,.20],[-.80,2.24,.76,.21],[-.52,1.74,1.0,.13]],['hu'],.12));                           // quadriceps
P(SW([[-1.0,2.55,.44,.10],[-.72,2.05,.72,.10],[-.55,1.62,.96,.06]],['hu','sp1'],.12));                      // knee fold
P(new Ell([-.58,1.52,1.02],[.17,.17,.15],{bones:['hl','hu'],k:.08}));                                        // patella
P(SW([[-.62,1.50,1.02,.20],[-.98,1.33,1.0,.20],[-1.38,1.12,.95,.135],[-1.70,.99,.92,.11]],['hl'],.09));
P(SW([[-.78,1.34,.98,.14],[-1.12,1.14,.96,.155],[-1.48,.98,.93,.08],[-1.80,.95,.92,.06]],['hl'],.06));      // calf
P(SW([[-.72,1.54,1.10,.08],[-1.08,1.38,1.10,.09],[-1.48,1.14,1.01,.05]],['hl'],.05));
P(new Ell([-1.76,.99,.92],[.13,.13,.11],{bones:['hh','hl'],k:.07}));                                         // hock
P(SW([[-1.74,.98,.92,.115],[-1.55,.66,.94,.115],[-1.30,.32,.98,.13,.12,.20]],['hh'],.07));
P(SW([[-1.68,1.0,.92,.06],[-1.43,.68,.94,.065],[-1.18,.38,.98,.05]],['hh'],.05));                            // front tendon
P(new Ell([-1.24,.17,.98],[.20,.10,.20],{bones:['hh','ht'],k:.07,mask:1}));
toes([-1.20,.22,.98],'ht','hh',[[-.58,.46,[-.02,-.15]],[-.19,.60,[.04,-.06]],[.19,.60,[.04,.06]],[.58,.48,[-.02,.15]]],.104);
P(SW([[-1.46,.42,.84,.075],[-1.60,.25,.76,.065],[-1.70,.16,.71,.055]],['hh'],.05,{mask:1}));toeTips.push({p:[-1.70,.15,.71],d:V.norm([-.8,0,-.4]),bone:'hh',R:.075});
mass=1.28;// --- wing arm
const SH=BP('wh'),EL=BP('wf');
const M=(a,b,t,o=[0,0,0])=>V.add(V.mix(a,b,t),o);
P(SW([[...M(SH,EL,-.12),.27],[...M(SH,EL,.25),.25],[...M(SH,EL,.6),.185],[...M(SH,EL,1),.135]],['wh'],.16,{mask:2}));
P(SW([[...M(SH,EL,.0,[.12,.05,.02]),.15],[...M(SH,EL,.35,[.13,.10,.05]),.14],[...M(SH,EL,.8,[.05,.06,.02]),.07]],['wh'],.08,{mask:2}));
P(new Ell(M(EL,EL,0,[-.03,-.02,.02]),[.15,.15,.14],{bones:['wf','wh'],k:.07,mask:2}));
P(SW([[...M(EL,WR,-.03),.13],[...M(EL,WR,.22),.155],[...M(EL,WR,.6),.112],[...M(EL,WR,1),.095]],['wf'],.07,{mask:2}));
P(SW([[...M(EL,WR,.02,[.08,-.05,-.04]),.08],[...M(EL,WR,.3,[.10,-.05,-.04]),.09],[...M(EL,WR,.75,[.05,-.03,-.02]),.045]],['wf'],.05,{mask:2}));
P(new Ell(WR,[.15,.15,.14],{bones:['ww','wf'],k:.06,mask:2}));
P(SW([[...WR,.10],[...V.add(WR,[.16,.10,-.02]),.085],[...V.add(WR,[.30,.13,-.04]),.06]],['ww'],.05,{mask:2}));
toeTips.push({p:V.add(WR,[.29,.128,-.04]),d:V.norm([.75,.25,-.1]),bone:'ww',R:.085,thumb:1});
mass=1;FINGERS.forEach((f,i)=>{const at=t=>V.add(WR,V.mul(f.d,t*f.L));const R=f.r;
  const pts=[[0,1.25],[.03,1.15],[.12,.80],[.33,.74],[FJ[1],1.05],[.43,.70],[.65,.56],[FJ[2],.80],[.75,.50],[.9,.36],[1,.24]].map(([t,r])=>[...at(t),R*r]);
  P(SW(pts,[`f${i}0`,`f${i}1`,`f${i}2`],.05,{mask:2,sub:4,up:[.3,.2,-.9]}));});

// --- head, in head-local coordinates
export const upper=[],jaw=[];
const H='head';
const U=(pts,k=.05,o={})=>{const s=new Sweep(pts,{k,...o});upper.push(s);return s}, J=(pts,k=.05,o={})=>{const s=new Sweep(pts,{k,...o});jaw.push(s);return s};
const UE=(c,r,k=.05,o={})=>upper.push(new Ell(c,r,{k,...o})), JE=(c,r,k=.05,o={})=>jaw.push(new Ell(c,r,{k,...o}));
UE([.0,.13,0],[.36,.27,.26],.08);U([[.45,.24,.07,.12],[.15,.30,.09,.14],[-.15,.28,.08,.15]],.10);
U([[.10,.12,0,.25,.20,.255],[.35,.125,0,.235,.19,.235],[.60,.115,0,.21,.18,.20],[.85,.085,0,.178,.155,.168],[1.10,.055,0,.152,.13,.152],[1.34,.035,0,.138,.115,.148],[1.50,.005,0,.10,.095,.112],[1.57,-.02,0,.065,.08,.072]],.06,{p:2.5});
export const brow=U([[1.10,.150,.080,.022],[.95,.195,.120,.036],[.80,.250,.165,.052],[.65,.305,.205,.062],[.50,.335,.232,.064],[.30,.335,.245,.066],[.08,.325,.240,.074],[-.10,.325,.215,.085]],.09);
U([[1.02,.02,.125,.030],[.82,.045,.165,.045],[.64,.055,.215,.052],[.44,.045,.262,.060],[.20,.01,.298,.066],[.0,-.03,.30,.064],[-.12,-.05,.285,.05]],.05);      // cheek arch
U([[.62,.31,0,.045],[.80,.262,0,.040],[1.0,.205,0,.035],[1.2,.168,0,.038],[1.36,.155,0,.042],[1.47,.11,0,.03]],.05);                                                  // nasal ridge
U([[1.06,.150,.09,.028],[1.20,.125,.105,.032],[1.34,.118,.10,.042]],.045);
UE([1.395,.085,.095],[.115,.075,.062],.05);
UE([.10,-.03,.245],[.20,.17,.085],.07);                                                                                                                           // jaw muscle root
UE([.36,.24,.215],[.13,.09,.07],.06);
U([[1.0,-.015,.115,.04],[.80,-.02,.140,.05],[.60,-.01,.178,.055],[.42,-.01,.215,.06],[.25,-.03,.24,.07]],.05);
export const lipU=[[1.53,-.075,.030],[1.46,-.090,.085],[1.34,-.082,.122],[1.18,-.060,.136],[1.02,-.066,.148],[.86,-.086,.165],[.70,-.074,.190],[.54,-.052,.222],[.38,-.060,.250],[.22,-.095,.270],[.12,-.12,.275]];
U(lipU.map((p,i)=>[...p,i<2?.036:.038]),.045);
U([[1.53,.0,0,.055],[1.575,-.055,0,.042],[1.585,-.115,0,.026]],.04);                                                                                              // beak hook
for(const [x,y,z,r] of [[.93,.115,.155,.022],[1.02,.105,.147,.018],[.84,.13,.17,.022],[1.12,.02,.142,.02],[.98,-.005,.155,.022],[.30,.13,.275,.03],[.20,.19,.27,.032],[.08,.10,.287,.032],[.22,.07,.297,.026],[-.06,.18,.27,.036]])UE([x,y,z],[r*1.5,r,r],.03);
export const EYE=[.565,.198,.176], EYE_R=.094;
const eyeAx=V.norm([1,-.40,-.22]);
const lid=new Ell(EYE,[.122,.110,.108],{k:.03,x:eyeAx});
const eyeOpen=new Ell(V.add(EYE,[.004,-.004,.095]),[.100,.043,.12],{x:eyeAx});
const socket=new Ell([.59,.195,.262],[.165,.088,.085],{x:eyeAx});
const nostril=new Ell([1.425,.098,.150],[.058,.024,.050],{x:V.norm([1,.45,-.35])}),nostril2=new Ell([1.385,.09,.12],[.05,.028,.03],{x:V.norm([1,.35,-.3])});
const ear=new Ell([.115,.115,.300],[.034,.046,.045]);
const palate=new Sweep([[1.44,-.14,0,.07,.12,.045],[1.2,-.135,0,.075,.12,.088],[.9,-.14,0,.075,.12,.112],[.55,-.135,0,.075,.12,.158],[.25,-.14,0,.065,.12,.195],[.0,-.12,0,.06,.10,.16],[-.25,-.10,0,.04,.05,.08]],{p:2.4});
const temporal=new Ell([.26,.205,.335],[.17,.055,.06],{x:V.norm([1,.12,-.1])}),snoutDish=new Ell([1.0,.09,.215],[.26,.045,.055],{x:V.norm([1,-.12,-.12])});
for(const [p,d,r] of [[[-.05,.325,.205],[-.90,.34,.24],.115],[[-.06,.21,.245],[-.86,.10,.46],.076],[[-.02,.05,.285],[-.80,-.05,.58],.062],[[-.01,-.07,.285],[-.76,-.28,.55],.054]]){const n=V.norm(d);U([[...V.add(p,V.mul(n,-.16)),r*1.1],[...V.add(p,V.mul(n,-.02)),r*1.06],[...V.add(p,V.mul(n,.055)),r*.90]],.075)}
U([[.05,.24,.10,.17],[-.20,.12,.11,.19],[-.42,-.12,.11,.20],[-.55,-.42,.10,.18]],.13);U([[.06,.02,.20,.13],[-.20,-.14,.20,.15],[-.40,-.42,.16,.16],[-.48,-.70,.12,.14]],.12);
// lower jaw, authored closed, stored rotated open
const jx=q=>jawToHead(q);
export const lipL=[[1.47,-.118,.030],[1.40,-.122,.070],[1.26,-.125,.098],[1.08,-.122,.118],[.90,-.142,.138],[.72,-.140,.165],[.54,-.116,.198],[.38,-.120,.226],[.24,-.145,.245]];
J([[.02,-.06,.262,.085,.10,.055],[.20,-.17,.258,.085,.095,.055],[.45,-.215,.225,.075,.08,.050],[.75,-.215,.170,.066,.07,.045],[1.05,-.20,.118,.058,.062,.042],[1.30,-.19,.072,.055,.06,.042],[1.42,-.182,.025,.055,.06,.04]],.05,{xf:jx});
J(lipL.map(p=>[...p,.030]),.04,{xf:jx});
J([[.10,-.235,0,.045,.10,.20],[.50,-.235,0,.04,.075,.17],[.90,-.22,0,.035,.06,.115],[1.25,-.205,0,.035,.055,.075],[1.42,-.19,0,.05,.06,.045]],.06,{xf:jx});
JE([1.36,-.235,0],[.12,.055,.062],.05,{xf:jx});
JE([.14,-.17,.262],[.16,.13,.07],.05,{xf:jx});
for(const [x,y,z,r] of [[.30,-.21,.268,.03],[.46,-.225,.248,.026],[.62,-.228,.220,.024],[.80,-.222,.185,.022],[1.0,-.21,.15,.02]])JE([x,y,z],[r*1.6,r,r],.03,{xf:jx});
const mouthFloor=new Sweep([[1.40,-.115,0,.10,.045,.03],[1.2,-.115,0,.1,.055,.066],[.9,-.13,0,.1,.06,.104],[.55,-.12,0,.1,.075,.155],[.25,-.13,0,.1,.07,.18]],{p:2.2,xf:jx});

const cH=Math.cos(HEAD_PITCH),sH=Math.sin(HEAD_PITCH);
export const toHead=(x,y,z)=>{const a=(x-HEAD_POS[0])/HEAD_SCALE,b=(y-HEAD_POS[1])/HEAD_SCALE;return[cH*a+sH*b,-sH*a+cH*b,z/HEAD_SCALE]};
const cull=(q,x,y,z,lim)=>{const c=q.bc;const dx=x-c[0],dy=y-c[1],dz=z-c[2],r=q.br+lim;return dx*dx+dy*dy+dz*dz>r*r};
function unionList(L,x,y,z,start=1){let d=start;for(const q of L){if(cull(q,x,y,z,Math.min(d,.6)+q.k))continue;d=sminK(d,q.eval(x,y,z),q.k)}return d}
export function headField(x,y,z,info){ // head-local, z>=0
  if(Math.hypot(x-.65,y,z)>1.35)return .4;
  let u=unionList(upper,x,y,z);
  u=smaxK(u,-socket.eval(x,y,z),.045);u=smaxK(u,-temporal.eval(x,y,z),.09);u=smaxK(u,-snoutDish.eval(x,y,z),.08);
  let l=lid.eval(x,y,z);l=smaxK(l,-eyeOpen.eval(x,y,z),.016);u=sminK(u,l,.028);
  // creases around the eye
  const er=Math.hypot(x-EYE[0],(y-EYE[1])*1.35,z-EYE[2]);u+=.0035*Math.sin(er*150)*ss(.225,.17,er)*ss(.125,.145,er)*ss(.27,.21,y);
  u=smaxK(u,-nostril.eval(x,y,z),.018);u=smaxK(u,-nostril2.eval(x,y,z),.015);u=smaxK(u,-ear.eval(x,y,z),.03);
  const pal=palate.eval(x,y,z);u=smaxK(u,-pal,.022);
  let j=unionList(jaw,x,y,z);const mf=mouthFloor.eval(x,y,z);j=smaxK(j,-mf,.022);
  if(info){info.pal=pal;info.mf=mf;info.u=u;info.j=j}
  // cheek skin joining the jaws near the hinge
  return sminK(u,j,.012+.10*ss(.42,.12,x));
}
const throat=[new Sweep([[.62,-.40,0,.05,.05,.12],[.30,-.34,0,.10,.10,.19],[.0,-.28,0,.15,.14,.22],[-.30,-.36,0,.20,.17,.23]].map(p=>[...headToBody(p),...p.slice(3).map(r=>r*HEAD_SCALE)]),{k:.09,bones:['jaw']}),
 new Sweep([[.08,.12,.12,.15],[-.18,.03,.13,.16],[-.38,-.15,.14,.15],[-.52,-.42,.13,.13]].map(p=>[...headToBody(p),p[3]*HEAD_SCALE]),{k:.10,bones:['head']})];
throat[0].bones=['head'];
export const NECKFOLD=1;
export function field(x,y,z,info){
  z=Math.abs(z);
  const sp=spine.full(x,y,z);let d=sp.d;
  // ventral plates as real relief
  const ven=-sp.vn, s=sp.s;
  let b=unionList(body,x,y,z,d);
  if(Math.abs(b)<.12){
    const near=ss(.10,.0,Math.abs(d-b));
    const w=ss(.42,.62,ven)*near*ss(1.2,2.6,s);
    if(w>0){const per=.155;const f=s/per,fr=f-Math.floor(f);b-=w*(.022*ss(0,.12,fr)*(1-.75*fr)-.006)*Math.min(1,spine.c[sp.i][4]*3.2);}
    // loose neck skin folds at the side
    const nk=ss(11.6,12.4,s)*near*(1-ss(.35,.6,Math.abs(ven)));
    if(nk>0)b+=nk*.010*Math.sin(s*19+Math.sin(y*7+z*9)*1.3+ven*5)
    const mus=ss(.10,.0,b)*near*ss(7,8,s)*ss(11.2,10.5,s)*(1-Math.abs(ven));
    if(mus>0)b+=mus*.006*Math.sin(y*26+x*9+Math.sin(x*5)*1.5);
  }
  if(info){info.sp=sp;info.bodyD=b}
  const h=toHead(x,y,z);
  if(h[0]>-1.0){
    let t=b;for(const q of throat)if(!cull(q,x,y,z,Math.min(t,.6)+q.k))t=sminK(t,q.eval(x,y,z),q.k);
    const hd=headField(h[0],h[1],h[2],info)*HEAD_SCALE;
    // keep neck flesh out of the mouth
    const pal=Math.min(palate.eval(...h),mouthFloor.eval(...h))*HEAD_SCALE;t=smaxK(t,-pal,.02);
    b=sminK(t,hd,.09*ss(.35,.0,h[0])+.004);
    if(info){info.h=h;info.hd=hd;info.neckD=t}
  }
  return b;
}

// ---------- horn, spike, claw and tooth layout (resolved against the sculpt)
export function hornLayout(){
  const L=[];const hd=v=>{const a=headToBody(v),o=headToBody([0,0,0]);return V.norm(V.sub(a,o))},jd=v=>hd(V.sub(jawToHead(v),jawToHead([0,0,0])));
  const surf=(p,d,max=1.5)=>{ // march inward from p along d
    let t=0;for(let i=0;i<160;i++){const v=field(...V.add(p,V.mul(d,t)));if(v<.002)break;t+=Math.max(.002,v*.5);if(t>max)return null}return V.add(p,V.mul(d,t))};
  const add=(type,root,d0,d1,len,r,o={})=>L.push({type,p:(type==='horn'?V.add(root,V.mul(d0,-r*(len>.8?.9:.5))):root).map(v=>+v.toFixed(4)),a:d0.map(v=>+v.toFixed(3)),b:d1.map(v=>+v.toFixed(3)),len:+len.toFixed(3),r:+r.toFixed(4),f:1,mid:0,bone:'head',...o});
  const HS=HEAD_SCALE;const h=(type,p,a,b,len,r,o)=>add(type,headToBody(p),hd(V.norm(a)),hd(V.norm(b)),len*HS,r*HS,o);
  const j=(type,p,a,b,len,r,o)=>add(type,headToBody(jawToHead(p)),jd(V.norm(a)),jd(V.norm(b)),len*HS,r*HS,{bone:'jaw',...o});
  h('horn',[-.05,.325,.205],[-.90,.34,.24],[-.72,.62,-.12],1.30,.098,{f:.86});
  h('horn',[-.06,.21,.245],[-.86,.10,.46],[-.90,.42,.02],.70,.060);
  h('horn',[-.075,.04,.268],[-.80,-.05,.58],[-.95,.25,.12],.46,.048);
  h('horn',[-.01,-.07,.285],[-.76,-.28,.55],[-.97,.05,.15],.34,.042);
  j('horn',[.06,-.20,.268],[-.70,-.45,.45],[-.95,-.05,.2],.27,.038);
  [[.80,.30,.180,.09,.026],[.65,.355,.220,.125,.032],[.49,.385,.245,.155,.036],[.31,.385,.255,.18,.040],[.13,.38,.250,.21,.045]].forEach(([x,y,z,l,r])=>h('spike',[x,y-.02,z],[-.55,.75,.35],[-.92,.36,.1],l,r,{f:.7}));
  [[.30,-.225,.285,.13,.026],[.46,-.24,.262,.11,.023],[.62,-.243,.232,.09,.021],[.80,-.237,.195,.07,.019]].forEach(([x,y,z,l,r])=>j('spike',[x,y+.008,z-.012],[-.55,-.62,.55],[-.95,-.25,.15],l,r));
  j('spike',[1.30,-.278,.030],[-.6,-.78,.16],[-.93,-.3,.02],.12,.022);j('spike',[1.14,-.262,.040],[-.6,-.75,.16],[-.93,-.3,.02],.085,.018);
  h('spike',[1.31,.172,0],[-.15,.98,0],[-.85,.5,0],.10,.030,{mid:1,f:.7});h('spike',[1.17,.180,0],[-.3,.95,0],[-.9,.4,0],.075,.025,{mid:1,f:.7});h('spike',[1.04,.205,0],[-.4,.9,0],[-.9,.4,0],.06,.022,{mid:1,f:.7});
  // dorsal crest
  const S=spine.S,bonesAt=(p)=>{const w={};spine.weights(...p,w,1);return w};let s=14.75,i=0;
  while(s>1.0){let k=0;while(k<spine.n-2&&S[k+1]<s)k++;const t=(s-S[k])/(S[k+1]-S[k]),c=V.mix(spine.c[k],spine.c[k+1],t),T=spine.T[k],Up=spine.U[k];
    const ln=1.42*(.20+.17*ss(14.8,13.6,s))*(1-.18*ss(12.2,10.8,s))*(1-.55*ss(9.2,2.5,s))*(1-.35*ss(3,1,s))*(1+.13*Math.sin(i*2.4));
    const p=surf([c[0]+Up[0]*1.6,c[1]+Up[1]*1.6,0],V.mul(Up,-1),2.2);const back=V.mul(T,-1);
    if(p)add('crest',V.add(p,V.mul(Up,-.03)),V.norm(V.add(V.mul(Up,.92),V.mul(back,.4))),V.norm(V.add(V.mul(Up,.62),V.mul(back,.78))),ln,ln*.235+.012,{f:.34,mid:1,w:Object.entries(bonesAt(p)).map(([a,b])=>[+a,+b.toFixed(2)])});
    if(s<2.6){const q=surf([c[0],c[1],1],[0,0,-1],1.5);if(q&&i%2===0)add('spike',V.add(q,[0,0,-.015]),V.norm(V.add([0,.15,.9],V.mul(back,.5))),V.norm(V.add([0,.1,.25],V.mul(back,.95))),.26,.034,{w:Object.entries(bonesAt(q)).map(([a,b])=>[+a,+b.toFixed(2)])})}
    s-=.09+ln*.52;i++}
  add('spike',[-9.95,.5,0],[-1,.1,0],[-.95,.3,0],.34,.036,{mid:1,bone:'t11'});
  // second row of smaller spikes over shoulders and hips
  for(let s=12.6;s>8.2;s-=.30){let k=0;while(k<spine.n-2&&S[k+1]<s)k++;const c=spine.c[k],T=spine.T[k],Up=spine.U[k];const o=V.norm(V.add(V.mul(Up,.93),[0,0,.36]));const p=surf(V.add([c[0],c[1],0],V.mul(o,1.7)),V.mul(o,-1),2);if(p)add('spike',V.add(p,V.mul(o,-.015)),V.norm(V.add(o,V.mul(T,-.7))),V.norm(V.add(V.mul(o,.3),V.mul(T,-1))),.13,.032,{w:Object.entries(bonesAt(p)).map(([a,b])=>[+a,+b.toFixed(2)])})}
  // talons
  for(const t of toeTips){const len=t.thumb?.42:t.R*3.9,d=t.d;const dn=t.thumb?[.1,-.9,0]:[0,-1,0];
    add('claw',V.sub(t.p,V.mul(d,.055)),V.norm(V.add(V.mul(d,1),[0,.22,0])),V.norm(V.add(V.mul(d,.28),dn)),len,t.R*(t.thumb?.75:.80),{bone:t.bone,f:.78})}
  FINGERS.forEach((f,i)=>add('claw',V.add(WR,V.mul(f.d,f.L*.985)),f.d,V.norm(V.add(f.d,[-.2,-.5,0])),.26,f.r*.30,{bone:'f'+i+'2'}));
  add('spike',V.add(EL,[-.10,-.05,.02]),V.norm([-.9,-.2,.2]),V.norm([-.9,.3,.1]),.32,.055,{bone:'wf'});
  // teeth
  const cur=(P,t)=>{t=Math.min(P.length-1.001,Math.max(0,t));const i=t|0;return V.mix(P[i],P[i+1],t-i)};
  const up=[.075,.085,.15,.185,.10,.075,.09,.13,.085,.07,.075,.065,.06,.05,.045,.04],lo=[.07,.12,.165,.09,.07,.075,.105,.075,.06,.06,.055,.05,.045,.04];
  up.forEach((l,i)=>{const q=cur(lipU,.35+i*.545);h('tooth',[q[0],q[1]-.012,Math.max(.016,q[2]-.010)],[.05,-1,.10],[-.42,-.9,-.04],l*.95,.013+l*.085,{f:.8})});
  lo.forEach((l,i)=>{const q=cur(lipL,.30+i*.52);j('tooth',[q[0],q[1]+.008,Math.max(.014,q[2]-.012)],[.08,1,.10],[-.40,.9,-.04],l*.9,.012+l*.085,{f:.8})});
  return L;
}
export const throatPrims=throat;
export {BP};
