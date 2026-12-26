# Rerun the simulated drops

For a quick check of the published numbers, use `python3 parts/source/test_results.py`. To generate new drops, use Python 3.9 or newer and Blender 5.2. Run these commands from the repository root. Keep each version of the model and its parts in a separate working folder.

## See what is missing

```sh
python3 parts/source/run_grid.py --work ../my-drops
```

This reads existing pieces without starting Blender or creating the folder. Add `--check` to return exit code 1 if pieces are missing. Invalid data return 2. The current grid has **54 files of 120 drops each**, or 6,480 drops. It covers the two kits at friction 0.2, 0.3 and 0.45. The original dish, earlier design scans and animation are separate.

## Try one piece

Use a fresh folder for the first run. Check the physics first, then try the small dish.

```sh
blender -b --factory-startup --python-exit-code 1 -P parts/source/check_clearance.py
blender -b --factory-startup --python-exit-code 1 -P parts/source/drop_sim.py -- check --work ../my-drops
python3 parts/source/run_grid.py --work ../my-drops --only towel "small dish" "bare 25x25" 0.3 --run
```

The first command checks initial separation for all 2,160 starting arrangements. It looks for a plane between each rounded moving part and every stationary collision hull. It reports conservative lower bounds on separation. Friction does not change the initial positions. The second command tests friction on plain slopes and both main dish walls. Stop and investigate if either check fails.

If Blender is outside your command search path, replace `blender` with its quoted executable path in both Blender commands and add `--blender` followed by that path to the Python runner. Leave off `--run` to preview a selection. The four values after `--only` are kit, surface, object and friction. The [grid definition](drop_report.py) lists the exact names.

## Resume and report

```sh
python3 parts/source/run_grid.py --work ../my-drops --run
python3 parts/source/run_grid.py --work ../my-drops --check
blender -b --factory-startup --python-exit-code 1 -P parts/source/drop_sim.py -- report --work ../my-drops
```

A full run can take hours. By default the runner starts one Blender process at a time. Use `--jobs 2` through `--jobs 4` only if the computer has capacity. Repeating the command skips complete files. The report rebuilds `all-drops.csv` and `draft-page.md` in the working folder. The physics check replaces `check.txt` there. Keep any earlier reports you need elsewhere.

Each piece goes into a temporary folder. The runner verifies all 120 cases and their measurements, then uses a hard link to save the complete CSV without overwriting another file. Use a local disk that supports hard links. Keep combined batches and older grids elsewhere. If a file is damaged, preserve it separately and rerun the missing piece. After a crash, check that no worker is active before moving a stale `.run-grid.lock` out of the folder.

Blender can print dependency-cycle warnings while assembling compound bodies. Check the exit code, `check.txt` and complete CSVs. The runner refuses a failed check file but can run if the file is absent. It cannot verify which settings produced an existing file. Engine versions and solver details may change close calls. These are simulated landings with assumed friction. [Read the limitations](../../results/simulated-drop-test.md).
