"""Environment builders for Parque Arboleda Plaza, Circunvalar Frontage & Hillside Plinth (Pereira 2050).

CRITICAL CONTRACT:
- Fixed world anchor `(anchorX, 0, anchorZ)`: DO NOT call `normalize_hierarchy_pivot`.
- Blender coordinates: `(wx - ax, -(wz - az), wy)` so `export_yup=True` places every vertex
  at `(wx - ax, wy, wz - az)` in Three.js.
- Every mesh vertex is programmatically verified to stay >= 0.85 m clear of all non-pedestrian
  road carriageways.
"""

from __future__ import annotations

import bpy

from geometry_utils import (
    ArboledaMeshBuilder,
    RoadClearanceChecker,
    TerrainSampler,
    ensure_ccw,
    world_xyz_to_blender,
    world_xz_to_blender_xy,
)

ANCHOR_PARQUE_ARBOLEDA_ENTORNO: tuple[float, float] = (1200.0, 765.0)


def _clamp_safe_world_pt(
    wx: float,
    wz: float,
    checker: RoadClearanceChecker,
    fallback_wx: float,
    fallback_wz: float,
    min_clearance: float = 0.95,
) -> tuple[float, float]:
    c, _, _ = checker.clearances(wx, wz)
    if c >= min_clearance:
        return (wx, wz)
    vx, vz = fallback_wx - wx, fallback_wz - wz
    steps = 40
    for i in range(1, steps + 1):
        t = i / steps
        tx, tz = wx + vx * t, wz + vz * t
        tc, _, _ = checker.clearances(tx, tz)
        if tc >= min_clearance:
            return (tx, tz)
    return (fallback_wx, fallback_wz)


def build_parque_arboleda_entorno(
    collection: bpy.types.Collection,
    checker: RoadClearanceChecker,
    terrain: TerrainSampler,
) -> bpy.types.Object:
    b = ArboledaMeshBuilder()
    ax, az = ANCHOR_PARQUE_ARBOLEDA_ENTORNO

    # ------------------------------------------------------------------
    # 1. South Circunvalar Plazoleta & North Sidewalk (X = 1166..1242, Z = 836..856)
    # ------------------------------------------------------------------
    # Build safe polygon staying >= 0.95 m north of Av. Circunvalar (375279947) & west of Calle 5
    raw_plaza_world = [
        (1167.0, 832.0),
        (1179.5, 833.0),
        (1180.5, 837.5),
        (1209.5, 840.2),
        (1210.0, 843.8),
        (1220.2, 844.2),
        (1222.2, 838.0),
        (1240.0, 839.8),
        (1241.5, 855.8),
        (1214.5, 853.2),
        (1195.0, 851.8),
        (1166.5, 848.8),
    ]
    safe_plaza_world = [
        _clamp_safe_world_pt(px, pz, checker, 1205.0, 844.0, min_clearance=0.95)
        for px, pz in raw_plaza_world
    ]
    plaza_bl = ensure_ccw(world_xz_to_blender_xy(safe_plaza_world, ANCHOR_PARQUE_ARBOLEDA_ENTORNO))
    # Plaza slab top at 26.85 m, deep concrete skirt down to 23.2 m (bridges SRTM dip cleanly)
    b.add_polygon_prism(plaza_bl, 23.20, 26.55, "Concrete_5f5c57")
    b.add_polygon_prism(plaza_bl, 26.55, 26.85, "Sidewalk_c8c3b8")

    # Elevated front terrace platform directly in front of Level 1 storefronts (y = 27.10 m)
    raw_terrace_world = [
        (1172.0, 832.5),
        (1180.0, 833.2),
        (1180.5, 837.5),
        (1209.5, 840.0),
        (1210.0, 844.2),
        (1220.2, 844.4),
        (1222.2, 838.2),
        (1239.5, 839.8),
        (1239.5, 847.2),
        (1221.5, 846.8),
        (1209.0, 846.4),
        (1171.8, 842.0),
    ]
    safe_terrace_world = [
        _clamp_safe_world_pt(px, pz, checker, 1205.0, 841.0, min_clearance=1.05)
        for px, pz in raw_terrace_world
    ]
    terrace_bl = ensure_ccw(world_xz_to_blender_xy(safe_terrace_world, ANCHOR_PARQUE_ARBOLEDA_ENTORNO))
    b.add_polygon_prism(terrace_bl, 26.60, 27.10, "Paving_a8a39a")

    # Main Pedestrian Portal Granite Stair Flight (X = 1210.5..1219.0, Z = 852.4 -> 844.4)
    b.add_stair_flight(
        (1214.8, 26.85, 852.2),
        (1214.8, 27.12, 844.5),
        ANCHOR_PARQUE_ARBOLEDA_ENTORNO,
        width=7.4,
        steps=4,
        step_mat="Stone_4b4f54",
        rail_mat="Metal_24282c",
        base_drop_m=0.80,
    )

    # 2024-2025 Dark Charcoal Concrete Ramp & Stepped Tropical Planters (West of main portal)
    b.add_ramp(
        (1196.0, 26.85, 849.2),
        (1209.5, 27.12, 845.2),
        ANCHOR_PARQUE_ARBOLEDA_ENTORNO,
        width=2.3,
        deck_mat="Concrete_3d4044",
        rail_mat="Metal_24282c",
        base_wy=26.20,
        tactile_mat="Marking_e8b41c",
    )
    # Dark charcoal stepped planters with Monstera/tropical foliage flanking ramp & SE terrace
    for px, pz, pw, pd in (
        (1202.0, 847.8, 7.6, 1.4),
        (1188.0, 844.5, 9.0, 1.4),
        (1228.5, 847.8, 9.2, 1.5),
    ):
        bx, by, _ = world_xyz_to_blender(px, 27.0, pz, ANCHOR_PARQUE_ARBOLEDA_ENTORNO)
        b.add_box((bx, by, 27.05), (pw, pd, 0.85), "Concrete_3d4044", rot_deg=(0.0, 0.0, -6.65))
        b.add_box((bx, by, 27.58), (pw - 0.3, pd - 0.3, 0.36), "Leaf_3b6e3a", rot_deg=(0.0, 0.0, -6.65))

    # SE Corner Crepes & Waffles outdoor terrace stairs & glass rail
    b.add_stair_flight(
        (1231.0, 26.85, 853.2),
        (1231.0, 27.12, 846.8),
        ANCHOR_PARQUE_ARBOLEDA_ENTORNO,
        width=5.2,
        steps=4,
        step_mat="Stone_4b4f54",
        rail_mat="Metal_24282c",
        base_drop_m=0.80,
    )

    # Yellow & black safety bollards along North Av. Circunvalar curb (verified REF-11 Mapillary)
    for idx in range(11):
        wx = 1170.0 + idx * 6.8
        wz = 848.8 + (wx - 1170.0) * 0.095
        c, _, _ = checker.clearances(wx, wz)
        if c >= 1.15:
            bx, by, _ = world_xyz_to_blender(wx, 26.85, wz, ANCHOR_PARQUE_ARBOLEDA_ENTORNO)
            b.add_cylinder((bx, by, 27.28), 0.08, 0.07, 0.86, 8, "Marking_e8b41c", smooth=True)
            b.add_cylinder((bx, by, 27.64), 0.085, 0.085, 0.14, 8, "Metal_24282c", smooth=True)

    # ------------------------------------------------------------------
    # 2. Opposite (South) Sidewalk & Stepped Planters (REF-05 Enterate Pereira)
    # ------------------------------------------------------------------
    raw_south_walk = [
        (1166.0, 864.5),
        (1240.0, 871.5),
        (1239.5, 876.0),
        (1165.5, 869.0),
    ]
    safe_south_walk = [
        _clamp_safe_world_pt(px, pz, checker, px, pz + 3.0, min_clearance=0.95)
        for px, pz in raw_south_walk
    ]
    south_bl = ensure_ccw(world_xz_to_blender_xy(safe_south_walk, ANCHOR_PARQUE_ARBOLEDA_ENTORNO))
    b.add_polygon_prism(south_bl, 25.00, 28.60, "Concrete_5f5c57")
    b.add_polygon_prism(south_bl, 28.60, 28.95, "Sidewalk_c8c3b8")
    # Stepped light concrete planter wall on south sidewalk edge (visible in REF-05)
    for px, pz in ((1184.0, 870.2), (1216.0, 873.0)):
        c, _, _ = checker.clearances(px, pz)
        if c >= 1.2:
            bx, by, _ = world_xyz_to_blender(px, 28.95, pz, ANCHOR_PARQUE_ARBOLEDA_ENTORNO)
            b.add_box((bx, by, 29.25), (10.5, 1.4, 0.65), "Concrete_d8d4cc", rot_deg=(0.0, 0.0, -6.5))
            b.add_box((bx, by, 29.62), (9.8, 1.0, 0.25), "Grass_4e7538", rot_deg=(0.0, 0.0, -6.5))

    # ------------------------------------------------------------------
    # 3. North Hillside Retaining Plinth & Carrera 12 Bis Sidewalk (Z = 677.5..692)
    # ------------------------------------------------------------------
    # Closes the 14.48..16.54 m slope gap beneath NE corner (v20..v22) strictly inside parcel
    raw_north_plinth = [
        (1156.0, 680.2),
        (1242.5, 686.2),
        (1239.0, 708.0),
        (1152.0, 702.0),
    ]
    safe_north_plinth = [
        _clamp_safe_world_pt(px, pz, checker, px, pz + 4.0, min_clearance=0.95)
        for px, pz in raw_north_plinth
    ]
    north_plinth_bl = ensure_ccw(world_xz_to_blender_xy(safe_north_plinth, ANCHOR_PARQUE_ARBOLEDA_ENTORNO))
    b.add_polygon_prism(north_plinth_bl, 12.80, 17.05, "Concrete_5f5c57")

    # Carrera 12 Bis North Sidewalk belt (Z = 677.4 .. 680.5)
    raw_north_walk = [
        (1153.0, 677.6),
        (1242.0, 683.8),
        (1241.5, 686.4),
        (1152.5, 680.4),
    ]
    safe_north_walk = [
        _clamp_safe_world_pt(px, pz, checker, px, pz + 3.0, min_clearance=0.95)
        for px, pz in raw_north_walk
    ]
    north_walk_bl = ensure_ccw(world_xz_to_blender_xy(safe_north_walk, ANCHOR_PARQUE_ARBOLEDA_ENTORNO))
    n_top = min(terrain.height_at(1195.0, 682.0) + 0.18, 16.95)
    b.add_polygon_prism(north_walk_bl, 13.00, n_top - 0.12, "Concrete_5f5c57")
    b.add_polygon_prism(north_walk_bl, n_top - 0.12, n_top, "Sidewalk_c8c3b8")

    # ------------------------------------------------------------------
    # 4. East Calle 5 Sidewalk Strip (X = 1239.9..1243.4, Z = 747..855)
    # ------------------------------------------------------------------
    raw_east_walk = [
        (1240.0, 747.5),
        (1243.2, 747.5),
        (1242.6, 855.0),
        (1239.8, 855.0),
    ]
    safe_east_walk = [
        _clamp_safe_world_pt(px, pz, checker, px - 2.0, pz, min_clearance=0.95)
        for px, pz in raw_east_walk
    ]
    east_walk_bl = ensure_ccw(world_xz_to_blender_xy(safe_east_walk, ANCHOR_PARQUE_ARBOLEDA_ENTORNO))
    b.add_polygon_prism(east_walk_bl, 22.50, 26.85, "Concrete_5f5c57")
    b.add_polygon_prism(east_walk_bl, 26.85, 27.05, "Sidewalk_c8c3b8")

    root = b.finalize_object("ParqueArboledaEntorno", collection)
    worst = checker.verify_object_vertices(root, ANCHOR_PARQUE_ARBOLEDA_ENTORNO, min_clearance=0.85, label="parque-arboleda-entorno")
    print(f"[parque-arboleda-entorno] min carriageway clearance = {worst:.3f} m")
    return root
