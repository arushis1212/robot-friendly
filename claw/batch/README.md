# Simulated claw trials

**These are deterministic software runs. We have no measurements or trials from a real claw.** Use the counts to compare these particular inputs. They do not estimate the odds of winning.

The [fixed plan](PLAN.md) defines the cases. Download [all 216 runs](all.csv) or open the three CSVs below. Each row in the files is one simulated attempt with its exact inputs and summary, including failures.

## One grip height for all 120 attempts

[Fixed comparison CSV](matched.csv) · Each set-up gets the same three cylinders and ten starting positions. Three starts per set-up are centred. The other 27 are 4, 8 or 12 mm away. Aim is 3 mm off at 0° for every run.

| Set-up | Lifted | Carried | Delivered | Delivered from off centre |
|---|---:|---:|---:|---:|
| A · Bare, flat | 0 / 30 | 0 / 30 | 0 / 30 | 0 / 27 |
| B · Bare, dish | 0 / 30 | 0 / 30 | 0 / 30 | 0 / 27 |
| C · Kit, flat | 30 / 30 | 30 / 30 | 30 / 30 | 27 / 27 |
| D · Kit, dish | 30 / 30 | 30 / 30 | 30 / 30 | 27 / 27 |

Deliveries by cylinder, including centred starts

| Diameter × height | A | B | C | D |
|---|---:|---:|---:|---:|
| 20 × 12 mm | 0 / 10 | 0 / 10 | 10 / 10 | 10 / 10 |
| 25 × 25 mm | 0 / 10 | 0 / 10 | 10 / 10 | 10 / 10 |
| 40 × 20 mm | 0 / 10 | 0 / 10 | 10 / 10 | 10 / 10 |

The same deliveries grouped by starting distance

| Starting miss | A | B | C | D |
|---|---:|---:|---:|---:|
| 0 mm | 0 / 3 | 0 / 3 | 3 / 3 | 3 / 3 |
| 4 mm | 0 / 9 | 0 / 9 | 9 / 9 | 9 / 9 |
| 8 mm | 0 / 9 | 0 / 9 | 9 / 9 | 9 / 9 |
| 12 mm | 0 / 9 | 0 / 9 | 9 / 9 | 9 / 9 |

The fingertip centres aim for 37 mm above the cabinet floor. That is above the tops of the upright bare cylinders on a level surface. The kit adds both a ball and a foot. Smaller bare objects also use a different dish.

For a closer look at the dish alone, compare C and D on the 27 off-centre starts. Just before the claw descended, the median distance from the ball centre to the target in the horizontal plane was **7.97 mm on the flat surface and 0.25 mm in the dish**. A difference in positioning need not change the number of deliveries.

## Give the bare cylinders their own grip heights

[Depth control CSV](bare-depth.csv) · We asked the claw to reach the middle of each bare cylinder. Each row compares the same 12 starts at two requested heights. A gain means only the changed version delivered. A loss means only the original did.

| Set-up | Fixed height | Mid-height | Gains | Losses |
|---|---:|---:|---:|---:|
| A · Flat | 0 / 12 | 9 / 12 | 9 | 0 |
| B · Dish | 0 / 12 | 0 / 12 | 0 | 0 |

The dish rim stopped 12 of 12 B descents early. The fingertip centres stopped at 25.2–28.6 mm above the cabinet floor in those runs.

## Change one setting at a time

[Sensitivity CSV](sensitivity.csv) · Every row uses the same nine D starts, with the foot, ball and main dish. The three cylinders each start centred and 8 or 12 mm off on the diagonal. The original counts reuse the corresponding fixed runs. The target and chute centres are 180 mm apart. The 3 mm aim error puts the claw closer to the chute, so it travels 177 mm. Changing travel time changes both speed and acceleration.

| Input | Change | Original deliveries | Changed deliveries | Gains | Losses |
|---|---:|---:|---:|---:|---:|
| Force per actuator (N) | 0.22 → 0.11 | 9 / 9 | 8 / 9 | 0 | 1 |
| Force per actuator (N) | 0.22 → 0.44 | 9 / 9 | 9 / 9 | 0 | 0 |
| Grip friction | 0.35 → 0.15 | 9 / 9 | 9 / 9 | 0 | 0 |
| Grip friction | 0.35 → 0.6 | 9 / 9 | 9 / 9 | 0 | 0 |
| Fingertip height (mm) | 37 → 31 | 9 / 9 | 9 / 9 | 0 | 0 |
| Fingertip height (mm) | 37 → 43 | 9 / 9 | 6 / 9 | 0 | 3 |
| Travel time (s) | 0.85 → 0.5 | 9 / 9 | 9 / 9 | 0 | 0 |
| Travel time (s) | 0.85 → 1.2 | 9 / 9 | 9 / 9 | 0 | 0 |

## Read the CSVs

The [model](../physics.js) counts a **lift** when the base centre rises at least 10 mm during lifting and the bottom clears 25 mm above the floor. A **carry** requires a lift, that same clearance at opening and a centre of mass less than 45 mm horizontally from the claw. A **delivery** is measured separately. The entire assembly must pass below the floor through the chute, with its centre of mass inside the opening.

- `reference` gives the original case ID for a changed setting. Distances are in mm, angles in degrees and times in seconds. `mass` and `totalMass` are the bare and assembled masses in grams.
- `depth` is the requested fingertip height and `stop` the actual height reached. `rim` and `blocked` flag descent interrupted by the surface or the object respectively.
- `settledError` and `ballError` measure horizontal distance from the target to the base and ball centres after one second. Bare objects have no ball. `peakLift` is the greatest base rise during lift and carry. `releaseError` measures the base centre’s horizontal distance from the chute centre just before opening for a carry. `clearedAt` records the delivery time. Blanks mean the quantity did not apply.
- `force` limits each radial actuator. `peakForce` is the largest sum of normal contact forces across the jaws, including impacts. It reached 3.24 N across these runs. `maxContact` counts the most fingers pressing at once.
- `maxOverlap` tracks the deepest overlap between simulated contact surfaces. The largest was 0.216 mm in `20x12-12-45-C`. It measures a numerical approximation in the simulation.

## Reproduce the tables

From this folder, run `node --test` to check the plan and reporting logic. Run `node run.js` to simulate every case and print the report. Add `--write` to replace this page and its four CSVs. No packages are needed.

Keep these files separate from real game scores.
