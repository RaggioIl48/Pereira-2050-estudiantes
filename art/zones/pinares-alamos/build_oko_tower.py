"""Blender 5.2 builder for OKO Tower (Pinares Norte landmark, Pereira 2050).

Reuses ArboledaMeshBuilder, geometry_utils, and shared PBR materials without
creating unique textures or excessive triangles.

Usage:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python art/zones/pinares-alamos/build_oko_tower.py
"""

from __future__ import annotations

import json
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "..", ".."))
ARBOLEDA_ART_DIR = os.path.join(REPO_ROOT, "art", "zones", "parque-arboleda")
if ARBOLEDA_ART_DIR not in sys.path:
    sys.path.insert(0, ARBOLEDA_ART_DIR)

from geometry_utils import (  # noqa: E402
    ArboledaMeshBuilder,
    ensure_ccw,
    export_glb_and_blend,
    inset_polygon,
    reset_metric_scene,
    world_xz_to_blender_xy,
)
from materials import ParqueArboledaMaterialSpec, SPEC_BY_NAME  # noqa: E402

for _spec in (
    ParqueArboledaMaterialSpec(
        "Glass_4f8d90", "Glass", "vidrio",
        "Vidrio arquitectónico azul-verde contemporáneo para torre corporativa/residencial",
        "4f8d90", 0.08, 0.35,
    ),
    ParqueArboledaMaterialSpec(
        "Concrete_e8e4dc", "Concrete", "concreto",
        "Concreto arquitectónico claro losas y pórticos OKO Tower",
        "e8e4dc", 0.76, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45,
    ),
    ParqueArboledaMaterialSpec(
        "Leaf_3b6e3a", "Leaf", "vegetacion",
        "Follaje verde jardineras de acceso",
        "3b6e3a", 0.88, 0.0,
    ),
):
    SPEC_BY_NAME.setdefault(_spec.name, _spec)

OKO_TOWER_ID = "bld_osm_w1508538756"
WORLD_PATH = os.path.join(REPO_ROOT, "public", "data", "pereira-ampliada", "world.json")
OUT_GLB = os.path.join(REPO_ROOT, "public", "models", "zones", "pinares-alamos", "oko-tower.glb")
OUT_BLEND = os.path.join(SCRIPT_DIR, "blend", "oko-tower.blend")
TEXTURES_ROOT = os.path.join(REPO_ROOT, "public", "textures")


def main() -> None:
    with open(WORLD_PATH, "r", encoding="utf-8") as fh:
        world = json.load(fh)
    building = next(b for b in world["buildings"] if b["id"] == OKO_TOWER_ID)
    fp_world = [(p["x"], p["z"]) for p in building["footprint"]]
    xs = [p[0] for p in fp_world]
    zs = [p[1] for p in fp_world]
    center_xz = ((min(xs) + max(xs)) * 0.5, (min(zs) + max(zs)) * 0.5)
    fp_bl = ensure_ccw(world_xz_to_blender_xy(fp_world, center_xz))

    collection = reset_metric_scene()
    b = ArboledaMeshBuilder()

    # 1. Ground-level stone/concrete podium & commercial/lobby base (0 .. 8.0 m)
    b.add_polygon_prism(fp_bl, 0.0, 1.2, "Stone_4b4f54")
    b.add_polygon_prism(inset_polygon(fp_bl, 0.35), 1.2, 7.6, "Glass_4f8d90")
    b.add_polygon_prism(inset_polygon(fp_bl, 0.10), 7.45, 8.15, "Concrete_e8e4dc")

    # Podium structural corner piers & entrance canopy facing west/north street edge
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.add_box((sx * 9.3, sy * 10.2, 4.4), (1.35, 1.35, 6.8), "Concrete_e8e4dc")
    b.add_bounds(-6.5, 6.5, -11.4, -8.8, 4.1, 4.55, "Metal_24282c")
    b.add_bounds(-6.5, 6.5, 8.8, 11.4, 4.1, 4.55, "Metal_24282c")

    # 2. Main 20-story slender tower shaft (8.15 .. 62.6 m)
    core_poly = inset_polygon(fp_bl, 1.45)
    shaft_poly = inset_polygon(fp_bl, 0.85)
    b.add_polygon_prism(core_poly, 8.15, 62.4, "Glass_4f8d90")

    # Sculpted concrete frame & alternating white/charcoal balcony slab bands
    floor_h = (62.4 - 8.15) / 18.0
    for i in range(19):
        z_slab = 8.15 + i * floor_h
        is_accent = i % 3 == 0
        slab_poly = shaft_poly if is_accent else inset_polygon(fp_bl, 1.15)
        mat = "Concrete_f0ece4" if is_accent else "Concrete_d8d4cc"
        b.add_polygon_prism(slab_poly, z_slab, z_slab + 0.38, mat)

    # Vertical structural concrete fins framing corners and central glazing bays
    for px in (-8.4, -3.1, 3.1, 8.4):
        for py in (-10.45, 10.45):
            b.add_box((px, py, 35.3), (0.65, 0.72, 54.3), "Plaster_f0ece4")
    for py in (-6.2, 0.0, 6.2):
        for px in (-9.65, 9.65):
            b.add_box((px, py, 35.3), (0.72, 0.65, 54.3), "Plaster_f0ece4")

    # Dark anodized mullions on mid-bays for facade crispness
    for px in (-5.7, 0.0, 5.7):
        for py in (-10.3, 10.3):
            b.add_box((px, py, 35.3), (0.16, 0.25, 54.0), "Metal_24282c")

    # 3. Crown mechanical penthouse & architectural frame (62.4 .. 66.0 m)
    b.add_polygon_prism(inset_polygon(fp_bl, 0.55), 62.4, 63.3, "Concrete_f0ece4")
    b.add_polygon_prism(inset_polygon(fp_bl, 2.3), 63.3, 65.8, "Concrete_5f5c57")
    b.add_polygon_prism(inset_polygon(fp_bl, 2.0), 65.5, 66.0, "Roof_6e7278")
    # Crown architectural frame fins
    for px in (-8.4, 8.4):
        b.add_bounds(px - 0.45, px + 0.45, -10.5, 10.5, 63.3, 65.7, "Plaster_f0ece4")

    obj = b.finalize_object("OKO Tower | exterior", collection)
    stats = export_glb_and_blend(obj, OUT_GLB, OUT_BLEND, TEXTURES_ROOT, normalize_pivot=True)
    print(json.dumps(stats, indent=2))


if __name__ == "__main__":
    main()
