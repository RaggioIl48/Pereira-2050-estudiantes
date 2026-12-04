"""Builder for Parque La Julia — Avenida Circunvalar.

Georeferenced to OSM way 975803778 (`area_osm_w975803778`, 1,462.6 m2) and monument node 10287815153
('La Julia' sculpture by Jhon Castles, 2019, rendered in original oxidized corten steel).
Preserves an explicit unobstructed paved pad around internal commercial kiosk `bld_osm_w1125011355` (Helada).
World anchor (bbox center): X=845.77, Z=713.315 (lowerTerraceM=5.20 m).
"""

from __future__ import annotations

import math

import bpy

from geometry_utils import (
    CircunvalarMeshBuilder,
    ensure_ccw,
    inset_polygon,
    world_xz_to_blender_xy,
)

WORLD_POLY_W975803778: list[tuple[float, float]] = [
    (821.33, 677.07),
    (826.09, 679.61),
    (849.37, 713.73),
    (851.74, 720.11),
    (852.94, 726.50),
    (851.30, 739.50),
    (848.62, 745.75),
    (841.79, 754.80),
    (866.39, 745.37),
    (865.64, 742.33),
    (866.90, 730.66),
    (866.01, 719.67),
    (863.41, 708.89),
    (864.15, 705.62),
    (870.21, 698.76),
    (847.95, 681.14),
    (836.82, 674.63),
    (822.88, 671.83),
]
ANCHOR_XZ: tuple[float, float] = (845.77, 713.315)
MONUMENT_WORLD_XZ: tuple[float, float] = (828.85, 678.53)
HELADA_WORLD_XZ: tuple[float, float] = (858.53, 713.31)
LOWER_TERRACE_M = 5.20


def _clip_y_poly(
    pts: list[tuple[float, float]], y_min: float, y_max: float
) -> list[tuple[float, float]]:
    """Sutherland-Hodgman clip against horizontal band y_min <= y <= y_max in Blender XY."""
    def clip_edge(poly, inside_fn, intersect_fn):
        if not poly:
            return []
        res = []
        prev = poly[-1]
        for curr in poly:
            if inside_fn(curr):
                if not inside_fn(prev):
                    res.append(intersect_fn(prev, curr))
                res.append(curr)
            elif inside_fn(prev):
                res.append(intersect_fn(prev, curr))
            prev = curr
        return res

    def ix_ymin(a, b):
        t = (y_min - a[1]) / (b[1] - a[1] + 1e-9)
        return (a[0] + t * (b[0] - a[0]), y_min)

    def ix_ymax(a, b):
        t = (y_max - a[1]) / (b[1] - a[1] + 1e-9)
        return (a[0] + t * (b[0] - a[0]), y_max)

    out = clip_edge(pts, lambda p: p[1] >= y_min, ix_ymin)
    out = clip_edge(out, lambda p: p[1] <= y_max, ix_ymax)
    return out


def build_parque_la_julia(collection: bpy.types.Collection) -> bpy.types.Object:
    b = CircunvalarMeshBuilder()

    outer_xy = ensure_ccw(world_xz_to_blender_xy(WORLD_POLY_W975803778, ANCHOR_XZ))
    park_xy = inset_polygon(outer_xy, 0.45)

    # 3 stepped terraces ascending North (Blender +Y, ~+12.3 m) -> South (Blender -Y, ~+18.5 m)
    # y_split_1 = +16.0 (world Z ~ 697.3), y_split_2 = -15.0 (world Z ~ 728.3)
    band_north = _clip_y_poly(park_xy, 15.8, 43.0)
    band_mid = _clip_y_poly(park_xy, -15.2, 16.0)
    band_south = _clip_y_poly(park_xy, -43.0, -15.0)

    # Solid retaining plinths reaching z=0.000 m so no slope corner ever floats
    if len(band_north) >= 3:
        b.add_polygon_prism(band_north, 0.0, 2.10, "Concrete_8b867d")
        b.add_polygon_prism(inset_polygon(band_north, 0.7), 2.10, 2.22, "Paving_b8aea0")
    if len(band_mid) >= 3:
        b.add_polygon_prism(band_mid, 0.0, 4.55, "Concrete_8b867d")
        b.add_polygon_prism(inset_polygon(band_mid, 0.7), 4.55, 4.68, "Sidewalk_cfc9be")
    if len(band_south) >= 3:
        b.add_polygon_prism(band_south, 0.0, 6.65, "Concrete_8b867d")
        b.add_polygon_prism(inset_polygon(band_south, 0.7), 6.65, 6.78, "Paving_c47b63")

    # Perimeter low stone curb following the full 18-vertex wedge at stepped terrace heights
    b.add_polygon_ring(park_xy, 0.42, 0.0, 2.42, "Stone_8b857b")

    # Staircase connections between terraces
    # North -> Central terrace (around x=+3..+11, y=+13..+18)
    b.add_staircase_y(3.5, 11.5, 18.5, 14.5, 2.22, 4.68, 9, "Stone_c6bfb2", solid_base_z=2.00)
    # Central -> South terrace (around x=+6..+13, y=-12..-17)
    b.add_staircase_y(5.8, 13.8, -11.5, -16.0, 4.68, 6.78, 8, "Stone_c6bfb2", solid_base_z=4.40)

    # Clear paved platform pad around Helada kiosk bld_osm_w1125011355 (hx=+12.76, hy=+0.005)
    hx, hy = world_xz_to_blender_xy([HELADA_WORLD_XZ], ANCHOR_XZ)[0]
    b.add_bounds(hx - 4.2, hx + 4.2, hy - 4.6, hy + 4.6, 4.65, 4.74, "Paving_c47b63")

    # Social benches & planters along the central "sala de recibo" terrace (strictly inside polygon & away from Helada pad)
    for by in [8.5, 1.5, -6.5]:
        b.add_bounds(7.4, 11.4, by - 0.55, by + 0.55, 4.68, 5.10, "Concrete_d8d4cc")
        b.add_bounds(7.5, 11.3, by - 0.48, by + 0.48, 5.10, 5.18, "Wood_8b5e3c")

    # South terrace social planter & stone/wood seating border (inside wide eastern lobe x=+8..+19)
    b.add_bounds(9.5, 17.5, -24.5, -21.8, 6.78, 7.36, "Stone_8b857b")
    b.add_bounds(9.9, 17.1, -24.1, -22.2, 7.30, 7.46, "Grass_4e7538")
    b.add_bounds(8.6, 15.8, -31.0, -29.8, 6.78, 7.22, "Concrete_d8d4cc")
    b.add_bounds(8.7, 15.7, -30.9, -29.9, 7.22, 7.30, "Wood_8b5e3c")

    # North terrace planter framing the sculpture plaza
    b.add_bounds(-5.5, 3.5, 22.0, 24.2, 2.22, 2.80, "Stone_8b857b", rot_deg=(0.0, 0.0, -30.0))
    b.add_bounds(-5.1, 3.1, 22.3, 23.9, 2.74, 2.90, "Grass_4e7538", rot_deg=(0.0, 0.0, -30.0))

    # Escultura 'La Julia' (Jhon Castles, 2019) at exact OSM monument node 10287815153
    # Twisted corten steel geometric tripod with 90-degree bent flat plates (~4.8 m tall)
    mx, my = world_xz_to_blender_xy([MONUMENT_WORLD_XZ], ANCHOR_XZ)[0]
    b.add_cylinder((mx, my, 2.38), 4.60, 4.45, 0.34, 24, "Paving_7d7972", smooth=False)
    b.add_cylinder((mx, my, 2.66), 3.15, 2.95, 0.24, 24, "Stone_c6bfb2", smooth=False)
    b.add_cylinder((mx, my, 2.88), 2.15, 2.05, 0.22, 20, "Concrete_d8d4cc", smooth=False)

    # Three folded steel tripod legs meeting in an elevated geometric knot & upper cantilevered 90-deg wing
    z0 = 2.98
    apex = (mx - 0.15, my + 0.10, z0 + 3.20)
    feet = [
        (mx - 1.65, my - 1.00, z0),
        (mx + 1.75, my - 0.55, z0),
        (mx - 0.10, my + 1.85, z0),
    ]
    knees = [
        (mx - 1.15, my - 0.25, z0 + 1.75),
        (mx + 1.05, my - 0.95, z0 + 1.95),
        (mx + 0.35, my + 1.20, z0 + 1.85),
    ]
    rolls = [15.0, -35.0, 55.0]
    for foot, knee, roll in zip(feet, knees, rolls):
        b.add_beam(foot, knee, 0.48, 0.15, "Metal_78442a", roll_deg=roll)
        b.add_beam(knee, apex, 0.44, 0.15, "Metal_78442a", roll_deg=roll + 90.0)

    # Upper cantilevered 90-degree geometric crown (~4.8 m above plaza deck)
    top1 = (mx + 0.95, my + 0.50, z0 + 4.40)
    top2 = (mx - 0.65, my + 1.15, z0 + 4.80)
    top3 = (mx - 0.95, my - 0.40, z0 + 4.05)
    b.add_beam(apex, top1, 0.48, 0.14, "Metal_78442a", roll_deg=0.0)
    b.add_beam(top1, top2, 0.48, 0.14, "Metal_78442a", roll_deg=90.0)
    b.add_beam(top2, top3, 0.40, 0.14, "Metal_78442a", roll_deg=0.0)

    return b.finalize_object("ParqueLaJulia", collection)
