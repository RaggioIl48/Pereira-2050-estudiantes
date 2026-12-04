"""Builds the Centro Cultural Lucy Tejada GLB and Blend source (bld_osm_w483566195).

Run from the worktree root:
  blender --background --factory-startup --python-exit-code 1 --python art/zones/ciudad-victoria/build_lucy_tejada.py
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

BUILDING_ID = "bld_osm_w483566195"
OUT_GLB = os.path.join(ROOT, "public", "models", "zones", "ciudad-victoria", "lucy-tejada.glb")
OUT_BLEND = os.path.join(HERE, "blend", "lucy-tejada.blend")
TEXTURES_ROOT = os.path.join(ROOT, "public", "textures")


def build_lucy_tejada(col: bpy.types.Collection) -> tuple[bpy.types.Object, dict]:
    b = VictoriaMeshBuilder()

    plaster = "Plaster_efeae0"
    concrete = "Concrete_e4dfd5"
    concrete_mid = "Concrete_b5b0a6"
    stone = "Stone_8b857b"
    glass = "Glass_2c3e4c"
    glass_lit = "GlassLit_f4dc9e"
    glass_sky = "Glass_4c7b92"
    metal = "Metal_6b737b"
    metal_light = "Metal_aeb6bd"
    roof_terra = "RoofTile_963e34"
    mural_colors = ("Paint_e3a622", "Paint_d95632", "Paint_2e6ea6", "Paint_4d8b55")

    # Footprint oriented at -7 deg: X = 68.4 m (East-West), Y = 48.2 m (North-South), H = 24.0 m
    # Blender -Y -> glTF +Z (South, Plaza Civica / Carrera 10)
    # Blender +Y -> glTF -Z (North, Museo Lucy Tejada / Plazoleta Norte)
    hx = 34.2
    hy = 24.1

    # 1. Ground plinth & solid core structural mass (Z: 0.0 -> 20.6 m)
    b.add_bounds(-hx, hx, -hy + 0.6, hy - 0.6, 0.0, 0.75, stone)
    # Interior core set back behind south & north glazed curtain walls
    b.add_bounds(-15.5, 31.4, -18.5, 17.5, 0.75, 20.4, concrete_mid)
    # West service/gallery core behind monumental staircase void
    b.add_bounds(-31.2, -15.5, -10.5, 17.5, 0.75, 20.4, concrete_mid)

    # 2. Iconic White Perimeter Portal Frame on South Plaza Front (y: -24.1 -> -19.0)
    # West massive frame pier (Calle 17 corner)
    b.add_bounds(-hx, -30.8, -hy, 20.5, 0.0, 23.8, plaster)
    # East massive frame pier (Calle 16 corner)
    b.add_bounds(31.2, hx, -hy, 20.5, 0.0, 23.8, plaster)
    # Monumental upper south portal lintel spanning full 68.4 m width
    b.add_bounds(-hx, hx, -hy, -18.2, 21.3, 24.0, plaster)
    # East & West upper parapet return walls enclosing recessed terracotta roof
    b.add_bounds(-hx, -31.2, -18.2, 20.5, 20.4, 23.8, plaster)
    b.add_bounds(31.2, hx, -18.2, 20.5, 20.4, 23.8, plaster)

    # 3. West monumental recessed stair void + cantilevered white upper box (Calle 17 corner)
    # Grand stairs rising from Carrera 10 (-Y) into the cultural terrace
    b.add_staircase_y(-29.8, -17.2, -23.6, -11.8, 0.4, 6.2, 16, concrete, solid_base_z=0.0)
    b.add_bounds(-30.8, -16.8, -12.0, -10.2, 0.0, 6.2, concrete)
    # Flanking stair cheeks & handrail bars
    b.add_bounds(-30.6, -29.9, -23.5, -11.5, 0.4, 6.8, plaster)
    b.add_bounds(-17.2, -16.5, -23.5, -11.5, 0.4, 6.8, plaster)
    # Projecting white cantilevered box suspended in the upper west portal bay (photo hallmark!)
    b.add_bounds(-31.0, -18.4, -23.4, -10.5, 14.4, 21.3, plaster)
    b.add_bounds(-30.0, -19.2, -23.45, -23.1, 16.0, 19.8, glass)

    # 4. South Plaza Front Bays (x: -16.5 -> +31.2): Salon de la Ciudadania + Curtain Wall
    # Ground floor podium & 4 deep glazed entry bays with slim cantilevered entry canopy
    b.add_bounds(-16.5, 31.2, -21.8, -18.5, 0.75, 5.4, plaster)
    b.add_bounds(-15.5, 30.2, -22.8, -21.5, 4.45, 4.82, metal_light)
    for idx in range(4):
        gx = -10.5 + idx * 11.4
        b.add_bounds(gx - 4.4, gx + 4.4, -22.05, -21.6, 0.75, 4.45, glass)
        b.add_bounds(gx - 2.2, gx + 2.2, -22.12, -21.90, 0.75, 3.6, glass_lit)
        for mx in (-2.2, 0.0, 2.2):
            b.add_bounds(gx + mx - 0.08, gx + mx + 0.08, -22.16, -21.65, 0.75, 4.45, metal_light)
    # Recessed horizontal dark Level 2 shadow ribbon
    b.add_bounds(-16.5, 31.2, -21.6, -18.5, 5.4, 9.8, glass)
    b.add_bounds(-16.5, 31.2, -22.5, -21.2, 9.8, 10.7, plaster)
    # Monumental reflective glass curtain wall (Levels 3-4) + horizontal mullions & clerestory
    b.add_bounds(-16.5, 31.2, -21.8, -18.5, 10.7, 21.3, glass)
    for mz in (12.8, 15.0, 17.2, 19.3):
        b.add_bounds(-16.5, 31.2, -22.15, -21.5, mz - 0.14, mz + 0.14, metal_light)
    for mx in range(-14, 32, 6):
        b.add_bounds(mx - 0.12, mx + 0.12, -22.05, -21.6, 10.7, 21.3, metal)

    # 5. Abstract geometric tribute mural strip on west portal pier & Calle 17 corner (brand/IP-free)
    # Adds vibrant color identity inspired by Lucy Tejada murals without copyrighted photos
    b.add_bounds(-33.9, -31.1, -24.18, -23.85, 6.2, 14.2, plaster)
    for row in range(4):
        for col_i in range(2):
            cx0 = -33.7 + col_i * 1.25
            cz0 = 6.6 + row * 1.85
            mat_c = mural_colors[(row + col_i) % len(mural_colors)]
            b.add_bounds(cx0, cx0 + 1.1, -24.24, -24.05, cz0, cz0 + 1.65, mat_c)

    # 6. West Facade (Calle 17, x: -34.2) with rhythmic horizontal ribbon windows & cantilevered gallery
    b.add_bounds(-34.28, -33.95, -16.0, 12.0, 11.0, 19.5, plaster)
    for wz in (4.2, 8.8, 13.4, 17.2):
        b.add_bounds(-34.35, -33.85, -14.0, 14.0, wz - 0.75, wz + 0.75, glass)
        b.add_bounds(-34.38, -33.85, -14.0, 14.0, wz + 0.75, wz + 1.0, metal_light)

    # 7. East Facade (Calle 16, x: +34.2) clean architectural articulation
    for wz in (5.0, 10.8, 16.2):
        b.add_bounds(33.9, 34.32, -16.0, 16.0, wz - 1.1, wz + 1.1, glass)
        b.add_bounds(33.9, 34.40, -16.2, 16.2, wz + 1.1, wz + 1.4, metal)

    # 8. Iconic North Museum Front (y ~ +24.1): Sloped Cantilever, Slanted Curtain Wall & Exporampa
    # Ground museum lobby podium & thin white entrance canopy
    b.add_bounds(-30.5, 22.0, 17.5, 21.6, 0.0, 4.4, plaster)
    b.add_bounds(-22.0, 12.0, 21.4, 21.8, 0.75, 4.1, glass)
    b.add_bounds(-18.0, 6.0, 21.5, 21.9, 0.75, 3.6, glass_lit)
    # Cantilevered slender entrance canopy
    b.add_bounds(-23.5, 11.5, 21.5, 24.1, 4.15, 4.55, metal_light)
    # Exterior diagonal concrete staircase climbing to 1st-floor terrace landing (photo hallmark!)
    b.add_staircase_x(19.6, 22.8, 22.5, 11.5, 0.0, 4.4, 14, concrete, solid_base_z=0.0)
    b.add_bounds(11.5, 23.2, 22.6, 23.0, 0.0, 4.9, plaster)

    # Diagonal Exporampa structural beams behind the north slanted glass wall
    for rz0, rz1, rx0, rx1 in ((4.8, 10.2, -26.0, 24.0), (10.4, 15.8, 24.0, -26.0)):
        b.add_tube((rx0, 18.6, rz0), (rx1, 18.6, rz1), 0.35, 0.35, 6, concrete, smooth=False)

    # Slanted dark reflective glass curtain wall sloping outward as it rises
    b.add_sloped_extrusion_x(
        [(19.0, 4.4), (21.6, 16.6), (21.0, 16.6), (18.4, 4.4)],
        -29.5,
        29.5,
        glass,
    )
    # Horizontal mullion ribs along slanted north glass
    for i in range(1, 5):
        t = i / 5.0
        my = 19.0 + t * 2.6
        mz = 4.4 + t * 12.2
        b.add_bounds(-29.6, 29.6, my - 0.12, my + 0.30, mz - 0.12, mz + 0.12, metal_light)

    # Monumental cantilevered sloping white concrete visor crowning the North Museum front
    b.add_sloped_extrusion_x(
        [(17.5, 16.6), (21.4, 16.6), (24.1, 23.8), (18.2, 23.8)],
        -32.5,
        32.5,
        plaster,
    )
    # Side angled cheek walls framing the north visor
    b.add_sloped_extrusion_x(
        [(17.5, 4.4), (22.0, 4.4), (24.1, 23.8), (17.5, 23.8)],
        -34.2,
        -30.8,
        plaster,
    )
    b.add_sloped_extrusion_x(
        [(17.5, 4.4), (22.0, 4.4), (24.1, 23.8), (17.5, 23.8)],
        30.8,
        34.2,
        plaster,
    )

    # 9. Aerial Signature: Terracotta Corrugated Metal Roof & Longitudinal Clerestory Monitor
    # Recessed roof deck surrounded by crisp white parapet
    b.add_bounds(-31.2, 31.2, -18.2, 18.2, 20.2, 20.8, roof_terra)
    # Subtle corrugated roof ridges reading clearly from aerial camera
    for rx in range(-28, 30, 4):
        b.add_bounds(rx - 0.35, rx + 0.35, -17.5, 17.5, 20.8, 21.15, roof_terra)
    # Central auditorium/atrium clerestory skylight monitor
    b.add_bounds(-24.0, 22.0, -5.5, 5.5, 20.8, 22.4, plaster)
    b.add_bounds(-23.2, 21.2, -4.6, 4.6, 22.4, 23.3, glass_sky)
    b.add_bounds(-24.4, 22.4, -6.0, 6.0, 23.3, 23.75, metal_light)

    mesh_obj = b.finalize_object("CentroCulturalLucyTejada", col)
    mesh_obj["buildingId"] = BUILDING_ID
    stats = export_glb_and_blend(mesh_obj, OUT_GLB, OUT_BLEND, TEXTURES_ROOT)
    return mesh_obj, stats


def main() -> None:
    col = reset_metric_scene()
    _, stats = build_lucy_tejada(col)
    print("LUCY_TEJADA", json.dumps(stats))


if __name__ == "__main__":
    main()
