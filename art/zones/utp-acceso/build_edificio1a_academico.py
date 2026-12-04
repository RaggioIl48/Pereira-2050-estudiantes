"""Blender 5.2 builder for UTP Edificio 1A (Bloque Académico de Acceso).

Reuses ArboledaMeshBuilder, geometry_utils, and shared PBR materials.
Built from the exact OSM footprint of `bld_osm_w150917953` (54.58 x 32.07 m).

Usage:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python art/zones/utp-acceso/build_edificio1a_academico.py
"""

from __future__ import annotations

import json
import os
import sys

sys.dont_write_bytecode = True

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
        "Concrete_e8e4dc", "Concrete", "concreto",
        "Concreto visto claro losas y voladizos Edificio 1A UTP",
        "e8e4dc", 0.76, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45,
    ),
    ParqueArboledaMaterialSpec(
        "Glass_4e6e7d", "Glass", "vidrio",
        "Ventanería académica UTP",
        "4e6e7d", 0.08, 0.35,
    ),
):
    SPEC_BY_NAME.setdefault(_spec.name, _spec)

UTP_EDIFICIO_1A_ID = "bld_osm_w150917953"
WORLD_PATH = os.path.join(REPO_ROOT, "public", "data", "pereira-ampliada", "world.json")
OUT_GLB = os.path.join(REPO_ROOT, "public", "models", "zones", "utp-acceso", "utp-edificio-1a.glb")
OUT_BLEND = os.path.join(SCRIPT_DIR, "blend", "utp-edificio-1a.blend")
TEXTURES_ROOT = os.path.join(REPO_ROOT, "public", "textures")


def main() -> None:
    with open(WORLD_PATH, "r", encoding="utf-8") as fh:
        world = json.load(fh)
    building = next(b for b in world["buildings"] if b["id"] == UTP_EDIFICIO_1A_ID)
    fp_world = [(p["x"], p["z"]) for p in building["footprint"]]
    xs = [p[0] for p in fp_world]
    zs = [p[1] for p in fp_world]
    center_xz = ((min(xs) + max(xs)) * 0.5, (min(zs) + max(zs)) * 0.5)
    fp_bl = ensure_ccw(world_xz_to_blender_xy(fp_world, center_xz))

    collection = reset_metric_scene()
    b = ArboledaMeshBuilder()

    # 1. Concrete retaining plinth matching exact footprint (0.0 .. 0.85 m)
    b.add_polygon_prism(fp_bl, 0.0, 0.85, "Concrete_5f5c57", clip_concave=True)

    # 2. Ground academic arcade + glazed entrance lobby facing Plazoleta de Banderas (+X / +Y)
    b.add_polygon_prism(inset_polygon(fp_bl, 1.25), 0.85, 3.90, "Glass_4e6e7d", clip_concave=True)
    b.add_polygon_prism(inset_polygon(fp_bl, 0.12), 3.85, 4.25, "Concrete_e8e4dc", clip_concave=True)

    # 3. Three upper academic floors in UTP signature terracotta brick + cantilevered concrete slabs
    brick_shell = inset_polygon(fp_bl, 0.45)
    glass_core = inset_polygon(fp_bl, 0.90)
    slab_band = inset_polygon(fp_bl, 0.08)

    for lvl in range(3):
        z0 = 4.25 + lvl * 3.25
        z1 = z0 + 3.25
        b.add_polygon_prism(brick_shell, z0, z0 + 1.05, "Brick_9e4f36", clip_concave=True)
        b.add_polygon_prism(glass_core, z0 + 1.02, z1 - 0.35, "Glass_4e6e7d", clip_concave=True)
        b.add_polygon_prism(slab_band, z1 - 0.38, z1 + 0.05, "Concrete_d8d4cc", clip_concave=True)
        # Perimeter corridor handrail along cantilevered slab edge
        b.add_polygon_ring(inset_polygon(fp_bl, 0.14), 0.08, z0 + 0.05, z0 + 0.95, "Metal_24282c")

    # Structural concrete columns along the perimeter gallery (-2.2° tilted rectangle, safe inner columns)
    for px in (-23.0, -14.0, -5.0, 4.0, 13.0, 22.0):
        for py in (-13.6, 13.6):
            b.add_box((px, py, 7.4), (0.55, 0.55, 13.1), "Concrete_e8e4dc")

    # Vertical brick service/stairwell core on east & west ends
    b.add_bounds(-26.4, -22.2, -11.0, 11.0, 0.85, 14.3, "Brick_9e4f36")
    b.add_bounds(22.2, 26.4, -11.0, 11.0, 0.85, 14.3, "Brick_9e4f36")

    # 4. Flat institutional roof slab + subtle clerestory penthouse (14.0 .. 14.8 m)
    b.add_polygon_prism(inset_polygon(fp_bl, 0.25), 14.00, 14.45, "Roof_6e7278", clip_concave=True)
    b.add_bounds(-9.0, 9.0, -5.0, 5.0, 14.45, 15.10, "Concrete_e8e4dc")

    obj = b.finalize_object("UTP Edificio 1A | exterior", collection)
    stats = export_glb_and_blend(obj, OUT_GLB, OUT_BLEND, TEXTURES_ROOT, normalize_pivot=True)
    print(json.dumps(stats, indent=2))


if __name__ == "__main__":
    main()
