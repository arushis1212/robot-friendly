"""Check resumable simulation jobs without starting Blender."""
import csv
import io
import subprocess
import tempfile
import unittest
from contextlib import redirect_stdout, redirect_stderr
from pathlib import Path
from unittest.mock import patch

import drop_report as report
import run_grid as grid


SMALL = ("towel", "small dish", "bare 25x25", "0.3")
FOOT = ("towel", "dish", "foot 25x25", "0.45")


def write_piece(work, job, change=None):
    rows = []
    for case in report.cases_for(job.kit, job.surface, (job.friction,), (job.name,)):
        ball = 0 if job.name.startswith("foot ") else ""
        rows.append([job.kit, job.surface, *case, 0, 0, 2, ball, "no", "yes"])
    if change:
        change(rows)
    with (work / job.filename).open("w", newline="") as handle:
        writer = csv.writer(handle)
        writer.writerow(report.COLUMNS)
        writer.writerows(rows)


def fake_blender(command, **options):
    """Simulate only the file interface, with an invented grid in a temporary folder."""
    work = Path(command[command.index("--work") + 1])
    pos = command.index("run")
    kit, surface = command[pos + 1:pos + 3]
    job = grid.Job(kit, surface, command[command.index("--object") + 1],
                   float(command[command.index("--friction") + 1]))
    write_piece(work, job)


class RunGridTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.work = Path(folder.name) / "with spaces"
        mock = patch.object(grid.subprocess, "run", side_effect=fake_blender)
        self.blender = mock.start()
        self.addCleanup(mock.stop)

    def run_cli(self, *args):
        capture = io.StringIO()
        with redirect_stdout(capture), redirect_stderr(capture):
            try:
                code = grid.main(["--work", str(self.work), *args])
            except SystemExit as exc:
                code = exc.code
        return code, capture.getvalue()

    def test_default_is_read_only_and_lists_all_current_pieces(self):
        code, text = self.run_cli()
        self.assertEqual(code, 0)
        self.assertIn("54 missing", text)
        self.assertIn("piece-towel-small_dish-bare_25x25-0.3.csv", text)
        self.assertNotIn("first_dish", text)
        self.assertFalse(self.work.exists())
        self.blender.assert_not_called()

    def test_check_exits_one_when_selected_piece_is_missing(self):
        code, text = self.run_cli("--check", "--only", *SMALL)
        self.assertEqual(code, 1)
        self.assertIn("1 missing", text)
        self.assertNotIn("piece-handle", text)
        self.blender.assert_not_called()

    def test_one_run_uses_a_new_folder_and_resumes_without_overwriting(self):
        args = ("--only", *SMALL, "--run", "--blender", "a folder/blender")
        self.assertEqual(self.run_cli(*args)[0], 0)
        command = self.blender.call_args.args[0]
        self.assertEqual(command[0], "a folder/blender")
        self.assertEqual(command[command.index("--python-exit-code") + 1], "1")
        self.assertNotEqual(command[command.index("--work") + 1], str(self.work))
        self.assertTrue(self.blender.call_args.kwargs["check"])
        self.assertEqual(self.run_cli("--check", "--only", *SMALL)[0], 0)
        self.assertEqual(self.run_cli(*args)[0], 0)
        self.blender.assert_called_once()

    def test_parallel_full_run_and_resume(self):
        code, text = self.run_cli("--run", "--jobs", "4")
        self.assertEqual(code, 0, text)
        self.assertEqual(self.blender.call_count, 54)
        self.assertEqual(len(list(self.work.glob("piece-*.csv"))), 54)
        self.assertEqual(len(report.read_pieces(self.work)), 6480)
        self.assertEqual(self.run_cli("--check")[0], 0)
        self.assertEqual(self.run_cli("--run")[0], 0)
        self.assertEqual(self.blender.call_count, 54)

    def test_excludes_invalid_selections_and_parallel_counts(self):
        for args in (("--jobs", "0"), ("--jobs", "5"), ("--only", *SMALL[:3], "0.4"),
                     ("--only", "handle", *SMALL[1:]), ("--check", "--run")):
            with self.subTest(args=args):
                self.assertEqual(self.run_cli(*args)[0], 2)
        self.blender.assert_not_called()

    def test_incomplete_wrong_or_duplicated_rows_are_never_skipped_or_replaced(self):
        self.work.mkdir()
        job = grid.Job("towel", "dish", "foot 25x25", 0.45)
        changes = [lambda rows: rows.pop(), lambda rows: rows.append(rows[0]),
                   lambda rows: rows.__setitem__(0, rows[1])]
        for index, value in [(0, "handle"), (1, "flat"), (2, "bare 25x25"), (3, "0.3"),
                             (7, "NaN"), (8, "-4"), (9, "inf"), (10, ""), (11, "yes"), (12, "")]:
            changes.append(lambda rows, i=index, v=value: rows[2].__setitem__(i, v))
        for change in changes:
            write_piece(self.work, job, change)
            path = self.work / job.filename
            original = path.read_bytes()
            code, text = self.run_cli("--run")
            self.assertEqual(code, 2, text)
            self.assertIn(job.filename, text)
            self.assertEqual(path.read_bytes(), original)
        self.blender.assert_not_called()

    def test_bad_headers_or_unknown_batches_stop_before_running(self):
        self.work.mkdir()
        for filename in ("piece-handle-dish-all-all.csv", "piece-towel-dish-foot_25x25-0.45.csv"):
            path = self.work / filename
            path.write_text("partial")
            self.assertEqual(self.run_cli("--run")[0], 2)
            self.assertEqual(path.read_text(), "partial")
            path.unlink()
        self.blender.assert_not_called()

    def test_interrupted_or_bad_output_never_looks_complete(self):
        def partial(command, **kwargs):
            work = Path(command[command.index("--work") + 1])
            (work / "piece-towel-dish-foot_25x25-0.45.csv").write_text("partial")
        for failure in (partial, FileNotFoundError(), subprocess.CalledProcessError(1, "blender")):
            self.blender.side_effect = failure
            self.assertEqual(self.run_cli("--run", "--only", *FOOT)[0], 2)
            self.assertFalse(list(self.work.glob("piece-*.csv")))
        self.blender.side_effect = fake_blender
        self.assertEqual(self.run_cli("--run", "--only", *FOOT)[0], 0)

    def test_collision_before_publication_preserves_the_other_copy(self):
        path = self.work / "piece-towel-dish-foot_25x25-0.45.csv"

        def race(command, **kwargs):
            fake_blender(command, **kwargs)
            path.write_text("other copy")
        self.blender.side_effect = race
        self.assertEqual(self.run_cli("--run", "--only", *FOOT)[0], 2)
        self.assertEqual(path.read_text(), "other copy")

    def test_existing_lock_and_failed_physics_check_block_execution(self):
        self.work.mkdir()
        for filename in (".run-grid.lock", "check.txt"):
            path = self.work / filename
            path.write_text("FAILED")
            self.assertEqual(self.run_cli("--run", "--only", *FOOT)[0], 2)
            self.assertEqual(path.read_text(), "FAILED")
            path.unlink()
        self.blender.assert_not_called()


if __name__ == "__main__":
    unittest.main()
