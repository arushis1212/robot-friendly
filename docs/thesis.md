# The idea, and the case against it

## The idea

It started with a question about coffee. If all I want is the coffee, why should a robot make it the human way?

Kitchens, bottles and handles are made for hands and eyes. A robot has to be very clever to cope with them. So maybe the robot is not the problem. The idea is that a robot needs no camera and no AI if two things are true:

1. **Its place never changes.** Everything is always in the same spot.
2. **The things it handles are made for it.** They are easy for a machine to find, hold and put back.

## A practical version to test

> **Fix the place, shape the object, and check the result.**

For some repeatable tasks, fixtures and simple feedback can take the place of cameras and AI. Machines that work without seeing nearly always check something cheap: a weight, a switch, or how hard a motor is pushing. Without that, a step fails and nobody is told.

## What supports it

- **Whole industries have done it.** Shipping containers, the tape that feeds chips to circuit-board machines, coffee pods, and the plates used in medical labs all work the same way. Someone gave the object a feature made for the machine: a corner to grab, a hole, a flange. The machines could then stay simple.
- **The first factory robot did it.** The 1961 patent describes a machine that is led through a job once and then [plays it back](https://patents.google.com/patent/US2988237A/en).
- **It has worked with everyday tools.** In 2014, a robot that could not see its tools went from 6 out of 30 to 30 out of 30 when each tool wore the [same $10 printed grip](https://hcrlab.cs.washington.edu/assets/pdfs/2014/xu2014iros.pdf). One grab-and-place program then worked for all ten tools.
- **It has worked on a cheap arm.** The hobby arm we plan to use made [100 scripted pick-ups out of 100](https://github.com/chaseab/so101-toolchanger) from one known spot, with no AI. It needed funnel-shaped guides and feedback from its own motors.

## What goes against it

- **"That is just a vending machine."** For one fixed job, yes, and a vending machine is cheaper. The idea earns its place only when one simple robot does many jobs because the objects share a shape.
- **"Of course a handle helps."** Agreed. The open question is how much it helps on a cheap machine, how sloppy people can be when they put things down, and whether seeing still adds anything afterwards.
- **"Nobody will redesign their products."** This is the hardest one. [Keurig Kold](https://www.foodnavigator.com/Article/2016/06/10/Price-size-and-consumer-audience-led-to-failure-of-Keurig-Kold/) and [Juicero](https://fortune.com/2017/09/01/juicero-is-shutting-down/) needed their own packs, and both closed within two years, mostly over price. That is why the parts here clip or stick onto things you already own.
- **"AI will make this pointless."** It might. On a cheap arm, one AI reached [37 out of 40](https://arxiv.org/html/2610.37170) on a simple task after 100 examples. Across ten chores on the same kind of arm, the best AI in another study averaged [53 percent](https://arxiv.org/html/2605.20774v1). Friendly objects should help AI robots too.
- **"People move things."** They do, and a robot that cannot see will grab air. The place has to stay put or put itself right.

## What would prove it wrong

We set these lines before testing anything. In the [towel test](../tests/towel-test.md), the covered machine with friendly objects must:

1. win at least 95 percent of the time
2. beat bare objects on the flat floor by at least 40 percentage points
3. beat the better bare result, with or without the dish, by at least 10 percentage points.

A miss on line 3 means we have yet to show that the full kit adds enough over the better bare set-up. That question needs many homes. If a person who can see still wins clearly more often with friendly objects, then eyes matter even in a world built for robots. Either answer gets published as loudly as a success.

## What this does not claim

- That robots never need cameras or AI. Loose, soft, mixed or moving things are outside this test.
- That a towel over a toy proves anything about factories. It is a cheap first check.
- That the idea is new.

## Who got there first

- **Singapore, 2013.** Researchers set out [principles for robot-inclusive spaces](https://designsociety.org/download-publication/34954/Design+principles+for+robot+inclusive+spaces): give things a shape, weight and height a robot can manage with one simple tool.
- **Japan, from 2019.** A national programme asked shops, food makers and building owners to [change their side](https://robot-friendly.org/publication/) so that robots could be simpler and cheaper.
- **UCLA, 2022.** [Printed add-ons](https://arxiv.org/pdf/2205.07437) let a robot work 14 everyday objects, including spray bottles and pumps.
- **University of Malta, 2026.** A [kitchen redesigned around a simple robot](https://www.um.edu.mt/library/oar/bitstream/123456789/149435/1/Designing_homes_and_robots_for_co_existence_a_universal_approach_to_assisted_living_for_older_adults_2026.pdf), with instant coffee as its example.

What we have not found is a cheap, public test that anyone can repeat at home, with the pass lines set in advance. If you know of one, please [tell us](https://github.com/arushis1212/robot-friendly/issues).

Every source is listed in [evidence](evidence.md).
