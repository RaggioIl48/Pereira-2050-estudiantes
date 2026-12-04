"""Orchestrator for Gobernacion de Risaralda, Parque Olaya & Puentes 3D (Pereira 2050).

Builds 4 ZoneLandmark buildings + 4 bridge substructures + 1 Parque Olaya environment asset
in Blender 5.2 LTS headless, exports strict imageless Core glTF 2.0 (.glb) + .blend sources,
verifies zero road collisions on all reused urban-elements instances, and writes:
- `public/models/zones/gobernacion/materials-library.json`
- `public/models/zones/gobernacion/manifest.json`

Usage:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python art/zones/gobernacion/build_gobernacion_kit.py
"""

from __future__ import annotations

import json
import math
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "..", ".."))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import bpy  # noqa: E402

from build_bridges import (  # noqa: E402
    ANCHOR_COMPLEJO_1,
    ANCHOR_COMPLEJO_2,
    ANCHOR_PARQUE_OLAYA,
    ANCHOR_PEATONAL_BELALCAZAR,
    ANCHOR_PEATONAL_FERROCARRIL,
    build_parque_olaya_entorno,
    build_puente_av30_calle17,
    build_puente_calle17_belalcazar,
    build_puente_peatonal_belalcazar,
    build_puente_peatonal_ferrocarril,
)
from build_landmarks import (  # noqa: E402
    ESTACION_CENTER_XZ,
    GOBERNACION_CENTER_XZ,
    ANEXO_CENTER_XZ,
    MOVILIDAD_CENTER_XZ,
    build_estacion_ferrocarril,
    build_gobernacion_anexo,
    build_gobernacion_risaralda,
    build_instituto_movilidad,
)
from geometry_utils import export_glb_and_blend, reset_metric_scene  # noqa: E402
from materials import export_materials_library_json  # noqa: E402

PUBLIC_DIR = os.path.join(REPO_ROOT, "public", "models", "zones", "gobernacion")
BLEND_DIR = os.path.join(SCRIPT_DIR, "blend")
TEXTURES_ROOT = os.path.join(REPO_ROOT, "public", "textures")


def _load_json(rel_path: str) -> dict:
    with open(os.path.join(REPO_ROOT, rel_path), "r", encoding="utf-8") as fh:
        return json.load(fh)


def _seg_dist(px: float, pz: float, ax: float, az: float, bx: float, bz: float) -> float:
    dx, dz = bx - ax, bz - az
    l2 = dx * dx + dz * dz
    if l2 <= 1e-9:
        return math.hypot(px - ax, pz - az)
    t = max(0.0, min(1.0, ((px - ax) * dx + (pz - az) * dz) / l2))
    return math.hypot(px - (ax + t * dx), pz - (az + t * dz))


def _point_in_poly(x: float, z: float, poly: list[dict]) -> bool:
    inside = False
    n = len(poly)
    j = n - 1
    for i in range(n):
        ax, az = poly[i]["x"], poly[i]["z"]
        bx, bz = poly[j]["x"], poly[j]["z"]
        if (az > z) != (bz > z) and x < ((bx - ax) * (z - az)) / (bz - az) + ax:
            inside = not inside
        j = i
    return inside


def _road_clearances(x: float, z: float, roads: list[dict]) -> tuple[float, float, str]:
    veh_clear = float("inf")
    ped_clear = float("inf")
    worst_veh = ""
    for r in roads:
        if r.get("bridge"):
            continue
        hw = r["width"] * 0.5
        nodes = r["nodes"]
        for i in range(1, len(nodes)):
            a = nodes[i - 1]["position"]
            b = nodes[i]["position"]
            d = _seg_dist(x, z, a["x"], a["z"], b["x"], b["z"]) - hw
            if r["type"] == "peatonal":
                if d < ped_clear:
                    ped_clear = d
            else:
                if d < veh_clear:
                    veh_clear = d
                    worst_veh = r["id"]
    return veh_clear, ped_clear, worst_veh


def _build_reused_urban_elements(world: dict, catalog: dict) -> list[dict]:
    """Curated urban furniture & guayacanes referencing `catalog.json`, verified off-road."""
    catalog_paths = {el["glbPath"] for el in catalog.get("elements", [])}
    roads = world.get("roads", [])
    buildings = world.get("buildings", [])

    candidates = [
        # Luminarias dobles along Gobernacion south/north boulevards & Movilidad north sidewalk
        ("gob-lamp-doble-1", "street_lighting", "models/urban-elements/luminaria-avenida-doble.glb", -104.0, 628.0, 6.0, 1.0),
        ("gob-lamp-doble-2", "street_lighting", "models/urban-elements/luminaria-avenida-doble.glb", -55.0, 634.0, 6.0, 1.0),
        ("gob-lamp-doble-3", "street_lighting", "models/urban-elements/luminaria-avenida-doble.glb", -4.0, 639.5, 6.0, 1.0),
        ("gob-lamp-doble-4", "street_lighting", "models/urban-elements/luminaria-avenida-doble.glb", 44.0, 645.0, 6.0, 1.0),
        ("gob-lamp-doble-5", "street_lighting", "models/urban-elements/luminaria-avenida-doble.glb", 16.0, 540.0, 6.0, 1.0),
        ("mov-lamp-doble-1", "street_lighting", "models/urban-elements/luminaria-avenida-doble.glb", 82.0, 670.5, 6.0, 1.0),
        ("mov-lamp-doble-2", "street_lighting", "models/urban-elements/luminaria-avenida-doble.glb", 104.0, 677.0, 6.0, 1.0),
        # Semaforos en mensula at key intersections (sidewalk setback >= 1.2 m from carriageway)
        ("gob-semaforo-c19-c14", "traffic_signal", "models/urban-elements/semaforo-avenida-mensula.glb", -18.5, 637.5, 6.0, 1.0),
        ("gob-semaforo-c18-c14", "traffic_signal", "models/urban-elements/semaforo-avenida-mensula.glb", 58.0, 646.5, 6.0, 1.0),
        ("mov-semaforo-c18-c14", "traffic_signal", "models/urban-elements/semaforo-avenida-mensula.glb", 70.5, 667.5, -174.0, 1.0),
        ("gob-semaforo-c18-c13", "traffic_signal", "models/urban-elements/semaforo-avenida-mensula.glb", 68.5, 548.5, -84.0, 1.0),
        # Barandas peatonales along Av. 30 de Agosto edge (Gobernacion & Movilidad)
        ("gob-baranda-1", "pedestrian_rail", "models/urban-elements/baranda-peatonal-avenida.glb", 4.0, 640.5, 6.0, 1.0),
        ("gob-baranda-2", "pedestrian_rail", "models/urban-elements/baranda-peatonal-avenida.glb", 24.0, 642.8, 6.0, 1.0),
        ("gob-baranda-3", "pedestrian_rail", "models/urban-elements/baranda-peatonal-avenida.glb", 42.0, 644.8, 6.0, 1.0),
        ("mov-baranda-1", "pedestrian_rail", "models/urban-elements/baranda-peatonal-avenida.glb", 78.0, 668.5, 6.0, 1.0),
        ("mov-baranda-2", "pedestrian_rail", "models/urban-elements/baranda-peatonal-avenida.glb", 94.0, 672.0, 6.0, 1.0),
        # Paraderos cubiertos (Parque Olaya / Gobernacion / Movilidad)
        ("olaya-paradero-1", "transit_shelter", "models/urban-elements/paradero-avenida-cubierto.glb", -80.0, 629.5, 186.0, 1.0),
        ("gob-paradero-1", "transit_shelter", "models/urban-elements/paradero-avenida-cubierto.glb", 14.0, 641.5, 186.0, 1.0),
        ("mov-paradero-1", "transit_shelter", "models/urban-elements/paradero-avenida-cubierto.glb", 88.0, 671.5, 6.0, 1.0),
        # Guayacanes amarillos y rosados (Parque Olaya, Plazoleta Gobernacion y entorno Movilidad)
        ("olaya-guayacan-1", "park_tree", "models/urban-elements/arbol-guayacan-amarillo.glb", -46.0, 560.0, 15.0, 1.05),
        ("olaya-guayacan-2", "park_tree", "models/urban-elements/arbol-guayacan-rosado.glb", -45.0, 583.0, 75.0, 1.0),
        ("olaya-guayacan-3", "park_tree", "models/urban-elements/arbol-guayacan-amarillo.glb", -88.0, 548.0, 130.0, 1.05),
        ("olaya-guayacan-4", "park_tree", "models/urban-elements/arbol-guayacan-rosado.glb", -94.0, 576.0, 210.0, 1.0),
        ("olaya-guayacan-5", "park_tree", "models/urban-elements/arbol-guayacan-amarillo.glb", -132.0, 564.0, 40.0, 1.1),
        ("olaya-guayacan-6", "park_tree", "models/urban-elements/arbol-guayacan-rosado.glb", -156.0, 562.0, 95.0, 1.05),
        ("olaya-guayacan-7", "park_tree", "models/urban-elements/arbol-guayacan-amarillo.glb", -185.0, 548.0, 185.0, 1.05),
        ("olaya-guayacan-8", "park_tree", "models/urban-elements/arbol-guayacan-rosado.glb", -170.0, 566.0, 255.0, 1.0),
        ("gob-guayacan-1", "park_tree", "models/urban-elements/arbol-guayacan-amarillo.glb", -6.0, 562.0, 35.0, 1.0),
        ("gob-guayacan-2", "park_tree", "models/urban-elements/arbol-guayacan-rosado.glb", -8.0, 585.0, 145.0, 1.0),
        ("mov-guayacan-1", "park_tree", "models/urban-elements/arbol-guayacan-amarillo.glb", 112.0, 682.0, 60.0, 0.95),
        ("mov-alcorque-1", "sidewalk_tree", "models/urban-elements/arbol-urbano-alcorque.glb", 59.5, 636.0, 0.0, 0.95),
    ]

    items: list[dict] = []
    for eid, role, glb_path, wx, wz, rot, sc in candidates:
        if glb_path not in catalog_paths:
            raise RuntimeError(f"Catalog mismatch: {glb_path} not found in public/models/urban-elements/catalog.json")
        veh_c, ped_c, worst_veh = _road_clearances(wx, wz, roads)
        if veh_c < 1.20:
            raise RuntimeError(
                f"Urban element {eid} at ({wx}, {wz}) too close to vehicular road {worst_veh}: clearance={veh_c:.2f} m"
            )
        if ped_c < 0.30:
            raise RuntimeError(
                f"Urban element {eid} at ({wx}, {wz}) overlaps pedestrian path: ped_clearance={ped_c:.2f} m"
            )
        if any(_point_in_poly(wx, wz, b["footprint"]) for b in buildings):
            raise RuntimeError(f"Urban element {eid} at ({wx}, {wz}) falls inside a building footprint!")

        items.append({
            "id": eid,
            "role": role,
            "glbPath": glb_path,
            "worldPosition": {"x": wx, "z": wz},
            "rotationDeg": rot,
            "scale": sc,
            "vehicularClearanceM": round(veh_c, 2),
        })

    return items


def main() -> None:
    os.makedirs(PUBLIC_DIR, exist_ok=True)
    os.makedirs(BLEND_DIR, exist_ok=True)

    export_materials_library_json(os.path.join(PUBLIC_DIR, "materials-library.json"))

    landmark_specs = [
        {
            "id": "gobernacion-risaralda",
            "displayName": "Gobernación de Risaralda (Palacio Gris)",
            "buildingId": "bld_osm_w152344194",
            "worldPosition": {"x": GOBERNACION_CENTER_XZ[0], "z": GOBERNACION_CENTER_XZ[1]},
            "referenceDimensions": {"width": 73.96, "height": 23.5, "depth": 31.71},
            "landmarkModelSpec": {
                "referenceWidth": 73.96,
                "referenceDepth": 31.71,
                "referenceHeight": 12.0,
                "rotationDeg": 0.0,
                "swapFootprintAxes": True,
                "offset": {"x": 0.0, "z": 0.0},
            },
            "maxTris": 6000,
            "builder": build_gobernacion_risaralda,
        },
        {
            "id": "gobernacion-anexo-asamblea",
            "displayName": "Gobernación de Risaralda — Anexo Noreste (Asamblea)",
            "buildingId": "bld_osm_w511368006",
            "worldPosition": {"x": ANEXO_CENTER_XZ[0], "z": ANEXO_CENTER_XZ[1]},
            "referenceDimensions": {"width": 28.03, "height": 15.0, "depth": 51.97},
            "landmarkModelSpec": {
                "referenceWidth": 28.03,
                "referenceDepth": 51.97,
                "referenceHeight": 12.0,
                "rotationDeg": 0.0,
                "swapFootprintAxes": True,
                "offset": {"x": 0.0, "z": 0.0},
            },
            "maxTris": 2500,
            "builder": build_gobernacion_anexo,
        },
        {
            "id": "instituto-movilidad",
            "displayName": "Instituto de Movilidad de Pereira (Cra. 14 #17-60)",
            "buildingId": "bld_osm_w384169725",
            "worldPosition": {"x": MOVILIDAD_CENTER_XZ[0], "z": MOVILIDAD_CENTER_XZ[1]},
            "referenceDimensions": {"width": 56.62, "height": 14.5, "depth": 44.68},
            "landmarkModelSpec": {
                "referenceWidth": 56.62,
                "referenceDepth": 44.68,
                "referenceHeight": 12.0,
                "rotationDeg": 0.0,
                "swapFootprintAxes": True,
                "offset": {"x": 0.0, "z": 0.0},
            },
            "maxTris": 4500,
            "builder": build_instituto_movilidad,
        },
        {
            "id": "estacion-ferrocarril-olaya",
            "displayName": "Antigua Estación del Ferrocarril (Parque Olaya Herrera)",
            "buildingId": "bld_osm_w909873373",
            "worldPosition": {"x": ESTACION_CENTER_XZ[0], "z": ESTACION_CENTER_XZ[1]},
            "referenceDimensions": {"width": 45.17, "height": 9.5, "depth": 32.58},
            "landmarkModelSpec": {
                "referenceWidth": 45.17,
                "referenceDepth": 32.58,
                "referenceHeight": 9.0,
                "rotationDeg": 0.0,
                "swapFootprintAxes": True,
                "offset": {"x": 0.0, "z": 0.0},
            },
            "maxTris": 4500,
            "builder": build_estacion_ferrocarril,
        },
    ]

    bridge_specs = [
        {
            "id": "puente-av30-calle17-estructura",
            "displayName": "Complejo 1 · Subestructura Av. 30 de Agosto / Cra 13 / Megabús sobre Calle 17",
            "complexId": "complejo-1-gobernacion-calle17",
            "bridgeIds": [
                "road_osm_74583321",
                "road_osm_74583504",
                "road_osm_74584355",
                "road_osm_926279613",
                "road_osm_560110755",
            ],
            "anchor": {"x": ANCHOR_COMPLEJO_1[0], "y": 0.0, "z": ANCHOR_COMPLEJO_1[1]},
            "maxTris": 5500,
            "builder": build_puente_av30_calle17,
        },
        {
            "id": "puente-calle17-belalcazar-estructura",
            "displayName": "Complejo 2 · Subestructura Puentes Gemelos Calle 17 sobre Av. Belalcázar",
            "complexId": "complejo-2-calle17-belalcazar",
            "bridgeIds": ["road_osm_78557468", "road_osm_78604350"],
            "anchor": {"x": ANCHOR_COMPLEJO_2[0], "y": 0.0, "z": ANCHOR_COMPLEJO_2[1]},
            "maxTris": 4000,
            "builder": build_puente_calle17_belalcazar,
        },
        {
            "id": "puente-peatonal-ferrocarril",
            "displayName": "Complejo 3 · Puente Peatonal Av. del Ferrocarril",
            "complexId": "complejo-3-conectores-perimetrales",
            "bridgeIds": ["road_osm_511373432"],
            "anchor": {"x": ANCHOR_PEATONAL_FERROCARRIL[0], "y": 0.0, "z": ANCHOR_PEATONAL_FERROCARRIL[1]},
            "maxTris": 3000,
            "builder": build_puente_peatonal_ferrocarril,
        },
        {
            "id": "puente-peatonal-belalcazar",
            "displayName": "Complejo 3 · Puente Peatonal Calle 19 / Av. Belalcázar",
            "complexId": "complejo-3-conectores-perimetrales",
            "bridgeIds": ["road_osm_1053157096", "road_osm_1568184523"],
            "anchor": {"x": ANCHOR_PEATONAL_BELALCAZAR[0], "y": 0.0, "z": ANCHOR_PEATONAL_BELALCAZAR[1]},
            "maxTris": 3000,
            "builder": build_puente_peatonal_belalcazar,
        },
    ]

    env_specs = [
        {
            "id": "parque-olaya-entorno",
            "displayName": "Escalinatas Cívicas Gobernación–Parque Olaya y Muretes Perimetrales",
            "areaIds": ["area_osm_r6038770_2", "area_osm_r7428487_1"],
            "anchor": {"x": ANCHOR_PARQUE_OLAYA[0], "y": 0.0, "z": ANCHOR_PARQUE_OLAYA[1]},
            "maxTris": 4000,
            "builder": build_parque_olaya_entorno,
        },
    ]

    landmarks_manifest = []
    for sp in landmark_specs:
        col = reset_metric_scene()
        root = sp["builder"](col)
        glb_rel = f"models/zones/gobernacion/{sp['id']}.glb"
        blend_rel = f"art/zones/gobernacion/blend/{sp['id']}.blend"
        stats = export_glb_and_blend(
            root,
            os.path.join(REPO_ROOT, "public", glb_rel),
            os.path.join(REPO_ROOT, blend_rel),
            TEXTURES_ROOT,
            normalize_pivot=True,
        )
        if stats["triangleCount"] > sp["maxTris"]:
            raise RuntimeError(f"{sp['id']} exceeded maxTris: {stats['triangleCount']} > {sp['maxTris']}")
        landmarks_manifest.append({
            "id": sp["id"],
            "displayName": sp["displayName"],
            "buildingId": sp["buildingId"],
            "glbPath": glb_rel,
            "blendPath": blend_rel,
            "worldPosition": sp["worldPosition"],
            "referenceDimensions": sp["referenceDimensions"],
            "landmarkModelSpec": sp["landmarkModelSpec"],
            **stats,
        })
        print(f"[LANDMARK] {sp['id']}: {stats['triangleCount']} tris | {stats['sizeBytes']} B | dims={stats['dimensionsGltf']}")

    bridges_manifest = []
    for sp in bridge_specs:
        col = reset_metric_scene()
        root = sp["builder"](col)
        glb_rel = f"models/zones/gobernacion/{sp['id']}.glb"
        blend_rel = f"art/zones/gobernacion/blend/{sp['id']}.blend"
        stats = export_glb_and_blend(
            root,
            os.path.join(REPO_ROOT, "public", glb_rel),
            os.path.join(REPO_ROOT, blend_rel),
            TEXTURES_ROOT,
            normalize_pivot=False,
        )
        if stats["triangleCount"] > sp["maxTris"]:
            raise RuntimeError(f"{sp['id']} exceeded maxTris: {stats['triangleCount']} > {sp['maxTris']}")
        bridges_manifest.append({
            "id": sp["id"],
            "displayName": sp["displayName"],
            "complexId": sp["complexId"],
            "bridgeIds": sp["bridgeIds"],
            "glbPath": glb_rel,
            "blendPath": blend_rel,
            "anchor": sp["anchor"],
            **stats,
        })
        print(f"[BRIDGE]   {sp['id']}: {stats['triangleCount']} tris | {stats['sizeBytes']} B | anchor={sp['anchor']}")

    env_manifest = []
    for sp in env_specs:
        col = reset_metric_scene()
        root = sp["builder"](col)
        glb_rel = f"models/zones/gobernacion/{sp['id']}.glb"
        blend_rel = f"art/zones/gobernacion/blend/{sp['id']}.blend"
        stats = export_glb_and_blend(
            root,
            os.path.join(REPO_ROOT, "public", glb_rel),
            os.path.join(REPO_ROOT, blend_rel),
            TEXTURES_ROOT,
            normalize_pivot=False,
        )
        if stats["triangleCount"] > sp["maxTris"]:
            raise RuntimeError(f"{sp['id']} exceeded maxTris: {stats['triangleCount']} > {sp['maxTris']}")
        env_manifest.append({
            "id": sp["id"],
            "displayName": sp["displayName"],
            "areaIds": sp["areaIds"],
            "glbPath": glb_rel,
            "blendPath": blend_rel,
            "anchor": sp["anchor"],
            **stats,
        })
        print(f"[ENV]      {sp['id']}: {stats['triangleCount']} tris | {stats['sizeBytes']} B | anchor={sp['anchor']}")

    world = _load_json("public/data/pereira-ampliada/world.json")
    catalog = _load_json("public/models/urban-elements/catalog.json")
    reused = _build_reused_urban_elements(world, catalog)

    all_assets = landmarks_manifest + bridges_manifest + env_manifest
    total_tris = sum(a["triangleCount"] for a in all_assets)
    unique_mats = sorted({m for a in all_assets for m in a["materials"]})

    manifest = {
        "schemaVersion": "1.0",
        "zoneId": "gobernacion-puentes",
        "label": "Gobernación de Risaralda, Parque Olaya Herrera, Instituto de Movilidad y Complejos de Puentes (Pereira 2050)",
        "coordinateContract": {
            "units": "m",
            "upAxis": "+Y",
            "frontAxis": "+Z",
            "landmarksPivot": "centered X/Z at 0.000 m, min.y = 0.000 m (for loadBundledBuildingModel)",
            "bridgeAndEnvironmentPivot": "fixed world anchor (anchor.x, 0, anchor.z); top girder surface at deckY - 0.18 m",
            "materialConvention": "Kind_RRGGBB (compatible with src/scene/materials/surfaceMaterials.ts)",
            "gltfExtensionsRequired": [],
        },
        "totalTriangles": total_tris,
        "sharedMaterialsUsed": unique_mats,
        "landmarks": landmarks_manifest,
        "bridgeStructures": bridges_manifest,
        "environmentAssets": env_manifest,
        "reusedUrbanElements": reused,
    }

    manifest_path = os.path.join(PUBLIC_DIR, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, indent=2, ensure_ascii=False)
        fh.write("\n")

    print(
        f"[DONE] Wrote {manifest_path}: {len(landmarks_manifest)} landmarks, "
        f"{len(bridges_manifest)} bridgeStructures, {len(env_manifest)} environmentAssets, "
        f"{len(reused)} reusedUrbanElements | totalTris={total_tris} | mats={len(unique_mats)}"
    )


if __name__ == "__main__":
    main()
