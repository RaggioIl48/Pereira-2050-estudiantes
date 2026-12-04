"""Orchestrator for Parque de la Libertad, Iglesia La Valvanera & Estación Libertad (Pereira 2050).

Builds anchored world-space environment GLB + landmark GLBs in Blender 5.2 LTS headless,
exports strict imageless Core glTF 2.0 (.glb) + .blend sources, verifies carriageway clearance,
and writes:
- `public/models/zones/parque-libertad/materials-library.json`
- `public/models/zones/parque-libertad/manifest.json`

Usage:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python art/zones/parque-libertad/build_parque_libertad_kit.py
"""

from __future__ import annotations

import json
import math
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "..", ".."))
LA_REBECA_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "la-rebeca"))
for path in (LA_REBECA_DIR, SCRIPT_DIR):
    if path not in sys.path:
        sys.path.insert(0, path)

from build_landmarks import (  # noqa: E402
    build_estacion_libertad,
    build_iglesia_la_valvanera,
)
from build_park import (  # noqa: E402
    ANCHOR_PARQUE_LIBERTAD,
    PARK_GRID_YAW_DEG,
    PARK_PAVING_TOP_WY,
    PARK_PLATEAU_WY,
    build_parque_la_libertad,
    register_extra_materials,
)
from geometry_utils import (  # noqa: E402
    RoadClearanceChecker,
    TerrainSampler,
    export_glb_and_blend,
    reset_metric_scene,
)
from materials import export_materials_library_json  # noqa: E402

PUBLIC_DIR = os.path.join(REPO_ROOT, "public", "models", "zones", "parque-libertad")
BLEND_DIR = os.path.join(SCRIPT_DIR, "blend")
TEXTURES_ROOT = os.path.join(REPO_ROOT, "public", "textures")


def _load_json(rel_path: str) -> dict:
    with open(os.path.join(REPO_ROOT, rel_path), "r", encoding="utf-8") as fh:
        return json.load(fh)


def _local_to_world_xz(lx: float, ly: float) -> tuple[float, float]:
    rad = math.radians(PARK_GRID_YAW_DEG)
    ca, sa = math.cos(rad), math.sin(rad)
    bx = lx * ca - ly * sa
    by = lx * sa + ly * ca
    ax, az = ANCHOR_PARQUE_LIBERTAD
    return (ax + bx, az - by)


def _build_reused_urban_elements(
    catalog: dict,
    checker: RoadClearanceChecker,
    terrain: TerrainSampler,
) -> list[dict]:
    """Curated urban canopy, park lighting & street furniture referencing `catalog.json`."""
    catalog_paths = {el["glbPath"] for el in catalog.get("elements", [])}

    # Tuple: (id, role, glb_path, lx, ly, rot_deg, scale, mode)
    # mode: "planter" (on raised jardineras), "walkway" (on park paving), "sidewalk" (perimeter terrain)
    candidates = [
        # Canopy trees inside the 4 quadrant garden beds (replacing generic cones)
        ("libertad-guayacan-nw1", "park_tree", "models/urban-elements/arbol-guayacan-amarillo.glb", -18.5, +17.5, 22.0, 1.05, "planter"),
        ("libertad-urbano-nw2", "park_tree", "models/urban-elements/arbol-urbano-alcorque.glb", -25.0, +13.0, 115.0, 1.30, "planter"),
        ("libertad-guayacan-ne1", "park_tree", "models/urban-elements/arbol-guayacan-rosado.glb", +15.5, +17.5, 48.0, 1.05, "planter"),
        ("libertad-urbano-ne2", "park_tree", "models/urban-elements/arbol-urbano-alcorque.glb", +21.0, +13.0, 200.0, 1.25, "planter"),
        ("libertad-guayacan-sw1", "park_tree", "models/urban-elements/arbol-guayacan-rosado.glb", -18.5, -18.5, 80.0, 1.05, "planter"),
        ("libertad-urbano-sw2", "park_tree", "models/urban-elements/arbol-urbano-alcorque.glb", -25.0, -13.5, 160.0, 1.30, "planter"),
        ("libertad-guayacan-se1", "park_tree", "models/urban-elements/arbol-guayacan-amarillo.glb", +15.5, -18.5, 140.0, 1.05, "planter"),
        ("libertad-urbano-se2", "park_tree", "models/urban-elements/arbol-urbano-alcorque.glb", +21.0, -13.5, 290.0, 1.25, "planter"),

        # Park pedestrian luminaires along main axes & central plaza
        ("libertad-lamp-n1", "park_lighting", "models/urban-elements/luminaria-residencial-brazo.glb", -6.0, +25.0, 0.0, 1.0, "walkway"),
        ("libertad-lamp-n2", "park_lighting", "models/urban-elements/luminaria-residencial-brazo.glb", +6.0, +25.0, 180.0, 1.0, "walkway"),
        ("libertad-lamp-s1", "park_lighting", "models/urban-elements/luminaria-residencial-brazo.glb", -6.0, -25.0, 0.0, 1.0, "walkway"),
        ("libertad-lamp-s2", "park_lighting", "models/urban-elements/luminaria-residencial-brazo.glb", +6.0, -25.0, 180.0, 1.0, "walkway"),
        ("libertad-lamp-w1", "park_lighting", "models/urban-elements/luminaria-residencial-brazo.glb", -28.0, +4.8, -90.0, 1.0, "walkway"),
        ("libertad-lamp-w2", "park_lighting", "models/urban-elements/luminaria-residencial-brazo.glb", -28.0, -4.8, -90.0, 1.0, "walkway"),
        ("libertad-lamp-e1", "park_lighting", "models/urban-elements/luminaria-residencial-brazo.glb", +27.5, +4.8, 90.0, 1.0, "walkway"),
        ("libertad-lamp-e2", "park_lighting", "models/urban-elements/luminaria-residencial-brazo.glb", +27.5, -4.8, 90.0, 1.0, "walkway"),
        ("libertad-lamp-c1", "park_lighting", "models/urban-elements/luminaria-avenida-simple.glb", -11.5, +10.5, -45.0, 0.90, "walkway"),
        ("libertad-lamp-c2", "park_lighting", "models/urban-elements/luminaria-avenida-simple.glb", +11.5, -10.5, 135.0, 0.90, "walkway"),

        # Recycling stations, compact planters & corner pedestrian signals inside park margin
        ("libertad-reciclaje-n", "recycling_station", "models/urban-elements/punto-ecologico-reciclaje.glb", +7.2, +28.5, -7.0, 1.0, "walkway"),
        ("libertad-reciclaje-s", "recycling_station", "models/urban-elements/punto-ecologico-reciclaje.glb", -7.2, -28.5, 173.0, 1.0, "walkway"),
        ("libertad-jardinera-mon-w", "planter", "models/urban-elements/jardinera-anden-compacta.glb", -6.5, +20.0, -7.0, 1.0, "walkway"),
        ("libertad-jardinera-mon-e", "planter", "models/urban-elements/jardinera-anden-compacta.glb", +3.5, +20.0, -7.0, 1.0, "walkway"),
        ("libertad-semaforo-nw", "pedestrian_signal", "models/urban-elements/semaforo-peatonal-cruce.glb", -32.0, +31.5, -7.0, 1.0, "walkway"),
        ("libertad-semaforo-sw", "pedestrian_signal", "models/urban-elements/semaforo-peatonal-cruce.glb", -32.0, -31.5, 173.0, 1.0, "walkway"),
        ("libertad-hidrante-1", "hydrant", "models/urban-elements/hidrante-urbano.glb", -32.5, +8.0, 0.0, 1.0, "walkway"),
    ]

    placements: list[dict] = []
    for eid, role, glb_path, lx, ly, rot_deg, scale, mode in candidates:
        if glb_path not in catalog_paths:
            raise RuntimeError(f"Reused catalog element missing: {glb_path}")
        wx, wz = _local_to_world_xz(lx, ly)
        clearance, _, worst_road = checker.clearances(wx, wz)
        if clearance < 0.90:
            raise RuntimeError(
                f"Urban element {eid} at ({wx:.2f}, {wz:.2f}) violates carriageway clearance: "
                f"{clearance:.2f} m from {worst_road}"
            )
        bid = checker.inside_building(wx, wz)
        if bid:
            raise RuntimeError(f"Urban element {eid} at ({wx:.2f}, {wz:.2f}) falls inside building {bid}")

        if mode == "planter":
            wy = PARK_PAVING_TOP_WY + 0.36
        elif mode == "walkway":
            wy = PARK_PAVING_TOP_WY
        else:
            wy = terrain.height_at(wx, wz)

        placements.append({
            "id": eid,
            "role": role,
            "glbPath": glb_path,
            "worldPosition": {"x": round(wx, 3), "z": round(wz, 3)},
            "rotationDeg": rot_deg,
            "scale": scale,
            "worldY": round(wy, 3),
        })
    return placements


def main() -> None:
    os.makedirs(PUBLIC_DIR, exist_ok=True)
    os.makedirs(BLEND_DIR, exist_ok=True)
    register_extra_materials()

    world = _load_json("public/data/pereira-ampliada/world.json")
    catalog = _load_json("public/models/urban-elements/catalog.json")
    terrain = TerrainSampler(world, os.path.join(REPO_ROOT, "public", "data", "pereira-ampliada", "terrain.bin"))
    checker = RoadClearanceChecker(world, bbox_xz=(460.0, 660.0, -70.0, 185.0))

    print("Building Parque de la Libertad environment asset (Blender 5.2 LTS headless)...")
    col = reset_metric_scene()
    park_root = build_parque_la_libertad(col, checker)
    park_stats = export_glb_and_blend(
        park_root,
        os.path.join(PUBLIC_DIR, "parque-la-libertad.glb"),
        os.path.join(BLEND_DIR, "parque-la-libertad.blend"),
        TEXTURES_ROOT,
        normalize_pivot=False,
    )

    print("Building Iglesia Nuestra Señora de la Valvanera (Level A landmark)...")
    col = reset_metric_scene()
    valvanera_root = build_iglesia_la_valvanera(col)
    valvanera_stats = export_glb_and_blend(
        valvanera_root,
        os.path.join(PUBLIC_DIR, "iglesia-la-valvanera.glb"),
        os.path.join(BLEND_DIR, "iglesia-la-valvanera.blend"),
        TEXTURES_ROOT,
        normalize_pivot=True,
    )

    print("Building Estación Megabús Libertad CL 13-K8 (Level A landmark)...")
    col = reset_metric_scene()
    estacion_root = build_estacion_libertad(col)
    estacion_stats = export_glb_and_blend(
        estacion_root,
        os.path.join(PUBLIC_DIR, "estacion-libertad.glb"),
        os.path.join(BLEND_DIR, "estacion-libertad.blend"),
        TEXTURES_ROOT,
        normalize_pivot=True,
    )

    reused_elements = _build_reused_urban_elements(catalog, checker, terrain)

    # Export materials-library.json (extend shared library with any registered extra materials)
    export_materials_library_json(os.path.join(PUBLIC_DIR, "materials-library.json"))

    all_mats = sorted(
        set(park_stats["materials"])
        | set(valvanera_stats["materials"])
        | set(estacion_stats["materials"])
    )
    total_tris = (
        park_stats["triangleCount"]
        + valvanera_stats["triangleCount"]
        + estacion_stats["triangleCount"]
    )

    manifest = {
        "schemaVersion": "1.0",
        "zoneId": "parque-libertad",
        "label": "Parque de la Libertad, Iglesia La Valvanera y entorno (Pereira 2050)",
        "coordinateContract": {
            "units": "m",
            "upAxis": "+Y",
            "frontAxis": "+Z",
            "landmarksPivot": "centered X/Z at 0.000 m, min.y = 0.000 m (for loadBundledBuildingModel + swapFootprintAxes=true)",
            "environmentPivot": "fixed world anchor (anchor.x, 0, anchor.z); Y calibrated to flattenPlazas plateau (-0.7179 m)",
            "materialConvention": "Kind_RRGGBB (compatible with src/scene/materials/surfaceMaterials.ts)",
            "gltfExtensionsRequired": [],
        },
        "totalTriangles": total_tris,
        "sharedMaterialsUsed": all_mats,
        "landmarks": [
            {
                "id": "iglesia-la-valvanera",
                "displayName": "Iglesia Nuestra Señora de la Valvanera",
                "buildingId": "bld_osm_w1571643720",
                "glbPath": "models/zones/parque-libertad/iglesia-la-valvanera.glb",
                "blendPath": "art/zones/parque-libertad/blend/iglesia-la-valvanera.blend",
                "landmarkModelSpec": {
                    "referenceWidth": 15.56,
                    "referenceDepth": 55.91,
                    "referenceHeight": 9.0,
                    "rotationDeg": -6.0,
                    "swapFootprintAxes": True,
                    "offset": {"x": 0.0, "z": 0.0},
                },
                **valvanera_stats,
            },
            {
                "id": "estacion-libertad",
                "displayName": "Estación Megabús Libertad CL 13-K8",
                "buildingId": "bld_osm_r7736584",
                "glbPath": "models/zones/parque-libertad/estacion-libertad.glb",
                "blendPath": "art/zones/parque-libertad/blend/estacion-libertad.blend",
                "landmarkModelSpec": {
                    "referenceWidth": 8.64,
                    "referenceDepth": 26.44,
                    "referenceHeight": 12.0,
                    "rotationDeg": -6.7,
                    "swapFootprintAxes": True,
                    "offset": {"x": 0.0, "z": 0.0},
                },
                **estacion_stats,
            },
        ],
        "environmentAssets": [
            {
                "id": "parque-la-libertad",
                "displayName": "Parque de la Libertad y Monumento al Estudiante",
                "areaId": "area_osm_r6038746",
                "glbPath": "models/zones/parque-libertad/parque-la-libertad.glb",
                "blendPath": "art/zones/parque-libertad/blend/parque-la-libertad.blend",
                "anchor": {
                    "x": ANCHOR_PARQUE_LIBERTAD[0],
                    "y": 0.0,
                    "z": ANCHOR_PARQUE_LIBERTAD[1],
                },
                "plateauWy": PARK_PLATEAU_WY,
                **park_stats,
            }
        ],
        "reusedUrbanElements": reused_elements,
    }

    manifest_path = os.path.join(PUBLIC_DIR, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, indent=2, ensure_ascii=False)

    print(
        f"Done! Total tris: {total_tris} "
        f"(parque={park_stats['triangleCount']}, valvanera={valvanera_stats['triangleCount']}, "
        f"estacion={estacion_stats['triangleCount']}), {len(reused_elements)} reused urban elements."
    )


if __name__ == "__main__":
    main()
