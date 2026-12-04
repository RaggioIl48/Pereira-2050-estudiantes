"""Landmark building builders for the Gobernacion de Risaralda sector (Pereira 2050).

Builds the 4 editable ZoneLandmark buildings using exact OSM footprints from `world.json`
so `normalize_hierarchy_pivot(root)` yields `min.y == 0.0` and exact target Box3 sizes:
- `gobernacion-risaralda.glb` (`bld_osm_w152344194`): 73.96 x 23.50 x 31.71 m
- `gobernacion-anexo-asamblea.glb` (`bld_osm_w511368006`): 28.03 x 15.00 x 51.97 m
- `instituto-movilidad.glb` (`bld_osm_w384169725`): 56.62 x 14.50 x 44.68 m
- `estacion-ferrocarril-olaya.glb` (`bld_osm_w909873373`): 45.17 x 9.50 x 32.58 m
"""

from __future__ import annotations

import math

import bpy
from mathutils import Matrix, Vector

from geometry_utils import (
    GobernacionMeshBuilder,
    ensure_ccw,
    inset_polygon,
    world_xz_to_blender_xy,
)


def _rotate_pt(x: float, y: float, angle_deg: float, cx: float = 0.0, cy: float = 0.0) -> tuple[float, float]:
    rad = math.radians(angle_deg)
    c, s = math.cos(rad), math.sin(rad)
    dx, dy = x - cx, y - cy
    return (cx + dx * c - dy * s, cy + dx * s + dy * c)


def _add_rotated_bounds(
    b: GobernacionMeshBuilder,
    x0: float,
    x1: float,
    y0: float,
    y1: float,
    z0: float,
    z1: float,
    mat_name: str,
    yaw_deg: float,
    pivot_xy: tuple[float, float] = (0.0, 0.0),
) -> None:
    lx = (x0 + x1) * 0.5
    ly = (y0 + y1) * 0.5
    rx, ry = _rotate_pt(lx, ly, yaw_deg, pivot_xy[0], pivot_xy[1])
    b.add_box(
        (rx, ry, (z0 + z1) * 0.5),
        (abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)),
        mat_name,
        rot_deg=(0.0, 0.0, yaw_deg),
    )


def _build_extruded_inset_ring(
    b: GobernacionMeshBuilder,
    outer_pts: list[tuple[float, float]],
    inset_m: float,
    z0: float,
    z1: float,
    mat_name: str,
) -> None:
    """Create a recessed core volume inside an arbitrary polygon."""
    inner = inset_polygon(ensure_ccw(outer_pts), inset_m)
    b.add_polygon_prism(inner, z0, z1, mat_name)


# ---------------------------------------------------------------------------
# 1. Gobernación de Risaralda ("Palacio Gris") — bld_osm_w152344194
# ---------------------------------------------------------------------------
GOBERNACION_FOOTPRINT_WORLD: list[tuple[float, float]] = [
    (-12.83, 616.14),
    (58.73, 623.32),
    (61.13, 599.09),
    (-10.44, 591.61),
]
GOBERNACION_CENTER_XZ: tuple[float, float] = (24.15, 607.465)


def build_gobernacion_risaralda(collection: bpy.types.Collection) -> bpy.types.Object:
    b = GobernacionMeshBuilder()
    fp_bl = ensure_ccw(world_xz_to_blender_xy(GOBERNACION_FOOTPRINT_WORLD, GOBERNACION_CENTER_XZ))

    # Footprint long edge angle in Blender XY: (-36.98, -8.675) -> (+34.58, -15.855) => -5.73 deg
    yaw = -5.73
    # Orthogonal body dimensions strictly inside the 71.92 x 24.35 OSM rectangle
    hl = 35.65  # 71.30 m long (East-West)
    hw = 11.95  # 23.90 m deep (North-South)

    # 1. Exact OSM base plinth (0.0 -> 0.45 m) guarantees exact 73.96 x 31.71 m footprint AABB
    b.add_polygon_prism(fp_bl, 0.0, 0.45, "Concrete_6f6c66")

    # 2. Ground floor civic portico & recessed lobby (0.45 -> 4.30 m)
    # Recessed dark glazed lobby core (inset 2.2 m on West plaza end, 1.4 m on South/North arcades)
    _add_rotated_bounds(b, -hl + 2.8, hl - 1.2, -hw + 1.4, hw - 1.4, 0.45, 4.20, "Glass_263a4a", yaw)
    _add_rotated_bounds(b, -hl + 3.0, hl - 1.4, -hw + 1.6, hw - 1.6, 0.45, 4.20, "Concrete_6f6c66", yaw)

    # Monumental West civic entrance portico facing Calle 19 / Parque Olaya (-hl)
    for py in [-9.6, -4.8, 0.0, 4.8, 9.6]:
        _add_rotated_bounds(b, -hl + 0.1, -hl + 0.9, py - 0.45, py + 0.45, 0.45, 4.30, "Concrete_c8c3ba", yaw)
    # West portico soffit / projecting entrance lintel
    _add_rotated_bounds(b, -hl - 0.1, -hl + 2.9, -hw + 0.2, hw - 0.2, 3.85, 4.35, "Concrete_9c9890", yaw)

    # Perimeter structural brutalist columns on North & South colonnades (13 bays along 71.3 m)
    n_bays = 12
    for i in range(n_bays + 1):
        px = -hl + 0.5 + (2 * hl - 1.0) * (i / n_bays)
        for sy in (-hw + 0.45, hw - 0.45):
            _add_rotated_bounds(b, px - 0.40, px + 0.40, sy - 0.40, sy + 0.40, 0.45, 4.30, "Concrete_9c9890", yaw)
    # East service core pier (Calle 18 side)
    _add_rotated_bounds(b, hl - 2.6, hl - 0.2, -hw + 0.4, hw - 0.4, 0.45, 20.60, "Concrete_9c9890", yaw)

    # 3. Floors 2 to 6 (4.30 -> 20.55 m, 5 upper levels @ 3.25 m each)
    for lvl in range(5):
        z_bot = 4.30 + lvl * 3.25
        z_top = z_bot + 3.25
        # Recessed tinted window band + structural core
        _add_rotated_bounds(b, -hl + 0.85, hl - 1.8, -hw + 0.85, hw - 0.85, z_bot + 0.10, z_top - 0.35, "Glass_263a4a", yaw)
        # Spandrel wall / breast wall in brutalist concrete
        _add_rotated_bounds(b, -hl + 0.55, hl - 1.5, -hw + 0.55, hw - 0.55, z_bot, z_bot + 0.95, "Concrete_9c9890", yaw)
        # Signature Laureano Forero Ochoa horizontal overhanging concrete eave/alero
        _add_rotated_bounds(b, -hl - 0.15, hl + 0.15, -hw - 0.15, hw + 0.15, z_top - 0.42, z_top, "Concrete_c8c3ba", yaw)

    # Vertical brutalist concrete fins / sun-breakers along North & South facades (floors 2-6)
    for i in range(n_bays + 1):
        px = -hl + 0.5 + (2 * hl - 1.0) * (i / n_bays)
        for sy in (-hw + 0.35, hw - 0.35):
            _add_rotated_bounds(b, px - 0.26, px + 0.26, sy - 0.42, sy + 0.42, 4.30, 20.55, "Concrete_9c9890", yaw)
    # Vertical steel window mullions (every half bay)
    for i in range(n_bays):
        px = -hl + 0.5 + (2 * hl - 1.0) * ((i + 0.5) / n_bays)
        for sy in (-hw + 0.82, hw - 0.82):
            _add_rotated_bounds(b, px - 0.08, px + 0.08, sy - 0.10, sy + 0.10, 5.20, 20.15, "Metal_3b4249", yaw)
    # West facade vertical concrete fins
    for py in [-9.6, -4.8, 0.0, 4.8, 9.6]:
        _add_rotated_bounds(b, -hl + 0.1, -hl + 0.9, py - 0.28, py + 0.28, 4.30, 20.55, "Concrete_9c9890", yaw)

    # 4. Roof slab, brutalist crown parapet, and technical penthouse (20.55 -> 23.50 m)
    _add_rotated_bounds(b, -hl + 0.2, hl - 0.2, -hw + 0.2, hw - 0.2, 20.50, 20.75, "Roof_6e7278", yaw)
    # Parapet ring (4 sides)
    _add_rotated_bounds(b, -hl - 0.15, hl + 0.15, -hw - 0.15, -hw + 0.35, 20.55, 21.45, "Concrete_9c9890", yaw)
    _add_rotated_bounds(b, -hl - 0.15, hl + 0.15, hw - 0.35, hw + 0.15, 20.55, 21.45, "Concrete_9c9890", yaw)
    _add_rotated_bounds(b, -hl - 0.15, -hl + 0.35, -hw + 0.35, hw - 0.35, 20.55, 21.45, "Concrete_9c9890", yaw)
    _add_rotated_bounds(b, hl - 0.35, hl + 0.15, -hw + 0.35, hw - 0.35, 20.55, 21.45, "Concrete_9c9890", yaw)

    # Recessed technical / elevator penthouse volume reaching exact Z = 23.50 m
    _add_rotated_bounds(b, -12.0, 14.0, -5.2, 5.2, 20.75, 23.25, "Concrete_9c9890", yaw)
    _add_rotated_bounds(b, -12.2, 14.2, -5.4, 5.4, 23.25, 23.50, "Roof_6e7278", yaw)
    _add_rotated_bounds(b, -10.5, 12.5, -5.35, 5.35, 21.20, 22.70, "Metal_3b4249", yaw)

    return b.finalize_object("GobernacionRisaraldaPalacioGris", collection)


# ---------------------------------------------------------------------------
# 2. Gobernación Anexo Noreste (Asamblea) — bld_osm_w511368006
# ---------------------------------------------------------------------------
ANEXO_FOOTPRINT_WORLD: list[tuple[float, float]] = [
    (31.09, 596.09),
    (34.33, 565.64),
    (29.23, 564.87),
    (30.27, 553.38),
    (35.62, 553.81),
    (36.42, 545.99),
    (54.79, 547.87),
    (53.31, 562.02),
    (57.26, 562.50),
    (56.09, 572.67),
    (52.29, 572.14),
    (49.45, 597.96),
]
ANEXO_CENTER_XZ: tuple[float, float] = (43.245, 571.975)


def build_gobernacion_anexo(collection: bpy.types.Collection) -> bpy.types.Object:
    b = GobernacionMeshBuilder()
    fp_bl = ensure_ccw(world_xz_to_blender_xy(ANEXO_FOOTPRINT_WORLD, ANEXO_CENTER_XZ))

    # 1. Exact 12-vertex OSM base plinth (0.0 -> 0.55 m) -> exact 28.03 x 51.97 m AABB
    b.add_polygon_prism(fp_bl, 0.0, 0.55, "Concrete_6f6c66")

    # 2. Core recessed glass & concrete volume (4 floors: 0.55 -> 13.60 m)
    _build_extruded_inset_ring(b, fp_bl, 0.65, 0.55, 13.60, "Glass_263a4a")
    _build_extruded_inset_ring(b, fp_bl, 0.90, 0.55, 13.60, "Concrete_9c9890")

    # 3. 4-floor horizontal concrete slabs & spandrels matching Palacio Gris brutalist rhythm
    for lvl in range(4):
        z_bot = 0.55 + lvl * 3.25
        z_top = z_bot + 3.25
        # Solid concrete sill / spandrel
        _build_extruded_inset_ring(b, fp_bl, 0.35, z_bot, z_bot + 0.95, "Concrete_9c9890")
        # Floor cornice slab
        _build_extruded_inset_ring(b, fp_bl, 0.15, z_top - 0.35, z_top, "Concrete_c8c3ba")

    # 4. Vertical concrete brise-soleil / celosías along East (Calle 18) and West faces
    # Main spine of Anexo runs roughly centered along rotated axis yaw = -6.0 deg
    yaw = -6.0
    for vy in range(-22, 23, 4):
        _add_rotated_bounds(b, -9.2, -8.3, vy - 0.25, vy + 0.25, 0.55, 13.55, "Concrete_c8c3ba", yaw)
        _add_rotated_bounds(b, 8.3, 9.2, vy - 0.25, vy + 0.25, 0.55, 13.55, "Concrete_c8c3ba", yaw)
    # Dark steel mullions & celosía frames on North (Cra 13) & South faces
    for vx in [-6.0, -2.0, 2.0, 6.0]:
        _add_rotated_bounds(b, vx - 0.16, vx + 0.16, 24.4, 25.0, 0.55, 13.55, "Metal_3b4249", yaw)
        _add_rotated_bounds(b, vx - 0.16, vx + 0.16, -25.0, -24.4, 0.55, 13.55, "Metal_3b4249", yaw)

    # 5. Roof parapet & mechanical penthouse (13.55 -> 15.00 m)
    b.add_polygon_ring(inset_polygon(fp_bl, 0.20), 0.45, 13.55, 14.15, "Concrete_9c9890")
    _build_extruded_inset_ring(b, fp_bl, 0.35, 13.55, 13.75, "Roof_6e7278")
    _add_rotated_bounds(b, -4.5, 4.5, -7.0, 7.0, 13.75, 14.85, "Concrete_9c9890", yaw)
    _add_rotated_bounds(b, -4.6, 4.6, -7.1, 7.1, 14.85, 15.00, "Roof_6e7278", yaw)

    return b.finalize_object("GobernacionAnexoAsamblea", collection)


# ---------------------------------------------------------------------------
# 3. Instituto de Movilidad de Pereira (Cra. 14 #17-60) — bld_osm_w384169725
# ---------------------------------------------------------------------------
MOVILIDAD_FOOTPRINT_WORLD: list[tuple[float, float]] = [
    (122.07, 704.27),
    (119.83, 697.46),
    (116.94, 692.13),
    (113.37, 687.45),
    (108.61, 683.46),
    (95.93, 677.88),
    (70.14, 674.82),
    (65.45, 715.63),
    (100.96, 719.50),
    (102.78, 701.99),
]
MOVILIDAD_CENTER_XZ: tuple[float, float] = (93.76, 697.16)


def build_instituto_movilidad(collection: bpy.types.Collection) -> bpy.types.Object:
    b = GobernacionMeshBuilder()
    fp_bl = ensure_ccw(world_xz_to_blender_xy(MOVILIDAD_FOOTPRINT_WORLD, MOVILIDAD_CENTER_XZ))

    # 1. Clean concrete plinth (0.0 -> 1.10 m) matching exact 56.62 x 44.68 m OSM footprint
    b.add_polygon_prism(fp_bl, 0.0, 1.10, "Concrete_c8c3ba")

    # 2. Ground floor public lobby & recessed curtain wall (1.10 -> 4.30 m)
    _build_extruded_inset_ring(b, fp_bl, 0.85, 1.10, 4.30, "Glass_263a4a")
    _build_extruded_inset_ring(b, fp_bl, 1.15, 1.10, 4.30, "Concrete_6f6c66")

    # Pedestrian canopy / marquesina along North facade (Av. 30 de Agosto, edge (70.14,674.82)-(95.93,677.88))
    # Kept strictly inside the OSM footprint AABB while projecting from the recessed lobby
    yaw = -6.5
    _add_rotated_bounds(b, -21.0, 2.0, 16.5, 19.0, 3.65, 3.95, "Metal_9aa2aa", yaw)
    _add_rotated_bounds(b, -21.1, 2.1, 18.8, 19.1, 3.62, 4.02, "Paint_22548a", yaw)
    for cx in [-19.0, -11.0, -3.0, 1.5]:
        _add_rotated_bounds(b, cx - 0.22, cx + 0.22, 18.5, 18.9, 1.10, 3.65, "Metal_3b4249", yaw)

    # 3. Upper 3 floors (4.30 -> 12.70 m, 2.80 m/floor): light concrete + tinted glass + mullions
    for lvl in range(3):
        z_bot = 4.30 + lvl * 2.80
        z_top = z_bot + 2.80
        _build_extruded_inset_ring(b, fp_bl, 0.55, z_bot + 0.15, z_top - 0.30, "Glass_263a4a")
        _build_extruded_inset_ring(b, fp_bl, 0.25, z_bot, z_bot + 0.85, "Concrete_c8c3ba")
        _build_extruded_inset_ring(b, fp_bl, 0.18, z_top - 0.32, z_top, "Concrete_c8c3ba")

    # Vertical aluminum/steel mullions on North, West (Calle 18), and South facades
    for vx in [-21.0, -14.0, -7.0, 0.0, 7.0]:
        _add_rotated_bounds(b, vx - 0.14, vx + 0.14, 19.3, 19.8, 4.30, 12.70, "Metal_9aa2aa", yaw)
        _add_rotated_bounds(b, vx - 0.14, vx + 0.14, -20.0, -19.5, 4.30, 12.70, "Metal_9aa2aa", yaw)
    for vy in [-16.0, -8.0, 0.0, 8.0, 16.0]:
        _add_rotated_bounds(b, -26.0, -25.4, vy - 0.14, vy + 0.14, 4.30, 12.70, "Metal_9aa2aa", yaw)

    # 4. Institutional blue & dark grey crowning fascia band (12.20 -> 13.45 m)
    b.add_polygon_ring(inset_polygon(fp_bl, 0.10), 0.50, 12.20, 13.15, "Paint_22548a")
    b.add_polygon_ring(inset_polygon(fp_bl, 0.10), 0.50, 13.15, 13.45, "Metal_3b4249")

    # 5. Roof & mechanical core (13.00 -> 14.50 m)
    _build_extruded_inset_ring(b, fp_bl, 0.35, 12.70, 13.00, "Roof_6e7278")
    _add_rotated_bounds(b, -12.0, 6.0, -6.0, 6.0, 13.00, 14.30, "Concrete_c8c3ba", yaw)
    _add_rotated_bounds(b, -12.1, 6.1, -6.1, 6.1, 14.30, 14.50, "Roof_6e7278", yaw)

    return b.finalize_object("InstitutoMovilidadPereira", collection)


# ---------------------------------------------------------------------------
# 4. Antigua Estación del Ferrocarril (Parque Olaya) — bld_osm_w909873373
# ---------------------------------------------------------------------------
ESTACION_FOOTPRINT_WORLD: list[tuple[float, float]] = [
    (-176.92, 605.77),
    (-201.57, 602.54),
    (-199.05, 583.22),
    (-156.40, 588.81),
    (-158.94, 608.14),
    (-165.02, 607.34),
    (-163.01, 610.93),
    (-171.08, 615.80),
]
ESTACION_CENTER_XZ: tuple[float, float] = (-178.985, 599.51)


def _add_hipped_roof(
    b: GobernacionMeshBuilder,
    center_xy: tuple[float, float],
    length_x: float,
    width_y: float,
    z_eave: float,
    z_ridge: float,
    ridge_inset_x: float,
    yaw_deg: float,
    mat_name: str,
) -> None:
    hx, hy = length_x * 0.5, width_y * 0.5
    rx = max(1.0, hx - ridge_inset_x)
    pts_local = [
        (-hx, -hy, z_eave),
        (hx, -hy, z_eave),
        (hx, hy, z_eave),
        (-hx, hy, z_eave),
        (-rx, 0.0, z_ridge),
        (rx, 0.0, z_ridge),
    ]
    pts_rot = []
    for lx, ly, lz in pts_local:
        px, py = _rotate_pt(lx, ly, yaw_deg)
        pts_rot.append((center_xy[0] + px, center_xy[1] + py, lz))

    import bmesh
    sub = bmesh.new()
    vs = [sub.verts.new(p) for p in pts_rot]
    sub.faces.new([vs[0], vs[1], vs[5], vs[4]])  # South slope
    sub.faces.new([vs[2], vs[3], vs[4], vs[5]])  # North slope
    sub.faces.new([vs[3], vs[0], vs[4]])         # West hip
    sub.faces.new([vs[1], vs[2], vs[5]])         # East hip
    sub.faces.new([vs[3], vs[2], vs[1], vs[0]])  # Bottom soffit
    b._commit_submesh(sub, mat_name, smooth=False, recalc_normals=True)


def build_estacion_ferrocarril(collection: bpy.types.Collection) -> bpy.types.Object:
    b = GobernacionMeshBuilder()
    fp_bl = ensure_ccw(world_xz_to_blender_xy(ESTACION_FOOTPRINT_WORLD, ESTACION_CENTER_XZ))

    # Main heritage hall center in Blender XY relative to ESTACION_CENTER_XZ:
    # Main rectangle corners: (-201.57,602.54), (-199.05,583.22), (-156.40,588.81), (-158.94,608.14)
    # Center world = (-178.99, 595.68) => Blender XY = (0.00, +3.83)
    hall_cx, hall_cy = 0.0, 3.83
    yaw = -7.47
    hl = 20.85  # 41.7 m long (keeps roof eaves strictly inside 45.17 m OSM footprint)
    hw = 9.15   # 18.3 m deep (keeps roof eaves strictly inside 32.58 m OSM footprint)

    # 1. Exact 8-vertex heritage base plinth (0.0 -> 0.55 m) -> exact 45.17 x 32.58 m AABB
    b.add_polygon_prism(fp_bl, 0.0, 0.55, "Concrete_c8c3ba")

    # 2. Rear polygonal south portico pavilion (extends cleanly from main hall)
    _build_extruded_inset_ring(b, fp_bl, 0.30, 0.55, 5.20, "Plaster_e6dccb")
    _build_extruded_inset_ring(b, fp_bl, 0.10, 5.15, 5.55, "RoofTile_963e34")

    # 3. Main heritage rectangular station hall (0.55 -> 6.10 m)
    # Recessed cream facade core
    _add_rotated_bounds(b, -hl + 1.2, hl - 1.2, -hw + 1.2, hw - 1.2, 0.55, 6.10, "Plaster_e6dccb", yaw, (hall_cx, hall_cy))
    # Tall heritage glazed bays behind the arched gallery
    _add_rotated_bounds(b, -hl + 2.2, hl - 2.2, -hw + 1.15, hw - 1.15, 1.15, 4.90, "Glass_263a4a", yaw, (hall_cx, hall_cy))

    # Porticated arched gallery along North (Parque Olaya, +hw) & South (-hw) facades (10 bays)
    n_bays = 10
    bay_w = (2.0 * hl - 1.6) / n_bays
    for i in range(n_bays + 1):
        px = -hl + 0.8 + i * bay_w
        for sy in (-hw + 0.40, hw - 0.40):
            # Gallery columns with bases & capitals
            _add_rotated_bounds(b, px - 0.32, px + 0.32, sy - 0.32, sy + 0.32, 0.55, 4.95, "Plaster_e6dccb", yaw, (hall_cx, hall_cy))
            _add_rotated_bounds(b, px - 0.42, px + 0.42, sy - 0.42, sy + 0.42, 0.55, 0.90, "Concrete_c8c3ba", yaw, (hall_cx, hall_cy))
            # Window mullion behind gallery
            if i < n_bays:
                mx = px + bay_w * 0.5
                _add_rotated_bounds(b, mx - 0.08, mx + 0.08, sy * 0.86 - 0.08, sy * 0.86 + 0.08, 1.15, 4.90, "Metal_3b4249", yaw, (hall_cx, hall_cy))
                # Arched gallery spandrel (3-piece stepped arch crown between columns)
                _add_rotated_bounds(b, px + 0.28, px + bay_w - 0.28, sy - 0.28, sy + 0.28, 4.65, 5.55, "Plaster_e6dccb", yaw, (hall_cx, hall_cy))
                _add_rotated_bounds(b, px + 0.28, px + 1.10, sy - 0.28, sy + 0.28, 3.95, 4.65, "Plaster_e6dccb", yaw, (hall_cx, hall_cy))
                _add_rotated_bounds(b, px + bay_w - 1.10, px + bay_w - 0.28, sy - 0.28, sy + 0.28, 3.95, 4.65, "Plaster_e6dccb", yaw, (hall_cx, hall_cy))

    # End walls (West & East) with Art Deco corner pilasters and cornice
    for sx in (-hl + 0.45, hl - 0.45):
        _add_rotated_bounds(b, sx - 0.45, sx + 0.45, -hw + 0.2, hw - 0.2, 0.55, 6.10, "Plaster_e6dccb", yaw, (hall_cx, hall_cy))
    # Continuous heritage cornice eave
    _add_rotated_bounds(b, -hl - 0.10, hl + 0.10, -hw - 0.10, hw + 0.10, 5.55, 6.15, "Plaster_e6dccb", yaw, (hall_cx, hall_cy))

    # 4. Clay tile hipped roof (6.15 -> 8.55 m) + central Art Deco clerestory pediment reaching Z = 9.50 m
    _add_hipped_roof(
        b,
        (hall_cx, hall_cy),
        length_x=2.0 * hl + 0.60,
        width_y=2.0 * hw + 0.60,
        z_eave=6.12,
        z_ridge=8.55,
        ridge_inset_x=8.5,
        yaw_deg=yaw,
        mat_name="RoofTile_963e34",
    )
    # Raised central Art Deco pediment & clerestory monitor (Z = 7.40 -> 9.50 m)
    _add_rotated_bounds(b, -6.5, 6.5, -3.2, 3.2, 7.20, 8.95, "Plaster_e6dccb", yaw, (hall_cx, hall_cy))
    _add_rotated_bounds(b, -5.2, 5.2, -3.28, 3.28, 7.60, 8.55, "Glass_263a4a", yaw, (hall_cx, hall_cy))
    _add_hipped_roof(
        b,
        (hall_cx, hall_cy),
        length_x=13.8,
        width_y=7.0,
        z_eave=8.90,
        z_ridge=9.50,
        ridge_inset_x=2.0,
        yaw_deg=yaw,
        mat_name="RoofTile_963e34",
    )

    return b.finalize_object("EstacionFerrocarrilOlaya", collection)
