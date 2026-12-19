# Coordination journal: Mistral 5 Nano dragon

The coordinator acts as a non-technical client: prompts, screenshots, feedback. No code reading, no fix instructions.

## 00 Baseline

![baseline](shots/00-baseline.jpg)

Single 53 KB `index.html`, three.js from CDN. Blocky primitives, ribbed belly made of stacked discs, stick arms, flat wing membranes, toy-like head.

## 01 Lazy prompt

> This folder contains a three.js dragon scene in index.html. Make the dragon much more realistic. You can open the page in the browser and take screenshots to check your work. When done, tell me briefly what you changed.

Result (iteration 1, one prompt, no follow-up):

![01 front](shots/01-lazy-realistic.jpg) ![01 side](shots/01-lazy-realistic-side.jpg)

Big jump. The upright toy became a four-legged dragon with one continuous body, procedural scales, belly plates, a crocodilian head with teeth and slit-pupil eyes, and finger-boned wings. The model reported its own weak spots honestly (seams at thigh and upper wing bone, thin fire, blob rocks). Visible flaws: the upper wing bone is a fat sausage glued onto the shoulder, the wing membrane is flat brown with no translucency, the scale texture repeats like chain mail, and the legs are thin tubes.

Takeaway: the lazy prompt works surprisingly well on a fresh, low-detail target. The model picks its own priorities sensibly.

## 02 Project structure

The file is now 968 lines / 66 KB and will keep growing. A small model editing one huge file will start breaking things, so I paused the art work for one restructuring job.

One subagent split the file into a Vite project (`src/` with core, materials, environment, dragon parts, effects, animation, ui, lib). `npm run build` inlines everything into the single `index.html`. It verified pixel-identical output in four animation states, and caught and fixed a CSS minifier bug on its own. Then I added `AGENTS.md` with the code quality bar and definition of done.

Side note from the user: the lazy prompt made the model change the design on its own (biped to quadruped, new face). It takes direction, but it also makes its own artistic calls when the prompt leaves room.

