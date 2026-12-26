"""Check a stand rehearsal on paper. No device access or motor commands."""
import argparse
import csv
from dataclasses import dataclass
from math import cos, dist, isfinite, radians, sin
from pathlib import Path
import sys


FIELDS = "source episode object phase seconds x_mm y_mm z_mm jaw held".split()
PHASES = "rest align hold lift out1 back1 out2 back2 arrive lower release retreat home".split()
CARRY = PHASES[PHASES.index("hold"):PHASES.index("release")]
# Centres of the two dishes on the printed board. All lengths are millimetres.
SPAN = 2 * 180 * sin(radians(35))
SOURCE_FROM_BACK = 68.2 + 180 * cos(radians(35))
BOARD_DEPTH = 11 * 25.4
LIFT = 60
TARGETS = {
    "align": (0, 0, 0), "hold": (0, 0, 0),
    "lift": (0, 0, LIFT), "back1": (0, 0, LIFT), "back2": (0, 0, LIFT),
    "arrive": (SPAN, 0, LIFT), "lower": (SPAN, 0, 0), "release": (SPAN, 0, 0),
}


@dataclass(frozen=True)
class Mark:
    seconds: float
    xyz: tuple
    episode: str
    item: str


def read_mark(row, phase, source, previous):
    if len(row) != len(FIELDS) or any(not value.strip() for value in row):
        raise ValueError("fill all ten columns, one checkpoint per row")
    kind, episode, item, step, seconds, x, y, z, jaw, held = map(str.strip, row)
    if step != phase:
        raise ValueError(f"found {step} out of order")
    if kind != source:
        raise ValueError(f"expected {source} observations only")
    if previous and (episode, item) != (previous.episode, previous.item):
        raise ValueError("episode and object must stay the same throughout a file")
    if any(not s.isprintable() for s in (episode, item)):
        raise ValueError("use plain text for episode and object")
    time, *coords = map(float, (seconds, x, y, z))
    if not all(isfinite(number) for number in [time, *coords]):
        raise ValueError("use finite numbers for time and position")
    if (previous and time <= previous.seconds) or (not previous and time != 0):
        raise ValueError("start at zero seconds and increase time at every checkpoint")
    expected = ("closed", "yes") if phase in CARRY else ("open", "no")
    if (jaw, held) != expected:
        raise ValueError(f"expected jaw={expected[0]}, held={expected[1]}")
    return Mark(time, tuple(coords), episode, item)


def check_position(phase, xyz, marks, tolerance):
    target = TARGETS.get(phase)
    if phase == "home":
        target = marks["rest"].xyz
    if target and dist(xyz, target) > tolerance:
        raise ValueError(f"missed the board target by {dist(xyz, target):.2f} mm")
    if phase.startswith("out"):
        # One swing goes toward the other dish and returns over the first.
        x, y, z = xyz
        # As on the trial planner, positive Y goes away from the observer.
        if not 0 <= SOURCE_FROM_BACK - y <= BOARD_DEPTH:
            raise ValueError("swing checkpoint is off the printed board")
        if (not 2 * tolerance < x < SPAN - tolerance or
                dist((x, y), (SPAN, 0)) >= SPAN or abs(z - LIFT) > tolerance):
            raise ValueError("expected a distinct swing toward the other dish at lift height")
    if phase == "retreat" and dist(xyz, marks["release"].xyz) <= tolerance:
        raise ValueError("no visible withdrawal after release")


def read_trace(path, source, tolerance, reference=None):
    marks = {}
    previous = None
    with path.open(encoding="utf-8-sig", newline="") as stream:
        rows = csv.reader(stream, strict=True)
        if next(rows, None) != FIELDS:
            raise ValueError(f"{path.name} needs the exact template header")
        for phase in PHASES:
            try:
                mark = read_mark(next(rows, []), phase, source, previous)
                check_position(phase, mark.xyz, marks, tolerance)
                if reference:
                    if mark.episode != reference[phase].episode:
                        raise ValueError("different episode from the frozen reference")
                    if dist(mark.xyz, reference[phase].xyz) > tolerance:
                        raise ValueError("path differs from the frozen reference")
            except ValueError as error:
                raise ValueError(f"{path.name} at {phase}: {error}") from error
            marks[phase] = previous = mark
        if next(rows, None) is not None:
            raise ValueError(f"{path.name} has extra rows after home")
    return marks


def demo():
    """Walk the fictional trace in time order, without real-time delays."""
    marks = read_trace(Path(__file__).with_name("fictional.csv"), "fictional", 0.01)
    print("FICTIONAL rehearsal. No arm moves and no trial is scored.")
    print(" seconds  checkpoint   jaw       x (mm)   y (mm)   z (mm)")
    for phase, mark in marks.items():
        jaw = "closed" if phase in CARRY else "open"
        coords = " ".join(f"{n:8.2f}" for n in mark.xyz)
        print(f"{mark.seconds:8.2f}  {phase:12} {jaw:7} {coords}")


def template(path):
    with path.open("x", encoding="utf-8", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=FIELDS)
        writer.writeheader()
        for phase in PHASES:
            writer.writerow({"source": "measured", "phase": phase})
    print(f"Created {path.name}. Fill only from observations of one rehearsal.")


def check(paths, tolerance):
    if not 0 < tolerance < LIFT / 2:
        raise ValueError("choose a positive tolerance below half the lift (30 mm)")
    reference = None
    for path in paths:
        marks = read_trace(path, "measured", tolerance, reference)
        report = "reference"
        if reference:
            worst = max(dist(marks[p].xyz, reference[p].xyz) for p in PHASES)
            report = f"largest difference from reference {worst:.2f} mm"
        else:
            reference = marks
        last = marks["home"]
        print(f"{path.name} ({last.item}, episode {last.episode}) {last.seconds:g} s, {report}")
    print("Checkpoints consistent. This cannot establish safety or score a win.")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("demo", help="read a fictional practice run")
    blank = sub.add_parser("template", help="create a blank observation sheet")
    blank.add_argument("file", type=Path)
    validate = sub.add_parser("check", help="compare measured repeats with the first file")
    validate.add_argument("files", type=Path, nargs="+", metavar="CSV")
    validate.add_argument("--tolerance-mm", required=True, type=float)
    args = parser.parse_args(argv)
    try:
        if args.command == "demo":
            demo()
        elif args.command == "template":
            template(args.file)
        else:
            check(args.files, args.tolerance_mm)
    except (OSError, csv.Error, ValueError) as error:
        print(f"Stopped. {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
