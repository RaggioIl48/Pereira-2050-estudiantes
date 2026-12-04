"""Shared helpers of the San José – Pereira Plaza – Circunvalar sector models.

Models are authored world-aligned: Blender +X is world east, Blender +Y is world north, and Blender Z
is the terrain elevation minus the model's own bottom. They reuse the La Rebeca mesh builder and its
`Kind_RRGGBB` material convention (read by `src/scene/materials/surfaceMaterials.ts`).
"""

from __future__ import annotations

import json
import math
import os
import sys

import bmesh
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
LA_REBECA_DIR = os.path.abspath(os.path.join(HERE, "..", "la-rebeca"))
if LA_REBECA_DIR not in sys.path:
    sys.path.insert(0, LA_REBECA_DIR)

from geometry_utils import LaRebecaMeshBuilder  # noqa: E402
from materials import SPEC_BY_NAME, LaRebecaMaterialSpec  # noqa: E402

Pt = tuple[float, float]


def _load(rel_path: str) -> dict:
    with open(os.path.join(REPO_ROOT, rel_path), "r", encoding="utf-8") as fh:
        return json.load(fh)


def register_material(name: str) -> str:
    if name not in SPEC_BY_NAME:
        kind, hex_rgb = name.split("_")
        finish = {"Glass": (0.08, 0.35), "Metal": (0.45, 0.85), "Wood": (0.68, 0.0)}.get(kind, (0.75, 0.0))
        SPEC_BY_NAME[name] = LaRebecaMaterialSpec(name, kind, "san-jose", name, hex_rgb, *finish)
    return name


class Site:
    def __init__(self) -> None:
        world = _load("public/data/pereira-ampliada/world.json")
        extra = _load("src/domain/world/sanJose.data.json")
        self.buildings = {b["id"]: b for b in world["buildings"] + extra["buildings"]}
        # The heights the app stands on (conditioned and graded), exported with
        # `node scripts/san-jose/capture.mjs --views none --ground art/zones/san-jose/ground.json`.
        self.ground = _load("art/zones/san-jose/ground.json")

    def height(self, x: float, z: float) -> float:
        g = self.ground
        col = max(0.0, min(g["cols"] - 1.001, (x - g["minX"]) / g["step"]))
        row = max(0.0, min(g["rows"] - 1.001, (z - g["minZ"]) / g["step"]))
        c, r = int(col), int(row)
        fc, fr = col - c, row - r
        h = g["heights"]
        i = r * g["cols"] + c
        top = h[i] * (1 - fc) + h[i + 1] * fc
        low = h[i + g["cols"]] * (1 - fc) + h[i + g["cols"] + 1] * fc
        return top * (1 - fr) + low * fr

    def footprint(self, building_id: str) -> list[Pt]:
        return [(p["x"], p["z"]) for p in self.buildings[building_id]["footprint"]]


def bbox(points: list[Pt]) -> tuple[float, float, float, float]:
    xs = [p[0] for p in points]
    zs = [p[1] for p in points]
    return min(xs), max(xs), min(zs), max(zs)


class Frame:
    """Local building axes in world metres: u along `yaw_deg` (east, positive turns south), v to its right."""

    def __init__(self, origin: Pt, yaw_deg: float) -> None:
        self.origin = origin
        rad = math.radians(yaw_deg)
        self.u = (math.cos(rad), math.sin(rad))
        self.v = (-math.sin(rad), math.cos(rad))

    def at(self, u: float, v: float) -> Pt:
        return (
            self.origin[0] + self.u[0] * u + self.v[0] * v,
            self.origin[1] + self.u[1] * u + self.v[1] * v,
        )

    def local(self, point: Pt) -> Pt:
        dx, dz = point[0] - self.origin[0], point[1] - self.origin[1]
        return (dx * self.u[0] + dz * self.u[1], dx * self.v[0] + dz * self.v[1])

    def rect(self, u0: float, u1: float, v0: float, v1: float) -> list[Pt]:
        return [self.at(u0, v0), self.at(u1, v0), self.at(u1, v1), self.at(u0, v1)]


class Model:
    """Mesh accumulator in world (x, z) and absolute elevation."""

    def __init__(self, anchor: Pt, bottom: float) -> None:
        self.anchor = anchor
        self.bottom = bottom
        self.b = LaRebecaMeshBuilder()

    def xyz(self, x: float, z: float, elevation: float) -> tuple[float, float, float]:
        return (x - self.anchor[0], -(z - self.anchor[1]), elevation - self.bottom)

    def solid(self, rings: list[list[tuple[float, float, float]]], mat: str) -> None:
        """Closed solid between two equally sized rings of (x, z, elevation) points."""
        register_material(mat)
        lower, upper = rings
        sub = bmesh.new()
        a = [sub.verts.new(self.xyz(*p)) for p in lower]
        c = [sub.verts.new(self.xyz(*p)) for p in upper]
        n = len(a)
        caps = [sub.faces.new(list(reversed(a))), sub.faces.new(c)]
        for i in range(n):
            j = (i + 1) % n
            sub.faces.new([a[i], a[j], c[j], c[i]])
        bmesh.ops.triangulate(sub, faces=caps)
        self.b._commit_submesh(sub, mat, smooth=False, recalc_normals=True)

    def prism(self, points: list[Pt], z0: float, z1: float, mat: str) -> None:
        self.solid([[(x, z, z0) for x, z in points], [(x, z, z1) for x, z in points]], mat)

    def cone(self, centre: Pt, z0: float, z1: float, r0: float, r1: float, mat: str, segments: int = 8) -> None:
        register_material(mat)
        x, y, _ = self.xyz(centre[0], centre[1], z0)
        self.b.add_cylinder(
            (x, y, (z0 + z1) * 0.5 - self.bottom), r0, r1, z1 - z0, segments, mat, smooth=False,
            rot_deg=(0.0, 0.0, 180.0 / segments),
        )

    def beam(self, p0: tuple[float, float, float], p1: tuple[float, float, float], size: float, mat: str) -> None:
        register_material(mat)
        self.b.add_beam(self.xyz(*p0), self.xyz(*p1), size, size, mat)

    def finish(self, name: str, collection: bpy.types.Collection) -> bpy.types.Object:
        return self.b.finalize_object(name, collection)


class Face:
    """A vertical wall from p0 to p1. `s` runs along it, `o` is the distance out of the wall."""

    def __init__(self, model: Model, p0: Pt, p1: Pt, outward: Pt) -> None:
        self.m = model
        self.p0 = p0
        dx, dz = p1[0] - p0[0], p1[1] - p0[1]
        self.length = math.hypot(dx, dz)
        self.d = (dx / self.length, dz / self.length)
        normal = (-self.d[1], self.d[0])
        if normal[0] * outward[0] + normal[1] * outward[1] < 0:
            normal = (-normal[0], -normal[1])
        self.n = normal

    def at(self, s: float, o: float) -> Pt:
        return (self.p0[0] + self.d[0] * s + self.n[0] * o, self.p0[1] + self.d[1] * s + self.n[1] * o)

    def poly(self, profile: list[tuple[float, float]], o0: float, o1: float, mat: str) -> None:
        """Extrude an (s, elevation) outline out of the wall."""
        rings = [[(*self.at(s, o), e) for s, e in profile] for o in (o0, o1)]
        self.m.solid(rings, mat)

    def box(self, s0: float, s1: float, z0: float, z1: float, o0: float, o1: float, mat: str) -> None:
        self.poly([(s0, z0), (s1, z0), (s1, z1), (s0, z1)], o0, o1, mat)

    def arch_profile(self, sc: float, z0: float, width: float, spring: float, apex: float) -> list[tuple[float, float]]:
        """Pointed arch outline: jambs up to `spring`, two curves meeting at `apex`."""
        half = width * 0.5
        rise = apex - spring
        right = [(sc + half * k, spring + rise * h) for k, h in ((1.0, 0.0), (0.86, 0.45), (0.55, 0.76))]
        left = [(2 * sc - s, e) for s, e in reversed(right)]
        return [(sc - half, z0), (sc + half, z0), *right, (sc, apex), *left]

    def arch(self, sc: float, z0: float, width: float, spring: float, apex: float, o0: float, o1: float, mat: str) -> None:
        self.poly(self.arch_profile(sc, z0, width, spring, apex), o0, o1, mat)

    def disc(self, sc: float, zc: float, radius: float, o0: float, o1: float, mat: str, n: int = 16) -> None:
        profile = [
            (sc + radius * math.cos(2 * math.pi * i / n), zc + radius * math.sin(2 * math.pi * i / n)) for i in range(n)
        ]
        self.poly(profile, o0, o1, mat)

    def ring(self, sc: float, zc: float, r0: float, r1: float, o0: float, o1: float, mat: str, n: int = 16) -> None:
        for i in range(n):
            a, c = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
            profile = [(sc + r * math.cos(t), zc + r * math.sin(t)) for r, t in ((r0, a), (r1, a), (r1, c), (r0, c))]
            self.poly(profile, o0, o1, mat)

    def bar(self, s0: float, e0: float, s1: float, e1: float, thickness: float, o0: float, o1: float, mat: str) -> None:
        """Straight moulding between two points of the wall."""
        ds, de = s1 - s0, e1 - e0
        length = math.hypot(ds, de)
        if length < 1e-3:
            return
        ns, ne = -de / length * thickness * 0.5, ds / length * thickness * 0.5
        self.poly([(s0 - ns, e0 - ne), (s1 - ns, e1 - ne), (s1 + ns, e1 + ne), (s0 + ns, e0 + ne)], o0, o1, mat)

    def text(self, label: str, sc: float, z0: float, height: float, o: float, mat: str, max_width: float | None = None) -> None:
        """Raised lettering centred at `sc`, read from outside the wall."""
        register_material(mat)
        curve = bpy.data.curves.new("label", "FONT")
        curve.body = label
        curve.size = height
        curve.align_x = "CENTER"
        curve.resolution_u = 2
        obj = bpy.data.objects.new("label", curve)
        bpy.context.scene.collection.objects.link(obj)
        bpy.context.view_layer.update()
        mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        xs = [v.co.x for v in mesh.vertices]
        fit = 1.0
        if max_width and xs and max(xs) - min(xs) > max_width:
            fit = max_width / (max(xs) - min(xs))
        # Seen from outside, text advances to the viewer's right, which is (n.z, -n.x) in world axes.
        sign = 1.0 if (self.d[0] * self.n[1] - self.d[1] * self.n[0]) > 0 else -1.0
        sub = bmesh.new()
        verts = [
            sub.verts.new(self.m.xyz(*self.at(sc + sign * v.co.x * fit, o), z0 + v.co.y * fit)) for v in mesh.vertices
        ]
        for polygon in mesh.polygons:
            try:
                face = sub.faces.new([verts[i] for i in polygon.vertices])
            except ValueError:
                continue
            face.normal_update()
            if face.normal.x * self.n[0] - face.normal.y * self.n[1] < 0:
                face.normal_flip()
        self.m.b._commit_submesh(sub, mat, smooth=False, recalc_normals=False)
        bpy.data.objects.remove(obj)
        bpy.data.meshes.remove(mesh)
        bpy.data.curves.remove(curve)


def footprint_faces(model: Model, points: list[Pt]) -> list[Face]:
    """One outward wall per footprint edge."""
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(points, points[1:] + points[:1]))
    faces = []
    for a, b in zip(points, points[1:] + points[:1]):
        dx, dz = b[0] - a[0], b[1] - a[1]
        if math.hypot(dx, dz) < 0.2:
            continue
        outward = (dz, -dx) if area > 0 else (-dz, dx)
        faces.append(Face(model, a, b, outward))
    return faces
