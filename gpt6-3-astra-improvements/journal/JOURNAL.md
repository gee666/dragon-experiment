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

## Iteration 4 (stopped)

Planned as an experiment: the same level of detail as iteration 3, but described in words only, with no screenshots. The user stopped it partway, judging that the dragon was getting worse and that they didn't like the experiment. The unfinished work is kept in `git stash` ("Iteration 4 WIP...") and is not applied. The project is back at iteration 3 (`fc58d9e`).

## Course correction: the user wants the original art style back

User verdict: *"it was art style beautiful stylistic dragon and it became something strange instead."*

Lesson for the coordinator: **"make it realistic / AAA" pushed the model to throw away its own artistic identity** (the ornamental golden flower dragon) and swap in a generic western dragon. The model's first artistic choice was the valuable part. "AAA quality" should have meant *better craftsmanship of the same art*, not photorealism. The breakthrough in iteration 2 was a breakthrough in the wrong direction.

Action: `index.html` reverted to iteration 1 (`dbd776a`): the original stylised dragon, with the live sky, world-space rotation and the drag fix kept. Iterations 2–3 stay in git history.

## Final summary

- **Iterations:** 3 completed (bugs and live sky → dragon rebuild → anatomy refinement), 1 stopped. The final page uses the iteration 1 dragon, because the user preferred the model's original art style.
- **Best prompting style:** concrete bug reports paired with acceptance checks ("zoom all the way in", "orbit, look from behind") and a demand for proof screenshots. Every bug reported this way was fixed on the first try. Numbered, part-specific complaints with screenshot paths also gave large, faithful changes, but the model fixes only what it's told and does not find new flaws by itself.
- **Lazy prompts** ("make it realistic, AAA") barely touched the dragon. When pushed, the model swapped its own style for a generic one. It critiques itself accurately but stops without acting on the critique.
- **Screenshots vs text:** not separated cleanly. All completed rounds used both; the text-only round was stopped.
- **Lesson:** ask for better craft *within* the model's chosen art, not "realism".
