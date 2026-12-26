# Trial planner

Use the [live planner](https://arushis1212.github.io/robot-friendly/plan/) or open [the local page](index.html) from the downloaded project to work offline. **Rehearsal** lets you practise with sample names and no hardware. Its files are labelled on every row or printed page. Arm rehearsals use four placeholders without measurements.

## First evening

Use the [practice worksheet](practice/index.html) for the four checks before counting towel trials. Measure each claw landing from the same two walls. The smallest circle covering all ten marks defines the target and must clear the walls by the distances in the guide. The worksheet keeps no data. Print a copy before closing.

## Plan a real test

1. Follow the [towel guide](../tests/towel-test.md) or [arm guide](../tests/handle-test.md) to select eligible objects. Choose **My objects** and enter one unique name per line, up to 60 characters each. Use distinct words or numbers to tell similar objects apart. Changing case or using full-width letters does not create a different name.
2. The first time you select **My objects**, the planner draws a fresh shuffle seed unless you already chose one. Keep that seed and your original lists in order. To reproduce a schedule, enter the saved seed and the same inputs.
3. Choose **Build schedule**. Save the CSV or print the checklist before closing the page. The planner does not save your inputs.
4. Follow the numbered order. Use **Next try** or jump to a try number. Keep setup seconds, attachment failures, resets and notes alongside the schedule. On the [score page](../score/index.html), choose **Load schedule CSV** and open the file. Follow the next placement shown. Save your results in a separate CSV.

**Towel.** Ten objects give 80 tries. Twenty objects over two rounds give 320. Each round shuffles the objects, rolls two dice per object for the direction and distance, and flips a coin for which form goes first. Heads puts the foot and ball first. The four cards are shuffled separately for each form. All eight tries share the same start.

**Arm.** Use 100 measured placements from five people, 20 consecutive rows each. Paste two columns of signed millimetres, X then Y, with a comma or tab between them. Use the target centre as zero. Right and away from you are positive. Keep your measurement sheet, since the CSV refers to its line numbers.

The planner sorts placements by distance from the centre and draws one from each group of 25 for each object. Different objects may share measurements. It shuffles the 20 objects and then each object's 24 tries. Each measured start appears once in each of A through F. Helpers alternate on E and F. Give them up to one minute to align the source with the arm stopped. Isolate power before reaching in and clear the area before starting. A second grab after a miss stays part of the same try. Supervise every arm movement.

The schedule file starts with `kind,test,try,setup,object,seed`. It contains no outcomes. Only the score page creates a results file. The planner has no dependencies. Run `node --test` from this folder to check the schedule rules.
