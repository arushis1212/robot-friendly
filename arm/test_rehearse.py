"""Offline checks. The traces below are invented for the tests."""
import csv
import io
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path

import rehearse


class RehearsalTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.directory = Path(folder.name)
        with Path(__file__).with_name("fictional.csv").open(newline="") as stream:
            self.rows = list(csv.DictReader(stream))
        for row in self.rows:
            row.update(source="measured", episode="sample-7", object="spare")
        self.ref = self.write("first.csv")

    def write(self, name, rows=None):
        path = self.directory / name
        with path.open("w", newline="") as stream:
            writer = csv.DictWriter(stream, fieldnames=self.rows[0])
            writer.writeheader()
            writer.writerows(self.rows if rows is None else rows)
        return path

    def call(self, *args):
        out, err = io.StringIO(), io.StringIO()
        with redirect_stdout(out), redirect_stderr(err):
            code = rehearse.main([str(v) for v in args])
        return code, out.getvalue() + err.getvalue()

    def check(self, *others, tol=2):
        return self.call("check", self.ref, *others, "--tolerance-mm", tol)

    def test_fictional_demo_reports_no_results(self):
        code, text = self.call("demo")
        self.assertEqual(code, 0)
        self.assertIn("FICTIONAL", text)
        self.assertIn("back2", text)
        self.assertIn("No arm", text)

    def test_blank_template_has_only_stage_labels_and_source(self):
        path = self.directory / "new.csv"
        self.assertEqual(self.call("template", path)[0], 0)
        with path.open(newline="") as file:
            rows = list(csv.DictReader(file))
        self.assertEqual([r["phase"] for r in rows], [r["phase"] for r in self.rows])
        for row in rows:
            self.assertEqual(row.pop("source"), "measured")
            row.pop("phase")
            self.assertFalse(any(row.values()))
        self.assertNotEqual(self.call("check", path, "--tolerance-mm", 1)[0], 0)

    def test_template_never_overwrites_a_log(self):
        original = self.ref.read_bytes()
        self.assertNotEqual(self.call("template", self.ref)[0], 0)
        self.assertEqual(self.ref.read_bytes(), original)

    def test_known_demo_is_rejected_as_measured(self):
        demo = Path(__file__).with_name("fictional.csv")
        code, message = self.check(demo)
        self.assertNotEqual(code, 0)
        self.assertIn("measured", message)

    def test_same_episode_multiple_objects(self):
        for row in self.rows:
            row["object"] = "box"
            row["seconds"] = str(float(row["seconds"]) * 1.02)
        self.rows[3]["z_mm"] = "61"
        code, message = self.check(self.write("again.csv"))
        self.assertEqual(code, 0, message)
        self.assertIn("box", message)
        self.assertIn("1.00 mm", message)

    def test_bad_measurements_stop_at_stage(self):
        for stage, column, value in [
            ("align", "x_mm", "7"), ("hold", "jaw", "open"),
            ("lift", "z_mm", "53"), ("out1", "held", "no"),
            ("back1", "seconds", "0"), ("out2", "x_mm", "0"),
            ("out1", "y_mm", "-200"), ("out2", "z_mm", "5"),
            ("back2", "x_mm", "12"), ("arrive", "y_mm", "NaN"),
            ("lower", "z_mm", "inf"), ("lower", "x_mm", "0"),
            ("release", "held", "yes"), ("home", "y_mm", "1000"),
            ("home", "episode", "edited"), ("home", "object", "other"),
            ("home", "source", "fictional"),
            ("rest", "seconds", "-0.5"), ("retreat", "y_mm", "0"),
            ("rest", "object", "a\nb"),
        ]:
            with self.subTest(stage=stage, column=column):
                rows = [dict(r) for r in self.rows]
                next(row for row in rows if row["phase"] == stage)[column] = value
                code, msg = self.call("check", self.write("bad.csv", rows), "--tolerance-mm", 2)
                self.assertNotEqual(code, 0)
                self.assertIn(stage, msg)

    def test_each_swing_must_approach_but_stop_short_of_dish_two(self):
        for x, y in [(5, 200), (208, 0), (206.49, 0)]:
            with self.subTest(x=x, y=y):
                rows = [dict(r) for r in self.rows]
                next(row for row in rows if row["phase"] == "out1").update(x_mm=x, y_mm=y)
                code, msg = self.call("check", self.write("swing.csv", rows), "--tolerance-mm", 2)
                self.assertNotEqual(code, 0)
                self.assertIn("out1", msg)

    def test_repeat_requires_matching_episode_and_path(self):
        for row in self.rows:
            row["episode"] = "other"
        self.assertNotEqual(self.check(self.write("new.csv"))[0], 0)
        for row in self.rows:
            row["episode"] = "sample-7"
            if row["phase"].startswith("out"):
                row["x_mm"] = "72"
        code, message = self.check(self.write("changed.csv"))
        self.assertNotEqual(code, 0)
        self.assertIn("out1", message)

    def test_demo_cannot_be_mixed_into_reference(self):
        for row in self.rows:
            row["source"] = "fictional"
        path = self.write("demo.csv")
        self.assertNotEqual(self.call("check", path, "--tolerance-mm", 1)[0], 0)

    def test_incomplete_extra_swapped_or_bad_header(self):
        for rows in (self.rows[:-1], self.rows + self.rows[:1], list(reversed(self.rows)), []):
            with self.subTest(row_count=len(rows)):
                self.assertNotEqual(self.check(self.write("broken.csv", rows))[0], 0)
        for text in ("", "kind,object\nmeasured,sample\n", self.ref.read_text().replace("spare", "oops,extra", 1)):
            bad = self.directory / "malformed.csv"
            bad.write_text(text)
            self.assertNotEqual(self.check(bad)[0], 0)

    def test_bad_tolerance_or_missing_log(self):
        for tol in (0, -1, "nan", "inf", 60):
            self.assertNotEqual(self.check(tol=tol)[0], 0)
        self.assertNotEqual(self.check(self.directory / "missing.csv")[0], 0)


if __name__ == "__main__":
    unittest.main()
