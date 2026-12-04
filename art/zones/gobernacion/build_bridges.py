"""Bridge substructure & Parque Olaya civic environment builders (Pereira 2050).

CRITICAL CONTRACT:
- Fixed world anchors `(anchorX, 0, anchorZ)`: DO NOT call `normalize_hierarchy_pivot`.
- Blender coordinates: `(wx - ax, -(wz - az), wy)` so `export_yup=True` places every vertex
  at `(wx - ax, wy, wz - az)` in Three.js.
- ZERO duplicated pavement: bridge box girders & under-deck stringers have their TOP surface
  strictly at `deckY - 0.18 m`. Exterior parapets & trusses sit strictly outside `±(width/2 + 0.18 m)`.
- All piers, columns & retaining walls keep `>= 1.20 m` lateral clearance from lower carriageways.
"""

from __future__ import annotations

import math

import bpy

from geometry_utils import (
    GobernacionMeshBuilder,
    world_xyz_to_blender,
)

# Anchors from CONTRATO-COORDENADAS-ALTURAS.md §4
ANCHOR_COMPLEJO_1: tuple[float, float] = (160.0, 595.0)
ANCHOR_COMPLEJO_2: tuple[float, float] = (136.0, 827.0)
ANCHOR_PEATONAL_FERROCARRIL: tuple[float, float] = (275.0, 437.0)
ANCHOR_PEATONAL_BELALCAZAR: tuple[float, float] = (-75.0, 894.0)
ANCHOR_PARQUE_OLAYA: tuple[float, float] = (-40.0, 585.0)


# ---------------------------------------------------------------------------
# 1. Complejo 1 · Av. 30 de Agosto / Cra 13 / Megabús sobre Calle 17
# ---------------------------------------------------------------------------
def build_puente_av30_calle17(collection: bpy.types.Collection) -> bpy.types.Object:
    b = GobernacionMeshBuilder()
    ax = ANCHOR_COMPLEJO_1

    # 1a. road_osm_74583321 (w=7.0 m, Av. 30 de Agosto -> Cra 13)
    pts_74583321 = [
        (131.61, -17.60, 653.24),
        (137.37, -17.25, 650.46),
        (143.02, -16.85, 647.48),
        (147.78, -16.40, 644.14),
        (152.15, -16.40, 641.31),
        (158.10, -16.40, 636.19),
        (162.49, -16.42, 631.81),
        (167.47, -16.45, 625.86),
        (171.56, -16.48, 620.37),
        (189.47, -16.50, 589.16),
    ]
    b.add_bridge_box_girder(
        pts_74583321, ax, deck_width=7.0, box_depth=1.40,
        girder_mat="Concrete_9c9890", slab_mat="Concrete_c8c3ba",
        parapet_mat="Concrete_c8c3ba", rail_mat="Metal_3b4249",
        parapet_trim_end_m=10.0,
    )

    # 1b. road_osm_74583504 (w=7.0 m, Calle 16A -> oreja 74583967)
    pts_74583504 = [
        (192.58, -16.30, 546.13),
        (177.00, -16.35, 569.90),
        (156.92, -16.40, 600.60),
        (149.31, -16.80, 611.46),
    ]
    b.add_bridge_box_girder(
        pts_74583504, ax, deck_width=7.0, box_depth=1.40,
        girder_mat="Concrete_9c9890", slab_mat="Concrete_c8c3ba",
        parapet_mat="Concrete_c8c3ba", rail_mat="Metal_3b4249",
    )

    # 1c. road_osm_74584355 (w=7.0 m, rama puente hacia norte -> 78557470)
    # Outer (west) parapet only past the Y-fork so inner shared edge stays clear of 926279613
    pts_74584355 = [
        (189.47, -16.50, 589.16),
        (196.89, -16.75, 573.33),
        (199.92, -16.90, 567.23),
    ]
    b.add_bridge_box_girder(
        pts_74584355, ax, deck_width=7.0, box_depth=1.30,
        girder_mat="Concrete_9c9890", slab_mat="Concrete_c8c3ba",
        parapet_mat="Concrete_c8c3ba", rail_mat="Metal_3b4249",
        parapet_trim_start_m=11.0, rail_sides=(-1.0,), tight_slab=True,
    )

    # 1d. road_osm_926279613 (w=10.5 m, Carrera 13 -> 1053065784)
    # Outer (east) parapet only past the Y-fork; drop slab slightly at west split so it stays clear of lower 74584355
    pts_926279613 = [
        (189.47, -16.50, 589.16),
        (201.72, -16.38, 576.24),
        (208.04, -16.30, 569.62),
    ]
    b.add_bridge_box_girder(
        pts_926279613, ax, deck_width=7.8, box_depth=1.20,
        girder_mat="Concrete_9c9890", slab_mat="Concrete_c8c3ba",
        parapet_mat=None, rail_mat=None,
        top_drop=0.62, tight_slab=True,
    )
    b.add_bridge_box_girder(
        pts_926279613, ax, deck_width=10.5, box_depth=0.40,
        girder_mat="Concrete_9c9890", slab_mat="Concrete_c8c3ba",
        parapet_mat="Concrete_c8c3ba", rail_mat="Metal_3b4249",
        top_drop=0.62, parapet_trim_start_m=11.5, rail_sides=(1.0,), tight_slab=True,
    )

    # 1e. road_osm_560110755 (w=5.0 m, puente exclusivo Megabus sobre Calle 17)
    pts_560110755 = [
        (177.02, -16.50, 544.88),
        (167.59, -16.50, 544.43),
    ]
    b.add_bridge_box_girder(
        pts_560110755, ax, deck_width=5.0, box_depth=1.05,
        girder_mat="Concrete_9c9890", slab_mat="Concrete_c8c3ba",
        parapet_mat="Concrete_c8c3ba", rail_mat="Metal_3b4249",
    )

    # Structural piers strictly outside lower Calle 17 carriageways (>= 1.2 m clear)
    # Verified clearances from world.json:
    piers_c1 = [
        # (wx, wz, soffit_top_y, ground_bot_y, col_w, col_d, rot_deg)
        (138.00, 650.00, -18.55, -22.20, 1.30, 2.40, 32.0),   # 74583321 W approach pier (>=2.0m clear)
        (171.60, 620.40, -17.85, -22.60, 1.40, 2.80, -35.0),  # 74583321 E pier (6.15m clear)
        (180.50, 604.50, -17.88, -22.20, 1.40, 2.80, -30.0),  # 74583321 E pier (6.95m clear)
        (189.47, 589.16, -17.85, -21.80, 1.80, 3.20, -35.0),  # Junction hammerhead pier (7.57m clear)
        (196.89, 573.33, -18.00, -21.50, 1.30, 2.40, -25.0),  # 74584355 mid pier (3.31m clear)
        (201.72, 576.24, -17.70, -21.20, 1.50, 3.20, -45.0),  # 926279613 mid pier (3.90m clear)
        (185.00, 557.70, -17.70, -22.20, 1.40, 2.60, -33.0),  # 74583504 N pier (6.57m clear)
        (177.00, 569.90, -17.75, -22.40, 1.40, 2.60, -33.0),  # 74583504 mid pier (4.68m clear)
        (156.92, 600.60, -17.80, -22.85, 1.10, 1.90, -33.0),  # 74583504 median pier (2.09m center -> >=1.5m clear)
    ]
    for wx, wz, top_y, bot_y, cw, cd, rdeg in piers_c1:
        b.add_pier(wx, wz, top_y, bot_y, ax, cw, cd, rdeg, "Concrete_9c9890", "Concrete_6f6c66")

    # Retaining walls along Calle 17 depressed trench & loop 74583967 transition
    # 1. West retaining wall between 74583967 ramp (-16.8..-19.5 m) and Calle 17 trench (-22.5 m)
    b.add_retaining_wall(
        points_world_xz=[(144.6, 628.0), (142.8, 634.5), (140.8, 647.5), (139.0, 660.0)],
        top_ys=[-17.40, -18.10, -19.20, -20.00],
        bottom_ys=[-22.90, -22.90, -22.90, -22.90],
        anchor_xz=ax, thickness=0.65, wall_mat="Concrete_6f6c66", cap_mat="Concrete_c8c3ba",
    )
    # 2. North-West trench flank wall (west of 375276875)
    b.add_retaining_wall(
        points_world_xz=[(161.2, 554.0), (160.2, 562.0)],
        top_ys=[-17.20, -17.50],
        bottom_ys=[-22.85, -22.85],
        anchor_xz=ax, thickness=0.65, wall_mat="Concrete_6f6c66", cap_mat="Concrete_c8c3ba",
    )
    # 3. North-East trench flank wall (east of 375276875, south of Megabus bridge)
    b.add_retaining_wall(
        points_world_xz=[(178.5, 554.0), (176.6, 565.0), (174.8, 576.0)],
        top_ys=[-17.00, -17.30, -17.60],
        bottom_ys=[-22.85, -22.85, -22.85],
        anchor_xz=ax, thickness=0.65, wall_mat="Concrete_6f6c66", cap_mat="Concrete_c8c3ba",
    )
    # 4. South-East trench flank wall (east of 1057382267)
    b.add_retaining_wall(
        points_world_xz=[(170.5, 616.0), (168.8, 630.0), (167.2, 644.0), (163.5, 665.0)],
        top_ys=[-18.20, -18.50, -19.00, -20.20],
        bottom_ys=[-22.90, -22.90, -22.90, -22.90],
        anchor_xz=ax, thickness=0.65, wall_mat="Concrete_6f6c66", cap_mat="Concrete_c8c3ba",
    )
    # 5. Megabus bridge abutment wingwalls (flanking 375276875 outside +-6.2 m)
    for sign_z in (-1.0, 1.0):
        wz_wing = 544.65 + sign_z * 3.35
        b.add_retaining_wall(
            points_world_xz=[(177.2, wz_wing), (180.5, wz_wing)],
            top_ys=[-16.95, -17.00],
            bottom_ys=[-22.60, -21.80],
            anchor_xz=ax, thickness=0.50, wall_mat="Concrete_6f6c66", cap_mat="Concrete_c8c3ba",
        )
        b.add_retaining_wall(
            points_world_xz=[(163.4, wz_wing), (160.2, wz_wing)],
            top_ys=[-16.95, -17.00],
            bottom_ys=[-22.60, -21.80],
            anchor_xz=ax, thickness=0.50, wall_mat="Concrete_6f6c66", cap_mat="Concrete_c8c3ba",
        )

    return b.finalize_object("PuenteAv30Calle17Estructura", collection)


# ---------------------------------------------------------------------------
# 2. Complejo 2 · Puentes gemelos Calle 17 sobre Avenida Belalcázar
# ---------------------------------------------------------------------------
def build_puente_calle17_belalcazar(collection: bpy.types.Collection) -> bpy.types.Object:
    b = GobernacionMeshBuilder()
    ax = ANCHOR_COMPLEJO_2

    # 2a. road_osm_78557468 (West carriageway, w=7.0 m)
    pts_w = [
        (133.22, -32.60, 798.91),
        (131.60, -32.72, 815.21),
        (130.47, -32.80, 826.57),
        (127.68, -33.00, 854.61),
    ]
    b.add_bridge_box_girder(
        pts_w, ax, deck_width=7.0, box_depth=1.30,
        girder_mat="Concrete_9c9890", slab_mat="Concrete_c8c3ba",
        parapet_mat="Concrete_c8c3ba", rail_mat="Metal_3b4249",
    )

    # 2b. road_osm_78604350 (East carriageway, w=10.5 m)
    pts_e = [
        (143.39, -32.40, 799.46),
        (141.63, -32.58, 815.81),
        (140.46, -32.70, 826.59),
        (137.36, -33.00, 855.36),
    ]
    b.add_bridge_box_girder(
        pts_e, ax, deck_width=10.5, box_depth=1.30,
        girder_mat="Concrete_9c9890", slab_mat="Concrete_c8c3ba",
        parapet_mat="Concrete_c8c3ba", rail_mat="Metal_3b4249",
    )

    # Piers north (z ~ 806.5) & south (z ~ 836.5) strictly outside Av. Belalcázar (z in [810..832])
    piers_c2 = [
        (132.46, 806.50, -33.90, -39.10, 1.30, 2.80, -6.0),  # West bridge N pier (3.6m+ clear)
        (142.63, 806.50, -33.75, -39.10, 1.40, 3.80, -6.0),  # East bridge N pier (3.7m clear from Belalcazar)
        (129.48, 836.50, -34.10, -39.10, 1.30, 2.80, -6.0),  # West bridge S pier (4.0m+ clear)
        (139.40, 836.50, -34.05, -39.10, 1.40, 3.80, -6.0),  # East bridge S pier (4.2m+ clear)
    ]
    for wx, wz, top_y, bot_y, cw, cd, rdeg in piers_c2:
        b.add_pier(wx, wz, top_y, bot_y, ax, cw, cd, rdeg, "Concrete_9c9890", "Concrete_6f6c66")

    # Abutment retaining walls & wingwalls framing north & south slopes
    # North abutment flanks (outside +-width/2 + 0.35 m)
    b.add_retaining_wall(
        points_world_xz=[(128.4, 799.2), (127.8, 805.2)],
        top_ys=[-32.78, -33.30], bottom_ys=[-39.20, -39.20],
        anchor_xz=ax, thickness=0.60, wall_mat="Concrete_6f6c66", cap_mat="Concrete_c8c3ba",
    )
    b.add_retaining_wall(
        points_world_xz=[(149.2, 799.8), (148.6, 805.8)],
        top_ys=[-32.58, -33.10], bottom_ys=[-39.20, -39.20],
        anchor_xz=ax, thickness=0.60, wall_mat="Concrete_6f6c66", cap_mat="Concrete_c8c3ba",
    )
    # South abutment flanks
    b.add_retaining_wall(
        points_world_xz=[(123.5, 845.0), (122.9, 854.0)],
        top_ys=[-33.40, -33.18], bottom_ys=[-39.20, -39.20],
        anchor_xz=ax, thickness=0.60, wall_mat="Concrete_6f6c66", cap_mat="Concrete_c8c3ba",
    )
    b.add_retaining_wall(
        points_world_xz=[(144.4, 845.0), (144.0, 854.0)],
        top_ys=[-33.55, -33.30], bottom_ys=[-39.20, -39.20],
        anchor_xz=ax, thickness=0.60, wall_mat="Concrete_6f6c66", cap_mat="Concrete_c8c3ba",
    )

    return b.finalize_object("PuenteCalle17BelalcazarEstructura", collection)


# ---------------------------------------------------------------------------
# 3. Peatonal Av. del Ferrocarril — road_osm_511373432
# ---------------------------------------------------------------------------
def build_puente_peatonal_ferrocarril(collection: bpy.types.Collection) -> bpy.types.Object:
    b = GobernacionMeshBuilder()
    ax = ANCHOR_PEATONAL_FERROCARRIL

    # Contract elevations from CONTRATO §2.3:
    # node 0 (260.71, 411.15) = -15.92 m (terrain)
    # nodes 1..5 = -10.30 m (deck)
    # node 6 (305.80, 462.19) = -13.64 m (terrain)
    n0 = (260.71, -15.92, 411.15)
    n1 = (246.76, -10.30, 423.71)
    n2 = (246.07, -10.30, 425.42)
    n3 = (246.75, -10.30, 427.58)
    n4 = (256.94, -10.30, 433.29)
    n5 = (293.47, -10.30, 454.95)
    n6 = (305.80, -13.64, 462.19)

    # Clear main pedestrian truss span across Av. Ferrocarril & Megabus (n4 -> n5)
    b.add_pedestrian_truss_span(
        n4, n5, ax, deck_width=3.0,
        under_mat="Concrete_9c9890", truss_mat="Metal_9aa2aa",
        top_drop=0.18, truss_offset=0.22, truss_height=1.30, bay_length=3.2,
    )
    # North elevated walkway & elbow under-deck girder (n1..n4, outer-side rail only around sharp elbow)
    b.add_bridge_box_girder(
        [n1, n2, n3, n4], ax, deck_width=2.8, box_depth=0.55,
        girder_mat="Concrete_9c9890", slab_mat="Concrete_c8c3ba",
        parapet_mat=None, rail_mat="Metal_9aa2aa",
        top_drop=0.38, parapet_offset=0.35, rail_sides=(1.0,), tight_slab=True,
    )

    # North ramp / stair substructure descending from n1 (-10.30) to n0 (-15.92)
    # Trim slightly before n1 elbow and keep horizontal step treads strictly below deckY - 0.18 m
    n0_sub = (n0[0], n0[1] - 0.95, n0[2])
    n1_sub = (n1[0] + 1.0, n1[1] - 0.95, n1[2] - 0.9)
    b.add_stair_flight(
        n0_sub, n1_sub, ax, width=2.8, steps=24,
        step_mat="Concrete_c8c3ba", rail_mat="Metal_9aa2aa", base_drop_m=0.55, rail_offset=0.32,
    )
    # South stair / ramp substructure descending from n5 (-10.30) to n6 (-13.64)
    n5_sub = (n5[0], n5[1] - 0.80, n5[2])
    n6_sub = (n6[0], n6[1] - 0.80, n6[2])
    b.add_stair_flight(
        n5_sub, n6_sub, ax, width=2.8, steps=16,
        step_mat="Concrete_c8c3ba", rail_mat="Metal_9aa2aa", base_drop_m=0.55, rail_offset=0.32,
    )

    # Landing pads at ground ends (top at terrain - 0.18 m)
    for lx, ly, lz in (n0, n6):
        bx, by, bz = world_xyz_to_blender(lx, ly - 0.38, lz, ax)
        b.add_box((bx, by, bz), (3.4, 3.4, 0.34), "Concrete_6f6c66")

    # Support columns strictly outside vehicular carriageways (all >= 3.9 m clear!)
    cols_ferro = [
        (246.76, 423.71, -10.85, -15.80),
        (246.40, 426.50, -10.85, -15.80),
        (256.94, 433.29, -10.85, -15.90),
        (298.50, 457.93, -12.30, -14.50),
    ]
    for wx, wz, top_y, bot_y in cols_ferro:
        b.add_pier(wx, wz, top_y, bot_y, ax, 0.70, 0.70, 30.0, "Concrete_9c9890", "Concrete_6f6c66")

    return b.finalize_object("PuentePeatonalFerrocarril", collection)


# ---------------------------------------------------------------------------
# 4. Peatonal Calle 19 / Av. Belalcázar — road_osm_1053157096 + 1568184523
# ---------------------------------------------------------------------------
def build_puente_peatonal_belalcazar(collection: bpy.types.Collection) -> bpy.types.Object:
    b = GobernacionMeshBuilder()
    ax = ANCHOR_PEATONAL_BELALCAZAR

    # Contract elevations from CONTRATO §2.3:
    # node 0: -38.10, nodes 1..4: -35.80, nodes 5..7 + 1568184523_0_1: -33.60, 1568184523_0_0: -39.38
    rn = [
        (-79.39, -38.10, 875.25),
        (-63.82, -35.80, 876.88),
        (-62.79, -35.80, 876.17),
        (-62.75, -35.80, 874.95),
        (-63.87, -35.80, 874.09),
        (-78.46, -33.60, 872.54),
        (-80.07, -33.60, 873.68),
    ]
    n_pier = (-81.20, -33.60, 884.00)  # North pier 4.1m clear north of 74583565
    n7 = (-83.69, -33.60, 906.61)
    s_end = (-84.40, -39.38, 913.81)   # South landing 4.5m clear south of 541079797

    # 1. North zig-zag accessible ramp structural box (tight hairpin: keep slab inside +-1.3 m and drop -0.40 m;
    # outer-side rails only past the tight turn so rails never cross stacked ramp legs)
    b.add_bridge_box_girder(
        rn[:5], ax, deck_width=2.6, box_depth=0.45,
        girder_mat="Concrete_9c9890", slab_mat="Concrete_c8c3ba",
        parapet_mat=None, rail_mat=None,
        top_drop=0.35, tight_slab=True,
    )
    b.add_bridge_box_girder(
        [rn[4], rn[5], rn[6], n_pier], ax, deck_width=2.6, box_depth=0.45,
        girder_mat="Concrete_9c9890", slab_mat="Concrete_c8c3ba",
        parapet_mat=None, rail_mat=None,
        top_drop=0.35, tight_slab=True,
    )

    # 2. Main steel Warren truss span over BOTH carriageways of Av. Belalcázar (n_pier -> n7)
    b.add_pedestrian_truss_span(
        n_pier, n7, ax, deck_width=3.0,
        under_mat="Concrete_9c9890", truss_mat="Metal_9aa2aa",
        top_drop=0.18, truss_offset=0.22, truss_height=1.30, bay_length=3.2,
    )

    # 3. South stair / ramp descending from n7 (-33.60) to s_end (-39.38)
    n7_sub = (n7[0], n7[1] - 0.70, n7[2])
    se_sub = (s_end[0], s_end[1] - 0.70, s_end[2])
    b.add_stair_flight(
        n7_sub, se_sub, ax, width=2.8, steps=18,
        step_mat="Concrete_c8c3ba", rail_mat="Metal_9aa2aa", base_drop_m=0.50, rail_offset=0.32,
    )

    # Ground landing plinths at n0 (-38.10) and s_end (-39.38)
    for lx, ly, lz in (rn[0], s_end):
        bx, by, bz = world_xyz_to_blender(lx, ly - 0.42, lz, ax)
        b.add_box((bx, by, bz), (3.4, 3.4, 0.34), "Concrete_6f6c66")

    # Columns strictly outside Av. Belalcázar carriageways (>= 3.1 m clear!)
    cols_bel = [
        (-63.30, 875.50, -36.25, -38.80),  # North ramp elbow
        (-78.46, 872.54, -34.10, -38.80),  # Upper ramp turn
        (-81.20, 884.00, -34.10, -39.10),  # Main span North pier (4.1m clear of 74583565)
        (-84.10, 910.80, -38.10, -39.80),  # South stair intermediate pier (1.7m clear of 541079797, below stair soffit)
        (-84.40, 913.81, -39.60, -40.20),  # South landing footing
    ]
    for wx, wz, top_y, bot_y in cols_bel:
        b.add_pier(wx, wz, top_y, bot_y, ax, 0.68, 0.68, 6.0, "Concrete_9c9890", "Concrete_6f6c66")

    return b.finalize_object("PuentePeatonalBelalcazar", collection)


# ---------------------------------------------------------------------------
# 5. Entorno Parque Olaya Herrera & Plazoleta Gobernación
# ---------------------------------------------------------------------------
def build_parque_olaya_entorno(collection: bpy.types.Collection) -> bpy.types.Object:
    b = GobernacionMeshBuilder()
    ax = ANCHOR_PARQUE_OLAYA

    # 1. Escalinatas cívicas Gobernación (-16.02 m) -> Parque Olaya (-18.30 m)
    # Located along the west rim of Plazoleta Gobernación (flanking pedestrian axes, zero vehicular roads)
    # North civic stair (z = 574.0)
    b.add_stair_flight(
        (-24.0, -16.02, 574.0), (-32.0, -18.30, 574.0),
        ax, width=7.5, steps=12, step_mat="Concrete_c8c3ba", rail_mat="Metal_3b4249", base_drop_m=0.60,
    )
    # Central grand civic stair (z = 586.0)
    b.add_stair_flight(
        (-26.0, -16.02, 586.0), (-34.5, -18.30, 586.0),
        ax, width=10.0, steps=12, step_mat="Paving_c47b63", rail_mat="Metal_3b4249", base_drop_m=0.60,
    )
    # South-west link stair (z = 613.0)
    b.add_stair_flight(
        (-29.0, -16.02, 613.0), (-35.5, -17.60, 613.0),
        ax, width=6.0, steps=8, step_mat="Concrete_c8c3ba", rail_mat="Metal_3b4249", base_drop_m=0.60,
    )

    # Terrace cheek / retaining walls framing the stair flights along the -16.02 -> -18.30 drop
    b.add_retaining_wall(
        points_world_xz=[(-24.0, 569.5), (-25.0, 580.0)],
        top_ys=[-15.95, -15.95], bottom_ys=[-18.65, -18.65],
        anchor_xz=ax, thickness=0.45, wall_mat="Concrete_9c9890", cap_mat="Concrete_c8c3ba",
    )
    b.add_retaining_wall(
        points_world_xz=[(-26.0, 591.5), (-28.5, 608.0)],
        top_ys=[-15.95, -15.95], bottom_ys=[-18.55, -18.25],
        anchor_xz=ax, thickness=0.45, wall_mat="Concrete_9c9890", cap_mat="Concrete_c8c3ba",
    )

    # 2. Muretes de contención perimetrales en Calle 19 / Av. 30 de Agosto & Calle 18 (clear of carriageways!)
    # South rim of Plazoleta Gobernación (strictly south of Palacio Gris z<=623 & >=2.5m north of road_osm_511367975)
    b.add_retaining_wall(
        points_world_xz=[(-18.0, 638.0), (20.0, 642.0), (56.0, 646.0)],
        top_ys=[-15.90, -15.90, -15.90], bottom_ys=[-17.30, -17.30, -17.60],
        anchor_xz=ax, thickness=0.50, wall_mat="Concrete_9c9890", cap_mat="Concrete_c8c3ba",
    )
    # East flank retaining wall toward Calle 18 (south of Palacio Gris SE corner, >=1.7m west of Calle 18)
    b.add_retaining_wall(
        points_world_xz=[(58.5, 626.0), (57.8, 644.5)],
        top_ys=[-15.90, -15.90], bottom_ys=[-17.50, -17.60],
        anchor_xz=ax, thickness=0.50, wall_mat="Concrete_9c9890", cap_mat="Concrete_c8c3ba",
    )

    # 3. Jardineras arquitectónicas & plataformas en Parque Olaya Herrera (open park pockets)
    planters = [
        # (wx, wz, size_x, size_z, base_y, yaw_deg)
        (-47.0, 555.0, 8.0, 4.0, -17.40, -6.0),
        (-47.0, 580.0, 7.5, 3.8, -17.60, -6.0),
        (-84.0, 555.0, 8.0, 4.0, -17.80, -6.0),
        (-86.0, 584.0, 8.5, 4.2, -17.60, -6.0),
        (-128.0, 570.0, 9.0, 4.4, -18.10, -7.0),
        (-152.0, 568.0, 9.0, 4.4, -18.40, -7.0),
    ]
    for wx, wz, sx, sz, base_y, yaw in planters:
        bx, by, bz = world_xyz_to_blender(wx, base_y, wz, ax)
        # Concrete planter curb extending -0.60 m into slope to absorb local grade
        b.add_box((bx, by, bz - 0.05), (sx, sz, 1.10), "Concrete_c8c3ba", rot_deg=(0.0, 0.0, yaw))
        # Terracotta promenade border collar
        b.add_box((bx, by, bz + 0.52), (sx + 0.30, sz + 0.30, 0.08), "Paving_c47b63", rot_deg=(0.0, 0.0, yaw))
        # Green lawn bed inside planter
        b.add_box((bx, by, bz + 0.44), (sx - 0.60, sz - 0.60, 0.16), "Grass_4e7538", rot_deg=(0.0, 0.0, yaw))

    return b.finalize_object("ParqueOlayaEntorno", collection)
