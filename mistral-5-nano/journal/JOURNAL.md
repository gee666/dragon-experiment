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

## 03 Head (medium-lazy, with a screenshot)

Before: ![before](shots/02-restructured-closeup.jpg)

> Your task: refine the dragon's HEAD only. Add much more detail and make it more realistic, like a creature from a high-end film or AAA game. Smooth out any hard seams where shapes meet. Keep the overall dragon design. Here is a close-up of how it looks now: (screenshot path). Look at it. Check your work in the browser with close-up screenshots of the head from the front, the side and 3/4 views, and during the fire and roar animations.

After: ![3/4](shots/03-head-3q.jpg) ![front](shots/03-head-front.jpg)

The model did a lot (10 new files, brow ridges, wrapped eyelids, mouth webs, horn sockets, neck-to-skull blend) and listed its weak spots accurately. On screen the change is modest at normal viewing distance: the silhouette is more sculpted, but the teeth still read as an evenly spaced white comb, and the face scales are uniform. The work is real, but most of it is too small to see. Also, the camera won't zoom close enough to inspect the head.

Takeaway: "add much more detail" makes it add a lot of micro-detail that doesn't show at viewing distance. Prompts need to name the visible, big-picture problems.

## 04 Camera zoom (1 task, 3 rounds)

> When I scroll to zoom in, it stops too far away... I want to be able to scroll in until the head fills most of the screen, and zoom in toward whatever is under the mouse pointer... dragging should still orbit nicely without the camera going inside the dragon or under the ground.

Round 1 overbuilt it: collision BVH, a head-following camera, and per-frame collision against the animated body. Round 2: I reported drift, but I measured with the wrong coordinates because the screenshots are scaled down from 1864x893, so my report was misleading. The model said honestly that it couldn't reproduce the problem and hardened the code anyway. Round 3: I sent two screenshots of the real failure: the camera looked down from above, then three seconds later drifted on its own into the body (![a](shots/04-zoom-bug-a.jpg) ![b](shots/04-zoom-bug-b.jpg)). The model found both self-moving systems, removed them and simplified the zoom to "move straight toward the point under the cursor". Fixed:

![head close-up](shots/04-head-closeup-before.jpg)

Takeaways: the model tends to over-engineer when a requirement is open-ended ("orbit nicely without going inside"). Screenshots of the broken state plus an exact repro procedure got it to the root cause. It doesn't invent success: it says when it can't reproduce something.

## 05 Head, second pass (specific, numbered visual complaints + reference shot)

> Look at this close-up first: 04-head-closeup-before.jpg. What bothers me, as someone who just looks at it:
> 1. The teeth look like a white plastic comb: all the same size, evenly spaced, glued along a black stripe. Real predator teeth are uneven, some are hidden by the lips, a couple of big fangs stick out, and they're not bright white.
> 2. The black stripe along the jaw line looks like a gap or a hole, not like lips or a mouth line.
> 3. The whole head has one tiny uniform scale pattern, like a knitted sock. Real reptile heads have bigger armored plates on top of the snout and over the brows, small scales on the cheeks and lips, and the pattern follows the shape of the face.
> 4. The nostril is just a black dot. It should look like a real flared nostril.
> 5. The eye is small and dull. I want an intense, glossy, deep eye that looks alive and catches the light, set under a heavy brow.
> 6. The snout is a smooth sausage with a blunt round end. It should feel bony and sculpted.
> Also, the spikes behind the jaw look like loose toothpicks stuck into the head.

Before → after (same camera move):

![before](shots/04-head-closeup-before.jpg) ![after](shots/05-head2-closeup.jpg)

This was the biggest per-iteration jump so far. All seven complaints were addressed visibly: armoured plates on the snout and brows, a fiery glossy eye under a heavier brow, a flared nostril boss, uneven stained teeth with fangs, overlapping lips instead of a black gap, and a bony snout cross-section. Its self-critique was accurate again: the plates look like flat cracked tiles rather than domed scales, there's a visible seam where the head's plate scales meet the neck's fine scales, and the frill blades look plastic. (The page broke midway and the model repaired it on its own before reporting.)

Takeaway: **numbered, purely visual complaints + a reference screenshot of the current state + "compare from the same view"** is far stronger than "add much more detail". Describe what it looks like now and what real creatures look like, and leave the how to the model.

## 06 Neck and torso (same style: numbered visual complaints + two reference shots)

Before: ![wide](shots/06-torso-before-wide.jpg) ![close](shots/06-torso-before-close.jpg)

> Task: the dragon's NECK and TORSO. What bothers me: 1) belly plates look like a clean orange plastic accordion hose (should vary, overlap like roof tiles, be worn, blend into the sides); 2) one tiny identical scale pattern everywhere like chain mail (should be armor scales on spine and shoulders, medium on flanks, small in folds, colour variation); 3) no anatomy under the skin (chest muscles, shoulder blades, faint ribs, waist, skin folds); 4) upper wing bone sticks out of the back like a separate sausage (should grow out of a muscular shoulder); 5) neck plugged into the body like a tube; 6) neck plates look like stacked rings, the neck should look powerful.

After: ![wide](shots/06-torso-after-wide.jpg) ![close](shots/06-torso-after-close.jpg)

Belly plates are now staggered, worn tiles that narrow up the throat. The body has its own scale map with keeled spine scutes, and it found and fixed a real bug on its own: the body cross-section was rotated 40°, so the spines and belly band sat off-centre. New problems: the body scales now look like cobblestone paving next to the old fine fish-scale texture on the legs and wing arm, so there's a hard texture seam at every limb join. The muscle sculpting barely reads at viewing distance. Again, the model predicted every one of these weaknesses in its report.

Takeaway: improving one part at a time creates mismatch seams between parts. A "unify the skin" pass is needed after the parts.

## 07 Legs and feet (same style)

Before: ![side](shots/07-legs-before-side.jpg) ![close](shots/07-legs-before-close.jpg)

> 1) legs are smooth shiny tubes / sausages, upper legs are balls, no anatomy (muscles, elbow, knee, wrist, tendons; think lion or crocodile but heavier); 2) too thin for such a heavy animal; 3) leg skin is shiny metallic even fish-scale, different from the body, with a hard line at the join; it should match the body and blend; 4) feet small and weak; want big spread feet, thick toes, knuckle pads, toe scutes, heavy dark hooked claws, a dewclaw.

After: ![side](shots/07-legs-after-side.jpg) ![close](shots/07-legs-after-close.jpg) ![feet (model's own shot)](shots/07-legs-after-feet.jpg)

Legs are much heavier and anatomical (deltoid, elbow point, kneecap, hock), the feet now stand on the rock (they were floating 15 cm), and they have splayed toes with dark hooked claws. The leg-body texture seam is gone. But now the whole body reads as cobblestone or giraffe pattern: the scales are too large, flat, and uniformly outlined in dark grout, so the muscles disappear under the pattern. The model warned about exactly this ("the scale pattern is louder than the muscles").

## 08 Wings (same style)

Before: ![close](shots/08-wings-before-close.jpg)

> 1) membrane looks like flat brown felt or cardboard; want veins, wrinkles near bones, thicker near bones and thinner at the edge, warm red-orange glow when backlit with bones and veins showing as shadows; 2) perfectly flat and taut like a kite; should sag and billow between fingers and ripple in motion; 3) finger bones are uniform broom handles; want taper, knuckles, skin wrapped over; 4) wrist is a doorknob ball; want a bony knobbly wrist with a hooked thumb claw; 5) wing arm still has the old shiny metal fish-scale skin and should match the body; 6) trailing edge is a clean curve; want a thickened, slightly ragged edge with notches and scars.

After, round 1: ![wide](shots/08-wings-after-wide.jpg) ![close](shots/08-wings-after-close.jpg) ![backlit](shots/08-wings-after-backlit.jpg)

Every point was addressed: branching veins, knuckled tapered fingers, a clawed knobbly wrist, a ragged edge with tears, and the arm skin now matches the body. It also fixed a real ambient-occlusion bug where mountains showed through the membranes. But the result swung too far: the wings glow bright orange from every angle, like stained glass, and the holes read as white confetti. The model had predicted the glow problem itself.

Follow-up (same agent):
> The wings now look like orange stained glass. In the default view the sun lights the front of the wings, so they shouldn't glow there; they should be dark leathery skin with subtle raised veins. The glow should only appear when the sun is really behind the wing, as a deep warm red with darker edges. Even backlit, the colour is too even and saturated; real backlit bat wings are dark near the bones and glow only in the thin middle. The holes look like white confetti.

After, round 2: ![wide](shots/08b-wings-wide.jpg) ![close](shots/08b-wings-close.jpg) ![backlit](shots/08b-wings-backlit.jpg)

Fixed. The wings are dark wine leather front-lit, with a deep mottled red glow only when the sun is really behind them, and the holes became dark scabbed slits. The glow is now a tight hotspot around the sun disc, which looks a bit like a spotlight, but it's believable. Follow-ups to the same agent work well for "you overshot" corrections, since it keeps its context.

## 09 Skin, whole body (same style, three references)

Before: ![neck](shots/09-skin-before-neck.jpg)

> 1) body scales look like a cobblestone street: flat stones with thick dark grout; real reptile scales overlap like shingles, domed or keeled, with highlights on raised edges and tight gaps; 2) belly plates look like wooden planks or bricks; should be hard, smooth, slightly glossy scutes in a matching colour; 3) the default view reads almost black with no colour: pick ONE rich natural scheme (e.g. dark bronze-green back to a warmer, lighter belly); 4) looks like a print on plastic: want roughness variation, dust, grime in creases, worn edges; 5) abrupt scale-type changes at the head-neck and wing-body joins.

After: ![wide](shots/09-skin-after-wide.jpg) ![neck](shots/09-skin-after-neck.jpg) ![legs](shots/09-skin-after-legs.jpg)

The cobblestone became overlapping, domed, shingled scales with rolled highlight edges. The belly is glossy tan scutes, and the whole dragon now uses one bronze-green scheme (dark back, olive flanks, tan belly). It reads as a living reptile for the first time. Remaining: the sunlit legs look a bit metallic or pinecone-like, the belly rows read as ribbing from afar, and load time went up to about 10 s.

## 10 Tail and back spines (same style)

Before: ![back](shots/10-tail-before-back.jpg)

> 1) the tail is short and stubby like a fat hose; should be long, thick at the hips, tapering to a whip; 2) lies dead flat; should drape over the rocks, part lifted, tip moving lazily like a cat's; 3) no ending; give it a memorable tip (spade, arrow blade, spike cluster); 4) back spines small and uniform like a saw blade; want big curved blades, largest over the shoulders and hips, growing out of the skin, horn material, weathered; 5) tail-hip join as one powerful muscle with scales and scutes continuing.

After: ![wide](shots/10-tail-after-wide.jpg) ![side](shots/10-tail-after-side.jpg) ![back](shots/10-tail-after-back.jpg)

The tail is now about 11 units long (it was a stub), drapes over a boulder fitted to the real rock heights, lifts at the end into a horn arrowhead spade, and sways like a cat's. The spines became sickle blades sized by region. It also optimised the per-frame body rebuild without being asked. Load time is creeping up (13 s).

**State after one full round of parts:** the dragon itself is now decent. The environment (low-poly grey mountains, blob rocks, toy grass cards, flat cliff) is now the main thing keeping the image from looking real.

## 11 Mountains, sky, light, atmosphere (same style)

> The dragon now looks fairly real, but the world around it looks like a cheap video game from 2005. 1) mountains are grey plastic low-poly cones, no rock, snow or detail; want ridges, gullies, snow, forests or scree, bluish haze with distance, several layers; 2) too close and too small, like toys; should feel huge: high crag, deep valley, far ranges; 3) flat gradient sky with a blurry blob sun; want a dramatic golden-hour sky with clouds lit from below; 4) flat grey lighting; want a warm low key light, long shadows, cool sky fill, rim light, movie-poster drama; 5) no atmosphere; add depth haze and valley mist.

Before → after: ![before](shots/10-tail-after-wide.jpg) ![after wide](shots/11-world-after-wide.jpg) ![after side](shots/11-world-after-side.jpg)

The single biggest visual jump of the whole project. The cliff now stands on a spur 330 m above a valley, with layered ranges out to 9 km, snow, forest, aerial perspective, a golden-hour sky with two lit cloud layers, valley mist, and a warm low key light with cool fill. It openly reported a deliberate cheat: the key light is offset 50° from the visible sun so the dragon's face gets lit. Now the cliff top looks wrong: flat orange plastic slab, toy grass cards, blob rocks.

Takeaway: "it looks like a cheap game from 2005" plus a list of what real places look like gets ambitious, cinematic results. The model knows what golden hour, aerial perspective and rim light mean; you just have to name them.

## 12 Cliff, rocks, vegetation (same style)

> The sky, mountains and dragon now look quite real, but the cliff looks fake. 1) the cliff top is a smooth orange plastic slab like a cake; want weathered granite or basalt with cracks, ledges, lichen and gravel; 2) the column is a smooth dark cylinder; want a rugged pinnacle growing from the mountainside; 3) boulders are smooth eggs; want angular broken rocks, half buried; 4) grass is cartoon paper cut-outs plus lily pads; want thin dry tufts in the wind, moss, plants in cracks; 5) keep feet and tail resting correctly.

The system crashed mid-task. I snapshot-committed the partial files and resumed the same agent with "your session was interrupted, check where you were, finish". It picked up cleanly.

After: ![wide](shots/12-cliff-after-wide.jpg) ![side](shots/12-cliff-after-side.jpg) ![back](shots/12-cliff-after-back.jpg)

The cake became a broken granite crag with tilted slabs, cracks, lichen and gravel. The column is a blocky pinnacle, the boulders are angular, and the grass is thin dry swaying tufts. It checked every rock vertex against the feet and tail. Remaining: the spur's base against the terrain, a slightly peach tone in side sun, and some boulders that look like bread loaves.

**End of round 1 (all parts).** In the default view the scene now reads as a fantasy film still at a distance. Weakest now: the dragon reads dark and nearly silhouetted against the bright sky in the default view, the head and face lack drama at mid-distance, and the fire looks thin.

## 13 Movement and actions (bug report + same style)

Before: clicking the buttons changed only the status text; the dragon didn't move (![fire](shots/13-anim-before-fire.jpg)).

> First, something is broken: I clicked Breathe fire / Flap wings / Roar, the status text changed each time, but the dragon did NOTHING. The buttons must always work right after loading. Then make the movement feel like a real, heavy, living animal: 1) idle breathing, weight shifts, slow look-around, blinks, tail flicks; 2) fire: inhale and rear back, lunge, thick turbulent white-yellow-to-red jet curling into smoke, lighting the face and rocks; 3) flap: heavy full-wing beats, body dips, membrane fills like a sail, dust blows; 4) roar: rear up, jaw wide, head shake, wings half-open, tail lash. Weight, anticipation, overshoot, no snapping.

Mid-task the user reported two problems: "the page freezes after 10 seconds" and "right-click pan stopped working". I passed both on as plain symptom reports plus "make sure it doesn't regress, and state in your report that you tested X, Y, Z". The model compared against the committed build, found a single root cause (the first click made one pose value invalid, so every frame threw an error, which also killed pan) and confirmed that the committed version was clean. It also found why the buttons did nothing: two different clocks.

After: ![fire](shots/13-anim-after-fire.jpg) ![flap](shots/13-anim-after-flap.jpg) ![roar](shots/13-anim-after-roar.jpg)

A real billowing fire jet lighting the face and wings orange, a deep raised-wing flap, and a head-thrown-back roar with the mouth wide open. Idle motion is non-looping. My own check: 60 fps over a minute of back-to-back actions, no console errors, and pan, orbit and zoom work before and after actions and after reset. Model-reported weaknesses: the first metre of flame is a smooth tube, the legs can't bend so the rear is mostly neck, and the wings swing as rigid pieces.

Coordinator side note: I added right-drag pan myself at the user's request (camera.js, cameraRig.js, hint text).

# Round 2

## 14 Head materials: horns, plates, colour, mouth (same style)

Before: ![face](shots/14-face2-before.jpg) ![roar](shots/13-anim-after-roar.jpg)

> 1) horns, cheek spikes and spines look like smooth grey-blue plastic; want layered keratin, ivory to dark brown, growth ridges, grain, chips; 2) snout plates look like soft black rubber with the same wet highlight everywhere; want dry, hard, bony, crisp edges, pits, dust; 3) the head reads pure black while the neck is bronze-green; share the scheme; 4) the roar mouth is a flat bright pink toy hole; want dark, wet, deep red-purple, gums, textured tongue; 5) keep the eye, but seat it with a wet rim and brow shadow. Plus a standing regression check: buttons, orbit, pan, zoom.

After: ![close](shots/14-face2-after-close.jpg) ![roar](shots/14-face2-after-roar.jpg)

The horns became brown keratin, the face plates are drier with bevelled edges, the head is olive instead of black, and the mouth is dark red. It found a real bug: the throat shader never compiled, which caused the pink hole. The visible change is smaller than in round 1. Material-only prompts give diminishing returns at viewing distance. The teeth now read as bright white thorns.

## 15 Look development against a target image (new style: a generated paint-over)

Experiment: instead of describing the goal only in words, I generated a photoreal paint-over of the current default view (gpt-image, using the current screenshot as the composition reference) and gave the model current vs target side by side.

Current: ![current](shots/12-cliff-after-wide.jpg) Target: ![target](shots/15-target-concept.png)

> Make the DRAGON in the default view look like the target picture... The target is a direction, not something to copy pixel by pixel. Biggest differences: 1) the current dragon is a murky black-olive shape; the target is sunlit gold-bronze with a rim light and a cool but coloured shadow side; 2) target scales read individually at distance, current skin turns to mush; 3) target wings glow red-orange with veins, current wings are flat purple-brown sheets; 4) target horns are big warm ivory; 5) target feet grip with contact shadows.

Mid-task user feedback, passed on as written: the dragon became much lighter and glows unnaturally even in the shadows; darker was better. I asked it to keep the base colour dark and get the drama from the light: sun-facing faces lit, rim light, dim cool shadows, nothing self-lit except eyes and fire.

Queued for the next task (user feedback): the joints between legs, wings, torso, head and neck move as rigid separate pieces. They need one continuous skin that stretches and relaxes over the joints as the parts move.

Queued (user feedback): when the mouth opens there's no visible tongue, throat or detail inside; it reads as empty.

After (with two mid-task corrections: "too light, glowing in shadow" and "pink band on the wing"): ![wide](shots/15-lookdev-after-wide.jpg) ![front](shots/15-lookdev-after-front.jpg)

Current vs target: ![current](shots/12-cliff-after-wide.jpg) ![target](shots/15-target-concept.png)

The default view moved clearly toward the target: a warm-lit gold chest and legs, glowing red wings, a dark cool shadow side, and contact shadows under the feet. Its first pass overshot (a light, glowing dragon), and one short correction fixed it. It found that the membranes were shadowing themselves, which blocked the transmitted light, and it diagnosed the elbow stub precisely (the rear membrane strips sweep in front of the elbow) without fixing it, because that was outside scope. The user rated the colour "perfect".

Takeaway: **a generated target image plus "here are the 5 biggest differences" is the strongest prompt for global look and lighting work.** For overall look it beats both pure text and current-state screenshots. The model reports "how close to the target" honestly.

## 16 Joints: one continuous skin (user's request, same style)

Before: ![rest](shots/16-joints-before-rest.jpg) ![flap](shots/16-joints-before-flap.jpg) ![roar](shots/16-joints-before-roar.jpg) ![user](shots/15-user-wing-defect.png)

> The dragon must look like ONE animal covered by ONE continuous skin. 1) the upper wing arm ends in a blunt stub poking across the membrane (with the previous worker's diagnosis passed along); 2) the wing roots, leg tops and neck-head joint move rigidly like toy parts on pins; want skin that stretches on one side and bunches into folds on the other, muscles bulging, no line, crack or poke-through in any pose; 3) front leg tops look like balls pushed into the chest.

New: I passed one worker's diagnosis on to the next worker as a quoted finding.

User feedback after lookdev, from behind into the sun: ![before](shots/16-user-back-before.png) ![now](shots/16-user-back-now.png)

"Before was better: it is very beautiful when the sun glows through the wings, but they can't glow all the time when there's no sun behind. The first lighting is more natural." The lookdev pass tuned everything for the default view and broke the backlit view: both wings glow like lava over their whole surface. I sent it back to the same agent (Kabir) with both pictures and the user's words verbatim, told it to keep the approved front view, and to touch only lighting and material files, because Valen is changing geometry at the same time.

Takeaway: tuning against one target view over-fits. Every lighting prompt should name the views that must not change.

Backlit fix (Kabir, after a crash and resume): ![backlit](shots/16-backlit-fixed.jpg) ![front](shots/16-front-after-backlit-fix.jpg)

Root cause: every directional light, including the cheated key light and the sky fill, was transmitting through the membranes. Now only the real sun does, with a tight falloff around the disc. From behind, the far wing is dark leather and the sun-side wing a modest deep red. The front view is unchanged. One file changed.

Joints after (Valen, ran in parallel with Kabir and survived a crash; most edits were already in a WIP snapshot): ![rest](shots/16-joints-after-rest.jpg) ![flap](shots/16-joints-after-flap.jpg) ![roar](shots/16-joints-after-roar.jpg)

The elbow stub is gone: the rear membrane panel runs into the elbow, and the membrane edge is laid on the body skin every frame. The skin over the wing roots bunches when the wing is raised and stretches when it's lowered. The front leg tops flow into a bigger shoulder muscle, and the neck curves into the skull without the collar. The two spines between the wing roots are 35% lower and no longer collide. It checked that the seeded random state after the dragon is built is unchanged. Remaining: the legs are rigid, folds are broad because the mesh is coarse, and the scale size changes at the limb roots. CPU per frame for the body rebuild is tight (~17 ms in a background tab).

# Final state

![default](shots/99-final-default.jpg) ![flap](shots/99-final-flap.jpg) ![sun side](shots/99-final-side-sun.jpg) ![back](shots/99-final-back.jpg)

Compare with ![baseline](shots/00-baseline.jpg)

# Summary

## Numbers

- **Tasks (fresh subagents):** 19. Lazy rebuild, project split, head ×2, camera, torso, legs, wings, skin, tail, world, cliff, animation, head materials, lookdev, joints. Two of those agents were also resumed later for new work: Kabir for the backlit wings, and Alder for its zoom follow-ups.
- **Follow-up rounds on an existing agent:** 8 (camera ×2, wings ×1, lookdev ×3 including the backlit fix, animation ×2 mid-task bug reports).
- **Crash recoveries:** 3 agents resumed after system crashes (Matilda, Valen, Kabir), all cleanly.
- **Breakages:** 2 real ones. A frozen page from a NaN pose value mid-task (found and fixed by the same agent), and a backlit-wing regression from over-fitting the lookdev to one view.
- **Coordinator code edits:** 1 (right-drag pan, at the user's request).

## Prompting style, ranked by results

1. **Generated target image + current screenshot + "the 5 biggest differences are..."** (iteration 15). The strongest result for global look, light and colour. The model compares part by part and reports how close it got to the target.
2. **Numbered, purely visual complaints + current-state screenshots + "what the real thing looks like"** (iterations 05–13). This became the workhorse. Each point names what it looks like now (e.g. "orange plastic accordion hose", "cobblestone street", "lava") and what a real crocodile, bat, granite crag or golden-hour sky looks like. The model chooses the technique itself.
3. **Symptom bug report with exact repro steps + "state in your report that you tested X"** (camera, freeze, pan). The model found root causes (two clocks, NaN pose, every light transmitting through the membranes) and said honestly when it couldn't reproduce something.
4. **Lazy prompt** ("make it much more realistic"). A good first jump from a weak start, but the model then makes its own design choices: biped to quadruped, a new face.
5. **"Add much more detail"** (iteration 03). The weakest: lots of micro-detail that is invisible at viewing distance.

**The golden standard for this model:** one body part or one concern per agent. Name the files and areas it must not touch. Attach 2–4 screenshots of the current state from the views that matter, with paths, and say "look at them". Give 3–6 numbered complaints, each "looks like X now, should look like real Y". Add one line passing on any previous worker's diagnosis. List the views to check, including the views that must NOT change. Include a standing regression checklist (buttons, orbit, pan, zoom, colours, fps), and ask for screenshots saved to fixed paths plus a "what still looks weak" section.

## Screenshots vs text

Screenshots win clearly, but only together with text that says what is wrong in them. A screenshot alone does not tell the model what to fix. Text alone produced good work that missed the visible problem (iteration 03). The model reads screenshots well: it found the 40° body twist, the AO bleed-through and the elbow-stub cause from pictures. User screenshots passed on verbatim (wing stub, back collision, backlit before/now) got precise fixes.

## Model traits

- Honest, accurate self-critique: its "still weak" list predicted the next complaint almost every time.
- Over-engineers open requirements (the camera rig) and over-corrects strong adjectives (orange glass wings, a glowing light dragon). One short "you overshot, here's a picture" follow-up fixes it.
- Respects scope, the seeded random sequence and AGENTS.md very well, and reports out-of-scope problems instead of fixing them.
- Tunes against the views it is shown; it needs explicit "views that must not change" instructions.
- Tests with synthetic input and warns when stray real input is reaching its test tab.

