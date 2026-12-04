"""Builder for Parque Fundadores / Monumento a los Fundadores ('El Prometeo') — Avenida Circunvalar.

Georeferenced to OSM way 554568378 (`area_osm_w554568378`, 490.5 m2) and monument node 5286390413.
World anchor (bbox center): X=553.745, Z=661.655 (lowerTerraceM=3.80 m).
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

WORLD_POLY_W554568378: list[tuple[float, float]] = [
    (542.82, 650.32),
    (539.48, 671.50),
    (567.27, 672.99),
    (568.01, 657.83),
]
ANCHOR_XZ: tuple[float, float] = (553.745, 661.655)
MONUMENT_WORLD_XZ: tuple[float, float] = (544.76, 660.63)
LOWER_TERRACE_M = 3.80


def build_parque_fundadores(collection: bpy.types.Collection) -> bpy.types.Object:
    b = CircunvalarMeshBuilder()

    # Exact OSM polygon converted to Blender XY (-Y = world +Z), inset 0.45 m for street/building clearance
    outer_xy = ensure_ccw(world_xz_to_blender_xy(WORLD_POLY_W554568378, ANCHOR_XZ))
    plaza_xy = inset_polygon(outer_xy, 0.45)
    inner_xy = inset_polygon(plaza_xy, 1.05)

    # 1. Solid retaining plinth (z 0.0 -> 3.30 m) + dark basalt coping curb so no corner floats on W->E slope
    b.add_polygon_prism(plaza_xy, 0.0, 3.30, "Concrete_8b867d")
    b.add_polygon_prism(inner_xy, 3.30, 3.42, "Paving_b8aea0")
    b.add_polygon_ring(plaza_xy, 0.48, 3.30, 3.60, "Stone_5f5a52")

    # 2. Stepped eastern upper terrace (absorbs the steep climb toward X=568 where terrain reaches +6.77 m)
    east_terrace = [
        (3.4, -9.2),
        (12.2, -9.6),
        (12.8, 2.8),
        (3.4, 7.6),
    ]
    b.add_polygon_prism(east_terrace, 3.30, 4.45, "Concrete_b5b0a6")
    b.add_polygon_prism(inset_polygon(east_terrace, 0.45), 4.45, 4.55, "Paving_c47b63")
    # Steps rising W->E between main esplanade (3.42 m) and eastern terrace (4.55 m)
    b.add_staircase_x(-4.6, 2.8, 1.5, 3.5, 3.40, 4.55, 6, "Stone_c6bfb2", solid_base_z=3.30)

    # 3. Western approach terrace & stairs facing Avenida Circunvalar / Carrera 13
    mx, my = world_xz_to_blender_xy([MONUMENT_WORLD_XZ], ANCHOR_XZ)[0]
    west_steps_poly = [
        (-13.2, -8.5),
        (-10.0, -8.6),
        (-9.6, 8.2),
        (-12.6, 8.8),
    ]
    b.add_polygon_prism(west_steps_poly, 0.0, 2.15, "Concrete_b5b0a6")
    b.add_staircase_x(-5.4, 5.2, -13.0, -9.6, 2.15, 3.42, 6, "Stone_c6bfb2", solid_base_z=1.90)

    # 4. Planters & long stone/wood benches framing the plaza
    # North planter along Circunvalar edge
    b.add_bounds(-5.5, 4.5, 6.2, 8.1, 3.42, 4.00, "Stone_8b857b", rot_deg=(0.0, 0.0, -14.0))
    b.add_bounds(-5.2, 4.2, 6.45, 7.85, 3.95, 4.12, "Grass_4e7538", rot_deg=(0.0, 0.0, -14.0))
    # South seating edge
    b.add_bounds(-5.2, 3.2, -8.2, -6.9, 3.42, 3.92, "Concrete_d8d4cc")
    b.add_bounds(-4.9, 2.9, -8.1, -7.0, 3.92, 4.00, "Wood_8b5e3c")
    # Decorative paving bands radiating from Prometeo
    b.add_bounds(mx + 2.8, 1.8, my - 1.1, my + 1.1, 3.41, 3.46, "Paving_c47b63")

    # 5. Monumento a los Fundadores ('El Prometeo', Rodrigo Arenas Betancourt 1965) at exact OSM node
    # Circular stepped stone plinth
    b.add_cylinder((mx, my, 3.65), 3.35, 3.15, 0.48, 20, "Stone_5f5a52", smooth=False)
    b.add_cylinder((mx, my, 4.10), 2.55, 2.40, 0.44, 20, "Stone_8b857b", smooth=False)
    b.add_cylinder((mx, my, 4.62), 1.45, 1.25, 0.62, 16, "Concrete_b5b0a6", smooth=False)

    # Sweeping parabolic concrete wing/arch framing the bronze Prometeo figure (reaches ~11.8 m total local Z = ~8.4 m above deck)
    wing_spine = []
    wing_hw = []
    wing_ht = []
    for i in range(11):
        t = i / 10.0
        ang = math.radians(-20.0 + 132.0 * t)
        wx = mx + 1.85 - 2.35 * math.cos(ang) + 0.9 * t
        wy = my + 0.55 * math.sin(t * math.pi)
        wz = 4.65 + 7.25 * math.sin(t * math.pi * 0.58)
        wing_spine.append((wx, wy, wz))
        wing_hw.append(0.72 - 0.36 * t)
        wing_ht.append(0.30 - 0.14 * t)
    b.add_swept_ribbon(wing_spine, wing_hw, wing_ht, "Concrete_e4dfd5", smooth=True)

    # Secondary counter-rib bracing the concrete arch
    rib2 = [
        (mx + 1.45, my - 0.85, 4.65),
        (mx + 0.95, my - 0.45, 7.10),
        (mx + 0.15, my + 0.05, 9.20),
    ]
    b.add_swept_ribbon(rib2, [0.42, 0.32, 0.20], [0.22, 0.18, 0.14], "Concrete_d8d4cc", smooth=True)

    # Stylized expressive bronze Prometheus figure lunging forward & upward with torch
    # Legs striding
    b.add_tube((mx - 0.45, my - 0.45, 4.88), (mx - 0.10, my - 0.15, 6.20), 0.24, 0.20, 8, "Bronze_4b3d2e")
    b.add_tube((mx + 0.55, my + 0.35, 4.88), (mx + 0.05, my + 0.05, 6.25), 0.24, 0.20, 8, "Bronze_4b3d2e")
    # Dynamic arched torso & shoulders
    b.add_tube((mx - 0.02, my - 0.05, 6.10), (mx - 0.35, my + 0.18, 7.85), 0.30, 0.42, 10, "Bronze_4b3d2e")
    # Head tilted skyward
    b.add_cylinder((mx - 0.48, my + 0.24, 8.20), 0.26, 0.20, 0.50, 10, "Bronze_4b3d2e")
    # Back-swept wing/cloak bronze relief
    b.add_tube((mx - 0.18, my + 0.08, 7.15), (mx + 0.85, my + 0.42, 8.55), 0.26, 0.12, 8, "Bronze_4b3d2e")
    # Raised arm holding the Promethean flame/torch
    b.add_tube((mx - 0.38, my + 0.25, 7.65), (mx - 0.95, my + 0.58, 9.25), 0.17, 0.12, 8, "Bronze_4b3d2e")
    b.add_cylinder((mx - 1.00, my + 0.62, 9.48), 0.10, 0.22, 0.46, 8, "Bronze_4b3d2e")
    # Flame finial
    b.add_cylinder((mx - 1.02, my + 0.64, 9.96), 0.22, 0.04, 0.56, 8, "Paint_d97a26")
    b.add_cylinder((mx - 1.02, my + 0.64, 9.88), 0.12, 0.03, 0.34, 8, "Emissive_fff2d6")

    # 6. Two low accent bollard lights flanking the monument plaza
    for lx, ly in [(mx + 2.6, my + 2.4), (mx + 2.6, my - 2.4)]:
        b.add_cylinder((lx, ly, 3.85), 0.14, 0.12, 0.85, 8, "Metal_3b4249", smooth=False)
        b.add_cylinder((lx, ly, 4.30), 0.11, 0.11, 0.14, 8, "Emissive_fff2d6", smooth=False)

    return b.finalize_object("ParqueFundadoresPrometeo", collection)
