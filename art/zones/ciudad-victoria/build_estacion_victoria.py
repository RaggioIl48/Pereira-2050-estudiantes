"""Builds the Estacion Megabus Victoria BRT GLB and Blend source (bld_osm_r7428557).

Run from the worktree root:
  blender --background --factory-startup --python-exit-code 1 --python art/zones/ciudad-victoria/build_estacion_victoria.py
"""

from __future__ import annotations

import json
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

from geometry_utils import VictoriaMeshBuilder, export_glb_and_blend, reset_metric_scene  # noqa: E402

BUILDING_ID = "bld_osm_r7428557"
OUT_GLB = os.path.join(ROOT, "public", "models", "zones", "ciudad-victoria", "estacion-victoria.glb")
OUT_BLEND = os.path.join(HERE, "blend", "estacion-victoria.blend")
TEXTURES_ROOT = os.path.join(ROOT, "public", "textures")


def build_estacion_victoria(col: bpy.types.Collection) -> tuple[bpy.types.Object, dict]:
    b = VictoriaMeshBuilder()

    concrete = "Concrete_d8d4cc"
    concrete_dark = "Concrete_8b867d"
    tactile = "Marking_e8b41c"
    metal_roof = "Metal_aeb6bd"
    metal_dark = "Metal_3a424a"
    metal_mid = "Metal_6b737b"
    glass = "Glass_4c7b92"
    paint_green = "Paint_1d8a46"
    emissive = "Emissive_fff2d6"

    # Oriented at -7 deg on Carrera 10:
    # Blender X: 24.8 m (-12.4 .. +12.4 along Carrera 10)
    # Blender Y: 5.8 m (-2.9 .. +2.9 across platform + canopy overhang; +Y = Megabus north lane, -Y = Plaza Civica south)
    # Blender Z: 4.65 m total height

    # 1. Raised BRT Concrete Boarding Platform & Yellow Tactile Safety Strips (z: 0.0 -> 0.90 m)
    b.add_bounds(-8.4, 11.8, -2.25, 2.25, 0.0, 0.88, concrete_dark)
    b.add_bounds(-8.4, 11.8, -2.30, 2.30, 0.80, 0.92, concrete)
    # Continuous yellow tactile boarding edge along Megabus lane (+Y) and south safety rim (-Y)
    b.add_bounds(-8.3, 11.7, 1.98, 2.31, 0.88, 0.94, tactile)
    b.add_bounds(-8.3, 11.7, -2.31, -2.06, 0.88, 0.94, tactile)

    # 2. Accessible West Pedestrian Access Ramp & Tubular Handrails (x: -12.4 -> -8.4)
    b.add_sloped_extrusion_y(
        [(-12.4, 0.0), (-8.4, 0.0), (-8.4, 0.92), (-12.4, 0.12)],
        -1.95,
        1.95,
        concrete,
    )
    b.add_bounds(-12.4, -8.4, -1.98, -1.86, 0.0, 0.92, concrete_dark)
    b.add_bounds(-12.4, -8.4, 1.86, 1.98, 0.0, 0.92, concrete_dark)
    # Sloped ramp handrails along both sides
    for ry in (-1.92, 1.92):
        b.add_tube((-12.2, ry, 0.12), (-12.2, ry, 1.05), 0.04, 0.04, 6, metal_dark)
        b.add_tube((-10.3, ry, 0.50), (-10.3, ry, 1.45), 0.04, 0.04, 6, metal_dark)
        b.add_tube((-8.5, ry, 0.92), (-8.5, ry, 1.85), 0.04, 0.04, 6, metal_dark)
        b.add_tube((-12.2, ry, 1.02), (-8.5, ry, 1.82), 0.045, 0.045, 6, metal_mid)

    # 3. Entry Turnstile Portal & Institutional BRT Green Frieze (brand-free)
    b.add_bounds(-8.35, -7.85, -1.9, -0.7, 0.92, 3.25, metal_dark)
    b.add_bounds(-8.35, -7.85, 0.7, 1.9, 0.92, 3.25, metal_dark)
    b.add_bounds(-8.45, -7.65, -2.1, 2.1, 3.05, 3.65, metal_dark)
    # Signature institutional green header stripe (no brand text/logo)
    b.add_bounds(-8.50, -7.60, -2.14, 2.14, 3.20, 3.55, paint_green)
    # Turnstile pedestals
    for ty in (-1.0, 0.0, 1.0):
        b.add_bounds(-7.7, -6.9, ty - 0.16, ty + 0.16, 0.92, 1.88, metal_mid)
        b.add_bounds(-7.6, -7.0, ty - 0.22, ty + 0.22, 1.40, 1.50, paint_green)

    # 4. Tubular Steel Columns & Tempered Glass Passenger Shelter (x: -6.5 -> +11.6)
    col_xs = (-6.5, -2.0, 2.5, 7.0, 11.4)
    for cx in col_xs:
        for cy in (-2.05, 2.05):
            b.add_tube((cx, cy, 0.90), (cx, cy, 3.92), 0.11, 0.11, 8, metal_dark, smooth=True)
        # Cross roof truss beam
        b.add_bounds(cx - 0.14, cx + 0.14, -2.4, 2.4, 3.72, 3.95, metal_dark)

    # South plaza-facing windscreen glazing & metal kickplates (-Y)
    for i in range(len(col_xs) - 1):
        x0 = col_xs[i] + 0.12
        x1 = col_xs[i + 1] - 0.12
        b.add_bounds(x0, x1, -2.08, -1.96, 0.92, 1.30, metal_dark)
        b.add_bounds(x0, x1, -2.04, -1.98, 1.30, 3.35, glass)
        b.add_bounds(x0, x1, -2.10, -1.94, 3.35, 3.48, metal_mid)

    # North boarding side (+Y): recessed sliding door bays + solid glass piers
    for i in range(len(col_xs) - 1):
        x0 = col_xs[i] + 0.12
        x1 = col_xs[i + 1] - 0.12
        xm = (x0 + x1) * 0.5
        if i in (1, 2):
            # Automated sliding boarding doors bay
            b.add_bounds(x0, x1, 1.94, 2.12, 3.15, 3.50, metal_dark)
            b.add_bounds(x0, x1, 1.92, 2.14, 3.25, 3.44, paint_green)
            b.add_bounds(x0, xm - 1.15, 1.98, 2.06, 0.92, 3.15, glass)
            b.add_bounds(xm + 1.15, x1, 1.98, 2.06, 0.92, 3.15, glass)
        else:
            b.add_bounds(x0, x1, 1.96, 2.08, 0.92, 1.30, metal_dark)
            b.add_bounds(x0, x1, 1.98, 2.04, 1.30, 3.35, glass)

    # Internal passenger bench & route map totem
    b.add_bounds(-0.5, 4.5, -1.55, -1.10, 0.92, 1.38, metal_mid)
    b.add_bounds(9.2, 9.6, -0.8, 0.8, 0.92, 2.90, metal_dark)
    b.add_bounds(9.15, 9.65, -0.7, 0.7, 1.5, 2.75, emissive)

    # 5. Signature Silver Gently-Vaulted Corrugated Canopy (x: -11.6 -> +12.4, y: -2.9 -> +2.9)
    # Overhangs platform & bus edge cleanly (seen in Centro de la ciudad de Pereira.JPG)
    b.add_barrel_vault((0.4, 0.0), 5.8, 24.0, 3.85, 0.62, 0.16, 10, metal_roof, along_axis="X", smooth=True)
    # Dark perimeter gutter trim along east/west & long sides
    b.add_bounds(-11.6, 12.4, -2.90, -2.72, 3.82, 4.02, metal_dark)
    b.add_bounds(-11.6, 12.4, 2.72, 2.90, 3.82, 4.02, metal_dark)
    # Subtle corrugated roof ribs running across the silver vault
    for rx in range(-10, 13, 2):
        b.add_barrel_vault((float(rx), 0.0), 5.72, 0.18, 3.92, 0.63, 0.09, 10, metal_mid, along_axis="X", smooth=False)
    # Under-canopy linear LED luminaire strips
    for lx in (-4.2, 0.2, 4.8, 9.2):
        b.add_bounds(lx - 1.2, lx + 1.2, -0.25, 0.25, 3.74, 3.84, emissive)

    mesh_obj = b.finalize_object("EstacionMegabusVictoria", col)
    mesh_obj["buildingId"] = BUILDING_ID
    stats = export_glb_and_blend(mesh_obj, OUT_GLB, OUT_BLEND, TEXTURES_ROOT)
    return mesh_obj, stats


def main() -> None:
    col = reset_metric_scene()
    _, stats = build_estacion_victoria(col)
    print("ESTACION_VICTORIA", json.dumps(stats))


if __name__ == "__main__":
    main()
