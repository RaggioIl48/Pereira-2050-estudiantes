"""Shared helpers for the Parque El Lago Blender builders (Blender 5.2, headless).

World coordinates are the application's (x east, z south, metres). Blender is Z-up with +Y north, so a
world point (x, z) around an anchor (ax, az) becomes Blender (x - ax, -(z - az)); the glTF exporter
(`export_yup=True`) turns that back into the world frame. See geometry_utils.world_xz_to_blender_xy.
"""

from __future__ import annotations

import json
import math
import os

import bmesh
from mathutils import Matrix, Vector
from mathutils.geometry import tessellate_polygon

from geometry_utils import ParkMeshBuilder, ensure_ccw, polygon_signed_area

HERE = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
DATA = json.load(open(os.path.join(REPO_ROOT, "src", "domain", "world", "parqueElLago.data.json"), encoding="utf-8"))
DESIGN = json.load(open(os.path.join(REPO_ROOT, "src", "domain", "world", "parqueElLago.design.json"), encoding="utf-8"))
WORLD = os.path.join(REPO_ROOT, "public", "data", "pereira-ampliada", "world.json")
TEXTURES_ROOT = os.path.join(REPO_ROOT, "public", "textures")
OUT_DIR = os.path.join(REPO_ROOT, "public", "models", "zones", "parque-el-lago")
BLEND_DIR = os.path.join(HERE, "blend")

ANCHOR = (DESIGN["anchor"]["x"], DESIGN["anchor"]["z"])

Pt = tuple[float, float]


def ring_pts(ring: list[dict]) -> list[Pt]:
    return [(p["x"], p["z"]) for p in ring]


def to_blender(pts: list[Pt], anchor: Pt = ANCHOR) -> list[Pt]:
    return [(x - anchor[0], -(z - anchor[1])) for x, z in pts]


def circle(cx: float, cy: float, r: float, n: int = 72, a0: float = 0.0) -> list[Pt]:
    return [(cx + r * math.cos(a0 + 2 * math.pi * i / n), cy + r * math.sin(a0 + 2 * math.pi * i / n)) for i in range(n)]


def arc(cx: float, cy: float, r: float, a0: float, a1: float, step_deg: float = 3.0) -> list[Pt]:
    n = max(2, int(math.ceil(abs(a1 - a0) / math.radians(step_deg))) + 1)
    return [(cx + r * math.cos(a0 + (a1 - a0) * i / (n - 1)), cy + r * math.sin(a0 + (a1 - a0) * i / (n - 1))) for i in range(n)]


def dedupe(pts: list[Pt]) -> list[Pt]:
    out: list[Pt] = []
    for p in pts:
        if not out or math.hypot(p[0] - out[-1][0], p[1] - out[-1][1]) > 1e-4:
            out.append(p)
    if len(out) > 1 and math.hypot(out[0][0] - out[-1][0], out[0][1] - out[-1][1]) < 1e-4:
        out.pop()
    return out


def centroid(pts: list[Pt]) -> Pt:
    return (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))


def point_in_poly(p: Pt, poly: list[Pt]) -> bool:
    inside = False
    j = len(poly) - 1
    for i in range(len(poly)):
        a, b = poly[i], poly[j]
        if (a[1] > p[1]) != (b[1] > p[1]) and p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]:
            inside = not inside
        j = i
    return inside


def add_faces(
    b: ParkMeshBuilder, verts: list[tuple[float, float, float]], faces: list[list[int]], mat: str,
    smooth: bool = False, recalc: bool = False,
) -> None:
    """Adds raw polygons to the builder. Faces must already face outward unless `recalc` (closed solids)."""
    sub = bmesh.new()
    vs = [sub.verts.new(v) for v in verts]
    for f in faces:
        try:
            sub.faces.new([vs[i] for i in f])
        except ValueError:
            continue
    b._commit_submesh(sub, mat, smooth=smooth, recalc_normals=recalc)


def add_slab_with_holes(
    b: ParkMeshBuilder, outer: list[Pt], holes: list[list[Pt]], z0: float, z1: float, mat: str, top_only: bool = False
) -> None:
    """Flat slab: top face tessellated with holes, side walls on every ring (holes face inward)."""
    outer = ensure_ccw(dedupe(outer))
    holes = [list(reversed(ensure_ccw(dedupe(h)))) for h in holes]  # clockwise
    rings = [outer] + holes
    verts: list[tuple[float, float, float]] = []
    index: list[list[int]] = []
    for ring in rings:
        base = len(verts)
        for x, y in ring:
            verts.append((x, y, z1))
        for x, y in ring:
            verts.append((x, y, z0))
        index.append([base + i for i in range(len(ring))])
    faces: list[list[int]] = []
    flat = [Vector((x, y, 0.0)) for ring in rings for x, y in ring]
    polylines = [[Vector((x, y, 0.0)) for x, y in ring] for ring in rings]
    for tri in tessellate_polygon(polylines):
        a, c, d = tri
        va, vc, vd = flat[a], flat[c], flat[d]
        cross = (vc.x - va.x) * (vd.y - va.y) - (vc.y - va.y) * (vd.x - va.x)
        tri_idx = [a, c, d] if cross > 0 else [a, d, c]
        faces.append(tri_idx)  # top vertices share indices with `flat` order
    # `verts` interleaves top and bottom per ring; map flat order -> top vertex index.
    top_of: list[int] = []
    for ring_idx, ring in enumerate(rings):
        base = index[ring_idx][0]
        top_of.extend(base + i for i in range(len(ring)))
    faces = [[top_of[i] for i in f] for f in faces]
    if not top_only:
        for ring_idx, ring in enumerate(rings):
            base = index[ring_idx][0]
            n = len(ring)
            for i in range(n):
                j = (i + 1) % n
                faces.append([base + n + i, base + n + j, base + j, base + i])
    add_faces(b, verts, faces, mat)


def add_flat_face(b: ParkMeshBuilder, poly: list[Pt], z: float, mat: str) -> None:
    add_slab_with_holes(b, poly, [], z, z, mat, top_only=True)


def add_cone(b: ParkMeshBuilder, cx: float, cy: float, z0: float, r0: float, r1: float, h: float, segs: int, mat: str, smooth: bool = True) -> None:
    b.add_cylinder((cx, cy, z0 + h / 2), r0, r1, h, segs, mat, smooth=smooth)


def add_gable_roof(
    b: ParkMeshBuilder, u0: float, u1: float, v0: float, v1: float, z_eave: float, z_ridge: float, mat: str,
    ridge_along_v: bool = True, overhang: float = 0.0,
) -> None:
    """Closed triangular prism over a rectangle in local (u, v); ridge along v (default) or u."""
    u0 -= overhang; u1 += overhang; v0 -= overhang; v1 += overhang
    zb = z_eave - 0.15
    corners = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
    v = [(x, y, zb) for x, y in corners] + [(x, y, z_eave) for x, y in corners]
    if ridge_along_v:
        um = (u0 + u1) / 2
        v += [(um, v0, z_ridge), (um, v1, z_ridge)]
        roof = [[4, 5, 8], [6, 7, 9], [4, 8, 9, 7], [5, 6, 9, 8]]
    else:
        vm = (v0 + v1) / 2
        v += [(u0, vm, z_ridge), (u1, vm, z_ridge)]
        roof = [[4, 8, 7], [5, 6, 9], [4, 5, 9, 8], [6, 7, 8, 9]]
    faces = [[0, 3, 2, 1], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]] + roof
    add_faces(b, v, faces, mat, recalc=True)


def add_pyramid(b: ParkMeshBuilder, cx: float, cy: float, z0: float, r: float, h: float, sides: int, mat: str, rot: float = 0.0, r_top: float = 0.0) -> None:
    b.add_cylinder((cx, cy, z0 + h / 2), r, r_top, h, sides, mat, smooth=False, rot_deg=(0, 0, math.degrees(rot)))


def rotate_object_z(obj, deg: float) -> None:
    """Rotates mesh vertices about Blender Z through the origin (apply-in-place)."""
    m = Matrix.Rotation(math.radians(deg), 4, "Z")
    obj.data.transform(m)
    obj.data.update()


def scale_to_bbox_xy(obj, width: float, depth: float) -> None:
    """Non-uniform scale in X/Y so the plan bounding box equals (width, depth) exactly."""
    xs = [v.co.x for v in obj.data.vertices]
    ys = [v.co.y for v in obj.data.vertices]
    sx = width / (max(xs) - min(xs))
    sy = depth / (max(ys) - min(ys))
    for v in obj.data.vertices:
        v.co.x *= sx
        v.co.y *= sy
    obj.data.update()
