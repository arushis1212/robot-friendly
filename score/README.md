# The score page

Tap Win or Lose after each try. The page counts for you and says, in plain words, what your numbers can and cannot show. It also checks them against the pass lines, which were set before anyone played.

The page keeps scores in your browser and has no upload feature. For offline use, download the project first.

## Open it

Open the [live score page](https://arushis1212.github.io/robot-friendly/score/) on your phone or computer. To work offline, follow these steps.

1. On the [front page of this repo](https://github.com/arushis1212/robot-friendly), press the green **Code** button, then **Download ZIP**.
2. Unzip it and double-click `score/index.html`.

The [paper score sheet](../sheets/towel-test-score-sheet.pdf) also works. Keep a CSV backup if changing browsers or moving between the hosted and offline pages.

## Follow a schedule

1. Open the [trial planner](../plan/index.html), choose **My objects** and save the schedule CSV. Rehearsal files are for practice only.
2. On the [score page](index.html), click **Load schedule CSV**. The page opens the matching test and shows the next object, set-up, placement and player. Check that the seed matches your saved schedule.
3. Record one outcome per try. For arm E and F only, **Won on the second grab** records one trial. **Undo last try** goes back one step. Scoring stops at the end. Save the scores as a separate CSV.

The 80-try towel schedule is a preview. For the longer tests, the page waits for all 320 towel tries or 480 arm tries before showing a verdict.

**Resume later.** The schedule lasts until you refresh or leave the page. If your scores did not persist, restore them with **Load scores CSV** first. Then reload the original schedule. The page checks each saved set-up and object name in order. The score file has no placement data, so it cannot tell if you changed the offsets. Keep the schedule and notes with your scores.

**Return to manual** keeps all results and lets you choose the next set-up yourself. To start a different test of the same kind, save the existing results before clearing them.

## Score manually

Use one distinct name for each object. Keep its spelling identical across all tries. Use a number to tell two similar objects apart, such as `cap 1` and `cap 2`. The planner and score page check for invisible characters and names that differ only in case or equivalent Unicode spelling.

The page still loads older files with missing or ambiguous names. You can read the counts and ranges and save another copy. Incomplete, uneven or extra tries and mismatched names leave the results preliminary. Only correct a label if you can verify it from your records.

## What it does

- Keeps your results in the browser between visits
- Saves them as a CSV file, and loads one back
- Shows 95% Wilson intervals for win rates. For 9 wins in 10 tries, the display rounds outwards to 59% and 99%
- Checks the full towel test for 20 named objects with exactly two tries per object in each of A to H. The home verdict uses lines 1 and 2. Line 3 stays visible as a preview

For the handle test, give each object a unique name. Use the same name on all 24 of its trials. Once all 20 objects have four tries in each of A to F, lines 2 to 6 use a paired 95% t interval for the mean of the 20 object differences (19 degrees of freedom). With incomplete or uneven data the page shows provisional comparisons treating tries as independent. Repeated tries on one object can be correlated.

The CSV records the test, try number, set-up, object and result. Keep placement errors, attachment failures and setup times in a separate log. Save a CSV before closing the page if your browser blocks local storage.

## For developers

`score.js` holds the sums. Both scoring and schedule import use the object-name check in `../plan/plan.js`. The importer also checks the planned order against the shuffle. Keep these folders together. To run the tests from the score folder, use

```bash
node --test
```
