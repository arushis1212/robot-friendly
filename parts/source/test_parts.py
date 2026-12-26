"""Checks the finished STL files against the sizes in the design brief.

Run it from anywhere with:  python3 test_parts.py
It needs only the Python standard library. All sizes are in millimetres.

It checks the drawings, not a print. A pass does not prove that a part prints
well or works.
"""
import math
import struct
import unittest
from collections import Counter
from pathlib import Path

PARTS_FOLDER = Path(__file__).resolve().parent.parent
PART_PATHS = {
    "foot": "towel-test/foot.stl",
    "dish": "towel-test/dish.stl",
    "small-dish": "towel-test/small-dish.stl",
    "flat-floor": "towel-test/flat-floor.stl",
    "button": "towel-test/button.stl",
    "ball-ring": "towel-test/ball-ring.stl",
    "stand-base": "handle/stand-base.stl",
    "stand-plate": "handle/stand-plate.stl",
    "handle-dish": "handle/handle-dish.stl",
    "riser": "handle/riser.stl",
    "corner": "handle/corner.stl",
}

PLA_GRAMS_PER_CUBIC_MM = 1.24 / 1000
PRINTER_LIMIT = 180.0
STEEPEST_OVERHANG_DEGREES = 45.0
THINNEST_WALL = 1.6
FEWEST_SIDES = 128
ROUND_TOLERANCE = 0.02  # a many-sided shape is a hair smaller than a true circle
PROBE_ANGLE = 0.3719  # an odd angle, so that probes miss edges and corners
WALL_PROBES_PER_PART = 150

# A light print: two 0.42 mm lines round the outside and 15 percent fill.
LIGHT_SHELL = 0.84
LIGHT_FILL = 0.15


# ---------- small vector helpers ----------

def subtract(a, b):
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1],
            a[2] * b[0] - a[0] * b[2],
            a[0] * b[1] - a[1] * b[0])


def length(a):
    return math.sqrt(dot(a, a))


# ---------- reading and measuring ----------

def read_binary_stl(path):
    """Return a list of (stored normal, (corner, corner, corner))."""
    data = path.read_bytes()
    if len(data) < 84:
        raise ValueError(f"{path.name} is too short to be a binary STL")
    count = struct.unpack_from("<I", data, 80)[0]
    if len(data) != 84 + 50 * count:
        raise ValueError(f"{path.name} is not a well-formed binary STL")
    records = (struct.unpack_from("<12f", data, 84 + 50 * i) for i in range(count))
    return [(r[0:3], (r[3:6], r[6:9], r[9:12])) for r in records]


class Part:
    """One STL file, with the measurements that the tests need."""

    def __init__(self, path):
        records = read_binary_stl(path)
        self.stored_normals = [normal for normal, _ in records]
        self.faces = [corners for _, corners in records]
        self.scaled_normals = [
            cross(subtract(b, a), subtract(c, a)) for a, b, c in self.faces]
        self.areas = [length(n) / 2 for n in self.scaled_normals]
        self.points = {p for face in self.faces for p in face}
        self.low = tuple(min(p[i] for p in self.points) for i in range(3))
        self.high = tuple(max(p[i] for p in self.points) for i in range(3))
        self.size = subtract(self.high, self.low)
        self.volume = sum(dot(a, cross(b, c)) for a, b, c in self.faces) / 6

    def solid_grams(self):
        return self.volume * PLA_GRAMS_PER_CUBIC_MM

    def light_grams(self):
        """A rough guess for a print with two outer lines and 15 percent fill."""
        shell = min(self.volume, sum(self.areas) * LIGHT_SHELL)
        plastic = shell + LIGHT_FILL * (self.volume - shell)
        return plastic * PLA_GRAMS_PER_CUBIC_MM

    def directed_edges(self):
        return Counter(
            (face[i], face[(i + 1) % 3]) for face in self.faces for i in range(3))

    def shell_count(self):
        """Count groups of faces that are joined through shared edges."""
        faces_by_edge = {}
        for index, face in enumerate(self.faces):
            for i in range(3):
                edge = frozenset((face[i], face[(i + 1) % 3]))
                faces_by_edge.setdefault(edge, []).append(index)
        unvisited, shells = set(range(len(self.faces))), 0
        while unvisited:
            shells += 1
            waiting = [unvisited.pop()]
            while waiting:
                face = self.faces[waiting.pop()]
                for i in range(3):
                    edge = frozenset((face[i], face[(i + 1) % 3]))
                    for neighbour in faces_by_edge[edge]:
                        if neighbour in unvisited:
                            unvisited.remove(neighbour)
                            waiting.append(neighbour)
        return shells

    def ray_hits(self, origin, direction):
        """Distances along a ray, with the face hit, nearest first."""
        hits = []
        for index, (a, b, c) in enumerate(self.faces):
            ab, ac = subtract(b, a), subtract(c, a)
            p = cross(direction, ac)
            det = dot(ab, p)
            if abs(det) < 1e-12:
                continue
            s = subtract(origin, a)
            u = dot(s, p) / det
            if u < 0 or u > 1:
                continue
            q = cross(s, ab)
            v = dot(direction, q) / det
            if v < 0 or u + v > 1:
                continue
            distance = dot(ac, q) / det
            if distance > 1e-5:
                hits.append((distance, index))
        return sorted(hits)

    def heights_at(self, x, y):
        """Heights where a vertical line enters or leaves the part."""
        start = self.low[2] - 10
        return distinct(d + start for d, _ in self.ray_hits((x, y, start), (0, 0, 1)))

    def top_at(self, x, y):
        return self.heights_at(x, y)[-1]

    def top_at_radius(self, radius, angle=PROBE_ANGLE):
        return self.top_at(radius * math.cos(angle), radius * math.sin(angle))

    def radii_at(self, z, angle=PROBE_ANGLE, centre=(0.0, 0.0)):
        """Distances from a centre line where a level line crosses the surface."""
        direction = (math.cos(angle), math.sin(angle), 0)
        return distinct(d for d, _ in self.ray_hits((*centre, z), direction))

    def sides_at_widest(self):
        """Count the corners on the widest circle of a round part."""
        widest = max(math.hypot(p[0], p[1]) for p in self.points)
        return len({(round(p[0], 3), round(p[1], 3)) for p in self.points
                    if widest - math.hypot(p[0], p[1]) < 0.001})


def distinct(values, gap=1e-3):
    """Sort values and merge the ones that are the same crossing."""
    kept = []
    for value in sorted(values):
        if not kept or value - kept[-1] > gap:
            kept = kept + [value]
    return kept


def degrees_from_level(rise, run):
    return math.degrees(math.atan2(rise, run))


_loaded = {}


def load(name):
    if name not in _loaded:
        _loaded[name] = Part(PARTS_FOLDER / PART_PATHS[name])
    return _loaded[name]


# ---------- checks that every part must pass ----------

class EveryPart(unittest.TestCase):
    def check_each(self, check):
        for name in PART_PATHS:
            with self.subTest(part=name):
                check(name, load(name))

    def test_every_edge_is_shared_by_exactly_two_faces(self):
        def check(_, part):
            edges = part.directed_edges()
            self.assertEqual([e for e, count in edges.items() if count != 1], [])
            self.assertEqual([(a, b) for a, b in edges if (b, a) not in edges], [])
        self.check_each(check)

    def test_no_face_has_zero_area(self):
        self.check_each(lambda _, part: self.assertGreater(min(part.areas), 1e-7))

    def test_volume_is_positive(self):
        self.check_each(lambda _, part: self.assertGreater(part.volume, 0))

    def test_stored_directions_match_the_faces(self):
        def check(_, part):
            for stored, scaled, area in zip(
                    part.stored_normals, part.scaled_normals, part.areas):
                if area > 1e-3:
                    self.assertGreater(dot(stored, scaled) / (2 * area), 0.99)
        self.check_each(check)

    def test_is_one_single_shell(self):
        self.check_each(lambda _, part: self.assertEqual(part.shell_count(), 1))

    def test_fits_the_printer(self):
        self.check_each(
            lambda _, part: self.assertLess(max(part.size), PRINTER_LIMIT))

    def test_origin_is_at_the_centre_of_the_base(self):
        def check(_, part):
            self.assertAlmostEqual(part.low[2], 0, places=4)
            for axis in (0, 1):
                self.assertAlmostEqual(part.low[axis] + part.high[axis], 0, places=2)
        self.check_each(check)

    def test_has_a_flat_side_on_the_bed(self):
        def check(_, part):
            flat = sum(area for face, area in zip(part.faces, part.areas)
                       if max(p[2] for p in face) < 1e-4)
            self.assertGreater(flat, 150)
        self.check_each(check)

    def test_needs_no_supports(self):
        limit = math.sin(math.radians(STEEPEST_OVERHANG_DEGREES)) + 0.001

        def check(_, part):
            for face, scaled, area in zip(part.faces, part.scaled_normals, part.areas):
                on_bed = max(p[2] for p in face) < 1e-4
                if not on_bed and area > 1e-4:
                    self.assertLessEqual(-scaled[2] / (2 * area), limit, face)
        self.check_each(check)

    def test_walls_are_thick_enough(self):
        # The brief asks for a 1 mm deep mark in a 2 mm base. That is the one
        # place in the kit where only 1 mm of plastic is left.
        exceptions = {"dish": 1.0}

        def check(name, part):
            wanted = exceptions.get(name, THINNEST_WALL) - ROUND_TOLERANCE
            self.assertGreaterEqual(thinnest_wall(part), wanted)
        self.check_each(check)


def thinnest_wall(part):
    """Look inwards from many faces for the opposite, roughly parallel face."""
    thinnest = math.inf
    step = max(1, len(part.faces) // WALL_PROBES_PER_PART)
    for index in range(0, len(part.faces), step):
        area = part.areas[index]
        if area < 0.01:
            continue
        inward = tuple(-n / (2 * area) for n in part.scaled_normals[index])
        corners = part.faces[index]
        middle = tuple(
            0.36 * corners[0][i] + 0.33 * corners[1][i] + 0.31 * corners[2][i]
            for i in range(3))
        hits = [h for h in part.ray_hits(middle, inward) if h[1] != index]
        if not hits:
            continue
        distance, other = hits[0]
        facing = dot(part.scaled_normals[other], inward) / (2 * part.areas[other])
        if facing > 0.98:
            thinnest = min(thinnest, distance)
    return thinnest


class RoundParts(unittest.TestCase):
    def test_round_parts_have_enough_sides(self):
        for name in PART_PATHS:
            if name != "corner":
                with self.subTest(part=name):
                    self.assertGreaterEqual(load(name).sides_at_widest(), FEWEST_SIDES)


# ---------- kit A: the towel test ----------

class Dish(unittest.TestCase):
    """The main dish. Its floor and slope were chosen with drop_sim.py."""

    def setUp(self):
        self.part = load("dish")
        self.top = self.part.high[2]

    def test_floor_is_46_mm_wide_on_a_2_mm_base(self):
        self.assertAlmostEqual(self.part.top_at_radius(22.9), 2.0, delta=0.01)
        self.assertGreater(self.part.top_at_radius(23.2), 2.1)

    def test_shared_foot_has_1_mm_to_spare_all_round(self):
        self.assertAlmostEqual(23 - load("foot").size[0] / 2, 1.0, delta=0.03)

    def test_sides_slope_at_50_degrees(self):
        rise = self.part.top_at_radius(38) - self.part.top_at_radius(25)
        self.assertAlmostEqual(degrees_from_level(rise, 13), 50, delta=0.1)

    def test_is_about_20_3_mm_deep(self):
        self.assertAlmostEqual(self.top - self.part.top_at_radius(12), 20.26, delta=0.05)

    def test_is_80_mm_wide_inside_the_top_and_84_mm_outside(self):
        self.assertAlmostEqual(self.part.radii_at(self.top - 0.001)[0], 40, delta=0.03)
        self.assertAlmostEqual(self.part.size[0], 84, delta=0.03)

    def test_underside_is_at_least_40_mm_wide(self):
        flat = max(math.hypot(p[0], p[1]) for p in self.part.points if p[2] < 1e-4)
        self.assertGreaterEqual(2 * flat, 40)

    def test_cross_is_shallow(self):
        for x, y in ((0.11, 0.07), (6.03, 0.07), (0.11, -6.03)):
            self.assertAlmostEqual(self.part.top_at(x, y), 1.6, delta=0.01)


class SmallDish(unittest.TestCase):
    def setUp(self):
        self.part = load("small-dish")
        self.top = self.part.high[2]

    def test_floor_is_33_mm_wide_on_a_2_mm_base(self):
        self.assertAlmostEqual(self.part.top_at_radius(16.4), 2.0, delta=0.01)
        self.assertGreater(self.part.top_at_radius(16.7), 2.1)

    def test_sides_slope_at_45_degrees(self):
        rise = self.part.top_at_radius(39) - self.part.top_at_radius(18)
        self.assertAlmostEqual(degrees_from_level(rise, 21), 45, delta=0.1)

    def test_is_80_mm_wide_inside_the_top_and_84_mm_outside(self):
        self.assertAlmostEqual(self.part.radii_at(self.top - 0.001)[0], 40, delta=0.03)
        self.assertAlmostEqual(self.part.size[0], 84, delta=0.03)

    def test_cross_is_shallow(self):
        for x, y in ((0.11, 0.07), (6.03, 0.07), (0.11, -6.03)):
            self.assertAlmostEqual(self.part.top_at(x, y), 1.6, delta=0.01)


class Foot(unittest.TestCase):
    """The shared foot. Its marks are raised, so they do not thin the plate."""

    def setUp(self):
        self.part = load("foot")

    def test_is_44_mm_wide(self):
        self.assertAlmostEqual(self.part.size[0], 44, delta=ROUND_TOLERANCE)

    def test_is_between_1_6_and_2_mm_thick(self):
        self.assertAlmostEqual(self.part.top_at_radius(21), 1.6, delta=0.001)
        self.assertLessEqual(self.part.size[2], 2.0001)

    def test_has_a_1_mm_chamfer_underneath(self):
        flat = max(math.hypot(p[0], p[1]) for p in self.part.points if p[2] < 1e-4)
        self.assertAlmostEqual(flat, 21, delta=0.001)
        self.assertAlmostEqual(self.part.radii_at(0.5)[0], 21.5, delta=ROUND_TOLERANCE)

    def test_underside_is_smooth(self):
        for x, y in ((0.11, 0.07), (6.03, 0.07), (10.02, 0.31), (15.01, 0.4)):
            self.assertAlmostEqual(self.part.heights_at(x, y)[0], 0, delta=0.001)

    def test_40_mm_cross_and_rings_of_20_and_30_mm_stand_up_a_little(self):
        for radius in (10, 15):
            self.assertAlmostEqual(self.part.top_at_radius(radius), 2.0, delta=0.001)
        for radius in (8, 12.5, 17.5, 20):
            self.assertAlmostEqual(self.part.top_at_radius(radius), 1.6, delta=0.001)
        for x, y in ((0.11, 0.07), (19.8, 0.07), (0.11, -12.5)):
            self.assertAlmostEqual(self.part.top_at(x, y), 2.0, delta=0.001)

    def test_weighs_3_2_grams_or_less(self):
        self.assertLessEqual(self.part.solid_grams(), 3.2)


class FlatFloor(unittest.TestCase):
    def setUp(self):
        self.part = load("flat-floor")

    def test_is_84_mm_wide_and_2_mm_thick(self):
        self.assertAlmostEqual(self.part.size[0], 84, delta=ROUND_TOLERANCE)
        self.assertAlmostEqual(self.part.size[2], 2, delta=0.001)

    def test_top_is_level_with_the_dish_floor(self):
        self.assertAlmostEqual(
            self.part.top_at_radius(8), load("dish").top_at_radius(8), delta=0.01)

    def test_cross_and_25_mm_ring_are_marked(self):
        self.assertLess(self.part.top_at(0.11, 0.07), 1.7)
        self.assertLess(self.part.top_at_radius(12.5), 1.7)
        self.assertAlmostEqual(self.part.top_at_radius(14), 2, delta=0.001)


class Button(unittest.TestCase):
    """The button is saved upside down, so its sliced top is at height zero."""

    def setUp(self):
        self.part = load("button")

    def test_ball_is_28_mm_wide(self):
        centre = math.sqrt(14 ** 2 - 10 ** 2)
        self.assertAlmostEqual(self.part.radii_at(centre)[0], 14, delta=0.03)

    def test_sliced_flat_is_about_20_mm_wide(self):
        flat = max(math.hypot(p[0], p[1]) for p in self.part.points if p[2] < 1e-4)
        self.assertAlmostEqual(2 * flat, 20, delta=0.1)

    def test_neck_is_10_mm_wide_and_about_8_mm_long(self):
        ball_end = math.sqrt(14 ** 2 - 10 ** 2) + math.sqrt(14 ** 2 - 5 ** 2)
        for along in (0.3, 4, 7.7):
            self.assertAlmostEqual(
                self.part.radii_at(ball_end + along)[0], 5, delta=0.02)
        self.assertGreater(self.part.radii_at(ball_end + 8.3)[0], 5.2)

    def test_base_is_22_mm_wide(self):
        self.assertAlmostEqual(
            self.part.radii_at(self.part.high[2] - 1)[0], 11, delta=ROUND_TOLERANCE)


class BallRing(unittest.TestCase):
    def setUp(self):
        self.part = load("ball-ring")

    def test_is_20_mm_wide_and_about_5_mm_tall(self):
        self.assertAlmostEqual(self.part.size[0], 20, delta=ROUND_TOLERANCE)
        self.assertAlmostEqual(self.part.size[2], 5, delta=0.2)

    def test_seat_matches_a_40_mm_ball(self):
        centres = [self.part.top_at_radius(r) + math.sqrt(20 ** 2 - r ** 2)
                   for r in (6.3, 7.1, 7.9, 8.7)]
        self.assertLess(max(centres) - min(centres), 0.02)
        self.assertGreater(min(centres) - 20, 0.5, "the ball would touch the object")

    def test_weighs_about_1_gram(self):
        self.assertAlmostEqual(self.part.solid_grams(), 1.0, delta=0.25)


# ---------- kit B: the handle kit ----------

class StandBase(unittest.TestCase):
    def setUp(self):
        self.part = load("stand-base")

    def test_foot_is_70_mm_wide_and_3_mm_thick(self):
        self.assertAlmostEqual(self.part.radii_at(1.7)[0], 35, delta=ROUND_TOLERANCE)
        self.assertAlmostEqual(self.part.top_at_radius(30), 3, delta=0.001)

    def test_foot_has_a_1_mm_chamfer_underneath(self):
        flat = max(math.hypot(p[0], p[1]) for p in self.part.points if p[2] < 1e-4)
        self.assertAlmostEqual(flat, 34, delta=0.001)
        self.assertAlmostEqual(self.part.radii_at(0.5)[0], 34.5, delta=ROUND_TOLERANCE)

    def test_stem_is_14_mm_thick_and_50_mm_long(self):
        for z in (15, 30, 51):
            self.assertAlmostEqual(self.part.radii_at(z)[0], 7, delta=ROUND_TOLERANCE)
        self.assertAlmostEqual(self.part.top_at_radius(5.5), 53, delta=0.001)

    def test_peg_is_8_mm_wide_and_6_mm_tall(self):
        self.assertAlmostEqual(self.part.radii_at(56)[0], 4, delta=ROUND_TOLERANCE)
        self.assertAlmostEqual(self.part.high[2], 59, delta=0.001)


class StandPlate(unittest.TestCase):
    """The plate is saved upside down: boss up, object side on the bed."""

    def setUp(self):
        self.part = load("stand-plate")

    def test_plate_is_55_mm_wide_and_2_mm_thick(self):
        self.assertAlmostEqual(self.part.size[0], 55, delta=ROUND_TOLERANCE)
        self.assertAlmostEqual(self.part.top_at_radius(17), 2, delta=0.001)

    def test_has_four_strap_slots_of_14_by_3_mm(self):
        middle = 22.5
        for turn in range(4):
            with self.subTest(slot=turn):
                angle = turn * math.pi / 2
                along = (-math.sin(angle), math.cos(angle))
                out = (math.cos(angle), math.sin(angle))

                def is_open(distance_out, distance_along):
                    x = out[0] * distance_out + along[0] * distance_along
                    y = out[1] * distance_out + along[1] * distance_along
                    return not self.part.heights_at(x + 0.0013, y + 0.0017)

                self.assertTrue(is_open(middle - 1.45, 6.9))
                self.assertTrue(is_open(middle + 1.45, -6.9))
                self.assertFalse(is_open(middle - 1.6, 0))
                self.assertFalse(is_open(middle + 1.6, 0))
                self.assertFalse(is_open(middle, 7.1))
                self.assertFalse(is_open(middle, -7.1))

    def test_hole_is_a_snug_fit_on_the_peg(self):
        peg = load("stand-base").radii_at(56)[0]
        for z in (1, 3, 5):
            hole = self.part.radii_at(z)[0]
            self.assertAlmostEqual(hole, 4.1, delta=ROUND_TOLERANCE)
            self.assertAlmostEqual(2 * (hole - peg), 0.2, delta=0.03)

    def test_peg_stops_just_below_the_object_side(self):
        base = load("stand-base")
        peg_height = base.high[2] - base.top_at_radius(5.5)
        self.assertGreater(self.part.size[2], peg_height)
        self.assertLess(self.part.size[2] - peg_height, 1)

    def test_whole_stand_with_strap_is_under_40_grams(self):
        strap_allowance = 6
        solid = self.part.solid_grams() + load("stand-base").solid_grams()
        self.assertLess(solid + strap_allowance, 40)


class HandleDish(unittest.TestCase):
    def setUp(self):
        self.part = load("handle-dish")
        self.top = self.part.high[2]

    def test_floor_is_72_mm_wide_on_a_2_4_mm_base(self):
        self.assertAlmostEqual(self.part.top_at_radius(35.8), 2.4, delta=0.001)
        self.assertGreater(self.part.top_at_radius(36.2), 2.5)

    def test_sides_are_45_degrees_and_15_mm_high(self):
        rise = self.part.top_at_radius(50) - self.part.top_at_radius(37)
        self.assertAlmostEqual(degrees_from_level(rise, 13), 45, delta=0.1)
        self.assertAlmostEqual(self.top - 2.4, 15, delta=0.001)

    def test_is_about_102_mm_across_inside_the_top(self):
        self.assertAlmostEqual(self.part.radii_at(self.top - 0.001)[0], 51, delta=0.03)

    def test_sloped_wall_is_2_mm_thick(self):
        inner, outer = self.part.radii_at(10)[:2]
        self.assertAlmostEqual((outer - inner) / math.sqrt(2), 2, delta=0.03)

    def test_screw_holes_are_50_mm_apart_and_countersunk(self):
        for side in (-25, 25):
            centre = (side, 0.0)
            near_bottom = self.part.radii_at(0.1, centre=centre)[0]
            near_floor = self.part.radii_at(2.399, centre=centre)[0]
            self.assertAlmostEqual(2 * near_bottom, 4.4, delta=0.05)
            self.assertGreaterEqual(2 * near_floor, 8.6)

    def test_stand_foot_has_half_to_one_and_a_half_mm_of_play(self):
        foot = load("stand-base").size[0] / 2
        floor = self.part.radii_at(2.401)[0]
        self.assertGreaterEqual(floor - foot, 0.5)
        self.assertLessEqual(floor - foot, 1.5)


class Riser(unittest.TestCase):
    def setUp(self):
        self.part = load("riser")

    def test_is_80_mm_wide_and_50_mm_tall(self):
        self.assertAlmostEqual(self.part.size[0], 80, delta=ROUND_TOLERANCE)
        self.assertAlmostEqual(self.part.size[2], 50, delta=0.001)

    def test_wall_is_2_4_mm_thick(self):
        inner, outer = self.part.radii_at(20)[:2]
        self.assertAlmostEqual(outer - inner, 2.4, delta=ROUND_TOLERANCE)

    def test_top_holes_line_up_with_the_dish(self):
        for side in (-25, 25):
            hole = self.part.radii_at(48, centre=(side, 0.0))[0]
            self.assertAlmostEqual(2 * hole, 3.4, delta=0.03)

    def test_bottom_holes_are_50_mm_apart(self):
        for side in (-25, 25):
            hole = self.part.radii_at(1.2, centre=(0.0, side))[0]
            self.assertAlmostEqual(2 * hole, 4.4, delta=0.03)

    def test_a_screwdriver_can_reach_the_bottom_holes_from_above(self):
        for side in (-25, 25):
            for angle in range(0, 360, 30):
                x = 5 * math.cos(math.radians(angle)) + 0.0013
                y = side + 5 * math.sin(math.radians(angle)) + 0.0017
                self.assertLess(self.part.top_at(x, y), 3)

    def test_top_ring_holds_up_the_dish_all_the_way_round(self):
        dish = load("handle-dish")
        flat = max(math.hypot(p[0], p[1]) for p in dish.points if p[2] < 1e-4)
        for angle in range(0, 360, 15):
            top = self.part.top_at_radius(flat - 1, math.radians(angle + 0.7))
            self.assertAlmostEqual(top, 50, delta=0.001)


class Corner(unittest.TestCase):
    """Legs run along X and Y. The outer corner of the slopes is at `corner`."""

    FLANGE = 16.0
    SLOT_ALONG = 24.0
    SLOT_OUT = 8.5

    def setUp(self):
        self.part = load("corner")
        self.corner = self.part.low[0] + self.FLANGE

    def top(self, along, inward):
        x, y = self.corner + along, self.corner + inward
        return self.part.heights_at(x + 0.0013, y + 0.0017)[-1]

    def test_legs_are_45_mm_long(self):
        self.assertAlmostEqual(self.part.high[0] - self.corner, 45, delta=0.001)
        self.assertAlmostEqual(self.part.size[0], self.part.size[1], delta=0.001)

    def test_inner_slopes_are_45_degrees_and_15_mm_high(self):
        rise = self.top(30, 3) - self.top(30, 16)
        self.assertAlmostEqual(degrees_from_level(rise, 13), 45, delta=0.1)
        self.assertAlmostEqual(self.part.high[2] - 2, 15, delta=0.001)

    def test_base_is_2_mm_thick(self):
        self.assertAlmostEqual(self.top(38, -8), 2, delta=0.001)

    def test_slots_let_a_4_mm_screw_slide_10_mm(self):
        for swap in (False, True):
            for travel in (-5, -2.5, 0, 2.5, 5):
                step = travel / math.sqrt(2)
                place = (self.corner + self.SLOT_ALONG + step,
                         self.corner - self.SLOT_OUT + step)
                x, y = reversed(place) if swap else place
                for angle in range(0, 360, 20):
                    px = x + 2.1 * math.cos(math.radians(angle + 0.3))
                    py = y + 2.1 * math.sin(math.radians(angle + 0.3))
                    self.assertEqual(self.part.heights_at(px, py), [])


def print_table():
    print(f"{'part':<12}{'size in mm':>22}{'solid g':>10}{'15% fill g':>12}")
    for name in PART_PATHS:
        part = load(name)
        size = " x ".join(f"{s:.1f}" for s in part.size)
        print(f"{name:<12}{size:>22}{part.solid_grams():>10.1f}{part.light_grams():>12.1f}")
    print("The 15% fill column is a rough guess. Your slicer will be closer.\n")


if __name__ == "__main__":
    if all((PARTS_FOLDER / path).exists() for path in PART_PATHS.values()):
        print_table()
    unittest.main()
