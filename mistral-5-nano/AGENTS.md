# Working on the Emberwing dragon

Goal: a photoreal, AAA-quality dragon rendered with three.js, shipped as one self-contained `index.html`.

## Project rules

- Source lives in `src/`. `npm run build` writes the single-file `index.html` in this folder. Always rebuild before you finish, and never edit the built `index.html` by hand.
- Nothing loads from a CDN or the network. Everything is bundled.
- `journal/` belongs to the client. Do not touch it.
- Do not commit. The client commits after reviewing.
- Change only what your task is about. If you see a problem elsewhere, mention it in your report instead of fixing it.

## Code quality bar

- One responsibility per file. If a file grows past ~400 lines, split it into smaller modules in the same folder.
- Clear names for functions and constants. Tunable numbers (sizes, colours, timings) go into named constants at the top of the file, not inline magic numbers.
- No dead code, no commented-out blocks, no leftover debug logging.
- Keep the shared seeded random sequence in mind (see `src/main.js`): changing the order of build calls changes the scene.
- Reuse helpers in `src/lib/` instead of copying code.
- Performance: the scene must stay smooth (aim for 60 fps on a normal laptop). Avoid huge geometry counts and per-frame allocations.

## Definition of done

1. `npm run build` succeeds.
2. The built `index.html` opens straight from disk with zero console errors or warnings.
3. You looked at the result in the browser from several angles (front, side, close-up of the part you changed) and while the animations run (flap, fire, roar, idle).
4. No visible seams, gaps, intersecting parts or flickering on the part you changed.
5. Your report says what you changed and what still looks weak.
