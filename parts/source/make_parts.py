"""Builds every printable part and saves it as a binary STL file.

Run it with Blender (written for version 5.2):
    blender -b --factory-startup -P make_parts.py

All sizes are in millimetres. Change a size below and run it again. Then run
test_parts.py, which holds its own copy of the sizes in the design brief.

Round parts are drawn as half of a cut-through, listed as (radius, height)
corners, and spun round the upright axis. Corners run anticlockwise: out along
the bottom, up the outside, and back along the top.
"""
import math
import struct
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix

PARTS_FOLDER = Path(__file__).resolve().parent.parent
TOWEL_FOLDER = PARTS_FOLDER / "towel-test"
HANDLE_FOLDER = PARTS_FOLDER / "handle"

# Shared sizes
SIDES = 192             # flat sides on every round shape
HOLE_SIDES = 96
CUTTER_TURN = 0.5       # half a side, so cutter corners miss the part's corners
BALL_STEPS = 16         # straight steps along each half of the button's ball
SEAT_STEPS = 8          # straight steps across the ball ring's seat
CHAMFER = 0.5           # blunts sharp outer edges
CUT_EXTRA = 1.0         # how far a cutter pokes out past the part
MERGE_DISTANCE = 1e-4   # joins stray corners left by a cut
MARK_WIDTH = 1.6
MARK_LENGTH = 16.0

# A1 dish, A6 small dish and A2 flat floor
DISH_FLAT_WIDTH = 46.0          # the 44 mm shared foot, with 1 mm to spare all round
DISH_SLOPE_DEGREES = 50.0       # copes with grippier surfaces than 45 did in drop_sim.py
SMALL_DISH_FLAT_WIDTH = 33.0    # for bare objects up to 33 mm wide
SMALL_DISH_SLOPE_DEGREES = 45.0
DISH_TOP_WIDTH = 80.0
DISH_BASE = 2.0
DISH_RIM = 2.0
DISH_MARK_DEPTH = 0.4           # leaves 1.6 mm of plastic below the marks
FLOOR_WIDTH = 84.0
FLOOR_THICKNESS = DISH_BASE     # keeps both floors at the same height
FLOOR_MARK_DEPTH = 0.4          # leaves 1.6 mm of plastic below the marks
FLOOR_RING_WIDTH = 25.0

# A3 button
BUTTON_BALL_WIDTH = 28.0
BUTTON_FLAT_WIDTH = 20.0
BUTTON_NECK_WIDTH = 10.0
BUTTON_NECK_LENGTH = 8.0
BUTTON_BASE_WIDTH = 22.0
BUTTON_BASE_EDGE = 2.0

# A4 ring for a ping-pong ball
RING_WIDTH = 20.0
RING_HEIGHT = 5.0
RING_HOLE_WIDTH = 12.0
RING_LIP = 1.0
BALL_RADIUS = 20.0

# A5 shared foot for every friendly object
SHARED_FOOT_WIDTH = 44.0
SHARED_FOOT_THICKNESS = 1.6     # too thin to blunt the top edge as well
SHARED_FOOT_CHAMFER = 1.0
SHARED_FOOT_RINGS = (20.0, 30.0)
SHARED_FOOT_CROSS = 40.0
SHARED_FOOT_MARK_WIDTH = 1.6
SHARED_FOOT_MARK_HEIGHT = 0.4   # raised, because a groove would thin the plate

# B1 stand base
FOOT_WIDTH = 70.0
FOOT_THICKNESS = 3.0
FOOT_CHAMFER = 1.0
STEM_WIDTH = 14.0
STEM_LENGTH = 50.0
STEM_FILLET = 4.0
PEG_WIDTH = 8.0
PEG_HEIGHT = 6.0

# B2 stand plate
PLATE_WIDTH = 55.0
PLATE_THICKNESS = 2.0
PEG_HOLE_WIDTH = 8.2
BOSS_HEIGHT = 4.5       # leaves the peg 0.5 mm below the object side
BOSS_FILLET = 2.0
SLOT_LENGTH = 14.0
SLOT_WIDTH = 3.0
SLOT_FROM_CENTRE = 22.5

# B3 handle dish
TRAY_FLOOR_WIDTH = 72.0
TRAY_SLOPE = 15.0       # as wide as it is high, so 45 degrees
TRAY_WALL = 2.0
TRAY_BASE = 2.4
TRAY_RIM = 2.2
SCREW_SPACING = 50.0
SCREW_HOLE_WIDTH = 4.4  # a 4 mm screw drops through
SCREW_HEAD_WIDTH = 8.8  # a flat 4 mm screw head sits just below the floor

# B4 riser
RISER_WIDTH = 80.0
RISER_HEIGHT = 50.0
RISER_WALL = 2.4
RISER_RING = 2.4
RISER_TOP_OPENING = 66.0
RISER_BOTTOM_OPENING = 38.0
LUG_WIDTH = 14.0
LUG_REACH = 19.0        # how close the lugs come to the middle
LUG_ROOT = 38.3         # inside the tube wall, so that the lug joins it
PILOT_HOLE_WIDTH = 3.4  # a 4 mm screw cuts its own thread

# B5 corner
CORNER_LEG = 45.0
CORNER_SLOPE = 15.0
CORNER_LAND = 2.0
CORNER_BASE = 2.0
CORNER_FLANGE = 16.0
CORNER_SLOT_TRAVEL = 10.0
CORNER_SLOT_ALONG = 24.0
CORNER_SLOT_OUT = 8.5


# ---------- making solids ----------

def object_from(vertices, faces, name="solid"):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.validate()
    solid = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(solid)
    return solid


def revolve(profile, sides=SIDES, turn=0.0):
    """Spin a closed list of (radius, height) corners into a solid.

    `turn` rotates it by a fraction of one side.
    """
    vertices, rings = [], []
    for radius, height in profile:
        start = len(vertices)
        if radius == 0:
            vertices.append((0.0, 0.0, height))
            rings.append([start] * sides)
            continue
        for step in range(sides):
            angle = 2 * math.pi * (step + turn) / sides
            vertices.append((radius * math.cos(angle), radius * math.sin(angle), height))
        rings.append(list(range(start, start + sides)))
    faces = []
    for lower, upper in zip(rings, rings[1:] + rings[:1]):
        for step in range(sides):
            following = (step + 1) % sides
            corners = (lower[step], lower[following], upper[following], upper[step])
            face = tuple(dict.fromkeys(corners))
            if len(face) >= 3:
                faces.append(face)
    return object_from(vertices, faces)


def stack_sections(sections):
    """Join matching closed outlines, one after another, and cap both ends."""
    count = len(sections[0])
    vertices = [point for section in sections for point in section]
    faces = [tuple(reversed(range(count)))]
    for layer in range(len(sections) - 1):
        first, second = layer * count, (layer + 1) * count
        for i in range(count):
            j = (i + 1) % count
            faces.append((first + i, first + j, second + j, second + i))
    faces.append(tuple(range(len(vertices) - count, len(vertices))))
    return object_from(vertices, faces)


def prism(outline, bottom, top):
    """An upright solid with the same flat outline from bottom to top."""
    return stack_sections([[(x, y, z) for x, y in outline] for z in (bottom, top)])


def box(size_x, size_y, bottom, top, centre=(0.0, 0.0)):
    half_x, half_y = size_x / 2, size_y / 2
    outline = [(-half_x, -half_y), (half_x, -half_y), (half_x, half_y), (-half_x, half_y)]
    return prism([(centre[0] + x, centre[1] + y) for x, y in outline], bottom, top)


def moved(solid, x=0.0, y=0.0):
    solid.data.transform(Matrix.Translation((x, y, 0)))
    return solid


def arc(centre_height, radius, start_radius, end_radius, steps, lower_half):
    """Points on a ball's outline between two distances from the axis."""
    sign = -1 if lower_half else 1
    first = math.asin(start_radius / radius)
    last = math.asin(end_radius / radius)
    angles = [first + (last - first) * i / steps for i in range(steps + 1)]
    return [(radius * math.sin(a), centre_height + sign * radius * math.cos(a))
            for a in angles]


# ---------- cutting and cleaning ----------

def combine(solid, tool, operation):
    modifier = solid.modifiers.new("cut", "BOOLEAN")
    modifier.operation = operation
    modifier.solver = "EXACT"
    modifier.object = tool
    bpy.context.view_layer.update()
    evaluated = solid.evaluated_get(bpy.context.evaluated_depsgraph_get())
    result = bpy.data.meshes.new_from_object(evaluated)
    solid.modifiers.clear()
    solid.data = result
    bpy.data.objects.remove(tool, do_unlink=True)
    return solid


def cut(solid, *tools):
    for tool in tools:
        combine(solid, tool, "DIFFERENCE")
    return solid


def cleaned_triangles(solid):
    """Tidy the mesh and return it as triangles with outward faces."""
    mesh = bmesh.new()
    mesh.from_mesh(solid.data)
    bmesh.ops.remove_doubles(mesh, verts=mesh.verts, dist=MERGE_DISTANCE)
    bmesh.ops.dissolve_degenerate(mesh, edges=mesh.edges, dist=MERGE_DISTANCE)
    bmesh.ops.triangulate(mesh, faces=mesh.faces)
    bmesh.ops.recalc_face_normals(mesh, faces=mesh.faces)
    if mesh.calc_volume(signed=True) < 0:
        bmesh.ops.reverse_faces(mesh, faces=mesh.faces)
    open_edges = sum(1 for edge in mesh.edges if not edge.is_manifold)
    if open_edges:
        raise RuntimeError(f"{open_edges} edges are not shared by exactly two faces")
    mesh.normal_update()
    triangles = [(tuple(face.normal), [tuple(v.co) for v in face.verts])
                 for face in mesh.faces]
    mesh.free()
    return triangles


def save_stl(solid, path):
    triangles = cleaned_triangles(solid)
    header = f"robot-friendly {path.stem}, millimetres".encode().ljust(80, b" ")
    records = [struct.pack("<12fH", *normal, *corners[0], *corners[1], *corners[2], 0)
               for normal, corners in triangles]
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(header + struct.pack("<I", len(records)) + b"".join(records))
    print(f"saved {path.name}: {len(records)} triangles")


# ---------- shared cutters ----------

def plus_sign(length, width, bottom, top):
    """Drawn as one outline, so that it cuts or joins in one go."""
    long, short = length / 2, width / 2
    outline = [(-short, -long), (short, -long), (short, -short), (long, -short),
               (long, short), (short, short), (short, long), (-short, long),
               (-short, short), (-long, short), (-long, -short), (-short, -short)]
    return prism(outline, bottom, top)


def cross_mark(top, depth):
    return plus_sign(MARK_LENGTH, MARK_WIDTH, top - depth, top + CUT_EXTRA)


def round_hole(width, bottom, top, x=0.0, y=0.0):
    radius = width / 2
    profile = [(0, bottom), (radius, bottom), (radius, top), (0, top)]
    return moved(revolve(profile, HOLE_SIDES, CUTTER_TURN), x, y)


def countersunk_hole(x):
    """A screw hole that opens at 45 degrees to meet the dish floor."""
    hole, head = SCREW_HOLE_WIDTH / 2, SCREW_HEAD_WIDTH / 2
    top = TRAY_BASE + CUT_EXTRA
    profile = [(0, -CUT_EXTRA), (hole, -CUT_EXTRA), (hole, TRAY_BASE - (head - hole)),
               (head + CUT_EXTRA, top), (0, top)]
    return moved(revolve(profile, HOLE_SIDES, CUTTER_TURN), x)


def rounded_slot(centre, travel, width, angle, bottom, top):
    """A slot with round ends. `travel` is how far a screw can slide in it."""
    half = HOLE_SIDES // 2
    outline = []
    for end in (1, -1):
        for step in range(half + 1):
            turn = -math.pi / 2 + math.pi * step / half + (0 if end == 1 else math.pi)
            outline.append((end * travel / 2 + width / 2 * math.cos(turn),
                            width / 2 * math.sin(turn)))
    cos, sin = math.cos(angle), math.sin(angle)
    placed = [(centre[0] + x * cos - y * sin, centre[1] + x * sin + y * cos)
              for x, y in outline]
    return prism(placed, bottom, top)


# ---------- kit A: the towel test ----------

def sloped_dish(flat_width, slope_degrees):
    flat, top = flat_width / 2, DISH_TOP_WIDTH / 2
    depth = (top - flat) * math.tan(math.radians(slope_degrees))
    height, outside = DISH_BASE + depth, top + DISH_RIM
    # The outside follows the inside, but never leans out past 45 degrees, so
    # that it prints without supports.
    outer_slope = math.radians(max(slope_degrees, 45.0))
    foot = outside - (height - DISH_RIM) / math.tan(outer_slope)
    dish = revolve([
        (0, 0), (foot, 0), (outside, height - DISH_RIM), (outside, height - CHAMFER),
        (outside - CHAMFER, height), (top, height), (flat, DISH_BASE), (0, DISH_BASE)])
    return cut(dish, cross_mark(DISH_BASE, DISH_MARK_DEPTH))


def make_dish():
    return sloped_dish(DISH_FLAT_WIDTH, DISH_SLOPE_DEGREES)


def make_small_dish():
    return sloped_dish(SMALL_DISH_FLAT_WIDTH, SMALL_DISH_SLOPE_DEGREES)


def make_shared_foot():
    """A thin round plate. Raised rings and a cross help you centre an object."""
    edge, plate = SHARED_FOOT_WIDTH / 2, SHARED_FOOT_THICKNESS
    top, half = plate + SHARED_FOOT_MARK_HEIGHT, SHARED_FOOT_MARK_WIDTH / 2
    rings = [corner for width in reversed(SHARED_FOOT_RINGS) for corner in (
        (width / 2 + half, plate), (width / 2 + half, top),
        (width / 2 - half, top), (width / 2 - half, plate))]
    foot = revolve([(0, 0), (edge - SHARED_FOOT_CHAMFER, 0), (edge, SHARED_FOOT_CHAMFER),
                    (edge, plate)] + rings + [(0, plate)])
    cross = plus_sign(SHARED_FOOT_CROSS, SHARED_FOOT_MARK_WIDTH, plate / 2, top)
    return combine(foot, cross, "UNION")


def make_flat_floor():
    edge, top = FLOOR_WIDTH / 2, FLOOR_THICKNESS
    middle, half = FLOOR_RING_WIDTH / 2, MARK_WIDTH / 2
    groove = top - FLOOR_MARK_DEPTH
    disc = revolve([
        (0, 0), (edge - CHAMFER, 0), (edge, CHAMFER), (edge, top - CHAMFER),
        (edge - CHAMFER, top), (middle + half, top), (middle + half, groove),
        (middle - half, groove), (middle - half, top), (0, top)])
    return cut(disc, cross_mark(top, FLOOR_MARK_DEPTH))


def make_button():
    """Drawn upside down: sliced ball on the bed, wide base at the top."""
    ball, flat = BUTTON_BALL_WIDTH / 2, BUTTON_FLAT_WIDTH / 2
    neck, base = BUTTON_NECK_WIDTH / 2, BUTTON_BASE_WIDTH / 2
    centre = math.sqrt(ball ** 2 - flat ** 2)
    lower = arc(centre, ball, flat, ball, BALL_STEPS, lower_half=True)
    upper = arc(centre, ball, ball, neck, BALL_STEPS, lower_half=False)
    flare_start = upper[-1][1] + BUTTON_NECK_LENGTH
    flare_end = flare_start + (base - neck)
    top = flare_end + BUTTON_BASE_EDGE
    return revolve([(0, 0), (flat, 0)] + lower[1:] + upper[1:] + [
        (neck, flare_start), (base, flare_end), (base, top - CHAMFER),
        (base - CHAMFER, top), (0, top)])


def make_ball_ring():
    outside, hole = RING_WIDTH / 2, RING_HOLE_WIDTH / 2
    seat_edge = outside - RING_LIP
    centre = RING_HEIGHT + math.sqrt(BALL_RADIUS ** 2 - seat_edge ** 2)
    seat = arc(centre, BALL_RADIUS, seat_edge, hole, SEAT_STEPS, lower_half=True)
    return revolve([
        (hole, 0), (outside - CHAMFER, 0), (outside, CHAMFER),
        (outside, RING_HEIGHT - CHAMFER), (outside - CHAMFER, RING_HEIGHT)] + seat)


# ---------- kit B: the handle kit ----------

def make_stand_base():
    foot, stem, peg = FOOT_WIDTH / 2, STEM_WIDTH / 2, PEG_WIDTH / 2
    shoulder = FOOT_THICKNESS + STEM_LENGTH
    top = shoulder + PEG_HEIGHT
    return revolve([
        (0, 0), (foot - FOOT_CHAMFER, 0), (foot, FOOT_CHAMFER),
        (foot, FOOT_THICKNESS - CHAMFER), (foot - CHAMFER, FOOT_THICKNESS),
        (stem + STEM_FILLET, FOOT_THICKNESS), (stem, FOOT_THICKNESS + STEM_FILLET),
        (stem, shoulder - CHAMFER), (stem - CHAMFER, shoulder), (peg, shoulder),
        (peg, top - CHAMFER), (peg - CHAMFER, top), (0, top)])


def make_stand_plate():
    """Drawn upside down: the side that carries the object is on the bed."""
    edge, boss, hole = PLATE_WIDTH / 2, STEM_WIDTH / 2, PEG_HOLE_WIDTH / 2
    top = PLATE_THICKNESS + BOSS_HEIGHT
    plate = revolve([
        (hole + CHAMFER, 0), (edge - CHAMFER, 0), (edge, CHAMFER),
        (edge, PLATE_THICKNESS - CHAMFER), (edge - CHAMFER, PLATE_THICKNESS),
        (boss + BOSS_FILLET, PLATE_THICKNESS), (boss, PLATE_THICKNESS + BOSS_FILLET),
        (boss, top - CHAMFER), (boss - CHAMFER, top), (hole + CHAMFER, top),
        (hole, top - CHAMFER), (hole, CHAMFER)])
    low, high = -CUT_EXTRA, PLATE_THICKNESS + CUT_EXTRA
    sides = [box(SLOT_WIDTH, SLOT_LENGTH, low, high, (side * SLOT_FROM_CENTRE, 0))
             for side in (1, -1)]
    ends = [box(SLOT_LENGTH, SLOT_WIDTH, low, high, (0, side * SLOT_FROM_CENTRE))
            for side in (1, -1)]
    return cut(plate, *sides, *ends)


def make_handle_dish():
    floor, top_inside = TRAY_FLOOR_WIDTH / 2, TRAY_FLOOR_WIDTH / 2 + TRAY_SLOPE
    height, outside = TRAY_BASE + TRAY_SLOPE, top_inside + TRAY_RIM
    # The outside runs parallel to the inside, one wall thickness away.
    foot = floor + TRAY_WALL * math.sqrt(2) - TRAY_BASE
    dish = revolve([
        (0, 0), (foot, 0), (outside, outside - foot), (outside, height - CHAMFER),
        (outside - CHAMFER, height), (top_inside, height), (floor, TRAY_BASE),
        (0, TRAY_BASE)])
    return cut(dish, countersunk_hole(-SCREW_SPACING / 2),
               countersunk_hole(SCREW_SPACING / 2))


def riser_lug(side):
    """A shelf for one screw, with a 45 degree underside."""
    shelf = RISER_HEIGHT - RISER_RING
    outline = [(LUG_REACH, shelf), (LUG_ROOT, shelf - (LUG_ROOT - LUG_REACH)),
               (LUG_ROOT, RISER_HEIGHT), (LUG_REACH, RISER_HEIGHT)]
    half = LUG_WIDTH / 2
    return stack_sections(
        [[(side * x, y, z) for x, z in outline] for y in (half * side, -half * side)])


def make_riser():
    outside, inside = RISER_WIDTH / 2, RISER_WIDTH / 2 - RISER_WALL
    top_edge, bottom_edge = RISER_TOP_OPENING / 2, RISER_BOTTOM_OPENING / 2
    shelf, spacing = RISER_HEIGHT - RISER_RING, SCREW_SPACING / 2
    tube = revolve([
        (bottom_edge, 0), (outside - CHAMFER, 0), (outside, CHAMFER),
        (outside, RISER_HEIGHT - CHAMFER), (outside - CHAMFER, RISER_HEIGHT),
        (top_edge, RISER_HEIGHT), (top_edge, shelf),
        (inside, shelf - (inside - top_edge)), (inside, RISER_RING),
        (bottom_edge, RISER_RING)])
    for side in (1, -1):
        combine(tube, riser_lug(side), "UNION")
    # The bottom holes are a quarter turn from the lugs. A screwdriver can then
    # reach them from above.
    top_holes = [round_hole(PILOT_HOLE_WIDTH, shelf - 2 * LUG_REACH,
                            RISER_HEIGHT + CUT_EXTRA, x=side * spacing)
                 for side in (1, -1)]
    bottom_holes = [round_hole(SCREW_HOLE_WIDTH, -CUT_EXTRA, RISER_RING + CUT_EXTRA,
                               y=side * spacing)
                    for side in (1, -1)]
    return cut(tube, *top_holes, *bottom_holes)


def shrink_outline(points, amount):
    """Move every side of a closed anticlockwise outline inwards."""
    count, shrunk = len(points), []
    for i, (x, y) in enumerate(points):
        before, after = points[i - 1], points[(i + 1) % count]
        first = unit(x - before[0], y - before[1])
        second = unit(after[0] - x, after[1] - y)
        inward = (-first[1] - second[1], first[0] + second[0])
        scale = amount / (1 + first[0] * second[0] + first[1] * second[1])
        shrunk = shrunk + [(x + inward[0] * scale, y + inward[1] * scale)]
    return shrunk


def unit(x, y):
    size = math.hypot(x, y)
    return x / size, y / size


def corner_outline():
    """A cut through one leg, as (distance inwards, height)."""
    toe, top = CORNER_LAND + CORNER_SLOPE, CORNER_BASE + CORNER_SLOPE
    edge = -CORNER_FLANGE
    return [
        (edge + CHAMFER, 0), (toe - CHAMFER, 0), (toe, CHAMFER), (toe, CORNER_BASE),
        (CORNER_LAND, top), (CHAMFER, top), (0, top - CHAMFER), (0, CORNER_BASE),
        (edge + CHAMFER, CORNER_BASE), (edge, CORNER_BASE - CHAMFER), (edge, CHAMFER)]


def make_corner():
    """Two legs that meet in a mitre, with a flange outside for the screws."""
    outline = corner_outline()
    tip = shrink_outline(outline, CHAMFER)
    body = CORNER_LEG - CHAMFER
    corner = stack_sections([
        [(CORNER_LEG, inward, z) for inward, z in tip],
        [(body, inward, z) for inward, z in outline],
        [(inward, inward, z) for inward, z in outline],
        [(inward, body, z) for inward, z in outline],
        [(inward, CORNER_LEG, z) for inward, z in tip]])
    centres = [(CORNER_SLOT_ALONG, -CORNER_SLOT_OUT), (-CORNER_SLOT_OUT, CORNER_SLOT_ALONG)]
    slots = [rounded_slot(centre, CORNER_SLOT_TRAVEL, SCREW_HOLE_WIDTH, math.pi / 4,
                          -CUT_EXTRA, CORNER_BASE + CUT_EXTRA)
             for centre in centres]
    shift = (CORNER_FLANGE - CORNER_LEG) / 2
    return moved(cut(corner, *slots), shift, shift)


BUILDERS = {
    TOWEL_FOLDER / "dish.stl": make_dish,
    TOWEL_FOLDER / "small-dish.stl": make_small_dish,
    TOWEL_FOLDER / "foot.stl": make_shared_foot,
    TOWEL_FOLDER / "flat-floor.stl": make_flat_floor,
    TOWEL_FOLDER / "button.stl": make_button,
    TOWEL_FOLDER / "ball-ring.stl": make_ball_ring,
    HANDLE_FOLDER / "stand-base.stl": make_stand_base,
    HANDLE_FOLDER / "stand-plate.stl": make_stand_plate,
    HANDLE_FOLDER / "handle-dish.stl": make_handle_dish,
    HANDLE_FOLDER / "riser.stl": make_riser,
    HANDLE_FOLDER / "corner.stl": make_corner,
}


def main():
    for path, build in BUILDERS.items():
        save_stl(build(), path)


if __name__ == "__main__":
    main()
