# Rehearse one grip on an SO-101

Try the sequence on paper before buying hardware. This offline tool reads a checkpoint log. It cannot move a motor, calculate a safe path or tell you whether a real arm will hold the load. **No physical trial has been run.**

## Walk through the move

From the top of the repository, with Python 3.9 or newer, run

```sh
python3 arm/rehearse.py demo
```

Follow the rows with a pencil on the [board layout](../sheets/arm-board-layout.pdf). Use dish 1 as the source and dish 2 as the destination. Open the [trial planner](../plan/index.html), choose **Arm** and **Rehearsal**, then find one object in set-ups B, D and F. The same stand motion must work in all three.

The [example](fictional.csv) uses invented times and positions. It shows the order only. It contains no motor angles, commands, measured results or physics predictions.

## Teach and freeze a real move

Start with the [handle test's fit, slide and grip checks](../tests/handle-test.md). The following route uses a calibrated follower and a separate leader arm to demonstrate the motion. A leader may add to the budget.

1. Follow the [official SO-101 guide](https://huggingface.co/docs/lerobot/so101) for your hardware. Keep the same arm IDs and calibration throughout. Secure the board, check clearances and verify the start pose. Supervise every movement with a power cutoff accessible. Isolate power before reaching in.
2. With spare objects, use [LeRobot's recording procedure](https://huggingface.co/docs/lerobot/il_robots) to teach one stand transfer. Check your version's options first. For a local recording use `lerobot-record` with `--dataset.push_to_hub=False` and `--dataset.num_episodes=1`. Leave camera inputs out for this test. Confirm local storage and camera-free operation before recording.
3. Start at rest, approach the stem, close and lift 60 mm. For each swing, move partway towards the second dish and back over the first. Do this twice, transfer, lower, release, withdraw and return to rest. Choose the swing and approach on your actual rig. Check the measured lift, the grip and the entire swept area separately.
4. Save the exact local dataset ID, episode number, calibration and recording rate. Check the actual recording cadence. [LeRobot replay](https://huggingface.co/docs/lerobot/il_robots#replay-an-episode) sends recorded actions to hardware. Only after a supervised clearance check, use `lerobot-replay` with that same follower ID, dataset ID and episode, from the matching start pose. Stop on a slip, wrong start, unexpected motion or obstruction.
5. Once the spare-object runs are repeatable, freeze that recording before selecting test objects. Keep a backup. A different calibration, grip or recording starts a new series.

## Check a practice log

Create separate blank forms for the reference rehearsal and a repeat. The files must be new.

```sh
python3 arm/rehearse.py template arm/practice-reference.csv
python3 arm/rehearse.py template arm/practice-repeat.csv
```

Fill one row per checkpoint from measurements of the jaw centre. Use the same short label for the frozen recording in `episode`, including its episode number. Keep one object per file. Start elapsed seconds at zero. Record `open` or `closed` and separately whether the load is held (`yes` or `no`). Keep failed observations unchanged.

Use millimetres from the intended grip point at dish 1. Positive X is right, Y is away from you and Z is up. Dish 2 is about 206.49 mm to the right. Use the same fixture heights. These are board coordinates. Raw LeRobot actions and servo readings require separate measurement or calibration before comparison.

Choose a measurement tolerance **before** measuring. The 2 mm here illustrates the command only.

```sh
python3 arm/rehearse.py check arm/practice-reference.csv arm/practice-repeat.csv --tolerance-mm 2
```

The checker stops at the first missing or inconsistent step. It checks time order, grip and load labels, lift, both swings, set-down, withdrawal, return and deviations from the reference. Each swing must move right by more than twice the tolerance, bring the grip closer to dish 2 and stop at least one tolerance short of its centre along X. It cannot check motion between samples, validate joint limits or establish that two matching labels identify the same recording.

## Start the matched trials

In the planner select **Arm → My objects**. Enter 20 eligible names and the 100 placement errors from five people. Save one schedule. Each object's four starts repeat across A through F. Apply the listed offsets to the **object**, leaving the stored motion unchanged.

| Set-ups | Recording | Helper |
|---|---|---|
| A, C, E | One taught for that bare object | E only |
| B, D, F | The frozen stand recording for every object | F only |

Follow the shuffled order. In E and F a second grab after a miss stays in the same trial. Keep observation notes with the schedule. Enter only real outcomes on the [score page](../score/README.md). Leave practice logs and schedules separate from the 480 scores.
