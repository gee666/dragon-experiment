// Per-frame pose of the dragon: idle sway, breathing, blinking, and the flap / fire / roar motions.
import { lerp } from '../lib/math.js';

export function poseDragon(d, t, { fireActive, roaring, roarT, flapA, env, lunge, rear }) {
  const { bodyCtrl, NC, ctrlNow } = d;
  // Neck, tail and breathing drive the spine; the body surface is re-swept every frame.
  for(let k=0;k<NC;k++){const c=bodyCtrl[k];ctrlNow[k].set(c[0],c[1],c[2]);}
  for(let k=9;k<NC;k++){const w=(k-8)/4; // neck
    ctrlNow[k].x+=w*(.07*Math.sin(t*.5)+(roaring?.04*Math.sin(roarT*14)*w:0));
    ctrlNow[k].y+=w*(.03*Math.sin(t*1.1)+.25*rear*w-.12*lunge*w);
    ctrlNow[k].z+=w*(.24*lunge*w-.1*rear);
  }
  for(let k=0;k<5;k++){const w=(5-k)/5;ctrlNow[k].x+=w*.14*Math.sin(t*.8-k*.7);ctrlNow[k].z+=w*.07*Math.cos(t*.8-k*.7);} // tail
  const pts=d.bodyPath(.014*Math.sin(t*1.4)+.03*rear);
  d.body.userData.build(pts);d.updateSpikes(pts);
  d.head.rotation.set(.34+.03*Math.sin(t*.8)-.12*lunge-.45*rear,.3+.07*Math.sin(t*.45)-.12*lunge,.03*Math.sin(t*.37)+(roaring?.04*Math.sin(roarT*11):0));
  d.placeHead(pts[pts.length-1]);
  const jawOpen=fireActive?.42+.05*Math.sin(t*18):roaring?.55*rear+.05*Math.sin(roarT*20):.02+.015*Math.sin(t*1.7);
  d.jaw.rotation.x=lerp(d.jaw.rotation.x,jawOpen,.2);
  const bp=t%5.3,blink=bp<.22?Math.sin(bp/.22*Math.PI):0;
  for(const l of d.lids){l.upperLid.rotation.x=.12+blink*.95;l.lowerLid.rotation.x=-blink*.35;}
  for(const w of d.wingParts)w.wing.rotation.set(-.08*env,w.s*(.03+.03*Math.sin(t*.9)-.3*env),w.s*(-.06+flapA+.025*Math.sin(t*1.1)+.08*rear));
  d.updateWingMembranes();
}
