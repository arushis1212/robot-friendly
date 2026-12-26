# The score page

Tap Win or Lose after each try. The page counts for you and says, in plain words, what your numbers can and cannot show. It also checks them against the pass lines, which were set before anyone played.

**It works with no internet, and nothing you type leaves your device.**

## Open it

1. On the [front page of this repo](https://github.com/arushis1212/robot-friendly), press the green **Code** button, then **Download ZIP**.
2. Unzip it and double-click `score/index.html`.

On a phone, the [paper score sheet](../sheets/towel-test-score-sheet.pdf) is easier for now.

## What it does

- Keeps your results in the browser between visits
- Saves them as a CSV file, and loads one back
- Shows 95% Wilson intervals for win rates. For 9 wins in 10 tries, the display rounds outwards to 59% and 99%
- Waits for the planned number of tries before judging each line. The home verdict uses towel lines 1 and 2. Line 3 stays visible as a preview

For the handle test, give each object a unique name. Use the same name on all 24 of its trials. Once all 20 objects have four tries in each of A to F, lines 2 to 6 use a paired 95% t interval for the mean of the 20 object differences (19 degrees of freedom). With incomplete or uneven data the page shows provisional comparisons treating tries as independent. Repeated tries on one object can be correlated.

The CSV records the test, try number, set-up, object and result. Keep placement errors, attachment failures and setup times in a separate log. Save a CSV before closing the page if your browser blocks local storage.

## For developers

`score.js` holds the sums and `index.html` holds the page. There is no build step. Run the tests with:

```bash
node --test
```
