# Results

## Real tests

**None yet.** Nothing here has been printed or tried with a real machine. The first row of this table is open.

| # | Who | Test | Machine | Tries | Result | Files |
|---|---|---|---|---|---|---|
| 1 | You? | | | | | |

To add yours, see [how to help](../CONTRIBUTING.md). Bad results get the same space as good ones.

## Simulated tests

The [drop lab](https://arushis1212.github.io/robot-friendly/#lab) lets you inspect 6,480 current simulated releases. The two CSVs contain 8,658 rows in all, including previous designs and screening runs. The simulator assumes friction values. Real placements and pickups remain untested.

- [What the simulation found](simulated-drop-test.md), in plain words
- Every simulated drop, as tables: [the shared foot](simulated-shared-foot.csv) and [the first run](simulated-drop-test.csv)

## What a results file looks like

The score page saves one file for each test, with one line for each try:

```
test,try,setup,object,result
towel,1,A,eraser,lose
towel,2,D,eraser,win
```

The set-up letters are explained in [the towel test](../tests/towel-test.md#the-eight-set-ups) and [the handle test](../tests/handle-test.md#the-six-set-ups).

## Comparing home trials

The [offline analysis](analysis/README.md) checks a full set of 80 matched tries for each home. Assign home numbers before play. Report missing rounds, keep checked videos separate from unchecked submissions and give each home equal weight. Keep the original files private.
