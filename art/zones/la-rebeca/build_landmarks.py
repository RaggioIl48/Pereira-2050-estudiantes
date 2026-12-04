"""Landmark building builders for the Parque La Rebeca & Clínica Comfamiliar sector (Pereira 2050).

Builds 3 editable ZoneLandmark buildings using exact OSM footprints from `world.json`
so `normalize_hierarchy_pivot(root)` yields `min.y == 0.0` and exact target Box3 footprints:
- `clinica-comfamiliar.glb` (`bld_osm_w184332174`): 85.29 x 33.50 x 89.60 m
- `urgencias-comfamiliar.glb` (`bld_osm_w1321968722`): 15.39 x 10.20 x 16.50 m
- `la-rebeca-mall-plaza.glb` (`bld_osm_w1125209970`): 25.54 x 19.00 x 27.76 m
"""

from __future__ import annotations

import math

import bmesh
import bpy
from mathutils import Matrix

from geometry_utils import (
    LaRebecaMeshBuilder,
    ensure_ccw,
    inset_polygon,
    world_xz_to_blender_xy,
)


def _rotate_pt(u: float, v: float, angle_deg: float) -> tuple[float, float]:
    rad = math.radians(angle_deg)
    c, s = math.cos(rad), math.sin(rad)
    return (u * c - v * s, u * s + v * c)


def _add_rotated_bounds(
    b: LaRebecaMeshBuilder,
    u0: float,
    u1: float,
    v0: float,
    v1: float,
    z0: float,
    z1: float,
    mat_name: str,
    yaw_deg: float,
) -> None:
    lu = (u0 + u1) * 0.5
    lv = (v0 + v1) * 0.5
    rx, ry = _rotate_pt(lu, lv, yaw_deg)
    b.add_box(
        (rx, ry, (z0 + z1) * 0.5),
        (abs(u1 - u0), abs(v1 - v0), abs(z1 - z0)),
        mat_name,
        rot_deg=(0.0, 0.0, yaw_deg),
    )


def _add_inset_prism(
    b: LaRebecaMeshBuilder,
    outer_pts: list[tuple[float, float]],
    inset_m: float,
    z0: float,
    z1: float,
    mat_name: str,
) -> None:
    inner = inset_polygon(ensure_ccw(outer_pts), inset_m)
    b.add_polygon_prism(inner, z0, z1, mat_name)


# ---------------------------------------------------------------------------
# 1. Clínica Comfamiliar — bld_osm_w184332174 (bbox 85.29 x 89.60 m)
# ---------------------------------------------------------------------------
CLINICA_FOOTPRINT_WORLD: list[tuple[float, float]] = [
    (1548.76, 817.66),
    (1497.51, 892.10),
    (1519.54, 907.26),
    (1551.39, 860.98),
    (1555.50, 863.81),
    (1548.86, 873.47),
    (1561.16, 881.93),
    (1582.80, 850.51),
    (1570.92, 842.34),
    (1560.06, 858.10),
    (1555.03, 854.65),
    (1570.29, 832.48),
]
CLINICA_CENTER_XZ: tuple[float, float] = (1540.155, 862.46)


def build_clinica_comfamiliar(collection: bpy.types.Collection) -> bpy.types.Object:
    b = LaRebecaMeshBuilder()
    fp_bl = ensure_ccw(world_xz_to_blender_xy(CLINICA_FOOTPRINT_WORLD, CLINICA_CENTER_XZ))

    # Main NW spine orientation: yaw = 55.45 deg (+u = NE, +v = NW street front, -v = SE slope)
    yaw = 55.45

    # 1. Hillside substructure / basement podium (z = 0.00 .. 14.48 m)
    # Exact 12-vertex base slab guarantees exact 85.29 x 89.60 m footprint AABB
    # ModelBuilding places min.y at 28.343 m, so z = 14.48 m sits flush at 42.82 m NW street grade!
    b.add_polygon_prism(fp_bl, 0.0, 2.40, "Concrete_6f6c66")
    _add_inset_prism(b, fp_bl, 0.25, 2.40, 8.20, "Concrete_6f6c66")
    _add_inset_prism(b, fp_bl, 0.12, 7.90, 8.35, "Concrete_d8d4cc")
    _add_inset_prism(b, fp_bl, 0.25, 8.35, 14.12, "Brick_7d3c28")
    # Street-grade transition slab at z = 14.12 .. 14.48 m (meets NW street grade 42.82 m)
    _add_inset_prism(b, fp_bl, 0.08, 14.12, 14.48, "Concrete_d8d4cc")

    # Recessed garage / service louver bays on lower SE slope (visible from SE canyon & parking)
    for u in (-36.0, -24.0, -12.0):
        _add_rotated_bounds(b, u - 4.2, u + 4.2, -8.35, -7.85, 2.6, 7.2, "Metal_3b4249", yaw)
    for u in (4.0, 15.0, 26.0):
        _add_rotated_bounds(b, u - 4.0, u + 4.0, -28.25, -27.75, 2.6, 7.2, "Metal_3b4249", yaw)
    # Structural dark brick basement pilasters on NW & SE wings
    for u in range(-44, 41, 12):
        _add_rotated_bounds(b, u - 0.55, u + 0.55, 17.85, 18.25, 2.4, 14.12, "Brick_7d3c28", yaw)

    # 2. Upper Clinical Tower (z = 14.48 .. 29.78 m -> 5 institutional clinical floors @ 3.06 m)
    # Recessed clinical core & alternating tinted/lit ribbon glazing
    for lvl in range(5):
        z_bot = 14.48 + lvl * 3.06
        z_top = z_bot + 3.06
        # Recessed glass band
        _add_inset_prism(b, fp_bl, 0.52, z_bot + 0.80, z_top - 0.42, "Glass_263a4a")
        # Illuminated clinical ward bays on NW and SE wings
        if lvl in (0, 1, 2, 3):
            for u in (-34.0, -18.0, 2.0, 20.0, 32.0):
                _add_rotated_bounds(b, u - 3.6, u + 3.6, 17.55, 17.85, z_bot + 0.88, z_top - 0.46, "GlassLit_d8ecff", yaw)
        # Signature Clínica Comfamiliar exposed terracotta brick spandrel apron
        _add_inset_prism(b, fp_bl, 0.28, z_bot, z_bot + 0.86, "Brick_9e4f36")
        # Comfamiliar institutional blue horizontal band & slab fascia
        _add_inset_prism(b, fp_bl, 0.14, z_top - 0.44, z_top, "Paint_1b5ca8")

    # Terracotta brick vertical piers & Comfamiliar blue metal window mullions along NW & SE wings
    for u in range(-44, 41, 8):
        _add_rotated_bounds(b, u - 0.52, u + 0.52, 17.75, 18.22, 14.48, 29.78, "Brick_9e4f36", yaw)
        _add_rotated_bounds(b, u - 0.14, u + 0.14, 17.72, 18.02, 14.48, 29.40, "Metal_1d4e89", yaw)
    for u in range(-38, -5, 8):
        _add_rotated_bounds(b, u - 0.48, u + 0.48, -8.35, -7.85, 14.48, 29.78, "Brick_9e4f36", yaw)
    for u in range(-2, 34, 8):
        _add_rotated_bounds(b, u - 0.48, u + 0.48, -28.28, -27.78, 14.48, 29.78, "Brick_9e4f36", yaw)

    # Secondary blue window mullions every 4 m on NW main facade
    for u in range(-40, 39, 4):
        if u % 8 == 0:
            continue
        _add_rotated_bounds(b, u - 0.10, u + 0.10, 17.68, 17.96, 15.20, 29.40, "Metal_1d4e89", yaw)

    # 3. NW Main Clinical Entrance Portico & Accessible Ramp (facing Circunvalar / NW plaza, v ~ +18.2)
    # Recessed double-height glazed clinical lobby & cantilevered blue-and-glass canopy (strictly inside fp_bl AABB)
    _add_rotated_bounds(b, -8.0, 14.0, 16.50, 17.90, 14.48, 18.35, "GlassLit_d8ecff", yaw)
    _add_rotated_bounds(b, -8.5, 14.5, 16.80, 18.28, 18.00, 18.55, "Paint_1b5ca8", yaw)
    _add_rotated_bounds(b, -8.2, 14.2, 17.00, 18.20, 18.55, 18.72, "GlassRail_9db3ba", yaw)
    for pu in (-7.2, 0.0, 7.2, 13.4):
        _add_rotated_bounds(b, pu - 0.30, pu + 0.30, 17.85, 18.25, 14.48, 18.00, "Metal_1d4e89", yaw)
    # Entrance platform & gentle accessible ramp tucked along NW plinth
    _add_rotated_bounds(b, -9.5, 15.5, 17.30, 18.26, 14.12, 14.65, "Concrete_d8d4cc", yaw)

    # 4. Crowning Comfamiliar Blue Parapet & Rooftop Mechanical Penthouse (z = 29.78 .. 30.80 m)
    b.add_polygon_ring(inset_polygon(fp_bl, 0.14), 0.55, 29.78, 30.45, "Paint_1b5ca8")
    _add_inset_prism(b, fp_bl, 0.35, 29.72, 29.95, "Roof_6e7278")
    # Rooftop clinical HVAC & elevator penthouse centered on main spine
    _add_rotated_bounds(b, -12.0, 16.0, -3.0, 9.0, 29.95, 30.62, "Concrete_d8d4cc", yaw)
    _add_rotated_bounds(b, -12.2, 16.2, -3.2, 9.2, 30.62, 30.80, "Roof_6e7278", yaw)
    _add_rotated_bounds(b, -10.0, 14.0, -3.15, 9.15, 30.10, 30.55, "Metal_3b4249", yaw)

    return b.finalize_object("ClinicaComfamiliar", collection)


# ---------------------------------------------------------------------------
# 2. Urgencias Clínica Comfamiliar — bld_osm_w1321968722 (bbox 15.39 x 16.50 m)
# ---------------------------------------------------------------------------
URGENCIAS_FOOTPRINT_WORLD: list[tuple[float, float]] = [
    (1508.72, 875.81),
    (1499.24, 869.96),
    (1493.33, 879.71),
    (1501.39, 886.46),
]
URGENCIAS_CENTER_XZ: tuple[float, float] = (1501.025, 878.21)


def build_urgencias_comfamiliar(collection: bpy.types.Collection) -> bpy.types.Object:
    b = LaRebecaMeshBuilder()
    fp_bl = ensure_ccw(world_xz_to_blender_xy(URGENCIAS_FOOTPRINT_WORLD, URGENCIAS_CENTER_XZ))
    # Inset corner v2 (1493.33, 879.71) by >= 0.55 m inside pavilion so road_osm_184332175 stays clear
    pav_world = [
        (1508.72, 875.81),
        (1499.24, 869.96),
        (1494.10, 879.65),
        (1501.39, 886.46),
    ]
    pav_bl = ensure_ccw(world_xz_to_blender_xy(pav_world, URGENCIAS_CENTER_XZ))
    yaw = 58.78

    # 1. Concrete leveling plinth (z = 0.00 .. 3.09 m) covering 37.32..40.41 m slope
    b.add_polygon_prism(fp_bl, 0.0, 0.35, "Concrete_6f6c66")
    b.add_polygon_prism(pav_bl, 0.35, 2.75, "Concrete_6f6c66")
    _add_inset_prism(b, pav_bl, 0.12, 2.75, 3.09, "Stone_8b857b")

    # 2. Main Urgencias pavilion in terracotta brick + glazed triage bays (z = 3.09 .. 9.60 m)
    _add_inset_prism(b, pav_bl, 0.45, 3.09, 9.50, "GlassLit_d8ecff")
    _add_inset_prism(b, pav_bl, 0.30, 3.09, 4.30, "Brick_9e4f36")
    _add_inset_prism(b, pav_bl, 0.30, 7.35, 9.55, "Brick_9e4f36")

    # Corner brick piers & Comfamiliar blue mullions (inset past v2)
    for u in (-4.4, 0.0, 4.9):
        _add_rotated_bounds(b, u - 0.36, u + 0.36, 5.00, 5.45, 3.09, 9.55, "Brick_9e4f36", yaw)
        _add_rotated_bounds(b, u - 0.36, u + 0.36, -4.30, -3.85, 3.09, 9.55, "Brick_9e4f36", yaw)
    for u in (-2.2, 2.4):
        _add_rotated_bounds(b, u - 0.10, u + 0.10, 5.15, 5.38, 4.30, 7.35, "Metal_1d4e89", yaw)

    # 3. Cantilevered ambulance canopy facing access road (+v side, kept >= 0.50 m clear of v2 corner)
    _add_rotated_bounds(b, -4.0, 4.2, 3.80, 5.55, 6.45, 6.80, "Paint_1b5ca8", yaw)
    _add_rotated_bounds(b, -3.8, 4.0, 4.00, 5.48, 6.80, 6.92, "Metal_1d4e89", yaw)
    for u in (-3.2, 3.4):
        _add_rotated_bounds(b, u - 0.16, u + 0.16, 5.15, 5.48, 3.09, 6.45, "Metal_1d4e89", yaw)

    # 4. Comfamiliar blue upper fascia + 24h red/white emergency signage band & cross (z = 9.55 .. 10.65 m)
    b.add_polygon_ring(inset_polygon(pav_bl, 0.18), 0.38, 9.55, 10.55, "Paint_1b5ca8")
    # Illuminated 24h emergency band & red medical cross on NW (+v) face
    _add_rotated_bounds(b, -3.2, 3.2, 5.25, 5.54, 9.68, 10.38, "Emissive_fff2d6", yaw)
    _add_rotated_bounds(b, -0.55, 0.55, 5.30, 5.58, 9.76, 10.30, "Paint_c82828", yaw)
    _add_rotated_bounds(b, -0.20, 0.20, 5.32, 5.60, 9.64, 10.42, "Paint_c82828", yaw)
    # Cross on ambulance canopy edge
    _add_rotated_bounds(b, -1.5, 1.5, 5.40, 5.57, 6.48, 6.76, "Emissive_fff2d6", yaw)
    _add_rotated_bounds(b, -0.24, 0.24, 5.42, 5.59, 6.50, 6.74, "Paint_c82828", yaw)

    # Roof slab & compact HVAC screen (z = 10.35 .. 11.20 m)
    _add_inset_prism(b, pav_bl, 0.28, 10.35, 10.58, "Roof_6e7278")
    _add_rotated_bounds(b, -2.4, 2.4, -1.8, 1.8, 10.58, 11.20, "Roof_6e7278", yaw)

    return b.finalize_object("UrgenciasClinicaComfamiliar", collection)


# ---------------------------------------------------------------------------
# 3. La Rebeca Mall Plaza — bld_osm_w1125209970 (bbox 25.54 x 27.76 m)
# ---------------------------------------------------------------------------
MALL_FOOTPRINT_WORLD: list[tuple[float, float]] = [
    (1693.29, 664.09),
    (1716.70, 666.01),
    (1718.83, 640.17),
    (1695.42, 638.25),
]
MALL_CENTER_XZ: tuple[float, float] = (1706.06, 652.13)


def build_la_rebeca_mall_plaza(collection: bpy.types.Collection) -> bpy.types.Object:
    b = LaRebecaMeshBuilder()
    fp_bl = ensure_ccw(world_xz_to_blender_xy(MALL_FOOTPRINT_WORLD, MALL_CENTER_XZ))
    yaw = -4.69  # +u = East, -v = South (facing Av. Circunvalar), -u = West (corner plaza)

    # 1. Stone leveling plinth (z = 0.0 .. 1.0 m) guaranteeing exact 25.54 x 27.76 m AABB
    b.add_polygon_prism(fp_bl, 0.0, 1.0, "Stone_8b857b")

    # 2. Double-height commercial/gastronomic ground floor (z = 1.0 .. 6.2 m)
    _add_inset_prism(b, fp_bl, 0.90, 1.0, 6.1, "GlassLit_f4dc9e")
    _add_inset_prism(b, fp_bl, 1.15, 1.0, 6.1, "Concrete_e4dfd5")
    # Concrete structural columns around perimeter arcade
    for u in (-10.8, -5.4, 0.0, 5.4, 10.8):
        for sv in (-12.55, 12.55):
            _add_rotated_bounds(b, u - 0.34, u + 0.34, sv - 0.34, sv + 0.34, 1.0, 6.2, "Concrete_e4dfd5", yaw)
    for v in (-6.5, 0.0, 6.5):
        for su in (-11.35, 11.35):
            _add_rotated_bounds(b, su - 0.34, su + 0.34, v - 0.34, v + 0.34, 1.0, 6.2, "Concrete_e4dfd5", yaw)

    # Storefront dark steel mullions & transoms
    for u in (-8.1, -2.7, 2.7, 8.1):
        _add_rotated_bounds(b, u - 0.08, u + 0.08, -12.15, -11.98, 1.0, 6.0, "Metal_3b4249", yaw)
    _add_rotated_bounds(b, -10.8, 10.8, -12.15, -11.98, 3.9, 4.08, "Metal_3b4249", yaw)

    # Timber pergola & forest-green awnings on South (-v, Circunvalar) and West (-u) commercial fronts
    for u in (-8.1, -2.7, 2.7, 8.1):
        _add_rotated_bounds(b, u - 2.3, u + 2.3, -12.88, -11.85, 4.15, 4.45, "Awning_244c3c", yaw)
    # Timber pergola beams along South terrace arcade
    _add_rotated_bounds(b, -11.2, 11.2, -12.88, -12.70, 5.65, 5.95, "Wood_8b5e3c", yaw)
    for u in range(-10, 11, 2):
        _add_rotated_bounds(b, u - 0.09, u + 0.09, -12.86, -11.85, 5.72, 5.96, "Wood_8b5e3c", yaw)
    # West corner commercial awning
    for v in (-9.2, -3.2, 3.2):
        _add_rotated_bounds(b, -11.68, -10.65, v - 2.3, v + 2.3, 4.15, 4.45, "Awning_244c3c", yaw)

    # 3. Upper 4 floors (z = 6.2 .. 17.8 m, 4 levels @ 2.90 m each)
    for lvl in range(4):
        z_bot = 6.2 + lvl * 2.90
        z_top = z_bot + 2.90
        # Recessed glass core
        _add_inset_prism(b, fp_bl, 0.72, z_bot + 0.25, z_top - 0.30, "Glass_263a4a")
        # Warm lit corner & terrace bays
        _add_rotated_bounds(b, -8.5, -2.5, -12.35, -12.15, z_bot + 0.35, z_top - 0.35, "GlassLit_f4dc9e", yaw)
        _add_rotated_bounds(b, 2.5, 8.5, -12.35, -12.15, z_bot + 0.35, z_top - 0.35, "GlassLit_f4dc9e", yaw)
        # Light cream plaster facade bands & spandrels
        _add_inset_prism(b, fp_bl, 0.42, z_bot, z_bot + 0.92, "Plaster_efeae0")
        # Continuous crisp concrete floor slabs
        _add_inset_prism(b, fp_bl, 0.16, z_top - 0.28, z_top, "Concrete_e4dfd5")
        # Projecting balconies with tempered glass railings on South Circunvalar front
        for bu in (-5.4, 5.4):
            _add_rotated_bounds(b, bu - 3.2, bu + 3.2, -12.88, -12.15, z_bot, z_bot + 0.16, "Concrete_e4dfd5", yaw)
            _add_rotated_bounds(b, bu - 3.2, bu + 3.2, -12.86, -12.78, z_bot + 0.16, z_bot + 1.08, "GlassRail_9db3ba", yaw)
            _add_rotated_bounds(b, bu - 3.22, bu + 3.22, -12.88, -12.76, z_bot + 1.06, z_bot + 1.12, "Metal_3b4249", yaw)

    # Terracotta brick corner piers & vertical structural pilasters (z = 6.2 .. 18.4 m)
    for su in (-11.30, 0.0, 11.30):
        for sv in (-12.50, 12.50):
            _add_rotated_bounds(b, su - 0.42, su + 0.42, sv - 0.42, sv + 0.42, 6.2, 18.4, "Brick_9e4f36", yaw)
    for sv in (-5.0, 5.0):
        for su in (-11.30, 11.30):
            _add_rotated_bounds(b, su - 0.42, su + 0.42, sv - 0.42, sv + 0.42, 6.2, 18.4, "Brick_9e4f36", yaw)

    # 4. Recessed roof parapet & rooftop terrace core (z = 17.8 .. 19.0 m)
    b.add_polygon_ring(inset_polygon(fp_bl, 0.16), 0.42, 17.8, 18.55, "Plaster_efeae0")
    _add_inset_prism(b, fp_bl, 0.35, 17.75, 17.95, "Roof_6e7278")
    _add_rotated_bounds(b, -4.5, 4.5, -4.5, 4.5, 17.95, 18.85, "Plaster_efeae0", yaw)
    _add_rotated_bounds(b, -4.6, 4.6, -4.6, 4.6, 18.85, 19.00, "Roof_6e7278", yaw)

    # Rotate 180 deg around Z so ModelBuilding (with rotationDeg=180) seats baseY on the lower North edge
    # while keeping the double-height commercial arcade & awnings facing South toward Av. Circunvalar.
    bmesh.ops.rotate(b.bm, verts=b.bm.verts, cent=(0.0, 0.0, 0.0), matrix=Matrix.Rotation(math.pi, 3, "Z"))
    return b.finalize_object("LaRebecaMallPlaza", collection)
