"""Landmark buildings of Parque El Lago, each replacing one dataset building (footprint-exact).

The application scales a landmark GLB so that its bounding box matches the dataset building's box
(`landmarkPlacement` in src/scene/geometry/cathedralModel.ts); the models are therefore built on the
OSM footprint, rotated with it, and fitted to the box exactly (`scale_to_bbox_xy`).

Sources: the OSM footprints in public/data/pereira-ampliada/world.json and the reference photographs of
docs/assets/PARQUE_EL_LAGO_REFERENCIAS.md. Heights and details that no survey gives are estimates and are
marked as such in the manifest ("estimated").
"""

from __future__ import annotations

import json
import math

import bpy

from common import (
    WORLD, Pt, add_faces, add_gable_roof, rotate_object_z, scale_to_bbox_xy,
)
from geometry_utils import ParkMeshBuilder, ensure_ccw, inset_polygon

_WORLD = json.load(open(WORLD, encoding="utf-8"))
_BUILDINGS = {b["id"]: b for b in _WORLD["buildings"]}


def footprint(building_id: str) -> tuple[list[Pt], Pt, float, float]:
    """(points around bbox centre in Blender xy, centre in world, width, depth)."""
    pts = [(p["x"], p["z"]) for p in _BUILDINGS[building_id]["footprint"]]
    xs, zs = [p[0] for p in pts], [p[1] for p in pts]
    cx, cz = (min(xs) + max(xs)) / 2, (min(zs) + max(zs)) / 2
    return [(x - cx, -(z - cz)) for x, z in pts], (cx, cz), max(xs) - min(xs), max(zs) - min(zs)


def add_extruded_profile(b: ParkMeshBuilder, profile_uz: list[Pt], v0: float, v1: float, mat: str) -> None:
    """Closed solid: a polygon in (u, z) extruded along v (Blender y)."""
    n = len(profile_uz)
    verts = [(u, v0, z) for u, z in profile_uz] + [(u, v1, z) for u, z in profile_uz]
    faces = [list(range(n)), list(range(2 * n - 1, n - 1, -1))]
    for i in range(n):
        j = (i + 1) % n
        faces.append([i, j, n + j, n + i])
    add_faces(b, verts, faces, mat, recalc=True)


def add_dome(b: ParkMeshBuilder, cx: float, cy: float, z0: float, r: float, rz: float, mat: str, segs: int = 16, rings: int = 6) -> None:
    prof = [(r * math.cos(math.pi / 2 * k / rings), z0 + rz * math.sin(math.pi / 2 * k / rings)) for k in range(rings)]
    prof.append((0.0, z0 + rz))
    verts: list[tuple[float, float, float]] = []
    for rr, z in prof:
        for s in range(segs):
            a = 2 * math.pi * s / segs
            verts.append((cx + rr * math.cos(a), cy + rr * math.sin(a), z))
    faces = []
    for k in range(len(prof) - 1):
        for s in range(segs):
            t = (s + 1) % segs
            a0, a1 = k * segs + s, k * segs + t
            b0, b1 = (k + 1) * segs + s, (k + 1) * segs + t
            faces.append([a0, a1, b1, b0] if k < len(prof) - 2 else [a0, a1, b0])
    faces.append(list(range(segs - 1, -1, -1)))
    add_faces(b, verts, faces, mat, smooth=True, recalc=True)


def _edge_box(b: ParkMeshBuilder, p0: Pt, p1: Pt, centre: Pt, z0: float, z1: float, depth: float, mat: str, t0: float = 0.0, t1: float = 1.0) -> None:
    """A box lying along the edge p0->p1 between parameters t0..t1, its outer face flush with the edge."""
    dx, dy = p1[0] - p0[0], p1[1] - p0[1]
    length = math.hypot(dx, dy)
    if length < 1e-3:
        return
    mx, my = p0[0] + dx * (t0 + t1) / 2, p0[1] + dy * (t0 + t1) / 2
    nx, ny = -dy / length, dx / length  # left normal
    if (centre[0] - mx) * nx + (centre[1] - my) * ny < 0:  # make it point inwards
        nx, ny = -nx, -ny
    b.add_box((mx + nx * depth / 2, my + ny * depth / 2, (z0 + z1) / 2), (length * (t1 - t0), depth, z1 - z0), mat,
              rot_deg=(0.0, 0.0, math.degrees(math.atan2(dy, dx))))


# --------------------------------------------------------------------------------------------- church
CHURCH_ID = "bld_osm_w529769730"
CHURCH_HEIGHT_M = 33.3  # estimated from photographs 2 and 3; OSM tags one level


def build_church(collection: bpy.types.Collection) -> bpy.types.Object:
    pts, _, width, depth = footprint(CHURCH_ID)
    # Corner order in the dataset: front-east, back-east, back-west, front-west (front faces the park, south).
    fe, be, bw, fw = pts
    u = (fe[0] - fw[0], fe[1] - fw[1])
    phi = math.degrees(math.atan2(u[1], u[0]))
    hw = math.hypot(*u) / 2
    hl = math.hypot(be[0] - fe[0], be[1] - fe[1]) / 2
    b = ParkMeshBuilder()
    STONE, CREAM, TRIM = "Stone_d6c593", "Plaster_e2d6ac", "Stone_c9bfa6"
    SPIRE, OCHRE, ROOF, GLASS, METAL = "Stone_8c8576", "Stone_b79a66", "Roof_7b736a", "Glass_263a4a", "Metal_3b4249"

    # Plinth: the whole footprint rectangle (sets the exact bounding box).
    b.add_bounds(-hw, hw, -hl, hl, 0.0, 0.5, SPIRE)
    vf = -hl + 4.8  # nave facade plane (the tower stands in front of it)

    # Nave, aisles, buttresses, windows.
    b.add_bounds(-5.4, 5.4, vf, 14.0, 0.5, 11.0, STONE)
    add_extruded_profile(b, [(-5.4, 11.0), (5.4, 11.0), (0.0, 16.2)], vf, vf + 0.5, STONE)  # facade gable
    add_extruded_profile(b, [(-5.8, 10.9), (5.8, 10.9), (0.0, 16.5)], vf + 0.4, 14.4, ROOF)  # roof
    for side in (-1, 1):
        b.add_bounds(side * 5.4, side * 9.0, vf + 1.0, 12.0, 0.5, 6.2, STONE)
        b.add_box((side * 7.2, (vf + 1.0 + 12.0) / 2, 7.35), (3.9, 12.0 - vf - 1.0 + 0.6, 0.3), ROOF, rot_deg=(0.0, side * 34.0, 0.0))
        for k in range(6):
            v = vf + 3.2 + k * 3.6
            b.add_bounds(side * 9.0, side * 9.5, v - 0.3, v + 0.3, 0.5, 5.0, TRIM)  # buttress
            b.add_bounds(side * 9.0, side * 9.06, v + 0.9, v + 1.9, 2.0, 4.7, GLASS)  # aisle lancet
            b.add_bounds(side * 5.4, side * 5.46, v + 0.7, v + 1.7, 7.0, 9.8, GLASS)  # clerestory lancet
    # Facade: pointed portal, small gable, rose window, cross.
    b.add_bounds(-1.9, 1.9, vf - 0.45, vf, 0.5, 6.0, TRIM)
    add_extruded_profile(b, [(-1.9, 6.0), (1.9, 6.0), (0.0, 8.4)], vf - 0.45, vf, TRIM)
    b.add_bounds(-1.15, 1.15, vf - 0.5, vf - 0.44, 0.5, 4.5, GLASS)
    add_extruded_profile(b, [(-1.15, 4.5), (1.15, 4.5), (0.0, 6.2)], vf - 0.5, vf - 0.44, GLASS)
    b.add_cylinder((0.0, vf - 0.06, 12.4), 1.05, 1.05, 0.12, 16, GLASS, rot_deg=(90.0, 0.0, 0.0))
    b.add_bounds(-0.18, 0.18, vf - 0.2, vf + 0.2, 16.2, 18.7, METAL)
    b.add_bounds(-0.75, 0.75, vf - 0.2, vf + 0.2, 17.5, 17.85, METAL)

    # Bell tower at the west front corner: square shaft, octagonal belfry, spire, statue.
    tu0, tu1, tv0, tv1 = -9.9, -4.5, -hl + 0.5, -hl + 5.9
    tc = ((tu0 + tu1) / 2, (tv0 + tv1) / 2)
    b.add_bounds(tu0, tu1, tv0, tv1, 0.5, 14.0, CREAM)
    for z in (7.2, 14.0):
        b.add_bounds(tu0 - 0.2, tu1 + 0.2, tv0 - 0.2, tv1 + 0.2, z - 0.15, z + 0.2, TRIM)
    for z0 in (3.0, 9.0):
        b.add_bounds(tc[0] - 0.4, tc[0] + 0.4, tv0 - 0.04, tv0, z0, z0 + 2.9, GLASS)
        b.add_bounds(tu0 - 0.04, tu0, tc[1] - 0.4, tc[1] + 0.4, z0, z0 + 2.9, GLASS)
    b.add_cylinder((tc[0], tc[1], 17.75), 3.0, 3.0, 7.5, 8, CREAM, smooth=False, rot_deg=(0.0, 0.0, 22.5))
    for ang, (cx_, cy_) in ((-90.0, (0.0, -1.0)), (0.0, (1.0, 0.0)), (180.0, (-1.0, 0.0))):  # clocks: front, east, west
        d = 2.8
        b.add_cylinder((tc[0] + cx_ * d, tc[1] + cy_ * d, 17.3), 0.95, 0.95, 0.12, 20, "Paint_ece6d6", rot_deg=(90.0, 0.0, ang + 90.0))
    for cx_, cy_ in ((0.0, -1.0), (1.0, 0.0), (-1.0, 0.0), (0.0, 1.0)):
        b.add_box((tc[0] + cx_ * 2.78, tc[1] + cy_ * 2.78, 20.0), (0.55 if cx_ == 0 else 0.1, 0.1 if cx_ == 0 else 0.55, 2.2), GLASS)
    for k in range(4):  # pinnacles at the foot of the spire
        a = math.radians(45 + 90 * k)
        b.add_cylinder((tc[0] + math.cos(a) * 3.0, tc[1] + math.sin(a) * 3.0, 22.6), 0.38, 0.0, 2.2, 6, SPIRE, smooth=False)
    b.add_cylinder((tc[0], tc[1], 26.0), 2.9, 0.12, 9.1, 8, SPIRE, smooth=False, rot_deg=(0.0, 0.0, 22.5))
    for k in range(6):  # crockets along the eight spire edges
        z = 23.2 + k * 1.35
        r = 2.9 * (1 - (z - 21.5) / 9.1) + 0.12
        for e in range(8):
            a = math.radians(22.5 + 45 * e)
            b.add_box((tc[0] + math.cos(a) * r * 0.97, tc[1] + math.sin(a) * r * 0.97, z), (0.3, 0.3, 0.36), SPIRE)
    b.add_cylinder((tc[0], tc[1], 31.2), 0.2, 0.12, 1.2, 8, SPIRE)
    b.add_bounds(tc[0] - 0.2, tc[0] + 0.2, tc[1] - 0.14, tc[1] + 0.14, 31.8, 33.3, SPIRE)  # statue (estimated)

    # Crossing: transept, octagonal drum with windows, ochre dome and lantern.
    dc = (0.0, 4.6)
    b.add_bounds(-9.0, 9.0, 0.8, 8.4, 0.5, 9.6, STONE)
    add_gable_roof(b, -9.0, 9.0, 0.8, 8.4, 9.5, 13.2, ROOF, ridge_along_v=False, overhang=0.3)
    b.add_cylinder((dc[0], dc[1], 13.1), 4.6, 4.6, 5.2, 8, CREAM, smooth=False, rot_deg=(0.0, 0.0, 22.5))
    for k in range(8):
        a = math.radians(45 * k)
        b.add_box((dc[0] + math.cos(a) * 4.26, dc[1] + math.sin(a) * 4.26, 13.4), (0.1 if abs(math.cos(a)) > 0.5 else 0.8, 0.8 if abs(math.cos(a)) > 0.5 else 0.1, 1.9), GLASS)
    b.add_cylinder((dc[0], dc[1], 15.9), 5.0, 5.0, 0.4, 16, TRIM)
    add_dome(b, dc[0], dc[1], 16.1, 4.7, 3.7, OCHRE)
    b.add_cylinder((dc[0], dc[1], 20.7), 0.8, 0.8, 1.7, 8, CREAM)
    b.add_cylinder((dc[0], dc[1], 22.0), 0.85, 0.0, 0.9, 8, OCHRE, smooth=False)
    b.add_bounds(dc[0] - 0.1, dc[0] + 0.1, dc[1] - 0.1, dc[1] + 0.1, 22.8, 24.0, METAL)
    b.add_bounds(dc[0] - 0.4, dc[0] + 0.4, dc[1] - 0.1, dc[1] + 0.1, 23.4, 23.65, METAL)

    # Chancel and apse.
    b.add_bounds(-3.4, 3.4, 14.0, 23.6, 0.5, 9.0, STONE)
    add_gable_roof(b, -3.8, 3.8, 13.8, 23.8, 9.0, 11.8, ROOF, ridge_along_v=True)
    b.add_cylinder((0.0, 23.6, 4.75), 3.2, 3.2, 8.5, 10, STONE, smooth=False)
    b.add_cylinder((0.0, 23.6, 10.2), 3.5, 0.0, 2.6, 10, ROOF, smooth=False)

    obj = b.finalize_object("IglesiaSanAntonioMariaClaret", collection)
    rotate_object_z(obj, phi)
    scale_to_bbox_xy(obj, width, depth)
    return obj


# --------------------------------------------------------------------------------------------- admin tower
TOWER_ID = "bld_osm_w742298440"
TOWER_HEIGHT_M = 61.0  # 18 floors x 3.2 m + plant room: ESTIMATED, no source gives the height


def build_admin_tower(collection: bpy.types.Collection) -> bpy.types.Object:
    pts, _, width, depth = footprint(TOWER_ID)
    pts = ensure_ccw(pts)
    cx, cy = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
    h = TOWER_HEIGHT_M - 3.4  # roof level; the plant room rises 3.4 m above
    b = ParkMeshBuilder()
    # Footprint-exact podium and an inset curtain-wall core.
    b.add_polygon_prism(pts, 0.0, 4.2, "Concrete_8e8a82")
    b.add_polygon_prism(inset_polygon(pts, 0.25), 4.2, h, "Glass_1f2c38")
    n = len(pts)
    longest = sorted(range(n), key=lambda i: -math.hypot(pts[(i + 1) % n][0] - pts[i][0], pts[(i + 1) % n][1] - pts[i][1]))[:4]
    for i in longest:
        p0, p1 = pts[i], pts[(i + 1) % n]
        for k in range(int((h - 4.2) / 3.2)):
            z = 4.2 + k * 3.2
            _edge_box(b, p0, p1, (cx, cy), z + 2.35, z + 3.2, 0.3, "Concrete_8e8a82")  # spandrel band
    # Cream vertical spine on the east face, towards its north end (photograph 1).
    east = max(range(n), key=lambda i: (pts[i][0] + pts[(i + 1) % n][0]) / 2 if abs(pts[(i + 1) % n][1] - pts[i][1]) > 5 else -1e9)
    p0, p1 = pts[east], pts[(east + 1) % n]
    if p1[1] < p0[1]:
        p0, p1 = p1, p0
    _edge_box(b, p0, p1, (cx, cy), 4.2, h, 0.55, "Concrete_d8d1c3", 0.74, 1.0)
    # Roof parapet and plant room.
    b.add_polygon_ring(inset_polygon(pts, 0.25), 0.4, h, h + 1.0, "Concrete_8e8a82")
    b.add_bounds(cx - 5.0, cx + 2.0, cy - 2.0, cy + 2.5, h, h + 3.4, "Concrete_8e8a82")
    # Ground-floor glazing and columns.
    for i in longest[:2]:
        p0, p1 = pts[i], pts[(i + 1) % n]
        _edge_box(b, p0, p1, (cx, cy), 0.6, 3.8, 0.35, "Glass_263a4a", 0.04, 0.96)
    obj = b.finalize_object("UnidadAdministrativaElLago", collection)
    scale_to_bbox_xy(obj, width, depth)
    return obj


# --------------------------------------------------------------------------------------------- cafe pavilion
CAFE_ID = "bld_osm_w507620797"
CAFE_HEIGHT_M = 4.4


def build_cafe(collection: bpy.types.Collection) -> bpy.types.Object:
    pts, _, width, depth = footprint(CAFE_ID)
    # Corners: south-east, south-west, north-west, north-east; the glass front is the long east side.
    se, sw, nw, ne = pts
    u = (se[0] - sw[0], se[1] - sw[1])
    phi = math.degrees(math.atan2(u[1], u[0]))
    hw = math.hypot(*u) / 2
    hl = math.hypot(ne[0] - se[0], ne[1] - se[1]) / 2
    b = ParkMeshBuilder()
    b.add_bounds(-hw, hw, -hl, hl, 0.0, 0.22, "Concrete_8e8a82")  # plinth = exact footprint
    b.add_bounds(-hw, hw, -hl, hl, 4.1, 4.4, "Paint_f1efe9")  # thin white roof slab
    b.add_bounds(-hw + 0.4, 0.4, -hl + 0.5, hl - 0.5, 0.22, 4.1, "Brick_8f4f3c")  # brick volume, west half
    b.add_bounds(0.4, hw - 0.6, -hl + 1.6, hl - 1.6, 0.22, 3.9, "GlassRail_cfe0e6")  # glass front, east half
    for k in range(9):
        v = -hl + 1.6 + k * (2 * hl - 3.2) / 8
        b.add_bounds(hw - 0.62, hw - 0.56, v - 0.05, v + 0.05, 0.22, 3.9, "Metal_3b4249")
    for side in (-1, 1):  # timber louvre screens at both ends
        v0, v1 = (side * (hl - 1.6), side * (hl - 0.5))
        for k in range(10):
            z = 0.5 + k * 0.36
            b.add_bounds(-hw + 0.5, hw - 0.5, min(v0, v1), max(v0, v1), z, z + 0.18, "Wood_9a6b45")
    for k in range(4):  # slim front columns
        v = -hl + 0.8 + k * (2 * hl - 1.6) / 3
        b.add_bounds(hw - 0.3, hw - 0.18, v - 0.06, v + 0.06, 0.22, 4.1, "Metal_9aa2aa")
    obj = b.finalize_object("PabellonCafeLago", collection)
    rotate_object_z(obj, phi)
    scale_to_bbox_xy(obj, width, depth)
    return obj


# --------------------------------------------------------------------------------------------- stations
STATION_HEIGHT_M = 3.9


def _station(collection: bpy.types.Collection, building_id: str, name: str) -> bpy.types.Object:
    pts, _, width, depth = footprint(building_id)
    pts = ensure_ccw(pts)
    cx, cy = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
    b = ParkMeshBuilder()
    b.add_polygon_prism(pts, 0.0, 0.35, "Paving_b8b0a2")  # platform = exact footprint
    b.add_polygon_prism(inset_polygon(pts, 0.25), 3.45, 3.85, "Metal_9aa2aa")  # flat canopy roof
    n = len(pts)
    for i in range(n):
        p0, p1 = pts[i], pts[(i + 1) % n]
        length = math.hypot(p1[0] - p0[0], p1[1] - p0[1])
        if length < 10:
            continue
        count = max(2, int(length // 4.0) + 1)
        for k in range(count):  # columns along each long edge
            t = 0.04 + 0.92 * k / (count - 1)
            x, y = p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t
            dx, dy = (cx - x), (cy - y)
            d = math.hypot(dx, dy) or 1.0
            b.add_cylinder((x + dx / d * 0.35, y + dy / d * 0.35, 1.9), 0.09, 0.09, 3.1, 8, "Metal_3b4249")
        _edge_box(b, p0, p1, (cx, cy), 0.35 + 0.9, 0.35 + 2.4, 0.06, "GlassRail_cfe0e6", 0.06, 0.40)  # glazed screens, door gap
        _edge_box(b, p0, p1, (cx, cy), 0.35 + 0.9, 0.35 + 2.4, 0.06, "GlassRail_cfe0e6", 0.60, 0.94)
    obj = b.finalize_object(name, collection)
    scale_to_bbox_xy(obj, width, depth)
    return obj


def build_station_lago(collection: bpy.types.Collection) -> bpy.types.Object:
    return _station(collection, "bld_osm_r7423880", "EstacionMegabusElLago")


def build_station_claret(collection: bpy.types.Collection) -> bpy.types.Object:
    return _station(collection, "bld_osm_r7423881", "EstacionMegabusClaret")


def _spec(building_id: str, height: float, dataset_height: float, evidence: str) -> dict:
    _, centre, width, depth = footprint(building_id)
    return {
        "buildingId": building_id,
        "worldPosition": {"x": round(centre[0], 3), "z": round(centre[1], 3)},
        "heightEvidence": evidence,
        "landmarkModelSpec": {
            "referenceWidth": round(width, 2), "referenceDepth": round(depth, 2), "referenceHeight": dataset_height,
            "rotationDeg": 0.0, "swapFootprintAxes": True, "offset": {"x": 0.0, "z": 0.0},
        },
        "authoredHeightM": height,
    }


LANDMARKS = [
    ("church", "iglesia-san-antonio-maria-claret", build_church,
     {"displayName": "Iglesia San Antonio María Claret (El Claret)", **_spec(CHURCH_ID, CHURCH_HEIGHT_M, 3, "estimated")}),
    ("tower", "unidad-administrativa-el-lago", build_admin_tower,
     {"displayName": "Unidad Administrativa El Lago", **_spec(TOWER_ID, TOWER_HEIGHT_M, 9, "estimated")}),
    ("cafe", "pabellon-cafe-lago", build_cafe,
     {"displayName": "Pabellón de café junto al lago", **_spec(CAFE_ID, CAFE_HEIGHT_M, 9, "estimated")}),
    ("stations", "estacion-megabus-el-lago", build_station_lago,
     {"displayName": "Estación Megabús El Lago", **_spec("bld_osm_r7423880", STATION_HEIGHT_M, 12, "estimated")}),
    ("stations", "estacion-megabus-claret", build_station_claret,
     {"displayName": "Estación Megabús Claret", **_spec("bld_osm_r7423881", STATION_HEIGHT_M, 12, "estimated")}),
]
