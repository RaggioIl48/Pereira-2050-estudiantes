"""Builds the Plaza Civica Ciudad Victoria public-space GLB and Blend source (area_osm_r6038771).

Does NOT duplicate trees, luminaires, benches, or street furniture already delivered by Antigravity
in `public/models/urban-elements/*.glb` and `public/models/props/street-props.glb`. Those elements
are referenced and positioned externally via `manifest.json`.

Run from the worktree root:
  blender --background --factory-startup --python-exit-code 1 --python art/zones/ciudad-victoria/build_plaza_ciudad_victoria.py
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

from geometry_utils import (  # noqa: E402
    VictoriaMeshBuilder,
    export_glb_and_blend,
    make_empty_node,
    reset_metric_scene,
)

AREA_ID = "area_osm_r6038771"
OUT_GLB = os.path.join(ROOT, "public", "models", "zones", "ciudad-victoria", "plaza-civica-ciudad-victoria.glb")
OUT_BLEND = os.path.join(HERE, "blend", "plaza-civica-ciudad-victoria.blend")
TEXTURES_ROOT = os.path.join(ROOT, "public", "textures")


def _add_node(
    name: str,
    builder: VictoriaMeshBuilder,
    col: bpy.types.Collection,
    parent: bpy.types.Object,
) -> bpy.types.Object:
    return builder.finalize_object(name, col, parent=parent)


def build_plaza_ciudad_victoria(col: bpy.types.Collection) -> tuple[bpy.types.Object, dict]:
    root = make_empty_node("plaza-civica-ciudad-victoria", col)
    root["areaId"] = AREA_ID

    concrete_light = "Concrete_d8d4cc"
    concrete_mid = "Concrete_b5b0a6"
    concrete_dark = "Concrete_8b867d"
    concrete_shadow = "Concrete_3a3d42"
    stone_light = "Stone_c6bfb2"
    stone_water_bed = "Stone_4a6270"
    curb = "Curb_c8c2b8"
    brick = "Brick_a65d3f"
    paving_north = "Paving_b8927d"
    paving_south = "Paving_a8988d"
    sidewalk = "Sidewalk_b7b0a4"
    water = "Glass_3b789c"
    grass = "Grass_4e7538"
    metal_mid = "Metal_6b737b"
    metal_dark = "Metal_3a424a"
    emissive = "Emissive_fff2d6"
    flag_yellow = "Flag_f2c61f"
    flag_blue = "Flag_184ca3"
    flag_red = "Flag_c62828"
    flag_green = "Flag_1c7a43"

    # Centered inside area_osm_r6038771 (rot = -7 deg) leaving >= 1.5 m clearance from curbs:
    # Blender X: 77.6 m (-38.8 .. +38.8, Calle 17 west -> Calle 16 east)
    # Blender Y: 122.0 m (-61.0 .. +61.0, South Av. Ferrocarril -> North Carrera 10)
    # Blender Z: 0.00 -> 2.48 m (Lower Esplanade), 4.25 m (Upper Terrace), 15.8 m (Light Masts)
    hx = 38.8
    hy = 61.0
    z_low = 2.48
    z_high = 4.25

    # 1. Retaining plinth & underground parking garage entry on Calle 17 side (west -X)
    b_plinth = VictoriaMeshBuilder()
    # Solid lower base under south esplanade
    b_plinth.add_bounds(-hx, hx, -hy, 4.0, 0.0, z_low - 0.10, concrete_mid)
    # Taller retaining plinth under upper north terrace (with stepped outer border)
    b_plinth.add_bounds(-hx, hx, 4.0, hy, 0.0, z_high - 0.12, concrete_mid)
    # Architectural concrete retaining wall ribs along Calle 17 (-X) & Calle 16 (+X)
    for rx in (-hx, hx - 0.7):
        b_plinth.add_bounds(rx, rx + 0.7, -hy, hy, 0.0, z_low + 0.08, concrete_dark)
    # Underground parking portal cut in the west retaining wall (Carrera 10 / Calle 17 corner, seen in photos!)
    b_plinth.add_bounds(-hx - 0.05, -hx + 1.2, 18.0, 29.0, 0.0, 3.25, concrete_shadow)
    b_plinth.add_bounds(-hx - 0.12, -hx + 0.9, 17.4, 29.6, 3.25, 3.75, concrete_light)
    # North & South pedestrian perimeter curbs
    b_plinth.add_bounds(-hx, hx, hy - 0.65, hy, 0.0, z_high + 0.04, curb)
    b_plinth.add_bounds(-hx, hx, -hy, -hy + 0.65, 0.0, z_low + 0.04, curb)
    _add_node("plaza_base_retaining_plinth", b_plinth, col, root)

    # 2. Upper North Civic Terrace (y: +8.5 -> +60.35): Warm terracotta-pink paving + concrete grid bands
    b_north = VictoriaMeshBuilder()
    b_north.add_bounds(-hx + 0.7, hx - 0.7, 8.5, hy - 0.65, z_high - 0.12, z_high, paving_north)
    # Crisp light-concrete geometric grid bands seen in aerial & street photos
    for gx in (-28.0, -14.0, 0.0, 14.0, 28.0):
        b_north.add_bounds(gx - 0.38, gx + 0.38, 8.5, hy - 0.65, z_high - 0.04, z_high + 0.025, concrete_light)
    for gy in (16.0, 26.0, 36.0, 46.0, 56.0):
        b_north.add_bounds(-hx + 0.7, hx - 0.7, gy - 0.38, gy + 0.38, z_high - 0.04, z_high + 0.025, concrete_light)
    # North sidewalk promenade along Carrera 10 facing Estacion Megabus & Lucy Tejada
    b_north.add_bounds(-hx + 0.7, hx - 0.7, 51.0, hy - 0.65, z_high - 0.03, z_high + 0.03, sidewalk)
    _add_node("plaza_paving_upper_terrace", b_north, col, root)

    # 3. Lower South Events Esplanade (y: -60.35 -> +1.0): Stone-taupe paving + stepped entry aprons
    b_south = VictoriaMeshBuilder()
    b_south.add_bounds(-hx + 0.7, hx - 0.7, -hy + 0.65, 1.0, z_low - 0.10, z_low, paving_south)
    # Geometric concrete paving bands across the open concert/festival floor
    for gx in (-28.0, -14.0, 0.0, 14.0, 28.0):
        b_south.add_bounds(gx - 0.35, gx + 0.35, -hy + 0.65, 1.0, z_low - 0.04, z_low + 0.025, concrete_light)
    for gy in (-50.0, -38.0, -26.0, -14.0, -4.0):
        b_south.add_bounds(-hx + 0.7, hx - 0.7, gy - 0.35, gy + 0.35, z_low - 0.04, z_low + 0.025, concrete_light)
    # Central circular civic medallion inlaid at (-2, -26)
    b_south.add_bounds(-12.0, 12.0, -34.0, -18.0, z_low - 0.02, z_low + 0.02, sidewalk)
    # South-west & South-east broad pedestrian entrance stairways connecting to Calle 17 & Av. Ferrocarril
    b_south.add_staircase_y(-16.0, 16.0, -hy, -hy + 4.5, 1.2, z_low, 6, concrete_light, solid_base_z=0.0)
    b_south.add_staircase_x(-44.0, -22.0, -hx, -hx + 4.0, 1.2, z_low, 6, concrete_light, solid_base_z=0.0)
    b_south.add_staircase_x(-44.0, -22.0, hx, hx - 4.0, 1.2, z_low, 6, concrete_light, solid_base_z=0.0)
    _add_node("plaza_paving_lower_esplanade", b_south, col, root)

    # 4. Iconic Monumental Linear Amphitheater Gradas (y: +1.0 -> +8.5, 10 steps across full width)
    b_gradas = VictoriaMeshBuilder()
    b_gradas.add_staircase_y(-31.5, 32.5, 1.0, 8.5, z_low, z_high, 10, concrete_light, solid_base_z=0.0)
    # Subtle tread-edge contrast strips & central metallic handrail dividers (photo hallmark!)
    for i in range(1, 10):
        sy = 1.0 + i * (7.5 / 10.0)
        sz = z_low + i * ((z_high - z_low) / 10.0)
        b_gradas.add_bounds(-31.5, 32.5, sy - 0.05, sy + 0.04, sz - 0.03, sz + 0.015, concrete_dark)
    for hx_rail in (-16.0, 0.0, 16.0):
        b_gradas.add_tube((hx_rail, 1.2, z_low + 0.90), (hx_rail, 8.4, z_high + 0.90), 0.045, 0.045, 6, metal_mid)
        for t in (0.0, 0.35, 0.70, 1.0):
            py = 1.2 + t * 7.2
            pz = z_low + t * (z_high - z_low)
            b_gradas.add_tube((hx_rail, py, pz), (hx_rail, py, pz + 0.90), 0.04, 0.04, 6, metal_dark)
    # Flanking accessible concrete cheek walls & lateral ramps
    b_gradas.add_bounds(-38.1, -31.5, 1.0, 8.5, 0.0, z_high + 0.30, concrete_mid)
    b_gradas.add_bounds(32.5, 38.1, 1.0, 8.5, 0.0, z_high + 0.30, concrete_mid)
    _add_node("plaza_gradas_anfiteatro", b_gradas, col, root)

    # 5. Bioclimatic Shallow Reflective Mirror Pool (Espejo de Agua) on North-East Upper Terrace
    b_water = VictoriaMeshBuilder()
    wx0, wx1 = 15.0, 29.5
    wy0, wy1 = 21.0, 44.0
    # Four perimeter stone coping curbs framing an open recessed water basin (never burying the water!)
    b_water.add_bounds(wx0 - 0.85, wx1 + 0.85, wy0 - 0.85, wy0, z_high, z_high + 0.32, stone_light)
    b_water.add_bounds(wx0 - 0.85, wx1 + 0.85, wy1, wy1 + 0.85, z_high, z_high + 0.32, stone_light)
    b_water.add_bounds(wx0 - 0.85, wx0, wy0, wy1, z_high, z_high + 0.32, stone_light)
    b_water.add_bounds(wx1, wx1 + 0.85, wy0, wy1, z_high, z_high + 0.32, stone_light)
    b_water.add_bounds(wx0, wx1, wy0, wy1, z_high + 0.02, z_high + 0.14, stone_water_bed)
    b_water.add_bounds(wx0 + 0.05, wx1 - 0.05, wy0 + 0.05, wy1 - 0.05, z_high + 0.14, z_high + 0.28, water)
    # Two stone weir divider walkways across the shallow mirror pool
    for wy_rib in (28.5, 36.5):
        b_water.add_bounds(wx0, wx1, wy_rib - 0.35, wy_rib + 0.35, z_high + 0.14, z_high + 0.33, stone_light)
    _add_node("plaza_espejo_agua", b_water, col, root)

    # 6. Stepped Green Slope Planters (Taludes Calle 17) & Square Terracotta-Rimmed Palm Alcorques
    b_planters = VictoriaMeshBuilder()
    # West Calle 17 sloped lawn planters (visible in lucy_tejada_pd.jpg foreground!)
    b_planters.add_bounds(-38.0, -32.2, 14.0, 49.0, z_high - 0.10, z_high + 0.55, concrete_light)
    b_planters.add_bounds(-37.4, -32.8, 14.6, 48.4, z_high + 0.52, z_high + 0.72, grass)
    # Terraced bench-wall steps along the grass planter
    b_planters.add_bounds(-32.4, -31.3, 16.0, 47.0, z_high, z_high + 0.48, concrete_mid)
    # 6 Square brick-curbed palm alcorques along Carrera 10 North Promenade (y = +54.5 m)
    for ax in (-25.0, -15.0, -5.0, 5.0, 15.0, 25.0):
        b_planters.add_bounds(ax - 1.45, ax + 1.45, 53.05, 55.95, z_high, z_high + 0.24, brick)
        b_planters.add_bounds(ax - 1.15, ax + 1.15, 53.35, 55.65, z_high + 0.18, z_high + 0.28, grass)
    # 4 Corner planter beds framing the Lower Esplanade perimeter
    for ax, ay in ((-31.0, -14.0), (31.0, -14.0), (-31.0, -48.0), (31.0, -48.0)):
        b_planters.add_bounds(ax - 2.2, ax + 2.2, ay - 2.2, ay + 2.2, z_low, z_low + 0.32, brick)
        b_planters.add_bounds(ax - 1.85, ax + 1.85, ay - 1.85, ay + 1.85, z_low + 0.24, z_low + 0.36, grass)
    _add_node("plaza_jardineras_talud", b_planters, col, root)

    # 7. Six Ceremonial Flagpoles on Upper North-West Terrace (y = +47.5 m)
    b_flags = VictoriaMeshBuilder()
    b_flags.add_bounds(-24.0, 2.0, 46.2, 48.6, z_high, z_high + 0.28, stone_light)
    flag_configs = [
        (-21.0, (flag_yellow, flag_blue, flag_red)),     # Colombia
        (-16.4, (flag_yellow, flag_red, flag_yellow)),   # Pereira
        (-11.8, (flag_green, flag_green, flag_green)),   # Risaralda
        (-7.2, (flag_yellow, flag_blue, flag_red)),      # Colombia
        (-2.6, (flag_yellow, flag_red, flag_yellow)),    # Pereira
        (1.0, (flag_green, flag_green, flag_green)),     # Risaralda
    ]
    for fx, bands in flag_configs:
        pole_top = z_high + 10.6
        b_flags.add_tube((fx, 47.4, z_high + 0.28), (fx, 47.4, pole_top), 0.11, 0.06, 8, metal_mid)
        # Waving 3-band stylized flag facing south-east
        band_h = 0.50
        for bi, bmat in enumerate(bands):
            z_top = pole_top - 0.15 - bi * band_h
            b_flags.add_bounds(fx + 0.08, fx + 2.45, 47.34, 47.46, z_top - band_h, z_top, bmat)
    _add_node("plaza_astas_banderas", b_flags, col, root)

    # 8. Two Iconic High Civic Floodlight Mast Towers (15.8 m tall with top basket cages)
    b_towers = VictoriaMeshBuilder()
    tower_specs = (
        (-27.5, 11.5, z_high),   # West upper terrace edge (seen in lucy_tejada_pd & ciudad_victoria_lucy)
        (27.5, -28.0, z_low),   # East lower esplanade (seen in ciudad_victoria_plaza)
    )
    for tx, ty, tz_base in tower_specs:
        top_z = 15.8
        # Concrete octagonal pedestal collar + tapered dark steel mast
        b_towers.add_bounds(tx - 0.55, tx + 0.55, ty - 0.55, ty + 0.55, tz_base, tz_base + 0.70, concrete_dark)
        b_towers.add_tube((tx, ty, tz_base + 0.70), (tx, ty, top_z - 1.3), 0.24, 0.14, 8, metal_dark)
        # Signature rectangular steel maintenance basket & floodlight frame at top
        cz0, cz1 = top_z - 1.3, top_z - 0.25
        bw = 1.15
        for dx in (-bw, bw):
            for dy in (-bw, bw):
                b_towers.add_tube((tx + dx, ty + dy, cz0), (tx + dx, ty + dy, cz1), 0.04, 0.04, 6, metal_mid)
        for rz in (cz0, cz1):
            b_towers.add_bounds(tx - bw, tx + bw, ty - bw, ty - bw + 0.08, rz - 0.04, rz + 0.04, metal_mid)
            b_towers.add_bounds(tx - bw, tx + bw, ty + bw - 0.08, ty + bw, rz - 0.04, rz + 0.04, metal_mid)
            b_towers.add_bounds(tx - bw, tx - bw + 0.08, ty - bw, ty + bw, rz - 0.04, rz + 0.04, metal_mid)
            b_towers.add_bounds(tx + bw - 0.08, tx + bw, ty - bw, ty + bw, rz - 0.04, rz + 0.04, metal_mid)
        # Lightning finial & 4 LED floodlight pods
        b_towers.add_tube((tx, ty, cz1), (tx, ty, top_z + 0.5), 0.03, 0.015, 6, metal_mid)
        for fx_off in (-0.65, 0.65):
            for fy_off in (-0.65, 0.65):
                b_towers.add_bounds(
                    tx + fx_off - 0.20,
                    tx + fx_off + 0.20,
                    ty + fy_off - 0.20,
                    ty + fy_off + 0.20,
                    cz0 - 0.25,
                    cz0 + 0.05,
                    emissive,
                )
    _add_node("plaza_torres_iluminacion", b_towers, col, root)

    stats = export_glb_and_blend(root, OUT_GLB, OUT_BLEND, TEXTURES_ROOT)
    return root, stats


def main() -> None:
    col = reset_metric_scene()
    _, stats = build_plaza_ciudad_victoria(col)
    print("PLAZA_CIUDAD_VICTORIA", json.dumps(stats))


if __name__ == "__main__":
    main()
