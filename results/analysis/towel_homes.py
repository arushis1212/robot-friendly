"""Compare one complete towel-test round per home, offline, using Python 3.9+."""
import argparse
import csv
import math
import re
import statistics
import sys
import unicodedata
from pathlib import Path
from typing import NamedTuple

SETUPS = "ABCDEFGH"
HEADER = ["test", "try", "setup", "object", "result"]
CONTRASTS = ("D-A", "D-best", "H-D", "D-B", "D-C", "E-A", "F-E", "D-E",
             "B-A", "C-A", "F-B", "G-C", "H-G", "G-E", "H-F")


def object_label(value):
    """Undo the spreadsheet escape in score.js and detect ambiguous names."""
    if re.match(r"^'+[=+@-]", value):
        value = value[1:]
    if not 1 <= len(value) <= 60 or value != " ".join(value.split()):
        raise ValueError("use a nonblank object label of up to 60 characters")
    if any(unicodedata.category(c) in ("Cc", "Cf", "Cs") for c in value):
        raise ValueError("remove hidden characters from the object label")
    return unicodedata.normalize("NFKC", value).casefold()


def read_home(path):
    """Return the eight matched outcomes per object. Never infer identity from order."""
    try:
        return read_rows(path)
    except (OSError, UnicodeError, csv.Error):
        raise ValueError("cannot read this UTF-8 CSV") from None


def read_rows(path):
    objects, names = {}, {}
    with path.open(encoding="utf-8-sig", newline="") as handle:
        reader = csv.reader(handle, strict=True)
        if next(reader, None) != HEADER:
            raise ValueError("expected the score page header test,try,setup,object,result")
        for i, row in enumerate(reader, 1):
            if i > 80:
                raise ValueError("more than 80 tries. Keep the 320-try run separate")
            if len(row) != 5:
                raise ValueError(f"try {i} needs exactly five columns")
            test, number, setup, name, result = row
            if test != "towel" or number != str(i):
                raise ValueError(f"expected towel try {i}, in sequence")
            if len(setup) != 1 or setup not in SETUPS or result not in ("win", "lose"):
                raise ValueError(f"try {i} needs one set-up A to H and win or lose")
            try:
                key = object_label(name)
            except ValueError as error:
                raise ValueError(f"try {i} — {error}") from None
            if names.setdefault(key, name) != name:
                raise ValueError(f"try {i} has a near-duplicate label. Check case and spelling")
            outcomes = objects.setdefault(key, {})
            if setup in outcomes:
                raise ValueError(f"try {i} repeats an object in set-up {setup}")
            outcomes[setup] = int(result == "win")
    if len(objects) != 10 or any(len(row) != 8 for row in objects.values()):
        raise ValueError("need 10 distinct objects, each with one try in A to H")
    return objects


def home_id(path):
    match = re.fullmatch(r"(?:home[-_]?)?([0-9]{1,9})\.csv", path.name, re.IGNORECASE)
    if not match or int(match[1]) < 1:
        raise ValueError("use a positive home number for the filename, e.g. home-001.csv")
    return int(match[1])


def load_homes(paths):
    homes, seen = {}, {}
    for index, path in enumerate(paths, 1):
        try:
            number = home_id(path)
        except ValueError as error:
            raise ValueError(f"file {index} — {error}") from None
        if number in homes:
            raise ValueError(f"duplicate home number {number}")
        try:
            homes[number] = read_home(path)
        except ValueError as error:
            raise ValueError(f"home {number} — {error}") from None
        # Row order and file spelling can change when someone resends an export.
        fingerprint = tuple(sorted((key, tuple(row[s] for s in SETUPS))
                                   for key, row in homes[number].items()))
        if fingerprint in seen:
            raise ValueError(f"possible duplicate data in homes {seen[fingerprint]} and {number}")
        seen[fingerprint] = number
    return dict(sorted(homes.items()))


def wins(home, setup):
    return sum(row[setup] for row in home.values())


class Contrast(NamedTuple):
    values: list
    homes: tuple
    objects: tuple


def directions(values):
    return (sum(v > 0 for v in values), values.count(0), sum(v < 0 for v in values))


def compare(homes, label):
    """Use one rival per home and keep every pair, including ties."""
    first, second = label.split("-")
    gaps, pairs = [], []
    for home in homes:
        rival = second
        if rival == "best":
            rival = "B" if wins(home, "B") > wins(home, "A") else "A"
        differences = [row[first] - row[rival] for row in home.values()]
        gaps.append(10 * sum(differences))
        pairs.extend(differences)
    return Contrast(gaps, directions(gaps), directions(pairs))


def interval(values, minimum=-100):
    """Individual two-sided 95% ranges for independent homes, in percentage points."""
    n = len(values)
    mean = statistics.mean(values)
    if n < 10 or min(values) == max(values):
        # Hoeffding's inequality uses only the possible range, even for one home.
        margin = (100 - minimum) * math.sqrt(math.log(2 / 0.05) / (2 * n))
        method = "bound"
    else:
        # Round up the Student t critical value at the smallest n of each band.
        critical = next(t for start, t in ((50, 2.01), (30, 2.05), (20, 2.10), (10, 2.27))
                        if n >= start)
        margin = critical * statistics.stdev(values) / math.sqrt(n)
        method = "t"
    return max(minimum, mean - margin), min(100, mean + margin), method


def show_range(label, values, counts="", minimum=-100):
    low, high, method = interval(values, minimum)
    left, right = math.floor(10 * low) / 10, math.ceil(10 * high) / 10
    return (f"{label:<8} {statistics.mean(values):6.1f}  {left:6.1f} to {right:6.1f}   "
            f"{method:<6} {counts}").rstrip()


def group_report(title, group):
    homes = list(group.values())
    gaps = {label: compare(homes, label) for label in CONTRASTS}
    lines = [f"\n{title} ({len(group)})", "Wins out of ten in each set-up",
             "Home      " + "".join(f"{s:>4}" for s in SETUPS)]
    for number, home in group.items():
        lines.append(f"{number:<10}" + "".join(f"{wins(home, s):4}" for s in SETUPS))
    lines.extend(["\nWithin-home differences in percentage points",
                  "Home      " + "".join(f"{label:>7}" for label in CONTRASTS)])
    for i, number in enumerate(group):
        lines.append(f"{number:<10}" + "".join(f"{gap.values[i]:7}" for gap in gaps.values()))
    lines.extend(["\nMean across homes and individual 95% ranges",
                  "Measure    Mean        Range         Method     Homes +/=/−    Objects +/=/−",
                  show_range("D (%)", [10 * wins(h, "D") for h in homes], minimum=0)])
    for label, gap in gaps.items():
        home_counts = "/".join(map(str, gap.homes))
        pair_counts = "/".join(map(str, gap.objects))
        lines.append(show_range(label, gap.values, f"{home_counts:>14} {pair_counts:>16}"))
    return lines


def report(homes, checked, registered):
    if len(set(checked)) != len(checked) or set(checked) - homes.keys():
        raise ValueError("give each checked home number once and supply its CSV")
    if registered is not None and registered < max(homes):
        raise ValueError("registered count must cover every supplied home number")
    limit = registered or max(homes)
    lines = ["Provisional towel test — one matched round per home.",
             "The study targets are D at 95% or more, D-A at least 40 points and D-best at least 10.",
             "D-best compares D with the stronger of A and B in each home (A on a tie).",
             "H-D is the advantage of seeing with the kit. F-E checks dish obstruction.",
             "Counts show the first side ahead (+), tied (=) or behind (−)."]
    if registered is None:
        lines.append("No register supplied. Gaps can be seen only through the last file number.")
    lines.append("Missing home numbers: " + missing_ids(homes, limit))
    for title, keep in (("Video checked", True), ("Unchecked", False)):
        group = {i: h for i, h in homes.items() if (i in checked) == keep}
        if group:
            lines.extend(group_report(title, group))
    lines.extend(["\nEach home has equal weight. The t ranges are estimates across homes.",
                  "The wider bound uses only the possible scores for small or constant samples.",
                  "Aim for about 50 homes. Check missing rounds and selection bias at any size.",
                  "These counts cannot establish that seeing adds nothing."])
    return "\n".join(lines)


def missing_ids(homes, limit):
    """Describe gaps without allocating a long list for a mistyped number."""
    previous, chunks = 0, []
    for current in sorted(homes) + [limit + 1]:
        if current > previous + 1:
            start, end = previous + 1, current - 1
            chunks.append(str(start) if start == end else f"{start}–{end}")
        previous = current
    return ", ".join(chunks) or "none"


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("--registered", type=int, metavar="N", help="last number assigned before play")
    parser.add_argument("--checked", type=int, action="append", default=[], metavar="ID",
                        help="home with an uncut video checked by a reviewer. Repeat per home")
    parser.add_argument("files", type=Path, nargs="+", help="one home-N.csv per home")
    args = parser.parse_args()
    try:
        print(report(load_homes(args.files), args.checked, args.registered))
    except ValueError as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
