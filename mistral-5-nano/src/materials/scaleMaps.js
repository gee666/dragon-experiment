import * as THREE from 'three';
import { random } from '../lib/random.js';
import { lerp, clamp, TAU, hash3 } from '../lib/math.js';

// Procedural scale maps. x runs along the body towards the head, y wraps once around it,
// with the ventral midline in the middle of the texture.
// band=true adds the belly plates down the middle (body); false is plain scales (limbs, head).
export function makeScaleMaps(renderer, band){
  const W=1024,H=2048,SA=32,SR=64,cw=W/SA,ch=H/SR;
  const layers=[0,1,2].map(()=>{const c=document.createElement('canvas');c.width=W;c.height=H;return c;});
  const [C,Hh,R]=layers.map(c=>c.getContext('2d'));
  C.fillStyle='#12110d';C.fillRect(0,0,W,H);Hh.fillStyle='#000';Hh.fillRect(0,0,W,H);R.fillStyle='#eee';R.fillRect(0,0,W,H);
  const bandHalf=band?.12:-1,seed=band?1:2;
  const tone=v=>{
    const stops=[[0,[30,34,29]],[.35,[48,50,38]],[.72,[84,74,52]],[1,[118,100,68]]];
    for(let i=0;i<stops.length-1;i++){const [a,ca]=stops[i],[b,cb]=stops[i+1];if(v<=b){const f=(v-a)/(b-a);return ca.map((x,k)=>x+(cb[k]-x)*f);}}
    return stops[stops.length-1][1];
  };
  const rgb=(c,m=1)=>`rgb(${c.map(x=>clamp(Math.round(x*m),0,255)).join(',')})`;
  const sw=cw*1.32,sh=ch*1.1;
  const scalePath=(ctx,cx,cy)=>{
    ctx.beginPath();ctx.moveTo(cx+sw*.55,cy);
    ctx.bezierCurveTo(cx+sw*.5,cy-sh*.62,cx-sw*.15,cy-sh*.66,cx-sw*.5,cy-sh*.3);
    ctx.quadraticCurveTo(cx-sw*.74,cy,cx-sw*.5,cy+sh*.3);
    ctx.bezierCurveTo(cx-sw*.15,cy+sh*.66,cx+sw*.5,cy+sh*.62,cx+sw*.55,cy);ctx.closePath();
  };
  const list=[];
  for(let i=-2;i<=SA+1;i++)for(let j=-1;j<=SR;j++){
    const cx=(i+(j&1)*.5)*cw,cy=(j+.5)*ch,dv=Math.abs(cy/H-.5);
    if(dv<bandHalf-.004)continue;
    const ii=((i%SA)+SA)%SA,jj=((j%SR)+SR)%SR;
    list.push({cx,cy,dv,r:hash3(ii,jj,seed),r2:hash3(ii+31,jj,seed+4)});
  }
  list.sort((a,b)=>a.cx-b.cx);
  for(const s of list){
    const v=1-s.dv/.5,stripe=1-.22*Math.max(0,Math.sin(s.cx/W*TAU*2+s.cy/H*TAU*2))*(1-v);
    const col=tone(v).map(x=>x*(.8+s.r*.4)*stripe);
    scalePath(C,s.cx,s.cy);
    const g=C.createRadialGradient(s.cx-sw*.18,s.cy-sh*.14,1,s.cx-sw*.05,s.cy,sw*.7);
    g.addColorStop(0,rgb(col,1.25));g.addColorStop(.55,rgb(col));g.addColorStop(1,rgb(col,.62));
    C.fillStyle=g;C.fill();C.strokeStyle='rgba(6,6,4,.65)';C.lineWidth=1.3;C.stroke();
    scalePath(Hh,s.cx,s.cy);
    const gh=Hh.createRadialGradient(s.cx-sw*.2,s.cy,1,s.cx,s.cy,sw*.66);
    gh.addColorStop(0,'#fff');gh.addColorStop(.6,'#a8a8a8');gh.addColorStop(1,'#3a3a3a');
    Hh.fillStyle=gh;Hh.fill();Hh.strokeStyle='#000';Hh.lineWidth=2;Hh.stroke();
    if(s.dv>.28){
      Hh.beginPath();Hh.moveTo(s.cx+sw*.3,s.cy);Hh.lineTo(s.cx-sw*.52,s.cy);Hh.strokeStyle='rgba(255,255,255,.55)';Hh.lineWidth=2.2;Hh.stroke();
      C.beginPath();C.moveTo(s.cx+sw*.2,s.cy);C.lineTo(s.cx-sw*.5,s.cy);C.strokeStyle='rgba(255,236,190,.07)';C.lineWidth=2;C.stroke();
    }
    scalePath(R,s.cx,s.cy);const rv=Math.round(90+s.r2*70);R.fillStyle=`rgb(${rv},${rv},${rv})`;R.fill();R.strokeStyle='#fff';R.lineWidth=2;R.stroke();
  }
  if(band){
    const n=Math.round(W/(cw*1.45)),pl=W/n,top=(.5-bandHalf-.012)*H,bot=(.5+bandHalf+.012)*H,mid=H*.5;
    for(let k=-1;k<=n;k++){
      const px=k*pl,r=hash3(((k%n)+n)%n,5,9);
      const plate=ctx=>{ctx.beginPath();ctx.moveTo(px+pl*.62,top+6);ctx.lineTo(px+pl*.62,bot-6);
        ctx.quadraticCurveTo(px+pl*.3,bot+3,px-pl*.22,bot-4);ctx.quadraticCurveTo(px-pl*.72,mid,px-pl*.22,top+4);
        ctx.quadraticCurveTo(px+pl*.3,top-3,px+pl*.62,top+6);ctx.closePath();};
      const c=[124,105,76].map(x=>x*(.88+r*.22));
      plate(C);const g=C.createLinearGradient(px+pl*.62,0,px-pl*.65,0);
      g.addColorStop(0,rgb(c,.55));g.addColorStop(.45,rgb(c));g.addColorStop(.85,rgb(c,1.15));g.addColorStop(1,rgb(c,.75));
      C.fillStyle=g;C.fill();C.strokeStyle='rgba(28,20,12,.75)';C.lineWidth=2.2;C.stroke();
      for(let q=0;q<7;q++){const yy=lerp(top,bot,hash3(k,q,2));C.beginPath();C.moveTo(px+pl*.4,yy);C.quadraticCurveTo(px,yy+4,px-pl*.3,yy+1);C.strokeStyle='rgba(40,28,16,.13)';C.lineWidth=1;C.stroke();}
      plate(Hh);const gh=Hh.createLinearGradient(px+pl*.62,0,px-pl*.6,0);gh.addColorStop(0,'#383838');gh.addColorStop(.8,'#e0e0e0');gh.addColorStop(1,'#909090');
      Hh.fillStyle=gh;Hh.fill();Hh.strokeStyle='#000';Hh.lineWidth=3;Hh.stroke();
      plate(R);R.fillStyle='#7a7a7a';R.fill();R.strokeStyle='#fff';R.lineWidth=2;R.stroke();
    }
  }
  for(let i=0;i<90000;i++){const l=random()<.5;C.fillStyle=l?'rgba(255,240,205,.07)':'rgba(0,0,0,.12)';C.fillRect(random()*W,random()*H,1,1);}
  const mk=(c,srgb)=>{const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=renderer.capabilities.getMaxAnisotropy();if(srgb)t.colorSpace=THREE.SRGBColorSpace;return t;};
  return {color:mk(layers[0],true),height:mk(layers[1]),rough:mk(layers[2])};
}
