"""List or resume the current Blender drops. The default only reads saved results."""
import argparse
import csv
import math
import os
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import NamedTuple

import drop_report as report


class Job(NamedTuple):
    kit: str
    surface: str
    name: str
    friction: float

    @property
    def filename(self):
        return ("piece-" + "-".join(map(str, self)) + ".csv").replace(" ", "_")


JOBS = tuple(Job(kit, surface, name, friction)
             for kit, plan in report.KITS.items()
             for surface, objects in plan["sets"].items() if surface != report.FIRST_DISH
             for name in objects for friction in report.FRICTIONS)


def validate_outcome(job, row):
    ball = row["end_ball_offset_mm"]
    if bool(ball) != job.name.startswith("foot "):
        raise ValueError("unexpected or missing ball measurement")
    offset, lean, height = (float(row[k]) for k in report.COLUMNS[7:10])
    values = (offset, lean, height, float(ball or 0))
    if not all(map(math.isfinite, values)) or min(offset, float(ball or 0)) < 0 or not 0 <= lean <= 180:
        raise ValueError("invalid landing measurement")
    moving, won = row["still_moving"], row["success"]
    if any(v not in ("yes", "no") for v in (moving, won)):
        raise ValueError("incomplete outcome")
    # Values in a piece have already been rounded. A near miss can round to the limit.
    reach, upright = report.KITS[job.kit]["near"], report.UPRIGHT_LIMIT_DEGREES
    if won == "yes" and (moving == "yes" or offset > reach or lean > upright):
        raise ValueError("landing contradicts measurements")
    if won == "no" and moving == "no" and offset < reach and lean < upright:
        raise ValueError("miss contradicts measurements")


def validate(path, job):
    remaining = set(report.cases_for(job.kit, job.surface, (job.friction,), (job.name,)))
    try:
        if path.is_symlink() or not path.is_file():
            raise ValueError("expected a regular CSV file")
        with path.open(encoding="utf-8", newline="") as handle:
            rows = csv.reader(handle, strict=True)
            if tuple(next(rows, ())) != report.COLUMNS:
                raise ValueError("wrong or missing header")
            for cells in rows:
                if len(cells) != len(report.COLUMNS) or cells[:2] != [job.kit, job.surface]:
                    raise ValueError(f"wrong columns or surface on line {rows.line_num}")
                row = dict(zip(report.COLUMNS, cells))
                case = report.case_key(row)
                if case not in remaining:
                    raise ValueError(f"unexpected or repeated case on line {rows.line_num}")
                remaining.remove(case)
                validate_outcome(job, row)
        if remaining:
            raise ValueError(f"{len(remaining)} cases missing")
    except (OSError, ValueError, csv.Error) as error:
        raise ValueError(f"{job.filename} — {error}") from None


def missing(work, jobs):
    if work.exists() and not work.is_dir():
        raise ValueError("--work must be a folder")
    known = {job.filename: job for job in JOBS}
    present = set()
    for path in sorted(work.glob("piece-*.csv")):
        if path.name not in known:
            raise ValueError(f"unexpected piece {path.name}. Keep other runs in a separate folder")
        job = known[path.name]
        validate(path, job)
        present.add(job)
    return [job for job in jobs if job not in present]


def run_one(work, job, blender):
    script = Path(__file__).resolve().with_name("drop_sim.py")
    print(f"Starting {job.filename}", flush=True)
    with tempfile.TemporaryDirectory(dir=work, prefix=".drop-") as folder:
        command = [blender, "-b", "--factory-startup", "--python-exit-code", "1", "-P",
                   str(script), "--", "run", job.kit, job.surface, "--object", job.name,
                   "--friction", str(job.friction), "--work", str(Path(folder).resolve())]
        subprocess.run(command, check=True)
        candidate = Path(folder) / job.filename
        validate(candidate, job)
        # A hard link publishes the whole validated file only if the target is still free.
        os.link(candidate, work / job.filename)
    print(f"Saved {job.filename}", flush=True)


def execute(work, jobs, options):
    work.mkdir(parents=True, exist_ok=True)
    lock = work / ".run-grid.lock"
    try:
        lock.touch(exist_ok=False)
    except FileExistsError:
        raise ValueError("another run may be active. Check .run-grid.lock first") from None
    try:
        check = work / report.CHECK_NAME
        if check.exists() and not check.read_text().startswith("The slope check passed."):
            raise ValueError("check.txt does not show a passing physics check")
        pending = missing(work, jobs)
        with ThreadPoolExecutor(max_workers=options.jobs) as pool:
            # Small batches stop new work after a failure and let active pieces finish.
            for start in range(0, len(pending), options.jobs):
                batch = pending[start:start + options.jobs]
                tasks = [pool.submit(run_one, work, job, options.blender) for job in batch]
                for task in tasks:
                    task.result()
    finally:
        lock.unlink()


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("--work", type=Path, required=True, help="dedicated folder for individual CSVs")
    parser.add_argument("--only", nargs=4, metavar=("KIT", "SURFACE", "OBJECT", "FRICTION"),
                        help="select one planned piece")
    parser.add_argument("--jobs", type=int, choices=range(1, 5), default=1,
                        help="maximum simultaneous Blender jobs (default 1)")
    parser.add_argument("--blender", default="blender", help="Blender executable name or path")
    action = parser.add_mutually_exclusive_group()
    action.add_argument("--check", action="store_true", help="exit 1 if any selected piece is missing")
    action.add_argument("--run", action="store_true", help="start Blender for selected missing pieces")
    options = parser.parse_args(argv)
    try:
        jobs = JOBS
        if options.only:
            kit, surface, name, friction = options.only
            selected = Job(kit, surface, name, float(friction))
            if selected not in jobs:
                parser.error("the requested combination is outside the current grid")
            jobs = (selected,)
        if options.run:
            execute(options.work, jobs, options)
        pending = missing(options.work, jobs)
        for job in pending:
            print(f"Missing {job.filename}")
        print(f"{len(jobs) - len(pending)} complete, {len(pending)} missing.")
        if not options.run:
            print("Read-only. Add --run to start missing pieces.")
        return int(bool(pending) and (options.check or options.run))
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    sys.exit(main())
