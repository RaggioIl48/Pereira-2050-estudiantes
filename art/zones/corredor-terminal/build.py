"""Builds the Terminal de Transportes de Pereira landmark and its apron (Blender 5.2, headless).

Run from the repository root, after `npx vite-node scripts/corredor-terminal/export-site.ts`:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup --python-exit-code 1 --python art/zones/corredor-terminal/build.py
Outputs: public/models/zones/corredor-terminal/*.glb (+ manifest.json), art/zones/corredor-terminal/blend/*.blend
and src/domain/world/corredorTerminal.models.json (placement of the two zone landmarks).

Appearance (colours, wing roofs, solar panels, green fascia, turquoise access roof, platform canopies) is an
APPROXIMATION from a 2023 aerial press photograph; heights and positions of details are estimates.
"""

from __future__ import annotations

import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
sys.dont_write_bytecode = True  # keep imports from leaving __pycache__ in the sibling zone folder
# Read-only reuse of the Parque El Lago mesh builder and glTF exporter.
sys.path.insert(0, os.path.join(ROOT, "art", "zones", "parque-el-lago"))

import bmesh  # noqa: E402

import materials  # noqa: E402
from geometry_utils import ParkMeshBuilder, export_glb_and_blend, reset_metric_scene  # noqa: E402

SITE = json.load(open(os.path.join(HERE, "site.json"), encoding="utf-8"))
DESIGN = json.load(open(os.path.join(ROOT, "src", "domain", "world", "corredorTerminal.design.json"), encoding="utf-8"))
OUT_DIR = os.path.join(ROOT, "public", "models", "zones", "corredor-terminal")
MODELS_JSON = os.path.join(ROOT, "src", "domain", "world", "corredorTerminal.models.json")
TEXTURES_ROOT = os.path.join(ROOT, "public", "textures")
# Native depth of the reused station model (art/zones/ciudad-victoria), which seats it on its entrance side.
STATION_NATIVE_DEPTH_M = 5.8

MATERIALS = {
    "Plaster_ebe7dc": ("Plaster", 0.86, 0.0),
    "Concrete_9a958a": ("Concrete", 0.88, 0.0),
    "Concrete_c9c4b8": ("Concrete", 0.86, 0.0),
    "Curb_9d998f": ("Curb", 0.86, 0.0),
    "Paint_eceeec": ("Paint", 0.6, 0.0),
    "Paint_dde0df": ("Paint", 0.6, 0.0),
    "Concrete_77746d": ("Concrete", 0.9, 0.0),
    "Metal_9ea3a6": ("Metal", 0.55, 0.3),
    "Metal_3b4249": ("Metal", 0.5, 0.4),
    "Paint_2f8a4c": ("Paint", 0.6, 0.0),
    "Paint_37a89c": ("Paint", 0.55, 0.0),
    "Paint_1f64b4": ("Paint", 0.55, 0.0),
    "Marking_ecebe4": ("Marking", 0.8, 0.0),
    "Glass_4d6f80": ("Glass", 0.15, 0.1),
    "Glass_1b2744": ("Glass", 0.25, 0.3),
}
for name, (kind, roughness, metalness) in MATERIALS.items():
    materials.SPEC_BY_NAME.setdefault(
        name, materials.ParkMaterialSpec(name, kind, "terminal", name, name.split("_")[1], roughness, metalness,
                                         double_sided=False),
    )


def ground(x: float, z: float) -> float:
    g = SITE["grid"]
    h = SITE["heights"]
    fx = min(max((x - g["minX"]) / g["step"], 0.0), len(h[0]) - 1.001)
    fz = min(max((z - g["minZ"]) / g["step"], 0.0), len(h) - 1.001)
    i, k = int(fx), int(fz)
    tx, tz = fx - i, fz - k
    top = h[k][i] * (1 - tx) + h[k][i + 1] * tx
    bottom = h[k + 1][i] * (1 - tx) + h[k + 1][i + 1] * tx
    return top * (1 - tz) + bottom * tz


def unit(dx: float, dz: float) -> tuple[float, float]:
    d = math.hypot(dx, dz) or 1.0
    return dx / d, dz / d


def inside(p: tuple[float, float], poly: list) -> bool:
    hit = False
    j = len(poly) - 1
    for i in range(len(poly)):
        a, b = poly[i], poly[j]
        if (a[1] > p[1]) != (b[1] > p[1]) and p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]:
            hit = not hit
        j = i
    return hit


def outward(p0, p1, poly) -> tuple[float, float]:
    ux, uz = unit(p1[0] - p0[0], p1[1] - p0[1])
    n = (uz, -ux)
    mid = ((p0[0] + p1[0]) / 2 + n[0] * 0.3, (p0[1] + p1[1]) / 2 + n[1] * 0.3)
    return (-n[0], -n[1]) if inside(mid, poly) else n


class World:
    """Mesh builder fed with application coordinates (x east, y up, z south)."""

    def __init__(self, to_blender):
        self.b = ParkMeshBuilder()
        self.to_blender = to_blender

    def face(self, pts: list, mat: str, up_hint: tuple | None = None) -> None:
        """One planar polygon of (x, y, z) world points; `up_hint` fixes its facing direction."""
        verts = [self.to_blender(*p) for p in pts]
        sub = bmesh.new()
        vs = [sub.verts.new(v) for v in verts]
        try:
            face = sub.faces.new(vs)
        except ValueError:
            sub.free()
            return
        face.normal_update()
        if up_hint is not None:
            origin = self.to_blender(0, 0, 0)
            tip = self.to_blender(*up_hint)
            hint = [tip[i] - origin[i] for i in range(3)]
            if sum(face.normal[i] * hint[i] for i in range(3)) < 0:
                face.normal_flip()
        self.b._commit_submesh(sub, mat, smooth=False, recalc_normals=False)

    def prism(self, plan: list, bottoms: list, tops: list, mat: str, closed_bottom: bool = False) -> None:
        """Solid over a plan polygon [(x, z)] with a bottom and top height per vertex."""
        n = len(plan)
        cx = sum(p[0] for p in plan) / n
        cz = sum(p[1] for p in plan) / n
        top = [(plan[i][0], tops[i], plan[i][1]) for i in range(n)]
        bottom = [(plan[i][0], bottoms[i], plan[i][1]) for i in range(n)]
        self.face(top, mat, (0, 1, 0))
        if closed_bottom:
            self.face(list(reversed(bottom)), mat, (0, -1, 0))
        for i in range(n):
            j = (i + 1) % n
            mx, mz = (plan[i][0] + plan[j][0]) / 2 - cx, (plan[i][1] + plan[j][1]) / 2 - cz
            self.face([bottom[i], bottom[j], top[j], top[i]], mat, (mx, 0, mz))

    def box(self, cx: float, cz: float, ux: float, uz: float, length: float, width: float,
            y0: float, y1: float, mat: str) -> None:
        """Oriented box: `length` along the unit direction (ux, uz), `width` across it."""
        vx, vz = -uz, ux
        plan = [(cx + ux * a * length / 2 + vx * c * width / 2, cz + uz * a * length / 2 + vz * c * width / 2)
                for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        self.prism(plan, [y0] * 4, [y1] * 4, mat, closed_bottom=True)

    def finish(self, name: str, collection):
        return self.b.finalize_object(name, collection)


def clip(poly: list, nx: float, nz: float, limit: float) -> list:
    """Keeps the part of a polygon where x*nx + z*nz <= limit (Sutherland-Hodgman, one plane)."""
    out = []
    for i, a in enumerate(poly):
        b = poly[(i + 1) % len(poly)]
        da = a[0] * nx + a[1] * nz - limit
        db = b[0] * nx + b[1] * nz - limit
        if da <= 0:
            out.append(a)
        if (da < 0 < db) or (db < 0 < da):
            t = da / (da - db)
            out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return out


def offset_outward(poly: list, distance: float) -> list:
    n = len(poly)
    out = []
    for i in range(n):
        prev, cur, nxt = poly[i - 1], poly[i], poly[(i + 1) % n]
        a = outward(prev, cur, poly)
        b = outward(cur, nxt, poly)
        bx, bz = unit(a[0] + b[0], a[1] + b[1])
        k = distance / max(0.45, bx * a[0] + bz * a[1])
        out.append((cur[0] + bx * k, cur[1] + bz * k))
    return out


# ------------------------------------------------------------------------------------------ terminal

OVERHANG_M = 0.8
WALL_M = 5.4
RISE_M = 2.2
RING = [tuple(p) for p in SITE["terminal"]["footprint"]]
WINGS = (
    # (id, footprint vertex indices, ridge direction (x, z), floor level in world metres)
    ("north", [11, 0, 1, 2, 3, 4, 5, 6], unit(89.3, -31.0), -12.6),
    ("south", [11, 6, 7, 8, 9, 10], unit(9.1, 91.6), -9.6),
)


def terminal_frame() -> dict:
    """Where the application will seat the landmark (see ModelBuildingsLayer): needs the model's own extent."""
    building = SITE["terminal"]
    outline = []
    for _, indices, _, _ in WINGS:
        outline += offset_outward([RING[i] for i in indices], OVERHANG_M)
    min_x, max_x = min(p[0] for p in outline), max(p[0] for p in outline)
    min_z, max_z = min(p[1] for p in outline), max(p[1] for p in outline)
    centre = ((min_x + max_x) / 2, (min_z + max_z) / 2)
    depth = max_z - min_z
    # rotationDeg 180: the "entrance" probe lies on the north (lower) side, so nothing floats.
    base = min(ground(*centre), ground(centre[0], centre[1] - depth / 2))
    return {"centre": centre, "base": base, "position": (building["position"]["x"], building["position"]["z"])}


def build_terminal(collection):
    frame = terminal_frame()
    px, pz = frame["position"]
    base = frame["base"]
    # Authored turned by 180 degrees: the placement turns it back.
    w = World(lambda x, y, z: (-(x - px), z - pz, y - base))
    shared = {(11, 6), (6, 11)}

    for wing_id, indices, (ux, uz), floor in WINGS:
        ring = [RING[i] for i in indices]
        vx, vz = -uz, ux
        across = [p[0] * vx + p[1] * vz for p in offset_outward(ring, OVERHANG_M)]
        middle, half = (min(across) + max(across)) / 2, (max(across) - min(across)) / 2
        eave = floor + WALL_M

        def roof_y(x: float, z: float, middle=middle, half=half, eave=eave, vx=vx, vz=vz) -> float:
            return eave + RISE_M * (1 - min(1.0, abs(x * vx + z * vz - middle) / half))

        # Roof: two planes meeting at the ridge, with a thin underside and a metal edge.
        outline = offset_outward(ring, OVERHANG_M)
        for side in (1, -1):
            half_plan = clip(outline, vx * side, vz * side, middle * side)
            if len(half_plan) < 3:
                continue
            mat = "Paint_eceeec" if side == 1 else "Paint_dde0df"
            w.face([(x, roof_y(x, z) + 0.02, z) for x, z in half_plan], mat, (0, 1, 0))
            w.face([(x, roof_y(x, z) - 0.14, z) for x, z in half_plan], "Concrete_9a958a", (0, -1, 0))
        for i, a in enumerate(outline):
            b = outline[(i + 1) % len(outline)]
            n = outward(a, b, outline)
            w.face([(a[0], roof_y(*a) - 0.14, a[1]), (b[0], roof_y(*b) - 0.14, b[1]),
                    (b[0], roof_y(*b) + 0.02, b[1]), (a[0], roof_y(*a) + 0.02, a[1])], "Metal_9ea3a6", (n[0], 0, n[1]))
        ridge = clip(clip(outline, vx, vz, middle + 0.35), -vx, -vz, -(middle - 0.35))
        if len(ridge) >= 3:
            w.face([(x, eave + RISE_M + 0.12, z) for x, z in ridge], "Metal_9ea3a6", (0, 1, 0))

        # Walls with plinth, glazing ribbon and the green fascia.
        for k, start in enumerate(indices):
            stop = indices[(k + 1) % len(indices)]
            a, b = RING[start], RING[stop]
            n = outward(a, b, ring)
            length = math.hypot(b[0] - a[0], b[1] - a[1])
            ex, ez = unit(b[0] - a[0], b[1] - a[1])
            da = a[0] * vx + a[1] * vz - middle
            db = b[0] * vx + b[1] * vz - middle
            cuts = [0.0, 1.0] if da * db >= 0 else [0.0, da / (da - db), 1.0]
            for t0, t1 in zip(cuts, cuts[1:]):
                p = (a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0)
                q = (a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1)
                w.face([(p[0], floor, p[1]), (q[0], floor, q[1]), (q[0], roof_y(*q) - 0.1, q[1]),
                        (p[0], roof_y(*p) - 0.1, p[1])], "Plaster_ebe7dc", (n[0], 0, n[1]))
            w.face([(a[0], base, a[1]), (b[0], base, b[1]), (b[0], floor, b[1]), (a[0], floor, a[1])],
                   "Concrete_9a958a", (n[0], 0, n[1]))
            if (start, stop) in shared or length < 3:
                continue
            mx, mz = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
            w.box(mx + n[0] * 0.08, mz + n[1] * 0.08, ex, ez, length, 0.16, eave - 0.85, eave - 0.2, "Paint_2f8a4c")
            if length < 8:
                continue
            w.box(mx + n[0] * 0.04, mz + n[1] * 0.04, ex, ez, length - 2.4, 0.08, floor + 1.0, floor + 3.3, "Glass_4d6f80")
            bays = int((length - 2.4) // 3.2)
            for j in range(bays + 1):
                s = 1.2 + (length - 2.4) * j / max(1, bays)
                w.box(a[0] + ex * s + n[0] * 0.14, a[1] + ez * s + n[1] * 0.14, ex, ez, 0.22, 0.22,
                      floor, eave - 0.85, "Plaster_ebe7dc")

        if wing_id == "north":
            # Two entrances with flat canopies on the apron side (positions estimated).
            a, b = RING[11], RING[0]
            n = outward(a, b, ring)
            ex, ez = unit(b[0] - a[0], b[1] - a[1])
            for s in (28.0, 62.0):
                x, z = a[0] + ex * s, a[1] + ez * s
                w.box(x + n[0] * 0.14, z + n[1] * 0.14, ex, ez, 7.0, 0.16, floor, floor + 3.0, "Glass_1b2744")
                w.box(x + n[0] * 1.4, z + n[1] * 1.4, ex, ez, 9.0, 2.8, floor + 3.2, floor + 3.45, "Paint_2f8a4c")
        else:
            # Solar panels on the eastern half of the south wing roof.
            side = 1 if (150 * vx + 1405 * vz) > middle else -1
            us = [p[0] * ux + p[1] * uz for p in ring]
            u = min(us) + 4.0
            while u + 3.0 < max(us) - 3.0:
                off = 4.0
                while off + 6.0 < half - 2.5:
                    corners = []
                    for du, dv in ((0, 0), (3.0, 0), (3.0, 6.0), (0, 6.0)):
                        along, across_m = u + du, middle + side * (off + dv)
                        corners.append((ux * along + vx * across_m, uz * along + vz * across_m))
                    if all(inside(c, ring) for c in corners):
                        w.face([(x, roof_y(x, z) + 0.14, z) for x, z in corners], "Glass_1b2744", (0, 1, 0))
                    off += 6.8
                u += 3.8

    # Access block with a turquoise gable roof at the north-east end.
    ux, uz = unit(89.3, -31.0)
    floor = WINGS[0][3]
    cx, cz = 190.5, 1352.0
    w.box(cx, cz, ux, uz, 9.0, 8.0, floor + 4.0, floor + 9.0, "Paint_2f8a4c")
    w.box(cx, cz, ux, uz, 9.1, 8.1, floor + 7.2, floor + 8.1, "Glass_4d6f80")
    vx, vz = -uz, ux
    def corner(a: float, c: float) -> tuple[float, float]:
        return cx + ux * a + vx * c, cz + uz * a + vz * c
    for side in (1, -1):
        e0, e1 = corner(-5.2, side * 4.6), corner(5.2, side * 4.6)
        r0, r1 = corner(-5.2, 0), corner(5.2, 0)
        w.face([(e0[0], floor + 9.0, e0[1]), (e1[0], floor + 9.0, e1[1]), (r1[0], floor + 10.8, r1[1]),
                (r0[0], floor + 10.8, r0[1])], "Paint_37a89c", (0, 1, 0))
    for end in (-4.5, 4.5):
        a, b, r = corner(end, -4.0), corner(end, 4.0), corner(end, 0)
        sign = 1 if end > 0 else -1
        w.face([(a[0], floor + 9.0, a[1]), (b[0], floor + 9.0, b[1]), (r[0], floor + 10.8, r[1])],
               "Paint_37a89c", (ux * sign, 0, uz * sign))

    return w.finish("TerminalTransportesPereira", collection), frame


# --------------------------------------------------------------------------------------------- apron

def platform_frame(platform: dict):
    ax, az = platform["from"]
    bx, bz = platform["to"]
    ux, uz = unit(bx - ax, bz - az)
    nx, nz = uz, -ux

    def at(s: float, off: float) -> tuple[float, float]:
        return ax + ux * s + nx * off, az + uz * s + nz * off

    return at, (ux, uz), (nx, nz)


def draped(w: World, at, s0: float, s1: float, off0: float, off1: float, lift: float, thick: float, mat: str) -> None:
    """Strip that follows the ground in 2 m pieces."""
    pieces = max(1, int(math.ceil((s1 - s0) / 2.0)))
    for i in range(pieces):
        a = s0 + (s1 - s0) * i / pieces
        b = s0 + (s1 - s0) * (i + 1) / pieces
        plan = [at(a, off0), at(b, off0), at(b, off1), at(a, off1)]
        tops = [ground(*p) + lift for p in plan]
        if thick <= 0:
            w.face([(p[0], tops[j], p[1]) for j, p in enumerate(plan)], mat, (0, 1, 0))
        else:
            w.prism(plan, [t - thick for t in tops], tops, mat)


def build_apron(collection):
    ax, az = DESIGN["anchor"]["x"], DESIGN["anchor"]["z"]
    w = World(lambda x, y, z: (x - ax, -(z - az), y))

    for platform in DESIGN["platforms"]:
        at, (ux, uz), _ = platform_frame(platform)
        paving = platform["paving"]
        draped(w, at, *paving["s"], paving["near"], paving["far"], 0.03, 0.0, "Concrete_77746d")
        walk = platform["sidewalk"]
        s0, s1 = walk["s"]
        draped(w, at, s0, s1, walk["near"], walk["far"], 0.14, 0.4, "Concrete_c9c4b8")
        draped(w, at, s0, s1, walk["far"], walk["far"] + 0.25, 0.18, 0.44, "Curb_9d998f")
        canopy = platform["canopy"]
        if canopy:
            c0, c1 = canopy["s"]
            spans = max(1, int(round((c1 - c0) / canopy["columnEvery"])))
            stations = [c0 + (c1 - c0) * i / spans for i in range(spans + 1)]
            column_off = (canopy["near"] + canopy["far"]) / 2
            for s in stations:
                x, z = at(s, column_off)
                y = ground(x, z)
                w.box(x, z, ux, uz, 0.22, 0.22, y - 0.2, y + 3.5, "Metal_3b4249")
            for a, b in zip(stations, stations[1:]):
                plan = [at(a, canopy["near"]), at(b, canopy["near"]), at(b, canopy["far"]), at(a, canopy["far"])]
                ya, yb = ground(*at(a, column_off)) + 3.5, ground(*at(b, column_off)) + 3.5
                bottoms = [ya, yb, yb, ya]
                w.prism(plan, bottoms, [y + 0.14 for y in bottoms], "Metal_9ea3a6", closed_bottom=True)
                edge = [at(a, canopy["far"]), at(b, canopy["far"]), at(b, canopy["far"] + 0.08), at(a, canopy["far"] + 0.08)]
                w.prism(edge, [y - 0.22 for y in bottoms], [y + 0.14 for y in bottoms], "Paint_2f8a4c", closed_bottom=True)
        bays = platform["bays"]
        if bays["parked"] == "nose-in":
            edges = [s - 2.2 for s in bays["s"]] + [s + 2.2 for s in bays["s"]]
            for s in sorted({round(v, 1) for v in edges}):
                draped(w, at, s - 0.07, s + 0.07, bays["offset"] - 3.6, bays["offset"] + 3.6, 0.05, 0.0, "Marking_ecebe4")

    zebra = DESIGN["zebra"]
    platform = next(p for p in DESIGN["platforms"] if p["id"] == zebra["platform"])
    at, _, _ = platform_frame(platform)
    off = zebra["near"] + 0.5
    while off + 0.5 <= zebra["far"]:
        draped(w, at, zebra["s"] - zebra["widthM"] / 2, zebra["s"] + zebra["widthM"] / 2, off, off + 0.5, 0.06, 0.0,
               "Marking_ecebe4")
        off += 1.1

    kiosk = DESIGN["kiosk"]
    y = ground(kiosk["x"], kiosk["z"])
    w.box(kiosk["x"], kiosk["z"], 1, 0, kiosk["widthM"], kiosk["depthM"], y - 0.4, y + 2.4, "Plaster_ebe7dc")
    w.box(kiosk["x"], kiosk["z"], 1, 0, kiosk["widthM"] + 0.9, kiosk["depthM"] + 0.9, y + 2.4, y + 2.75, "Paint_1f64b4")

    # Deck on columns under the reused Megabus station: the footprint slopes by about 12 m, and the building's
    # collision outline is this same polygon.
    station = SITE["station"]
    ring = [tuple(p) for p in station["footprint"]]
    cx, cz = station["centre"]["x"], station["centre"]["z"]
    top = min(ground(cx, cz), ground(cx, cz + STATION_NATIVE_DEPTH_M / 2)) - 0.03
    w.face([(x, top, z) for x, z in ring], "Concrete_c9c4b8", (0, 1, 0))
    for i, a in enumerate(ring):
        b = ring[(i + 1) % len(ring)]
        n = outward(a, b, ring)
        w.face([(a[0], top - 0.7, a[1]), (b[0], top - 0.7, b[1]), (b[0], top, b[1]), (a[0], top, a[1])],
               "Concrete_9a958a", (n[0], 0, n[1]))
        if i % 2 == 0:
            x, z = a[0] - n[0] * 0.6, a[1] - n[1] * 0.6
            foot = min(ground(x, z), top - 0.7) - 0.5
            w.box(x, z, 1, 0, 0.55, 0.55, foot, top - 0.1, "Concrete_9a958a")
        length = math.hypot(b[0] - a[0], b[1] - a[1])
        ex, ez = unit(b[0] - a[0], b[1] - a[1])
        mx, mz = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        w.box(mx, mz, ex, ez, length, 0.07, top + 0.98, top + 1.07, "Metal_3b4249")
        for j in range(int(length // 2.0) + 1):
            w.box(a[0] + ex * j * 2.0, a[1] + ez * j * 2.0, ex, ez, 0.07, 0.07, top, top + 1.0, "Metal_3b4249")

    return w.finish("TerminalApron", collection)


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    assets = []

    collection = reset_metric_scene()
    root, frame = build_terminal(collection)
    glb = os.path.join(OUT_DIR, "terminal-pereira.glb")
    stats = export_glb_and_blend(root, glb, os.path.join(HERE, "blend", "terminal-pereira.blend"), TEXTURES_ROOT,
                                 normalize_pivot=True)
    assets.append({"id": "terminal-pereira", "glbPath": "models/zones/corredor-terminal/terminal-pereira.glb",
                   "kind": "landmark", "buildingId": SITE["terminal"]["id"], **stats})

    collection = reset_metric_scene()
    apron = build_apron(collection)
    glb = os.path.join(OUT_DIR, "terminal-apron.glb")
    stats = export_glb_and_blend(apron, glb, os.path.join(HERE, "blend", "terminal-apron.blend"), TEXTURES_ROOT,
                                 normalize_pivot=False)
    assets.append({"id": "terminal-apron", "glbPath": "models/zones/corredor-terminal/terminal-apron.glb",
                   "kind": "anchored", "anchor": {"x": DESIGN["anchor"]["x"], "y": 0, "z": DESIGN["anchor"]["z"]}, **stats})

    with open(os.path.join(OUT_DIR, "manifest.json"), "w", encoding="utf-8", newline="\n") as fh:
        json.dump({"schemaVersion": "1.0", "zone": "corredor-terminal", "assets": assets}, fh, indent=2)
        fh.write("\n")

    def placement(building: dict, centre: tuple, rotation: float) -> dict:
        # The application rotates `offset` with the model, so it is expressed in the model's own axes.
        dx, dz = centre[0] - building["position"]["x"], centre[1] - building["position"]["z"]
        r = math.radians(rotation)
        return {
            "referenceWidth": building["width"], "referenceDepth": building["depth"],
            "referenceHeight": building["height"], "rotationDeg": rotation, "swapFootprintAxes": True,
            "offset": {"x": round(dx * math.cos(r) - dz * math.sin(r), 3), "z": round(dx * math.sin(r) + dz * math.cos(r), 3)},
        }

    station = SITE["station"]
    models = {
        "terminal": placement(SITE["terminal"], frame["centre"], 180),
        "station": placement(station, (station["centre"]["x"], station["centre"]["z"]), DESIGN["station"]["rotationDeg"]),
    }
    with open(MODELS_JSON, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(models, fh, indent=2)
        fh.write("\n")
    for asset in assets:
        print(f"[corredor-terminal] {asset['id']}: {asset['triangleCount']} tris, {asset['sizeBytes']} bytes, {asset['dimensionsGltf']}")
    print("[corredor-terminal] base", round(frame["base"], 2), "models", json.dumps(models))


main()
