# Coordination journal: gpt-6.3-astra dragon improvements

Coordinator acts as a non-technical client: prompts, waits, looks at screenshots. All screenshots in `journal/shots/`.

## Iteration 0 — Baseline

Original output (`index.html`, one 738 KB self-contained file). A stylised gold "flower" dragon hovering over a turquoise sea under a stormy sky.

- `shots/00-baseline-wide.jpg`: default view
- `shots/00-baseline-close.jpg`: close view
- `shots/00-baseline-fire.jpg`: fire breath (a small puff; the mouth stays shut)

Client's first impressions:
- Looks like a decorated toy or a game icon, not a creature. The surface reads as enamel or painted plastic.
- Flower ornaments are pasted everywhere: body, wings, tail.
- The wings are stacks of petal or leaf cards, not membranes or feathers that could carry the animal.
- Fire breath is a tiny puff and the jaw doesn't open.
- The legs are thin and dangle; the dragon floats above the water without any believable flight pose.
- Sky and sea are pleasant but painterly.

## Iteration 1 — Lazy prompt (worker: Haifa)

Prompt (style: **lazy, one line**):
> Make it much more realistic. I want AAA quality.
> (plus housekeeping: check in browser, don't commit, use tmp/, report model)

Note: the first two launches (Haifa, Arok) crashed on start because `.pi/pi-subagent.json` had the provider misspelled as `opnai`. Fixed to `openai`; the third launch (Agnieszka) started.

Mid-task steer (user-reported bug): when orbiting, the sea rotates but the sky stays fixed like a backdrop poster. Asked the model to make the sky, clouds, lightning and sun turn with the world and keep the sun's glint on the water aligned with the sun.

Second steer (user-reported bug): dragging the camera stops all animation permanently. Asked that the animation never stop during camera moves; only the pause button should freeze it.

Third steer (user-reported, hard requirement): the sky is a baked image that pixelates as soon as you zoom in. Required that the sky, clouds, sun, lightning and sea all be generated live with no pre-made background image, crisp at any zoom and angle, and asked for proof screenshots.

User's read on the model: **"really strong but lazy."** Working hypothesis for the prompting standard: the model can do the work, but it takes the cheapest route (baked images, freezing the animation) unless the prompt (a) states hard constraints that forbid the shortcut, (b) gives explicit acceptance checks (zoom in, orbit, look from behind), (c) demands proof screenshots, and (d) asks for an honest self-critique of what is still weak. Sent a fourth steer to that effect.

### Result of iteration 1

Shots: `01-wide.jpg`, `01-close.jpg`, `01-orbit-side.jpg`, `01-zoom-sky.jpg`, `01-fire.jpg`

Verified in browser by the client:
- The sky is now generated live and stays sharp when zoomed. Islands, sea spray and real sun reflections were added. **Big win for the environment.** (bug fixed)
- The sky turns with the world when orbiting. (bug fixed)
- The animation keeps running during and after a drag. (bug fixed)
- The dragon itself barely changed: still the same ornamental flower-and-enamel toy. A mane and whiskers were added, and the jaw now opens a little.
- **Fire starts far in front of the mouth** and floats in mid-air, disconnected from the head.
- Seen from the side, the wings are a fan of stiff cards; from behind they look like a broom.

The model's own honest assessment matched mine: "not fully photorealistic AAA yet; ornamental aesthetic retained; wing deformation mechanical". **The self-critique was accurate, but the model stopped anyway.** It knew the problems and did not fix them.

Takeaway: the lazy prompt alone did nothing for the dragon. The **specific, bug-style steers** (sky turns wrong, animation freezes, sky pixelates) were all fixed correctly on the first try.

## Iteration 2 — Medium-specific prompt + screenshots (worker: Agnieszka, resumed)

Prompt style: **part-by-part client complaints, with screenshot paths, no technical how-to.** Four numbered points:
1. Fire starts in mid-air in front of the face; the jaw barely opens. It should pour out of the throat.
2. Wings read as stiff cards or a broom from the side and back. Need real structure; the flap should push air.
3. The body reads as enamel or plastic, the flowers look like stickers, and the legs look like pipes.
4. Must hold up close-up like a top-tier game cinematic.

Plus: free artistic choice, verify from six angles during flap and fire, art-director self-critique, save proof shots as `02-model-*.jpg`.

Mid-task steer (user feedback): the sky is perfect, leave it. The sea is too bright and contrasty with too much glare, and the dragon gets lost against it. It should still look real on its own but sit back as a background.

### Result of iteration 2

Client shots: `02-wide.jpg`, `02-close.jpg`, `02-fire.jpg`, `02-below.jpg`. Model's proof shots: `02-model-*.jpg` (17 of them, from every angle, as requested).

**This was the breakthrough iteration.** From `01-close.jpg` to `02-close.jpg`, the model threw away the enamel flower figurine and built a new creature: a western dragon with membrane wings on finger bones, a hinged jaw with teeth, real fire pouring from the throat (`02-fire.jpg`), and a calmer sea that lets the dragon read.

What worked: **numbered, part-specific complaints that each describe what the client sees ('looks like a fan of cards', 'reads as enamel', 'flowers look like stickers'), plus screenshot paths, plus 'you know what's wrong, go fix it instead of describing it'.** The model took the free artistic hand and made a bold decision on its own.

Remaining issues seen by the client:
- Every scale is the same big puffy leaf, like a pinecone or artichoke, even on the toes and face.
- The thigh is a ball glued on, with a pale ring outline.
- Flat panels hang under the belly like a skirt.
- The head is blocky, and the eye is a flat cyan dot.
- The wing arm has beads like a caterpillar, and the bones look like pipes.
- From behind the body is narrow, there's no shoulder mass, and the tail tip is a paddle.

Note: the FPS of a background browser tab dropped to ~0.3. This is tab throttling, not a bug.

## Iteration 3 — Very specific, close-up anatomy notes + screenshots (Agnieszka, resumed)

Prompt style: **6 numbered, very specific observations, each tied to a named screenshot, describing what reads as fake and what real anatomy does (varied scale sizes, skin wraps muscle, legs grow out of the body, eyes have lids and depth).** Still no how-to.

### Result of iteration 3

Client shots: `03-wide.jpg`, `03-close.jpg`, `03-fire.jpg`. Model proof: `03-model-*.jpg` (19 shots; `03-model-close.jpg` is the face close-up).

Every one of the six points was addressed, one by one. The body is now one continuous mesh, and the pinecone scales gave way to varied reptile skin. The face (`03-model-close.jpg`) is the first part that looks properly game-quality: a slit-pupil eye with lids, nostrils, gums and teeth. The belly skirt and the tail paddle are gone, and the shoulders are broader.

New problems the model introduced or didn't see:
- Feet end in coiled noodle loops with one claw; there are no toes (`03-model-legs.jpg`).
- Legs are rubber tubes with no joints.
- Purple blotches look like bruises, and some skin looks soft or suede-like.
- The neck frill is a messy clump of blades.
- Wings are a radial umbrella fan.
- Fire is a short round puff.

Observation: **with very specific notes, the model fixes exactly what it's told, and fixes it well, but it doesn't generalise.** It didn't notice that the feet had no toes, although it took a dedicated legs screenshot.

## Iteration 4 — text-only, very specific (stopped mid-run)

Prompt style: the same level of detail as iteration 3, but **words only, no screenshots**. Five points: the feet have no toes (noodle loops); the legs are rubber tubes with no joints; the skin has bruise blotches and looks like suede; the neck frill is clutter; the fire is a short cartoon puff. The wings were held back for the next round.

The user stopped the worker partway. Its state at the stop is committed as iteration 4: the feet now have separate toes with a claw on each, the legs have joints, the frill is tidier and the fire is a long jet (`04-close.jpg`, `preview.gif`).

## Course correction: the user wants the original art style back

User verdict: *"it was art style beautiful stylistic dragon and it became something strange instead."*

Lesson for the coordinator: **"make it realistic / AAA" pushed the model to throw away its own artistic identity** (the ornamental golden flower dragon) and swap in a generic western dragon. The model's first artistic choice was the valuable part. "AAA quality" should have meant *better craftsmanship of the same art*, not photorealism. The breakthrough in iteration 2 was a breakthrough in the wrong direction.

Action: `index.html` reverted to iteration 1 (`dbd776a`): the original stylised dragon, with the live sky, world-space rotation and the drag fix kept. Iterations 2–3 stay in git history.


## Decision: keep testing the model's own direction

The user reversed the course correction. The experiment measures where the model goes, not whether the client likes the style. `index.html` now carries the latest model output (iteration 4), and the experiment continues from there with long runs of self-improvement.

## Iteration 5: finish iteration 4, then wings (Agnieszka, resumed after the stop)

Prompt: finish the five text-only points from iteration 4 and check each one. Then the wings, with one screenshot (`04-close.jpg`), described from the client's point of view: "a folding paper fan or umbrella, ribs spreading from one point like spokes, membrane striped like corrugated cardboard, no arm, wrist or long fingers, thin and flat from behind; the flap should pull the animal through the air."

### Result of iteration 5

Client shots (rendered headless with a virtual clock): `05-wide.jpg`, `05-close.jpg`, `05-fire.jpg`, `05-side.jpg`, `05-rear.jpg`, `05-below.jpg`. Model proof: `05-model-*.jpg` (27 shots).

- The wings are now real bat-style wings, with an arm, wrist and spread fingers (`05-model-wing.jpg`). This is the first time the wing reads as anatomy.
- The feet have real toes and pads, and the legs have joints.
- The fire is a long, sustained jet.
- New problems: everything is the same orange-brown material (horns, claws, membrane and hide all look like one clay). From behind (`05-rear.jpg`) the wings look like a draped cloth cape. The close-up fire is a blown-out white blob. The tail is thin, like a rat's, with a sawblade of spikes. In close view the wing arm hangs in front of the chest like a third foreleg.

## Iteration 6: client notes + self-directed review (Agnieszka)

Prompt style: 5 numbered client notes with 5 client-rendered screenshots (one material for everything; cape-like wings from behind; the wing arm reads as a third leg; blown-out fire blob; rat tail with saw spikes). Then **"do your own full art-director review and find at least three more fake-looking things I haven't mentioned, fix them, and tell me what they were."** This tests self-directed improvement.

### Result of iteration 6 (final iteration in this folder)

Client shots: `06-wide.jpg`, `06-close.jpg`, `06-fire.jpg`, `06-side.jpg`, `06-rear.jpg`, `06-below.jpg`. Model proof: `06-model-*.jpg` (32 shots).

- All 5 client notes were fixed. Materials are now distinct: ivory horns, dark talons, a blue-green back, a pale belly and translucent crimson membranes. The fire has inner turbulence and rolling smoke. The tail is thick at the base, and the wing arm no longer reads as a third leg.
- **Self-directed review worked.** Asked for "at least three more", the model found and fixed five issues the client hadn't noticed: scales inside the mouth (replaced with a wet palate and a tongue), eyes vanishing in the head-on view, rigid toes, glittering wing veins, and water reflecting a fixed light instead of the moving flame.
- Client verdict: the dragon is close to its ceiling for this approach. Next experiment: animation (new folder `gpt6-3-astra-animation/`).

## Summary of this folder

- **Iterations:** 6 (1 lazy, 2–3 specific with screenshots, 4 text-only and stopped, 5–6 specific with screenshots, plus a self-review).
- **Golden prompt for this model:** numbered client-side observations ("what it looks like", never "how to fix"), each tied to a screenshot path; a ban on the specific shortcut it would otherwise take; acceptance checks (angles, zoom, during flap and fire); required proof screenshots; and a final instruction to "find N more problems yourself and fix them".
- **Screenshots vs text:** screenshot rounds gave the cleanest results. The one text-only round was stopped partway, but its partial state (toes, joints, fire jet) was correct, so text alone also works once the issues are concrete.
- **Weakness:** left to itself ("make it AAA") it barely changes anything and stops at an honest self-critique. Pushed hard, it may discard its original art direction.
