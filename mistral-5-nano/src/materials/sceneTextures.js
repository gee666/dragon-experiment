// Shared procedural textures: rock (cliff, mountains), soft glow (sun, fire) and smoke (clouds, breath).
import { random } from '../lib/random.js';
import { canvasTexture } from './canvasTexture.js';

export function createSceneTextures(renderer) {
  const rockTexture = canvasTexture(renderer, 1024, (ctx, s) => {
    ctx.fillStyle = '#413e34'; ctx.fillRect(0, 0, s, s);
    const img = ctx.getImageData(0, 0, s, s); const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (random() - .5) * 54; d[i] += n; d[i+1] += n; d[i+2] += n;
    }
    ctx.putImageData(img, 0, 0);
    for (let y = 20; y < s; y += 55 + random() * 35) {
      ctx.beginPath(); ctx.moveTo(0, y);
      for (let x = 0; x <= s; x += 32) ctx.lineTo(x, y + Math.sin(x * .025 + y) * 7 + random() * 5);
      ctx.strokeStyle = 'rgba(32,34,31,.35)'; ctx.lineWidth = 2 + random() * 3; ctx.stroke();
      ctx.strokeStyle = 'rgba(190,174,143,.14)'; ctx.lineWidth = 1; ctx.stroke();
    }
    for (let i = 0; i < 90; i++) {
      let x = random() * s, y = random() * s; ctx.beginPath(); ctx.moveTo(x, y);
      for (let j = 0; j < 5; j++) { x += (random() - .5) * 35; y += random() * 30; ctx.lineTo(x, y); }
      ctx.strokeStyle = 'rgba(29,30,27,.38)'; ctx.lineWidth = 1 + random() * 2; ctx.stroke();
    }
  });
  rockTexture.repeat.set(3, 2);

  const glowTexture = canvasTexture(renderer, 256, (ctx, s) => {
    const g = ctx.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);
    g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(.18,'rgba(255,255,255,.9)');
    g.addColorStop(.5,'rgba(255,255,255,.28)'); g.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0,0,s,s);
  });
  const smokeTexture = canvasTexture(renderer, 256, (ctx, s) => {
    for (let i = 0; i < 90; i++) {
      const x = s/2 + (random()-.5)*s*.55, y = s/2 + (random()-.5)*s*.55;
      const r = 18 + random()*55; const g = ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,'rgba(255,255,255,.12)'); g.addColorStop(1,'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0,0,s,s);
    }
    const g = ctx.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);
    g.addColorStop(0,'rgba(255,255,255,.32)'); g.addColorStop(.55,'rgba(255,255,255,.16)'); g.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0,0,s,s);
  });

  return { rockTexture, glowTexture, smokeTexture };
}
