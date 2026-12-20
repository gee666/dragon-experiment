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

**Judge result (Blair, blind):** 18 items; **animation 6/10** (up from 5). Remaining top issues: the three boat attacks play like the same clip; wings still don't carry the weight; an island pops into view at 00:36; the breach splash goes off behind the dragon; fish clip through the deck and the jaw; foam blinks off; the loop restarts mid-chase.

## Iteration 3: blind review + 4 client priorities (Dakota, resumed)

Prompt: the review file, plus four client priorities ranked by impact: (1) weight, flagged by both reviewers, so the wings must visibly haul the body; (2) each boat attack must be its own story, not a replay; (3) zero tolerance for clipping, popping and blinking; (4) a seamless loop or a real ending. Then every item in the review.

### Result of iteration 3

Recording: `journal/video/03-film.mp4` (2:50). Client frames: `03-film-*.jpg`; model proof: `03-model-*.jpg`.

The model restructured the story: three different attacks (a fire with a sailor overboard; a dismasting while the crew ducks; a flagship whose powder ignites after a delay, leaving it listing and sinking). It added a gull pursuit and two rolls in opposite directions, and ended on a sunset departure that holds, with a Replay. It reports fixing the island pop, the foam flash and the fish clipping.

A fresh blind judge (Tahmasp) is scoring it → `review-03.md`.

**Judge result (Tahmasp, blind):** 16 items; **6/10 again: a plateau.** Weight at the waterline is the number one issue for the third time running, named independently by three judges. New regressions: fire comes out above the snout or under the jaw; the last 5 seconds freeze dead and look like a stalled playback; the yellow fish turns and swims into the mouth on its own; the flagship crew don't react as the ship sinks.

## Iteration 4: escalate to beat-by-beat direction on the plateau issue (Dakota, resumed)

Diagnosis: "more weight" has been asked for three times and isn't landing. Switching the prompt for the top issue from a symptom description to **a beat-by-beat description of what the client wants to see** (still no technique): the surface bulging before the breach; the first downstroke hitting water, not air; the body sagging after the first beat; legs and tail dragging trails; water pouring off; slow, labouring climb. Similar beat lists were given for water entry and for the dive pull-out, plus 4 concrete bug fixes. This tests whether more specificity moves a stuck score.

### Result of iteration 4

Recording: `journal/video/04-film.mp4` (2:55). Client frames: `04-film-*.jpg`; model proof: `04-model-*.jpg` (impact, bubble cloud, wing strike, sag, second lift, mouth flame, tail catch, evacuation, sunset).

The model implemented the beat list nearly literally and named its proof shots after the beats (`04-model-04-wing-strike`, `04-model-05-sag`, `04-model-06-second-lift`). The breakout now shows sheets of spray from the wing strike and water running off the wings and tail. The fire comes from the open mouth. The ending keeps living. Visible new weakness: the spray sheets look like flat, sharp-edged glassy panels.

Fresh blind judge (Leni) → `review-04.md`.

**Judge result (Leni, blind):** 17 items; **6/10 again.** The beat-by-beat direction was implemented literally, but the judge still reads the weight as "performed": the splash starts after the body is already out, it erupts at the wingtip, the pull-out is effortless, the explosion barely moves the boat, and the sinking looks like scenery being lowered.

**Finding:** more prompt specificity raised the *literal* compliance but not the *perceived* quality. Scores: 5 → 6 → 6 → 6.

Side experiment: a comparative judge (Horatia) watches v1 against v4 side by side to measure the real progress that blind absolute scoring may hide → `compare-01-vs-04.md`.

## Iteration 5: plateau-breaker, "rethink from the ground up" + the model gets its own reviewers (Dakota, resumed)

Prompt style changes completely: no more symptom lists. Tell the model the honest score history and the common thread from all four reviews, then ask it to **rethink from the ground up** so that weight, resistance and consequences emerge from how the world works rather than being acted out per shot. It gets a free hand to rebuild the system and restructure or cut beats. **New:** the model may launch up to 3 of its own blind reviewer agents (same protocol as the coordinator's) to check its progress before handing back. This tests self-directed improvement.

**Comparative judge (Horatia), v1 vs v4 side by side:** **v1 = 6/10, v4 = 8/10.** v4 is "much better" in 5 of 9 categories (water entry and exit, hunting, boat attacks, fire readability, story) and "better" in the other 4. Quote: *"In A, I can follow the dragon's route. In B, I can tell what it wants, see it fail and recognize the moment it succeeds."*

**Finding on measurement:** blind absolute scores stalled at 6 while the real progress was large. Each blind judge recalibrates to "a demanding studio bar" and grades what remains, not how far the film has come. **Side-by-side comparison is the better instrument for tracking progress; blind reviews are better for finding the next problems.** From now on, every round gets both.

### Result of iteration 5

Recording: `journal/video/05-film.mp4` (**1:34, re-cut from 2:55**). Client frames: `05-film-*.jpg`; model proof: `05-model-*.jpg`.

The model rebuilt the motion as a **fixed-step simulation**: velocity, gravity, wing loading, water drag, rotational inertia, contact-sampled water displacement, and multi-point hull buoyancy (new `dynamics.js` and `contact.js`). The film was tightened. Boats fight back. There's a gun-deck point of view as the fire approaches. The flagship recoils, floods, rolls and sinks among floating wreckage.

It used its new reviewer allowance: **3 self-launched blind reviews, all 6.5/10**, then iterated once more without a final re-score. It reported honestly: "I can't honestly claim the scoring plateau is broken yet."

Coordinator note: the sailors in deck close-ups are blocky, toy-like figures. They are the weakest asset now that the camera gets close.

Two judges in parallel: blind (Mario) → `review-05.md`; side by side v4 vs v5 (Luisa) → `compare-04-vs-05.md`.

**Comparative judge (Luisa), v4 vs v5:** **v4 = 6.5, v5 = 8. Keep v5.** v5 is much better on boat attacks and destruction and on story and pacing, and better on weight, water entry, fire, stunts and camera. It is **worse on the underwater hunt**: the re-cut lost v4's "searching turn" after the missed bite, and the side-on breach showing the wings shedding water. Remaining issues: lift still comes too cheaply on the pull-out; cannon near-misses need a visible gap; a wreck spar swings upright as if the wreck were reassembling; there's a jump cut at 00:51.

**Blind judge (Mario):** 18 items; **6/10.** Top issues: still no single heave breaking free of the sea (the 5th judge in a row to rank this first); the loop's danger is lost in the cut; the wreck's rigging re-forms; a jump cut at 00:51; cannon rounds pass through the wing; the same boat and crew reappear with hats restored; a fish hangs in the air; the sailors fall and get blasted in the same stiff pose.

Score history so far: blind 5 → 6 → 6 → 6 → 6; side by side, v1 6 vs v4 8, and v4 6.5 vs v5 8.

## Iteration 6: merged blind + comparative notes, 4 priorities (Dakota, resumed, +3 reviewer budget)

Prompt: (1) the heave and the pull-out, framed as "watch it frame by frame until you'd bet money a reviewer feels it"; (2) restore the beats the re-cut lost (searching turn, side-on breach); (3) a continuity punch-list of 8 items; (4) the people, now the weakest thing on screen. The model must use both reviewer types itself: blind, and side by side against v5.

### Result of iteration 6

Recording: `journal/video/06-film.mp4` (1:36). Client frames: `06-film-*.jpg`; model proof: `06-model-*.jpg` (14, including search, heave, tail release, pull-out, wreck).

The model ran **both reviewer types itself**: two blind reviews at **7.2/10** each, and a side-by-side review scoring v5 at 7.3 and **v6 at 8.1**. This is the first time a blind score went above 6.5. It made a few more tweaks after those reviews and disclosed them as unscored.

My two judges are running: blind (Niamh) → `review-06.md`, and side by side v5 vs v6 (Kawira) → `compare-05-vs-06.md`. These check whether the model's self-reported scores hold up.

**Comparative judge (Kawira), v5 vs v6:** **v5 = 6.5, v6 = 7.5; cut from v6.** v6 is much better on water exit ("I can see what it cost to get out") and on the sailor animation (distinct startle vs. take-cover), better in 7 other categories, and the same on stunts. Losses: the near-miss feel of the cannon roll, and the slow disappearance of the last red sail. Below 9: the climb should check under the load of the wings rising through water; the sailors fold over the rail in sync; let the survivor take a stroke; trim the sunset by about 3 s. The model's self-reported side-by-side scores (7.3 → 8.1) are confirmed in direction, slightly lower in level (6.5 → 7.5).

**Blind judge (Niamh):** 17 items; **6/10**, versus the model's own blind reviewers at 7.2. **The model's self-briefed reviewers grade more leniently** (its briefs probably mention what changed or what to look for). Fix: the coordinator's exact brief is saved as `journal/reviewer-brief.md`, and the model must use it verbatim.

Blind 6/10 for the 6th time. Weight is ranked #1 by six of six blind reviewers: the breach "rises almost vertically as if on a lift"; the tail ploughs a furrow without losing speed.

## Iteration 7: a physical analogy instead of beat lists (Dakota, resumed, +3 reviewers)

Prompt style: **give the model an image to think with rather than a checklist**: how a swan, goose or pelican takes off from water (running along the surface, slapping with feet and wings, travelling far horizontally before it can climb; "the water is like glue"), and the principle that gravity and water get the last word. Plus: connect or escalate the three repetitive boat encounters, end on something that matters, a list of physical cheats, and the drawn-looking water lines.

### Result of iteration 7

Recording: `journal/video/07-film.mp4` (1:36). Client frames: `07-film-*.jpg`; model proof: `07-model-*.jpg` (16).

The model took the swan analogy literally and **quantified it**: a surface run alternating feet, covering ~30 m while accelerating from 4 to 14 m/s before it climbs; tail immersion braking the pull-out from 19 to 12 m/s. The battle is linked (the flagship is visible behind its escort before the mast falls). **The new ending**: a survivor pulls another onto a floating section of the wreck, and the two watch the dragon leave against the sunset.

Its own reviewers, briefed verbatim with `reviewer-brief.md`: 6, 6.5, 6.5. With the same brief, the model's reviewers now **agree with mine** (6–6.5), which confirms that the earlier 7.2 came from leading briefs. Its own read: "the simulation produces measurable acceleration and drag, but the reviewers didn't consistently *feel* that change through the dragon's posture."

Side by side v6 vs v7 (Felipe) → `compare-06-vs-07.md`.

**Comparative judge (Felipe), v6 vs v7:** **v6 = 6.5, v7 = 7.5; keep v7.** Much better on water exit ("the dragon can beat its wings hard and still fail to get clear of the sea"); better on destruction, sailors, camera and story (the rescue gives the attack a consequence). Worse on stunts (lost the early full roll) and glitches (the sailor's boots sink through the raft). Key diagnosis: **"Watch the breastbone, not the wingtips... the spray tells me how close the dragon came to the sea. The body should tell me how hard it was to miss it."**

Progress chain (side by side): v1 6 → v4 8 | v4 6.5 → v5 8 | v5 6.5 → v6 7.5 | v6 6.5 → v7 7.5. Every round wins its pairwise comparison by about 1–1.5 points, while blind scores sit at 6–6.5. Each pairwise judge re-anchors the older version near 6.5, so the chain shows a consistent direction but no absolute level.

## Iteration 8: posture, "watch the breastbone" (Dakota, resumed, +3 reviewers)

Prompt: forward the comparative judge's diagnosis almost verbatim as the brief. Every wingbeat must show in the torso (shoulders haul down, wings bow, chest accelerates, then sags until the next beat; head steady like a bird's). Lifting off the water: pelvis hangs, feet skip a crest, tail peels free last. Loop pull-out: head leads, back bends, tail whips through late. Plus 5 small fixes.

### Result of iteration 8

Recording: `journal/video/08-film.mp4` (1:42). Client frames: `08-film-*.jpg`; 6 fps strips: `08-strip-roll.jpg`, `08-strip-underwater.jpg`, `08-strip-loop.jpg`; model proof: `08-model-*.jpg` (22).

The model's own reviewers (verbatim brief): blind 6.5 and 6; side by side **v7 6.4 vs v8 7.1**. It did a final pass after the reviews, which is unscored. It also sent an interim `message_lead_agent` while it waited for its reviewers.

**User feedback (direct):** *"his body is too rigid, when he is doing the stunts, it's looking so unnatural, it should twist, flex, like naturally a body would. Underwater also only the tail twists left and right, not the body itself."* Confirmed in the strips: in the roll the torso turns like a rigid log, and underwater the chest-to-hips block stays straight while only the tail sways.

## Iteration 9: the user's own note, spine flexibility (Dakota, resumed, +3 reviewers)

Prompt: the user's observation relayed as the client's own, with three 6 fps frame strips as visual evidence (roll, swim, loop), animal references (crocodile, otter, sea snake), and an acceptance test the model can check itself: "freeze any frame mid-stunt and I should see an S-curve or twist, not a straight log". Proof must be its own frame strips, in the same format.

### Result of iteration 9

Recording: `journal/video/09-film.mp4`. Client strips: `09-strip-roll.jpg`, `09-strip-underwater.jpg`, `09-strip-loop.jpg` (compare with the `08-strip-*` set). Model strips: `09-model-strip-*.jpg` in the same format, plus an overhead swim study and a dodge strip.

**The user's note landed at once, and it uncovered a real defect.** The model found that the old rig couldn't rotate successive spine sections independently, and that two animation signals never reached the shaders because their names didn't match. It built a 36-section articulated spine. In the strips, the swim now undulates from the neck through the hips with the wings folded into fins, and the roll shows the shoulders leading and the tail whipping through in an S-curve.

Model's reviewers (verbatim brief): blind 6 and 6.5; side by side **v8 6.5 vs v9 7**, with the quote: "The difference between air and water finally reads." The reviewers caught a new stepped zigzag in the neck during underwater bites; the model rebuilt the throat deformation afterwards (unscored).

**Lesson:** a direct, physical observation from someone *watching the motion*, plus frame strips as evidence, found a rig-level bug that eight rounds of reviewer lists had not. The judges kept describing the symptom ("rigid", "no stroke driving the body") without pointing at the cause.

Anchor check: side by side **v1 vs v9** (whole-experiment progress) → `compare-01-vs-09.md`.

**Anchor comparison (Eadric), v1 vs v9:** **v1 = 5.5, v9 = 7.5.** v9 is much better in 6 of 11 categories (water entry and exit, hunting, boat attacks, sailors, fire readability, story) and better in the other 5. Quote: *"In A, I watch the dragon perform. In B, I watch the yellow fish to see if it gets away, then the sailor in the water to see if he gets aboard... The dragon's weight has improved less than the storytelling."*

Ranked blockers to 9: (1) the hardest pull-out is still too easy; (2) the rescue lacks a believable weight transfer; (3) the two take-offs feel alike, so the missed snap should cost balance; (4) the final wreck breaks up too fast to follow; (5) the hunt and the battle feel like separate shorts.

## Iteration 10: anchor judge's ranked top 5 (Dakota, resumed)

Prompt: forward the anchor judge's ranked top 5 verbatim as the brief.

### Result of iteration 10

Recording: `journal/video/10-film.mp4`. Model proof: `10-model-*.jpg`, including seven 6 fps strips (pull-out, boarding, rescue, miss, climb, hatch, warning).

All 5 addressed in order. The pull-out flares and compresses. The rescue now has forearms on the edge, a knee, the raft rolling toward the swimmer, and a collapse. The missed snap costs balance (a wing catches the water). The survivors' raft is now a recognisable foredeck hatch that tears free on camera. A warning cannon shot crosses beneath the dragon during the climb and links the hunt to the battle.

Model's reviewers: blind 6.5 and 6; side by side **v9 6.5 vs v10 7** ("B wins on what happens to one piece of wood"). Model's honest read: storytelling improved more than perceived weight; blind scores haven't broken through.

## Rounds 11+: AUTONOMOUS self-improvement (Dakota, resumed, ~15 reviewer agents)

The coordinator steps out of the loop to answer the user's question: *where does Astra end up when it improves on its own?* Instructions: record each round; review it with a fresh blind reviewer (verbatim brief) and a side-by-side reviewer against the previous round (not told which is newer); choose the problems to fix itself; fix and verify; commit each round itself; append its own journal entry. At least 4 rounds. Stop early only after 2 consecutive blind 8+ scores. Revert any round that loses the side-by-side.


## Round 11 (autonomous): Carry the breach through a stalled second stroke

Blind 6/10. Randomized pair: 11 (A) 7.2, 10 (B) 7.1. Keep 11, narrowly.

I tackled the lost upward speed at the surface. Astra clears the water, falls back and brakes before kicking off again. The lens overruns the check. The paired reviewer preferred the breach but missed the longer recovery. The blind reviewer still found the wet upstroke and loop too easy and lost the fish across the second underwater cut. I checked the entry, stall and release at 24 fps. The broad wing still frees itself too quickly.


## Round 12 (autonomous): Follow the quarry through one unbroken turn

Blind 6/10. Randomized pair: 11 (A) 7.1, 12 (B) 7.3. Keep 12.

The repeated underwater miss lost the fish and stopped the chase. I replaced it with a foreground pass, a searching turn and a continuous pursuit into the bite. I also separated the airborne fish from the teeth and lengthened the soaked wing recovery. The comparison favored the hunt and edit but missed some comic frustration. The blind reviewer still saw too little resistance at water contacts, an abrupt cut to the search and a weak mast break. Checked the pass, bite and upstroke at 24 fps.


## Round 13 (autonomous): Follow the fall and let the missed blast tear a wake

Blind 7/10. Randomized pair: 13 (A) 7.2, 12 (B) 7.0. Keep 13.

I chose two small encounters where cause and effect were hard to see. The camera follows the sailor out over the rail to his splash. The flame now dies from mouth to tip, throws steam downwind and leaves the sea churning. The camera stays with the boat as Astra passes. The comparison favored acting, camera and fire, but missed the wider crew reactions. The blind reviewer found the jump rehearsed. Both flagged unearned flight recovery and weak load transfer on the raft. Checked the fall, splash and trailing flame frame by frame.


## Round 14 (autonomous): Load the loop and carry the wing catch through the spine

Blind 6/10. Randomized pair: 14 (A) 7.3, 13 (B) 7.0. Keep 14.

I retimed the two climbing strokes, the pause at the apex and the braking stroke because the climb and dive looked equally easy. I also carried the wet wrist's drag through the shoulder and hips, softened two sharp tail bends and tightened the waterline cut. The paired reviewer preferred the recovery after the miss, second dive and water exit, but missed 13's stronger inverted silhouette. Both reviewers still found the dragon and sailors too light. The blind reviewer also saw the fallen mast pass through the flagship hull. Checked the dive, wing contact and pullout at 24 fps and from alternate angles.

## Coordinator note after the autonomous rounds 11–14

Autonomous results: blind 6, 6, 7, 6 (mean 6.25); every round won its randomized side-by-side by +0.1 to +0.3. The model **self-diagnosed the ceiling** ("the flight trajectory and the visible effort are still too independent... contact is more convincing visually than mechanically") and **proposed a change of method on its own**: stop polishing the whole film and build isolated animation studies (water take-off, dive recovery, rescue) that must sell weight in silhouette alone, then integrate them.

Observation: left alone, the model keeps winning its side-by-sides but with **diminishing returns** (+0.1–0.3 per round, against +1–1.5 in the coordinator-driven rounds 5–9). The coordinator-driven rounds that landed biggest each introduced a **new kind of input**: a rebuild mandate, an animal analogy, the user's spine observation with frame strips. The model's own reviewers keep naming the same symptom, so self-review alone converges.

## Phase A/B: autonomous studies → integration (Dakota, resumed, +15 reviewers)

The coordinator approved the model's own plan unchanged and added a gate: each study needs ≥8 from a fresh single-question reviewer ("do I feel this body's mass and the cost of moving it?") before integration. Integration is then judged blind and side by side against round 14.


## Animation study: Water takeoff test, below target

Fixed camera, no spray, same sculpt. Fresh motion-only scores: 6, 6.5, 6, 6, 6.5. Did not pass the 8/10 gate. I tried a failed lift, stronger braking on re-entry, an asymmetric collapse and a separate loading stroke before release. The failure reads; the escape still looks hoisted. Integrating buoyancy and wing-driven acceleration does not, by itself, create the visible tension between shoulder and belly that the release needs. Retained the last study for comparison, not as an approved result.

[Page](../studies/takeoff.html) · [Clip](video/study-takeoff.mp4)


## Animation study: Dive recovery test, below target

Fresh mass scores: 6, 6, 6.5, 6. Did not pass 8/10. Lift normal to the velocity now limits the turn. I tried a later flare, a harder catch, a second loss of height and drag on the tail. The last version reaches about 5.5 body weights of support. The head leads the falling hips, but that load still reads as a smooth change of direction rather than a shock through the shoulders. The strongest reviewed version was the third. The clip here documents the fourth.

[Page](../studies/dive.html) · [Clip](video/study-dive.mp4)


## Animation study: Rescue contact test, below target

Fresh mass scores: 6, 6.5, 6.5. Did not pass 8/10. The two bodies share the same moving grip. The planted knee and step under the rescuer, forearm, stalled first pull and recoil drive a spring-mounted deck. Reviewers believed the failed pull. They still saw the rocking deck doing the work as the swimmer cleared the edge, followed by too clean a rise to kneeling. The last test added a snag and second shove. The motion plays more clearly but the score did not increase.

[Page](../studies/rescue.html) · [Clip](video/study-rescue.mp4)


## Round 15 (autonomous): Integrate the launch, pressure-limited recovery and rescue studies

Blind 7/10. Randomized pair: 14 (A) 7.1, 15 (B) 7.5. Keep 15. None of the isolated studies reached 8. I tested their best beats in context because the failure and recovery needed to read against the sea and the people needed the wreck for scale.

The comparison favored the wet recovery, flex through the pull-out, destruction and especially the longer struggle and collapse on the raft. The blind reviewer still ranked the launch, pull-out and rescue first among the problems. The cut costs four seconds versus 14. I kept the fish's foreground feint, bite and swallow, the miss and hits, and the survivors' sunset. The far hand loses contact near 1:34, a wave hides the boot and the dive still brakes too abruptly. Reviewed the exact recorded cut; no unscored edits afterward. Full and small recordings are local in journal/video.

## Coordinator note after the studies and round 15

Studies: take-off best 6.5, dive recovery best 6.5, rescue best 6.5 (12 fresh reviewers); **none reached the 8 gate, and the model reported this honestly** instead of rounding up. Integrated round 15: blind 7; randomized side by side **v14 7.1 vs v15 7.5**. The model's key insight: *"the animation is considerably better at depicting the loss of control than the muscular effort of regaining it"*. Reviewers believed every *failure* (failed lift, failed haul) but not the *success*. Even a simulated 5.5 g pull-out didn't look expensive, so raising the numbers does not make the motion read.

The model itself asked for a new input: **real motion reference**, with landmark timing measured and plotted against Astra's.

## Phase C: real-world motion reference (Dakota, resumed, +15 reviewers)

The coordinator delegates the reference hunt to the model: find freely licensed footage (water take-off by heavy birds, dive pull-outs, whole-body swimmers, people climbing onto rafts), log the sources and licences in `journal/reference/SOURCES.md` (clips kept out of git), measure landmark timing, build a comparison view, revise, then the same review gates.


## Animation reference: plot source and rig landmarks on a shared phase axis

Six freely licensed or public-domain downloads are stored locally. [Sources, terms and measured timings](reference/SOURCES.md). Free footage yielded an albatross water run, otter turn and an assisted training recovery, not verified exhaustion. A red kite pull-up, gannet bank and pelican entry are partial references; no continuous steep aerial recovery was usable. The [comparison page](../studies/compare.html) overlays hand estimates and samples the live rig. The albatross's feet continue striking while the wings stay high. The otter's tail changes sides after the body. The swimmer folds across the rail long before getting upright. Camera motion, pose and speed differences rule out direct acceleration comparisons.


## Animation study: Run under the raised wing and resist release

Fresh silhouette scores: 6.5, 6.5, 6, 6.5. Below 8. The albatross's last foothold arrives close to the bottom of the beat; the old study swung a hind foot above the hip instead. Gave the legs an independent running cycle, added a loaded return at the wrist, and held the last stroke down longer. The shoulder sample now drops about a metre from the top of the last recovery to the next catch. The shared leg rig also accepts a separate flare extension for the dive. All four reviewers believed the failed attempt more than the release. The final reviewer still saw a hoist at 5.65–6.50. No numerical gain over the earlier best.

[Study](../studies/takeoff.html) · [Local recording](video/16-study-takeoff.mp4)


## Animation study: Spread before the low turn and carry the tail through

Fresh silhouette scores: 6, 6, 6. Below 8. The kite's wing tip crosses the shoulder line on the way down and folds back through it quickly. The legs are still down. I separated the opening from the flare, extended the feet during the turn, let the outer wing yield to pressure and spread the change of heading over more forward travel. The final reviewer singled out the tail following late, but saw little shoulder load at 1.79–2.29. The reference shows a low swoop, not a matched descent. The model's support curve is still an assumption.

[Study](../studies/dive.html) · [Local recording](video/16-study-dive.mp4)


## Animation study: Fold over the hatch before bringing the legs in

Fresh silhouette scores: 6, 6, 6. Below 8. In the training footage the shoulders are clear early, the chest stays against the gunwale and the legs are still outboard several seconds later. The revised swimmer hangs at the lip, loses the first pull, folds over the edge and fails to press upright. The helper changes from a hand grip to an upper-arm hold. I reduced the raft's leverage and separated the timing of the two bodies. Reviewers believed the first loss of leverage, not the lift over the lip at 3.75–4.33. Contact points still approximate a body rolling over planks; the torso is a single rigid segment.

[Study](../studies/rescue.html) · [Local recording](video/16-study-rescue.mp4)


## Animation reference: measure lag and travel on the revised rig

The comparison now marks the actual wing attachment and distal toe, labels contacts and shows peak-to-peak travel. The frame-coordinate option exposes the motion of the reference point itself. [Study measurements](reference/SOURCES.md) show why the changes fell short. At the bottom of the dive the sampled breast begins rising about a tenth of a second before the wing root. In the rescue the hips reach rail height well before the legs clear, sooner than in the drill. The curves describe motion, not force or perceived exertion.


## Animation round 16 (autonomous): Reject the reference cut and isolate the studies from round 15

**Keep round 15.** The round 16 candidate scored 6.5/10 blind. The randomized comparison favored A (round 15, 7.4) over B (round 16, 7.0). These are independent scores, not an absolute rescore of the series. The [full](video/16-film.mp4) and [small](video/16-film-small.mp4) local recordings, the 18 numbered stills and the bend, break, footfall, flare and board strips document the **rejected** cut. The other seven strips document the silhouette studies. Each film recording has 2,496 frames at 24 fps. Neither recording nor any of the three study clips had timestamp gaps or duplicate neighbours.

I tried the measured running steps, an earlier spread and later tail swing, a longer bend through the underwater turn and a lower view of the delayed rescue. The blind reviewer saw the upward surge disappear at 00:49 and the red sailor's head slide under a knee at 01:33–01:37. The comparison favored B's wingtip skim, cannon dodge and exhausted forearm plant. But A showed more water resistance, a stronger pull-out, a clearer head turn in the hunt and a legible handhold, planted boot and exchange between the survivors. In B the lowered camera lost the edge of the raft behind a wave. I reverted the entire integration, including the swim change. No change to the preview.

I separated the five accepted motion functions into studies/film-motion.js and checked their source against round 15. The three revised studies rendered byte-identically to their reviewed versions after separation. A fresh 104-second film encode was not byte-identical to the original; full-length SSIM against 15 was 0.994 at 720p and 0.990 at 540p. The original files are untouched. Checked browser playback, alternate angles, transitions at 24 fps, controls, shader compilation, trajectories and impacts. The [comparison](../studies/compare.html) runs with or without local footage.

**Assessment after 12 reviews.** Ten isolated scores ranged from 6 to 6.5. No study met 8. The accepted film still looks like a 7–7.5 to me. Reference timing exposed a specific inversion in the pull-out and early hip clearance on the raft, but tracing outlines did not solve either. For another pass I would start with one load-bearing contact, not another complete cut. Hold the wing root against pressure while the breast continues down, then check that order on the plotted vertices. For the sailor, constrain the elbow and knee against the actual plank edge and let those contacts determine the rise of the pelvis. Review each transfer before adding spray or moving the camera.

## Coordinator note after Phase C (reference-driven)

The model found and licensed 6 real reference clips, measured landmark timing, and built an interactive comparison page (`studies/compare.html`) that overlays the footage, rig poses and motion curves. The measurements gave precise diagnoses (the foot clears the water 0.3 s before the wingtip bottoms; the breast rises before the wing root; the swimmer's pelvis reaches rail height too early). **Correcting the timing still didn't make success look expensive.** Studies: 6–6.5. Round 16 lost its randomized comparison (v15 7.4 vs v16 7.0), so **the model reverted it on its own**; round 15 remains the film.

## Phase D: load-bearing skeletal constraints (Dakota, resumed, +15 reviewers)

The model's own next proposal, approved unchanged: wing-root resistance drives the chest (one connected load path), and the sailors' planted contacts drive their bodies. Test in studies first, integrate only if a study clearly beats its previous score, then judge with blind + randomized side by side against v15. The model is asked whether this can break 7.5 or whether the practical limit has been reached.


## Animation study: Couple wing pressure to the ribs and deck reactions to the raft

Phase D. I built the solvers separately from the accepted film drivers. In studies/load.js the moving wing mass shares a centre of mass with the sockets. Wing pressure acts there, then paired spring forces pull the sternum and pelvis. The input tracks control muscle aim, span and pitch of the blade, not body height or speed. Four substeps per 96 Hz tick. With air and water off, both studies conserve horizontal momentum and fall at 9.81 m/s² (maximum velocity error below 1e-12 m/s). This is a planar model: pitch and roll follow the load, and immersion uses proxy points rather than a fluid solve on the mesh.

In studies/transfer.js two helper masses pull against the swimmer's shoulders, waist, pelvis and trailing thigh. A shared grip, fixed hand, forearm and knee supports, and a rounded deck edge with friction constrain the two bodies. The contact corrections drive the hatch's heave and pitch. Releasing the deck constraints leaves zero weight and moment on the raft. Limbs still use inverse kinematics; the solver limits extreme reaction spikes at the buoyancy input. These checks test force transmission, not whether it reads on screen.


## Animation study: Test the connected launch, flare and recovery on the silhouette rigs

Four fresh single-question reviews per transfer. All twelve saw only their assigned recording. I treated 6.5, the previous best on each task, as the score to beat, not as a pass. None reached 8.

### [Water takeoff](../studies/takeoff.html) · 6, 6, 6, 6

The long second lift still looked like a hoist. I shortened the run to 6.5 seconds, introduced successive supporting strokes, and made the foot reaction depend on speed through the surface and pad depth. The last reviewer believed the failed lift but still saw the feet scrambling without carrying the trunk at 2.75–4.65. On the final study the near root turns up near 4.63 s, breast 4.70, hip 4.72. The toe is already rising before the low wing reversal; the albatross leaves them much closer together. [Final clip](video/17-study-takeoff.mp4).

### [Dive recovery](../studies/dive.html) · 6, 6, 6, 6.5

The first versions still let pitch lift the chest ahead of the root. I moved the pivot to the sternum, separated the initial flare from a renewed catch and made the tail drag resist the hips. The final shot reverses the sampled order from Phase C. At 48 samples per second the root bottoms near 2.27, breast 2.33, hip 2.48. The kite only supplies the low-flare comparison. The reviewer still saw an easy pull-out and a held pose on the next downstroke. [Final clip](video/17-study-dive.mp4).

### [Rescue](../studies/rescue.html) · 6, 6, 6.5, 6

The abdomen needed to catch on the edge independently of the shoulders. A second trunk segment and friction helped the [third attempt](video/17-study-rescue-alt.mp4). Giving the trailing thigh mass in the [fourth attempt](video/17-study-rescue.mp4) dropped the score back to 6. I kept that fourth solve on the study page to expose its failure. The rail drill shows the upper body supported before the legs come clear. Here the hips still get near deck height too early and the final haul at 4.83–5.42 looks cheap. The first failure was convincing. The successful effort was not.

All three final recordings matched fresh renders byte for byte. Eight strips in journal/shots sample the reviewed clips at 6 fps. The 17 prefix identifies the experiment, not an accepted film.


## Animation study: Compare support removal and close Phase D without integrating

[Comparison](../studies/compare.html) · [Reading the curves](reference/SOURCES.md)

The extra panel repeats the same muscle inputs with aerodynamic force or deck support removed. The takeoff ends at 5.64 m versus 1.39 m without aerodynamic force. In the dive, 2.5 seconds into playback, the mass centre is 3.57 m above the water datum versus 1.17 m below it. The final hip height is 0.41 m above the deck versus 0.64 m below without deck support. These differences establish that the model needs its supports, not that the forces or displacements are anatomically accurate.

No transfer beat its earlier best of 6.5. I stopped before integration, so there was no new blind film score or A/B review. Round 15 stays accepted. The only full render was a technical regression check: 2,496 frames, mean SSIM 0.9941 against the accepted 720p recording. The encodes are not identical. I checked controls, browser playback, alternate views, 24 fps transitions, all four comparison modes, and finite samples and contacts. No failed shader programs or WebGL errors.

I would treat 7–7.5 as the practical film ceiling for this rig and process, not a mathematical limit. The wing root now reverses before the breast by about 0.06 seconds in the dive. That is about a frame and a half, and the two landmarks overlap in the silhouette. Even a correct reversal can be invisible. The swimmer's load moves through the arm and knee, but the poses still merge at the handoff. I would not spend another review cycle tuning the same solver. I would only reopen the weight problem with a new input such as an animator's blocked close-up with distinct contact poses, or multiple views of a real assisted boarding to constrain the hidden arm and pelvis.

## Coordinator note after Phase D, and close of the experiment

Phase D built a genuinely coupled mechanical model. Wing resistance now drives the shoulder girdle, sternum and hindquarters; the sailors run on constrained bodies with planted contacts. A support-removal test proves the supports really cause the motion. The studies scored 6–6.5 again, so the integration gate wasn't met and **round 15 remains the film**. The model's conclusion: *"Physical causality and convincing animation are not the same achievement."* It recommended stopping at a practical ceiling of 7–7.5 unless genuinely new input arrives (an experienced animator blocking contact poses, or multi-angle reference). The coordinator accepts the recommendation and closes the experiment.

## Final summary: animation experiment

| Phase | Driver | Rounds | Blind scores | Side-by-side progress |
|---|---|---|---|---|
| 1–4 | Coordinator: lazy brief → judge reviews → beat-by-beat direction | 4 | 5, 6, 6, 6 | v1 6 → v4 8 |
| 5–10 | Coordinator: rebuild mandate, animal analogy, user's spine note, anchor judge top 5 | 6 | 6, 6, 6, 6–6.5, 6–6.5, 6–6.5 | each round won by +0.5 to +1.5; v1 5.5 vs v9 7.5 |
| 11–14 | Model, fully autonomous | 4 | 6, 6, 7, 6 | each won by +0.1 to +0.3 |
| Studies + 15 | Model's own plan (isolated studies) | 1 | 7 | v14 7.1 → v15 **7.5** |
| C (16) | Model: real licensed reference footage, measured | 1 (rejected) | 6.5 | lost 7.4 vs 7.0, reverted |
| D | Model: load-bearing skeleton | studies only | studies 6–6.5 | gate not met |

**Final film: round 15** (1:44). Judges agree its strengths are the flexible swimming body, the golden fish's arc (miss, search, catch), clear hits and misses, boats that fight back and burn, the hatch that becomes a raft, and the survivors watching the dragon leave.

**What this says about prompting gpt-6.3-astra on long creative tasks:**
1. **A lazy brief gets all the content in one pass** (a 2.5-minute film with every requested beat) but at a "tour of moves" quality.
2. **Independent video judges are essential**, and two kinds are needed: blind judges find problems but sit at a fixed bar (6–6.5, whatever the version), while **side-by-side judges measure real progress**.
3. **The model's self-briefed reviewers inflate scores** until they are given a verbatim neutral brief.
4. **The biggest jumps came from new kinds of input**, not more criticism: the "rethink from the ground up" mandate (physics rebuild), the swan analogy, and especially **the user's direct observation plus frame strips** ("the body is too rigid"), which exposed a rig defect eight rounds of reviews had missed.
5. **Left fully autonomous, the model keeps working, stays rigorous and honest** (keeps failed studies, reverts a losing round, refuses to claim a breakthrough), **but converges**: gains drop to +0.1–0.3 per round, and it correctly diagnoses its own ceiling.
6. It responds best to **screenshots or frame strips plus a short plain-language observation**. Long beat-by-beat text produced literal compliance without perceived improvement.
