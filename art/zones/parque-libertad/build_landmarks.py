"""Landmark builders (Level A) for Parque de la Libertad (Pereira 2050).

1. Iglesia Nuestra Señora de la Valvanera (`bld_osm_w1571643720`, 1935 Art Decó, exterior only).
2. Estación Megabús Libertad CL 13-K8 (`bld_osm_r7736584`).

Both models are built in metric local space with front facade facing Blender -Y (glTF +Z)
and normalized via `normalize_pivot=True` (`centered X/Z at 0.000 m, min.y = 0.000 m`)
for `loadBundledBuildingModel` + `landmarkPlacement(swapFootprintAxes=True)`.
"""

from __future__ import annotations

import math
import os
import sys

import bpy

LA_REBECA_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "la-rebeca"))
PARQUE_LIB_DIR = os.path.dirname(os.path.abspath(__file__))
for p in (LA_REBECA_DIR, PARQUE_LIB_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

from build_park import register_extra_materials  # noqa: E402
from geometry_utils import LaRebecaMeshBuilder  # noqa: E402


def build_iglesia_la_valvanera(collection: bpy.types.Collection) -> bpy.types.Object:
    """Exterior Art Decó church model matched to OSM way 1571643720 (9.95 m x 54.4 m)."""
    register_extra_materials()
    b = LaRebecaMeshBuilder()

    nave_w = 9.95
    nave_l = 44.0
    # Center nave slightly south so north apse reaches y = +27.2 and south facade sits at y = -27.2
    nave_cy = -5.2
    y_front = nave_cy - nave_l * 0.5  # -27.2
    y_chancel = nave_cy + nave_l * 0.5  # +16.8
    wall_h = 11.8
    ridge_h = 14.5

    # 1. Foundation plinth & south entrance steps
    b.add_box((0.0, nave_cy, 0.20), (nave_w + 0.16, nave_l + 0.16, 0.40), "Stone_8b857b")
    for idx in range(3):
        step_w = 5.4 + (2 - idx) * 0.5
        b.add_box(
            (0.0, y_front - 0.55 + idx * 0.30, 0.08 + idx * 0.12),
            (step_w, 0.40, 0.14),
            "Stone_c6bfb2",
        )

    # 2. Main nave body + north chancel & faceted apse
    b.add_box((0.0, nave_cy, 0.40 + (wall_h - 0.40) * 0.5), (nave_w, nave_l, wall_h - 0.40), "Plaster_f4f0e6")
    # Chancel block connecting nave to rounded north apse
    b.add_box((0.0, y_chancel + 3.2, wall_h * 0.5), (8.6, 6.4, wall_h), "Plaster_f4f0e6")
    # Faceted apse ending near y = +27.1
    b.add_cylinder((0.0, y_chancel + 6.4, wall_h * 0.5), 4.15, 4.15, wall_h, 8, "Plaster_f4f0e6", smooth=False)
    b.add_cylinder((0.0, y_chancel + 6.4, wall_h + 0.9), 4.25, 0.25, 1.8, 8, "RoofTile_a84c34", smooth=False)

    # 3. Pitched clay-tile nave roof (two angled slabs meeting at ridge)
    half_span = nave_w * 0.5 + 0.22
    rise = ridge_h - wall_h
    slope_len = math.hypot(half_span, rise)
    pitch_deg = math.degrees(math.atan2(rise, half_span))
    for sign in (-1.0, 1.0):
        b.add_box(
            (sign * half_span * 0.5, nave_cy + 1.8, wall_h + rise * 0.5),
            (slope_len, nave_l + 4.0, 0.24),
            "RoofTile_a84c34",
            rot_deg=(0.0, sign * pitch_deg, 0.0),
        )
    # Side eaves cornice bands
    for sign in (-1.0, 1.0):
        b.add_box((sign * (nave_w * 0.5 + 0.06), nave_cy + 1.5, wall_h - 0.14), (0.28, nave_l + 3.8, 0.32), "Concrete_e4dfd5")

    # 4. East & West side wall Art Decó pilasters and clerestory stained-glass bays
    bay_ys = [-18.5, -11.5, -4.5, +2.5, +9.5, +15.5]
    for by in bay_ys:
        for sign in (-1.0, 1.0):
            # Vertical pilaster rib
            b.add_box((sign * (nave_w * 0.5 + 0.08), by - 3.2, wall_h * 0.5), (0.24, 0.48, wall_h - 0.4), "Concrete_e4dfd5")
            # Tall clerestory window
            b.add_box((sign * (nave_w * 0.5 + 0.05), by, 7.2), (0.14, 1.65, 4.4), "Metal_3b4249")
            b.add_box((sign * (nave_w * 0.5 + 0.08), by, 7.2), (0.10, 1.35, 4.0), "GlassStained_5886a8")

    # 5. Transitional Art Decó South Facade (y = y_front = -27.2, facing -Y / glTF +Z)
    # Stepped frontispiece parapet
    b.add_box((0.0, y_front - 0.14, 6.2), (nave_w + 0.12, 0.42, 12.4), "Plaster_efeae0")
    b.add_box((0.0, y_front - 0.16, 12.6), (7.6, 0.48, 0.85), "Concrete_e4dfd5")
    # 4 stepped vertical Art Decó pilasters framing 3 portals
    for px, pw, ph in [(-4.45, 0.72, 12.2), (-2.15, 0.62, 13.0), (+2.15, 0.62, 13.0), (+4.45, 0.72, 12.2)]:
        b.add_box((px, y_front - 0.34, ph * 0.5), (pw, 0.38, ph), "Concrete_e4dfd5")

    # Central main entrance portal + 2 flanking doors (door leaf clearly proud of surround to avoid z-fighting)
    b.add_box((0.0, y_front - 0.34, 2.55), (2.75, 0.34, 4.30), "Concrete_d8d4cc")
    b.add_box((0.0, y_front - 0.47, 2.35), (2.15, 0.18, 3.85), "Wood_8b5e3c")
    for sx in (-3.30, +3.30):
        b.add_box((sx, y_front - 0.30, 1.95), (1.36, 0.26, 3.10), "Concrete_d8d4cc")
        b.add_box((sx, y_front - 0.40, 1.85), (1.02, 0.14, 2.75), "Wood_8b5e3c")
        # Upper flank lancet windows
        b.add_box((sx, y_front - 0.32, 7.6), (0.86, 0.16, 3.4), "Metal_3b4249")
        b.add_box((sx, y_front - 0.36, 7.6), (0.64, 0.10, 3.1), "GlassStained_5886a8")

    # Central Art Decó stained-glass rose/geometric window above portal
    b.add_box((0.0, y_front - 0.36, 7.8), (2.30, 0.24, 3.80), "Concrete_e4dfd5")
    b.add_box((0.0, y_front - 0.42, 7.8), (1.85, 0.12, 3.30), "GlassStained_5886a8")

    # 6. Central Bell Tower (stepped Art Decó silhouette rising to 27.2 m)
    ty = y_front + 2.1
    # Lower tower shaft (z = 12.2 .. 18.4)
    b.add_box((0.0, ty, 15.3), (4.45, 4.45, 6.2), "Plaster_f4f0e6")
    for cx in (-2.0, +2.0):
        for cy in (-2.0, +2.0):
            b.add_box((cx, ty + cy, 15.3), (0.58, 0.58, 6.4), "Concrete_e4dfd5")
    # Parish clock medallion on south tower face
    b.add_cylinder((0.0, ty - 2.26, 16.4), 0.72, 0.72, 0.18, 12, "Stone_c6bfb2", rot_deg=(90.0, 0.0, 0.0))
    b.add_cylinder((0.0, ty - 2.34, 16.4), 0.56, 0.56, 0.10, 12, "Plaster_efeae0", rot_deg=(90.0, 0.0, 0.0))

    # Belfry stage with vertical louvered openings (z = 18.4 .. 22.8)
    b.add_box((0.0, ty, 20.6), (3.70, 3.70, 4.4), "Plaster_efeae0")
    b.add_box((0.0, ty, 18.5), (4.65, 4.65, 0.34), "Concrete_e4dfd5")
    for ox in (-0.90, 0.0, +0.90):
        b.add_box((ox, ty - 1.88, 20.6), (0.48, 0.14, 2.9), "Metal_3b4249")
        b.add_box((ox, ty + 1.88, 20.6), (0.48, 0.14, 2.9), "Metal_3b4249")
    for oy in (-0.90, 0.0, +0.90):
        b.add_box((-1.88, ty + oy, 20.6), (0.14, 0.48, 2.9), "Metal_3b4249")
        b.add_box((+1.88, ty + oy, 20.6), (0.14, 0.48, 2.9), "Metal_3b4249")

    # Stepped Art Decó lantern & pyramidal cap (z = 22.8 .. 25.6)
    b.add_box((0.0, ty, 23.0), (3.95, 3.95, 0.40), "Concrete_e4dfd5")
    b.add_box((0.0, ty, 24.0), (2.40, 2.40, 1.80), "Plaster_f4f0e6")
    b.add_cylinder((0.0, ty, 25.4), 1.65, 0.25, 1.40, 4, "Concrete_e4dfd5", smooth=False, rot_deg=(0.0, 0.0, 45.0))

    # Crowning cross (z = 26.0 .. 27.6)
    b.add_box((0.0, ty, 26.75), (0.20, 0.20, 1.55), "Bronze_8c6b3f")
    b.add_box((0.0, ty, 27.05), (0.95, 0.18, 0.18), "Bronze_8c6b3f")

    return b.finalize_object("IglesiaLaValvanera", collection)


def build_estacion_libertad(collection: bpy.types.Collection) -> bpy.types.Object:
    """Estación Megabús Libertad CL 13-K8 matched to OSM relation 7736584 (5.4 m x 25.4 m)."""
    register_extra_materials()
    b = LaRebecaMeshBuilder()

    plat_w = 5.40
    plat_l = 25.40
    plat_h = 0.86
    canopy_h = 4.25

    # 1. Elevated concrete boarding platform + yellow tactile edge strips
    b.add_box((0.0, 0.0, plat_h * 0.5), (plat_w, plat_l, plat_h), "Concrete_b5b0a6")
    b.add_box((0.0, 0.0, plat_h + 0.02), (plat_w - 0.16, plat_l - 0.16, 0.04), "Sidewalk_cfc9be")
    b.add_box((+plat_w * 0.5 - 0.28, 0.0, plat_h + 0.05), (0.32, plat_l - 0.60, 0.03), "Marking_e8b41c")
    # South pedestrian access ramp extension inside footprint
    b.add_box((0.0, -plat_l * 0.5 + 1.5, plat_h * 0.42), (2.6, 2.8, plat_h * 0.84), "Concrete_d8d4cc")

    # 2. Structural steel portal columns along the platform
    for py in (-10.5, -5.25, 0.0, +5.25, +10.5):
        for sx in (-1.95, +1.65):
            b.add_box((sx, py, plat_h + (canopy_h - plat_h) * 0.5), (0.22, 0.22, canopy_h - plat_h), "Metal_3b4249")
        # Cross truss beam
        b.add_box((0.0, py, canopy_h - 0.18), (plat_w + 0.4, 0.24, 0.24), "Metal_3b4249")

    # 3. Tempered glass windscreens & west guardrail facing park
    b.add_box((-plat_w * 0.5 + 0.14, 0.0, plat_h + 0.65), (0.08, plat_l - 3.6, 1.25), "GlassRail_9db3ba")
    for py in (-8.0, -2.5, +3.0, +8.5):
        b.add_box((+plat_w * 0.5 - 0.20, py, plat_h + 1.05), (0.08, 3.2, 1.95), "GlassRail_9db3ba")

    # 4. Cantilevered canopy roof + Megabús header fascia
    b.add_box((+0.15, 0.0, canopy_h + 0.08), (plat_w + 0.95, plat_l + 0.40, 0.18), "Roof_6e7278")
    b.add_box((-plat_w * 0.5 - 0.30, 0.0, canopy_h - 0.02), (0.14, plat_l + 0.40, 0.42), "Paint_1b5ca8")
    b.add_box((+plat_w * 0.5 + 0.60, 0.0, canopy_h - 0.02), (0.14, plat_l + 0.40, 0.42), "Paint_1b5ca8")
    # Illuminated station sign band facing Parque de la Libertad (-X)
    b.add_box((-plat_w * 0.5 - 0.38, 0.0, canopy_h - 0.02), (0.06, 7.5, 0.30), "Emissive_fff2d6")

    return b.finalize_object("EstacionLibertad", collection)
