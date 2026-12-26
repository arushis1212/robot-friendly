# Household examples · fixed simulation plan

This is an exploratory comparison of four hypothetical objects in the [claw model](../physics.js). We chose the cases below before running this batch. They are separate from the [cylinder study](../batch/PLAN.md).

| Object | Width × front-to-back × height (mm) | Bare mass (g) | Mid-height request (mm) |
|---|---|---:|---:|
| Die | 16 × 16 × 16 | 4 | 10 |
| Eraser | 30 × 16 × 12 | 7 | 8 |
| Spool | 24 × 24 × 22 | 8 | 13 |
| Cap | 28 × 28 × 15 | 3 | 9.5 |

Start each upright in the same orientation. Use the centre once (bearing recorded as 0°), then 4, 8 and 12 mm away at 45°. These 16 object and position pairs get the following seven commands each.

- **Fixed height, 64 cases.** Request a fingertip centre height of 37 mm above the cabinet floor. A is bare on a flat surface, B bare in a dish, C fitted on a flat surface, D fitted in a dish. The kit adds the foot, ring and ball. B uses the smaller dish except for the eraser, whose diagonal is 34 mm. D always uses the main dish.
- **Bare objects at mid-height, 32 cases.** Change only the A and B height request to 2 mm plus half the object height. Check whether the dish rim stops descent early.
- **Weaker hold during transport, 16 cases.** Repeat D with the same closing and lifting force. From the start of horizontal travel until opening, limit each radial actuator to 25% of 0.22 N, or 0.055 N.

Use a 3 mm aim error toward the chute at 0°, centred mounts, 64 and 18 mm opening and closing gaps, 0.22 N per radial actuator, 0.35 finger friction, 0.30 surface friction, 0.85 s travel, a 72 mm chute and zero release adjustment. Use 12 solver iterations per step. The [case generator](plan.js) specifies every input.

Run all **112 cases** at both 1,200 and 2,400 steps per second. Keep all 224 records. Report delivery counts separately at each resolution by command and object, and compare changes only with their matching starts. List every disagreement in outcome label, lift, carry, delivery or descent obstruction. The primary endpoint is the assembly clearing the opening. Lift and carry are separate checks. Continuous measurements may differ even when labels agree. Do not choose a preferred resolution by outcome or extrapolate to real machines.
