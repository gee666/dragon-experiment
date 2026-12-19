// Shared procedural textures: soft glow (fire) and smoke (breath).
import { random, skipRandom } from '../lib/random.js';
import { canvasTexture } from './canvasTexture.js';

// The old cliff rock texture drew this many numbers from the shared sequence here; they are skipped so the smoke
// texture and everything built after it stay as they were.
const RETIRED_ROCK_TEXTURE_DRAWS = 1050236;

export function createSceneTextures(renderer) {
  skipRandom(RETIRED_ROCK_TEXTURE_DRAWS);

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

  return { glowTexture, smokeTexture };
}
