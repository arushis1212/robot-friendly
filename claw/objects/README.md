# Four household objects in a virtual claw

**These are simulations with assumed shapes, masses and friction.** The [fixed plan](PLAN.md) gives each object four starts, centred and 4, 8 or 12 mm away along one diagonal. Each start gets seven commands. The [CSV](runs.csv) includes all 112 cases at both time steps, including failures.

## What reached the chute?

Read each pair as **1,200 → 2,400 steps per second**. Each object column counts deliveries out of four starts at each resolution. The last three columns count each stage across all 16 starts. A delivery counts when the entire assembly passes below the floor through the chute. Lift and carry are separate checks.

| Command | Die | Eraser | Spool | Cap | Lifted | Carried | Delivered |
|---|---:|---:|---:|---:|---:|---:|---:|
| A · Bare, flat | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |
| B · Bare, dish | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |
| C · Kit, flat | 4 → 4 | 3 → 3 | 4 → 4 | 4 → 4 | 16 → 16 | 15 → 15 | 15 → 15 |
| D · Kit, dish | 4 → 4 | 4 → 4 | 4 → 4 | 4 → 4 | 16 → 16 | 16 → 16 | 16 → 16 |
| A · Mid-height, flat | 4 → 4 | 4 → 4 | 4 → 4 | 3 → 4 | 16 → 16 | 15 → 15 | 15 → 16 |
| B · Mid-height, dish | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |
| D · 25% hold, dish | 4 → 4 | 0 → 0 | 4 → 4 | 4 → 4 | 16 → 16 | 4 → 4 | 12 → 12 |

The first four rows use the same 37 mm fingertip height, above every upright bare object on a level surface. The kit adds a foot, ring and ball. Comparing C with D keeps that kit and changes the surface.

## What changes at the same start?

We asked A and B to reach the middle of the bare object instead. The dish rim stopped B early on **16 → 16** of the 16 requests. In D we kept the original height and reduced the force limit per actuator from 0.22 N to 0.055 N during transport only.

**Why can deliveries exceed carries?** With the weaker hold, **8 → 8** objects cleared the opening before the claw began to open. The carry check happens at opening. An object that falls early can still land in the chute.

A gain means only the changed command delivered. A loss means only its original delivered. Each comparison uses 16 matched starts per resolution.

| Change from the fixed command | Gains | Losses |
|---|---:|---:|
| A · Mid-height, flat | 15 → 16 | 0 → 0 |
| B · Mid-height, dish | 0 → 0 | 0 → 0 |
| D · 25% hold, dish | 0 → 0 | 4 → 4 |

## Where did the time steps disagree?

| Case ID | Outcome at 1,200 | Outcome at 2,400 | Changed flags |
|---|---|---|---|
| `cap-12-A-mid` | dropped | delivered | delivered no → yes |

We checked the outcome and the lift, carry, delivery, rim and blocked-descent flags. Continuous measurements can differ too. Maximum simulated contact overlap was 0.229 mm at 1,200 steps per second and 0.103 mm at 2,400.

## Limits and reproduction

The [model](../physics.js) uses rigid boxes for the die and eraser, a solid spool with a narrow core and a solid cylinder for the cap. The kit stays attached. The tests use one orientation and one aim error. These counts cannot predict performance with real objects or machines. Keep them separate from the [cylinder study](../batch/README.md) and physical results.

In the CSV, `hz` is steps per second, `frontToBack` is an object dimension, `depth` is requested fingertip height and `stop` is actual height. Lengths are in mm, angles in degrees, times in seconds, masses in g and forces in N. `hold` is the fraction of actuator force during transport. Compare `clearedAt` with `opensAt` for early arrivals. `reference` points to the matching fixed case at the same resolution. See the [field definitions](../batch/README.md#read-the-csvs) for stage checks and blank fields.

From this folder run `node --test` to verify the data. Run `node run.js` to simulate both resolutions and print the summary, or `node run.js --write` to overwrite this page and the CSV. No packages are needed.
