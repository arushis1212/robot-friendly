"""Drops the kit parts into their dishes in a computer, with no picture.

This is a simulation with guessed friction. It is not a real test.

Run it with Blender (written for version 5.2):
    blender -b --factory-startup --python-exit-code 1 -P drop_sim.py -- check
    blender -b --factory-startup --python-exit-code 1 -P drop_sim.py -- all
    ... -- run towel dish --friction 0.3 --object "foot 25x25"
    ... -- try towel flat=48 slope=55 top=80 --object "foot 25x25"
    ... -- report

`check` tests the physics on slopes. `all` does the checks and every drop, then
the report. `run` does one part of that, so that a long job can be split.
`try` tests a new dish shape without making a part. Both save a piece in the
--work folder. `report` joins the `run` pieces found there into one table and a
draft page, saved in the same folder. It never changes anything in results/.
Blender prints warnings about dependency cycles. They come from joining several
shapes into one loose object, and do no harm.

How the simulation is set up, and why
- Blender's physics (the Bullet engine) is made for things about as big as a
  chair. It is unreliable for things a few millimetres wide. So every length is
  ten times bigger here, and gravity is ten times stronger. Things then fall,
  tip and slide in the same time as the real ones.
- Each second is cut into 2,400 small steps. Big steps let a thin foot sink into
  a wall and get thrown out again. Twelve drops were repeated with half and with
  twice as many steps, and each one gave the same landed or not landed answer.
- The engine handles solid blocks well and thin hollow surfaces badly. So each
  dish is cut into solid blocks: one for the floor and 64 round each slope. The
  blocks use the corner points of the real STL file, and follow the round shape
  to within 0.07 mm. Marks and screw holes in the floor are treated as flat.
- Loose parts have their edges rounded by 0.8 mm. The engine needs a rounded skin.
- Up to 20 objects share one dish. They pass through each other, not the dish.
- The engine multiplies the friction of the two surfaces. Each one is given the
  square root, so that the pair has the friction we asked for.
- The engine treats an object's origin as its balance point. Each object is
  therefore built around its own balance point, worked out from its parts.
- The engine guesses how hard an object is to turn from the box around it. That
  changes how fast it rocks and tips, so close calls could go either way.
- Nothing bounces, and starting to slide is no harder than carrying on sliding.
"""
import argparse
import math
import struct
import sys
import tempfile
from pathlib import Path
from typing import Dict, List, Optional, Sequence, Tuple

import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

# Blender does not automatically add the script's folder to the import path.
SOURCE_FOLDER = Path(__file__).resolve().parent
if str(SOURCE_FOLDER) not in sys.path:
    sys.path.insert(0, str(SOURCE_FOLDER))

from drop_report import (
    CHECK_NAME, COLUMNS, FIRST_DISH, FOOTED, FRICTIONS, KITS, MOVING_LIMIT_MM,
    STANDS, UPRIGHT_LIMIT_DEGREES, Case, cases_for, how_it_ended, percent,
    print_table, write_csv, write_report,
)

Point = Tuple[float, float, float]
Shape = Tuple[List[Point], List[Tuple[int, ...]]]
PARTS_FOLDER = SOURCE_FOLDER.parent

# Physics
LENGTH_SCALE = 10.0
UNITS_PER_MM = 0.001 * LENGTH_SCALE
REAL_GRAVITY = 9.81
FRAMES_PER_SECOND = 60
STEPS_PER_FRAME = 40
SOLVER_ROUNDS = 60
SECONDS = 2.0
SKIN_MM = 0.8           # rounded skin; the solid inside is shrunk to match
SPACING_MM = 160.0
SHARE = 20              # drops that share one dish; Blender has 20 collision groups
SECTORS = 64            # solid blocks round each slope
UNDERSIDE_MM = -5.0     # how far down the solid blocks go
FLOOR_REACH_MM = 30.0   # every dish floor has a corner point nearer than this

# The test grid and landing criteria are in drop_report.py.
DROP_MM = 3.0
PLASTIC_GRAMS_PER_MM3 = 0.00124     # solid PLA
BALL_RADIUS_MM = 20.0
BALL_GRAMS = 3.0                    # a 2.7 g ball and a little putty
RING_CENTRE_MM = 5.0 + math.sqrt(20.0 ** 2 - 9.0 ** 2)      # ball centre above the ring's base
STUCK_ON_WRONG_MM = 3.0
FOOT_TOP_MM = 3.0       # where the stand's foot ends and its stem starts
STEM_EDGE_MM = 12.0     # wider than the stem, narrower than the foot
PEG_EDGE_MM = 4.5       # just wider than the peg
ROUND_SIDES = 48        # sides on loose round shapes, within 0.08 mm of a circle

SURFACE_FILES = {("handle", "dish"): "handle/handle-dish.stl",
                 ("towel", "dish"): "towel-test/dish.stl",
                 ("towel", "small dish"): "towel-test/small-dish.stl",
                 ("towel", "flat"): "towel-test/flat-floor.stl"}


# ---------- shapes, all in real millimetres ----------

def read_stl(path: Path) -> Shape:
    """Return the corner points and triangles of a binary STL file."""
    data = Path(path).read_bytes()
    count = struct.unpack_from("<I", data, 80)[0]
    if len(data) != 84 + 50 * count:
        raise ValueError(f"{Path(path).name} is not a complete binary STL file")
    index: Dict[Point, int] = {}
    triangles = []
    for number in range(count):
        values = struct.unpack_from("<9f", data, 84 + 50 * number + 12)
        corners = [tuple(round(v, 5) for v in values[i:i + 3]) for i in (0, 3, 6)]
        triangles.append(tuple(index.setdefault(c, len(index)) for c in corners))
    return list(index), [t for t in triangles if len(set(t)) == 3]


def spun(profile: Sequence[Tuple[float, float]], sides: int = 192) -> Shape:
    """Spin (radius, height) corners, listed anticlockwise, into triangles."""
    vertices = [(r * math.cos(2 * math.pi * s / sides), r * math.sin(2 * math.pi * s / sides), z)
                for r, z in profile for s in range(sides)]
    triangles = []
    for ring in range(len(profile)):
        above = (ring + 1) % len(profile)
        for s in range(sides):
            t = (s + 1) % sides
            a, b = ring * sides + s, ring * sides + t
            c, d = above * sides + t, above * sides + s
            triangles += [(a, b, c), (a, c, d)]
    return vertices, triangles


def dish_shape(flat: float, slope: float, top: float, base: float = 2.0,
               rim: float = 2.0) -> Shape:
    """A plain dish: flat floor, straight sloping side, flat rim."""
    inner, outer = flat / 2, top / 2
    height = base + (outer - inner) * math.tan(math.radians(slope))
    return spun([(0.01, 0), (outer + rim, 0), (outer + rim, height), (outer, height),
                 (inner, base), (0.01, base)])


def box_points(width: float, depth: float, bottom: float, top: float) -> List[Point]:
    corners = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    return [(x * width / 2, y * depth / 2, z) for z in (bottom, top) for x, y in corners]


def cylinder_points(width: float, bottom: float, top: float) -> List[Point]:
    turns = [2 * math.pi * s / ROUND_SIDES for s in range(ROUND_SIDES)]
    return [(width / 2 * math.cos(a), width / 2 * math.sin(a), z)
            for z in (bottom, top) for a in turns]


def volume_and_centre(shape: Shape) -> Tuple[float, Vector]:
    vertices, triangles = shape
    total, moment = 0.0, Vector((0, 0, 0))
    for triangle in triangles:
        a, b, c = (Vector(vertices[i]) for i in triangle)
        piece = a.dot(b.cross(c)) / 6
        total += piece
        moment += piece * (a + b + c) / 4
    return total, moment / total


def upward_faces(shape: Shape) -> List[Tuple[float, float, List[Vector]]]:
    """Every face that looks up, as (how level it is, area, corners)."""
    vertices, triangles = shape
    faces = []
    for triangle in triangles:
        a, b, c = corners = [Vector(vertices[i]) for i in triangle]
        normal = (b - a).cross(c - a)
        if normal.length and normal.normalized().z > 0.01:
            faces.append((round(normal.normalized().z, 2), normal.length / 2, corners))
    return faces


def floor_height(faces: List[Tuple[float, float, List[Vector]]]) -> float:
    """The level with the most flat area near the middle."""
    areas: Dict[float, float] = {}
    for level, area, corners in faces:
        if level == 1 and min(math.hypot(p.x, p.y) for p in corners) < FLOOR_REACH_MM:
            height = round(corners[0].z, 2)
            areas[height] = areas.get(height, 0.0) + area
    return max(areas, key=areas.get)


def solid_blocks(shape: Shape) -> List[List[Point]]:
    """Cut a dish or floor into solid blocks, each a list of corner points."""
    faces = upward_faces(shape)
    floor = floor_height(faces)
    groups: Dict[object, set] = {}
    for level, _, corners in faces:
        lowest = min(p.z for p in corners)
        if lowest < floor - 0.05:
            continue        # the bottom of a mark or a screw hole
        middle = sum(corners, Vector((0, 0, 0))) / 3
        turn = math.atan2(middle.y, middle.x) / (2 * math.pi) % 1
        on_floor = level == 1 and lowest < floor + 0.05
        key = "floor" if on_floor else (level, round(lowest, 1), int(turn * SECTORS))
        points = {tuple(round(v, 4) for v in p) for p in corners}
        groups[key] = groups.get(key, set()) | points
    return [sorted(points | {(x, y, UNDERSIDE_MM) for x, y, _ in points})
            for points in groups.values()]


# ---------- the things that get dropped ----------

def thinned(points: Sequence[Point]) -> List[Point]:
    """Keep the points of a round part that lie on 48 even turns, for speed."""
    part = 2 * math.pi / ROUND_SIDES
    turns = [math.atan2(y, x) / part for x, y, _ in points]
    return [p for p, turn in zip(points, turns) if abs(turn - round(turn)) < 0.01]


def hull(points: Sequence[Point], across: float = 0.0) -> dict:
    """A solid block. `across` moves it sideways from the middle of the base."""
    return {"type": "hull", "points": list(points), "across": across}


def ball(height: float, radius: float, across: float = 0.0) -> dict:
    return {"type": "ball", "height": height, "radius": radius, "across": across}


def finished(pieces: List[dict], masses: Sequence[tuple]) -> dict:
    """`masses` lists (grams, height of its middle, sideways shift) for each part."""
    grams = sum(m for m, *_ in masses)
    balls = [Vector((p["across"], 0, p["height"])) for p in pieces if p["type"] == "ball"]
    return {"pieces": pieces, "grams": grams, "ball": balls[0] if balls else None,
            "balance": Vector((sum(m * x for m, _, x in masses) / grams, 0,
                               sum(m * z for m, z, _ in masses) / grams))}


def stand_with_box(box_grams: float, width: float, tall: float) -> dict:
    """B1 with B2 on its peg, from the real STL files, carrying a box."""
    base = read_stl(PARTS_FOLDER / "handle/stand-base.stl")
    plate_points, plate_faces = read_stl(PARTS_FOLDER / "handle/stand-plate.stl")
    shoulder = max(z for x, y, z in base[0] if math.hypot(x, y) > PEG_EDGE_MM)
    carry = shoulder + max(z for _, _, z in plate_points)
    if max(z for *_, z in base[0]) > carry:
        raise ValueError("the peg pokes out above the plate")
    # The plate is printed upside down, so turn it over.
    plate = [(x, -y, carry - z) for x, y, z in plate_points], plate_faces
    foot = [p for p in base[0] if p[2] <= FOOT_TOP_MM + 0.01]
    stem = [p for p in base[0] if p[2] >= FOOT_TOP_MM - 0.01
            and math.hypot(p[0], p[1]) < STEM_EDGE_MM]
    parts = [volume_and_centre(base), volume_and_centre(plate)]
    masses = [(volume * PLASTIC_GRAMS_PER_MM3, centre.z, 0.0) for volume, centre in parts]
    return finished([hull(thinned(foot)), hull(thinned(stem)), hull(thinned(plate[0])),
                     hull(box_points(width, width, carry, carry + tall))],
                    masses + [(box_grams, carry + tall / 2, 0.0)])


def object_on_foot(width: float, tall: float, grams: float, across: float = 0.0) -> dict:
    """A5 foot, the object, A4 ring and a ball. The putty between them is left out.

    `across` is how far off the middle of the foot the rest was stuck on.
    """
    foot = read_stl(PARTS_FOLDER / "towel-test/foot.stl")
    ring = read_stl(PARTS_FOLDER / "towel-test/ball-ring.stl")
    top = max(z for *_, z in foot[0])
    ring_base = top + tall
    middle = ring_base + RING_CENTRE_MM
    raised_ring = [(x, y, z + ring_base) for x, y, z in ring[0]]
    masses = [(volume * PLASTIC_GRAMS_PER_MM3, centre.z + lift, shift)
              for (volume, centre), lift, shift in (
                  (volume_and_centre(foot), 0.0, 0.0),
                  (volume_and_centre(ring), ring_base, across))]
    return finished(
        [hull(thinned(foot[0])), hull(cylinder_points(width, top, ring_base), across),
         hull(thinned(raised_ring), across), ball(middle, BALL_RADIUS_MM, across)],
        masses + [(grams, top + tall / 2, across), (BALL_GRAMS, middle, across)])


def bare_object(width: float, tall: float, grams: float) -> dict:
    return finished([hull(cylinder_points(width, 0, tall))], [(grams, tall / 2, 0.0)])


def object_with_ball(width: float, tall: float, grams: float) -> dict:
    """What the first dish was tried with: a ball straight on top, and no foot."""
    middle = tall + BALL_RADIUS_MM
    return finished([hull(cylinder_points(width, 0, tall)), ball(middle, BALL_RADIUS_MM)],
                    [(grams, tall / 2, 0.0), (BALL_GRAMS, middle, 0.0)])


OBJECTS = {
    "60 g box": (stand_with_box, 60.0, 60.0, 80.0),
    "15 g box": (stand_with_box, 15.0, 40.0, 50.0),
    "foot 25x25": (object_on_foot, 25.0, 25.0, 20.0),
    "foot 40x20": (object_on_foot, 40.0, 20.0, 20.0),
    "foot 20x12": (object_on_foot, 20.0, 12.0, 5.0),
    "foot 25x40": (object_on_foot, 25.0, 40.0, 20.0),
    "foot 25x25 off 3": (object_on_foot, 25.0, 25.0, 20.0, STUCK_ON_WRONG_MM),
    "foot 40x20 off 3": (object_on_foot, 40.0, 20.0, 20.0, STUCK_ON_WRONG_MM),
    "foot 20x12 off 3": (object_on_foot, 20.0, 12.0, 5.0, STUCK_ON_WRONG_MM),
    "bare 25x25": (bare_object, 25.0, 25.0, 20.0),
    "bare 40x20": (bare_object, 40.0, 20.0, 20.0),
    "first narrow": (object_with_ball, 25.0, 40.0, 20.0),
    "first wide": (object_with_ball, 45.0, 20.0, 20.0),
}


def make_object(name: str) -> dict:
    maker, *sizes = OBJECTS[name]
    return maker(*sizes)


# ---------- the physics scene ----------

class World:
    """One Blender scene that holds many separate drops."""

    def __init__(self, seconds: float = SECONDS, steps: int = STEPS_PER_FRAME) -> None:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.scene = bpy.context.scene
        self.scene.render.fps = FRAMES_PER_SECOND
        self.scene.gravity = (0, 0, -REAL_GRAVITY * LENGTH_SCALE)
        self.frames = round(seconds * FRAMES_PER_SECOND)
        bpy.ops.rigidbody.world_add()
        physics = self.scene.rigidbody_world
        physics.substeps_per_frame = steps
        physics.solver_iterations = SOLVER_ROUNDS
        physics.use_split_impulse = True
        physics.point_cache.frame_start = 1
        physics.point_cache.frame_end = self.frames + 1
        self.still: list = []
        self.loose: list = []
        self.children: list = []
        self.meshes: dict = {}

    def mesh(self, key: object, vertices: Sequence[Point],
             triangles: Sequence[Tuple[int, ...]] = ()) -> bpy.types.Mesh:
        if key not in self.meshes:
            mesh = bpy.data.meshes.new("mesh")
            mesh.from_pydata([[v * UNITS_PER_MM for v in p] for p in vertices], [], triangles)
            self.meshes[key] = mesh
        return self.meshes[key]

    def link(self, mesh: bpy.types.Mesh, matrix: Matrix) -> bpy.types.Object:
        item = bpy.data.objects.new("item", mesh)
        self.scene.collection.objects.link(item)
        placed = matrix.copy()
        placed.translation = matrix.translation * UNITS_PER_MM
        item.matrix_world = placed
        return item

    def add_still(self, key: str, blocks: Sequence[Sequence[Point]], matrix: Matrix,
                  friction: float) -> None:
        for number, points in enumerate(blocks):
            self.still.append((self.link(self.mesh((key, number), points), matrix), friction))

    def add_loose(self, key: str, body: dict, matrix: Matrix, friction: float,
                  group: int = 0) -> None:
        """`matrix` places the middle of the object's base.

        Objects in different groups pass through each other.
        """
        balance = body["balance"]
        # Only the pieces can touch things. The parent just needs some shape.
        speck = self.mesh("speck", [(0.1, 0, 0), (0, 0.1, 0), (0, 0, 0.1)], [(0, 1, 2)])
        parent = self.link(speck, matrix @ Matrix.Translation(balance))
        self.loose.append((parent, friction, body, group))
        for number, piece in enumerate(body["pieces"]):
            mesh = self.mesh((key, number, "loose"), skin_removed(piece, balance))
            child = bpy.data.objects.new("piece", mesh)
            self.scene.collection.objects.link(child)
            child.parent = parent
            if piece["type"] == "ball":
                child.location = (body["ball"] - balance) * UNITS_PER_MM
            self.children.append((child, piece["type"], friction))

    def run(self, watch: Sequence[int] = ()) -> Dict[int, List[Matrix]]:
        """Play it through. Returns where each base is at the frames in `watch`."""
        self.start_physics()
        seen = {}
        for frame in range(self.frames + 1):
            self.scene.frame_set(frame + 1)
            if frame in watch or frame == self.frames:
                graph = bpy.context.evaluated_depsgraph_get()
                seen[frame] = [base_of(parent.evaluated_get(graph).matrix_world, body)
                               for parent, _, body, _ in self.loose]
        return seen

    def start_physics(self) -> None:
        make_bodies([item for item, _ in self.still], "PASSIVE")
        make_bodies([row[0] for row in self.loose + self.children], "ACTIVE")
        for item, friction in self.still:
            settle(item.rigid_body, "CONVEX_HULL", friction, skin=0.0)
            item.rigid_body.collision_collections = [True] * SHARE
        for item, friction, body, group in self.loose:
            settle(item.rigid_body, "COMPOUND", friction)
            item.rigid_body.mass = body["grams"] / 1000
            item.rigid_body.collision_collections = [i == group for i in range(SHARE)]
        for item, kind, friction in self.children:
            settle(item.rigid_body, "SPHERE" if kind == "ball" else "CONVEX_HULL", friction)


def make_bodies(items: List[bpy.types.Object], kind: str) -> None:
    bpy.ops.object.select_all(action="DESELECT")
    for item in items:
        item.select_set(True)
    bpy.context.view_layer.objects.active = items[0]
    bpy.ops.rigidbody.objects_add(type=kind)


def base_of(matrix: Matrix, body: dict) -> Matrix:
    placed = matrix.copy()
    placed.translation = matrix.translation / UNITS_PER_MM
    return placed @ Matrix.Translation(-body["balance"])


def skin_removed(piece: dict, balance: Vector) -> List[Point]:
    """Shrink a piece by the engine's skin, and measure from the balance point."""
    if piece["type"] == "ball":
        r = piece["radius"]
        return [(x * r, y * r, z * r) for x, y, z in
                [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]]
    points = piece["points"]
    low, high = min(p[2] for p in points), max(p[2] for p in points)
    shrunk = []
    for x, y, z in points:
        out = math.hypot(x, y)
        keep = max(out - SKIN_MM, 0) / out if out else 1
        level = min(max(z, low + SKIN_MM), high - SKIN_MM)
        shrunk.append((x * keep + piece["across"] - balance.x, y * keep, level - balance.z))
    return shrunk


def settle(body: bpy.types.RigidBodyObject, shape: str, friction: float,
           skin: float = SKIN_MM) -> None:
    body.collision_shape = shape
    body.mesh_source = "BASE"
    body.friction = math.sqrt(friction)
    body.restitution = 0.0
    body.use_margin = True
    body.collision_margin = skin * UNITS_PER_MM
    if body.type == "ACTIVE":
        body.linear_damping = 0.0
        body.angular_damping = 0.0
        body.use_deactivation = False


# ---------- one drop ----------

def start_pose(surface: Shape, tree: BVHTree, body: dict, offset: float, direction: float,
               lean: float) -> Matrix:
    """Where the object is let go: 3 mm above the first point it would touch.

    Far off centre the foot is over the sloping side, so 3 mm above the floor
    would put it inside the plastic. In the middle the two mean the same.
    A positive lean tips the top away from the middle.
    """
    angle = math.radians(direction)
    outward = Vector((math.cos(angle), math.sin(angle), 0))
    turn = Matrix.Rotation(math.radians(lean), 4, Vector((0, 0, 1)).cross(outward))
    lifted = Matrix.Translation(outward * offset + Vector((0, 0, 100))) @ turn
    gap = clearance(surface, tree, body["pieces"][0]["points"], lifted)
    return Matrix.Translation((0, 0, DROP_MM - gap)) @ lifted


def clearance(surface: Shape, tree: BVHTree, points: Sequence[Point], matrix: Matrix) -> float:
    """The shortest straight-down gap between an object and the surface."""
    placed = [matrix @ Vector(p) for p in points]
    under = BVHTree.FromPolygons(placed, [underside(points)])
    down = [tree.ray_cast(point, Vector((0, 0, -1)))[3] for point in placed]
    up = [under.ray_cast(Vector(v), Vector((0, 0, 1)))[3] for v in surface[0]]
    gaps = [gap for gap in down + up if gap is not None]
    if not gaps:
        raise ValueError("the object is not above the surface")
    return min(gaps)


def underside(points: Sequence[Point]) -> Tuple[int, ...]:
    """The bottom of the object, as one face."""
    low = min(p[2] for p in points)
    rim = [i for i, p in enumerate(points) if p[2] < low + 1e-4 and math.hypot(p[0], p[1]) > 1]
    return tuple(sorted(rim, key=lambda i: math.atan2(points[i][1], points[i][0])))


def drop_all(kit_name: str, label: str, surface: Shape, cases: Sequence[Case],
             steps: int = STEPS_PER_FRAME, seconds: float = SECONDS) -> List[dict]:
    world = World(seconds, steps)
    bodies = {name: make_object(name) for name in {case[0] for case in cases}}
    blocks = solid_blocks(surface)
    tree = BVHTree.FromPolygons([Vector(v) for v in surface[0]], surface[1])
    poses: Dict[tuple, Matrix] = {}
    dishes: Dict[tuple, Vector] = {}
    used: Dict[float, int] = {}
    places = []
    for name, friction, *start in cases:
        seat = used.get(friction, 0)        # drops with the same friction share dishes
        used[friction] = seat + 1
        dish = (friction, seat // SHARE)
        if dish not in dishes:
            dishes[dish] = Vector((len(dishes) * SPACING_MM, 0, 0))
            world.add_still("surface", blocks, Matrix.Translation(dishes[dish]), friction)
        pose = (name, *start)
        if pose not in poses:
            poses[pose] = start_pose(surface, tree, bodies[name], *start)
        world.add_loose(name, bodies[name], Matrix.Translation(dishes[dish]) @ poses[pose],
                        friction, seat % SHARE)
        places.append(dishes[dish])
    before = world.frames - FRAMES_PER_SECOND // 10
    seen = world.run(watch=(before,))
    return [result_row(kit_name, label, case, bodies[case[0]]["ball"], place, early, late)
            for case, place, early, late in zip(cases, places, seen[before], seen[world.frames])]


def result_row(kit_name: str, label: str, case: Case, ball_centre: Optional[Vector],
               place: Vector, early: Matrix, late: Matrix) -> dict:
    end = late.translation - place
    away = math.hypot(end.x, end.y)
    upright = late.to_3x3() @ Vector((0, 0, 1))
    end_lean = math.degrees(math.acos(max(-1.0, min(1.0, upright.z))))
    ball_end = late @ ball_centre - place if ball_centre is not None else None
    ball_away = round(math.hypot(ball_end.x, ball_end.y), 2) if ball_end is not None else ""
    moving = (late.translation - early.translation).length > MOVING_LIMIT_MM
    success = away <= KITS[kit_name]["near"] and end_lean <= UPRIGHT_LIMIT_DEGREES and not moving
    return dict(zip(COLUMNS, (
        kit_name, label, *case, round(away, 2), round(end_lean, 2), round(end.z, 2),
        ball_away, "yes" if moving else "no", "yes" if success else "no")))


def surface_for(kit_name: str, label: str) -> Shape:
    if label == FIRST_DISH:
        return dish_shape(flat=25.0, slope=35.0, top=80.0)
    if (kit_name, label) in SURFACE_FILES:
        return read_stl(PARTS_FOLDER / SURFACE_FILES[kit_name, label])
    # The handle kit has no flat part, so its flat floor is a plain disc.
    return spun([(0.01, 0), (75.0, 0), (75.0, 2.4), (0.01, 2.4)])


# ---------- proving the set-up ----------

def check_slopes() -> List[tuple]:
    """A block must slide only if the slope is steeper than its friction allows."""
    seconds, world = 1.0, World(1.0)
    block = finished([hull(box_points(20, 20, 0, 10))], [(20.0, 5.0, 0.0)])
    plank = [box_points(800, 800, -10, 0)]
    cases = [(friction, difference, facing) for friction in FRICTIONS
             for difference in (-2.0, -1.0, 1.0, 2.0) for facing in (0, 30, 45, 90)]
    for i, (friction, difference, facing) in enumerate(cases):
        slope = math.atan(friction) + math.radians(difference)
        tilt = (Matrix.Translation((0, 0, i * 1000.0))
                @ Matrix.Rotation(math.radians(facing), 4, "Z") @ Matrix.Rotation(slope, 4, "Y"))
        world.add_still("plank", plank, tilt, friction)
        world.add_loose("block", block, tilt, friction)
    seen = world.run(watch=(0,))
    rows = []
    for case, first, last in zip(cases, seen[0], seen[world.frames]):
        slope = math.atan(case[0]) + math.radians(case[1])
        moved = (last.translation - first.translation).length
        # The friction that a textbook sum needs for the block to go this far.
        felt = math.tan(slope) - 2 * moved / (
            REAL_GRAVITY * 1000 * math.cos(slope) * seconds ** 2)
        rows.append((*case, math.degrees(slope), moved, felt))
    return rows


def wall_planes(blocks: Sequence[Sequence[Point]], radius: float) -> List[Tuple[Vector, Vector]]:
    """Inward planes of the faceted wall at the test radius, one per sector.

    Each collision hull joins the two ends of its lower arc with a chord.
    The ends of the upper arc sit on the same plane to STL rounding accuracy.
    """
    planes = []
    for block in blocks:
        radii = [math.hypot(x, y) for x, y, _ in block]
        if not min(radii) < radius < max(radii):
            continue
        face = [Vector(p) for p in block if p[2] > UNDERSIDE_MM]
        low, high = min(p.z for p in face), max(p.z for p in face)
        if high <= low:
            continue
        bottom = [p for p in face if p.z == low]
        top = [p for p in face if p.z == high]
        a, b = max(((a, b) for a in bottom for b in bottom),
                   key=lambda pair: (pair[0] - pair[1]).length)
        c = max(top, key=lambda p: (p - b).length)
        normal = (b - a).cross(c - a).normalized()
        if normal.z < 0:
            normal = -normal
        if normal.z <= 0 or max((p - a).dot(normal) for p in face) > 0.001:
            raise ValueError("wall hull does not match its contact plane")
        planes.append((a, normal))
    if len(planes) != SECTORS:
        raise ValueError("missing wall sectors at the check radius")
    return planes


def wall_gap(body: dict, pose: Matrix, planes: Sequence[Tuple[Vector, Vector]]) -> float:
    """Signed vertical gap of a rounded test block above the collision surface."""
    core = skin_removed(body["pieces"][0], body["balance"])
    centres = [pose @ (Vector(p) + body["balance"]) for p in core]
    return min(((point - origin).dot(normal) - SKIN_MM) / normal.z
               for point in centres for origin, normal in planes)


def check_dish_walls() -> List[tuple]:
    """The same question on the modelled dish walls, with a 6 mm wide block.

    It is only 2 mm tall, so that it slides and does not tip over.
    """
    world, cases = World(0.15), []
    block = finished([hull(box_points(6, 6, 0, 2))], [(1.0, 1.0, 0.0)])
    for kit_name, radius in (("towel", 31.0), ("handle", 45.0)):
        surface = surface_for(kit_name, "dish")
        blocks = solid_blocks(surface)
        tree = BVHTree.FromPolygons([Vector(v) for v in surface[0]], surface[1])
        wall, facing_out, *_ = tree.ray_cast(Vector((radius, 0.2, 100)), Vector((0, 0, -1)))
        height, slope = wall.z, math.degrees(math.acos(abs(facing_out.z)))
        planes = wall_planes(blocks, radius)
        for steeper in (-3.0, 3.0):
            friction = math.tan(math.radians(slope - steeper))
            for facing in (0, 100, 225):
                place = Matrix.Translation((len(cases) * SPACING_MM, 0, 0))
                pose = (Matrix.Rotation(math.radians(facing), 4, "Z")
                        @ Matrix.Translation((radius, 0, height))
                        @ Matrix.Rotation(math.radians(-slope), 4, "Y"))
                # A centre ray alone can put corners inside the curved wall.
                # Seat the whole rounded block 1 micrometre above first contact.
                pose.translation.z += 0.001 - wall_gap(block, pose, planes)
                if not 0 < wall_gap(block, pose, planes) < 0.002:
                    raise ValueError("invalid initial wall clearance")
                world.add_still(kit_name, blocks, place, friction)
                world.add_loose("block", block, place @ pose, friction)
                cases.append((kit_name, slope, friction, steeper > 0, facing))
    seen = world.run(watch=(0,))
    return [(*case, (last.translation - first.translation).length)
            for case, first, last in zip(cases, seen[0], seen[world.frames])]


def run_checks(work: Path) -> bool:
    """Print both checks, and save plain lines for the summary."""
    slopes, walls = check_slopes(), check_dish_walls()
    for row in slopes:
        print("SLOPE friction %.2f, %+.0f deg, facing %d: slope %.1f, moved %.2f mm, "
              "friction felt %.4f" % row)
    for row in walls:
        print("WALL %s %.0f deg, friction %.2f, should slide %s, facing %d: moved %.2f mm" % row)
    still = max(row[4] for row in slopes if row[1] < 0)
    slid = min(row[4] for row in slopes if row[1] > 0)
    error = max(abs(row[0] - row[5]) for row in slopes if row[1] > 0)
    wall_still = max(row[5] for row in walls if not row[3])
    wall_moved = min(row[5] for row in walls if row[3])
    passed = still < 0.5 and slid > 10 and error < 0.02 and wall_still < 0.5 and wall_moved > 1
    lines = [
        f"The slope check {'passed' if passed else 'FAILED, so do not trust the results'}.",
        "",
        f"- {len(slopes)} blocks on plain slopes, at three frictions and four facings. On slopes "
        f"1 or 2 degrees too gentle, no block moved more than {still:.2f} mm in one second. On "
        f"slopes 1 or 2 degrees too steep, the shortest slide was {slid:.2f} mm. The distances "
        f"give a maximum friction error of {error:.4f}.",
        f"- {len(walls)} small blocks on the simulated dish walls. With slightly too much friction to "
        f"slide, the largest movement was {wall_still:.3f} mm in 0.15 seconds. With slightly too "
        f"little, the shortest slide was {wall_moved:.2f} mm."]
    work.mkdir(parents=True, exist_ok=True)
    (work / CHECK_NAME).write_text("\n".join(lines) + "\n")
    print("\n".join(lines))
    return passed


# ---------- commands ----------

def run_piece(kit_name: str, label: str, surface: Shape, names: Sequence[str],
              options: argparse.Namespace) -> None:
    frictions = (options.friction,) if options.friction else FRICTIONS
    names = (options.object,) if options.object else names
    rows = drop_all(kit_name, label, surface, cases_for(kit_name, label, frictions, names),
                    options.steps, options.seconds)
    kind = "trial" if options.job == "try" else "piece"
    name = f"{kind}-{kit_name}-{label}-{options.object or 'all'}-{options.friction or 'all'}.csv"
    write_csv(rows, options.work / name.replace(" ", "_"))
    print(label)
    print_table(rows, kit_name)


def parsed_options() -> argparse.Namespace:
    words = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser(prog="drop_sim.py")
    parser.add_argument("job", choices=("check", "run", "try", "report", "all"))
    parser.add_argument("names", nargs="*", help="a kit, then a surface or new sizes")
    parser.add_argument("--work", type=Path, default=Path(tempfile.gettempdir()) / "drop-sim")
    parser.add_argument("--friction", type=float, choices=FRICTIONS, help="only this one")
    parser.add_argument("--object", choices=tuple(OBJECTS), help="only this one")
    parser.add_argument("--steps", type=int, default=STEPS_PER_FRAME, help="per 1/60 second")
    parser.add_argument("--seconds", type=float, default=SECONDS)
    options = parser.parse_args(words)
    if options.job in ("run", "try") and (len(options.names) < 2 or options.names[0] not in KITS):
        parser.error("name a kit (handle or towel), then a surface or new sizes")
    if options.job == "run" and options.names[1] not in KITS[options.names[0]]["sets"]:
        parser.error(f"surfaces for this kit: {', '.join(KITS[options.names[0]]['sets'])}")
    return options


def main() -> None:
    options = parsed_options()
    if options.job in ("check", "all") and not run_checks(options.work):
        raise RuntimeError("Physics checks failed. Read check.txt before running drops.")
    if options.job == "run":
        kit_name, label = options.names
        run_piece(kit_name, label, surface_for(kit_name, label),
                  KITS[kit_name]["sets"][label], options)
    if options.job == "try":
        kit_name, *sizes = options.names
        numbers = {key: float(value) for key, value in (size.split("=") for size in sizes)}
        run_piece(kit_name, " ".join(sizes), dish_shape(**numbers),
                  KITS[kit_name]["sets"]["dish"], options)
    if options.job == "all":
        for kit_name, kit in KITS.items():
            for label, names in kit["sets"].items():
                run_piece(kit_name, label, surface_for(kit_name, label), names, options)
    if options.job in ("report", "all"):
        write_report(options.work)


if __name__ == "__main__":
    main()
