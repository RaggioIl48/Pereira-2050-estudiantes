"""Parque El Lago: plaza slab, lake basin, causeway, hub fountain, nozzle stumps, hedge ring and lawns.

Everything is anchored at the lake centre (world -469.55, -50.9) with y = 0 at the plaza level, and is
exported without re-centering (`normalize_pivot=False`) so the application places it at that anchor.
Plan geometry (park outline, water basins, lawns) is the OpenStreetMap trace, not an invention; the
coping, depths, stumps and hedge are estimates from the reference photographs (see the design file).
"""

from __future__ import annotations

import math

import bpy

from common import (
    ANCHOR, DATA, DESIGN, Pt, add_cone, add_flat_face, add_slab_with_holes, arc, centroid, circle, dedupe,
    ring_pts, to_blender,
)
from geometry_utils import ParkMeshBuilder, ensure_ccw, inset_polygon

M_SLAB = "Stone_b3a998"
M_COPING = "Stone_a79f8e"
M_STUMP = "Concrete_c2bdb2"
M_CURB = "Curb_9d998f"
M_GRASS = "Grass_5e8d3a"
M_HEDGE = "Leaf_93b43c"
M_WATER = "Paint_9ca67c"
M_FLOOR = "Paint_9ba35a"
M_JET = "GlassRail_dfeff2"

LAKE = DESIGN["lake"]
CAUSE = DESIGN["causeway"]
HUB = DESIGN["hub"]
SLAB = DESIGN["slab"]


def nozzle_positions() -> list[tuple[float, float, float]]:
    """(x, y, jet height) in Blender coordinates; mirrors nozzlePositions() in parqueElLago.ts."""
    out = []
    axis = math.radians(CAUSE["angleDeg"])
    for ring in DESIGN["nozzleRings"]:
        for i in range(ring["count"]):
            a = math.radians(ring["phaseDeg"] + 360.0 / ring["count"] * i)
            across = abs(math.sin(a - axis) * ring["radiusM"])
            if across < CAUSE["widthM"] / 2 + 0.9:
                continue
            out.append((math.cos(a) * ring["radiusM"], -math.sin(a) * ring["radiusM"], ring["jetHeightM"]))
    return out


def _arc_band(b: ParkMeshBuilder, r: float, width: float, a0: float, a1: float, z0: float, z1: float, mat: str) -> None:
    outer = arc(0.0, 0.0, r + width / 2, a0, a1)
    inner = arc(0.0, 0.0, r - width / 2, a0, a1)
    b.add_polygon_prism(outer + list(reversed(inner)), z0, z1, mat)


def build_park(collection: bpy.types.Collection) -> bpy.types.Object:
    b = ParkMeshBuilder()
    top = SLAB["topM"]

    water_rings = [ensure_ccw(dedupe(to_blender(ring_pts(r)))) for r in DATA["lakeBasin"]["rings"]]
    lake_c = (0.0, 0.0)
    outer = to_blender(ring_pts(DATA["park"]["outer"][0]))
    holes = [to_blender(ring_pts(h)) for h in DATA["park"]["holes"]]

    # 1. Plaza slab: the OSM park outline minus its holes (water basins, small lawns, the cafe).
    add_slab_with_holes(b, outer, holes, top - SLAB["thicknessM"], top, M_SLAB)
    # Step against the street pavements: a narrow curb along the outer outline.
    b.add_polygon_ring(outer, 0.2, top, top + 0.1, M_CURB)

    # 2. Lake: basin floor, translucent water, stone coping (also forms the causeway and hub walls).
    for ring in water_rings:
        add_flat_face(b, ring, LAKE["basinFloorM"], M_FLOOR)
        add_flat_face(b, ring, LAKE["waterSurfaceM"], M_WATER)
        t = LAKE["copingWidthM"]
        b.add_polygon_ring(inset_polygon(ring, -t), t, LAKE["basinFloorM"], LAKE["copingHeightM"], M_COPING)

    # 3. Central fountain on the hub: stone rim, water disc, pedestal and jets.
    fr, rim = HUB["fountainRadiusM"], HUB["fountainRimHeightM"]
    b.add_polygon_ring(circle(*lake_c, fr, 32), 0.32, top, rim, M_COPING)
    b.add_cylinder((0, 0, 0.22), fr - 0.3, fr - 0.3, 0.08, 32, M_WATER, smooth=False)
    b.add_cylinder((0, 0, 0.5), 0.34, 0.28, 0.9, 12, M_STUMP)
    add_cone(b, 0, 0, 0.95, 0.16, 0.025, 3.4, 8, M_JET)
    for k in range(8):
        a = k * math.pi / 4
        add_cone(b, math.cos(a) * 1.3, math.sin(a) * 1.3, 0.22, 0.1, 0.02, 1.5, 8, M_JET)

    # 4. Jet stumps standing in the water (estimated count and radii).
    # Their caps stay below the coping, as in photographs 1 and 2.
    stump_top = LAKE["stumpTopM"]
    stump_h = stump_top - 0.04 - LAKE["basinFloorM"]
    for x, y, jet in nozzle_positions():
        b.add_cylinder((x, y, LAKE["basinFloorM"] + stump_h / 2), 0.46, 0.4, stump_h, 14, M_STUMP)
        b.add_cylinder((x, y, stump_top - 0.04), 0.52, 0.52, 0.08, 14, M_STUMP)
        add_cone(b, x, y, stump_top, 0.13, 0.02, jet, 8, M_JET)

    # 5. Hedge ring just outside the coping, open where the causeway meets the promenade.
    r_h, w_h = LAKE["hedgeRadiusM"], LAKE["hedgeWidthM"]
    axis = -math.radians(CAUSE["angleDeg"])  # Blender y points north, the world angle runs towards south
    gap = (CAUSE["widthM"] / 2 + 0.8) / r_h
    for start in (axis + gap, axis + math.pi + gap):
        a0, a1 = start, start + math.pi - 2 * gap
        _arc_band(b, r_h, w_h, a0, a1, top, top + 0.4, M_HEDGE)
        _arc_band(b, r_h, w_h - 0.2, a0, a1, top + 0.4, LAKE["hedgeHeightM"] + top, M_HEDGE)

    # 6. Lawns of the OSM landuse=grass relation, with an edging curb.
    for ring in DATA["lawns"]["rings"]:
        poly = ensure_ccw(dedupe(to_blender(ring_pts(ring))))
        b.add_polygon_prism(poly, 0.0, SLAB["lawnHeightM"], M_GRASS)
        b.add_polygon_ring(poly, 0.18, 0.0, SLAB["lawnHeightM"] + 0.08, M_CURB)

    return b.finalize_object("ParqueElLago", collection)
