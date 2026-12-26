# Simulated drop test

**For starts up to 12 mm off centre, the foot recovered all 432 misplaced drops on two smoother surfaces. It recovered only 65 of 216 on a grippier one.** These are computer results with assumed friction. Nobody has printed or dropped these parts yet.

## What landed

The simulator set a vertical release gap of 3 mm using the bottom of each object and the surface mesh. Two seconds later, the base had to be within 5 mm of the centre for the towel kit or 2 mm for the handle. It also had to lean at most 3 degrees and move no more than 0.05 mm over the last tenth of a second. This counts a centred object even if it wedges above the floor.

| Object and surface | Friction 0.2 and 0.3 | Friction 0.45 | Starts included |
|---|---:|---:|---|
| Three cylinders on a shared foot, main dish | 576 / 576 | 137 / 288 | 0, 4, 8, 12 mm |
| Same three on a shared foot, flat floor | 280 / 576 | 136 / 288 | 0, 4, 8, 12 mm |
| Same three cylinders, attachment 3 mm off centre, main dish | 575 / 576 | 164 / 288 | 0, 4, 8, 12 mm |
| Bare cylinder, 25 mm wide, small dish | 192 / 192 | 51 / 96 | 0, 4, 8, 12 mm |
| Bare cylinder, 40 mm wide, main dish | 192 / 192 | 52 / 96 | 0, 4, 8, 12 mm |
| Both bare cylinders, flat floor | 192 / 384 | 92 / 192 | 0, 4, 8, 12 mm |
| Tall cylinder (25 × 40 mm, outside limits), shared foot, main dish | 192 / 192 | 56 / 96 | 0, 4, 8, 12 mm |
| Handle stand carrying a box, handle dish | 288 / 288 | 101 / 144 | 0, 5, 10 mm |
| Same stand, flat floor | 66 / 288 | 40 / 144 | 0, 5, 10 mm |

For the shared foot, 144 of the 576 lower-friction drops started in the centre. The other 432 started off centre. All 432 landed in the dish, compared with 136 of the same 432 starts on the flat floor. The ball finished within 1.58 mm of the target in all 576. The stand had 96 centred starts and 192 off-centre starts. Of those 192, all landed in the dish and only two landed on the flat floor.

## Does the foot help?

**Both bare cylinders matched the foot under the 5 mm landing rule.** With friction 0.2 and 0.3, each version passed all 384 releases across the two sizes. The dish alone may position a round object well enough for a forgiving grip.

The [design rule](../docs/the-rule.md) also suggests a tighter 2 mm target. We counted bases with a final distance of 2.00 mm or less in the published rows, which are rounded to hundredths of a millimetre. This comparison is descriptive. It does not change the original landing rule.

| Cylinder | Bare, within 2 mm | On a foot, within 2 mm |
|---|---:|---:|
| 25 × 25 mm | 60 / 192 | 192 / 192 |
| 40 × 20 mm | 104 / 192 | 192 / 192 |

The 40 mm cylinder used the same main dish both ways. For the smaller cylinder we changed dishes as well as adding a foot and ball, so the difference cannot be assigned to the foot alone. Both comparisons cover placement. Only a real claw can tell us whether this extra precision matters to a pickup.

## Two ways to fail

**Too much grip.** At friction 0.45 the shared foot landed 72 times out of 72 from the centre, 60 of 72 from 4 mm, 5 of 72 from 8 mm and zero of 72 from 12 mm. All 151 failures were still moving at two seconds. Of those, 139 also leaned more than 3 degrees. The friction numbers are guesses. Try a smooth lining and record the material and any tape seams.

**A crooked attachment.** We moved the cylinder and ball 3 mm off the centre of the foot. Across the three sizes at the two lower friction settings, 575 of 576 bases passed. The ball finished more than 2 mm off target in 512 of 576 drops, reaching 4.59 mm. Check the ball as well as the foot.

## Why this dish

The first dish had a 25 mm floor and 35 degree sides. The original cylinders wore balls but had no foot. One was 25 mm wide and 40 mm tall, the other 45 mm wide and 20 mm tall. Both are outside today's limits.

At the two lower friction settings and up to 8 mm off centre, 56 of 96 met the landing rule. Sixteen of the 56 balanced above the floor. Of the 40 misses, 32 were leaning and eight had tipped past 30 degrees. Thirty of those 40 were still moving at two seconds.

Separate dishes fitted to the two sizes gave 96 of 96. We wanted one dish for many objects, so we tried a common 44 mm foot. We screened nine dishes with floors of 46, 48 or 50 mm and sides of 45, 50 or 55 degrees. Each landed at least 70 of the 72 quick drops using the three in-limit cylinders at 8 and 12 mm. Grip separated them in a further one-direction check.

| Dish | Friction 0.35, 12 mm off | Friction 0.4, 8 mm off |
|---|---:|---:|
| **46 mm floor, 50 degrees** | **8 / 9** | **5 / 9** |
| 46 mm floor, 45 degrees | 0 / 9 | 0 / 9 |
| 48 mm floor, 45 degrees | 0 / 9 | 1 / 9 |

## What the model misses

- The eight directions around a round dish are nearly copies. Centred releases repeat too. Counts describe the simulated cases. They cannot predict real odds.
- The model uses solid plastic masses and rounded edges. It simplifies grooves and holes, and leaves out straps and the thickness of putty. Real prints, dust and wear can change the motion.
- We used cylinders 20 × 12, 25 × 25 and 40 × 20 mm, width by height. Real objects can be lopsided. The bare comparison covers only the two larger diameters. The tall 25 × 40 mm cylinder is outside the design limits.

## Checking the model

On 48 plain slopes the largest movement below the predicted sliding angle was about 0.02 mm in one second. Above it the shortest slide was 52.86 mm.

The first check of the new dish wall failed. Two test blocks moved about 0.55 mm against a 0.50 mm limit. The check positioned the middle of each block just above the curved wall, leaving its corners inside the collision surface. After positioning the entire rounded block just clear of the wall, the largest movement in the sticking cases was 0.018 mm over 0.15 seconds. In the sliding cases, the shortest slide was 6.90 mm. We kept the original limits.

Only the diagnostic used this placement method. The actual drops use a separate 3 mm release calculation. A separate geometry check found no overlap at any of the 2,160 starting arrangements used at three friction settings. See the [check record](physics-checks.txt) and [reproduction steps](../parts/source/rerun.md). These checks cannot tell us how slippery a real print will be.

## Data and reproduction

- [Explore individual releases](https://arushis1212.github.io/robot-friendly/#lab) by object, initial miss and friction. The extra 16 mm towel and 15 and 20 mm handle releases are outside the range in the table.
- [Shared foot and comparison drops](simulated-shared-foot.csv) includes the final grid, the quick scan, the grip check and additional trials marked `support`. For the first row above, select `final` and `support`, use the three centred attachments in the main dish and exclude 16 mm starts.
- [Earlier drops](simulated-drop-test.csv) covers the handle, first towel dish and two fitted dishes. The old towel rows called `narrow` and `wide` include balls.
- [Recount the tables](../parts/source/test_results.py) with `python3 parts/source/test_results.py` from the repository root. [Run the model](../parts/source/drop_sim.py) with Blender. The [rerun guide](../parts/source/rerun.md) explains how to resume missing cases.
- The [animation script](../parts/source/make_animation.py) uses six fresh releases at friction 0.3, with a 25 × 25 mm cylinder placed 12 mm off centre at 0, 135 and 225 degrees. It plays the first 0.30 seconds at one-quarter speed and pauses between drops. These examples are separate from the tables.
