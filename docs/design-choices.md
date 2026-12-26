# Design choices

How a coffee robot turned into a towel over a claw machine. Each choice says what else was on the table, why it lost, and how sure we are.

**How sure** means: **high** if others have measured it, **medium** if the evidence is close but not exact, **low** if it is a judgement or comes only from simulation.

## The path so far

| | The plan was | What changed it |
|---|---|---|
| 1 | A six-motor arm on a printed paper mat, making coffee | Paper shows a spot but does not hold it, and cheap arms are too weak for ordinary pump bottles |
| 2 | A motorised finger that presses big buttons | Drawn to scale, its outer spouts could not reach the cup |
| 3 | A mug that slides under hanging jugs | Untested, and it would demonstrate only one job |
| 4 | One handle on everything, moved by a cheap arm | Strong proof, but weeks of building before the first answer |
| 5 | A towel over a toy claw machine | One evening. Still the plan |
| 6 | One shared foot under every object | The simulation broke our first dish |

![Two coffee robots side by side. On the left a six-motor arm works bottles on a paper mat. On the right a mug rides a sled under hanging jugs and nudges a paddle.](../images/coffee-arm-vs-mug-sled.png)

*Steps 1 and 3. The arm is the original idea. The two-motor sled was our leading coffee idea at the time.*

## 1. A shape that corrects you, not a drawing

**Choice:** every place is a dish with sloping sides. Put something down badly and it slides to the middle.

| Option | Why not |
|---|---|
| Printed paper mat | Cheap and clear, but it cannot stop a thing being 4 mm off |
| Pegs, magnets or tight pockets | They hold well, but you must already be nearly right to get in |
| A camera | It works, and it is exactly what this idea says you can do without |

**Why:** we expect placement errors of a few millimetres. One [analysis of servo recordings](https://github.com/TheRobotStudio/SO-ARM100/issues/181) estimated a 3.6 mm sideways error at the 95th percentile for a typical arm approaching from the same side. A slope forgives about as much error as it is wide. In one published test, a 7 mm slope [worked at 7 mm off and failed at 8](https://arxiv.org/pdf/2603.04760).

**How sure:** high for the principle, low for our exact sizes.

## 2. One foot under everything

**Choice:** every robot-friendly object stands on the same round foot, and one dish is cut to fit it.

This is the choice we got wrong first. The first dish had a small flat centre and gentle sides. We simulated two cylinders with balls on top and no feet. Both were outside the current size limits. Only 56 of the 96 drops that counted landed. Wide objects wedged halfway down. Tall thin ones tripped and fell over.

The obvious fix was a dish for each size of object. We tried it, and it worked in simulation. But then the *place* has to change for every object, and somebody has to choose the right one each time.

So we changed the object instead. With one foot under everything, the dish never has to know what it is holding. In simulation, all 576 drops on smooth and middling surfaces landed, up to 12 mm off centre. At higher friction only 65 of 216 off-centre starts landed. Both bare controls also passed every lower-friction drop through 12 mm in their respective dishes. The assembled kit got closer to the centre, but a wide claw might tolerate the difference. Smooth tape might help. [See the full comparison](../results/simulated-drop-test.md).

| Option | Why not |
|---|---|
| One dish for both original cylinders | No single size suited both wide and narrow ones |
| Several dishes | Works, but moves the problem to whoever picks the dish |
| A smarter gripper | More money and more to go wrong, and it leaves the object as it is |

**How sure:** low until someone prints it. The simulation guesses how slippery things are.

## 3. The same thing to hold

**Choice:** a 40 mm ping-pong ball on top for the claw machine, and a 14 mm round stem for the robot arm.

**Why:** both are round, so it does not matter which way the object is facing. A standard 40 mm ball weighs about 2.7 g. The stem is always at the same height, so a tall object and a short one are the same to the arm.

**Known weak spot:** the ball sits higher on a tall object than on a short one, by up to 15 mm. The stem does not have this problem.

**How sure:** medium. Nobody has checked whether a toy claw can hold the ball.

## 4. Check the result, cheaply

**Choice:** the machine must be able to tell whether it worked. In the towel test a person counts wins. In the arm test jaw position can flag a missed grip. A person still checks delivery.

**Why:** in one hospital, 834 hand-sanitiser dispensers were checked, and only [one in five gave a full dose on the first press](https://link.springer.com/article/10.1186/s13756-024-01470-w). Counting presses alone would miss the short doses.

**How sure:** high.

## 5. Not coffee

**Choice:** prove the idea with plain small objects first. Coffee comes later, as the fun episode.

**Why:** a coffee robot that works proves that one machine can make one drink. Every try also uses up a drink and needs cleaning, so it is hard to do enough tries to convince anyone. Moving objects takes about a minute, costs nothing and can be repeated hundreds of times.

**How sure:** high.

## 6. Race a person who can see

**Choice:** compare the covered machine with a person playing the same machine by eye.

**Why:** the idea says seeing is not needed, so something in the test has to see. A small camera-and-AI set-up costs [about $1,050](https://arxiv.org/html/2605.20774v1) and takes real skill to train. A friend is free and sees very well.

**What we give up:** a person is only a stand-in for a camera and AI. If the towel wins, the claim is "about as good as a person watching", not "better than AI".

**How sure:** medium.

## 7. Four set-ups, not two

**Choice:** test ordinary and friendly objects, each on a flat floor and in a dish.

| | Flat floor | Dish |
|---|---|---|
| **Ordinary object** | Today's world | Only the place is friendly |
| **Friendly object** | Only the object is friendly | The full idea |

**Why:** change both at once and nobody can say which one helped. For smaller objects, B and D use different dishes. Check C against A on the same flat floor before attributing a gain to the modified object.

**How sure:** high.

## 8. A toy before a robot

**Choice:** start with a $40 to $80 claw machine, not a robot arm.

**Why:** the biggest risk is that ordinary objects turn out to be easy, and there is no gap to show. It is better to learn that for $60 in one evening than for $300 after a month. A claw machine is also something everyone already knows is hard.

**What we give up:** a person holds the joystick, so it is not a robot yet. It is a way to find out whether building one is worth it.

**How sure:** medium.

## 9. The SO-101 arm for test 2

**Choice:** a small open-source arm you can print, about $122 in parts.

| Option | Why not |
|---|---|
| Larger open arms | Stronger, but most cost far more, and some do not allow commercial use |
| A 3D printer with a gripper | Very exact, but few people will take apart their printer |
| Our own design | Months of work, and nobody else would own one |

**Why:** many people already have one, so they can check our results. It is weak, which suits the idea. Other arms may have different jaw shapes and reach. Each needs its own check.

**How sure:** medium.

## 10. Write the pass lines down first

**Choice:** the scores that count as success were fixed before any test, and are printed on the sheets and the score page.

**Why:** it is easy to move the goalposts without noticing. A few wins also prove very little. One check for 95 percent reliability needs [59 planned independent wins](evidence.md#the-sums).

**How sure:** high.

## Tried and dropped

| Idea | Why it went |
|---|---|
| Squeezing bottles | A robot can squeeze, but the amount varies. One with a camera was still [6.5 ml off](https://arxiv.org/html/2611.07235) on average |
| Ordinary pump bottles | They need [21 to 55 newtons](https://patents.google.com/patent/US11660627B2/en), about 5 to 12 pounds of push. A cheap arm can hold about 1 |
| Racing AI robots at ten chores | Needs ten sets of parts before the first result |
| A perfect score | We had AI judges score more than 30 ideas without knowing whose they were. The best got 39 out of 50, and the same idea moved by up to 9 points between panels. Only a real test can settle the rest |

## What would change our minds

- The claw cannot hold the ball: try the smaller printed knob, then another machine, then drop this test.
- Ordinary objects win almost as often: there is no gap, and we say so.
- The foot jams or trips on real plastic: change the shape and publish what failed.
- Someone shows us this has been done: we link to it and build on theirs.
