# Robot-friendly

**Change the object, not the robot.**

Can a machine pick up a die, a bottle cap and a spool of thread with one fixed move, without a camera or AI?

<img src="images/same-foot-any-object.png" alt="Four assemblies, pulled apart to show the layers. A die, bottle cap, wrapped sweet and spool of thread each get the same round foot, dish, ring and ball." width="100%">

Give each object a round foot that slides into the same dish. Use a printed ring or putty to hold a ping-pong ball on top. The claw always gets the same shape to grab. Then check whether the object actually arrived.

**This is a design and a test plan. Nothing has been printed, built or tested on a real machine yet.**

[Try the 3D claw](https://arushis1212.github.io/robot-friendly/claw/) · [Explore the drop lab](https://arushis1212.github.io/robot-friendly/) · [Check your machine](https://arushis1212.github.io/robot-friendly/plan/practice/) · [Plan a test](https://arushis1212.github.io/robot-friendly/plan/) · [Keep score](https://arushis1212.github.io/robot-friendly/score/)

No equipment handy? In the trial planner, choose **Rehearsal** to walk through a sample test. To work offline, download and unzip this repository and open `index.html`.

## Can it carry the prize?

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="images/claw-still.png">
  <img src="images/claw-cycle.gif" alt="A simulated claw closes around the ball, lifts the load, travels across the cabinet and releases the prize through a circular chute." width="648">
</picture>

[Run the claw lab](https://arushis1212.github.io/robot-friendly/claw/) with a die, eraser, bottle cap, spool or custom cylinder. Look closely at the fingers in **Grip** view. Change force, aim, height and travel speed, then try a weaker hold or a narrow chute.

In the fixed-height cylinder comparison the kit delivered 30 of 30 on the flat disc and 30 of 30 in the dish. The dish centred the ball more precisely. The bare cylinders were too short for that grip height. Lowering the claw for each bare object gave 9 deliveries in 12 flat starts. No physical claw has been tested. [See the model, limitations and separate studies](claw/README.md).

## What the dish does

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="images/slides-home-still.png">
  <img src="images/slides-home.webp" alt="Three simulated drops. On the left an orange cylinder stays off centre on a flat disc. On the right the same cylinder on a round foot slides down the slope towards the middle of a dish." width="100%">
</picture>

*Simulation at one-quarter speed. Both cylinders start 12 mm off centre. The left one stays about 12 mm away. The ball on the right ends within 1.3 mm of the centre in these three examples.*

We tried three cylinder sizes at two lower friction settings. The foot landed upright near the middle in **432 of 432 drops** from 4, 8 or 12 mm off centre. On a flat surface it passed 136 of the same 432 starts. Another 144 started in the middle and finished within 1.4 mm of it. On a grippier surface, only **65 of 216 off-centre drops** landed.

**Does a bare object need the foot?** Both bare cylinders also passed every lower-friction drop in their dishes through 12 mm. The assembled kit placed the base more precisely. Using a tighter 2 mm target on the same two sizes, 384 of 384 footed bases finished that close, compared with 164 of 384 bare ones. We still need to find out whether a cheap claw can grab the ball and carry the whole thing. [See how we counted the drops](results/simulated-drop-test.md).

## Try the towel test

[Start with the four checks](tests/towel-test.md). You can try them without a printer or a robot arm.

1. Find out where the claw lands when you push the joystick all the way to the far corner.
2. Stick a ping-pong ball to a small object with putty. Block your view and try grabbing it.
3. Add weight a little at a time. Measure what the claw can carry reliably.
4. Try the object bare, then let someone who can see play too.

Allow about two hours and an estimated $60 to $105 if you need to buy the machine. The full test changes the object, the surface and the player's view separately so you can see which change helps.

## Why try this?

- **A shared grip has worked before.** In a [2014 experiment with ten cleaning tools](https://hcrlab.cs.washington.edu/assets/pdfs/2014/xu2014iros.pdf), a robot picked up tools lying flat in 6 of 30 attempts. With a common attachment it managed 30 of 30.
- **Position matters.** A lab robot [replayed recorded paths](https://arxiv.org/html/2610.29692) and grasped containers in their original positions 75 times in 75 tries. That says little about a kitchen where people move things.
- **New designs cost something too.** Someone has to fit the attachments, keep the work surface clear and reset the objects. For a single repetitive job, a dedicated machine may be simpler.

[Read the argument and earlier work](docs/thesis.md) or [check the sources](docs/evidence.md).

## Make it and measure it

| Start here | What you get |
|---|---|
| [Trial planner](plan/README.md) | Rehearse or shuffle matched trials, print a checklist and save a schedule |
| [Arm rehearsal](arm/README.md) | Check a transfer on paper before using an arm |
| [Compare home trials](results/analysis/README.md) | Match the objects within each home and report missing rounds |
| [Towel test](tests/towel-test.md) | Compare fixed joystick moves with a player who can see |
| [Handle test](tests/handle-test.md) | Try one stored grip on 20 objects with a hobby arm |
| [Printable parts](parts/README.md) | Eleven STL files and assembly notes |
| [Paper templates](sheets/README.md) | Cut out a dish, mark the targets and record results |
| [Offline score page](score/README.md) | Count wins, see uncertainty and save a CSV |
| [Results](results/README.md) | Simulation data and space for the first real trials |
| [Design choices](docs/design-choices.md) | How an idea for making coffee became a claw machine experiment |
| [Draft design rule](docs/the-rule.md) | Dimensions and limits to try on your own objects |

[Share a result or suggest a difficult object](CONTRIBUTING.md). Finding out where this fails is just as useful as seeing it work.

## How this was made

The idea began with [a coffee robot](https://github.com/arushis1212/cofbot). AI agents did the research, drawings, simulation, code, judging and most of the writing. Other AI agents checked their work. No engineer has reviewed it. Please [report mistakes](https://github.com/arushis1212/robot-friendly/issues).

## Reuse

[MIT for code](LICENSES/MIT.txt) and [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) for original designs and documentation. See [licences and example credit](LICENSE.md).
