"""Builds the Centro Comercial Victoria Plaza GLB and Blend source (bld_osm_w511379937, brand-free).

Run from the worktree root:
  blender --background --factory-startup --python-exit-code 1 --python art/zones/ciudad-victoria/build_centro_comercial_victoria.py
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

BUILDING_ID = "bld_osm_w511379937"
OUT_GLB = os.path.join(ROOT, "public", "models", "zones", "ciudad-victoria", "centro-comercial-victoria.glb")
OUT_BLEND = os.path.join(HERE, "blend", "centro-comercial-victoria.blend")
TEXTURES_ROOT = os.path.join(ROOT, "public", "textures")


def build_centro_comercial_victoria(col: bpy.types.Collection) -> tuple[bpy.types.Object, dict]:
    b = VictoriaMeshBuilder()

    plaster = "Plaster_f0efe9"
    concrete = "Concrete_e4dfd5"
    stone = "Stone_8b857b"
    glass = "Glass_2f4654"
    glass_vault = "Glass_4c7b92"
    glass_lit = "GlassLit_f4dc9e"
    paint_blue = "Paint_1d5fb8"
    paint_red = "Paint_c4262c"
    metal = "Metal_6b737b"
    metal_light = "Metal_aeb6bd"
    roof = "Roof_7a7e82"

    # Placed at rotationDeg=+83:
    # Blender +X -> North (Carrera 10 / Torre Central side)
    # Blender -X -> South (Calle 18 side)
    # Blender -Y -> glTF +Z -> East (Calle 17 & Plaza Civica main front!)
    # Blender +Y -> glTF -Z -> West (Carrera 12 back)
    hx = 34.5  # 69.0 m N-S
    hy = 34.25  # 68.5 m E-W

    # 1. Grey stone ground plinth & permeable entry steps along Plaza / Calle 17 (-Y)
    b.add_bounds(-hx, hx, -hy + 0.6, hy, 0.0, 0.7, stone)
    b.add_staircase_y(-20.0, 26.0, -hy, -hy + 2.4, 0.0, 0.7, 3, stone, solid_base_z=0.0)

    # 2. Ground commercial podium (Level 1, z: 0.7 -> 5.0 m)
    b.add_bounds(-hx + 0.5, hx - 0.5, -hy + 1.8, hy - 0.5, 0.7, 5.0, concrete)
    # Recessed glazed entry atrium & lit storefronts facing Plaza Civica (-Y)
    b.add_bounds(-21.0, 25.0, -hy + 1.55, -hy + 2.1, 0.85, 4.7, glass)
    for gx in (-12.0, 2.0, 16.0):
        b.add_bounds(gx - 4.2, gx + 4.2, -hy + 1.45, -hy + 1.85, 0.85, 4.1, glass_lit)
    # Cobalt-blue entrance marquee canopy projecting toward Calle 17 (-Y)
    b.add_bounds(-12.0, 26.0, -hy + 0.25, -hy + 2.2, 4.6, 5.1, paint_blue)
    b.add_bounds(-12.2, 26.2, -hy + 0.15, -hy + 0.5, 4.55, 5.18, metal_light)

    # 3. Main Luminous White 5-Level Mall Body (Levels 2-4, z: 5.0 -> 15.6 m)
    b.add_bounds(-hx + 0.5, hx - 0.5, -hy + 1.2, hy - 0.5, 5.0, 15.6, plaster)
    # Articulated North-East corner tower block (strong anchor at Calle 17 & Carrera 11, +X/-Y)
    b.add_bounds(17.5, hx, -hy + 0.3, -10.0, 0.7, 19.0, plaster)
    # Signature Crimson-Red upper architectural accent panel (brand-free, matching real photo!)
    b.add_bounds(19.2, 32.8, -hy + 0.10, -hy + 0.45, 11.4, 15.2, paint_red)
    b.add_bounds(19.0, 33.0, -hy + 0.06, -hy + 0.40, 15.2, 15.65, plaster)
    # Corner glazed curtain bay on NE anchor with crisp white mullions
    b.add_bounds(20.0, 32.0, -hy + 0.22, -hy + 0.55, 5.4, 10.6, glass)
    for mx in (23.0, 26.0, 29.0):
        b.add_bounds(mx - 0.22, mx + 0.22, -hy + 0.08, -hy + 0.55, 5.4, 10.6, plaster)
    b.add_bounds(20.0, 32.0, -hy + 0.08, -hy + 0.55, 7.85, 8.20, plaster)
    b.add_bounds(hx - 0.18, hx + 0.12, -hy + 2.5, -13.0, 5.4, 14.8, glass)

    # South-East articulated wing (-X/-Y)
    b.add_bounds(-hx, -19.5, -hy + 0.5, -12.0, 0.7, 17.8, plaster)
    for gz in (5.8, 9.2, 12.6):
        b.add_bounds(-32.2, -21.2, -hy + 0.35, -hy + 0.65, gz, gz + 2.3, glass)
        b.add_bounds(-32.8, -20.8, -hy + 0.05, -hy + 0.65, gz + 2.3, gz + 2.55, metal_light)

    # Continuous horizontal glass gallery bands & white balcony spandrels along center East front (-Y)
    for gz in (6.0, 9.6, 13.0):
        b.add_bounds(-18.5, 17.0, -hy + 1.0, -hy + 1.4, gz, gz + 2.4, glass)
        b.add_bounds(-19.0, 17.5, -hy + 0.65, -hy + 1.4, gz + 2.4, gz + 3.0, plaster)
        b.add_bounds(-19.0, 17.5, -hy + 0.55, -hy + 0.85, gz + 2.4, gz + 2.65, metal_light)
    # Vertical structural columns dividing the central mall promenade
    for vx in (-14.0, -4.5, 5.0, 14.5):
        b.add_bounds(vx - 0.55, vx + 0.55, -hy + 0.75, -hy + 1.45, 5.0, 16.0, plaster)

    # 4. Level 5 Stepped Terrace / Entertainment & Cinema Volume (z: 15.6 -> 19.0 m)
    b.add_bounds(-30.5, 29.5, -29.5, 29.5, 15.6, 18.8, plaster)
    b.add_bounds(-24.0, 22.0, -29.65, -29.3, 16.0, 18.2, glass)
    # Cobalt-blue curved eaves / signature upper cornice canopies visible from Plaza Civica!
    b.add_bounds(-22.0, 22.0, -33.2, -29.2, 16.2, 17.2, paint_blue)
    b.add_barrel_vault((0.0, -31.2), 4.8, 36.0, 16.5, 1.35, 0.28, 8, paint_blue, along_axis="X", smooth=True)
    b.add_bounds(-33.8, 33.8, -hy + 0.45, -hy + 1.15, 15.4, 16.25, paint_blue)

    # 5. Aerial Hallmark: Curved Translucent Central Atrium Barrel-Vault Skylight (z: 18.8 -> 22.8 m)
    b.add_bounds(-30.2, 29.2, -29.2, 29.2, 18.8, 19.1, roof)
    # Parapet ring framing the white roof terrace
    b.add_bounds(-30.5, 29.5, -29.5, -28.8, 19.0, 19.7, plaster)
    b.add_bounds(-30.5, 29.5, 28.8, 29.5, 19.0, 19.7, plaster)
    b.add_bounds(-30.5, -29.8, -29.5, 29.5, 19.0, 19.7, plaster)
    b.add_bounds(28.8, 29.5, -29.5, 29.5, 19.0, 19.7, plaster)
    # Vaulted glass skylight running North-South (along X) or East-West — real photo shows vault arch parallel to front!
    # In photo Ciudad Victoria.JPG, the curved barrel vault ridge runs parallel to Plaza Civica front (North-South = Blender X)!
    b.add_bounds(-25.0, 24.0, -10.5, 10.5, 19.0, 19.65, metal)
    b.add_barrel_vault((-0.5, 0.0), 19.2, 48.0, 19.5, 3.1, 0.25, 12, glass_vault, along_axis="X", smooth=True)
    # Crisp structural white/silver arch ribs over the glass vault
    for rx in (-22.0, -14.5, -7.0, 0.5, 8.0, 15.5, 23.0):
        b.add_barrel_vault((rx, 0.0), 19.6, 0.55, 19.45, 3.22, 0.24, 12, metal_light, along_axis="X", smooth=True)

    # 6. Side & Rear Articulation (North +X, South -X, West +Y)
    for wz in (5.8, 10.2, 14.0):
        b.add_bounds(-24.0, 24.0, hy - 0.65, hy - 0.35, wz, wz + 2.0, glass)
        b.add_bounds(-24.0, 24.0, hy - 0.65, hy - 0.15, wz + 2.0, wz + 2.3, metal)
    for wy in (-20.0, -8.0, 4.0, 16.0):
        for side in (-1, 1):
            b.add_bounds(side * (hx - 0.7), side * (hx - 0.4), wy - 4.0, wy + 4.0, 6.0, 14.0, glass)
            b.add_bounds(side * (hx - 0.8), side * (hx - 0.2), wy + 4.2, wy + 5.2, 0.7, 17.5, concrete)

    mesh_obj = b.finalize_object("CentroComercialVictoriaPlaza", col)
    mesh_obj["buildingId"] = BUILDING_ID
    stats = export_glb_and_blend(mesh_obj, OUT_GLB, OUT_BLEND, TEXTURES_ROOT)
    return mesh_obj, stats


def main() -> None:
    col = reset_metric_scene()
    _, stats = build_centro_comercial_victoria(col)
    print("CENTRO_COMERCIAL_VICTORIA", json.dumps(stats))


if __name__ == "__main__":
    main()
