"""Recount the published simulation comparisons directly from the saved rows."""
import csv
import itertools
import unittest
from pathlib import Path

RESULTS = Path(__file__).resolve().parents[2] / 'results'
FOOT = ('foot 20x12', 'foot 25x25', 'foot 40x20')
DISH = 'main dish, flat=46 slope=50 top=80'


def read(filename):
    with (RESULTS / filename).open(newline='') as file:
        return list(csv.DictReader(file))


def wins(rows):
    return sum(r['success'] == 'yes' for r in rows)


class PublishedResults(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.towel = [r for r in read('simulated-shared-foot.csv')
                     if r['run'] in ('final', 'support') and r['surface'] == DISH]
        cls.legacy = read('simulated-drop-test.csv')

    def check_grid(self, rows, objects, offsets, frictions):
        actual = [(r['object'], int(r['offset_mm']), float(r['friction']),
                   int(r['direction_deg']), float(r['start_lean_deg'])) for r in rows]
        expected = itertools.product(objects, offsets, frictions, range(0, 360, 45), (0, 5, -5))
        self.assertCountEqual(actual, expected)

    def test_shared_foot(self):
        rows = [r for r in self.towel if r['object'] in FOOT and int(r['offset_mm']) <= 12]
        self.check_grid(rows, FOOT, (0, 4, 8, 12), (0.2, 0.3, 0.45))
        lower = [r for r in rows if r['friction'] != '0.45']
        self.assertEqual(wins(lower), 576)
        self.assertEqual(wins([r for r in lower if int(r['offset_mm'])]), 432)
        self.assertEqual(max(float(r['end_ball_offset_mm']) for r in lower), 1.58)
        self.assertLessEqual(max(float(r['end_offset_mm']) for r in lower
                                 if not int(r['offset_mm'])), 1.4)
        grippy = [r for r in rows if r['friction'] == '0.45']
        self.assertEqual([wins([r for r in grippy if int(r['offset_mm']) == offset])
                          for offset in (0, 4, 8, 12)], [72, 60, 5, 0])

    def test_bare_wide_cylinder(self):
        rows = [r for r in self.towel if r['object'] == 'bare 40x20' and int(r['offset_mm']) <= 12]
        self.check_grid(rows, ('bare 40x20',), (0, 4, 8, 12), (0.2, 0.3, 0.45))
        self.assertEqual(wins([r for r in rows if r['friction'] != '0.45']), 192)
        self.assertEqual(wins([r for r in rows if r['friction'] == '0.45']), 52)

    def test_misaligned_attachment(self):
        rows = [r for r in self.towel if r['object'] == 'foot 25x25 off 3'
                and int(r['offset_mm']) <= 12 and float(r['friction']) <= 0.3]
        self.check_grid(rows, ('foot 25x25 off 3',), (0, 4, 8, 12), (0.2, 0.3))
        self.assertEqual(wins(rows), 191)
        self.assertEqual(sum(float(r['end_ball_offset_mm']) > 2 for r in rows), 168)
        self.assertEqual(max(float(r['end_ball_offset_mm']) for r in rows), 4.56)

    def test_bare_controls_and_tighter_goal(self):
        # Descriptive check against the separate 2 mm design target.
        all_rows = read('simulated-shared-foot.csv')
        for size, surface, near, grippy in [('25x25', 'small dish', 60, 51),
                                            ('40x20', DISH, 104, 52)]:
            for name, place, count in [('bare ' + size, surface, near),
                                       ('foot ' + size, DISH, 192)]:
                rows = [r for r in all_rows if r['run'] in ('final', 'support')
                        and r['surface'] == place and r['object'] == name and int(r['offset_mm']) <= 12]
                self.check_grid(rows, (name,), (0, 4, 8, 12), (0.2, 0.3, 0.45))
                lower = [r for r in rows if float(r['friction']) <= 0.3]
                self.assertEqual(wins(lower), 192)
                self.assertEqual(sum(float(r['end_offset_mm']) <= 2 for r in lower), count)
                if name.startswith('bare'):
                    self.assertEqual(wins([r for r in rows if r['friction'] == '0.45']), grippy)

    def test_grippy_misses(self):
        rows = [r for r in self.towel if r['object'] in FOOT and r['friction'] == '0.45'
                and int(r['offset_mm']) <= 12 and r['success'] == 'no']
        self.assertEqual(len(rows), 151)
        self.assertTrue(all(r['still_moving'] == 'yes' for r in rows))
        self.assertEqual(sum(float(r['end_lean_deg']) > 3 for r in rows), 139)

    def test_three_crooked_attachments(self):
        names = tuple(f'{name} off 3' for name in FOOT)
        rows = [r for r in self.towel if r['object'] in names and int(r['offset_mm']) <= 12]
        self.check_grid(rows, names, (0, 4, 8, 12), (0.2, 0.3, 0.45))
        lower = [r for r in rows if float(r['friction']) <= 0.3]
        self.assertEqual(wins(lower), 575)
        self.assertEqual(sum(float(r['end_ball_offset_mm']) > 2 for r in lower), 512)
        self.assertEqual(max(float(r['end_ball_offset_mm']) for r in lower), 4.59)
        self.assertEqual(wins([r for r in rows if r['friction'] == '0.45']), 164)

    def test_flat_floors_and_height_limit(self):
        data = read('simulated-shared-foot.csv')
        for surface, names, expected in [('flat', FOOT, (280, 136)),
                                         ('flat', ('bare 25x25', 'bare 40x20'), (192, 92)),
                                         (DISH, ('foot 25x40',), (192, 56))]:
            rows = [r for r in data if r['surface'] == surface and r['object'] in names
                    and r['run'] in ('final', 'support') and int(r['offset_mm']) <= 12]
            self.check_grid(rows, names, (0, 4, 8, 12), (0.2, 0.3, 0.45))
            self.assertEqual(tuple(wins([r for r in rows if (r['friction'] == '0.45') == grippy])
                                   for grippy in (False, True)), expected)
            if surface == 'flat' and names == FOOT:
                self.assertEqual(wins([r for r in rows if float(r['friction']) <= 0.3
                                       and int(r['offset_mm']) > 0]), 136)

    def test_handle(self):
        for surface, expected in [('dish', 192), ('flat', 2)]:
            rows = [r for r in self.legacy if r['kit'] == 'handle' and r['surface'] == surface
                    and int(r['offset_mm']) <= 10]
            self.check_grid(rows, ('60 g box', '15 g box'), (0, 5, 10), (0.2, 0.3, 0.45))
            lower = [r for r in rows if r['friction'] != '0.45']
            self.assertEqual(wins([r for r in lower if int(r['offset_mm'])]), expected)
            if surface == 'dish':
                self.assertEqual(wins(lower), 288)
                self.assertEqual(wins([r for r in rows if r['friction'] == '0.45']), 101)

    def test_first_dish(self):
        rows = [r for r in self.legacy if r['kit'] == 'towel' and r['surface'] == 'dish'
                and float(r['friction']) <= 0.3 and int(r['offset_mm']) <= 8]
        self.assertEqual((wins(rows), len(rows)), (56, 96))
        missed = [r for r in rows if r['success'] == 'no']
        self.assertEqual(sum(float(r['end_lean_deg']) > 30 for r in missed), 8)
        self.assertEqual(sum(r['still_moving'] == 'yes' for r in missed), 30)
        self.assertEqual(sum(float(r['end_height_mm']) > 8 and r['success'] == 'yes'
                             for r in rows), 16)


if __name__ == '__main__':
    unittest.main()
