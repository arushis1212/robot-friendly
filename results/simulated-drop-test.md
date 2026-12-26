# Simulated drop test

**The foot recovered all 432 off-centre starts on two smoother surfaces. It recovered only 65 of 216 on a grippier one.** These are computer results with assumed friction. Nobody has printed or dropped these parts yet.

## What landed

The simulator released each object 3 mm above its first point of contact. Two seconds later, the base had to be within 5 mm of the centre for the towel kit or 2 mm for the handle. It also had to lean at most 3 degrees and move no more than 0.05 mm over the last tenth of a second. This counts a centred object even if it wedges above the floor.

| Object and surface | Friction 0.2 and 0.3 | Friction 0.45 | Starts included |
|---|---:|---:|---|
| Three cylinders on a shared foot, main dish | 576 / 576 | 137 / 288 | 0, 4, 8, 12 mm |
| Bare cylinder, 40 mm wide, main dish | 192 / 192 | 52 / 96 | 0, 4, 8, 12 mm |
| Handle stand carrying a box, handle dish | 288 / 288 | 101 / 144 | 0, 5, 10 mm |
| Same stand, flat floor | 66 / 288 | 40 / 144 | 0, 5, 10 mm |

For the shared foot, 144 of the 576 lower-friction drops started in the centre. The other 432 started off centre. The ball finished within 1.58 mm of the target in all 576. The stand had 96 centred starts and 192 off-centre starts. Of those 192, all landed in the dish and only two landed on the flat floor.

**The bare cylinder did just as well as the foot at lower friction.** The dish alone may be enough to position some wide objects. We still need to find out whether the claw can carry them. The simulation models release and settling only.

## Two ways to fail

**Too much grip.** At friction 0.45 the shared foot landed 72 times out of 72 from the centre, 60 of 72 from 4 mm, 5 of 72 from 8 mm and zero of 72 from 12 mm. The friction numbers are guesses. Try a smooth lining and record the material and any tape seams.

**A crooked attachment.** We mounted one 25 mm wide, 25 mm tall cylinder and its ball 3 mm off the centre of the foot. At friction 0.2 and 0.3, 191 of 192 bases passed, yet the ball finished more than 2 mm off target in 168 of 192 drops. The largest error at the ball was 4.56 mm. Check the ball as well as the foot.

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
- We used cylinders 20 × 12, 25 × 25 and 40 × 20 mm, width by height. Real objects can be lopsided. The full small-dish and flat-floor comparisons for this kit and the other misaligned sizes remain open.
- A separate slope check used 48 blocks. Below the predicted sliding angle they moved at most 0.02 mm in a second. Above it they slid at least 53 mm. This checks a basic behaviour of the model. It does not establish the friction of the real parts.

## Data and reproduction

- [Shared foot and comparison drops](simulated-shared-foot.csv) includes the final grid, the quick scan, the grip check and additional trials marked `support`. For the first row above, select `final` and `support`, use the three centred attachments in the main dish and exclude 16 mm starts.
- [Earlier drops](simulated-drop-test.csv) covers the handle, first towel dish and two fitted dishes. The old towel rows called `narrow` and `wide` include balls.
- [Recount the tables](../parts/source/test_results.py) with `python3 parts/source/test_results.py` from the repository root. [Run the model](../parts/source/drop_sim.py) with Blender. The [rerun guide](../parts/source/rerun.md) explains how to resume missing cases.
- The [animation script](../parts/source/make_animation.py) uses six fresh releases at friction 0.3, with a 25 × 25 mm cylinder placed 12 mm off centre at 0, 135 and 225 degrees. It plays the first 0.30 seconds at one-quarter speed and pauses between drops. These examples are separate from the tables.
