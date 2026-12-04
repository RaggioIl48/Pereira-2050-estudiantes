"""Orchestrator for Parque Arboleda & Avenida Circunvalar reconstruction (Pereira 2050).

Builds 4 editable ZoneLandmark buildings + 1 Anchored World-Space Environment GLB in Blender 5.2 LTS,
exports strict imageless Core glTF 2.0 (.glb) + .blend sources, verifies zero carriageway collisions
on every environment vertex and every reused urban-element placement, and writes:
- `public/models/zones/parque-arboleda/materials-library.json`
- `public/models/zones/parque-arboleda/manifest.json`

Usage:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python art/zones/parque-arboleda/build_parque_arboleda_kit.py
"""

from __future__ import annotations

import json
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "..", ".."))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from build_environments import (  # noqa: E402
    ANCHOR_PARQUE_ARBOLEDA_ENTORNO,
    build_parque_arboleda_entorno,
)
from build_landmarks import (  # noqa: E402
    ARBOLEDA_CENTER_XZ,
    EAST_CORNER_CENTER_XZ,
    SOUTH_OPP_CENTER_XZ,
    WEST_TORRE_CENTER_XZ,
    build_east_corner_calle5,
    build_parque_arboleda,
    build_south_circunvalar_plaza,
    build_west_torre_malaga,
)
from geometry_utils import (  # noqa: E402
    RoadClearanceChecker,
    TerrainSampler,
    export_glb_and_blend,
    reset_metric_scene,
)
from materials import export_materials_library_json  # noqa: E402

PUBLIC_DIR = os.path.join(REPO_ROOT, "public", "models", "zones", "parque-arboleda")
BLEND_DIR = os.path.join(SCRIPT_DIR, "blend")
TEXTURES_ROOT = os.path.join(REPO_ROOT, "public", "textures")


def _load_json(rel_path: str) -> dict:
    with open(os.path.join(REPO_ROOT, rel_path), "r", encoding="utf-8") as fh:
        return json.load(fh)


def _footprint_for(world: dict, building_id: str) -> list[tuple[float, float]]:
    for b in world.get("buildings", []):
        if b.get("id") == building_id:
            return [(float(p["x"]), float(p["z"])) for p in b["footprint"]]
    raise KeyError(f"Building {building_id} not found in world.json")


def _build_reused_urban_elements(
    catalog: dict,
    checker: RoadClearanceChecker,
    terrain: TerrainSampler,
) -> list[dict]:
    """Curated Guayacanes, alcorques, luminaires, transit shelter, and pedestrian rails verified off-road."""
    catalog_paths = {el["glbPath"] for el in catalog.get("elements", [])}

    # Tuple: (id, role, glb_path, wx, wz, rot_deg, scale, surface_mode)
    # surface_mode: "terrain" | "plaza_north" | "south_walk" | "north_walk"
    candidates = [
        # 1. North Av. Circunvalar Sidewalk / Plaza edge (yellow Guayacanes + urban alcorques, REF-05 & REF-11)
        ("arboleda-guayacan-nw", "sidewalk_tree", "models/urban-elements/arbol-guayacan-amarillo.glb", 1169.5, 847.2, 22.0, 1.05, "plaza_north"),
        ("arboleda-alcorque-w1", "sidewalk_tree", "models/urban-elements/arbol-urbano-alcorque.glb", 1181.5, 849.0, 68.0, 1.00, "plaza_north"),
        ("arboleda-guayacan-w2", "sidewalk_tree", "models/urban-elements/arbol-guayacan-amarillo.glb", 1189.5, 850.3, 130.0, 1.05, "plaza_north"),
        ("arboleda-alcorque-portal-w", "sidewalk_tree", "models/urban-elements/arbol-urbano-alcorque.glb", 1206.5, 851.8, 15.0, 0.95, "plaza_north"),
        ("arboleda-guayacan-portal-e", "sidewalk_tree", "models/urban-elements/arbol-guayacan-amarillo.glb", 1223.5, 853.2, 210.0, 1.08, "plaza_north"),
        ("arboleda-alcorque-se", "sidewalk_tree", "models/urban-elements/arbol-urbano-alcorque.glb", 1236.0, 854.6, 305.0, 1.00, "plaza_north"),

        # 2. South (Opposite) Av. Circunvalar Sidewalk (REF-05 iconic yellow Guayacanes!)
        ("circunvalar-sur-guayacan-1", "sidewalk_tree", "models/urban-elements/arbol-guayacan-amarillo.glb", 1172.0, 867.2, 48.0, 1.10, "south_walk"),
        ("circunvalar-sur-guayacan-2", "sidewalk_tree", "models/urban-elements/arbol-guayacan-amarillo.glb", 1196.0, 869.6, 155.0, 1.08, "south_walk"),
        ("circunvalar-sur-alcorque-3", "sidewalk_tree", "models/urban-elements/arbol-urbano-alcorque.glb", 1218.0, 871.8, 250.0, 1.00, "south_walk"),
        ("circunvalar-sur-guayacan-4", "sidewalk_tree", "models/urban-elements/arbol-guayacan-amarillo.glb", 1234.0, 873.4, 80.0, 1.05, "south_walk"),

        # 3. Carrera 12 Bis North Sidewalk Trees (REF-09 Mapillary)
        ("cra12bis-tree-1", "sidewalk_tree", "models/urban-elements/arbol-urbano-alcorque.glb", 1164.0, 678.5, 30.0, 1.00, "terrain"),
        ("cra12bis-tree-2", "sidewalk_tree", "models/urban-elements/arbol-urbano-alcorque.glb", 1184.0, 679.8, 120.0, 1.00, "terrain"),
        ("cra12bis-tree-3", "sidewalk_tree", "models/urban-elements/arbol-urbano-alcorque.glb", 1205.0, 681.2, 215.0, 1.00, "terrain"),
        ("cra12bis-tree-4", "sidewalk_tree", "models/urban-elements/arbol-urbano-alcorque.glb", 1226.0, 682.8, 305.0, 1.00, "terrain"),

        # 4. Street Lighting, Transit Shelter, Recycling, Pedestrian Signal & Safety Rails along Circunvalar
        ("arboleda-paradero-1", "transit_shelter", "models/urban-elements/paradero-avenida-cubierto.glb", 1186.5, 849.2, -96.5, 1.0, "plaza_north"),
        ("arboleda-semaforo-calle5", "pedestrian_signal", "models/urban-elements/semaforo-peatonal-cruce.glb", 1241.0, 855.6, -96.5, 1.0, "plaza_north"),
        ("arboleda-semaforo-calle6", "pedestrian_signal", "models/urban-elements/semaforo-peatonal-cruce.glb", 1166.5, 847.2, 83.5, 1.0, "plaza_north"),
        ("arboleda-reciclaje-1", "recycling_station", "models/urban-elements/punto-ecologico-reciclaje.glb", 1219.8, 847.5, -6.5, 1.0, "plaza_north"),
        ("arboleda-lamp-1", "street_lighting", "models/urban-elements/luminaria-avenida-simple.glb", 1176.0, 848.4, -6.5, 1.0, "plaza_north"),
        ("arboleda-lamp-2", "street_lighting", "models/urban-elements/luminaria-avenida-simple.glb", 1201.0, 851.0, -6.5, 1.0, "plaza_north"),
        ("arboleda-lamp-3", "street_lighting", "models/urban-elements/luminaria-avenida-simple.glb", 1229.0, 853.8, -6.5, 1.0, "plaza_north"),
        ("arboleda-lamp-sur-1", "street_lighting", "models/urban-elements/luminaria-avenida-simple.glb", 1184.0, 868.4, 173.5, 1.0, "south_walk"),
        ("arboleda-lamp-sur-2", "street_lighting", "models/urban-elements/luminaria-avenida-simple.glb", 1212.0, 871.2, 173.5, 1.0, "south_walk"),
        ("arboleda-baranda-1", "pedestrian_rail", "models/urban-elements/baranda-peatonal-avenida.glb", 1191.5, 849.8, -6.5, 1.0, "plaza_north"),
        ("arboleda-baranda-2", "pedestrian_rail", "models/urban-elements/baranda-peatonal-avenida.glb", 1231.5, 853.8, -6.5, 1.0, "plaza_north"),
    ]

    placements: list[dict] = []
    for eid, role, glb_path, wx, wz, rot_deg, scale, surface_mode in candidates:
        if glb_path not in catalog_paths:
            raise RuntimeError(f"Catalog missing reused element: {glb_path}")
        veh_c, _, worst_road = checker.clearances(wx, wz)
        if veh_c < 0.85:
            raise RuntimeError(f"Element {eid} at ({wx}, {wz}) too close to {worst_road}: {veh_c:.3f} m")
        bld_id = checker.inside_building(wx, wz)
        if bld_id is not None:
            raise RuntimeError(f"Element {eid} at ({wx}, {wz}) falls inside building {bld_id}")

        ground_y = terrain.height_at(wx, wz)
        if surface_mode == "plaza_north":
            entry = {
                "id": eid, "role": role, "glbPath": glb_path,
                "worldPosition": {"x": round(wx, 2), "z": round(wz, 2)},
                "rotationDeg": rot_deg, "scale": scale,
                "vehicularClearanceM": round(veh_c, 2),
                "worldY": 26.85,
            }
        elif surface_mode == "south_walk":
            entry = {
                "id": eid, "role": role, "glbPath": glb_path,
                "worldPosition": {"x": round(wx, 2), "z": round(wz, 2)},
                "rotationDeg": rot_deg, "scale": scale,
                "vehicularClearanceM": round(veh_c, 2),
                "worldY": 28.95,
            }
        else:
            entry = {
                "id": eid, "role": role, "glbPath": glb_path,
                "worldPosition": {"x": round(wx, 2), "z": round(wz, 2)},
                "rotationDeg": rot_deg, "scale": scale,
                "vehicularClearanceM": round(veh_c, 2),
                "localLiftM": 0.0,
            }
        placements.append(entry)
    return placements


def main() -> None:
    landmarks_only = "--landmarks-only" in sys.argv
    manifest_path = os.path.join(PUBLIC_DIR, "manifest.json")
    existing_manifest = json.load(open(manifest_path, "r", encoding="utf-8")) if landmarks_only and os.path.exists(manifest_path) else {}

    world = _load_json("public/data/pereira-ampliada/world.json")
    catalog = _load_json("public/models/urban-elements/catalog.json")
    terrain = TerrainSampler(world, os.path.join(REPO_ROOT, "public", "data", "pereira-ampliada", "terrain.bin"))
    checker = RoadClearanceChecker(world)

    os.makedirs(PUBLIC_DIR, exist_ok=True)
    os.makedirs(BLEND_DIR, exist_ok=True)

    landmark_specs = [
        ("parque-arboleda", "bld_osm_w131705685", "Centro Comercial Parque Arboleda", ARBOLEDA_CENTER_XZ,
         lambda col: build_parque_arboleda(col), 180),
        ("west-torre-malaga", "bld_osm_w806206509", "Torre Residencial Calle 6 (Torres de Málaga)", WEST_TORRE_CENTER_XZ,
         lambda col: build_west_torre_malaga(col, _footprint_for(world, "bld_osm_w806206509")), 180),
        ("east-corner-calle5", "bld_osm_w806206945", "Edificio Moderno Esquina Calle 5", EAST_CORNER_CENTER_XZ,
         lambda col: build_east_corner_calle5(col, _footprint_for(world, "bld_osm_w806206945")), 180),
        ("south-circunvalar-plaza", "bld_osm_w1576121840", "Frente Gastronómico Sur Circunvalar", SOUTH_OPP_CENTER_XZ,
         lambda col: build_south_circunvalar_plaza(col, _footprint_for(world, "bld_osm_w1576121840")), 180),
    ]

    landmarks_meta: list[dict] = []
    for aid, bld_id, display_name, center_xz, builder_fn, rot_deg in landmark_specs:
        col = reset_metric_scene()
        obj = builder_fn(col)
        stats = export_glb_and_blend(
            obj,
            os.path.join(PUBLIC_DIR, f"{aid}.glb"),
            os.path.join(BLEND_DIR, f"{aid}.blend"),
            TEXTURES_ROOT,
            normalize_pivot=True,
        )
        landmarks_meta.append({
            "id": aid,
            "buildingId": bld_id,
            "displayName": display_name,
            "glbPath": f"models/zones/parque-arboleda/{aid}.glb",
            "blendPath": f"art/zones/parque-arboleda/blend/{aid}.blend",
            "worldPosition": {"x": center_xz[0], "z": center_xz[1]},
            "rotationDeg": rot_deg,
            **stats,
        })
        print(f"[landmark] {aid}: tris={stats['triangleCount']}, bytes={stats['sizeBytes']}, dims={stats['dimensionsGltf']}")

    if landmarks_only and "environmentAssets" in existing_manifest and "reusedUrbanElements" in existing_manifest:
        env_meta = existing_manifest["environmentAssets"]
        reused_elements = existing_manifest["reusedUrbanElements"]
        print("[env] Preserved existing parque-arboleda-entorno.glb and reusedUrbanElements (--landmarks-only).")
    else:
        col = reset_metric_scene()
        env_obj = build_parque_arboleda_entorno(col, checker, terrain)
        env_stats = export_glb_and_blend(
            env_obj,
            os.path.join(PUBLIC_DIR, "parque-arboleda-entorno.glb"),
            os.path.join(BLEND_DIR, "parque-arboleda-entorno.blend"),
            TEXTURES_ROOT,
            normalize_pivot=False,
        )
        env_meta = [{
            "id": "parque-arboleda-entorno",
            "displayName": "Plazoleta, Andenes y Zócalo Parque Arboleda",
            "glbPath": "models/zones/parque-arboleda/parque-arboleda-entorno.glb",
            "blendPath": "art/zones/parque-arboleda/blend/parque-arboleda-entorno.blend",
            "anchor": {"x": ANCHOR_PARQUE_ARBOLEDA_ENTORNO[0], "y": 0.0, "z": ANCHOR_PARQUE_ARBOLEDA_ENTORNO[1]},
            **env_stats,
        }]
        print(f"[env] parque-arboleda-entorno: tris={env_stats['triangleCount']}, bytes={env_stats['sizeBytes']}")
        reused_elements = _build_reused_urban_elements(catalog, checker, terrain)

    export_materials_library_json(os.path.join(PUBLIC_DIR, "materials-library.json"))

    manifest = {
        "schemaVersion": "1.0",
        "zoneId": "parque-arboleda-circunvalar",
        "generatedBy": "art/zones/parque-arboleda/build_parque_arboleda_kit.py (Blender 5.2 LTS)",
        "landmarks": landmarks_meta,
        "environmentAssets": env_meta,
        "reusedUrbanElements": reused_elements,
    }
    with open(manifest_path, "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, indent=2, ensure_ascii=False)
        fh.write("\n")
    print(f"Wrote {manifest_path} with {len(landmarks_meta)} landmarks, {len(env_meta)} env assets, {len(reused_elements)} urban elements.")


if __name__ == "__main__":
    main()
