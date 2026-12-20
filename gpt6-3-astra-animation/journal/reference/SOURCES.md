# Motion references for Astra

The six WebMs beside this file are local, unmodified Commons downloads, including the specified Commons transcodes. They are committed with this file under their listed licences. Each title links to the attribution and licence record; the download links reproduce the exact versions used. No reference footage is composited into the film.

I marked visible silhouettes by hand on decoded frames. A wing root is a shoulder proxy, breast means the lower chest outline, and pelvis means the rear trunk above the leg. None is a joint recovered in 3D. Ambiguity from motion blur and occlusion is several pixels and about one sampling interval. The [comparison](../../studies/compare.html) uses the marked data even without the local WebMs. Times are playback times, indices zero-based. For the swimmer the shoulder and chest are inferred from the back of the jacket; the rail is a local datum. The human footage is an assisted drill, not a diagnosis of exhaustion. I found no reliable continuous steep plunge to airborne recovery shot in the free material reviewed, so the three bird observations are kept separate.

### How the comparison works

The [sample rows](../../studies/landmarks.js) are x,y pairs in each listed crop scaled to 320 pixels wide. Each interval is linear in playback time. By default the graph subtracts the wing root, rail or snout to reduce camera movement. Use frame coordinates to see the datum move too. Each line is scaled independently. The comparison shows isolated study time, not edited film time.

Dragon markers sample deformed vertices. The sailors use pose handles.

### Phase D: support test

The comparison page now uses the Phase D studies. The panel below the six landmarks covers the **whole study** in playback seconds at 24 fps. Its marker follows the selected sample, rounded to the nearest study frame. The top curves share a scale in metres. Teal shows the simulation and gold repeats the same controls with one support removed. The lower curves show simulated loads. BW means the weight of the dragon or of one sailor. These are model outputs, not forces measured from footage.

- Takeoff (3.93–6.31 s in the landmark panel) and dive (1.91–3.67 s): mass-weighted height relative to the water datum, with and without aerodynamic force. Water still acts. Violet shows the wing reaction normal to the modelled flight axis, including water. Blue shows the vertical component transmitted through the shoulder-to-sternum link.
- Rescue (2.68–6.27 s): swimmer's hip relative to the top plank with and without deck contacts. Violet is the estimated load on the deck and blue the pitch moment in BW·m. These are raw reactions before the buoyancy model limits individual spikes.
- The otter comparison is unchanged. The swim has no experimental support solver.

### Phase C: historical checks

These times refer to the earlier clips in journal/video/16-study-*.mp4, not the current studies. I checked them at 0.1 s intervals:

- Takeoff, 4.81–7.60 s. Wingtip high at about 5.41. Breast and hip bottom near 5.51. The sampled toe clears mean water level between 5.91 and 6.01, before the wingtip bottoms near 6.31. The delay is longer than in the bird. The wing root loses 1.21 m from 6.61 to 7.01 while the hip loses only 0.12 m.
- Dive, 1.67–3.23 s. Breast bottoms near 2.07 and wing root near 2.17. The hip levels near 2.27–2.47. The lowest foot and tip are near 2.57. The breast starts up before the root, the opposite of the intended shoulder-led arrest.
- Rescue, 2.82–6.02 s. Shoulders already clear, hips still about 27 cm below the edge at 2.82, close to level by 3.82. The helper's hand drops about 54 cm between 3.82 and 4.42 while changing grip. The pelvis comes up earlier relative to the chest than in the skiff footage.
- Swim, 11.78–13.37 s. The rig is viewed from overhead along its changing heading, the reference along the wall. A reversal is a change of side relative to the head, not a stop in world space.

## albatross.webm

[Laysan albatross takes off (54765778696).webm](https://commons.wikimedia.org/wiki/File:Laysan_albatross_takes_off_%2854765778696%29.webm) · [Download](https://upload.wikimedia.org/wikipedia/commons/a/a4/Laysan_albatross_takes_off_%2854765778696%29.webm)

Dan Rapp, USFWS Pacific, 2025. Public domain (USFWS, as marked by Commons).

**Water run.** Frames 454–524 of the original 30000/1001 fps WebM, stride 5. Filmed in slow motion by Dan Rapp; the camera pans and the real-time factor isn't specified. I measured relative phase, not metres per second. At 469 the wing is near its upper reversal, with one foot still striking the surface. The low forward swing at 479 is followed by a nearly vertical planting leg at 484; at 489 the wing is down and the foot is driving aft into the last splash. At 490 the foot is lifting free, and by 494 the toes are trailing. About 15–20 frames from the high wing to the loaded foot; last contact and lower wing reversal are almost simultaneous. The eye and breast stay within a much smaller vertical band than the foot. This is a run under a high wing, not successive vertical leaps.

## pelicans.webm

[Pelecanus occidentalis -Jamaica -fishing-8.ogv](https://commons.wikimedia.org/wiki/File:Pelecanus_occidentalis_-Jamaica_-fishing-8.ogv) · [Download](https://upload.wikimedia.org/wikipedia/commons/transcoded/a/af/Pelecanus_occidentalis_-Jamaica_-fishing-8.ogv/Pelecanus_occidentalis_-Jamaica_-fishing-8.ogv.480p.vp9.webm)

beltzner. [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/).

**Steep entry, not an air pull-out.** Follow the lower brown pelican that passes left of the floating dock in the 480p Commons transcode. At frame 83 the wings still span the body. By 87–89 they narrow around the diving body; bill meets water around 91–92, and the body disappears by 95. Roughly 8 frames from spread to strike and 3–4 more to submersion at 30000/1001 fps. Useful as the opposite of the flare, not evidence of surviving that dive in air. At this scale I did not assign joint positions.

## gannets.webm

[Northern gannets (Sula bassana) behind a boat.webm](https://commons.wikimedia.org/wiki/File:Northern_gannets_%28Sula_bassana%29_behind_a_boat.webm) · [Download](https://upload.wikimedia.org/wikipedia/commons/transcoded/0/01/Northern_gannets_%28Sula_bassana%29_behind_a_boat.webm/Northern_gannets_%28Sula_bassana%29_behind_a_boat.webm.480p.vp9.webm)

Tracy Rudzitis, 2015. [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).

**Banked aerial recovery.** In the 480p Commons transcode, follow the closest gannet in the foreground from 109.54 to 114.42 s. The low image-left wing moves back up to the body line around 111.4 s, banks down again near 112.2 and opens into a shallower bank by about 113.7. The neck stays extended. About 1.5 s of playback for that last correction, with no sudden symmetric flap. Moving boat and changing camera roll preclude a vertical acceleration measurement. This is not a vertical dive.

## kite.webm

[Bwlch Nant yr Arian, centre near Aberystwyth, Wales.webm](https://commons.wikimedia.org/wiki/File:Bwlch_Nant_yr_Arian%2C_centre_near_Aberystwyth%2C_Wales.webm) · [Download](https://upload.wikimedia.org/wikipedia/commons/4/44/Bwlch_Nant_yr_Arian%2C_centre_near_Aberystwyth%2C_Wales.webm)

Natural Resources Wales / Cyfoeth Naturiol Cymru. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

**Low swoop and flare.** Original 25 fps video, frames 794–820, stride 2. Follow the near red kite, not the passing wing at the top. The image-left tip sweeps from above the root through root height around 798–800, bottoms near 804–808, and is above the root again by 814. The talons stay below the breast throughout; the head stays almost level as the wrist and tip change direction. Roughly 0.40 s from frame 798 to the bottom and 0.16–0.24 s to fold back through the root line. The camera pans and the shot is already low; the field of view does not establish the preceding dive angle. Used for the comparison's recovery panel, with the gannet and pelican as additional checks, not as a matched steep dive.

## otter.webm

[Loutre nageant2.webm](https://commons.wikimedia.org/wiki/File:Loutre_nageant2.webm) · [Download](https://upload.wikimedia.org/wikipedia/commons/transcoded/a/a6/Loutre_nageant2.webm/Loutre_nageant2.webm.480p.vp9.webm)

Inocybe/Piero d'Houin, 2017. [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

**Swimming turn.** Eurasian otter, Commons 480p transcode at 30 fps, frames 325–380, stride 5. After subtracting the local wall slope (approximately −0.22 image y per x), the shoulder crosses the head's line between 330–335, mid-back around 340, pelvis between 345–350 and visible trailing tail between 350–355. Shoulder to tail delay roughly 15–25 frames. Hind foot only visible early. The wall and wake make this a more useful bend measurement than a speed estimate. Surface footage, not deep swimming.

## recovery.webm

[Man Overboard Prevention and Recovery.webm](https://commons.wikimedia.org/wiki/File:Man_Overboard_Prevention_and_Recovery.webm) · [Download](https://upload.wikimedia.org/wikipedia/commons/transcoded/7/77/Man_Overboard_Prevention_and_Recovery.webm/Man_Overboard_Prevention_and_Recovery.webm.240p.vp9.webm)

National Institute for Occupational Safety and Health, 2011. Public domain (US federal work, as marked by Commons).

**Assisted recovery.** NIOSH training, not a verified exhausted casualty. Commons 240p transcode, external skiff shot starting at 676.287 s, every eight frames at 30000/1001 fps. Hands are at the rail already. The swimmer's shoulder line rises past the rail in the first 0.27 s, while the yellow bib/hip line is still about 29 sampled pixels below it. The red coat folds over the rail near +1.6 s. The helper reaches lower and the legs kick up spray at +2.9–3.2 s. On the reverse angle, around 680.5–683.5 s, legs rotate over while the upper body stays folded against the side. A hand regrips the gunwale around 683 s. Upright recovery is later, near 686 s. The edit splits the views; no inference of uninterrupted timing across that cut.
