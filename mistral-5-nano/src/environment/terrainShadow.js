// Sun shadows cast by the mountains onto each other, baked once per vertex: from every vertex a ray is marched
// toward the low sun over cached height grids. Valleys fall into shade while the ridges above them catch the light.
import { terrainHeight } from './terrainHeight.js';

// Height grids the rays are marched over: a fine one around the crag and a coarse one over everything.
const GRIDS = [{ extent: 1600, size: 320, detail: 4 }, { extent: 10000, size: 400, detail: 2 }];
const MARCH = { first: 4, growth: 1.06, steps: 110, lift: 1.5 };  // step lengths in metres, lift avoids self-shadowing
const PENUMBRA = .09;   // shadow edge softness, as a fraction of the distance to the occluder

function buildGrid({ extent, size, detail }) {
  const heights = new Float32Array(size * size), cell = 2 * extent / (size - 1);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) heights[j * size + i] = terrainHeight(-extent + i * cell, -extent + j * cell, detail);
  return { heights, extent, size, cell };
}

// Bilinear height from the finest grid that covers (x, z), or null outside all of them.
function gridHeight(grids, x, z) {
  for (const { heights, extent, size, cell } of grids) {
    const gx = (x + extent) / cell, gz = (z + extent) / cell;
    if (gx < 0 || gz < 0 || gx >= size - 1 || gz >= size - 1) continue;
    const i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j, k = j * size + i;
    const top = heights[k] + (heights[k + 1] - heights[k]) * fx;
    const bottom = heights[k + size] + (heights[k + size + 1] - heights[k + size]) * fx;
    return top + (bottom - top) * fz;
  }
  return null;
}

// Returns bake(positions): for a flat xyz array, 0 (in shadow) .. 1 (in sun) per vertex.
export function createSunShadowBaker(sunDirection) {
  const grids = GRIDS.map(buildGrid);
  const horizontal = Math.hypot(sunDirection.x, sunDirection.z);
  const dx = sunDirection.x / horizontal, dz = sunDirection.z / horizontal, rise = sunDirection.y / horizontal;
  return positions => {
    const count = positions.length / 3, visibility = new Float32Array(count);
    for (let v = 0; v < count; v++) {
      // Marched from the smooth grid surface: fine bumps above it would otherwise catch stray specks of sun.
      const x = positions[v * 3], z = positions[v * 3 + 2];
      const y = Math.min(positions[v * 3 + 1], gridHeight(grids, x, z) ?? Infinity) + MARCH.lift;
      let lit = 1, travelled = 0, step = MARCH.first;
      for (let s = 0; s < MARCH.steps && lit > 0; s++, step *= MARCH.growth) {
        travelled += step;
        const ground = gridHeight(grids, x + dx * travelled, z + dz * travelled);
        if (ground === null) break;
        const clearance = (y + rise * travelled - ground) / (travelled * PENUMBRA);
        lit = Math.min(lit, Math.max(0, Math.min(1, .5 + clearance)));
      }
      visibility[v] = lit;
    }
    return visibility;
  };
}
