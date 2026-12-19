// Paints the wing membrane maps on a flat chart of the wing (see dragon/wings/chart.js): blood vessels that leave
// the bones and branch out towards the free edges, mottled skin, a few healed scars, notches and tears in the free
// edges and small holes. Returns two textures over the same chart:
//   color: sRGB skin colour, alpha 0 where the skin is torn away (cut out with alphaTest);
//   data:  R height (bump), G roughness, B thickness (0 thin skin .. 1 as thick as at a bone).
// All lengths are in wing units and converted with the chart's pixels per unit.
import * as THREE from 'three';
import { TAU, lerp } from '../lib/math.js';
import { seededRandom } from '../lib/random.js';

const SIZE = 2048;
const SEED = 4177;

const BASE = [54, 36, 32];                                   // dark leathery brown with a hint of wine red, sRGB 0..255
const MOTTLE = { count: 900, radius: [.03, .3], alpha: [.04, .13], dark: [30, 20, 18], light: [78, 54, 46] };
// Thicker patches of skin: they glow less when the light is behind.
const THICK_PATCHES = { count: 200, radius: [.15, .5], thickness: [.04, .16] };
const BASE_ROUGHNESS = .74, BASE_HEIGHT = .3;
// Vessels. Branches leave each held edge every `spacing`, leaning out towards the tip of the bone by `lean` (radians
// from square to it); a share of them are trunks that run close along the bone. Widths in wing units.
// A vessel turns smoothly (its turn rate wanders by `wander` and decays by `steady` per step) and stops where it
// would run into another vessel (checked on a grid of `cell` pixels), so the vessels branch like trees.
// branch: chance per step of a side branch, by depth of the vessel (trunk 0); a stroke is drawn every strokeSteps.
const VEINS = {
  spacing: .09, jitter: .5, lean: [.35, 1.05], width: [.008, .013], step: .011, wander: .06, steady: .85, taper: .978, cell: 6,
  branch: [.05, .04, .03], branchAngle: [.35, .95], branchWidth: .64, minWidth: .0011, maxSteps: 260, strokeSteps: 5,
  trunk: { chance: .22, lean: [1.28, 1.45], width: [.014, .02], taper: .99 },
  color: [44, 20, 20], alpha: [.12, .3], height: [.45, 1], thickness: [.45, .95], roughness: .64, softPass: { minWidth: 1.5, width: 2.2, share: .3 },
};
const SCAR = { count: 6, length: [.05, .2], width: [.004, .009], color: [86, 62, 56], thickness: .85, roughness: .82, puckers: 7 };
const NOTCH = { count: 5, width: [.03, .08], depth: [.03, .11], rim: .009 };
const TEAR = { count: 2, width: [.012, .02], depth: [.12, .24], rim: .007 };
// Torn skin curls into a dark, thick rim. Holes are short ragged slits, closed by a dark scab.
const TORN_RIM = { color: [22, 13, 12], alpha: .85, height: .8, thickness: 1, roughness: .8 };
const HOLE = { count: 3, length: [.03, .06], width: [.005, .011], corners: 12, rim: .007, margin: .15 };

function insidePolygon(poly, x, y) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const polygonPath = poly => { const p = new Path2D(); poly.forEach(([x, y], k) => k ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath(); return p; };
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const gray = v => { const g = Math.round(Math.max(0, Math.min(1, v)) * 255); return `rgb(${g},${g},${g})`; };

// Points about every `spacing` (pixels, jittered) along a polyline, with the unit tangent there.
function samplesAlong(line, spacing, jitter, random) {
  const out = [];
  let d = spacing * random(), start = 0;
  for (let k = 1; k < line.length; k++) {
    const [x0, y0] = line[k - 1], [x1, y1] = line[k], len = Math.hypot(x1 - x0, y1 - y0);
    for (; len > 1e-6 && d < start + len; d += spacing * (1 - jitter / 2 + random() * jitter)) {
      const f = (d - start) / len;
      out.push({ x: x0 + (x1 - x0) * f, y: y0 + (y1 - y0) * f, tx: (x1 - x0) / len, ty: (y1 - y0) / len });
    }
    start += len;
  }
  return out;
}

// panels: [{ outline, held: [polyline], free: [polyline] }], points as [u, v] on the chart; unitsPerUV: wing units
// across the chart.
export function paintWingMembrane(panels, unitsPerUV) {
  const toPixels = line => line.map(([u, v]) => [u * SIZE, (1 - v) * SIZE]);
  panels = panels.map(p => ({ outline: toPixels(p.outline), held: p.held.map(toPixels), free: p.free.map(toPixels) }));
  const random = seededRandom(SEED), between = ([a, b]) => lerp(a, b, random()), px = v => v * SIZE / unitsPerUV;
  const layer = fill => {
    const c = document.createElement('canvas'); c.width = c.height = SIZE;
    const ctx = c.getContext('2d'); ctx.fillStyle = fill; ctx.fillRect(0, 0, SIZE, SIZE); ctx.lineCap = ctx.lineJoin = 'round';
    return ctx;
  };
  const color = layer(rgba(BASE, 1)), height = layer(gray(BASE_HEIGHT)), rough = layer(gray(BASE_ROUGHNESS)), thick = layer(gray(0));
  height.globalCompositeOperation = thick.globalCompositeOperation = 'lighten';

  for (let i = 0; i < MOTTLE.count; i++) {
    const x = random() * SIZE, y = random() * SIZE, r = px(between(MOTTLE.radius)), tone = random() < .5 ? MOTTLE.dark : MOTTLE.light;
    const g = color.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(tone, between(MOTTLE.alpha))); g.addColorStop(1, rgba(tone, 0));
    color.fillStyle = g; color.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  for (let i = 0; i < THICK_PATCHES.count; i++) {
    const x = random() * SIZE, y = random() * SIZE, r = px(between(THICK_PATCHES.radius)), g = thick.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, gray(between(THICK_PATCHES.thickness))); g.addColorStop(1, gray(0));
    thick.fillStyle = g; thick.fillRect(x - r, y - r, 2 * r, 2 * r);
  }

  // A stroke on every layer: colour (with alpha), height, thickness and roughness.
  const stroke = (pts, width, { tint, alpha, h, t, r }) => {
    for (const [ctx, style] of [[color, rgba(tint, alpha)], [height, gray(h)], [thick, gray(t)], [rough, gray(r)]]) {
      ctx.beginPath(); pts.forEach(([x, y], k) => k ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.strokeStyle = style; ctx.lineWidth = width; ctx.stroke();
    }
  };
  const veinLook = w => {
    const f = Math.min(1, w / px(VEINS.width[1]));
    return { tint: VEINS.color, alpha: lerp(VEINS.alpha[0], VEINS.alpha[1], f), h: lerp(VEINS.height[0], VEINS.height[1], f), t: lerp(VEINS.thickness[0], VEINS.thickness[1], f), r: VEINS.roughness };
  };

  // Which vessel runs through each grid cell (0: none). A vessel may only enter cells of its own, its parent's or
  // its branches'.
  const cells = SIZE / VEINS.cell | 0, owner = new Int32Array(cells * cells), parentOf = [0];
  let vessels = 0;
  const claim = (x, y, id, parent) => {
    const cx = x / VEINS.cell | 0, cy = y / VEINS.cell | 0;
    for (let j = Math.max(0, cy - 1); j <= Math.min(cells - 1, cy + 1); j++) for (let i = Math.max(0, cx - 1); i <= Math.min(cells - 1, cx + 1); i++) {
      const o = owner[j * cells + i];
      if (o && o !== id && o !== parent && parentOf[o] !== id) return false;
    }
    if (cx >= 0 && cy >= 0 && cx < cells && cy < cells) owner[cy * cells + cx] = id;
    return true;
  };

  for (const panel of panels) {
    const inside = (x, y) => insidePolygon(panel.outline, x, y), clip = polygonPath(panel.outline);
    for (const ctx of [color, height, thick, rough]) { ctx.save(); ctx.clip(clip); }

    // A vessel drawn in short polylines; a soft wide pass under the narrow one gives big vessels a rounded profile.
    const draw = (pts, width) => {
      const look = veinLook(width), soft = VEINS.softPass;
      if (width > soft.minWidth) stroke(pts, width * soft.width, { ...look, alpha: look.alpha * soft.share, h: look.h * soft.share, t: look.t * soft.share });
      stroke(pts, width, look);
    };
    const grow = (x, y, angle, width, taper, depth, parent) => {
      const step = px(VEINS.step), id = ++vessels;
      parentOf[id] = parent;
      let pts = [[x, y]], strokeWidth = width, turn = 0;
      for (let n = 0; n < VEINS.maxSteps && width > px(VEINS.minWidth); n++) {
        turn = turn * VEINS.steady + (random() - .5) * VEINS.wander;
        angle += turn;
        const nx = x + Math.cos(angle) * step, ny = y + Math.sin(angle) * step;
        if (!inside(nx, ny) || !claim(nx, ny, id, parent)) break;
        x = nx; y = ny; width *= taper; pts.push([x, y]);
        if (pts.length > VEINS.strokeSteps) { draw(pts, strokeWidth); pts = [[x, y]]; strokeWidth = width; }
        if (depth < VEINS.branch.length && random() < VEINS.branch[depth]) {
          const side = random() < .5 ? -1 : 1;
          grow(x, y, angle + side * between(VEINS.branchAngle), width * VEINS.branchWidth, VEINS.taper, depth + 1, id);
          angle -= side * .15;
        }
      }
      if (pts.length > 1) draw(pts, strokeWidth);
    };

    for (const line of panel.held) {
      for (const p of samplesAlong(line, px(VEINS.spacing), VEINS.jitter, random)) {
        // Inward is whichever side of the bone lies in the panel.
        let nx = -p.ty, ny = p.tx;
        if (!inside(p.x + nx * 6, p.y + ny * 6)) { nx = -nx; ny = -ny; if (!inside(p.x + nx * 6, p.y + ny * 6)) continue; }
        const trunk = random() < VEINS.trunk.chance, lean = between(trunk ? VEINS.trunk.lean : VEINS.lean);
        const dx = nx * Math.cos(lean) + p.tx * Math.sin(lean), dy = ny * Math.cos(lean) + p.ty * Math.sin(lean);
        grow(p.x + nx * 3, p.y + ny * 3, Math.atan2(dy, dx), px(between(trunk ? VEINS.trunk.width : VEINS.width)), trunk ? VEINS.trunk.taper : VEINS.taper, 0, 0);
      }
    }
    for (const ctx of [color, height, thick, rough]) ctx.restore();
  }

  // Damage, mostly along the free edges. Each piece of damage gets a raised, pale, thick scar rim.
  const freeEdges = panels.flatMap(p => p.free.map(line => ({ line, panel: p })));
  const edgePoint = () => {
    const { line, panel } = freeEdges[Math.floor(random() * freeEdges.length)];
    const k = 1 + Math.floor((.12 + .76 * random()) * (line.length - 2)), [x0, y0] = line[k - 1], [x1, y1] = line[k], len = Math.hypot(x1 - x0, y1 - y0) || 1;
    let nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
    if (!insidePolygon(panel.outline, x0 + nx * 6, y0 + ny * 6)) { nx = -nx; ny = -ny; }
    return { x: x0, y: y0, nx, ny, tx: (x1 - x0) / len, ty: (y1 - y0) / len };
  };
  const scarLook = { tint: SCAR.color, alpha: .75, h: 1, t: SCAR.thickness, r: SCAR.roughness };
  const tornLook = { tint: TORN_RIM.color, alpha: TORN_RIM.alpha, h: TORN_RIM.height, t: TORN_RIM.thickness, r: TORN_RIM.roughness };
  const jagged = (x, y, dx, dy, length, width) => {
    const pts = [[x, y]], n = 8;
    for (let k = 1; k <= n; k++) { const f = k / n, wob = (random() - .5) * width * 3; pts.push([x + dx * length * f - dy * wob, y + dy * length * f + dx * wob]); }
    return pts;
  };
  const cut = poly => { color.save(); color.globalCompositeOperation = 'destination-out'; color.fillStyle = '#000'; color.fill(polygonPath(poly)); color.restore(); };

  for (let i = 0; i < SCAR.count; i++) {
    const p = edgePoint(), length = px(between(SCAR.length)), width = px(between(SCAR.width)), lean = (random() - .5) * .8;
    const dx = p.nx * Math.cos(lean) + p.tx * Math.sin(lean), dy = p.ny * Math.cos(lean) + p.ty * Math.sin(lean), pts = jagged(p.x, p.y, dx, dy, length, width);
    stroke(pts, width * 2.2, { ...scarLook, alpha: .3, h: .7 });
    stroke(pts, width, scarLook);
    for (let k = 0; k < SCAR.puckers; k++) {
      const [x, y] = pts[1 + Math.floor(random() * (pts.length - 1))], w = width * (1.2 + random());
      stroke([[x - dy * w, y + dx * w], [x + dy * w, y - dx * w]], width * .4, { ...scarLook, alpha: .5, h: .8 });
    }
  }
  const notch = ({ width, depth, rim }) => {
    const p = edgePoint(), w = px(between(width)) / 2, d = px(between(depth)), out = w;
    const apex = [p.x + p.nx * d + p.tx * (random() - .5) * w, p.y + p.ny * d + p.ty * (random() - .5) * w];
    const sideA = [p.x - p.tx * w, p.y - p.ty * w], sideB = [p.x + p.tx * w, p.y + p.ty * w];
    const wobble = ([x0, y0], [x1, y1]) => [(x0 + x1) / 2 + (random() - .5) * w * .5, (y0 + y1) / 2 + (random() - .5) * w * .5];
    const rimPts = [sideA, wobble(sideA, apex), apex, wobble(apex, sideB), sideB];
    stroke(rimPts, px(rim) * 2, tornLook);
    cut([[sideA[0] - p.nx * out, sideA[1] - p.ny * out], ...rimPts, [sideB[0] - p.nx * out, sideB[1] - p.ny * out]]);
  };
  for (let i = 0; i < NOTCH.count; i++) notch(NOTCH);
  for (let i = 0; i < TEAR.count; i++) notch(TEAR);

  for (let i = 0; i < HOLE.count; i++) {
    const panel = panels[Math.floor(random() * panels.length)];
    let x, y, tries = 0;
    do { x = random() * SIZE; y = random() * SIZE; tries++; }
    while (tries < 500 && !(insidePolygon(panel.outline, x, y) && [0, 1, 2, 3].every(k => insidePolygon(panel.outline, x + Math.cos(k * TAU / 4) * px(HOLE.margin), y + Math.sin(k * TAU / 4) * px(HOLE.margin)))));
    const half = px(between(HOLE.length)) / 2, wide = px(between(HOLE.width)) / 2, dir = random() * Math.PI, ca = Math.cos(dir), sa = Math.sin(dir);
    const poly = Array.from({ length: HOLE.corners }, (_, k) => {
      const a = k / HOLE.corners * TAU, along = Math.cos(a) * half, across = Math.sin(a) * wide * (.5 + random());
      return [x + ca * along - sa * across, y + sa * along + ca * across];
    });
    stroke([...poly, poly[0]], px(HOLE.rim) * 2, tornLook);
    for (const [ctx, style] of [[color, rgba(TORN_RIM.color, 1)], [thick, gray(TORN_RIM.thickness)]]) { ctx.fillStyle = style; ctx.fill(polygonPath(poly)); }
  }

  // Pack height, roughness and thickness into one texture.
  const packed = height.getImageData(0, 0, SIZE, SIZE), r = rough.getImageData(0, 0, SIZE, SIZE).data, t = thick.getImageData(0, 0, SIZE, SIZE).data;
  for (let k = 0; k < packed.data.length; k += 4) { packed.data[k + 1] = r[k]; packed.data[k + 2] = t[k]; packed.data[k + 3] = 255; }
  height.putImageData(packed, 0, 0);
  const texture = (canvas, srgb) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 8;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  return { color: texture(color.canvas, true), data: texture(height.canvas, false) };
}
