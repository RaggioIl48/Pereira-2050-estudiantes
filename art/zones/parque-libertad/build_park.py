"""Environment builder for Parque de la Libertad (Pereira 2050, area_osm_r6038746).

Fixed world anchor: `(552.61, 0, 66.38)`.
Conditioned plaza plateau elevation from `src/domain/terrainConditioning.ts` (`flattenPlazas`): `-0.7179 m`.
Includes ONLY verifiable elements of Parque de la Libertad:
- Perimeter apron & curb clear of Calle 14, Carrera 7, Carrera 8, Calle 13, and Megabus.
- Central open civic plaza & geometric diagonal/orthogonal pedestrian walkways.
- 4 quadrant raised garden beds (jardineras) with turf & floral accents.
- Traditional park benches (concrete supports + timber slats + metal armrests).
- Signature tall palms around the plaza quadrants.
- Monumento al Estudiante (Lucy Tejada, 1958) stepped plinth and ceramic mosaic mural wall.
"""

from __future__ import annotations

import math
import os
import sys

import bpy

LA_REBECA_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "la-rebeca"))
if LA_REBECA_DIR not in sys.path:
    sys.path.insert(0, LA_REBECA_DIR)

from geometry_utils import (  # noqa: E402
    LaRebecaMeshBuilder,
    RoadClearanceChecker,
    ensure_ccw,
    inset_polygon,
    polygon_signed_area,
    world_xyz_to_blender,
    world_xz_to_blender_xy,
)
from materials import LA_REBECA_MATERIALS, SPEC_BY_NAME, LaRebecaMaterialSpec  # noqa: E402

ANCHOR_PARQUE_LIBERTAD: tuple[float, float] = (552.61, 66.38)
PARK_PLATEAU_WY: float = -0.7179
PARK_PAVING_TOP_WY: float = PARK_PLATEAU_WY + 0.08
PARK_GRID_YAW_DEG: float = -7.08

RAW_POLY_PARQUE_LIBERTAD: list[tuple[float, float]] = [
    (507.03, 107.60),
    (594.18, 118.42),
    (591.50, 91.60),
    (588.80, 91.00),
    (589.10, 63.30),
    (594.20, 63.60),
    (600.00, 24.86),
    (598.51, 26.68),
    (513.85, 15.27),
    (511.06, 14.04),
]

EXTRA_MATERIALS: tuple[LaRebecaMaterialSpec, ...] = (
    LaRebecaMaterialSpec(
        "Bark_7b634b", "Bark", "vegetacion",
        "Corteza anillada de palmas del Parque de la Libertad",
        "7b634b", 0.92, 0.0,
    ),
    LaRebecaMaterialSpec(
        "Frond_2d6a4f", "Frond", "vegetacion",
        "Pencas verdes de palmas reales en Parque de la Libertad",
        "2d6a4f", 0.85, 0.0, double_sided=True,
    ),
    LaRebecaMaterialSpec(
        "RoofTile_a84c34", "RoofTile", "cubierta",
        "Teja de barro cubierta Iglesia Nuestra Señora de la Valvanera",
        "a84c34", 0.84, 0.0,
    ),
    LaRebecaMaterialSpec(
        "GlassStained_5886a8", "GlassStained", "vitral",
        "Vitrales policromos fachada y rosetón Iglesia La Valvanera",
        "5886a8", 0.15, 0.20, emissive=0.25,
    ),
    LaRebecaMaterialSpec(
        "Plaster_f4f0e6", "Plaster", "panete",
        "Pañete blanco marfil fachada Art Decó Iglesia La Valvanera",
        "f4f0e6", 0.78, 0.0, "plastered_wall_04", 3.0, 1.0, 0.55,
    ),
    LaRebecaMaterialSpec(
        "Bronze_8c6b3f", "Bronze", "bronce",
        "Placa conmemorativa Monumento al Estudiante y herrajes",
        "8c6b3f", 0.40, 1.0,
    ),
)


def register_extra_materials() -> None:
    """Register Parque de la Libertad material specs in shared `SPEC_BY_NAME`."""
    for spec in EXTRA_MATERIALS:
        if spec.name not in SPEC_BY_NAME:
            SPEC_BY_NAME[spec.name] = spec


def _local_to_world_xy(lx: float, ly: float, yaw_deg: float = PARK_GRID_YAW_DEG) -> tuple[float, float]:
    """Convert park-grid local (lx east, ly north) centered at ANCHOR to world (wx, wz)."""
    rad = math.radians(yaw_deg)
    ca, sa = math.cos(rad), math.sin(rad)
    bx = lx * ca - ly * sa
    by = lx * sa + ly * ca
    ax, az = ANCHOR_PARQUE_LIBERTAD
    return (ax + bx, az - by)


def _local_to_blender_xy(lx: float, ly: float, yaw_deg: float = PARK_GRID_YAW_DEG) -> tuple[float, float]:
    rad = math.radians(yaw_deg)
    ca, sa = math.cos(rad), math.sin(rad)
    return (lx * ca - ly * sa, lx * sa + ly * ca)


def _add_oriented_box(
    b: LaRebecaMeshBuilder,
    lx: float,
    ly: float,
    wz_center: float,
    size: tuple[float, float, float],
    mat_name: str,
    extra_yaw_deg: float = 0.0,
) -> None:
    bx, by = _local_to_blender_xy(lx, ly)
    b.add_box((bx, by, wz_center), size, mat_name, rot_deg=(0.0, 0.0, PARK_GRID_YAW_DEG + extra_yaw_deg))


def _add_park_bench(
    b: LaRebecaMeshBuilder,
    lx: float,
    ly: float,
    base_wy: float,
    facing_deg: float,
) -> None:
    """Traditional Pereira wood-slat & concrete bench facing local `facing_deg`."""
    bx, by = _local_to_blender_xy(lx, ly)
    yaw = PARK_GRID_YAW_DEG + facing_deg
    rad = math.radians(yaw)
    ca, sa = math.cos(rad), math.sin(rad)
    b.add_box((bx, by, base_wy + 0.21), (1.76, 0.44, 0.42), "Concrete_d8d4cc", rot_deg=(0.0, 0.0, yaw))
    b.add_box((bx, by, base_wy + 0.45), (1.96, 0.50, 0.06), "Wood_8b5e3c", rot_deg=(0.0, 0.0, yaw))
    rx = bx + 0.23 * sa
    ry = by - 0.23 * ca
    b.add_box((rx, ry, base_wy + 0.72), (1.94, 0.06, 0.22), "Wood_8b5e3c", rot_deg=(0.0, 0.0, yaw))


def _add_palm(
    b: LaRebecaMeshBuilder,
    lx: float,
    ly: float,
    base_wy: float,
    height_m: float,
    lean_deg: float = 0.0,
) -> None:
    """Low-poly recognizable royal palm with ringed trunk and two-tier arched fronds."""
    bx, by = _local_to_blender_xy(lx, ly)
    crown_base = base_wy + height_m
    b.add_cylinder((bx, by, base_wy + height_m * 0.50), 0.28, 0.16, height_m, 5, "Bark_7b634b", smooth=True)
    b.add_cylinder((bx, by, crown_base + 0.35), 0.18, 0.14, 0.80, 5, "Frond_2d6a4f", smooth=True)
    # 5 drooping outer fronds + 3 ascending upper fronds for compact palm silhouette
    for idx in range(5):
        ang = math.radians(idx * 72.0 + lean_deg)
        ca, sa = math.cos(ang), math.sin(ang)
        b.add_box(
            (bx + ca * 1.15, by + sa * 1.15, crown_base + 0.68),
            (2.25, 0.64, 0.05),
            "Frond_2d6a4f",
            rot_deg=(0.0, 22.0, math.degrees(ang)),
        )
    for idx in range(3):
        ang = math.radians(idx * 120.0 + 36.0 + lean_deg)
        ca, sa = math.cos(ang), math.sin(ang)
        b.add_box(
            (bx + ca * 0.85, by + sa * 0.85, crown_base + 0.96),
            (1.65, 0.54, 0.05),
            "Frond_2d6a4f",
            rot_deg=(0.0, -20.0, math.degrees(ang)),
        )


def _add_monumento_al_estudiante(
    b: LaRebecaMeshBuilder,
    lx: float,
    ly: float,
    base_wy: float,
) -> None:
    """Monumento al Estudiante (Lucy Tejada, 1958): stepped base + curved ceramic mosaic mural wall."""
    # Stepped civic base facing South toward the central plaza
    _add_oriented_box(b, lx, ly, base_wy + 0.14, (7.4, 2.8, 0.28), "Stone_c6bfb2")
    _add_oriented_box(b, lx, ly, base_wy + 0.38, (6.5, 2.0, 0.22), "Concrete_d8d4cc")

    wall_base = base_wy + 0.49
    # 3-segment gently curved mural wall (concave facing South / -ly)
    segments = 3
    span_w = 5.6
    seg_w = span_w / segments
    palette_rows = [
        ("Paint_1b5ca8", "Plaster_f4f0e6", "Marking_e8b41c"),
        ("Paint_c82828", "Marking_e8b41c", "Paint_1b5ca8"),
        ("Plaster_f4f0e6", "Paint_1b5ca8", "Paint_c82828"),
    ]
    for i in range(segments):
        t = i - 1  # -1, 0, +1
        sx = lx + t * (span_w * 0.34)
        sy = ly - (1.0 - t * t) * 0.35 + 0.30
        ang = t * 12.0
        _add_oriented_box(b, sx, sy, wall_base + 1.85, (seg_w + 0.06, 0.46, 3.70), "Concrete_e4dfd5", extra_yaw_deg=ang)
        _add_oriented_box(b, sx, sy, wall_base + 3.76, (seg_w + 0.10, 0.56, 0.14), "Stone_8b857b", extra_yaw_deg=ang)
        for r_idx, row_mats in enumerate(palette_rows):
            tile_z = wall_base + 0.85 + r_idx * 0.88
            mat = row_mats[i]
            _add_oriented_box(b, sx, sy - 0.24, tile_z, (seg_w * 0.88, 0.08, 0.78), mat, extra_yaw_deg=ang)
            _add_oriented_box(b, sx, sy + 0.24, tile_z, (seg_w * 0.88, 0.08, 0.78), mat, extra_yaw_deg=ang)
        # Stylized vertical student figure mosaic relief on the south face (Lucy Tejada homage)
        _add_oriented_box(b, sx, sy - 0.28, wall_base + 1.55, (0.42, 0.06, 1.85), "Wood_8b5e3c", extra_yaw_deg=ang)
        _add_oriented_box(b, sx, sy - 0.29, wall_base + 2.68, (0.34, 0.06, 0.36), "Stone_c6bfb2", extra_yaw_deg=ang)

    # Commemorative bronze plaque pedestal at south foot of mural
    _add_oriented_box(b, lx, ly - 1.15, base_wy + 0.54, (1.10, 0.48, 0.58), "Stone_8b857b")
    _add_oriented_box(b, lx, ly - 1.24, base_wy + 0.85, (0.84, 0.28, 0.08), "Bronze_8c6b3f")


def build_parque_la_libertad(
    collection: bpy.types.Collection,
    checker: RoadClearanceChecker,
) -> bpy.types.Object:
    """Build Parque de la Libertad public space mesh cleared from surrounding streets."""
    register_extra_materials()
    b = LaRebecaMeshBuilder()
    ax = ANCHOR_PARQUE_LIBERTAD

    safe_world = checker.make_safe_park_polygon_world(
        RAW_POLY_PARQUE_LIBERTAD,
        min_clearance=1.20,
        step_m=4.00,
    )
    for wx, wz in safe_world:
        bid = checker.inside_building(wx, wz)
        if bid:
            raise RuntimeError(f"Parque de la Libertad boundary point ({wx:.2f}, {wz:.2f}) inside building {bid}")

    pts_bl = ensure_ccw(world_xz_to_blender_xy(safe_world, ax))
    bot_wy = PARK_PLATEAU_WY - 0.80
    top_wy = PARK_PAVING_TOP_WY

    # 1. Grounded perimeter sidewalk apron & curb
    b.add_polygon_prism(pts_bl, bot_wy, top_wy, "Sidewalk_cfc9be")
    b.add_polygon_ring(pts_bl, 0.26, top_wy, top_wy + 0.11, "Curb_b8b2a8")

    # 2. Inner paved field & subtle radial walkway ribs
    inner_bl = inset_polygon(pts_bl, 2.2)
    if len(inner_bl) >= 3 and polygon_signed_area(inner_bl) > 10.0:
        b.add_polygon_prism(inner_bl, top_wy, top_wy + 0.02, "Paving_b8aea0")

    # 3. 4 Quadrant Jardineras (raised garden beds), leaving wide N-S, E-W & diagonal walkways
    # Note: eastern side stops at lx = +28 to stay clear of the Estacion Libertad recess at lx ~ +35..+44
    quadrants = [
        # (center_lx, center_ly, width_x, depth_y)
        (-18.5, +17.5, 22.0, 20.0),  # NW quadrant (Calle 14 x Cra 7)
        (+15.5, +17.5, 19.0, 20.0),  # NE quadrant (Cra 7 x Calle 13)
        (-18.5, -18.5, 22.0, 20.0),  # SW quadrant (Calle 14 x Cra 8)
        (+15.5, -18.5, 19.0, 20.0),  # SE quadrant (Cra 8 x Calle 13)
    ]
    for qx, qy, qw, qd in quadrants:
        # Chamfered/stepped planter bed with low concrete curb
        _add_oriented_box(b, qx, qy, top_wy + 0.18, (qw, qd, 0.36), "Concrete_d8d4cc")
        _add_oriented_box(b, qx, qy, top_wy + 0.33, (qw - 0.56, qd - 0.56, 0.12), "Grass_4e7538")
        _add_oriented_box(b, qx, qy, top_wy + 0.40, (qw * 0.42, 2.0, 0.08), "Flower_c96a5b")

    # 4. Central open civic plaza medallion (no invented fountain or statue)
    b.add_cylinder((0.0, 0.0, top_wy + 0.03), 12.2, 12.2, 0.04, 12, "Cobble_9a948a", smooth=False)
    b.add_cylinder((0.0, 0.0, top_wy + 0.045), 9.4, 9.4, 0.03, 12, "Paving_c47b63", smooth=False)
    b.add_cylinder((0.0, 0.0, top_wy + 0.055), 5.6, 5.6, 0.03, 12, "Paving_b8aea0", smooth=False)

    # 5. Monumento al Estudiante (Lucy Tejada, 1958) north of central plaza, facing south
    _add_monumento_al_estudiante(b, -1.5, 20.5, top_wy)

    # 6. Traditional park benches along walkways & central civic plaza
    benches = [
        (-9.8, 0.0, 90.0),
        (+9.8, 0.0, -90.0),
        (0.0, -9.8, 0.0),
        (-20.0, +4.2, 180.0),
        (+16.0, +4.2, 180.0),
        (-20.0, -4.2, 0.0),
        (+16.0, -4.2, 0.0),
        (-4.5, +13.5, -90.0),
        (+4.5, +13.5, 90.0),
        (-4.5, -14.5, -90.0),
        (+4.5, -14.5, 90.0),
    ]
    for lx, ly, facing in benches:
        _add_park_bench(b, lx, ly, top_wy, facing)

    # 7. Signature tall palms planted inside the 4 quadrant garden beds
    palms = [
        (-13.0, +13.0, 9.6, 12.0),
        (-24.0, +22.0, 8.8, 55.0),
        (+11.5, +13.0, 9.8, 28.0),
        (+20.5, +22.5, 8.4, 72.0),
        (-13.0, -13.0, 9.4, 40.0),
        (-24.0, -23.0, 8.6, 18.0),
        (+11.5, -13.0, 9.2, 65.0),
        (+20.5, -22.5, 8.9, 8.0),
    ]
    for lx, ly, h_m, lean in palms:
        _add_palm(b, lx, ly, top_wy + 0.36, h_m, lean)

    root = b.finalize_object("ParqueLaLibertad", collection)
    worst = checker.verify_object_vertices(root, ax, min_clearance=0.90, label="parque-la-libertad")
    print(f"  [CLEARANCE] parque-la-libertad min carriageway clearance = {worst:.2f} m")
    return root
