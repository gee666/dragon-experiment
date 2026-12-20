# Coordination journal: gpt-6.3-astra animation experiment

Starting point: a copy of the final `gpt6-3-astra-improvements/` (iteration 6). The dragon model is considered near its ceiling. This experiment asks the model to improve the **animation and story**, not the model: the dragon flying over the sea, chasing boats, playing, scaring people, diving under water after fish, bursting back up, and doing stunts.

The coordinator acts as a non-technical client. Fresh workers run the tested model (gpt-6.3-astra). Screenshots are in `journal/shots/`; the starting state is `00-start-*.jpg`.

## Iteration 1: lazy brief

Prompt (client brief, no specifics beyond the user's wish list): make the dragon *live* over the sea, chasing boats, playing, scaring people, diving under water after fish, coming back up, doing beautiful stunts. Improve the animation, not the model. Free hand on how.

Worker: Dakota (fresh). One prompt, no follow-ups.

### Result of iteration 1

The model built a **2 min 36 s looping choreographed film** in a single pass: sailboats with sailors, gulls, a sailor's cap knocked overboard, fire passes over the boats, a dive into a shoal of fish, an underwater chase, a breach, loops and barrel rolls, and a sunset. Sea stacks were added to the world. Model proof shots: `01-model-*.jpg`. Client frames taken from the recording: `01-film-*.jpg`.

Recording method (coordinator): headless Chrome with a virtual clock, so every frame is exact and smooth regardless of GPU speed. The output is a 1280x720 24 fps MP4 at `journal/video/01-film.mp4`, kept out of git because of its size.

Coordinator's own read (from contact sheets and 6 fps strips):
- The scope is impressive for one lazy prompt: every requested beat is present.
- Surfacing (~00:36) dissolves into a flat cyan wash. The dragon turns ghost-transparent instead of breaking through the surface.
- The dragon often "runs" in the air with its legs pedalling. Poses snap between beats.
- Boats are toy-sized and the sailors are specks, so "scaring people" doesn't read at this scale.
- Fire passes often aim at empty sea rather than at the boats.
- Wakes in the top-down shots read as straight painted stripes.

An independent judge (fresh Astra worker, Esi, watching the video) was asked for a ranked review in `journal/review-01.md`.

**Judge result (Esi):** 16 ranked, timestamped symptoms; **animation 5/10**. The biggest lever is weight at sea impact, take-off and dive pull-out. See `review-01.md`. The judge's review is far more precise about motion than the coordinator's still-frame read: it caught wings not driving the loop, catches that never resolve, crew who look like cheering spectators, the spin-on-a-spindle roll, and a lightning bolt that hangs frozen.

## Iteration 2: judge review + client notes (Dakota, resumed)

Prompt style: hand over the recording and the judge's review file (symptoms only), plus 5 client notes (ghost-like surfacing, legs pedalling in the air, sailors as specks who must visibly panic while boats react, fire hit or miss must read, wakes look like painted stripes). "Don't remove the beats, make each one land", and "you'll be judged on motion over time by the same reviewer."

### Result of iteration 2

Recording: `journal/video/02-film.mp4` (2:45). Client frames: `02-film-*.jpg`; model proof: `02-model-*.jpg`.

Visible from the contact sheets: boats now catch fire and keep burning with smoke for the rest of the film. Sailors dive overboard in close shots. A golden "escapee" fish gives the underwater hunt a through-line and ends in a visible catch. Wakes are broken and curved. The cyan fog transition is gone.

A **fresh, blind judge (Blair)** reviews this recording without seeing v1, for an unbiased score → `review-02.md`.
