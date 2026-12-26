"""Check both the browser copy and every current simulated starting pose."""
import json
import unittest
import build_data as data


class Grid(unittest.TestCase):
    def test_complete(self):
        table = data.collect()
        self.assertEqual(len(table), 270)
        self.assertEqual(sum(len(group) for group in table.values()), 6480)
        for key, rows in table.items():
            self.assertEqual(len(rows), 24, key)
            for base, lean, height, ball, moving, passed in rows:
                self.assertGreaterEqual(min(base, lean), 0)
                self.assertEqual(ball is not None, key.startswith('foot '))
                if moving or lean > 3 or base > (2 if 'box' in key else 5):
                    self.assertFalse(passed, key)

    def test_export_matches(self):
        text = data.OUTPUT.read_text()
        self.assertEqual(text, data.render(data.collect()))
        self.assertEqual(json.loads(text.split(' = ', 1)[1].rstrip(';\n')), data.collect())

    def test_corrupt_case(self):
        good = list(data.source())
        with self.assertRaisesRegex(ValueError, 'Duplicate'):
            data.collect(good + [good[0]])
        with self.assertRaisesRegex(ValueError, 'Missing'):
            data.collect(good[1:])
        for change in [dict(still_moving=''), dict(success='unknown'), dict(end_offset_mm='inf'),
                       dict(offset_mm='-1'), dict(end_lean_deg='nan'), dict(surface='mystery')]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                data.collect([dict(good[0], **change)] + good[1:])


if __name__ == '__main__':
    unittest.main()
