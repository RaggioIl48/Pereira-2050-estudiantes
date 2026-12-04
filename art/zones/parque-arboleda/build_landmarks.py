"""Landmark building builders for Parque Arboleda & immediate neighbors (Pereira 2050).

Builds 4 editable ZoneLandmark buildings using exact OSM footprints from `world.json`
so `normalize_hierarchy_pivot(root)` yields `min.y == 0.0` and exact target Box3 footprints:
- `parque-arboleda.glb` (`bld_osm_w131705685`): 96.25 x 163.84 m (rot 180 -> baseY = 16.544 m)
- `west-torre-malaga.glb` (`bld_osm_w806206509`): 28.63 x 31.39 m (6 floors terracotta residential)
- `east-corner-calle5.glb` (`bld_osm_w806206945`): 13.45 x 13.46 m (2 floors white modernist)
- `south-circunvalar-plaza.glb` (`bld_osm_w1576121840`): 16.10 x 15.70 m (2 floors gastronomic front)
"""

from __future__ import annotations

import math

import bpy
from mathutils import Matrix

from geometry_utils import (
    ArboledaMeshBuilder,
    ensure_ccw,
    inset_polygon,
    world_xz_to_blender_xy,
)


def _rotate_pt(u: float, v: float, angle_deg: float) -> tuple[float, float]:
    rad = math.radians(angle_deg)
    c, s = math.cos(rad), math.sin(rad)
    return (u * c - v * s, u * s + v * c)


def _add_rotated_bounds(
    b: ArboledaMeshBuilder,
    origin_xy: tuple[float, float],
    u0: float,
    u1: float,
    v0: float,
    v1: float,
    z0: float,
    z1: float,
    mat_name: str,
    yaw_deg: float,
    extra_rot_deg: tuple[float, float, float] = (0.0, 0.0, 0.0),
) -> None:
    lu = (u0 + u1) * 0.5
    lv = (v0 + v1) * 0.5
    rx, ry = _rotate_pt(lu, lv, yaw_deg)
    ox, oy = origin_xy
    b.add_box(
        (ox + rx, oy + ry, (z0 + z1) * 0.5),
        (abs(u1 - u0), abs(v1 - v0), abs(z1 - z0)),
        mat_name,
        rot_deg=(extra_rot_deg[0], extra_rot_deg[1], yaw_deg + extra_rot_deg[2]),
    )


def _add_inset_prism(
    b: ArboledaMeshBuilder,
    outer_pts: list[tuple[float, float]],
    inset_m: float,
    z0: float,
    z1: float,
    mat_name: str,
    clip_concave: bool = True,
) -> None:
    inner = inset_polygon(ensure_ccw(outer_pts), inset_m)
    b.add_polygon_prism(inner, z0, z1, mat_name, clip_concave=clip_concave)


def _rotate_object_180_z(obj: bpy.types.Object) -> None:
    rot = Matrix.Rotation(math.pi, 4, "Z")
    for v in obj.data.vertices:
        v.co = rot @ v.co
    obj.data.update()


# ---------------------------------------------------------------------------
# 1. Centro Comercial Parque Arboleda — bld_osm_w131705685 (96.25 x 163.84 m)
# ---------------------------------------------------------------------------
ARBOLEDA_FOOTPRINT_WORLD: list[tuple[float, float]] = [
    (1155.14, 679.86),
    (1150.00, 691.54),
    (1146.81, 719.12),
    (1171.98, 722.00),
    (1170.95, 730.47),
    (1180.46, 731.66),
    (1178.40, 751.39),
    (1182.69, 751.72),
    (1172.49, 831.39),
    (1179.86, 832.26),
    (1180.02, 836.43),
    (1209.73, 839.26),
    (1209.73, 843.11),
    (1220.14, 843.70),
    (1222.07, 837.32),
    (1239.76, 839.23),
    (1240.64, 747.12),
    (1220.73, 743.25),
    (1220.73, 723.35),
    (1237.37, 725.73),
    (1243.06, 686.01),
    (1225.78, 683.45),
    (1225.19, 689.77),
]
ARBOLEDA_CENTER_XZ: tuple[float, float] = (1194.935, 761.78)


def build_parque_arboleda(collection: bpy.types.Collection) -> bpy.types.Object:
    b = ArboledaMeshBuilder()
    fp_bl = ensure_ccw(world_xz_to_blender_xy(ARBOLEDA_FOOTPRINT_WORLD, ARBOLEDA_CENTER_XZ))

    # Reference baseY (North entrance mid at 1194.935, 679.86) = 16.544 m.
    # South Circunvalar plaza datum = 27.00 m -> local z = 10.46 m.
    # Commercial podium rises 3 levels above plaza: z = 10.46 .. 24.46 m (41.0 m world Y).
    # 9-story Business Center tower rises 5+1 levels above podium roof: z = 24.46 .. 42.76 m (59.3 m world Y).

    # 1. Exact 23-vertex hillside parking podium (z = 0.00 .. 10.46 m)
    b.add_polygon_prism(fp_bl, 0.0, 3.20, "Concrete_3d4044", clip_concave=True)
    _add_inset_prism(b, fp_bl, 0.25, 3.20, 10.10, "Concrete_5f5c57")
    _add_inset_prism(b, fp_bl, 0.05, 10.05, 10.48, "Concrete_d8d4cc")

    # Signature horizontal silver-grey metal louvers aligned along slanted Carrera 12 Bis facade (v0 -> v22)
    north_origin = (-4.77, 76.965)
    nyaw = -8.05
    for z_slat in (3.6, 4.3, 5.0, 5.7, 6.4, 7.1, 7.8, 8.5, 9.2, 9.8):
        _add_rotated_bounds(b, north_origin, -34.2, 34.2, -0.55, 0.05, z_slat - 0.16, z_slat + 0.16, "Metal_9aa2a8", nyaw)
    for pu in (-34.0, -12.0, 10.0, 34.0):
        _add_rotated_bounds(b, north_origin, pu - 0.75, pu + 0.75, -0.65, 0.15, 0.0, 10.48, "Concrete_d8d4cc", nyaw)
    _add_rotated_bounds(b, north_origin, 13.0, 27.0, -0.70, 0.12, 0.0, 3.10, "Concrete_3d4044", nyaw)
    for gz in (0.6, 1.3, 2.0, 2.7):
        _add_rotated_bounds(b, north_origin, 13.4, 26.6, -0.74, -0.64, gz - 0.06, gz + 0.06, "Metal_787f86", nyaw)

    # Eastern North Carrera 12 Bis step-out louvers (v20 -> v21) + short jog cover (v21 -> v22)
    north_east_origin = (39.49, 77.05)
    neyaw_n = -8.43
    for z_slat in (3.6, 4.3, 5.0, 5.7, 6.4, 7.1, 7.8, 8.5, 9.2, 9.8):
        _add_rotated_bounds(b, north_east_origin, -8.4, 8.4, -0.55, 0.05, z_slat - 0.16, z_slat + 0.16, "Metal_9aa2a8", neyaw_n)
    for pu in (-8.2, 0.0, 8.2):
        _add_rotated_bounds(b, north_east_origin, pu - 0.65, pu + 0.65, -0.65, 0.15, 0.0, 10.48, "Concrete_d8d4cc", neyaw_n)
    b.add_bounds(30.25, 31.05, 72.0, 78.3, 3.2, 10.48, "Concrete_d8d4cc")

    # NE Calle 5 wing slanted louver bands (v19 -> v20) & solid inner courtyard backing (v17 -> v18)
    ne_origin = (45.28, 55.91)
    neyaw = 81.85
    for z_slat in (3.6, 4.3, 5.0, 5.7, 6.4, 7.1, 7.8, 8.5, 9.2, 9.8):
        _add_rotated_bounds(b, ne_origin, -18.2, 18.2, -0.55, 0.05, z_slat - 0.16, z_slat + 0.16, "Metal_9aa2a8", neyaw)
        # Inner East courtyard parking wall (bx = +25.75, by = +18.8 .. +38.2)
        b.add_bounds(25.45, 25.95, 18.8, 38.2, z_slat - 0.16, z_slat + 0.16, "Metal_9aa2a8")

    # East Calle 5 vehicular parking ramp portal + solid concrete courtyard piers/enclosure (Z=732.3 -> by=+29.48)
    b.add_bounds(25.3, 45.2, 24.5, 34.5, 3.2, 7.8, "Metal_24282c")
    b.add_bounds(25.3, 45.6, 24.0, 35.0, 7.8, 10.48, "Concrete_d8d4cc")
    # Enclose the inner Calle 5 service step (bx = 25.4..26.0, by = 18.5..38.5) above podium so 07 shows clean concrete bays
    b.add_bounds(25.4, 26.2, 18.5, 38.5, 10.48, 24.46, "Plaster_e2d7c5")
    for cby in (19.0, 25.0, 31.5, 37.8):
        b.add_bounds(25.4, 26.5, cby - 0.45, cby + 0.45, 10.48, 24.46, "Concrete_d8d4cc")
    b.add_bounds(25.95, 26.25, 19.5, 37.5, 15.8, 18.4, "Glass_5a7c8c")
    b.add_bounds(25.95, 26.25, 19.5, 37.5, 20.4, 23.2, "Glass_5a7c8c")
    b.add_bounds(25.8, 42.6, 36.2, 38.6, 10.48, 24.46, "Concrete_d8d4cc")
    b.add_bounds(25.8, 40.8, 14.0, 18.6, 10.48, 24.46, "Plaster_e2d7c5")
    # West Calle 6 vehicular access portal (aligned with road_osm_1513884766 at Z=764.0 -> by=-2.22)
    b.add_bounds(-18.5, -12.5, -6.5, 2.5, 1.5, 6.2, "Metal_24282c")
    b.add_bounds(-19.0, -12.2, -7.0, 3.0, 6.2, 6.9, "Concrete_d8d4cc")

    # 2. Commercial Mall Body (3 levels above Circunvalar plaza: z = 10.48 .. 24.46 m)
    # Level 1 (z = 10.48 .. 15.20 m): recessed glazed retail + cream precast pilasters
    _add_inset_prism(b, fp_bl, 0.55, 10.48, 15.10, "Glass_5a7c8c")
    _add_inset_prism(b, fp_bl, 0.25, 14.95, 15.32, "Plaster_e2d7c5")

    # Level 2 (z = 15.32 .. 19.70 m): cream precast facade with glazed display ribbons
    _add_inset_prism(b, fp_bl, 0.35, 15.32, 16.40, "Plaster_e2d7c5")
    _add_inset_prism(b, fp_bl, 0.50, 16.40, 18.60, "Glass_5a7c8c")
    _add_inset_prism(b, fp_bl, 0.18, 18.60, 19.75, "Plaster_e2d7c5")

    # Level 3 (z = 19.75 .. 24.46 m): upper dining/cinema floor + dark grey east/north massing
    _add_inset_prism(b, fp_bl, 0.55, 19.75, 23.60, "Glass_5a7c8c")
    _add_inset_prism(b, fp_bl, 0.22, 23.45, 24.46, "Plaster_e2d7c5")
    b.add_polygon_ring(inset_polygon(fp_bl, 0.20), 0.50, 24.46, 25.15, "Concrete_d8d4cc")
    _add_inset_prism(b, fp_bl, 0.45, 24.30, 24.55, "Roof_6e7278")

    # East Calle 5 dark concrete flank + Cinemark red accent box (verified REF-04 & REF-10)
    b.add_bounds(43.8, 45.65, -48.0, 14.0, 10.48, 24.46, "Concrete_3d4044")
    b.add_bounds(44.2, 46.15, -66.0, -51.5, 15.40, 22.80, "Paint_b8292e")
    b.add_bounds(43.9, 45.95, -76.0, -66.0, 10.48, 24.46, "Plaster_e2d7c5")

    # 3. Signature South Circunvalar Front Architecture (aligned with Circunvalar yaw = -6.65 deg)
    # Local frame origin at front mid-chord: world (1206.0, 837.0) -> bx=+11.065, by=-75.22
    front_origin = (11.065, -75.22)
    fyaw = -6.65  # +u runs East along Circunvalar (-33..+34), -v faces South into Circunvalar

    # 3a. West Commercial Bay (u = -33 .. +2): double-height storefronts, wood pergola, white C-frame terrace
    # Cream precast solid corner piers & upper wall around C-frame
    _add_rotated_bounds(b, front_origin, -33.2, -26.5, -2.8, 1.0, 10.48, 24.46, "Plaster_e2d7c5", fyaw)
    _add_rotated_bounds(b, front_origin, -26.5, 2.0, -2.75, -2.15, 10.60, 14.30, "Glass_5a7c8c", fyaw)
    for su0, su1 in ((-25.0, -16.5), (-14.5, -6.0), (-4.5, 1.2)):
        _add_rotated_bounds(b, front_origin, su0, su1, -2.78, -2.45, 10.65, 13.45, "GlassLit_f4dc9e", fyaw)
    for mu in (-25.5, -22.0, -18.5, -15.0, -11.5, -8.0, -4.5, -1.0, 1.5):
        _add_rotated_bounds(b, front_origin, mu - 0.08, mu + 0.08, -2.85, -2.65, 10.60, 14.30, "Metal_24282c", fyaw)
    _add_rotated_bounds(b, front_origin, -26.5, 2.0, -2.85, -2.65, 13.45, 13.60, "Metal_24282c", fyaw)
    # Wood-slat horizontal canopy fascia over West restaurant terrace (BBC)
    _add_rotated_bounds(b, front_origin, -30.5, 1.0, -4.6, -1.0, 14.30, 14.95, "Wood_9c6234", fyaw)
    _add_rotated_bounds(b, front_origin, -30.5, 1.0, -4.6, -1.0, 14.20, 14.32, "Metal_24282c", fyaw)
    for su in (-28.0, -20.0, -12.0, -4.0):
        _add_rotated_bounds(b, front_origin, su - 0.10, su + 0.10, -4.3, -1.2, 10.50, 14.30, "Metal_24282c", fyaw)
    # Level 2 cream facade & articulated window strip
    _add_rotated_bounds(b, front_origin, -26.5, 2.0, -2.70, -1.80, 15.10, 19.65, "Plaster_e2d7c5", fyaw)
    _add_rotated_bounds(b, front_origin, -24.5, -0.5, -2.85, -2.55, 16.05, 18.55, "Glass_5a7c8c", fyaw)
    for su0, su1 in ((-24.0, -19.0), (-14.0, -9.0)):
        _add_rotated_bounds(b, front_origin, su0, su1, -2.87, -2.70, 16.20, 18.10, "GlassLit_f4dc9e", fyaw)
    for mu in (-22.5, -18.5, -14.5, -10.5, -6.5, -2.5):
        _add_rotated_bounds(b, front_origin, mu - 0.08, mu + 0.08, -2.92, -2.78, 16.05, 18.55, "Metal_24282c", fyaw)
    # Level 3 Iconic Projecting White "C-frame" Open Dining Terrace (u = -25.5 .. +1.5)
    _add_rotated_bounds(b, front_origin, -25.5, 1.5, -4.2, -1.2, 19.55, 20.15, "Concrete_f0ece4", fyaw)  # floor slab
    _add_rotated_bounds(b, front_origin, -25.5, 1.5, -4.2, -1.2, 24.05, 24.75, "Concrete_f0ece4", fyaw)  # top soffit
    _add_rotated_bounds(b, front_origin, -25.5, -24.4, -4.2, -1.2, 20.15, 24.05, "Concrete_f0ece4", fyaw)  # left cheek
    _add_rotated_bounds(b, front_origin, 0.4, 1.5, -4.2, -1.2, 20.15, 24.05, "Concrete_f0ece4", fyaw)  # right cheek
    _add_rotated_bounds(b, front_origin, -24.4, 0.4, -2.75, -2.30, 20.15, 24.05, "Glass_5a7c8c", fyaw)  # glazed back wall
    _add_rotated_bounds(b, front_origin, -24.0, 0.0, -2.78, -2.55, 20.25, 23.60, "GlassLit_f4dc9e", fyaw)  # warm interior
    for mu in (-20.5, -14.5, -8.5, -2.5):
        _add_rotated_bounds(b, front_origin, mu - 0.08, mu + 0.08, -2.84, -2.70, 20.15, 24.05, "Metal_24282c", fyaw)
    _add_rotated_bounds(b, front_origin, -24.4, 0.4, -4.05, -3.95, 20.15, 21.25, "Glass_4e8f91", fyaw)  # glass rail
    _add_rotated_bounds(b, front_origin, -24.4, 0.4, -4.07, -3.93, 21.22, 21.32, "Metal_24282c", fyaw)  # top rail

    # 3b. Central Main Pedestrian Portal (u = +2.0 .. +15.8, aligned with road_osm_1513884768 at X=1214.5)
    # Flanking cream sandstone pilasters
    _add_rotated_bounds(b, front_origin, 1.5, 4.2, -6.35, -0.5, 10.48, 24.60, "Plaster_e2d7c5", fyaw)
    _add_rotated_bounds(b, front_origin, 13.6, 16.3, -6.35, -0.5, 10.48, 24.60, "Plaster_e2d7c5", fyaw)
    # 2024-2025 Remodeled Living Green Wall & Warm Vertical Wood Slats flanking portal
    _add_rotated_bounds(b, front_origin, 1.65, 4.05, -6.50, -6.30, 10.80, 19.20, "Leaf_3b6e3a", fyaw)
    _add_rotated_bounds(b, front_origin, 13.75, 16.15, -6.44, -6.30, 10.80, 19.20, "Wood_9c6234", fyaw)
    for wu in (13.95, 14.45, 14.95, 15.45, 15.95):
        _add_rotated_bounds(b, front_origin, wu - 0.08, wu + 0.08, -6.56, -6.40, 10.80, 19.20, "Wood_9c6234", fyaw)
    # Deep recessed double-height black-mullioned curtain wall glass portal
    _add_rotated_bounds(b, front_origin, 4.2, 13.6, -5.92, -5.55, 10.60, 19.20, "Glass_5a7c8c", fyaw)
    _add_rotated_bounds(b, front_origin, 4.6, 13.2, -5.98, -5.85, 10.65, 13.80, "GlassLit_f4dc9e", fyaw)
    for mu in (5.4, 7.1, 8.9, 10.7, 12.4):
        _add_rotated_bounds(b, front_origin, mu - 0.08, mu + 0.08, -6.06, -5.86, 10.60, 19.20, "Metal_24282c", fyaw)
    for mz in (13.6, 15.8, 18.0):
        _add_rotated_bounds(b, front_origin, 4.2, 13.6, -6.06, -5.86, mz - 0.07, mz + 0.07, "Metal_24282c", fyaw)
    # Portal header soffit & dark canopy band
    _add_rotated_bounds(b, front_origin, 4.2, 13.6, -6.35, -5.40, 19.20, 20.15, "Concrete_3d4044", fyaw)
    # Upper portal glazed recess (Level 3) + architectural medallion frame
    _add_rotated_bounds(b, front_origin, 4.2, 13.6, -5.92, -5.55, 20.15, 24.40, "Glass_4e8f91", fyaw)
    for mu in (6.5, 8.9, 11.3):
        _add_rotated_bounds(b, front_origin, mu - 0.08, mu + 0.08, -6.04, -5.88, 20.15, 24.40, "Metal_24282c", fyaw)
    # Two tall white steel ladder/truss fins grounded down to plaza level framing the central portal
    for fin_u in (3.9, 13.9):
        _add_rotated_bounds(b, front_origin, fin_u - 0.16, fin_u + 0.16, -7.8, -6.3, 10.48, 27.20, "Metal_eceae6", fyaw)
        for rz in (14.2, 17.5, 20.8, 24.0, 26.2):
            _add_rotated_bounds(b, front_origin, fin_u - 0.12, fin_u + 0.12, -7.75, -6.3, rz - 0.08, rz + 0.08, "Metal_eceae6", fyaw)
    # Signature Bold Cantilevered Inclined Grey Metal Canopy Roof over portal (z = 26.2 .. 27.6 m)
    _add_rotated_bounds(
        b, front_origin, 3.4, 14.4, -9.2, -3.0, 26.60, 27.25, "Metal_787f86", fyaw, extra_rot_deg=(9.0, 0.0, 0.0)
    )
    # Architectural circular portal frame ring with luminous glass insert (abstract clean geometry)
    c_rx, c_ry = _rotate_pt(8.9, -6.15, fyaw)
    b.add_cylinder(
        (front_origin[0] + c_rx, front_origin[1] + c_ry, 22.3),
        1.55, 1.55, 0.22, 20, "Concrete_f0ece4", smooth=True, rot_deg=(90.0, 0.0, fyaw)
    )
    c2_rx, c2_ry = _rotate_pt(8.9, -6.18, fyaw)
    b.add_cylinder(
        (front_origin[0] + c2_rx, front_origin[1] + c2_ry, 22.3),
        1.25, 1.25, 0.26, 20, "GlassLit_d8e8ec", smooth=True, rot_deg=(90.0, 0.0, fyaw)
    )

    # 3c. East / SE Corner Bay (u = +16.3 .. +34.5, Crepes & Waffles / SE Terrace + Solar Roof)
    _add_rotated_bounds(b, front_origin, 16.3, 34.0, -2.2, 0.8, 10.60, 14.30, "Glass_5a7c8c", fyaw)
    _add_rotated_bounds(b, front_origin, 17.0, 33.2, -2.25, -1.80, 10.65, 13.70, "GlassLit_f4dc9e", fyaw)
    for mu in (20.0, 24.5, 29.0):
        _add_rotated_bounds(b, front_origin, mu - 0.08, mu + 0.08, -2.30, -2.10, 10.60, 14.30, "Metal_24282c", fyaw)
    # Wood-slat horizontal canopy fascia with dark steel struts (Crepes & Waffles SE corner)
    _add_rotated_bounds(b, front_origin, 16.5, 34.5, -5.2, -1.2, 14.20, 14.95, "Wood_9c6234", fyaw)
    for su in (18.5, 23.5, 28.5, 33.2):
        _add_rotated_bounds(b, front_origin, su - 0.10, su + 0.10, -4.8, -1.6, 10.50, 14.20, "Metal_24282c", fyaw)
    # Level 2 cream facade + glazed band
    _add_rotated_bounds(b, front_origin, 16.3, 34.2, -2.2, 0.5, 15.10, 19.65, "Plaster_e2d7c5", fyaw)
    _add_rotated_bounds(b, front_origin, 18.0, 32.0, -2.3, -2.0, 16.00, 18.40, "Glass_4e8f91", fyaw)
    for mu in (20.0, 24.5, 29.0):
        _add_rotated_bounds(b, front_origin, mu - 0.08, mu + 0.08, -2.35, -2.15, 16.00, 18.40, "Metal_24282c", fyaw)
    # Level 3 open SE terrace with red architectural soffit & glass balustrade
    _add_rotated_bounds(b, front_origin, 16.3, 34.2, -3.5, -1.2, 19.65, 20.05, "Concrete_f0ece4", fyaw)
    _add_rotated_bounds(b, front_origin, 16.3, 34.2, -3.45, -3.35, 20.05, 21.15, "Glass_4e8f91", fyaw)
    _add_rotated_bounds(b, front_origin, 16.3, 34.2, -3.5, -1.0, 23.70, 24.45, "Paint_b8292e", fyaw)
    _add_rotated_bounds(b, front_origin, 33.0, 34.2, -3.5, -1.0, 20.05, 23.70, "Plaster_e2d7c5", fyaw)
    # Rooftop skylight & solar grid canopy on SE roof (verified REF-04 & REF-05)
    _add_rotated_bounds(b, front_origin, 16.0, 33.8, -3.8, 12.0, 24.55, 25.05, "Glass_4e8f91", fyaw)
    for gx in range(17, 34, 4):
        _add_rotated_bounds(b, front_origin, gx - 0.08, gx + 0.08, -3.8, 12.0, 24.55, 25.12, "Metal_24282c", fyaw)

    # 4. 9-Story Business Center / Torre de Oficinas (z = 24.46 .. 42.76 m)
    # Set back behind South podium, spanning E-W flush with Calle 5 East wall (bx = -22 .. +45.4, by = -41 .. -12)
    tx0, tx1 = -20.0, 45.2
    ty0, ty1 = -41.0, -14.0
    # Recessed curtain-wall core (5 levels @ 2.95 m = 24.46 .. 39.21 m)
    b.add_bounds(tx0 + 0.5, tx1 - 0.8, ty0 + 0.3, ty1 - 0.3, 24.46, 39.20, "Glass_4e8f91")
    # Horizontal spandrel mullions on South & North curtain wall
    for lvl in range(5):
        zb = 24.60 + lvl * 2.95
        b.add_bounds(tx0, tx1 - 0.6, ty0 - 0.08, ty1 + 0.08, zb - 0.12, zb + 0.14, "Metal_787f86")
    # Vertical aluminum curtain-wall mullions along South & North faces
    for mx in range(-18, 44, 5):
        b.add_bounds(mx - 0.10, mx + 0.10, ty0 - 0.10, ty0 + 0.20, 24.46, 39.20, "Metal_9aa2a8")
        b.add_bounds(mx - 0.10, mx + 0.10, ty1 - 0.20, ty1 + 0.10, 24.46, 39.20, "Metal_9aa2a8")

    # Signature Top-Floor White Colonnade Gallery (6th office level above podium: z = 39.20 .. 42.15 m)
    b.add_bounds(tx0 + 0.8, tx1 - 0.8, ty0 + 0.8, ty1 - 0.8, 39.20, 42.15, "Glass_4e8f91")
    for px in range(-18, 44, 8):
        b.add_bounds(px - 0.45, px + 0.45, ty0 - 0.05, ty0 + 0.75, 39.20, 42.15, "Concrete_f0ece4")
        b.add_bounds(px - 0.45, px + 0.45, ty1 - 0.75, ty1 + 0.05, 39.20, 42.15, "Concrete_f0ece4")
    # Overhanging flat white roof cornice & rooftop mechanical screen
    b.add_bounds(tx0 - 0.3, tx1 + 0.2, ty0 - 0.3, ty1 + 0.3, 42.15, 42.80, "Concrete_f0ece4")
    b.add_bounds(tx0 + 8.0, tx1 - 8.0, ty0 + 4.0, ty1 - 4.0, 42.80, 44.10, "Roof_6e7278")

    # Characteristic East Gable Wall on Calle 5 (light concrete with single narrow vertical window slit!)
    b.add_bounds(tx1 - 0.8, tx1 + 0.15, ty0 - 0.1, -28.6, 24.46, 42.15, "Concrete_d8d4cc")
    b.add_bounds(tx1 - 0.8, tx1 + 0.15, -26.4, ty1 + 0.1, 24.46, 42.15, "Concrete_d8d4cc")
    b.add_bounds(tx1 - 0.9, tx1 + 0.05, -28.6, -26.4, 24.46, 42.15, "Glass_4e8f91")  # narrow vertical window slit
    # West Tower Gable Wall
    b.add_bounds(tx0 - 0.15, tx0 + 0.8, ty0 - 0.1, ty1 + 0.1, 24.46, 42.15, "Concrete_d8d4cc")

    # Compact rooftop HVAC screens on North commercial roof
    b.add_bounds(-12.0, 18.0, 12.0, 32.0, 24.55, 26.20, "Roof_6e7278")

    obj = b.finalize_object("ParqueArboledaCentroComercial", collection)
    # Rotate 180 deg around Z so ModelBuilding (rotationDeg=180) seats baseY on North side (16.544 m)
    # while orienting the main Circunvalar facade & plaza South!
    _rotate_object_180_z(obj)
    return obj


# ---------------------------------------------------------------------------
# 2. Neighbor Landmark 1: Torres de Málaga / Calle 6 — bld_osm_w806206509
# ---------------------------------------------------------------------------
WEST_TORRE_FOOTPRINT_WORLD: list[tuple[float, float]] = [
    (1157.7, 738.0),
    (1148.0, 734.5),
    (1129.1, 748.0),
    (1134.0, 765.9),
    (1154.5, 762.5),
]
WEST_TORRE_CENTER_XZ: tuple[float, float] = (1143.385, 750.225)


def build_west_torre_malaga(collection: bpy.types.Collection, osm_footprint_world: list[tuple[float, float]]) -> bpy.types.Object:
    b = ArboledaMeshBuilder()
    fp_bl = ensure_ccw(world_xz_to_blender_xy(osm_footprint_world, WEST_TORRE_CENTER_XZ))
    # 2.8 m hillside plinth + 6 terracotta residential floors (18 m above ground -> total ~20.8 m)
    b.add_polygon_prism(fp_bl, 0.0, 2.8, "Concrete_5f5c57")
    for lvl in range(6):
        zb = 2.8 + lvl * 2.95
        zt = zb + 2.95
        _add_inset_prism(b, fp_bl, 0.45, zb + 0.85, zt - 0.30, "Glass_5a7c8c")
        _add_inset_prism(b, fp_bl, 0.25, zb, zb + 0.90, "Brick_9e4f36")
        _add_inset_prism(b, fp_bl, 0.12, zt - 0.28, zt, "Concrete_f0ece4")
    b.add_polygon_ring(inset_polygon(fp_bl, 0.12), 0.42, 20.5, 21.4, "Brick_9e4f36")
    _add_inset_prism(b, fp_bl, 0.35, 20.45, 20.75, "Roof_6e7278")
    obj = b.finalize_object("WestTorreMalagaCalle6", collection)
    _rotate_object_180_z(obj)
    return obj


# ---------------------------------------------------------------------------
# 3. Neighbor Landmark 2: Edificio Blanco Esquina Calle 5 — bld_osm_w806206945
# ---------------------------------------------------------------------------
EAST_CORNER_CENTER_XZ: tuple[float, float] = (1262.855, 841.5)


def build_east_corner_calle5(collection: bpy.types.Collection, osm_footprint_world: list[tuple[float, float]]) -> bpy.types.Object:
    b = ArboledaMeshBuilder()
    fp_bl = ensure_ccw(world_xz_to_blender_xy(osm_footprint_world, EAST_CORNER_CENTER_XZ))
    # 3.4 m hillside plinth (meets Circunvalar & Calle 5 slope) + 2 white modernist levels (6.2 m)
    b.add_polygon_prism(fp_bl, 0.0, 3.4, "Concrete_5f5c57")
    for lvl in range(2):
        zb = 3.4 + lvl * 3.1
        zt = zb + 3.1
        _add_inset_prism(b, fp_bl, 0.42, zb + 0.80, zt - 0.35, "Glass_5a7c8c")
        _add_inset_prism(b, fp_bl, 0.16, zb, zb + 0.82, "Plaster_f0ece4")
        _add_inset_prism(b, fp_bl, 0.10, zt - 0.34, zt, "Plaster_f0ece4")
    # Crisp white structural corner pilasters framing the inset modern bays
    for cx, cy in inset_polygon(fp_bl, 0.28):
        b.add_box((cx, cy, 6.50), (0.55, 0.55, 6.20), "Plaster_f0ece4")
    # Crisp flat overhanging white roof eaves
    _add_inset_prism(b, fp_bl, 0.0, 9.55, 9.95, "Plaster_f0ece4")
    _add_inset_prism(b, fp_bl, 0.25, 9.95, 10.10, "Roof_6e7278")
    obj = b.finalize_object("EastCornerCalle5White", collection)
    _rotate_object_180_z(obj)
    return obj


# ---------------------------------------------------------------------------
# 4. Neighbor Landmark 3: Corredor Gastronómico Acera Sur — bld_osm_w1576121840
# ---------------------------------------------------------------------------
SOUTH_OPP_CENTER_XZ: tuple[float, float] = (1192.7, 878.2)


def build_south_circunvalar_plaza(collection: bpy.types.Collection, osm_footprint_world: list[tuple[float, float]]) -> bpy.types.Object:
    b = ArboledaMeshBuilder()
    fp_bl = ensure_ccw(world_xz_to_blender_xy(osm_footprint_world, SOUTH_OPP_CENTER_XZ))
    # 1.2 m plinth + 2 commercial gastronomic levels (6.4 m) facing North toward Parque Arboleda
    b.add_polygon_prism(fp_bl, 0.0, 1.2, "Stone_4b4f54")
    _add_inset_prism(b, fp_bl, 0.40, 1.2, 4.4, "GlassLit_f4dc9e")
    _add_inset_prism(b, fp_bl, 0.15, 4.1, 4.75, "Wood_9c6234")
    # Red cafe awning facing North (+Y in Blender = -Z world toward Circunvalar, within 15.70 m depth)
    b.add_bounds(-7.2, 7.2, 6.0, 7.80, 3.85, 4.15, "Awning_a8322d")
    # 2nd level open terrace + plaster core
    _add_inset_prism(b, fp_bl, 0.65, 4.75, 7.60, "Plaster_f0ece4")
    b.add_bounds(-7.4, 7.4, 6.8, 7.4, 4.75, 5.80, "GlassLit_f4dc9e")
    _add_inset_prism(b, fp_bl, 0.10, 7.55, 7.95, "Plaster_f0ece4")
    _add_inset_prism(b, fp_bl, 0.30, 7.95, 8.10, "Roof_6e7278")
    obj = b.finalize_object("SouthCircunvalarGastronomia", collection)
    _rotate_object_180_z(obj)
    return obj
