// Legs: muscular fore limbs, digitigrade hind limbs, splayed toes and hooked claws.
import { V3 } from '../lib/math.js';
import { tube, claw, skinBlob } from '../lib/sweep.js';

// Stubs at the leg roots the body skin is welded around (see bodyJoints.js): from the root a, radius ra, to b,
// radius rb, kept inside the leg; blend is how far the weld spreads over the body. x is for the +x side.
const LEG_STUBS = [
  { a: [.4, 2.2, .62], b: [.6, 1.8, .52], ra: .28, rb: .27, blend: .2 },     // fore leg
  { a: [.35, 1.95, -1.55], b: [.62, 1.6, -1.47], ra: .38, rb: .4, blend: .22 }, // hind leg
];

// Returns the stubs of both sides, for the body to weld around.
export function createLegs(dragon, M) {
  const { limbSkin, clawMat } = M;
  function toe(parent,base,dir,len,r,clawSize){
    const kn=base.clone().addScaledVector(dir,len*.5).add(V3(0,r*.5,0)),tip=base.clone().addScaledVector(dir,len).add(V3(0,-r*.7,0));
    tube(parent,[base,kn,tip],[[0,r],[.45,r*.8],[.55,r*.86],[1,r*.62]],[[0,r*.9],[.45,r*.75],[.55,r*.8],[1,r*.6]],limbSkin,{rings:16,radial:10,up:V3(0,1,0)});
    claw(parent,tip.clone().addScaledVector(dir,-.01),dir.clone().add(V3(0,.3,0)).normalize(),V3(0,-1,0),clawSize,clawSize*4.2,clawMat);
  }
  for(const s of [-1,1]){
    // Fore leg
    tube(dragon,[[s*.4,2.2,.62],[s*.62,1.78,.5],[s*.8,1.12,.12],[s*.81,.58,.42],[s*.82,.24,.66],[s*.83,.14,.8]],
      [[0,.32],[.15,.34],[.32,.27],[.49,.19],[.6,.2],[.75,.14],[.88,.115],[1,.1]],
      [[0,.38],[.15,.4],[.32,.3],[.49,.21],[.6,.22],[.75,.15],[.88,.12],[1,.09]],
      limbSkin,{rings:56,radial:22,side:s,bumps:[[.22,0,.12,.1,.8],[.3,Math.PI,.1,.1,.8],[.58,Math.PI*.5,.07,.08,.7]]});
    const palm=V3(s*.83,.12,.84);skinBlob(dragon,palm,[.17,.08,.19],limbSkin);
    for(let k=0;k<4;k++){const yaw=(k-1.5)*.3+s*.1,dir=V3(Math.sin(yaw),0,Math.cos(yaw));
      toe(dragon,palm.clone().addScaledVector(dir,.05),dir,k===0||k===3?.22:.3,.075,.045);}

    // Hind leg
    tube(dragon,[[s*.35,1.95,-1.55],[s*.66,1.55,-1.45],[s*.95,1.0,-.95],[s*.98,.62,-1.5],[s*.97,.42,-1.85],[s*.96,.16,-1.55]],
      [[0,.44],[.15,.5],[.32,.4],[.46,.22],[.56,.22],[.7,.16],[.85,.12],[1,.11]],
      [[0,.52],[.15,.57],[.32,.46],[.46,.25],[.56,.25],[.7,.17],[.85,.125],[1,.1]],
      limbSkin,{rings:64,radial:24,side:s,bumps:[[.2,0,.1,.12,.9],[.25,Math.PI*.5,.08,.12,.7],[.56,Math.PI,.1,.08,.8]]});
    const foot=V3(s*.96,.13,-1.48);skinBlob(dragon,foot,[.2,.09,.23],limbSkin);
    for(let k=0;k<3;k++){const yaw=(k-1)*.32+s*.1,dir=V3(Math.sin(yaw),0,Math.cos(yaw));toe(dragon,foot.clone().addScaledVector(dir,.08),dir,.38,.09,.055);}
    const back=V3(-s*.35,0,-1).normalize();toe(dragon,foot.clone().addScaledVector(back,.08),back,.2,.055,.035);
  }
  return [-1, 1].flatMap(s => LEG_STUBS.map(j => ({ ...j, a: V3(s * j.a[0], j.a[1], j.a[2]), b: V3(s * j.b[0], j.b[1], j.b[2]) })));
}
