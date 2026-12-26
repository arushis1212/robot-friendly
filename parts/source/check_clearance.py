"""Check all current starting poses against the collision hulls before gravity.

Run with Blender's Python. Does not run the solver or modify the data.
"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import drop_sim as sim
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def barriers(block):
    """Supporting planes for one stationary hull. A single separating plane suffices."""
    vertices = [Vector(v) for v in block]
    up = Vector((0, 0, 1))
    normals = [up]
    top = [p for p in vertices if p.z > sim.UNDERSIDE_MM]
    mean = sum(top, Vector((0, 0, 0))) / len(top)
    radial = Vector((mean.x, mean.y, 0)).normalized()
    if radial.length:
        normals.append(-radial)
        low, high = min(top, key=lambda p: p.z), max(top, key=lambda p: p.z)
        run = math.hypot(high.x, high.y) - math.hypot(low.x, low.y)
        if run > 0 and high.z > low.z:
            normals.append((up * run - radial * (high.z - low.z)).normalized())
    return vertices, [(n, max(n.dot(p) for p in vertices)) for n in normals]


def gap(body, pose, supports):
    """Conservative distance above a supporting plane, including rounded edges."""
    minimum = math.inf
    for piece in body['pieces']:
        if piece['type'] == 'ball':
            points = [pose @ body['ball']]
            margin = piece['radius']
        else:
            core = sim.skin_removed(piece, body['balance'])
            points = [pose @ (Vector(p) + body['balance']) for p in core]
            margin = sim.SKIN_MM
        bottom = min(p.z for p in points) - margin
        # A tilted foot can extend above the rim while its opposite edge
        # is below rim height. Also test the plane of the foot itself.
        up = pose.to_3x3() @ Vector((0, 0, 1))
        along_up = min(up.dot(p) for p in points) - margin
        for vertices, planes in supports:
            distance = bottom - planes[0][1]
            if distance < minimum:
                distance = max(distance, along_up - max(up.dot(p) for p in vertices))
            if distance < minimum:
                for n, d in planes[1:]:
                    distance = max(distance, min(n.dot(p) for p in points) - margin - d)
                    if distance >= minimum:
                        break
            minimum = min(minimum, distance)
    return minimum


def check():
    n = 0
    for kit, config in sim.KITS.items():
        for label, names in config['sets'].items():
            if label == sim.FIRST_DISH:
                continue
            shape = sim.surface_for(kit, label)
            tree = BVHTree.FromPolygons([Vector(v) for v in shape[0]], shape[1])
            supports = [barriers(block) for block in sim.solid_blocks(shape)]
            for name in names:
                body = sim.make_object(name)
                # Friction changes the dynamics but not the initial pose.
                poses = [sim.start_pose(shape, tree, body, *start)
                         for _, _, *start in sim.cases_for(kit, label, [0.3], [name])]
                lower = min(gap(body, pose, supports) for pose in poses)
                print(f'CHECK {kit} / {label} / {name}: {len(poses)} starts, '
                      f'separation lower bound {lower:.3f} mm', flush=True)
                if not math.isfinite(lower) or lower <= 0:
                    raise ValueError(f'No separation confirmed for {kit}, {label}, {name}')
                n += len(poses)
    print(f'CHECK {n} starts across {len(sim.FRICTIONS)} friction settings')


if __name__ == '__main__':
    check()
