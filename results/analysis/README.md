# Compare towel tests across homes

Use this offline tool to compare the same ten objects in each home. It gives every home equal weight and keeps the longer 320-try trial separate. All estimates are **provisional**. There are no real trial files here.

## Prepare the files

1. Assign each participating home a number starting at 1 **before play**. Keep a private register, including anyone who stops early. Never reassign a number.
2. Follow the [towel test](../../tests/towel-test.md). In the [score page](../../score/README.md), give each object one distinct, nonblank label. Use it for all eight tries. Keep the same placement roll for that object. Count failed attachments as losses.
3. Export one complete 80-try CSV per home. Put the exports in a separate local folder called `homes` and rename each copy using its number, for example `home-001.csv`. Keep practice, incomplete rounds, alternative grips and the longer trial out of this folder. Track their outcomes and reasons separately.
4. Keep names, addresses, identifying videos and raw files out of the public repository. Mark a home checked only if a reviewer has checked one uncut video against its record.

## Run the comparison

Use Python 3.9 or newer from the repository root. No packages or internet connection are needed.

```sh
python3 results/analysis/towel_homes.py homes/*.csv
```

If you assigned numbers 1 through 50 and reviewed the videos for homes 1 and 7, use this form. Replace those numbers with your own.

```sh
python3 results/analysis/towel_homes.py --registered 50 --checked 1 --checked 7 homes/*.csv
```

`--registered` includes missing numbers at the end of the register. Without it, the tool can see gaps only through the largest supplied number. The report shows video-checked and unchecked homes separately. It prints home numbers and counts, omits object labels and writes no files.

## Read the report

The first table gives wins out of ten in each set-up. A to D use fixed moves with the view blocked. E to H repeat those four set-ups with a player who can see.

| Comparison | Question |
|---|---|
| D (%) | How often did the whole kit win with fixed moves? The target is at least 95%. |
| D-A | How much did the whole kit add over a bare object on a flat floor? The target is at least 40 percentage points. |
| D-best | Did the kit beat the better bare set-up by at least 10 points? Choose A or B by total wins **within each home**, using A on a tie. Then compare the same objects. |
| H-D | How much did seeing help with the kit? A tie alone cannot rule out an advantage. |
| D-B and D-C | How did the kit compare with bare objects in a dish and with the foot and ball on a flat floor? B and D can use different dishes. |
| E-A and F-E | Did seeing help with bare objects? A negative F-E may mean the dish obstructed the claw. |
| D-E | How did the covered kit compare with a sighted player using bare objects on a flat floor? Several things changed together. |

The other columns show extra comparisons between set-ups. Subtract the second letter from the first. Positive numbers favour the first. The three counts give **ahead, tied, behind** for homes and matched objects. The object counts describe pairs within homes. The tool never treats all those pairs as independent homes.

The earlier plan asked whether the upper end of the H-D range stayed below five points. Treat this as an exploratory question. The [current plan](../../tests/towel-test.md#pass-lines-set-before-play) has three targets. Aim for about 50 homes, review missing rounds and compare results across machines before drawing conclusions.

### How uncertainty is calculated

For each comparison, the tool averages the paired differences across homes in that group. The displayed 95% ranges assume independent homes and apply individually. Looking at many ranges increases the chance of a misleading result.

- **t** uses the sample standard deviation of home scores divided by the square root of the number of homes. The two-sided Student t multiplier rounds up to 2.27 for 10–19 homes, 2.10 for 20–29, 2.05 for 30–49 and 2.01 for 50 or more. These ranges are approximate.
- **bound** appears with fewer than ten homes or identical home scores. It uses Hoeffding's inequality with half-width `width × sqrt(log(40) / (2 × homes))`. The possible width is 100 for D and 200 for differences. This avoids a false impression of certainty.
- Limits stay within the possible scores and round outwards to tenths. These calculations cannot correct for selective participation, repeated homes or a changed test.

## If a file fails

The tool stops before printing any results. Check the original export against your record. Never remove a difficult object, fill in a missing try or change a result to make a file pass.

Each UTF-8 CSV must have the header `test,try,setup,object,result`, tries 1 through 80 in order, test `towel`, and one `win` or `lose` per object in each of A–H. The order of objects and set-ups can vary. Use consistent labels of at most 60 characters. Case differences and equivalent Unicode spellings can make labels ambiguous.

Repeated home numbers and identical labelled outcomes are flagged even if someone renamed a file or reordered the tries. Review possible duplicates against the register. The files alone cannot prove that homes were independent or that the same placement errors were used.

Run the automated checks with `python3 results/analysis/test_towel_homes.py`. The tests create temporary invented rounds and remove them afterwards.
