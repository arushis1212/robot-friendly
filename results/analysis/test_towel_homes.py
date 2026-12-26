"""Temporary, invented rounds exercise the reader and sums. There are no real trials here."""
import csv
import math
import random
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import towel_homes as app


def round_rows(seed, reversed_bare=False):
    """Each home has one strong bare set-up and one weak one."""
    records = []
    for index in range(10):
        name = f'item {seed}, "{index}"'
        bare = (index < 8, index >= 8)
        a, b = reversed(bare) if reversed_bare else bare
        for setup, won in zip("ABCDEFGH", (a, b, index < 6, index != 0,
                                         index < 7, index < 5, index < 6, True)):
            records.append(["towel", "", setup, name, "win" if won else "lose"])
    random.Random(seed).shuffle(records)
    for i, row in enumerate(records, 1):
        row[1] = str(i)
    return records


class HomeTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)

    def export(self, home, records, header="test,try,setup,object,result"):
        path = self.folder / f"home-{home}.csv"
        with path.open("w", newline="", encoding="utf-8-sig") as handle:
            writer = csv.writer(handle)
            writer.writerow(header.split(","))
            writer.writerows(records)
        return path

    def cli(self, *args):
        return subprocess.run([sys.executable, "-B", str(Path(app.__file__)), *map(str, args)],
                              capture_output=True, text=True, check=False)

    def test_pair_before_averaging_and_compare_against_the_same_rival(self):
        homes = [app.read_home(self.export(i, round_rows(i, i == 2))) for i in (1, 2)]
        result = app.compare(homes, "D-best")
        # Best is A in one home and B in the other. Both beat 8/10, not 5/10.
        self.assertEqual(result.values, [10, 10])
        self.assertEqual(result.homes, (2, 0, 0))
        self.assertEqual(result.objects, (4, 14, 2))
        self.assertEqual(app.compare(homes, "D-A").values, [10, 70])
        self.assertEqual(app.compare(homes, "D-B").values, [70, 10])
        self.assertEqual(app.compare(homes, "H-D").values, [10, 10])
        self.assertEqual(app.compare(homes, "F-E").values, [-20, -20])

    def test_equal_rates_need_not_mean_the_same_objects_won(self):
        records = round_rows(1)
        for row in records:
            if row[2] == "H" and row[3].endswith('"1"'):
                row[4] = "lose"
        home = app.read_home(self.export(1, records))
        gap = app.compare([home], "H-D")
        self.assertEqual(gap.homes, (0, 1, 0))
        self.assertEqual(gap.objects, (1, 8, 1))

    def test_score_page_quotes_and_unicode(self):
        rows = round_rows(5)
        for row in rows:
            if row[3].endswith('"0"'):
                row[3] = "'+" + "é" * 59
        self.assertEqual(len(app.read_home(self.export(5, rows))), 10)

    def test_incomplete_duplicated_and_long_rounds_are_rejected(self):
        rows = round_rows(1)
        duplicate = [rows[0], [rows[1][0], "2", *rows[0][2:]], *rows[2:]]
        founder = [list(row) for _ in range(4) for row in rows]
        for i, row in enumerate(founder, 1):
            row[1] = str(i)
        for case in ([], rows[:-1], duplicate, founder):
            with self.subTest(size=len(case)), self.assertRaises(ValueError):
                app.read_home(self.export(1, case))

    def test_each_object_must_appear_once_in_every_set_up(self):
        rows = round_rows(4)
        rows[0][3] = "eleventh"
        with self.assertRaises(ValueError):
            app.read_home(self.export(4, rows))

    def test_reject_invalid_or_ambiguous_object_names(self):
        for name in ("", "   ", "x" * 61, "\u200b", "a\x00b", "e\nf", "ITEM 1, \"1\""):
            rows = round_rows(1)
            for row in rows:
                if row[3].endswith('"0"'):
                    row[3] = name
            with self.subTest(name=name), self.assertRaises(ValueError):
                app.read_home(self.export(1, rows))

    def test_no_wrong_columns_gaps_other_tests_or_unsupported_results(self):
        wrong = [(0, "handle"), (1, "2"), (1, "01"), (2, "I"), (4, "second-win"), (4, "")]
        for column, value in wrong:
            rows = round_rows(1)
            rows[0][column] = value
            with self.subTest(column=column), self.assertRaises(ValueError):
                app.read_home(self.export(1, rows))
        with self.assertRaises(ValueError):
            app.read_home(self.export(1, round_rows(1), "test,try,setup,object,result,extra"))
        for malformed in (["towel"], [], round_rows(1)[0] + ["extra"]):
            with self.assertRaises(ValueError):
                app.read_home(self.export(1, [malformed, *round_rows(1)[1:]]))

    def test_invalid_csv_or_encoding_stops_without_leaking_any_input(self):
        for data in (b'\xff', b'test,try,setup,object,result\ntowel,1,D,"private label,win'):
            path = self.export(3, [])
            path.write_bytes(data)
            result = self.cli(self.export(1, round_rows(1)), path)
            self.assertEqual(result.returncode, 2)
            self.assertEqual(result.stdout, "")
            self.assertNotIn("private label", result.stderr)
            self.assertNotIn(str(self.folder), result.stderr)
            self.assertNotIn("Traceback", result.stderr)

    def test_duplicate_ids_and_renamed_reordered_copies_are_rejected(self):
        one = self.export(1, round_rows(1))
        reordered = list(reversed(round_rows(1)))
        for i, row in enumerate(reordered, 1):
            row[1] = str(i)
            row[3] = row[3].upper()
        for other in (one, self.export("001", round_rows(3)), self.export(2, reordered)):
            result = self.cli("--checked", "1", one, other)
            self.assertEqual(result.returncode, 2)
            self.assertIn("duplicate", result.stderr.lower())
            self.assertEqual(result.stdout, "")

    def test_registry_checks_and_missing_files(self):
        one = self.export(1, round_rows(1))
        for args in (("--registered", "0", one), ("--checked", "2", one),
                     ("--checked", "1", "--checked", "1", one),
                     ("--registered", "1", self.export(3, round_rows(3))),
                     (self.folder / "home-2.csv",), (self.export("name", round_rows(4)),)):
            with self.subTest(args=args):
                result = self.cli(*args)
                self.assertEqual(result.returncode, 2)
                self.assertEqual(result.stdout, "")
                self.assertNotIn(str(self.folder), result.stderr)

    def test_command_groups_checked_homes_and_records_missing_ids_without_names(self):
        paths = [self.export(i, round_rows(i, i % 2 == 0)) for i in (4, 1, 2)]
        result = self.cli("--registered", "5", "--checked", "4", *paths)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("Provisional", result.stdout)
        self.assertIn("Missing home numbers: 3, 5", result.stdout)
        self.assertIn("Video checked (1)", result.stdout)
        self.assertIn("Unchecked (2)", result.stdout)
        self.assertNotIn("item ", result.stdout)
        self.assertNotIn(str(self.folder), result.stdout)
        for gap in ("D-A", "D-B", "D-C", "D-best", "E-A", "F-E", "H-D", "D-E"):
            self.assertIn(gap, result.stdout)
        self.assertEqual(result.stdout,
                         self.cli("--registered", "5", "--checked", "4", *reversed(paths)).stdout)

    def test_fifty_home_run_is_still_provisional(self):
        paths = [self.export(i, round_rows(i, i % 2 == 0)) for i in range(1, 51)]
        result = self.cli(*paths)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("Unchecked (50)", result.stdout)
        self.assertIn("Provisional", result.stdout)
        self.assertNotIn("verdict", result.stdout.lower())


class UncertaintyTests(unittest.TestCase):
    def test_small_or_constant_samples_never_have_false_precision(self):
        for values in ([100], [0, 10], [0] * 50, [100] * 50):
            low, high, method = app.interval(values)
            self.assertLess(low, high)
            self.assertGreaterEqual(low, -100)
            self.assertLessEqual(high, 100)
            self.assertEqual(method, "bound")

    def test_uncertainty_uses_the_number_of_homes_not_the_number_of_objects(self):
        low, high, method = app.interval([0, 20] * 25)
        self.assertAlmostEqual(low, 10 - 2.01 * 10 / math.sqrt(49))
        self.assertAlmostEqual(high, 10 + 2.01 * 10 / math.sqrt(49))
        self.assertEqual(method, "t")


if __name__ == "__main__":
    unittest.main()
