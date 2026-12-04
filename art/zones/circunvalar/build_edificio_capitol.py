"""Builder for Edificio Capitol Circunvalar (`bld_osm_w806198864`) — Avenida Circunvalar.

Representative commercial-gastronomic podium + 6-floor brick/concrete residential-office tower
matching the 8-level (24 m) OSM volume on Avenida Circunvalar.
World anchor: X=668.18, Z=632.29, rotationDeg=2 (envelope 18.2 x 21.2 x 25.4 m).
"""

from __future__ import annotations

import bpy

from geometry_utils import CircunvalarMeshBuilder

WORLD_CENTER_XZ: tuple[float, float] = (668.18, 632.29)
ROTATION_DEG = 2.0


def build_edificio_capitol(collection: bpy.types.Collection) -> bpy.types.Object:
    b = CircunvalarMeshBuilder()

    w = 18.0
    d = 20.6
    hw, hd = w * 0.5, d * 0.5

    # 1. Double-height commercial / gastronomic podium (z 0.0 -> 7.2 m) facing South (-Y in Blender = +Z Circunvalar)
    # Stone plinth & recessed glazed storefront core
    b.add_bounds(-hw, hw, -hd, hd, 0.0, 0.85, "Stone_8b857b")
    b.add_bounds(-hw + 0.8, hw - 0.8, -hd + 1.4, hd - 0.6, 0.85, 6.85, "Concrete_8b867d")

    # Warm lit restaurant/cafe shopfronts on South & East street-facing sides
    b.add_bounds(-hw + 1.1, hw - 1.1, -hd + 1.25, -hd + 1.45, 1.0, 5.8, "GlassLit_f4dc9e")
    b.add_bounds(hw - 0.95, hw - 0.75, -hd + 1.8, hd - 1.4, 1.0, 5.6, "GlassLit_f4dc9e")
    b.add_bounds(-hw + 0.75, -hw + 0.95, -hd + 1.8, hd - 1.4, 1.0, 5.6, "Glass_2c3e4c")

    # Dark steel structural arcade columns along front & corners + storefront mullions
    for cx in [-hw + 0.55, -3.0, 3.0, hw - 0.55]:
        b.add_box((cx, -hd + 0.55, 3.6), (0.55, 0.55, 6.8), "Metal_3b4249")
    for mx in [-6.0, 0.0, 6.0]:
        b.add_box((mx, -hd + 1.32, 3.3), (0.22, 0.25, 5.0), "Metal_3b4249")

    # Podium cornice slab, mezzanine signage frieze, pergola (z=4.25 m) & sloped awnings below (z=2.95 m)
    b.add_bounds(-hw - 0.15, hw + 0.15, -hd - 0.2, hd + 0.1, 6.75, 7.25, "Concrete_e4dfd5")
    b.add_bounds(-hw + 0.8, hw - 0.8, -hd + 1.05, -hd + 1.35, 5.25, 6.10, "Metal_3b4249")
    b.add_bounds(-hw + 0.6, hw - 0.6, -hd - 1.7, -hd + 0.45, 4.25, 4.42, "Metal_3b4249")
    for px in range(-7, 8, 2):
        b.add_bounds(px - 0.12, px + 0.12, -hd - 1.6, -hd + 0.4, 4.42, 4.56, "Wood_8b5e3c")
    # Two clean alternating commercial awnings projecting below the pergola
    b.add_bounds(-7.6, -1.3, -hd - 1.35, -hd + 0.35, 2.95, 3.32, "Awning_b8432e", rot_deg=(-14.0, 0.0, 0.0))
    b.add_bounds(1.3, 7.6, -hd - 1.35, -hd + 0.35, 2.95, 3.32, "Awning_244c3c", rot_deg=(-14.0, 0.0, 0.0))

    # 2. Upper 6-floor residential / office tower (z 7.25 -> 24.15 m, floor-to-floor 2.80 m)
    # Core brick tower mass inset slightly on front for deep continuous balconies
    b.add_bounds(-hw + 0.35, hw - 0.35, -hd + 1.35, hd - 0.35, 7.25, 24.05, "Brick_9e4f36")

    # Vertical brick/plaster structural piers creating Pereira Circunvalar rhythm
    for px in [-hw + 0.5, -3.2, 3.2, hw - 0.5]:
        b.add_bounds(px - 0.45, px + 0.45, -hd + 0.25, -hd + 1.45, 7.25, 24.15, "Plaster_efeae0")
        b.add_bounds(px - 0.40, px + 0.40, hd - 0.60, hd + 0.10, 7.25, 24.15, "Brick_7d3c28")

    # Floor slabs, glazing bands, and tempered-glass balconies across the 6 upper levels
    for lvl in range(6):
        z_floor = 7.25 + lvl * 2.80
        z_top = z_floor + 2.80
        # Horizontal white concrete slab projection around all 4 facades
        b.add_bounds(-hw - 0.10, hw + 0.10, -hd - 0.05, hd + 0.10, z_top - 0.28, z_top, "Concrete_e4dfd5")
        # Glazed window bays on front (South), sides (East/West), and rear (North)
        b.add_bounds(-hw + 1.1, hw - 1.1, -hd + 1.25, -hd + 1.42, z_floor + 0.15, z_top - 0.32, "Glass_2c3e4c")
        b.add_bounds(hw - 0.42, hw - 0.22, -hd + 2.4, hd - 2.0, z_floor + 0.70, z_top - 0.35, "Glass_2c3e4c")
        b.add_bounds(-hw + 0.22, -hw + 0.42, -hd + 2.4, hd - 2.0, z_floor + 0.70, z_top - 0.35, "Glass_2c3e4c")
        b.add_bounds(-hw + 1.8, hw - 1.8, hd - 0.42, hd - 0.22, z_floor + 0.75, z_top - 0.35, "Glass_2c3e4c")
        # Front balcony tempered glass railing + metallic handrail
        b.add_bounds(-hw + 1.0, -3.7, -hd + 0.05, -hd + 0.15, z_floor + 0.05, z_floor + 1.05, "GlassRail_9db3ba")
        b.add_bounds(-2.7, 2.7, -hd + 0.05, -hd + 0.15, z_floor + 0.05, z_floor + 1.05, "GlassRail_9db3ba")
        b.add_bounds(3.7, hw - 1.0, -hd + 0.05, -hd + 0.15, z_floor + 0.05, z_floor + 1.05, "GlassRail_9db3ba")
        b.add_bounds(-hw + 1.0, hw - 1.0, -hd + 0.03, -hd + 0.17, z_floor + 1.05, z_floor + 1.12, "Metal_aeb6bd")

    # Vertical architectural sun-louvers (quiebrasoles) on East/West corners
    for lx in [-hw + 1.3, hw - 1.3]:
        b.add_bounds(lx - 0.10, lx + 0.10, -hd + 0.2, -hd + 0.85, 7.25, 24.05, "Wood_8b5e3c")

    # 3. Roof parapet & recessed mechanical penthouse (z 24.05 -> 25.40 m)
    b.add_bounds(-hw - 0.12, hw + 0.12, -hd - 0.05, hd + 0.10, 24.05, 24.65, "Plaster_efeae0")
    b.add_bounds(-hw + 0.4, hw - 0.4, -hd + 0.5, hd - 0.4, 24.00, 24.20, "Roof_6e7278")
    b.add_bounds(-4.6, 4.6, -2.5, 5.5, 24.20, 25.40, "Concrete_b5b0a6")
    b.add_bounds(-4.7, 4.7, -2.6, 5.6, 25.25, 25.40, "Roof_6e7278")

    return b.finalize_object("EdificioCapitolCircunvalar", collection)
