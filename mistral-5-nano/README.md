# Emberwing, a cliffside dragon in three.js

The source lives in `src/`. The build bundles it into a single self-contained `index.html`
in this folder, with three.js, CSS and all code inlined and nothing loaded from a CDN.
The gallery links to that file, so commit it after building.

## Install

```sh
npm install
```

Needs Node.js 20.19+ or 22.12+ (Vite 8).

## Develop

```sh
npm run dev
```

This starts the Vite dev server with live reload. Open the URL it prints, usually http://localhost:5173.

## Build

```sh
npm run build
```

This writes `dist/index.html` and copies it to `./index.html`. That file works on its own,
even when opened straight from disk. `npm run preview` serves the build output.

## Layout

```
src/
  index.html, styles.css   page markup and UI styles
  main.js                  entry point; builds everything in a fixed order
  core/                    renderer + environment map, camera/orbit controls, post-processing, lights
  materials/               procedural textures (rock, glow, smoke, scales) and dragon materials
  environment/             sun, sky and clouds, air (haze, valley mist), terrain out to the horizon, cliff, vegetation
  dragon/                  body, spines, legs, wings, head, headDetails (eyes, horns); index.js assembles them
  effects/                 fire breath (flame and smoke particles), firelight, wingbeat dust
  animation/               idle motion, the actions (keyframe tracks), pose smoothing, per-frame dragon pose, render loop
  ui/                      status line, buttons/keyboard, loader
  lib/                     seeded random, math/noise helpers, geometry and sweep helpers
```

Everything procedural draws from a single seeded random sequence (`src/lib/random.js`), so the
order of the `create*` calls in `main.js` matters. If you reorder them, or add `random()` calls
in front of existing ones, every texture and prop built after that point will come out different.
