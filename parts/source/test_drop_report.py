"""Check the simulator's reporting and stop conditions without loading Blender."""
import csv
import io
import sys
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import MagicMock, patch

# The command entry point needs Blender types for annotations. No physics runs here.
with patch.dict(sys.modules, {key: MagicMock() for key in ("bpy", "mathutils", "mathutils.bvhtree")}):
    import drop_sim as sim


def drops(names, label="dish", frictions=(0.2, 0.3), kit="towel", limit=12):
    for case in sim.cases_for(kit, label, frictions, names):
        if case[2] <= limit:
            yield dict(zip(sim.COLUMNS, (kit, label, *case, 0, 0, 2, 1.58, "no", "yes")))


class TestDropReport(unittest.TestCase):
    def setUp(self):
        work = tempfile.TemporaryDirectory()
        self.addCleanup(work.cleanup)
        self.work = Path(work.name)

    def draft(self, rows):
        sim.write_csv(rows, self.work / "piece-test.csv")
        with redirect_stdout(io.StringIO()):
            sim.write_report(self.work)
        return (self.work / "draft-page.md").read_text()

    def test_one_success_cannot_pass_a_whole_kit(self):
        text = self.draft([next(drops(sim.FOOTED))])
        self.assertIn("Incomplete", text)
        self.assertNotIn("0 of 0", text)
        self.assertNotIn("100%", text)

    def test_a_missing_friction_or_object_is_incomplete(self):
        for rows in (drops(sim.FOOTED, frictions=(0.2,)), drops(sim.FOOTED[:-1])):
            with self.subTest():
                self.assertIn("Incomplete", self.draft(rows))

    def test_unplanned_direction_cannot_replace_a_missing_direction(self):
        rows = list(drops(sim.FOOTED))
        rows[0]["direction_deg"] = 17
        self.assertIn("Incomplete", self.draft(rows))

    def test_complete_runs_exclude_the_extra_offset_and_grippy_surface(self):
        rows = list(drops(sim.FOOTED, frictions=(0.2, 0.3, 0.45), limit=16))
        rows += list(drops(sim.STANDS, kit="handle", limit=20))
        for row in rows:
            if row["friction"] == 0.45 or row["offset_mm"] > 12:
                row["success"] = "no"
        text = self.draft(rows)
        self.assertIn("576 of 576", text)
        self.assertIn("288 of 288", text)
        self.assertIn("432 of 432", text)
        self.assertIn("192 of 192", text)
        self.assertIn("1.58 mm", text)
        self.assertNotIn("0 of 0", text)
        with (self.work / "all-drops.csv").open(newline="") as f:
            self.assertEqual(len(list(csv.DictReader(f))), len(rows))

    def test_five_misses_in_one_group_fail_even_when_the_average_passes(self):
        rows = list(drops(sim.FOOTED))
        for row in rows[:5]:
            row["success"] = "no"
        text = self.draft(rows)
        self.assertIn("571 of 576", text)
        self.assertIn("does not pass", text)

    def test_first_dish_keeps_its_own_limit_and_counts_motion_separately(self):
        names = sim.KITS["towel"]["sets"][sim.FIRST_DISH]
        rows = list(drops(names, label=sim.FIRST_DISH))
        rows[0].update(success="no", end_lean_deg=12, still_moving="yes")
        rows[1].update(success="no", end_lean_deg=31, still_moving="yes")
        text = self.draft(rows)
        self.assertIn("94 of 96", text)
        self.assertIn("ball", text)
        self.assertIn("2 were still moving", text)
        self.assertNotIn("stopped leaning", text)
        self.assertNotIn("bare objects went straight", text)

    def test_repeated_cases_rejected_even_when_number_format_differs(self):
        row = next(drops(sim.FOOTED))
        with self.assertRaisesRegex(ValueError, "twice"):
            self.draft([row, dict(row, friction="0.20")])

    def test_truncated_outcome_is_not_silently_counted_as_a_miss(self):
        row = next(drops(sim.FOOTED))
        with self.assertRaisesRegex(ValueError, "incomplete outcome"):
            self.draft([dict(row, success="")])

    def test_failed_saved_check_blocks_a_fresh_report(self):
        (self.work / "check.txt").write_text("The slope check FAILED, so do not trust the results.")
        with self.assertRaisesRegex(RuntimeError, "checks failed"):
            self.draft(drops(sim.FOOTED))
        self.assertFalse((self.work / "draft-page.md").exists())

    def test_whole_percent_does_not_round_down_twice(self):
        rows = [{"success": "yes"}] * 57 + [{"success": "no"}] * 43
        self.assertEqual(sim.percent(rows), "57%")
        self.assertEqual(sim.percent(rows[:60]), "95%")
        self.assertEqual(sim.percent([]), "not run")

    def test_failed_checks_halt_before_running_drops(self):
        for job in ("check", "all"):
            with self.subTest(job=job), patch.object(sys, "argv", ["program", "--", job]), \
                    patch.object(sim, "run_checks", return_value=False), \
                    patch.object(sim, "surface_for") as surface, patch.object(sim, "run_piece"), \
                    patch.object(sim, "write_report"):
                with self.assertRaisesRegex(RuntimeError, "checks failed"):
                    sim.main()
                surface.assert_not_called()


if __name__ == "__main__":
    unittest.main()
