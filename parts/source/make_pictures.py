"""Draws the parts, assembled kits and the exploded view for the front page.

Run make_parts.py first, then run this with Blender (written for version 5.2):
    blender -b --factory-startup -P make_pictures.py
To draw only some pictures, name them at the end:
    blender -b --factory-startup -P make_pictures.py -- parts-handle

These are computer drawings, not photos. All sizes are in millimetres.
"""
import math
import sys
from pathlib import Path

import bpy
import numpy
from mathutils import Matrix, Vector

SOURCE_FOLDER = Path(__file__).resolve().parent
if str(SOURCE_FOLDER) not in sys.path:
    sys.path.insert(0, str(SOURCE_FOLDER))
from make_parts import revolve

PARTS_FOLDER = SOURCE_FOLDER.parent
IMAGES_FOLDER = PARTS_FOLDER.parent / "images"

PICTURE_SIZE = (1600, 1000)
HERO_SIZE = (2000, 900)
SAMPLES = 48
SMOOTH_ANGLE = math.radians(25)
FRAME_MARGIN = 1.16
LENS = 70

TEAL = (0.006, 0.23, 0.22)
FOOT_TEAL = (0.006, 0.42, 0.36)
LIGHT_GREY = (0.50, 0.51, 0.53)
ORANGE = (0.90, 0.24, 0.025)
DARK_ORANGE = (0.55, 0.12, 0.015)
WHITE = (0.88, 0.88, 0.86)
CHARCOAL = (0.045, 0.05, 0.055)
CREAM = (0.98, 0.83, 0.56)

# Heights taken from make_parts.py
DISH_FLOOR = 2.0
FOOT_HEIGHT = 2.0       # 1.6 mm plate plus the raised 0.4 mm centring marks
RISER_HEIGHT = 50.0
TRAY_BASE = 2.4
STEM_TOP = 53.0
PLATE_HEIGHT = 6.5
BALL_RADIUS = 20.0
BALL_CENTRE_ON_RING = 5 + math.sqrt(BALL_RADIUS ** 2 - 9 ** 2)

# Stand-ins for everyday things
JAR_RADIUS = 20.5
JAR_GLASS = 58.0
JAR_LID = 17.0
STRAP_WIDTH = 12.0
STRAP_THICKNESS = 1.2
STRAP_FROM_CENTRE = 22.3
CAP_RADIUS = 12.2
CAP_HEIGHT = 14.0
CAP_RIBS = 40


# ---------- scene ----------

def new_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = SAMPLES
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = PICTURE_SIZE
    scene.render.film_transparent = True
    scene.view_settings.view_transform = "Standard"
    leave_out_file_notes(scene.render)
    world = bpy.data.worlds.new("even light")
    world.use_nodes = True
    background = world.node_tree.nodes.get("Background")
    background.inputs["Color"].default_value = (1, 1, 1, 1)
    background.inputs["Strength"].default_value = 0.56
    scene.world = world
    add_sun((48, 0, -38), 1.45, 40)
    add_sun((55, 0, 75), 0.25, 60)
    add_shadow_floor()


def leave_out_file_notes(render):
    """Blender writes dates and camera notes inside pictures unless told not to."""
    for note in [name for name in dir(render) if name.startswith("use_stamp")]:
        setattr(render, note, False)


def add_sun(degrees, strength, softness):
    light = bpy.data.lights.new("sun", "SUN")
    light.energy = strength
    light.angle = math.radians(softness)
    lamp = bpy.data.objects.new("sun", light)
    lamp.rotation_euler = [math.radians(d) for d in degrees]
    bpy.context.scene.collection.objects.link(lamp)


def add_shadow_floor():
    bpy.ops.mesh.primitive_plane_add(size=20000, location=(0, 0, -0.02))
    floor = bpy.context.object
    floor.name = "shadow floor"
    floor.is_shadow_catcher = True


def paint(thing, colour, roughness=0.45):
    material = bpy.data.materials.new("plain")
    material.use_nodes = True
    shader = material.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*colour, 1)
    shader.inputs["Roughness"].default_value = roughness
    thing.data.materials.clear()
    thing.data.materials.append(material)
    return thing


def smooth(thing):
    bpy.ops.object.select_all(action="DESELECT")
    thing.select_set(True)
    bpy.context.view_layer.objects.active = thing
    bpy.ops.object.shade_smooth_by_angle(angle=SMOOTH_ANGLE)
    return thing


# ---------- things to draw ----------

def add_part(file_name, x=0.0, y=0.0, z=0.0, turn=0.0, flip=False, colour=TEAL):
    """Load a finished STL. `flip` turns it over; z is then its top face."""
    bpy.ops.wm.stl_import(filepath=str(PARTS_FOLDER / file_name))
    part = bpy.context.object
    place = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(turn), 4, "Z")
    if flip:
        place = place @ Matrix.Rotation(math.pi, 4, "X")
    part.matrix_world = place
    return paint(smooth(part), colour)


def round_the_edges(thing, amount):
    bevel = thing.modifiers.new("round edges", "BEVEL")
    bevel.width = amount
    bevel.segments = 5
    return thing


def add_cylinder(radius, bottom, height, colour, edge):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=128, radius=radius, depth=height, location=(0, 0, bottom + height / 2))
    return paint(round_the_edges(smooth(bpy.context.object), edge), colour, 0.35)


def add_ball(bottom_centre):
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=128, ring_count=64, radius=BALL_RADIUS, location=(0, 0, bottom_centre))
    return paint(smooth(bpy.context.object), WHITE, 0.35)


def add_screw_cap(bottom):
    """A small bottle cap with ribs round its side."""
    steps = CAP_RIBS * 4
    radii = [CAP_RADIUS - (0.6 if step % 4 >= 2 else 0) for step in range(steps)]
    ring = [(r * math.cos(2 * math.pi * i / steps), r * math.sin(2 * math.pi * i / steps))
            for i, r in enumerate(radii)]
    top = bottom + CAP_HEIGHT
    vertices = [(x, y, z) for z in (bottom, top) for x, y in ring]
    sides = [(i, (i + 1) % steps, steps + (i + 1) % steps, steps + i)
             for i in range(steps)]
    faces = sides + [tuple(reversed(range(steps))), tuple(range(steps, 2 * steps))]
    return paint(add_mesh("screw cap", vertices, faces), ORANGE)


def add_mesh(name, vertices, faces):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    thing = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(thing)
    return thing


def add_die(bottom):
    """An orange die, with the one, two and three faces turned to the camera."""
    side = 22
    bpy.ops.mesh.primitive_cube_add(size=side, location=(0, 0, bottom + side / 2))
    die = paint(round_the_edges(bpy.context.object, 2.7), (0.95, 0.125, 0.012))
    die.rotation_euler.z = math.radians(-31)
    pips = {
        "top": [(0, 0)],
        "right": [(-4, 4), (4, -4)],
        "front": [(-4.8, -4.8), (0, 0), (4.8, 4.8)],
    }
    for face, dots in pips.items():
        for u, v in dots:
            pip = add_cylinder(1.85, 0, 0.06, WHITE, 0.02)
            pip.parent = die
            pip.location = (u, v, side / 2)
            if face == "right":
                pip.location = (side / 2, u, v)
                pip.rotation_euler.y = math.pi / 2
            if face == "front":
                pip.location = (u, -side / 2, v)
                pip.rotation_euler.x = math.pi / 2


def add_spool(bottom):
    """A squat spool of orange thread with two amber end pieces."""
    body = revolve([(4, 0), (15, 0), (15, 2), (12.8, 2),
                    (12.8, 20), (15, 20), (15, 22), (4, 22)])
    body.location.z = bottom
    paint(round_the_edges(smooth(body), 0.45), DARK_ORANGE)
    for i in range(24):
        bpy.ops.mesh.primitive_torus_add(
            major_radius=12.8, minor_radius=0.375, major_segments=96,
            minor_segments=10, location=(0, 0, bottom + 2.375 + i * 0.75))
        paint(smooth(bpy.context.object), (1.0, 0.32, 0.012))


def add_sweet(bottom):
    """A wrapped sweet. Twist the creases in the wrapper as its ends narrow."""
    # Distance along the sweet, half width, half height, wrinkle depth and turn.
    profile = [(0, 10, 8, 0, 0), (5.5, 10, 8, 0, 0), (7, 10, 8, 0, 0),
               (9, 10, 8, 0, 0), (10.5, 8, 6.5, 0.1, 0.2), (12.5, 2.2, 2, 0.2, 1),
               (14, 2, 2, 0.25, 2), (18.5, 4.8, 5.9, 0.25, 2.3)]
    shape = [(-x, w, h, d, a) for x, w, h, d, a in profile[:0:-1]] + profile
    steps, vertices, faces = 64, [], []
    for i, (x, width, height, depth, turn) in enumerate(shape):
        for j in range(steps):
            angle = 2 * math.pi * j / steps
            crease = 1 + depth * math.cos(8 * angle)
            y, z = math.cos(angle + turn), math.sin(angle + turn)
            # Flat sides for the sweet, crinkled foil at the ends.
            if depth == 0:
                y, z = (math.copysign(abs(t) ** 0.38, t) for t in (y, z))
            vertices.append((x, width * y * crease, bottom + 8 + height * z * crease))
            if i:
                a, b = i * steps + j, i * steps + (j + 1) % steps
                faces.append((a - steps, b - steps, b, a))
    faces += [tuple(reversed(range(steps))), tuple(range(len(vertices) - steps, len(vertices)))]
    sweet = paint(smooth(add_mesh("sweet", vertices, faces)), (1, 0.175, 0.008), 0.25)
    sweet.rotation_euler.z = math.radians(-12)
    stripe = bpy.data.materials.new("wrapper stripes")
    stripe.diffuse_color = (*CREAM, 1)
    sweet.data.materials.append(stripe)
    for face in sweet.data.polygons:
        if 5.5 < abs(face.center.x) < 7:
            face.material_index = 1


# Each example fits inside a 40 mm circle and is 10 to 25 mm tall.
EXAMPLES = [(add_die, 22), (add_screw_cap, CAP_HEIGHT), (add_sweet, 16), (add_spool, 22)]


def rounded_path(corners, radius, steps=10):
    """Replace each inner corner of a path with a smooth bend."""
    points = [Vector(corners[0])]
    for before, corner, after in zip(corners, corners[1:], corners[2:]):
        corner = Vector(corner)
        to_before, to_after = Vector(before) - corner, Vector(after) - corner
        reach = min(radius, to_before.length / 2.05, to_after.length / 2.05)
        start = corner + to_before.normalized() * reach
        end = corner + to_after.normalized() * reach
        bend = [start.lerp(corner, t / steps).lerp(corner.lerp(end, t / steps), t / steps)
                for t in range(steps + 1)]
        points = points + bend
    return points + [Vector(corners[-1])]


def add_strap(plate_top, jar_top):
    """A strap over the lid. Each end goes down a slot and folds back up."""
    side, over = STRAP_FROM_CENTRE, jar_top + 0.7
    under, outer = plate_top - 3.6, side + 6.6
    folded = side + STRAP_THICKNESS + 0.1
    half = [(folded, plate_top + 26), (folded, plate_top + 9), (outer, plate_top + 1),
            (outer, under), (side, under), (side, over)]
    path = rounded_path([(-x, z) for x, z in half] + list(reversed(half)), 2.6)
    vertices = [(p.x, y, p.y) for p in path for y in (-STRAP_WIDTH / 2, STRAP_WIDTH / 2)]
    faces = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(path) - 1)]
    strap = add_mesh("strap", vertices, faces)
    thicken = strap.modifiers.new("thickness", "SOLIDIFY")
    thicken.thickness = STRAP_THICKNESS
    thicken.offset = 0
    return paint(smooth(strap), CHARCOAL, 0.8)


# ---------- the pictures ----------

def draw_towel_parts():
    add_part("towel-test/dish.stl", -98, 36)
    add_part("towel-test/small-dish.stl", 0, 36)
    add_part("towel-test/flat-floor.stl", 98, 36)
    add_part("towel-test/foot.stl", -70, -55, colour=FOOT_TEAL)
    add_part("towel-test/ball-ring.stl", 0, -55)
    add_part("towel-test/button.stl", 70, -64)


def draw_handle_parts():
    add_part("handle/riser.stl", -112, 52, turn=35, colour=LIGHT_GREY)
    add_part("handle/handle-dish.stl", 0, 52)
    add_part("handle/stand-base.stl", 104, 46)
    add_part("handle/stand-plate.stl", -48, -46, turn=20)
    add_part("handle/corner.stl", 46, -48, turn=150)


def draw_handle_kit_in_use():
    add_part("handle/riser.stl", colour=LIGHT_GREY, turn=20)
    add_part("handle/handle-dish.stl", z=RISER_HEIGHT, turn=20)
    foot = RISER_HEIGHT + TRAY_BASE
    add_part("handle/stand-base.stl", z=foot)
    plate_top = foot + STEM_TOP + PLATE_HEIGHT
    add_part("handle/stand-plate.stl", z=plate_top, flip=True, turn=0)
    add_cylinder(JAR_RADIUS, plate_top, JAR_GLASS, ORANGE, 2.0)
    add_cylinder(JAR_RADIUS + 0.3, plate_top + JAR_GLASS, JAR_LID, DARK_ORANGE, 1.0)
    add_strap(plate_top, plate_top + JAR_GLASS + JAR_LID)


def draw_towel_stack(model, height, x=0, exploded=False):
    """The front page separates the parts vertically so the dish cannot hide the foot."""
    existing = set(bpy.context.scene.objects)
    add_part("towel-test/dish.stl")
    foot = 62 if exploded else DISH_FLOOR
    add_part("towel-test/foot.stl", z=foot, colour=FOOT_TEAL)
    model(foot + FOOT_HEIGHT)
    ring = 106 if exploded else foot + FOOT_HEIGHT + height
    add_part("towel-test/ball-ring.stl", z=ring)
    add_ball(ring + BALL_CENTRE_ON_RING)
    for part in set(bpy.context.scene.objects) - existing:
        if not part.parent:
            part.location.x += x


def draw_towel_kit_in_use():
    draw_towel_stack(add_screw_cap, CAP_HEIGHT)


def draw_examples():
    for index, (model, height) in enumerate(EXAMPLES):
        draw_towel_stack(model, height, x=(index - 1.5) * 99, exploded=True)


# name: (what to draw, camera height in degrees, camera turn in degrees)
PICTURES = {
    "parts-towel-test": (draw_towel_parts, 49, 0),
    "parts-handle": (draw_handle_parts, 38, 0),
    "handle-kit-in-use": (draw_handle_kit_in_use, 20, -32),
    "towel-kit-in-use": (draw_towel_kit_in_use, 34, 0),
    "same-foot-any-object": (draw_examples, 23, 0),
}


# ---------- camera and saving ----------

def corners_to_frame():
    """Every drawn object's outer points, spread a little to leave a margin."""
    bpy.context.view_layer.update()
    points = [thing.matrix_world @ Vector(corner)
              for thing in bpy.context.scene.objects
              if thing.type == "MESH" and thing.name != "shadow floor"
              for corner in thing.bound_box]
    middle = sum(points, Vector()) / len(points)
    return [value for p in points for value in middle + (p - middle) * FRAME_MARGIN]


def add_camera(height_degrees, turn_degrees):
    camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    camera.data.lens = LENS
    camera.data.clip_end = 10000
    camera.rotation_euler = (math.radians(90 - height_degrees), 0, math.radians(turn_degrees))
    scene = bpy.context.scene
    scene.collection.objects.link(camera)
    scene.camera = camera
    corners = corners_to_frame()
    location, _ = camera.camera_fit_coords(
        bpy.context.evaluated_depsgraph_get(), corners)
    camera.location = location


def put_on_white(path):
    """Fill the clear background with white and save without transparency."""
    image = bpy.data.images.load(str(path))
    image.alpha_mode = "STRAIGHT"
    pixels = numpy.empty(len(image.pixels), dtype=numpy.float32)
    image.pixels.foreach_get(pixels)
    rgba = pixels.reshape(-1, 4)
    alpha = rgba[:, 3:4]
    colour = rgba[:, :3] * alpha + (1 - alpha)
    # Taper the outermost shadow to white so it has no visible edge on the page.
    grid = colour.reshape(image.size[1], image.size[0], 3)
    for axis, size in enumerate(grid.shape[:2]):
        fade = numpy.linspace(-1, 1, size)
        fade = numpy.clip((abs(fade) - 0.945) / 0.055, 0, 1)
        blend = (fade ** 2 * (3 - 2 * fade)).reshape((-1, 1, 1) if axis == 0 else (1, -1, 1))
        grid += (1 - grid) * blend
    solid = numpy.concatenate([colour, numpy.ones_like(alpha)], axis=1)
    image.pixels.foreach_set(solid.astype(numpy.float32).ravel())
    settings = bpy.context.scene.render.image_settings
    settings.file_format, settings.color_mode = "PNG", "RGB"
    image.update()
    image.save_render(str(path), scene=bpy.context.scene)


def draw(name):
    build, height, turn = PICTURES[name]
    new_scene()
    scene = bpy.context.scene
    if name in ("same-foot-any-object", "parts-towel-test", "towel-kit-in-use"):
        scene.cycles.max_bounces = 5
        scene.cycles.samples = 24
        scene.world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.63
        bpy.data.lights["sun"].energy = 1.20
        bpy.data.lights["sun"].angle = math.radians(48)
    if name == "same-foot-any-object":
        scene.render.resolution_x, scene.render.resolution_y = HERO_SIZE
    build()
    add_camera(height, turn)
    if name == "same-foot-any-object":
        # Keep the four columns parallel, with equal sizes from left to right.
        scene.camera.data.type = "ORTHO"
        scene.camera.data.ortho_scale = 405
        view = scene.camera.rotation_euler.to_matrix()
        scene.camera.location = Vector((0, 0, 72)) + view @ Vector((0, 0, 600))
    path = IMAGES_FOLDER / f"{name}.png"
    settings = bpy.context.scene.render.image_settings
    settings.file_format, settings.color_mode = "PNG", "RGBA"
    bpy.context.scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    put_on_white(path)
    print(f"saved {path.name}")


def main():
    asked = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    unknown = [name for name in asked if name not in PICTURES]
    if unknown:
        raise SystemExit(f"No such picture: {', '.join(unknown)}")
    IMAGES_FOLDER.mkdir(parents=True, exist_ok=True)
    for name in asked or PICTURES:
        draw(name)


if __name__ == "__main__":
    main()
