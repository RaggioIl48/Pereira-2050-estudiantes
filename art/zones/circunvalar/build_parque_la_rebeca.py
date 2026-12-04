"""Builder for Parque La Rebeca — Avenida Circunvalar (Eastern Extension).

Georeferenced to OSM relation 7747943 (`area_osm_r7747943`, 1,966.5 m2) and sculpture node 5351777001.
Prepared ready for eastern extension integration (`X=1529.27, Z=704.59`, `lowerTerraceM=3.40 m`).
Features the ornamental stepped fountain and 'La Rebeca' sculpture (Leónidas Méndez Vera, 1950s),
radial cobble/concrete walkways, accessible ramps, curved benches and landscaped beds.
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

WORLD_POLY_R7747943: list[tuple[float, float]] = [
    (1533.16, 703.06),
    (1544.03, 694.19),
    (1565.68, 680.09),
    (1542.72, 675.94),
    (1522.67, 674.64),
    (1502.84, 675.12),
    (1492.86, 677.51),
    (1511.06, 734.54),
]
ANCHOR_XZ: tuple[float, float] = (1529.27, 704.59)
CENTROID_WORLD_XZ: tuple[float, float] = (1526.88, 689.39)
LOWER_TERRACE_M = 3.40


def build_parque_la_rebeca(collection: bpy.types.Collection) -> bpy.types.Object:
    b = CircunvalarMeshBuilder()

    outer_xy = ensure_ccw(world_xz_to_blender_xy(WORLD_POLY_R7747943, ANCHOR_XZ))
    # 1.2 m perimeter setback so the park clears surrounding Calle 3 / Cra 13 / Circunvalar carriageways
    park_xy = inset_polygon(outer_xy, 1.20)
    lawn_xy = inset_polygon(park_xy, 1.35)

    # 1. Retaining slope plinth (z 0.0 -> 3.45 m) + perimeter sidewalk & stone curb
    b.add_polygon_prism(park_xy, 0.0, 3.45, "Concrete_8b867d")
    b.add_polygon_prism(park_xy, 3.45, 3.55, "Sidewalk_cfc9be")
    b.add_polygon_ring(park_xy, 0.38, 3.45, 3.68, "Curb_b8b2a8")
    # Landscaped green lawn inside curb
    b.add_polygon_prism(lawn_xy, 3.55, 3.66, "Grass_4e7538")

    # 2. Central circular plaza & radial walkways around 'La Rebeca' fountain
    fcx, fcy = world_xz_to_blender_xy([CENTROID_WORLD_XZ], ANCHOR_XZ)[0]
    b.add_cylinder((fcx, fcy, 3.68), 9.4, 9.2, 0.16, 28, "Cobble_9a948a", smooth=False)
    b.add_cylinder((fcx, fcy, 3.77), 6.2, 6.1, 0.10, 28, "Paving_b8aea0", smooth=False)

    # Radial paths strictly inside the 8-vertex wedge toward W, NE, and S corners
    # In Blender XY relative to ANCHOR (1529.27, 704.59): fcx=-2.39, fcy=+15.20
    # W corner ~(-34, +26), NE corner ~(+31, +24), S corner ~(-17, -26)
    w_pt = (-29.5, 23.0)
    ne_pt = (26.5, 22.0)
    s_pt = (-15.0, -21.0)
    for tx, ty in [w_pt, ne_pt, s_pt]:
        dx, dy = tx - fcx, ty - fcy
        length = math.hypot(dx, dy)
        ang = math.degrees(math.atan2(dy, dx))
        mx_p, my_p = (fcx + tx) * 0.5, (fcy + ty) * 0.5
        b.add_box((mx_p, my_p, 3.68), (length, 3.2, 0.14), "Paving_c47b63", rot_deg=(0.0, 0.0, ang))

    # Tactile crossing bands inside West and North-East approach ends
    b.add_box((-27.5, 22.3, 3.70), (1.8, 3.2, 0.14), "Marking_e8b41c", rot_deg=(0.0, 0.0, -15.0))
    b.add_box((24.5, 21.5, 3.70), (1.8, 3.2, 0.14), "Marking_e8b41c", rot_deg=(0.0, 0.0, 14.0))

    # 3. Ornamental stepped fountain & 'La Rebeca' sculpture (Leónidas Méndez Vera, 1950s)
    # Stepped circular water basin
    b.add_cylinder((fcx, fcy, 3.92), 4.25, 4.15, 0.34, 24, "Stone_c6bfb2", smooth=False)
    b.add_ring((fcx, fcy), 3.45, 4.05, 4.08, 4.55, 24, "Stone_8b857b", smooth=True)
    # Shallow water surface inside basin
    b.add_cylinder((fcx, fcy, 4.38), 3.48, 3.48, 0.06, 24, "Glass_4c7b92", smooth=False)

    # Central fluted pedestal & sculptural shell bowl
    b.add_cylinder((fcx, fcy, 4.65), 1.35, 1.05, 0.60, 16, "Stone_c6bfb2", smooth=True)
    b.add_cylinder((fcx, fcy, 5.25), 0.72, 0.62, 0.70, 14, "Concrete_d8d4cc", smooth=True)
    b.add_cylinder((fcx, fcy, 5.72), 1.55, 1.75, 0.28, 18, "Stone_c6bfb2", smooth=True)
    b.add_cylinder((fcx, fcy, 5.98), 0.78, 0.68, 0.28, 14, "Concrete_d8d4cc", smooth=True)

    # Stylized classical figure of La Rebeca holding an amphora / water bowl
    b.add_cylinder((fcx, fcy, 6.52), 0.42, 0.30, 0.86, 12, "Concrete_d8d4cc", smooth=True)  # draped skirt
    b.add_cylinder((fcx, fcy, 7.22), 0.28, 0.34, 0.58, 12, "Concrete_d8d4cc", smooth=True)  # torso
    b.add_cylinder((fcx, fcy, 7.68), 0.16, 0.15, 0.34, 10, "Concrete_d8d4cc", smooth=True)  # head
    # Raised arms & cuenco / amphora
    b.add_tube((fcx - 0.28, fcy, 7.38), (fcx - 0.42, fcy - 0.15, 7.82), 0.08, 0.07, 8, "Concrete_d8d4cc")
    b.add_tube((fcx + 0.28, fcy, 7.38), (fcx + 0.36, fcy - 0.15, 7.75), 0.08, 0.07, 8, "Concrete_d8d4cc")
    b.add_cylinder((fcx - 0.34, fcy - 0.18, 7.95), 0.22, 0.32, 0.34, 12, "Stone_c6bfb2", smooth=True)

    # 4. Curved stone/wood resting benches around the circular plaza
    for deg in [35, 115, 205, 295]:
        rad = math.radians(deg)
        bx = fcx + math.cos(rad) * 7.6
        by = fcy + math.sin(rad) * 7.6
        b.add_box((bx, by, 3.98), (2.8, 0.85, 0.46), "Concrete_d8d4cc", rot_deg=(0.0, 0.0, deg + 90.0))
        b.add_box((bx, by, 4.24), (2.6, 0.72, 0.08), "Wood_8b5e3c", rot_deg=(0.0, 0.0, deg + 90.0))

    return b.finalize_object("ParqueLaRebeca", collection)
