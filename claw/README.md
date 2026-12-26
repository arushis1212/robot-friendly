# Can a claw carry it?

[Open the 3D claw lab](https://arushis1212.github.io/robot-friendly/claw/) · [Cylinder results](batch/README.md) · [Household examples](objects/README.md) · [Time-step check](resolution.md)

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="../images/claw-still.png">
  <img src="../images/claw-cycle.gif" width="648" alt="Three rounded fingers close under a ball, lift the orange cylinder on its foot, carry it across the cabinet and release it through the chute.">
</picture>

A hypothetical toy claw tries one fixed move. The simulation commands the carriage and motors. The prize moves under gravity and contact forces. It can tilt, escape the fingers, land on the floor or catch on the chute. There is no command that joins it to the claw.

**No particular machine has been measured.** These tests can reveal a poor combination of settings. They cannot tell you what to buy or how often a physical machine would win.

## Try it before spending anything

1. Choose a die, eraser, spool, cap or cylinder. Use **Grip** and **¼×** to inspect the fingers. Select **Close** to pause during the grab. Switch to **3D** to see the whole trip.
2. Try [losing force during travel](https://arushis1212.github.io/robot-friendly/claw/?example=slip) and [missing a narrow chute](https://arushis1212.github.io/robot-friendly/claw/?example=rim). Both begin with a successful lift.
3. Compare a [bare spool](https://arushis1212.github.io/robot-friendly/claw/?example=flange) and a [smooth cylinder](https://arushis1212.github.io/robot-friendly/claw/?example=smooth). Both are 24 × 22 mm and weigh 8 g. With no finger friction, the upper lip of this spool still catches on the fingers. The smooth cylinder slips out.
4. **Compare four set-ups** holds the starting position and claw settings fixed while changing the attachment and surface. For a fairer bare-object check, also try lowering the fingertip centres to 2 mm plus half the object's height. Check whether the rim prevents that descent.
5. **Test nearby settings** varies one input at a time. It halves closing force or finger friction, quarters the force retained on the trip, shifts the requested height by 6 mm each way, adds 8 mm of aim error, or shifts release outwards by one chute radius. The sliders limit each change. Unchanged settings are skipped. Watch any result to copy its settings into the lab.
6. **Save run** stores the inputs, phase times, 60 Hz poses, contact measurements and both summaries in a local JSON file. Keep these simulations separate from the [physical score sheet](../score/README.md).

The default display has perfect aim and starts the prize 8 mm towards the chute. The saved comparisons use a 3 mm aim error. Go to **Motion** to match them. The object tabs show assumed masses and dimensions. The machine checks use the more conservative allowance in the [practice worksheet](../plan/practice/index.html).

## What happened

For the [216 cylinder cases](batch/PLAN.md), one fixed 37 mm fingertip height gave 30 deliveries in 30 attempts with the kit on a flat disc and 30 in 30 in the dish. On off-centre starts the median ball error fell from 7.97 to 0.25 mm. A wide opening tolerated both. Raising the fingertips from 37 to 43 mm cost three of nine deliveries in the separate height comparison.

The fixed height was above all three upright bare cylinders. At their own mid-heights the bare objects delivered in **9 of 12** starts on the flat disc. In the dish the rim stopped all 12 descents early and none delivered. A height that works on the shared grip can heavily disadvantage the control. See the [full tables and failed attempts](batch/README.md).

Halving the time step changed one delivery and one other carry classification in the 216 cases. Both used 0.11 N per finger. Try [the uncertain case](https://arushis1212.github.io/robot-friendly/claw/?example=border). The lab compares lift, carry, delivery and outcome label for every run. It also flags overlaps above 0.5 mm as a numerical warning. Agreement tests numerical sensitivity only.

[112 additional cases](objects/PLAN.md) cover the four household examples at both time steps. With the kit in a dish, keeping full force delivered 16 of 16. Retaining only 25% during travel delivered 12 of 16. Only four still met the carry threshold at opening. The other eight deliveries cleared the chute before the opening command. The eraser missed all four reduced-force attempts. Compare [full grip](https://arushis1212.github.io/robot-friendly/claw/?example=eraser) and [25% grip](https://arushis1212.github.io/robot-friendly/claw/?example=fade) on the same start. The household study uses a different sampling plan from the cylinder batch. [Read those results separately](objects/README.md).

## What the model does

- **Prize.** One freely translating and rotating rigid body has a mass, centre of mass and inertia assembled from its parts. The die and eraser are boxes. The spool has a 14 mm core and 3 mm flanges. The cap uses a solid cylinder. The kit rigidly attaches a 44 × 2 mm foot, a 20 × 5 mm ring and a 40 mm hollow ball. Their assumed masses are 3.1085, 1.1194 and 3 g respectively, including a small allowance for putty. Mounting error shifts the object, ring and ball relative to the foot.
- **Placement.** Start level and at rest, 3 mm above the supporting surface envelope. Allow one second to settle. A bare footprint up to 33 mm across gets the smaller dish. Other dishes have a 46 mm flat centre. The horizontal offset and the aim error are independent. Zero degrees points towards the chute. Heights start at the cabinet floor. The flat disc starts at 2 mm.
- **Claw.** Three curved fingers are 120° apart. Each slides radially, with 5 g effective mass, a 115 mm/s target speed limit and a 3.5 mm contact radius. The motor impulse per step is limited by the requested force and step duration. The retained force fraction applies from the start of horizontal travel. Reopening uses 0.45 N per finger. Instantaneous summed normal forces include impacts and differ from motor settings.
- **Trip.** The claw lowers from 122 mm in 0.85 s, stops early for obstructions, closes for 0.50 s and lifts up to 72 mm in 0.60 s. The carriage follows a smooth path to the release point, holds for 0.10 s and opens. The chute is 180 mm from the target. The lab watches for clearance until 1.10 s after travel ends.
- **Contact.** The [solver](dynamics.js) tracks linear and angular motion, using twelve impulse sweeps per time step and a circular Coulomb friction limit. The [geometry](physics.js) checks the nearest segment of each finger against the ball, samples rounded fingers at intervals up to 2 mm against other bodies, and keeps the closest contact per finger. Floor and opening contacts sample 24 points per circular rim, box corners and extra box edge points near the opening. An analytic sphere represents the ball. The [renderer](view.js) draws the recorded poses independently of the display speed.
- **Scoring.** Lift requires the base centre to rise at least 10 mm and the lowest point to clear 25 mm during the lift. Carry also requires that clearance and a centre of mass within 45 mm horizontally of the claw at opening. Delivery is independent. The entire object must cross below floor level with its centre of mass inside the opening. Something that slips early can still fall through. In a physical test the actual arrival and intact attachment decide the score.

## What remains unknown

The gantry and hoist follow a prescribed path with no payload limit. The model omits wall collisions, cable swing, flexible fingers, attachment failure, a deformable ball, payout controls and real object irregularities. The chute is an ideal circular opening. A finger may stop conservatively above a dish rim. Small gaps, tipping, friction and glancing collisions can all be sensitive to the approximations. This is separate from the [drop-only study](../results/simulated-drop-test.md), which uses its own solver and two-second measurement.

Before choosing hardware, check the open gap, lowest reach, clear space around the target, chute dimensions and whether grip strength drops during transport. Ask for repeated carries with a known weight. Real limits and attachment strength still need the [four practice checks](../tests/towel-test.md).

## Run it locally

Open `claw/index.html` from an unzipped copy of the project. No service or package installation is required. On a website a worker runs the simulation. From a local file the same code runs on the page. For the checks and saved studies, run these commands from the repository root using Node 22.

```sh
(cd claw && node --test)
node claw/batch/run.js --write
node claw/resolution.js --write
node claw/compare.js --write
node claw/objects/run.js --write
```

The last four commands replace the generated reports or data. Keep the two plans fixed when checking solver changes. To inspect a single run directly, use `node -e "console.log(require('./claw/physics.js').simulate({object:'die', hold:0}).summary)"`. The exported pose fields are base centre `p`, orientation quaternion `q` in w,x,y,z order, fingertip plane centre `head`, three tip radii `jaws`, total normal force `normal` in newtons and the loaded finger count `fingers`. Lengths use mm, times seconds and masses grams.
