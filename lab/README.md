# Drop lab

[Explore the published cases](https://arushis1212.github.io/robot-friendly/#lab) or unzip the project and open the top-level `index.html`. No server or installation required.

Choose a cylinder or a box on an arm stand, a friction setting and an initial error. Each mark is one recorded release. Teal marks passed the landing rule. Open a row for the 24 measurements. A tipped case can also be moving. The film at the top is a separate fixed example. Changing the controls recomputes the counts from saved data and leaves the film alone.

## Check the data

From the project root, run

```sh
python3 lab/build_data.py --check
python3 lab/test_data.py
node --test lab/model.test.js
```

The [generator](build_data.py) reads the [current towel trials](../results/simulated-shared-foot.csv) and the handle rows of the [earlier file](../results/simulated-drop-test.csv). It requires exactly one measurement for each planned release. The obsolete towel dish and early design scans stay in their original files. Run the generator without `--check` to rebuild `drops.js`.

Each key combines the object, surface, friction and starting distance. Its 24 rows use the [model order](../parts/source/drop_report.py) of three leans, each at eight directions. Each row contains final base distance, final lean, base height, ball distance (null without a ball), moving flag and pass flag. The model determines the pass flag before rounding. Distances are radial, so they cannot tell you the final direction.

See [how to run Blender](../parts/source/rerun.md) and [what the model misses](../results/simulated-drop-test.md#what-the-model-misses).
