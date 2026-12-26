"""Check the README animation and reduced-motion alternative with plain Python."""
import struct
import unittest
from pathlib import Path

IMAGES = Path(__file__).resolve().parents[2] / "images"


def chunks(data):
    position = 12
    while position < len(data):
        name, size = struct.unpack_from("<4sI", data, position)
        position += 8
        yield name, data[position:position + size]
        position += size + size % 2


class AnimationTest(unittest.TestCase):
    def test_matched_still_and_loop(self):
        data = (IMAGES / "slides-home.webp").read_bytes()
        self.assertEqual(data[:4] + data[8:12], b"RIFFWEBP")
        self.assertLess(len(data), 3_000_000)
        parts = list(chunks(data))
        header = dict(parts)[b"VP8X"]
        size = tuple(int.from_bytes(header[i:i + 3], "little") + 1 for i in (4, 7))
        still = (IMAGES / "slides-home-still.png").read_bytes()
        self.assertEqual(still[:8], b"\x89PNG\r\n\x1a\n")
        self.assertEqual(struct.unpack_from(">II", still, 16), size)
        self.assertEqual(size[0], 900)
        self.assertEqual(dict(parts)[b"ANIM"][4:6], bytes(2))
        durations = [int.from_bytes(frame[12:15], "little")
                     for tag, frame in parts if tag == b"ANMF"]
        self.assertGreaterEqual(len(durations), 18)
        self.assertTrue(5000 <= sum(durations) <= 6000)


if __name__ == "__main__":
    unittest.main()
