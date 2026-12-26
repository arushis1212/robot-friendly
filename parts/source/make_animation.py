"""Render three matched releases with Blender 5.2 and img2webp.

    blender -b --factory-startup --python-exit-code 1 -P parts/source/make_animation.py

Use -- --work FOLDER to keep the frame images and measurements for inspection.
"""
import argparse
import csv
import math
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).resolve().parent))
import drop_sim as sim
import make_pictures as art

SIZE = (900, 464)
WIDTH_MM = 226
PANELS = (-56.5, 56.5)
ANGLES = (0, 135, 225)
OFFSET = 12
FRICTION = 0.3
LAST = 18  # Show the first 0.30 s at one quarter speed, then hold the result.
FRAME_MS = 4000 / sim.FRAMES_PER_SECOND
FRAMES = range(LAST + 1)


def distance(point):
    return math.hypot(point.x, point.y)


def release(surface_name, object_name, log):
    """Each trial has its own collision group, just as in drop_sim.drop_all."""
    surface = sim.surface_for("towel", surface_name)
    tree = BVHTree.FromPolygons([Vector(p) for p in surface[0]], surface[1])
    body = sim.make_object(object_name)
    world = sim.World()
    world.add_still("surface", sim.solid_blocks(surface), Matrix.Identity(4), FRICTION)
    for group, angle in enumerate(ANGLES):
        pose = sim.start_pose(surface, tree, body, OFFSET, angle, 0)
        world.add_loose(object_name, body, pose, FRICTION, group)
    seen = world.run(watch=range(world.frames + 1))
    for i, angle in enumerate(ANGLES):
        start = seen[0][i].translation
        assert abs(distance(start) - OFFSET) < 0.01
        for frame, poses in seen.items():
            pose = poses[i]
            base = pose.translation
            centre = pose @ body["ball"] if body["ball"] else None
            log.writerow((object_name, angle, frame, *base, distance(base),
                          distance(centre) if centre else "", *pose.to_quaternion()))
        row = sim.result_row("towel", surface_name, (object_name, FRICTION, OFFSET, angle, 0),
                             body["ball"], Vector(), seen[world.frames - 6][i], seen[world.frames][i])
        print(f"Release {angle}°, {object_name}: {row}", flush=True)
        if body["ball"]:
            assert row["success"] == "yes" and row["end_ball_offset_mm"] <= 2
        else:
            assert abs(row["end_offset_mm"] - OFFSET) < 0.25
        assert (seen[LAST][i].translation - seen[world.frames][i].translation).length < 0.2
    return seen


def scene():
    art.PICTURE_SIZE = SIZE
    art.new_scene()
    stage = bpy.context.scene
    stage.cycles.samples = 10
    stage.cycles.max_bounces = 4
    stage.render.use_persistent_data = True
    stage.render.resolution_x, stage.render.resolution_y = SIZE
    camera = bpy.data.objects.new("Side by side", bpy.data.cameras.new("Orthographic"))
    stage.collection.objects.link(camera)
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = WIDTH_MM
    camera.data.clip_end = 1000
    camera.rotation_euler.x = math.radians(54)
    camera.location = Vector((0, 0, 32.8)) + camera.rotation_euler.to_matrix() @ Vector((0, 0, 400))
    stage.camera = camera
    return stage


def target(x, filename):
    art.add_part("towel-test/" + filename + ".stl", x)
    # A reference ring on the flat floor shows where a centred cylinder would sit.
    if filename == "flat-floor":
        bpy.ops.mesh.primitive_torus_add(major_radius=13, minor_radius=0.34,
                                         major_segments=128, location=(x, 0, 2.08))
        art.paint(art.smooth(bpy.context.object), art.WHITE)
    # A short white sight line centred on the near edge of each base.
    height, length = (2, 12) if filename == "flat-floor" else (22.26, 2)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, -42 + length / 2, height - 0.8))
    mark = bpy.context.object
    mark.dimensions = (1.25, length + 0.1, 1.72)
    art.paint(mark, art.WHITE)


def article(on_foot):
    moving = []
    bottom = 0
    if on_foot:
        foot = art.add_part("towel-test/foot.stl")
        moving.append(foot)
        bottom = max(v.co.z for v in foot.data.vertices)
    _, width, height, _ = sim.OBJECTS["bare 25x25"]
    moving.append(art.add_cylinder(width / 2, bottom, height, art.ORANGE, 0.55))
    if on_foot:
        moving.append(art.add_part("towel-test/ball-ring.stl", z=bottom + height))
        moving.append(art.add_ball(bottom + height + sim.RING_CENTRE_MM))
    bpy.context.view_layer.update()
    return [(item, item.matrix_world.copy()) for item in moving]


def draw(folder, preview):
    with (folder / "motion.csv").open("w", newline="") as file:
        log = csv.writer(file)
        log.writerow(("object", "angle_deg", "frame", "x_mm", "y_mm", "z_mm",
                      "offset_mm", "ball_offset_mm", "qw", "qx", "qy", "qz"))
        runs = (release("flat", "bare 25x25", log), release("dish", "foot 25x25", log))
    stage = scene()
    target(PANELS[0], "flat-floor")
    target(PANELS[1], "dish")
    subjects = (article(False), article(True))
    command = ["img2webp", "-loop", "0", "-lossy", "-q", "83", "-m", "4"]
    for trial in range(len(ANGLES)):
        for frame in FRAMES:
            if preview and (trial != 0 or frame not in (0, 4, LAST)):
                continue
            for x, run, group in zip(PANELS, runs, subjects):
                move = Matrix.Translation((x, 0, 0)) @ run[frame][trial]
                for item, local in group:
                    item.matrix_world = move @ local
            path = folder / f"drop-{trial}-{frame:02d}.png"
            stage.render.filepath = str(path)
            stage.render.image_settings.color_mode = "RGBA"
            bpy.ops.render.render(write_still=True)
            art.put_on_white(path)
            duration = round((frame + 1) * FRAME_MS) - round(frame * FRAME_MS)
            if frame == 0:
                duration += 200
            if frame == LAST:
                duration = 450
            command.extend(["-d", str(duration), str(path)])
    if not preview:
        movie = folder / "slides-home.webp"
        subprocess.run(command + ["-o", str(movie)], check=True)
        shutil.copyfile(movie, art.IMAGES_FOLDER / movie.name)
        shutil.copyfile(path, art.IMAGES_FOLDER / "slides-home-still.png")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--work", type=Path)
    parser.add_argument("--preview", action="store_true")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    if args.work:
        args.work.mkdir(parents=True, exist_ok=True)
        draw(args.work, args.preview)
    else:
        with tempfile.TemporaryDirectory() as folder:
            draw(Path(folder), args.preview)
