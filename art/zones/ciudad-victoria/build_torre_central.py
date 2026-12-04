"""Builds the Edificio Torre Central P.H. GLB and Blend source (bld_osm_w483566203).

Run from the worktree root:
  blender --background --factory-startup --python-exit-code 1 --python art/zones/ciudad-victoria/build_torre_central.py
"""

from __future__ import annotations

import json
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

from geometry_utils import VictoriaMeshBuilder, export_glb_and_blend, reset_metric_scene  # noqa: E402

BUILDING_ID = "bld_osm_w483566203"
OUT_GLB = os.path.join(ROOT, "public", "models", "zones", "ciudad-victoria", "torre-central.glb")
OUT_BLEND = os.path.join(HERE, "blend", "torre-central.blend")
TEXTURES_ROOT = os.path.join(ROOT, "public", "textures")


def build_torre_central(col: bpy.types.Collection) -> tuple[bpy.types.Object, dict]:
    b = VictoriaMeshBuilder()

    brick = "Brick_8e4e34"
    plaster = "Plaster_eceae4"
    concrete = "Concrete_d8d4cc"
    stone = "Stone_8b857b"
    glass_teal = "Glass_235260"
    glass_sky = "Glass_4c7b92"
    glass_lit = "GlassLit_f4dc9e"
    paint_blue = "Paint_23579e"
    paint_white = "Paint_ece8e0"
    metal = "Metal_6b737b"
    metal_light = "Metal_aeb6bd"
    roof = "Roof_7a7e82"

    # Oriented at -7 deg inside bld_osm_w483566203 (64.6 m E-W x 39.2 m N-S):
    # Blender +X -> East (facing Calle 17 & Plaza Civica over bld_osm_w483566202!)
    # Blender +Y -> North (facing Carrera 10)
    # Blender -Y -> South (toward Victoria Plaza)
    hx = 32.3
    hy = 19.6

    # 1. Three-story L-shaped commercial & institutional podium matching exact OSM footprint notch
    # Main east-west & south mass (z: 0.0 -> 10.6 m)
    podium_pts = [
        (-hx, -hy),
        (hx, -hy),
        (hx, hy),
        (-19.2, hy),
        (-19.2, 3.6),
        (-hx, 3.6),
    ]
    b.add_extruded_polygon(podium_pts, 0.0, 0.7, stone)
    b.add_extruded_polygon(podium_pts, 0.7, 10.6, plaster)
    # Podium flat roof + signature royal-blue fascia band seen along Carrera 10
    b.add_extruded_polygon(podium_pts, 10.6, 11.35, paint_blue)
    b.add_extruded_polygon(podium_pts, 11.35, 11.6, roof)

    # Ground-floor glazed retail arcade & horizontal floor bands along Carrera 10 (+Y) and East (+X)
    b.add_bounds(-17.8, hx - 1.2, hy - 0.15, hy + 0.18, 0.9, 3.8, glass_teal)
    b.add_bounds(-12.0, 26.0, hy - 0.1, hy + 0.22, 0.9, 3.3, glass_lit)
    for fz in (3.9, 7.2):
        b.add_bounds(-19.3, hx + 0.2, hy - 0.2, hy + 0.25, fz - 0.25, fz + 0.25, concrete)
        b.add_bounds(-17.5, hx - 1.4, hy - 0.12, hy + 0.16, fz + 0.4, fz + 2.6, glass_teal)
    # South podium facade windows (facing interior block / Calle 17 side)
    for fz in (1.2, 4.6, 7.8):
        b.add_bounds(-30.0, 30.0, -hy - 0.18, -hy + 0.15, fz, fz + 2.1, glass_teal)

    # 2. Iconic 10-Story Corporate Tower rising on the Eastern Half (x: +5.5 -> +32.0, y: -13.5 -> +16.5)
    # Total building height ~36.5 m (3 podium floors + 7 tower floors + penthouse/masts)
    tx0, tx1 = 5.5, 32.0
    ty0, ty1 = -13.5, 13.5
    tz0, tz1 = 11.35, 33.8

    # Tower brick structural shell & flanking piers (warm terracotta brick hallmark)
    b.add_bounds(tx0, tx1, ty0, ty1, tz0, tz1, brick)
    # Terracotta top crown above the white frame
    b.add_bounds(tx0 - 0.1, tx1 + 0.25, ty0 - 0.2, ty1 + 0.2, 30.8, 34.0, brick)

    # Recessed East Main Facade (+X, facing Plaza Ciudad Victoria & Calle 17 — photo hero view!)
    # Outer brick side piers framing the white inner frame
    b.add_bounds(tx1 - 0.4, tx1 + 0.28, ty0 - 0.15, ty0 + 2.6, tz0, 31.0, brick)
    b.add_bounds(tx1 - 0.4, tx1 + 0.28, ty1 - 2.6, ty1 + 0.15, tz0, 31.0, brick)

    # Crisp White Inner Frame (jambs + top frieze header below the brick lintel)
    b.add_bounds(tx1 - 0.2, tx1 + 0.34, ty0 + 2.55, ty0 + 4.15, tz0, 30.85, plaster)
    b.add_bounds(tx1 - 0.2, tx1 + 0.34, ty1 - 4.15, ty1 - 2.55, tz0, 30.85, plaster)
    b.add_bounds(tx1 - 0.2, tx1 + 0.36, ty0 + 2.55, ty1 - 2.55, 28.0, 30.85, plaster)
    # Clean institutional accent bar on white top frieze (brand-free, evokes signage strip)
    b.add_bounds(tx1 + 0.32, tx1 + 0.42, -5.6, 5.6, 29.0, 29.75, paint_blue)
    b.add_bounds(tx1 + 0.32, tx1 + 0.42, -7.2, -6.0, 28.95, 29.85, metal)

    # Three signature vertical teal-glass curtain wall bays separated by 2 crisp white pilasters!
    bay_centers = (-5.7, 0.0, 5.7)
    for bc in bay_centers:
        b.add_bounds(tx1 - 0.1, tx1 + 0.22, bc - 2.45, bc + 2.45, tz0 + 0.2, 28.05, glass_teal)
    for px in (-2.85, 2.85):
        b.add_bounds(tx1 - 0.15, tx1 + 0.34, px - 0.45, px + 0.45, tz0, 28.1, plaster)

    # Horizontal spandrel floor mullions across the 3 glass bays (floors 4 to 10)
    for floor_i in range(7):
        sz = tz0 + 2.3 + floor_i * 2.35
        if sz < 27.6:
            b.add_bounds(tx1 + 0.15, tx1 + 0.30, -8.3, 8.3, sz - 0.12, sz + 0.12, metal_light)

    # Subtle diagonal internal stair flights visible inside central glass bay (photo detail!)
    for floor_i in range(6):
        z_a = tz0 + 1.0 + floor_i * 2.4
        b.add_tube((tx1 + 0.23, -1.6, z_a), (tx1 + 0.23, 1.6, z_a + 1.8), 0.10, 0.10, 4, metal_light, smooth=False)

    # 3. Stepped Turquoise Curtain-Wall Wing on Carrera 10 North Side (y: +13.5 -> +17.5)
    # Visible at top right of tower in real aerial photo!
    b.add_bounds(11.5, 29.5, 13.4, 17.5, tz0, 30.2, glass_sky)
    for sz in range(14, 30, 3):
        b.add_bounds(11.3, 29.7, 13.4, 17.7, sz - 0.18, sz + 0.18, plaster)
    # Vertical corner frame in white concrete
    b.add_bounds(28.6, 29.8, 13.4, 17.7, tz0, 30.4, plaster)
    b.add_bounds(11.3, 12.6, 13.4, 17.7, tz0, 30.4, plaster)

    # 4. South & West Tower Facades (window bays with rhythmic brick mullions on terracotta wall)
    for wz in range(13, 30, 3):
        for wx in (8.5, 15.0, 21.5, 27.5):
            b.add_bounds(wx - 2.3, wx + 2.3, ty0 - 0.12, ty0 + 0.1, wz, wz + 1.55, glass_teal)
        for wy in (-8.5, -2.8, 2.8, 8.5):
            b.add_bounds(tx0 - 0.12, tx0 + 0.1, wy - 2.1, wy + 2.1, wz, wz + 1.55, glass_teal)

    # 5. Rooftop Parapet, Elevator Penthouse & Telecom Masts (Z: 34.0 -> 36.5 m)
    b.add_bounds(tx0 + 0.6, tx1 - 0.6, ty0 + 0.6, ty1 - 0.6, 33.9, 34.15, roof)
    b.add_bounds(12.0, 22.0, -5.5, 5.5, 34.0, 35.4, plaster)
    b.add_bounds(24.0, 29.0, -3.5, 3.5, 34.0, 34.9, metal)
    for ay in (-9.5, 9.5):
        b.add_tube((29.5, ay, 34.0), (29.5, ay, 36.5), 0.14, 0.08, 6, metal_light, smooth=True)

    mesh_obj = b.finalize_object("TorreCentralPH", col)
    mesh_obj["buildingId"] = BUILDING_ID
    stats = export_glb_and_blend(mesh_obj, OUT_GLB, OUT_BLEND, TEXTURES_ROOT)
    return mesh_obj, stats


def main() -> None:
    col = reset_metric_scene()
    _, stats = build_torre_central(col)
    print("TORRE_CENTRAL", json.dumps(stats))


if __name__ == "__main__":
    main()
