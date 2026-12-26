# Claw simulation plan

This local plan was fixed before inspecting the batch outcomes. It tests one hypothetical machine in software. There are no physical measurements or human trials. The three cylinder sizes come from the [drop simulations](../../results/simulated-drop-test.md) and the four set-ups from the [towel experiment](../../tests/towel-test.md).

## Fixed comparison

Use 20 × 12 mm (5 g), 25 × 25 mm (20 g) and 40 × 20 mm (20 g) cylinders, diameter by height. Match these starting positions across all four versions of each cylinder.

- One centred release, bearing recorded as 0°.
- At each of 4, 8 and 12 mm away, release once at each of 0°, 45° and 90°. These represent two perpendicular directions and the diagonal between them.

A is bare on a flat floor. B is bare in a fitting dish. C is the foot and ball on a flat floor. D is the foot and ball in the main dish. All use a 37 mm fingertip centre height. There are 30 matched groups of four, or 120 simulated runs. The centred releases are controls. The three directions are fixed in relation to the claw, so they do not sample every way an object can face.

Use 3 mm of aim error at 0° throughout. Opening and closing gaps are 64 and 18 mm. Each radial actuator has 0.22 N of force. Grip and floor friction coefficients are 0.35 and 0.30. Set the travel time to 0.85 s. Use a 72 mm chute, centred attachments and zero release adjustment. Full inputs are in [the case generator](plan.js).

Distance clarification after the first run, with no input changes. The 180 mm dimension is from the starting mark to the chute centre. The aim error starts the claw 3 mm closer, so the claw moves 177 mm.

## Single changes to D

Use the three cylinders, starting centred, 8 mm or 12 mm off. Use 45° for nonzero offsets. For each of those nine cases compare the unchanged D run with each of these eight alternatives, one at a time. Reuse the nine original runs as references. This adds 72 simulations.

| Input | Lower setting | Higher setting |
|---|---:|---:|
| Force per radial actuator | 0.11 N | 0.44 N |
| Grip friction coefficient | 0.15 | 0.60 |
| Fingertip centre above the cabinet floor | 31 mm | 43 mm |
| Travel time | 0.50 s | 1.20 s |

Changing the duration changes both speed and acceleration. It does not isolate acceleration.

## Separate bare-object control

A 37 mm fingertip centre is above all three bare cylinders. In a separate 24 runs, lower it to the cylinder's mid-height, 2 mm plus half the object height. Use A and B with all three cylinders at 0, 4, 8 and 12 mm, bearing 45° except for centred starts. Compare each with its original A or B at that exact position. This gives the bare object its own height setting. Keep these cases outside the fixed comparison.

## Reporting

Include every case. Show lift, carry and delivery as separate counts from the simulation, using delivery as the endpoint. Compare settings only on matching starts. Report increases and losses as well as totals. No pooling across the three groups and no projections of real-world reliability. If model code changes, rerun every case with this same plan.
