# How to help

You do not need to code, and you do not need a robot.

## Share a result

The most useful thing anyone can do, even if it went badly.

1. Use the [planner](https://arushis1212.github.io/robot-friendly/plan/) to rehearse or shuffle the order. Follow the [towel test](tests/towel-test.md) or the [handle test](tests/handle-test.md).
2. Record every try on the [score page](https://arushis1212.github.io/robot-friendly/score/) or, for the towel test, the [paper sheet](sheets/towel-test-score-sheet.pdf).
3. [Open a result form](https://github.com/arushis1212/robot-friendly/issues/new?template=share-a-result.yml) and attach a de-identified copy of your score CSV or a photo of the sheet. Keep the original schedule and scores private. Never submit rehearsals as results.

**Three rules keep it honest.**

- Count every try, including the embarrassing ones.
- Do not swap an object because it is hard.
- If you stopped early, say so and say why.

## Suggest an object

Think something will beat it? [Tell us what](https://github.com/arushis1212/robot-friendly/issues/new?template=suggest-an-object.yml). It should fit inside a 40 mm circle, stand 10 to 25 mm tall, be no taller than its narrowest width and weigh 20 g or less. Awkward is good.

## Try the printed parts

Print the foot and the main dish from [parts](parts/README.md). Drop things in, off centre, and tell us what jams, trips or slides. Say which plastic and printer you used, and whether you lined the dish with tape.

## Correct something

If a claim is wrong, a link is dead or a step is confusing, please open an issue. "I got stuck at step 3" is a perfectly good one.

## Change a file

1. Fork the repo and make your change.
2. If you changed a part, run `python3 parts/source/test_parts.py`. If you changed the planner or score page, run `node --test` in both `plan/` and `score/`. For simulation changes follow the [drop lab checks](lab/README.md) and [rerun guide](parts/source/rerun.md).
3. Open a pull request that says what changed and why.

**Please keep it safe.** Small objects can choke children under three. Unplug a claw machine before you open it. Use player codes. Cover all names, faces, addresses and other identifying details before sharing a photo. Check CSV names too.
