"""Blender 5.2 builder for Nivel A corridor landmarks (La Rebeca-Comfamiliar, Pereira 2050).

Reuses ArboledaMeshBuilder, geometry_utils, and materials from `art/zones/parque-arboleda`
without duplicating shared Blender utilities.

Usage:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python art/zones/la-rebeca-corridor/build_corridor_landmarks.py
"""

from __future__ import annotations

import json
import math
import os
import sys

import bpy
from mathutils import Matrix

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "..", ".."))
ARBOLEDA_ART_DIR = os.path.join(REPO_ROOT, "art", "zones", "parque-arboleda")
if ARBOLEDA_ART_DIR not in sys.path:
    sys.path.insert(0, ARBOLEDA_ART_DIR)

from geometry_utils import (  # noqa: E402
    ArboledaMeshBuilder,
    RoadClearanceChecker,
    TerrainSampler,
    ensure_ccw,
    export_glb_and_blend,
    inset_polygon,
    reset_metric_scene,
    world_xz_to_blender_xy,
)
from materials import ParqueArboledaMaterialSpec, SPEC_BY_NAME  # noqa: E402

for _spec in (
    ParqueArboledaMaterialSpec(
        "Glass_7da0b0", "Glass", "vidrio",
        "Vidrio reflectivo azul-grisáceo diurno ventanería Sede La Enseñanza",
        "7da0b0", 0.08, 0.35,
    ),
    ParqueArboledaMaterialSpec(
        "Paint_1682d6", "Paint", "pintura",
        "Azul institucional Comfamiliar Risaralda fachada Circunvalar",
        "1682d6", 0.56, 0.0,
    ),
    ParqueArboledaMaterialSpec(
        "Paint_ffd024", "Paint", "pintura",
        "Amarillo institucional cenefa superior cubierta Sede La Enseñanza",
        "ffd024", 0.54, 0.0,
    ),
    ParqueArboledaMaterialSpec(
        "Concrete_a8a49c", "Concrete", "concreto",
        "Concreto gris texturizado ala lateral oeste Sede La Enseñanza",
        "a8a49c", 0.80, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45,
    ),
):
    SPEC_BY_NAME[_spec.name] = _spec

PUBLIC_DIR = os.path.join(REPO_ROOT, "public", "models", "zones", "la-rebeca-corridor")
BLEND_DIR = os.path.join(SCRIPT_DIR, "blend")
TEXTURES_ROOT = os.path.join(REPO_ROOT, "public", "textures")

SEDE_ENSENANZA_ID = "bld_osm_w1151968210"
SEDE_ENSENANZA_CENTER_XZ: tuple[float, float] = (1707.475, 714.605)


def _rotate_object_z(obj: bpy.types.Object, deg: float) -> None:
    rot = Matrix.Rotation(math.radians(deg), 4, "Z")
    for v in obj.data.vertices:
        v.co = rot @ v.co
    obj.data.update()


def _add_inset_prism(
    b: ArboledaMeshBuilder,
    outer_pts: list[tuple[float, float]],
    inset_m: float,
    z0: float,
    z1: float,
    mat_name: str,
) -> None:
    inner = inset_polygon(ensure_ccw(outer_pts), inset_m)
    b.add_polygon_prism(inner, z0, z1, mat_name)


def build_sede_comfamiliar_ensenanza(
    collection: bpy.types.Collection,
    osm_footprint_world: list[tuple[float, float]],
) -> bpy.types.Object:
    """Sede Comfamiliar Antiguo Colegio La Enseñanza (Av. Circunvalar #1-57, REF-01)."""
    b = ArboledaMeshBuilder()
    fp_bl = ensure_ccw(world_xz_to_blender_xy(osm_footprint_world, SEDE_ENSENANZA_CENTER_XZ))

    # 1. Exact footprint dark concrete plinth (z = 0.00 .. 0.85 m) guarantees exact OSM AABB
    b.add_polygon_prism(fp_bl, 0.0, 0.85, "Concrete_5f5c57")

    # 2. Ground floor (z = 0.85 .. 5.35 m): Comfamiliar blue dado + clerestory ribbon windows + white mid-beam
    _add_inset_prism(b, fp_bl, 0.16, 0.85, 2.50, "Paint_1682d6")
    _add_inset_prism(b, fp_bl, 0.36, 2.45, 3.50, "Glass_7da0b0")
    _add_inset_prism(b, fp_bl, 0.15, 3.48, 3.76, "Plaster_f0ece4")
    _add_inset_prism(b, fp_bl, 0.14, 3.74, 5.35, "Paint_1682d6")

    # 3. Upper floor (z = 5.32 .. 7.68 m): continuous dark-mullioned ribbon glazing + crisp white lintel
    _add_inset_prism(b, fp_bl, 0.36, 5.32, 7.25, "Glass_7da0b0")
    _add_inset_prism(b, fp_bl, 0.15, 7.22, 7.68, "Plaster_f0ece4")

    # 4. Signature projecting bright yellow roof fascia band (z = 7.65 .. 8.85 m) + flat roof
    _add_inset_prism(b, fp_bl, 0.04, 7.65, 8.85, "Paint_ffd024")
    _add_inset_prism(b, fp_bl, 0.25, 8.70, 9.00, "Concrete_5f5c57")

    # 5. North Av. Circunvalar front facade details (y ~ +18.7 .. +19.7 before +90-deg rotation)
    # West stone/concrete corner wing visible on left of REF-01
    b.add_bounds(-16.1, -9.8, 17.8, 19.35, 0.85, 7.68, "Concrete_a8a49c")
    b.add_bounds(-15.5, -10.4, 19.15, 19.50, 0.85, 2.55, "Paint_1682d6")
    b.add_bounds(-15.5, -10.4, 19.15, 19.50, 5.32, 7.25, "Glass_7da0b0")

    # Crisp white structural piers along North Circunvalar facade & East/West corners
    for px in (-9.6, -4.4, 0.8, 5.8, 8.9):
        b.add_bounds(px - 0.34, px + 0.34, 18.65, 19.45, 0.85, 7.68, "Plaster_f0ece4")
    # Dark vertical mullions along North upper & clerestory ribbon windows
    for mx in (-7.0, -1.8, 3.3, 7.4):
        b.add_bounds(mx - 0.08, mx + 0.08, 18.95, 19.22, 5.32, 7.25, "Metal_24282c")
        b.add_bounds(mx - 0.08, mx + 0.08, 18.95, 19.22, 2.45, 3.50, "Metal_24282c")

    # Recessed white entrance portico + warm glazed doors + institutional Comfamiliar blue plaque + handrail
    b.add_bounds(-4.5, -0.1, 18.75, 19.65, 0.20, 4.35, "Plaster_f0ece4")
    b.add_bounds(-3.7, -0.9, 18.85, 19.52, 0.20, 3.35, "GlassLit_f4dc9e")
    b.add_bounds(-3.75, -0.85, 19.48, 19.62, 3.32, 3.46, "Metal_24282c")
    b.add_bounds(-2.35, -2.25, 19.48, 19.62, 0.20, 3.40, "Metal_24282c")
    # Blue fascia sign-panel above entrance with bright yellow accent stripe
    b.add_bounds(-4.6, 5.2, 19.38, 19.72, 3.74, 5.20, "Paint_1682d6")
    b.add_bounds(-3.8, 4.4, 19.65, 19.78, 4.02, 4.22, "Paint_ffd024")
    # Portico entrance step handrail (kept inside North footprint edge y <= 19.71)
    b.add_bounds(-3.9, -3.75, 19.30, 19.68, 0.20, 1.15, "Metal_24282c")
    b.add_bounds(-0.85, -0.70, 19.30, 19.68, 0.20, 1.15, "Metal_24282c")

    # 6. West side street facade (x ~ -17.36..-15.88 before +90-deg rotation) white piers & dark mullions
    for py in (-14.0, -7.0, 0.0, 7.0, 14.0):
        t = (19.72 - py) / (19.72 - (-18.42))
        wx = -15.88 + (-17.36 - (-15.88)) * t
        b.add_bounds(wx - 0.35, wx + 0.55, py - 0.34, py + 0.34, 0.85, 7.68, "Plaster_f0ece4")
    for my in (-10.5, -3.5, 3.5, 10.5):
        t = (19.72 - my) / (19.72 - (-18.42))
        wx = -15.88 + (-17.36 - (-15.88)) * t
        b.add_bounds(wx + 0.20, wx + 0.45, my - 0.08, my + 0.08, 5.32, 7.25, "Metal_24282c")
        b.add_bounds(wx + 0.20, wx + 0.45, my - 0.08, my + 0.08, 2.45, 3.50, "Metal_24282c")

    obj = b.finalize_object("SedeComfamiliarEnsenanza", collection)
    _rotate_object_z(obj, 90.0)
    return obj


def main() -> None:
    with open(os.path.join(REPO_ROOT, "public", "data", "pereira-ampliada", "world.json"), "r", encoding="utf-8") as fh:
        world = json.load(fh)

    footprint = None
    for bld in world.get("buildings", []):
        if bld.get("id") == SEDE_ENSENANZA_ID:
            footprint = [(float(p["x"]), float(p["z"])) for p in bld["footprint"]]
            break
    if not footprint:
        raise KeyError(f"Building {SEDE_ENSENANZA_ID} not found in world.json")

    terrain = TerrainSampler(world, os.path.join(REPO_ROOT, "public", "data", "pereira-ampliada", "terrain.bin"))
    checker = RoadClearanceChecker(world, (1640.0, 1780.0, 660.0, 770.0))

    col = reset_metric_scene()
    obj = build_sede_comfamiliar_ensenanza(col, footprint)

    glb_path = os.path.join(PUBLIC_DIR, "sede-comfamiliar-ensenanza.glb")
    blend_path = os.path.join(BLEND_DIR, "sede-comfamiliar-ensenanza.blend")
    stats = export_glb_and_blend(obj, glb_path, blend_path, TEXTURES_ROOT, normalize_pivot=True)

    clearances = []
    for wx, wz in footprint:
        veh_c, _, worst_road = checker.clearances(wx, wz)
        clearances.append({"x": wx, "z": wz, "clearanceM": round(veh_c, 3), "road": worst_road})

    manifest = {
        "sectorId": "la-rebeca-corridor",
        "generatedAt": "2026-12-01",
        "landmarks": [
            {
                "id": "sede-comfamiliar-ensenanza",
                "buildingId": SEDE_ENSENANZA_ID,
                "name": "Sede Comfamiliar Antiguo Colegio La Enseñanza",
                "glbPath": "models/zones/la-rebeca-corridor/sede-comfamiliar-ensenanza.glb",
                "centerXZ": {"x": SEDE_ENSENANZA_CENTER_XZ[0], "z": SEDE_ENSENANZA_CENTER_XZ[1]},
                "groundAtCenterY": round(terrain.height_at(*SEDE_ENSENANZA_CENTER_XZ), 3),
                "rotationDeg": -90,
                "swapFootprintAxes": False,
                "stats": stats,
                "roadClearances": clearances,
            }
        ],
    }

    os.makedirs(PUBLIC_DIR, exist_ok=True)
    manifest_path = os.path.join(PUBLIC_DIR, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, indent=2)

    print(
        json.dumps(
            {
                "glbPath": glb_path,
                "triangleCount": stats["triangleCount"],
                "sizeBytes": stats["sizeBytes"],
                "materials": stats["materials"],
                "dimensionsGltf": stats["dimensionsGltf"],
                "minRoadClearanceM": min(c["clearanceM"] for c in clearances),
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
