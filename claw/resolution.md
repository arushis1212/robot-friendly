# Does halving the time step change the result?

**Delivery changed in 1 of 216 cases.** We compared the same [planned inputs](batch/PLAN.md) at [1,200 steps per second](batch/all.csv) and [2,400 steps per second](resolution.csv). This checks how sensitive the simulation is to the size of each step. Agreement alone cannot establish accuracy on real hardware.

| Group | Cases | Delivered at 1,200 | Delivered at 2,400 | Delivery changed | Outcome label changed |
|---|---:|---:|---:|---:|---:|
| Fixed comparison | 120 | 60 | 60 | 0 | 0 |
| Bare depth control | 24 | 9 | 9 | 0 | 0 |
| One setting changed | 72 | 68 | 69 | 1 | 1 |

## Cases that changed

| Case ID | Outcome at 1,200 | Outcome at 2,400 | Changed flags |
|---|---|---|---|
| `40x20-0-0-D-force-0.11` | dropped | delivered | delivered no → yes |
| `40x20-12-45-D-force-0.11` | delivered | delivered | carried no → yes |

Delivery is scored independently of lift and carry. The comparison checks these flags and the final outcome label. Continuous values such as peak lift may still differ.

Run `node claw/compare.js --write` from the project root to rebuild this page from the saved CSVs. Run `node --test claw/study.test.js` to verify the saved tables and reports.
