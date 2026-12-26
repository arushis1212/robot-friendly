"""Define the drop grid and turn saved pieces into a draft, without Blender."""
import csv
from pathlib import Path
from typing import List, Sequence, Tuple

Case = Tuple[str, float, float, int, float]

CSV_NAME = "all-drops.csv"
SUMMARY_NAME = "draft-page.md"
CHECK_NAME = "check.txt"

FRICTIONS = (0.2, 0.3, 0.45)
JUDGED_FRICTIONS = (0.2, 0.3)
DIRECTIONS = tuple(range(0, 360, 45))
LEAN_DEGREES = 5.0
UPRIGHT_LIMIT_DEGREES = 3.0
FALLEN_DEGREES = 30.0
MOVING_LIMIT_MM = 0.05              # over the last tenth of a second
PASS_SHARE = 0.95
FIRST_DISH = "first dish, dropped"
TOWEL_LEANS = (0.0, LEAN_DEGREES, -LEAN_DEGREES)
STANDS = ("60 g box", "15 g box")
FOOTED = ("foot 25x25", "foot 40x20", "foot 20x12")
MARGIN = ("foot 25x40",)
OFF_CENTRE = tuple(f"{name} off 3" for name in FOOTED)

# What gets dropped where. "near" is how close to the middle counts as landed.
# "judged_to" is the biggest miss that the pass line covers.
KITS = {
    "handle": {"offsets": (0, 5, 10, 15, 20), "leans": TOWEL_LEANS, "near": 2.0, "judged_to": 10,
               "sets": {"dish": STANDS, "flat": STANDS}},
    "towel": {"offsets": (0, 4, 8, 12, 16), "leans": TOWEL_LEANS, "near": 5.0, "judged_to": 12,
              "sets": {"dish": FOOTED + MARGIN + OFF_CENTRE + ("bare 40x20",),
                       "small dish": ("bare 25x25",),
                       "flat": FOOTED + ("bare 25x25", "bare 40x20"),
                       FIRST_DISH: ("first narrow", "first wide")}},
}
COLUMNS = ("kit", "surface", "object", "friction", "offset_mm", "direction_deg",
           "start_lean_deg", "end_offset_mm", "end_lean_deg", "end_height_mm",
           "end_ball_offset_mm", "still_moving", "success")


def cases_for(kit_name: str, label: str, frictions: Sequence[float],
              names: Sequence[str]) -> List[Case]:
    kit = KITS[kit_name]
    leans = (0.0,) if label == FIRST_DISH else kit["leans"]
    return [(name, friction, offset, direction, lean)
            for name in names for friction in frictions
            for offset in kit["offsets"] for lean in leans for direction in DIRECTIONS]


# What was dropped, into what, then where to find it in the rows
TABLE_ROWS = (
    ("Objects on the shared foot, ball on top", "main dish", "towel", "dish", FOOTED),
    ("The same, stuck on 3 mm off the middle of the foot", "main dish", "towel", "dish", OFF_CENTRE),
    ("A 40 mm tall object on the foot, taller than the rules allow", "main dish",
     "towel", "dish", MARGIN),
    ("Objects on the shared foot", "flat floor", "towel", "flat", FOOTED),
    ("Bare object, 25 mm wide", "small dish", "towel", "small dish", ("bare 25x25",)),
    ("Bare object, 40 mm wide", "main dish", "towel", "dish", ("bare 40x20",)),
    ("Both bare objects", "flat floor", "towel", "flat", ("bare 25x25", "bare 40x20")),
    ("Stand with a box strapped on", "handle dish", "handle", "dish", STANDS),
    ("The same stand", "flat floor", "handle", "flat", STANDS),
)


def percent(rows: Sequence[dict]) -> str:
    """Round down once, so 94.9 never reads as 95 and 57 of 100 stays 57."""
    wins = sum(r["success"] == "yes" for r in rows)
    return f"{100 * wins // len(rows)}%" if rows else "not run"


def farthest_ball(rows: Sequence[dict]) -> str:
    """How far out the ball ended, for the ones that landed."""
    ends = [float(r["end_ball_offset_mm"]) for r in rows
            if r["end_ball_offset_mm"] != "" and r["success"] == "yes"]
    return f"{max(ends):.2f} mm" if ends else "—"


def how_it_ended(row: dict) -> str:
    if row["success"] == "yes":
        return "landed"
    if float(row["end_lean_deg"]) > FALLEN_DEGREES:
        return "tipped past 30 degrees"
    if float(row["end_lean_deg"]) > UPRIGHT_LIMIT_DEGREES:
        return "leaning"
    if float(row["end_offset_mm"]) > KITS[row["kit"]]["near"]:
        return "too far out"
    return "still moving"


def picked(rows: Sequence[dict], **wanted: object) -> List[dict]:
    return [r for r in rows if all(str(r[k]) == str(v) for k, v in wanted.items())]


def offset_limit(kit: str, label: str) -> int:
    return 8 if label == FIRST_DISH else KITS[kit]["judged_to"]


def print_table(rows: Sequence[dict], kit_name: str) -> None:
    offsets = KITS[kit_name]["offsets"]
    print("landed at misses of", offsets, "| farthest landed ball, judged misses | ends of those")
    for name in dict.fromkeys(row["object"] for row in rows):
        for friction in FRICTIONS:
            group = picked(rows, object=name, friction=friction)
            if not group:
                continue
            limit = offset_limit(kit_name, group[0]["surface"])
            near = [r for r in group if float(r["offset_mm"]) <= limit]
            cells = [f"{percent(picked(group, offset_mm=o)):>5}" for o in offsets]
            ends = [how_it_ended(r) for r in near]
            print(f"{name:17} {friction:.2f}", *cells, "|", farthest_ball(near), "|",
                  {end: ends.count(end) for end in sorted(set(ends))},
                  percent(near), "of these judged drops landed")


def write_csv(rows: Sequence[dict], path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", newline="") as handle:
        writer = csv.DictWriter(handle, COLUMNS, lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def case_key(row: dict) -> Case:
    """Treat e.g. 0.20 and 0.2 as the same friction when checking a saved run."""
    return (row["object"], float(row["friction"]), float(row["offset_mm"]),
            float(row["direction_deg"]), float(row["start_lean_deg"]))


def read_pieces(work: Path) -> List[dict]:
    rows = []
    for path in sorted(work.glob("piece-*.csv")):
        with open(path, newline="") as handle:
            reader = csv.DictReader(handle)
            if tuple(reader.fieldnames or ()) != COLUMNS:
                raise ValueError(f"{path.name} does not match the drop table")
            for row in reader:
                if row["success"] not in ("yes", "no") or row["still_moving"] not in ("yes", "no"):
                    raise ValueError(f"{path.name} has an incomplete outcome on line {reader.line_num}")
                rows.append(row)
    if not rows:
        raise ValueError("no saved pieces found. Use `run` or `all` first")
    if len({(r["kit"], r["surface"], case_key(r)) for r in rows}) < len(rows):
        raise ValueError("some drops are there twice. Do not keep a whole run and its split "
                         "pieces in the same --work folder")
    return rows


def sample(rows: Sequence[dict], kit: str, label: str, names: Sequence[str],
           frictions: Sequence[float]) -> Tuple[List[dict], str]:
    """Compare actual cases with the full plan before reporting a result."""
    limit = offset_limit(kit, label)
    planned = {case for case in cases_for(kit, label, frictions, names) if case[2] <= limit}
    chosen = [r for r in rows if r["kit"] == kit and r["surface"] == label
              and r["object"] in names and float(r["friction"]) in frictions
              and float(r["offset_mm"]) <= limit]
    if not chosen:
        return [], "not run"
    recorded = {case_key(row) for row in chosen}
    if recorded != planned:
        return chosen, f"Incomplete ({len(recorded & planned)} of {len(planned)} planned)"
    return chosen, ""


def headline(rows: Sequence[dict], title: str, kit: str, label: str, names: Sequence[str]) -> str:
    chosen, problem = sample(rows, kit, label, names, JUDGED_FRICTIONS)
    prefix = f"- **{title}** "
    if problem:
        return prefix + problem.capitalize() + "."
    failed = [r for r in chosen if r["success"] == "no"]
    missed_starts = [r for r in chosen if float(r["offset_mm"]) > 0]
    recovered = sum(r["success"] == "yes" for r in missed_starts)
    count = (f"{len(chosen) - len(failed)} of {len(chosen)} landed. "
             f"Of those released off centre, {recovered} of {len(missed_starts)} landed.")
    if label == FIRST_DISH:
        leaning = sum(UPRIGHT_LIMIT_DEGREES < float(r["end_lean_deg"]) <= FALLEN_DEGREES
                      for r in failed)
        tipped = sum(float(r["end_lean_deg"]) > FALLEN_DEGREES for r in failed)
        moving = sum(r["still_moving"] == "yes" for r in failed)
        verb = "was" if moving == 1 else "were"
        return (f"{prefix}{count} Among the failures, {leaning} leaned more than 3 degrees "
                f"but at most 30, and {tipped} tipped past 30 degrees. "
                f"Of the same {len(failed)} failures, {moving} {verb} still moving.")
    for name in names:
        for friction in JUDGED_FRICTIONS:
            group = [r for r in chosen if r["object"] == name and float(r["friction"]) == friction]
            if sum(r["success"] == "yes" for r in group) / len(group) < PASS_SHARE:
                return prefix + count + " The kit does not pass the simulation threshold."
    return prefix + count + " The kit passes the simulation threshold."


def table_lines(rows: Sequence[dict]) -> List[str]:
    lines = ["| What was dropped | Into | Smooth (0.2) | Middling (0.3) | Grippy (0.45) | "
             "Largest ball offset at 0.2 and 0.3 |", "|---|---|---|---|---|---|"]
    for text, place, kit, label, names in TABLE_ROWS:
        cells = [text, place]
        for friction in FRICTIONS:
            group, problem = sample(rows, kit, label, names, (friction,))
            cells.append(problem or percent(group))
        group, problem = sample(rows, kit, label, names, JUDGED_FRICTIONS)
        cells.append("—" if problem else farthest_ball(group))
        lines.append("| " + " | ".join(cells) + " |")
    return lines


SUMMARY = """# Simulated drop test

**This is a computer simulation with guessed friction. Nothing has been printed or tested for real.**

The [table of drops]({csv}) has {drops} rows. At the default settings, each object starts 3 mm above the first point it would touch. The simulation checks its position after 2 seconds.

## Results

{foot}
{stand}
{first}

These counts include centred starts and use friction 0.2 and 0.3. For the current kits, each object must land on at least 95 percent of the planned drops at each friction separately.

A drop counts if the base moves at most 0.05 mm over the last tenth of a second, leans at most 3 degrees and ends within 5 mm of the middle for the towel kit or 2 mm for the handle kit. It can meet these limits while sitting on the slope above the flat floor.

The first dish had a 25 mm flat centre and 35 degree slopes. The two cylinders had balls on top and no foot. One was 25 mm wide and 40 mm tall. The other was 45 mm wide and 20 mm tall. Both were outside today's limits, so this run cannot show how bare objects would do today.

## Share that landed

{table}

The table includes starts up to 12 mm off centre in the towel kit and 10 mm in the handle kit. Percentages round down. Ball offsets cover successful drops only. A dash means there is no complete set with a recorded landing for a ball.

## Physics checks

{checks}

## Limits

- Higher friction means more grip. We have not measured these surfaces.
- The eight directions are nearly copies of each other because the dishes are round. The percentages cannot predict real odds.
- The model assumes solid plastic. It simplifies the edges, ignores floor marks and screw holes and leaves out straps and layers of putty.
- Real objects are rarely neat cylinders. A hand or a claw may tilt or push the object when releasing it.
"""


def write_report(work: Path) -> None:
    rows = read_pieces(work)
    check = work / CHECK_NAME
    checks = check.read_text().strip() if check.exists() else "No check results in this folder."
    if "FAILED" in checks:
        raise RuntimeError(f"Physics checks failed. Read {CHECK_NAME} before reporting results.")
    text = SUMMARY.format(
        drops=len(rows), csv=CSV_NAME, checks=checks,
        foot=headline(rows, "Shared foot in the main dish, up to 12 mm off centre.",
                      "towel", "dish", FOOTED),
        stand=headline(rows, "Handle stand in its dish, up to 10 mm off centre.",
                       "handle", "dish", STANDS),
        first=headline(rows, "Ball on top, no foot, first dish, up to 8 mm off centre.",
                       "towel", FIRST_DISH, KITS["towel"]["sets"][FIRST_DISH]),
        table="\n".join(table_lines(rows)))
    write_csv(rows, work / CSV_NAME)
    (work / SUMMARY_NAME).write_text(text)
    print(text)
    print(f"Saved {SUMMARY_NAME} and {CSV_NAME} in the --work folder. results/ was not changed.")
