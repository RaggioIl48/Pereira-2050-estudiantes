"""Blender 5.2 builder for UTP Edificio 1 (Bloque Administrativo + Auditorio Jorge Roa Martínez).

Reuses ArboledaMeshBuilder, geometry_utils, and shared PBR materials.
Built from the exact 25-vertex OSM footprint of `bld_osm_w161733482` (82.82 x 37.03 m).

Usage:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python art/zones/utp-acceso/build_edificio1_admin.py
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
        "Concreto visto claro estructura reticular Edificio 1 UTP",
        "e8e4dc", 0.76, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45,
    ),
    ParqueArboledaMaterialSpec(
        "Glass_4e6e7d", "Glass", "vidrio",
        "Ventanería horizontal continua movimiento moderno UTP",
        "4e6e7d", 0.08, 0.35,
    ),
):
    SPEC_BY_NAME.setdefault(_spec.name, _spec)

UTP_EDIFICIO_1_ID = "bld_osm_w161733482"
WORLD_PATH = os.path.join(REPO_ROOT, "public", "data", "pereira-ampliada", "world.json")
OUT_GLB = os.path.join(REPO_ROOT, "public", "models", "zones", "utp-acceso", "utp-edificio-1.glb")
OUT_BLEND = os.path.join(SCRIPT_DIR, "blend", "utp-edificio-1.blend")
TEXTURES_ROOT = os.path.join(REPO_ROOT, "public", "textures")


def main() -> None:
    with open(WORLD_PATH, "r", encoding="utf-8") as fh:
        world = json.load(fh)
    building = next(b for b in world["buildings"] if b["id"] == UTP_EDIFICIO_1_ID)
    fp_world = [(p["x"], p["z"]) for p in building["footprint"]]
    xs = [p[0] for p in fp_world]
    zs = [p[1] for p in fp_world]
    center_xz = ((min(xs) + max(xs)) * 0.5, (min(zs) + max(zs)) * 0.5)
    fp_bl = ensure_ccw(world_xz_to_blender_xy(fp_world, center_xz))

    collection = reset_metric_scene()
    b = ArboledaMeshBuilder()

    # 1. Ground plinth matching exact 25-vertex concave footprint (0.0 .. 0.65 m)
    b.add_polygon_prism(fp_bl, 0.0, 0.65, "Concrete_5f5c57", clip_concave=True)

    # 2. Modernist ground level: recessed glazed hall + exposed pilotis rhythm (0.65 .. 4.10 m)
    b.add_polygon_prism(inset_polygon(fp_bl, 0.95), 0.65, 3.85, "Glass_4e6e7d", clip_concave=True)
    b.add_polygon_prism(inset_polygon(fp_bl, 0.08), 3.80, 4.25, "Concrete_e8e4dc", clip_concave=True)

    # Pilotis columns along main south & north facades of the long Hans Drews Arango bar
    for px in range(-38, 39, 6):
        b.add_box((px, -0.8, 2.25), (0.55, 0.55, 3.2), "Concrete_e8e4dc")
        b.add_box((px, 14.0, 2.25), (0.55, 0.55, 3.2), "Concrete_e8e4dc")

    # 3. Upper academic/administrative levels (4.25 .. 13.70 m): horizontal concrete slabs & continuous ribbon glazing
    inner_glass = inset_polygon(fp_bl, 0.55)
    slab_outer = inset_polygon(fp_bl, 0.06)
    for lvl in range(3):
        z_base = 4.25 + lvl * 3.15
        z_top = z_base + 3.15
        # Masonry spandrel sill
        b.add_polygon_prism(inset_polygon(fp_bl, 0.18), z_base, z_base + 0.95, "Plaster_f0ece4", clip_concave=True)
        # Continuous ribbon glazing band
        b.add_polygon_prism(inner_glass, z_base + 0.92, z_top - 0.35, "Glass_4e6e7d", clip_concave=True)
        # Projecting concrete floor/sunshade cornice slab
        b.add_polygon_prism(slab_outer, z_top - 0.38, z_top + 0.04, "Concrete_e8e4dc", clip_concave=True)

    # Vertical modernist mullions & structural grid piers along the 82 m bar
    for px in range(-38, 39, 6):
        b.add_box((px, -0.75, 8.9), (0.38, 0.48, 9.5), "Concrete_f0ece4")
        b.add_box((px, 13.9, 8.9), (0.38, 0.48, 9.5), "Concrete_f0ece4")
    for px in range(-35, 38, 3):
        b.add_box((px, -0.58, 8.9), (0.12, 0.22, 9.2), "Metal_24282c")

    # Institutional brick end-cores & Auditorio Jorge Roa Martínez curved rotunda (SW wing)
    b.add_bounds(-41.2, -37.2, 2.5, 14.4, 0.65, 14.1, "Brick_9e4f36")
    b.add_bounds(37.4, 41.2, -1.8, 12.6, 0.65, 14.1, "Brick_9e4f36")
    # Auditorio drum accenting the curved SW bulge of the OSM footprint
    b.add_cylinder((-30.4, -6.4, 6.2), 7.4, 7.6, 12.4, 18, "Brick_9e4f36", smooth=True)
    b.add_cylinder((-30.4, -6.4, 12.55), 7.9, 7.9, 0.45, 18, "Concrete_e8e4dc", smooth=True)

    # 4. Flat roof parapet & technical penthouse core (13.70 .. 14.80 m)
    b.add_polygon_prism(inset_polygon(fp_bl, 0.25), 13.70, 14.20, "Roof_6e7278", clip_concave=True)
    b.add_bounds(-10.0, 10.0, 2.0, 10.5, 14.20, 15.10, "Concrete_d8d4cc")

    obj = b.finalize_object("UTP Edificio 1 | exterior", collection)
    stats = export_glb_and_blend(obj, OUT_GLB, OUT_BLEND, TEXTURES_ROOT, normalize_pivot=True)
    print(json.dumps(stats, indent=2))


if __name__ == "__main__":
    main()
