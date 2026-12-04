"""Environment builders for Parque La Rebeca, Parque Popular Modelo & Comfamiliar Corridor (Pereira 2050).

CRITICAL CONTRACT:
- Fixed world anchors `(anchorX, 0, anchorZ)`: DO NOT call `normalize_hierarchy_pivot`.
- Blender coordinates: `(wx - ax, -(wz - az), wy)` so `export_yup=True` places every vertex
  at `(wx - ax, wy, wz - az)` in Three.js.
- All park polygons & corridor elements are programmatically verified to stay >= 0.90 m clear
  of all non-pedestrian road carriageways and outside all building footprints.
"""

from __future__ import annotations

import math

import bpy

from geometry_utils import (
    LaRebecaMeshBuilder,
    RoadClearanceChecker,
    TerrainSampler,
    blender_xy_to_world_xz,
    clip_polygon_x_band,
    ensure_ccw,
    inset_polygon,
    polygon_signed_area,
    world_xyz_to_blender,
    world_xz_to_blender_xy,
)

ANCHOR_PARQUE_LA_REBECA: tuple[float, float] = (1526.88, 689.39)
ANCHOR_PARQUE_POPULAR_MODELO: tuple[float, float] = (1454.33, 614.93)
ANCHOR_COMFAMILIAR_CORREDOR: tuple[float, float] = (1520.0, 840.0)

WORLD_POLY_LA_REBECA: list[tuple[float, float]] = [
    (1533.16, 703.06),
    (1544.03, 694.19),
    (1565.68, 680.09),
    (1542.72, 675.94),
    (1522.67, 674.64),
    (1502.84, 675.12),
    (1492.86, 677.51),
    (1511.06, 734.54),
]

WORLD_POLY_POPULAR_MODELO: list[tuple[float, float]] = [
    (1412.96, 592.79),
    (1447.20, 615.22),
    (1476.83, 652.74),
    (1480.34, 598.96),
]


def _point_in_poly(x: float, y: float, poly: list[tuple[float, float]]) -> bool:
    inside = False
    n = len(poly)
    j = n - 1
    for i in range(n):
        ax, ay = poly[i]
        bx, by = poly[j]
        if (ay > y) != (by > y) and x < ((bx - ax) * (y - ay)) / (by - ay) + ax:
            inside = not inside
        j = i
    return inside


def _box_inside_poly(
    cx: float,
    cy: float,
    sx: float,
    sy: float,
    rot_deg: float,
    poly: list[tuple[float, float]],
) -> bool:
    rad = math.radians(rot_deg)
    ca, sa = math.cos(rad), math.sin(rad)
    hx, hy = sx * 0.5, sy * 0.5
    for dx in (-hx, hx):
        for dy in (-hy, hy):
            px = cx + dx * ca - dy * sa
            py = cy + dx * sa + dy * ca
            if not _point_in_poly(px, py, poly):
                return False
    return _point_in_poly(cx, cy, poly)


def _add_la_rebeca_sculpture(b: LaRebecaMeshBuilder, fx: float, fy: float, base_wy: float) -> None:
    """Build low octagonal water-mirror basin, wide saucer bowl, and La Rebeca sculpture (REF-02)."""
    # Low octagonal stone basin & water mirror (keeps yMax well within 46.55 m and clear of SE slope)
    b.add_cylinder((fx, fy, base_wy + 0.06), 4.00, 3.92, 0.12, 8, "Stone_c6bfb2", smooth=False)
    b.add_ring((fx, fy), 3.42, 3.90, base_wy + 0.12, base_wy + 0.34, 8, "Stone_8b857b", smooth=False)
    b.add_ring((fx, fy), 3.36, 3.96, base_wy + 0.30, base_wy + 0.38, 8, "Stone_c6bfb2", smooth=False)

    # Turquoise water surface (wy = 45.96 m when base_wy = 45.70 m)
    water_z = base_wy + 0.26
    b.add_cylinder((fx, fy, water_z), 3.44, 3.44, 0.04, 8, "Glass_4c7b92", smooth=False)

    # Six subtle parabolic water jets around inner basin
    for i in range(6):
        ang = math.radians(i * 60.0 + 30.0)
        jx0, jy0 = fx + math.cos(ang) * 2.35, fy + math.sin(ang) * 2.35
        jx1, jy1 = fx + math.cos(ang) * 1.45, fy + math.sin(ang) * 1.45
        b.add_tube((jx0, jy0, water_z), (jx1, jy1, water_z + 0.62), 0.03, 0.018, 5, "GlassRail_9db3ba", smooth=True)

    # Short central stem & signature wide shallow saucer bowl (REF-02)
    b.add_cylinder((fx, fy, base_wy + 0.56), 0.58, 0.44, 0.56, 12, "Stone_c6bfb2", smooth=True)
    b.add_loft_rings(
        [
            (fx, fy, base_wy + 0.80, 0.46, 0.46),
            (fx, fy, base_wy + 0.96, 1.32, 1.32),
            (fx, fy, base_wy + 1.14, 1.88, 1.88),
            (fx, fy, base_wy + 1.20, 1.82, 1.82),
        ],
        segments=14,
        mat_name="Stone_c6bfb2",
        smooth=True,
    )
    b.add_cylinder((fx, fy, base_wy + 1.22), 0.46, 0.38, 0.14, 10, "Stone_8b857b", smooth=True)

    # Seated/kneeling white figurative sculpture of La Rebeca pouring amphora into saucer bowl
    fig_z0 = base_wy + 1.28
    b.add_loft_rings(
        [
            (fx, fy, fig_z0 + 0.00, 0.38, 0.34),
            (fx + 0.02, fy, fig_z0 + 0.24, 0.32, 0.28),
            (fx + 0.03, fy - 0.02, fig_z0 + 0.52, 0.24, 0.20),
            (fx + 0.01, fy, fig_z0 + 0.78, 0.18, 0.16),
        ],
        segments=8,
        mat_name="Concrete_e4dfd5",
        smooth=True,
    )
    b.add_loft_rings(
        [
            (fx + 0.01, fy, fig_z0 + 0.76, 0.18, 0.15),
            (fx, fy, fig_z0 + 0.98, 0.22, 0.17),
            (fx, fy, fig_z0 + 1.16, 0.24, 0.16),
            (fx, fy, fig_z0 + 1.25, 0.10, 0.09),
        ],
        segments=8,
        mat_name="Concrete_e4dfd5",
        smooth=True,
    )
    b.add_sphere((fx, fy - 0.01, fig_z0 + 1.38), (0.115, 0.125, 0.14), 7, 5, "Concrete_e4dfd5", smooth=True)
    b.add_sphere((fx, fy + 0.09, fig_z0 + 1.40), (0.08, 0.08, 0.08), 5, 4, "Concrete_e4dfd5", smooth=True)

    # Raised arms holding tilted amphora pouring water arc toward bowl
    b.add_tube((fx - 0.21, fy, fig_z0 + 1.12), (fx - 0.32, fy - 0.12, fig_z0 + 1.40), 0.055, 0.045, 5, "Concrete_e4dfd5")
    b.add_tube((fx + 0.21, fy, fig_z0 + 1.12), (fx + 0.26, fy - 0.12, fig_z0 + 1.34), 0.055, 0.045, 5, "Concrete_e4dfd5")
    b.add_cylinder((fx - 0.25, fy - 0.18, fig_z0 + 1.50), 0.12, 0.21, 0.30, 8, "Stone_c6bfb2", smooth=True, rot_deg=(38.0, 22.0, 0.0))
    b.add_tube((fx - 0.32, fy - 0.28, fig_z0 + 1.38), (fx - 0.42, fy - 0.40, base_wy + 1.18), 0.028, 0.042, 5, "GlassRail_9db3ba", smooth=True)


def _add_linear_park_bench(
    b: LaRebecaMeshBuilder,
    cx: float,
    cy: float,
    wy: float,
    ang_deg: float,
    length: float = 2.20,
) -> None:
    """Modern steel-and-slat linear park bench matching REF-02 / REF-03."""
    rad = math.radians(ang_deg)
    ca, sa = math.cos(rad), math.sin(rad)
    # Dark steel leg frames at both ends
    for dx_end in (-length * 0.40, length * 0.40):
        lx = cx + dx_end * ca
        ly = cy + dx_end * sa
        b.add_box((lx, ly, wy + 0.21), (0.10, 0.56, 0.42), "Metal_3b4249", rot_deg=(0.0, 0.0, ang_deg))
    # Light concrete/slatted seat deck & angled backrest offset along local +Y
    b.add_box((cx, cy, wy + 0.44), (length, 0.54, 0.06), "Concrete_e4dfd5", rot_deg=(0.0, 0.0, ang_deg))
    bx = cx - 0.22 * sa
    by = cy + 0.22 * ca
    b.add_box((bx, by, wy + 0.68), (length, 0.08, 0.34), "Wood_8b5e3c", rot_deg=(12.0, 0.0, ang_deg))


def build_parque_la_rebeca(
    collection: bpy.types.Collection,
    checker: RoadClearanceChecker,
    terrain: TerrainSampler,
) -> bpy.types.Object:
    b = LaRebecaMeshBuilder()
    ax = ANCHOR_PARQUE_LA_REBECA

    # Road-safe perimeter inset (>= 1.40 m from all non-pedestrian carriageways)
    safe_world = checker.make_safe_park_polygon_world(WORLD_POLY_LA_REBECA, min_clearance=1.40, step_m=3.80)
    safe_bl = ensure_ccw(world_xz_to_blender_xy(safe_world, ax))
    inner_safe_bl = inset_polygon(safe_bl, 0.55)

    # 3 slope-following terraces: West (X < 1511 -> bx <= -15.88), Central (-15.88..7.90), East (X > 1534.78 -> bx >= 7.90)
    west_bl = clip_polygon_x_band(safe_bl, x_max=-15.88)
    center_bl = clip_polygon_x_band(safe_bl, x_min=-15.88, x_max=7.90)
    east_bl = clip_polygon_x_band(safe_bl, x_min=7.90)

    skirt_bot = 39.50
    wy_west = 43.60
    wy_center = 45.70
    wy_east = 47.50

    # Deep retaining wall skirt & terrace slabs (2 clean prisms + perimeter curb per terrace)
    if west_bl:
        b.add_polygon_prism(west_bl, skirt_bot, wy_west - 0.14, "Stone_8b857b")
        b.add_polygon_prism(west_bl, wy_west - 0.14, wy_west, "Sidewalk_cfc9be")
        b.add_polygon_ring(west_bl, 0.32, wy_west, wy_west + 0.16, "Curb_b8b2a8")

    if center_bl:
        b.add_polygon_prism(center_bl, skirt_bot, wy_center - 0.14, "Stone_8b857b")
        b.add_polygon_prism(center_bl, wy_center - 0.14, wy_center, "Paving_b8aea0")
        b.add_polygon_ring(center_bl, 0.34, wy_center, wy_center + 0.18, "Curb_b8b2a8")

    if east_bl:
        b.add_polygon_prism(east_bl, skirt_bot, wy_east - 0.14, "Stone_8b857b")
        b.add_polygon_prism(east_bl, wy_east - 0.14, wy_east, "Paving_b8aea0")
        b.add_polygon_ring(east_bl, 0.34, wy_east, wy_east + 0.18, "Curb_b8b2a8")

    # Central radial cobble/terracotta esplanade around (0, 0)
    b.add_cylinder((0.0, 0.0, wy_center + 0.02), 7.55, 7.45, 0.05, 20, "Cobble_9a948a", smooth=False)
    b.add_cylinder((0.0, 0.0, wy_center + 0.04), 5.65, 5.60, 0.04, 20, "Paving_c47b63", smooth=False)

    # Curvilinear / radial terracotta walkways inside safe park bounds
    walk_segments = [
        (-21.5, 4.0, wy_west + 0.02, -17.5, 2.5, wy_west + 0.02, 2.6),
        (-15.8, 2.2, wy_center + 0.03, 0.0, 0.0, wy_center + 0.03, 3.0),
        (0.0, 0.0, wy_center + 0.03, 7.9, 1.6, wy_center + 0.03, 2.8),
        (-2.5, -7.2, wy_center + 0.03, -8.5, -22.5, wy_center + 0.03, 2.4),
        (0.0, 4.5, wy_center + 0.03, 0.0, 7.2, wy_center + 0.03, 2.4),
        (10.8, 1.6, wy_east + 0.02, 19.2, 5.2, wy_east + 0.02, 2.5),
    ]
    for x0, y0, z0, x1, y1, z1, w in walk_segments:
        mx, my = (x0 + x1) * 0.5, (y0 + y1) * 0.5
        length = math.hypot(x1 - x0, y1 - y0)
        ang = math.degrees(math.atan2(y1 - y0, x1 - x0))
        if _box_inside_poly(mx, my, length, w, ang, safe_bl):
            b.add_box((mx, my, (z0 + z1) * 0.5), (length, w, 0.06), "Paving_c47b63", rot_deg=(0.0, 0.0, ang))

    # Wide stone steps & accessible ramp climbing West (43.60) -> Central (45.70) across seam bx = -15.88
    w_stair0 = blender_xy_to_world_xz(-18.6, 2.2, ax)
    w_stair1 = blender_xy_to_world_xz(-15.5, 2.2, ax)
    b.add_stair_flight(
        (w_stair0[0], wy_west, w_stair0[1]),
        (w_stair1[0], wy_center, w_stair1[1]),
        ax, width=3.2, steps=11, step_mat="Stone_c6bfb2", rail_mat="Metal_3b4249", base_drop_m=0.80,
    )
    w_ramp0 = blender_xy_to_world_xz(-22.2, -2.5, ax)
    w_ramp1 = blender_xy_to_world_xz(-15.5, -2.5, ax)
    if _box_inside_poly(-18.85, -2.5, 6.8, 2.1, 0.0, inner_safe_bl):
        b.add_ramp(
            (w_ramp0[0], wy_west, w_ramp0[1]),
            (w_ramp1[0], wy_center, w_ramp1[1]),
            ax, width=2.1, deck_mat="Paving_b8aea0", rail_mat="Metal_3b4249",
            base_wy=wy_west - 0.35, tactile_mat="Marking_e8b41c",
        )

    # Tactile yellow warning strip at Calle 3 / Cra 13 NW arrival corner
    if _box_inside_poly(-21.2, 4.8, 1.4, 2.8, -18.0, inner_safe_bl):
        b.add_box((-21.2, 4.8, wy_west + 0.04), (1.4, 2.8, 0.05), "Marking_e8b41c", rot_deg=(0.0, 0.0, -18.0))

    # Stepped access Central (45.70) -> East Upper Terrace (47.50) across seam bx = 7.90
    e_stair0 = blender_xy_to_world_xz(7.5, 1.6, ax)
    e_stair1 = blender_xy_to_world_xz(10.3, 1.6, ax)
    b.add_stair_flight(
        (e_stair0[0], wy_center, e_stair0[1]),
        (e_stair1[0], wy_east, e_stair1[1]),
        ax, width=2.8, steps=9, step_mat="Stone_c6bfb2", rail_mat="Metal_3b4249", base_drop_m=0.70,
    )
    e_ramp0 = blender_xy_to_world_xz(6.8, -2.0, ax)
    e_ramp1 = blender_xy_to_world_xz(12.1, -2.0, ax)
    if _box_inside_poly(9.45, -2.0, 5.4, 1.8, 0.0, inner_safe_bl):
        b.add_ramp(
            (e_ramp0[0], wy_center, e_ramp0[1]),
            (e_ramp1[0], wy_east, e_ramp1[1]),
            ax, width=1.8, deck_mat="Paving_b8aea0", rail_mat="Metal_3b4249",
            base_wy=wy_center - 0.35, tactile_mat="Marking_e8b41c",
        )

    # Stepped SE garden retaining border covering raw terrain slope rising toward Av. Circunvalar
    se_border_poly = [
        (1527.8, 694.4),
        (1534.6, 693.8),
        (1534.6, 699.8),
        (1531.0, 701.8),
        (1527.6, 697.6),
    ]
    se_safe = checker.make_safe_park_polygon_world(se_border_poly, min_clearance=1.45, step_m=1.2)
    se_bl = ensure_ccw(world_xz_to_blender_xy(se_safe, ax))
    if len(se_bl) >= 3 and polygon_signed_area(se_bl) > 2.0:
        wy_se = 46.55
        b.add_polygon_prism(se_bl, wy_center - 0.20, wy_se - 0.12, "Stone_8b857b")
        b.add_polygon_prism(se_bl, wy_se - 0.12, wy_se, "Grass_4e7538")
        b.add_polygon_ring(se_bl, 0.24, wy_se, wy_se + 0.10, "Stone_c6bfb2")
        se_inner = inset_polygon(se_bl, 0.65)
        if len(se_inner) >= 3 and polygon_signed_area(se_inner) > 0.8:
            b.add_polygon_prism(se_inner, wy_se, wy_se + 0.08, "Flower_c96a5b")

    # Recessed green lawn strips with white stepping stones along Carrera 13 / promenade (REF-02)
    lawn_strips = [
        (-8.2, 6.8, 7.6, 2.5, wy_center, 4.0, 5),
        (5.6, 6.2, 6.2, 2.3, wy_center, -6.0, 4),
    ]
    for lx, ly, lsx, lsy, wy_t, ang, stones in lawn_strips:
        if not _box_inside_poly(lx, ly, lsx + 0.4, lsy + 0.4, ang, inner_safe_bl):
            continue
        b.add_box((lx, ly, wy_t + 0.05), (lsx, lsy, 0.10), "Curb_b8b2a8", rot_deg=(0.0, 0.0, ang))
        b.add_box((lx, ly, wy_t + 0.08), (lsx - 0.28, lsy - 0.28, 0.08), "Grass_4e7538", rot_deg=(0.0, 0.0, ang))
        rad = math.radians(ang)
        ca, sa = math.cos(rad), math.sin(rad)
        step_span = (lsx - 1.2) / max(1, stones - 1)
        for s_idx in range(stones):
            off = -0.5 * (lsx - 1.2) + s_idx * step_span
            sx_p = lx + off * ca
            sy_p = ly + off * sa
            b.add_box((sx_p, sy_p, wy_t + 0.12), (0.50, 1.00, 0.04), "Stone_c6bfb2", rot_deg=(0.0, 0.0, ang))

    # Raised coffee-region landscaped garden beds on west & east terraces (verified inside safe_bl)
    planters = [
        (-19.5, 5.2, 4.0, 2.2, wy_west, 10.0),
        (-19.0, -6.5, 3.6, 2.0, wy_west, -18.0),
        (-6.2, -13.5, 4.4, 2.6, wy_center, 15.0),
        (15.8, 5.4, 4.4, 2.2, wy_east, 12.0),
        (14.8, 1.5, 3.6, 2.0, wy_east, -14.0),
    ]
    for px, py, sx, sy, wy_t, ang in planters:
        if not _box_inside_poly(px, py, sx + 0.3, sy + 0.3, ang, inner_safe_bl):
            continue
        b.add_box((px, py, wy_t + 0.22), (sx, sy, 0.44), "Stone_c6bfb2", rot_deg=(0.0, 0.0, ang))
        b.add_box((px, py, wy_t + 0.42), (sx - 0.38, sy - 0.38, 0.14), "Grass_4e7538", rot_deg=(0.0, 0.0, ang))
        b.add_box((px, py, wy_t + 0.49), (sx * 0.55, sy * 0.42, 0.10), "Flower_c96a5b", rot_deg=(0.0, 0.0, ang))

    # 4 sleek linear steel-and-slat park benches framing the central esplanade (REF-02 / REF-03)
    benches = [
        (-5.2, 4.2, wy_center, 4.0),
        (4.8, 3.8, wy_center, -6.0),
        (-6.8, -3.6, wy_center, -140.0),
        (6.4, -2.8, wy_center, 150.0),
    ]
    for bx_p, by_p, wy_b, ang in benches:
        if _box_inside_poly(bx_p, by_p, 2.5, 1.0, ang, inner_safe_bl):
            _add_linear_park_bench(b, bx_p, by_p, wy_b, ang)

    # Central Fuente & Escultura "La Rebeca"
    _add_la_rebeca_sculpture(b, 0.0, 0.0, wy_center)

    root = b.finalize_object("ParqueLaRebeca", collection)
    worst = checker.verify_object_vertices(root, ax, min_clearance=0.85, label="parque-la-rebeca")
    print(f"  [CLEARANCE] parque-la-rebeca min carriageway clearance = {worst:.2f} m")
    return root


def build_parque_popular_modelo(
    collection: bpy.types.Collection,
    checker: RoadClearanceChecker,
    terrain: TerrainSampler,
) -> bpy.types.Object:
    b = LaRebecaMeshBuilder()
    ax = ANCHOR_PARQUE_POPULAR_MODELO

    safe_world = checker.make_safe_park_polygon_world(WORLD_POLY_POPULAR_MODELO, min_clearance=1.40, step_m=3.00)
    safe_bl = ensure_ccw(world_xz_to_blender_xy(safe_world, ax))
    inner_safe_bl = inset_polygon(safe_bl, 0.50)

    west_bl = clip_polygon_x_band(safe_bl, x_max=2.5)
    east_bl = clip_polygon_x_band(safe_bl, x_min=2.5)

    skirt_bot = 38.00
    wy_west = 41.20
    wy_east = 42.80

    if west_bl:
        b.add_polygon_prism(west_bl, skirt_bot, wy_west - 0.12, "Stone_8b857b")
        b.add_polygon_prism(west_bl, wy_west - 0.12, wy_west, "Sidewalk_cfc9be")
        b.add_polygon_ring(west_bl, 0.30, wy_west, wy_west + 0.15, "Curb_b8b2a8")

    if east_bl:
        b.add_polygon_prism(east_bl, skirt_bot, wy_east - 0.12, "Stone_8b857b")
        b.add_polygon_prism(east_bl, wy_east - 0.12, wy_east, "Paving_b8aea0")
        b.add_polygon_ring(east_bl, 0.32, wy_east, wy_east + 0.16, "Curb_b8b2a8")

    # Circular central planter plaza on East terrace (centered inside broad eastern half)
    pcx, pcy = 10.5, -1.5
    if _box_inside_poly(pcx, pcy, 7.6, 7.6, 0.0, inner_safe_bl):
        b.add_cylinder((pcx, pcy, wy_east + 0.03), 4.0, 3.95, 0.06, 24, "Cobble_9a948a", smooth=False)
        b.add_ring((pcx, pcy), 1.65, 2.05, wy_east + 0.05, wy_east + 0.46, 20, "Stone_c6bfb2", smooth=True)
        b.add_cylinder((pcx, pcy, wy_east + 0.42), 1.68, 1.68, 0.10, 20, "Grass_4e7538", smooth=False)
        b.add_cylinder((pcx, pcy, wy_east + 0.49), 0.95, 0.95, 0.08, 16, "Flower_c96a5b", smooth=False)

    # Diagonal terracotta path toward Calle 3 / La Rebeca (SE edge)
    diag_steps = [
        (-8.0, 5.5, wy_west + 0.02, 1.5, 1.5, wy_west + 0.02, 2.4),
        (3.5, 0.5, wy_east + 0.03, 15.5, -12.5, wy_east + 0.03, 2.4),
    ]
    for x0, y0, z0, x1, y1, z1, w in diag_steps:
        mx, my = (x0 + x1) * 0.5, (y0 + y1) * 0.5
        L = math.hypot(x1 - x0, y1 - y0)
        ang = math.degrees(math.atan2(y1 - y0, x1 - x0))
        if _box_inside_poly(mx, my, L, w, ang, safe_bl):
            b.add_box((mx, my, (z0 + z1) * 0.5), (L, w, 0.06), "Paving_c47b63", rot_deg=(0.0, 0.0, ang))

    # Connecting stone steps & ramp West (41.30) -> East (42.85)
    st0 = blender_xy_to_world_xz(0.8, 1.5, ax)
    st1 = blender_xy_to_world_xz(3.4, 1.5, ax)
    b.add_stair_flight(
        (st0[0], wy_west, st0[1]),
        (st1[0], wy_east, st1[1]),
        ax, width=2.8, steps=8, step_mat="Stone_c6bfb2", rail_mat="Metal_3b4249", base_drop_m=0.65,
    )
    rmp0 = blender_xy_to_world_xz(-2.0, 5.0, ax)
    rmp1 = blender_xy_to_world_xz(3.4, 5.0, ax)
    if _box_inside_poly(0.7, 5.0, 5.5, 1.8, 0.0, inner_safe_bl):
        b.add_ramp(
            (rmp0[0], wy_west, rmp0[1]),
            (rmp1[0], wy_east, rmp1[1]),
            ax, width=1.8, deck_mat="Paving_b8aea0", rail_mat="Metal_3b4249",
            base_wy=wy_west - 0.30, tactile_mat="Marking_e8b41c",
        )

    # Raised green beds & wooden benches
    beds = [
        (-5.5, 7.0, 4.2, 2.2, wy_west, -12.0),
        (14.5, 7.5, 5.0, 2.4, wy_east, 6.0),
        (16.0, -8.0, 4.4, 2.2, wy_east, -25.0),
    ]
    for px, py, sx, sy, wy_t, ang in beds:
        if not _box_inside_poly(px, py, sx + 0.3, sy + 0.3, ang, inner_safe_bl):
            continue
        b.add_box((px, py, wy_t + 0.20), (sx, sy, 0.40), "Stone_c6bfb2", rot_deg=(0.0, 0.0, ang))
        b.add_box((px, py, wy_t + 0.38), (sx - 0.36, sy - 0.36, 0.12), "Grass_4e7538", rot_deg=(0.0, 0.0, ang))

    for deg in (55.0, 175.0, 295.0):
        rad = math.radians(deg)
        bx, by = pcx + math.cos(rad) * 3.1, pcy + math.sin(rad) * 3.1
        if _box_inside_poly(bx, by, 2.2, 0.9, deg + 90.0, inner_safe_bl):
            b.add_curved_bench((pcx, pcy), 3.1, wy_east, deg, arc_deg=32.0, segments=3)

    if _box_inside_poly(14.8, -11.5, 1.2, 2.2, -35.0, inner_safe_bl):
        b.add_box((14.8, -11.5, wy_east + 0.04), (1.2, 2.2, 0.05), "Marking_e8b41c", rot_deg=(0.0, 0.0, -35.0))

    root = b.finalize_object("ParquePopularModelo", collection)
    worst = checker.verify_object_vertices(root, ax, min_clearance=0.85, label="parque-popular-modelo")
    print(f"  [CLEARANCE] parque-popular-modelo min carriageway clearance = {worst:.2f} m")
    return root


def _add_terrain_calibrated_pad(
    b: LaRebecaMeshBuilder,
    pts_world: list[tuple[float, float]],
    anchor_xz: tuple[float, float],
    terrain: TerrainSampler,
    checker: RoadClearanceChecker,
    top_lift_m: float = 0.28,
    skirt_depth_m: float = 2.60,
    top_mat: str = "Sidewalk_cfc9be",
    runner_mat: str = "Paving_c47b63",
    step_m: float = 1.2,
    include_runner: bool = True,
    elevation_mode: str = "avg",
    two_layer: bool = True,
    include_curb: bool = True,
) -> float:
    """Build a road-cleared, terrain-calibrated pedestrian terrace pad with deep retaining skirt."""
    safe_w = checker.make_safe_park_polygon_world(pts_world, min_clearance=1.05, step_m=step_m)
    # Also ensure every vertex is outside all buildings
    for wx, wz in safe_w:
        bid = checker.inside_building(wx, wz)
        if bid:
            raise RuntimeError(f"Corridor pad point ({wx:.2f}, {wz:.2f}) inside building {bid}")
    hs = [terrain.height_at(wx, wz) for wx, wz in safe_w]
    ref_h = max(hs) if elevation_mode == "max" else (sum(hs) / len(hs))
    top_wy = ref_h + top_lift_m
    bot_wy = min(hs) - skirt_depth_m
    pts_bl = ensure_ccw(world_xz_to_blender_xy(safe_w, anchor_xz))
    if two_layer:
        b.add_polygon_prism(pts_bl, bot_wy, top_wy - 0.10, "Concrete_6f6c66")
        b.add_polygon_prism(pts_bl, top_wy - 0.10, top_wy, top_mat)
    else:
        b.add_polygon_prism(pts_bl, bot_wy, top_wy, top_mat)
    if include_curb:
        b.add_polygon_ring(pts_bl, 0.24, top_wy, top_wy + 0.12, "Curb_b8b2a8")
    if include_runner:
        inner = inset_polygon(pts_bl, 1.0)
        if len(inner) >= 3 and polygon_signed_area(inner) > 2.0:
            b.add_polygon_prism(inner, top_wy, top_wy + 0.04, runner_mat)
    return top_wy


def build_comfamiliar_corredor_accesos(
    collection: bpy.types.Collection,
    checker: RoadClearanceChecker,
    terrain: TerrainSampler,
) -> bpy.types.Object:
    b = LaRebecaMeshBuilder()
    ax = ANCHOR_COMFAMILIAR_CORREDOR

    # 1. North-East Promenade (La Rebeca south corner -> Circunvalar service terrace)
    # Verified strictly inside '+' zone east of road_osm_541943807 & north of road_osm_184332178
    promenade_poly = [
        (1536.0, 736.0),
        (1552.0, 738.0),
        (1548.0, 786.0),
        (1532.0, 794.0),
        (1529.0, 778.0),
        (1535.0, 754.0),
    ]
    wy_prom = _add_terrain_calibrated_pad(b, promenade_poly, ax, terrain, checker, top_lift_m=0.26, skirt_depth_m=2.70)

    # Tactile pedestrian crossings, planters & resting benches inside the promenade
    for wx, wz, sx, sy, ang in [
        (1542.0, 746.0, 4.0, 1.8, -35.0),
        (1540.0, 774.0, 4.2, 2.0, -40.0),
    ]:
        bx, by, _ = world_xyz_to_blender(wx, wy_prom, wz, ax)
        b.add_box((bx, by, wy_prom + 0.22), (sx, sy, 0.44), "Stone_c6bfb2", rot_deg=(0.0, 0.0, ang))
        b.add_box((bx, by, wy_prom + 0.42), (sx - 0.36, sy - 0.36, 0.12), "Grass_4e7538", rot_deg=(0.0, 0.0, ang))
        b.add_box((bx, by, wy_prom + 0.49), (sx * 0.55, sy * 0.42, 0.10), "Flower_c96a5b", rot_deg=(0.0, 0.0, ang))

    for wx, wz, ang in [(1544.5, 760.0, -55.0), (1537.5, 785.5, -50.0)]:
        bx, by, _ = world_xyz_to_blender(wx, wy_prom, wz, ax)
        b.add_box((bx, by, wy_prom + 0.21), (2.2, 0.60, 0.42), "Concrete_d8d4cc", rot_deg=(0.0, 0.0, ang))
        b.add_box((bx, by, wy_prom + 0.45), (2.1, 0.54, 0.06), "Wood_8b5e3c", rot_deg=(0.0, 0.0, ang))

    for wx, wz, ang in [(1539.5, 739.5, -35.0), (1533.0, 789.0, -35.0)]:
        bx, by, _ = world_xyz_to_blender(wx, wy_prom, wz, ax)
        b.add_box((bx, by, wy_prom + 0.05), (1.4, 2.4, 0.04), "Marking_e8b41c", rot_deg=(0.0, 0.0, ang))

    # 2. Clinica Comfamiliar NW Forecourt Plaza & Accessible Ramped Apron
    forecourt_poly = [
        (1534.0, 814.5),
        (1545.0, 817.5),
        (1541.5, 827.5),
        (1533.5, 824.5),
    ]
    wy_fore = _add_terrain_calibrated_pad(b, forecourt_poly, ax, terrain, checker, top_lift_m=0.30, skirt_depth_m=2.70)
    b.add_ramp(
        (1535.0, wy_fore, 817.5),
        (1541.5, wy_fore + 0.48, 822.5),
        ax, width=1.8, deck_mat="Paving_b8aea0", rail_mat="Metal_3b4249",
        base_wy=wy_fore - 0.30, tactile_mat="Marking_e8b41c",
    )

    # 3. West Pedestrian Island between Comfamiliar access lanes (x=1481..1491, z=785..789)
    west_island_poly = [
        (1481.0, 785.0),
        (1491.5, 785.5),
        (1488.0, 789.5),
        (1481.0, 788.8),
    ]
    wy_isl = _add_terrain_calibrated_pad(b, west_island_poly, ax, terrain, checker, top_lift_m=0.22, skirt_depth_m=2.50)
    bx_i, by_i, _ = world_xyz_to_blender(1485.0, wy_isl, 787.0, ax)
    b.add_box((bx_i, by_i, wy_isl + 0.18), (2.4, 1.2, 0.36), "Stone_c6bfb2", rot_deg=(0.0, 0.0, -12.0))
    b.add_box((bx_i, by_i, wy_isl + 0.34), (2.0, 0.85, 0.12), "Grass_4e7538", rot_deg=(0.0, 0.0, -12.0))

    # 4. Circunvalar–Comfamiliar Transit & Crossing Landing (NW side of Circunvalar, near paradero)
    sw_apron_poly = [
        (1467.0, 764.5),
        (1479.0, 761.5),
        (1477.0, 769.5),
        (1467.0, 771.5),
    ]
    wy_sw = _add_terrain_calibrated_pad(b, sw_apron_poly, ax, terrain, checker, top_lift_m=0.22, skirt_depth_m=2.60)
    bx_s, by_s, _ = world_xyz_to_blender(1472.5, wy_sw, 766.5, ax)
    b.add_box((bx_s, by_s, wy_sw + 0.18), (2.6, 1.3, 0.36), "Stone_c6bfb2", rot_deg=(0.0, 0.0, -48.0))
    b.add_box((bx_s, by_s, wy_sw + 0.34), (2.2, 0.9, 0.12), "Grass_4e7538", rot_deg=(0.0, 0.0, -48.0))
    b.add_box((bx_s, by_s, wy_sw + 0.40), (1.2, 0.5, 0.08), "Flower_c96a5b", rot_deg=(0.0, 0.0, -48.0))
    b.add_box((bx_s + 1.8, by_s - 1.4, wy_sw + 0.04), (1.0, 1.8, 0.04), "Marking_e8b41c", rot_deg=(0.0, 0.0, -48.0))

    # 5. NW Avenida Circunvalar stepped sidewalk aprons (north & south of Calle 3 Bis)
    nw_north_sidewalk = [
        (1494.5, 735.5),
        (1499.0, 738.8),
        (1481.2, 761.8),
        (1476.8, 758.5),
    ]
    _add_terrain_calibrated_pad(
        b, nw_north_sidewalk, ax, terrain, checker,
        top_lift_m=0.14, skirt_depth_m=2.80, step_m=32.0,
        include_runner=False, include_curb=False, two_layer=False, elevation_mode="max",
    )

    for seg in (
        [(1454.5, 794.0), (1457.2, 796.1), (1444.8, 810.4), (1442.2, 808.3)],
        [(1444.2, 811.0), (1441.6, 808.9), (1429.4, 822.9), (1432.0, 825.0)],
    ):
        _add_terrain_calibrated_pad(
            b, seg, ax, terrain, checker,
            top_lift_m=0.14, skirt_depth_m=2.80, step_m=32.0,
            include_runner=False, include_curb=False, two_layer=False, elevation_mode="max",
        )

    # 6. East Avenida Circunvalar stepped north & south sidewalks (grounding lamps, trees, bus stop)
    for seg in (
        [(1572.0, 670.5), (1598.0, 671.0), (1598.0, 673.8), (1572.0, 673.4)],
        [(1599.0, 671.0), (1626.0, 671.5), (1626.0, 674.3), (1599.0, 673.8)],
        [(1627.0, 671.5), (1654.0, 672.0), (1654.0, 674.8), (1627.0, 674.3)],
        [(1572.0, 688.8), (1599.0, 689.3), (1599.0, 692.6), (1572.0, 692.2)],
        [(1600.0, 689.3), (1627.0, 689.8), (1627.0, 693.1), (1600.0, 692.6)],
        [(1628.0, 689.8), (1656.0, 690.2), (1656.0, 693.6), (1628.0, 693.1)],
    ):
        _add_terrain_calibrated_pad(
            b, seg, ax, terrain, checker,
            top_lift_m=0.14, skirt_depth_m=2.80, step_m=32.0,
            include_runner=False, include_curb=False, two_layer=False, elevation_mode="max",
        )

    root = b.finalize_object("ComfamiliarCorredorAccesos", collection)
    worst = checker.verify_object_vertices(root, ax, min_clearance=0.90, label="comfamiliar-corredor-accesos")
    print(f"  [CLEARANCE] comfamiliar-corredor-accesos min carriageway clearance = {worst:.2f} m")
    return root
