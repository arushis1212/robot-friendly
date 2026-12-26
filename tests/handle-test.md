# Test 2. The handle test

**Can one stored grip move 20 objects as reliably as an arm with a human helper?** The robot always grips a round stem. Whatever you strap to the top, the stem stays at the same height.

This is an unbuilt experiment. Try the [towel test](towel-test.md) first. This plan needs a separate SO-101 arm, its software and a way to teach and replay a move. The kit supplies the fixtures only.

![A spice jar strapped to a teal stand in a sloping dish on a grey riser.](../images/handle-kit-in-use.png)

The [stand](../parts/README.md) has a 70 mm foot, a 14 mm stem and a 55 mm plate. Its dish has a 72 mm floor and 45 degree sides. In [simulation](../results/simulated-drop-test.md) with two lower friction settings, the stand settled within 2 mm of the middle on 288 of 288 drops, including 96 centred starts.

## Before buying an arm

Allow three evenings and about $15 to $20 in plastic and tape if you have a printer, kitchen tongs and scrap wood.

1. **Check the fit.** Print one stand, one dish and the jaw parts from the [SO-101 project](https://github.com/TheRobotStudio/SO-ARM100/tree/main/STL/SO101/Individual). Check the real opening against the arm model. Make sure the jaws fit around the stem below the plate and above the rim. The stand and strap together must weigh at most 40 g.
2. **Check the slide.** Strap on three objects in turn, one 80 mm tall. Use the [placement target](../sheets/placement-target.pdf) to release each 5, 10 and 15 mm off centre ten times per distance. Of those 90 drops, require at least 28 of 30 upright within 2 mm at 5 mm and again at 10 mm. Report 15 mm separately.
3. **Check the grip.** Attach the jaw parts to tongs and use a rubber band to close them. Guide the tongs along a wooden track to a fixed stop. This improvised mounting is untested. Ask three people to put five objects back on outlines and copy their misses. First require five holds in five centred tries per bare object. Then do ten grabs bare and ten on the stand in its dish per object. Lift, swing twice and check for slips.

Proceed only if the stand holds at least 47 of 50 and bare objects hold 35 or fewer. If bare objects are too easy, report that. Keep the misses as measured. Repeat the grip check on the real arm before scoring.

## The six set-ups

| Set-up | Object | Starting place | Guidance |
|---|---|---|---|
| A | Ordinary | Outline | Fixed move |
| B | On stand | Outline | Fixed move |
| C | Ordinary | Two sloping corners | Fixed move |
| D | On stand | Sloping dish | Fixed move |
| E | Ordinary | Outline | A person helps |
| F | On stand | Sloping dish | A person helps |

**Secure the work area.** Follow the arm maker's instructions. Check the [board layout](../sheets/arm-board-layout.pdf) against the actual arm with power off. Check reach, grip height and clearance before scoring. Keep the base, board and destination clamped. Supervise every move from outside the arm's reach and keep the power cutoff accessible. Stop and isolate power before reaching in.

**E and F only.** Two helpers take turns. Give the helper up to a minute to align the source object or its separate movable holder while the arm is stopped. Secure the holder and clear the area before starting the same stored move. Only after a first failure may the helper reset for a second grab. Record a first win, second win or loss as one trial.

Try the [paper rehearsal](../arm/README.md) to walk through one frozen grip. Use the [trial planner](../plan/README.md) to shuffle all 480 trials once you have the measured offsets.

### Keep it fair

1. Freeze the stand grip after practice with spare objects. Ask at least 20 people to nominate everyday objects. Draw until 20 qualify. Log every rejection. Each must be at most 60 g and 60 × 60 × 80 mm, with a grip point at least 25 mm narrower than the jaw opening.
2. Allow ten minutes per bare object to teach its best grip. Require five holds out of five from a centred start. Keep the stand grip unchanged throughout.
3. Have five people put things back on outlines 20 times each. Measure the 100 errors. For each object, pick four ranging from small to large. Repeat the same four in all six set-ups, in shuffled order.
4. Grab, lift 60 mm, swing twice and set down. A win means holding throughout and setting down the same way up. Have two observers score. Report disagreements and count them against the claim being tested. Log attachment failures, resets and time spent preparing each object.
5. Record all 480 trials on the [score page](../score/README.md). Use one unique name per object across all 24 of its trials. Keep the four offsets for each object in a separate log.

### Pass lines set before play

1. D wins at least 76 of 80.
2. E minus A is above zero on first grabs.
3. F minus D is below 10 percentage points on first grabs.
4. D minus E is above −10 points, including second grabs for E.
5. D minus C is above zero.
6. D minus B is above zero.

Lines 2 to 6 require the **whole 95% interval** to clear the stated cutoff. Calculate the win-rate difference within each object, then use the mean and spread of those 20 differences. The main claim requires lines 1 to 4. Lines 5 and 6 separately test whether the stand and the dish helped. Wide jaws may already forgive a misplaced stem.

Success would support reusing one grip for this transfer task. It would leave other jobs and machines untested.

## Budget and limits

Allow about $270 to $350 before shipping and tax, assuming you have a printer and laptop. The arm alone was estimated at $122 in parts. Check current prices and whether a kit includes a second arm. We estimate 24 to 30 evenings for the full plan. Neither the cost nor the schedule has been tested.

Tall objects may tip or slip. The wrist may hit the plate or dish. Whether the arm reaches both positions is still open. [Tell us what happened](../CONTRIBUTING.md) even if you stopped early.
