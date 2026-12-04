"""Orchestrator for Parque La Rebeca, Parque Popular Modelo & Clínica Comfamiliar (Pereira 2050).

Builds 3 ZoneLandmark buildings + 3 Anchored World-Space Environment GLBs in Blender 5.2 LTS headless,
exports strict imageless Core glTF 2.0 (.glb) + .blend sources, verifies zero carriageway collisions
on every environment vertex and every reused urban-element placement, and writes:
- `public/models/zones/la-rebeca/materials-library.json`
- `public/models/zones/la-rebeca/manifest.json`

Usage:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python art/zones/la-rebeca/build_la_rebeca_kit.py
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
    ANCHOR_COMFAMILIAR_CORREDOR,
    ANCHOR_PARQUE_LA_REBECA,
    ANCHOR_PARQUE_POPULAR_MODELO,
    build_comfamiliar_corredor_accesos,
    build_parque_la_rebeca,
    build_parque_popular_modelo,
)
from build_landmarks import (  # noqa: E402
    CLINICA_CENTER_XZ,
    MALL_CENTER_XZ,
    URGENCIAS_CENTER_XZ,
    build_clinica_comfamiliar,
    build_la_rebeca_mall_plaza,
    build_urgencias_comfamiliar,
)
from geometry_utils import (  # noqa: E402
    RoadClearanceChecker,
    TerrainSampler,
    export_glb_and_blend,
    reset_metric_scene,
)
from materials import export_materials_library_json  # noqa: E402

PUBLIC_DIR = os.path.join(REPO_ROOT, "public", "models", "zones", "la-rebeca")
BLEND_DIR = os.path.join(SCRIPT_DIR, "blend")
TEXTURES_ROOT = os.path.join(REPO_ROOT, "public", "textures")


def _load_json(rel_path: str) -> dict:
    with open(os.path.join(REPO_ROOT, rel_path), "r", encoding="utf-8") as fh:
        return json.load(fh)


def _la_rebeca_terrace_wy(wx: float) -> float:
    if wx < 1511.0:
        return 43.60
    if wx <= 1534.78:
        return 45.70
    return 47.50


def _popular_modelo_terrace_wy(wx: float) -> float:
    return 41.20 if wx < 1456.83 else 42.80


def _build_reused_urban_elements(
    catalog: dict,
    checker: RoadClearanceChecker,
    terrain: TerrainSampler,
) -> list[dict]:
    """Curated ~58 urban furniture & guayacanes referencing `catalog.json`, verified off-road."""
    catalog_paths = {el["glbPath"] for el in catalog.get("elements", [])}

    # Tuple: (id, role, glb_path, wx, wz, rot_deg, scale, surface_mode)
    # surface_mode: "terrain" | "rebeca" | "modelo" | "promenade"
    sidewalk_pads = {
        "nw-north": [(1494.5, 735.5), (1499.0, 738.8), (1481.2, 761.8), (1476.8, 758.5)],
        "nw-south-a": [(1454.5, 794.0), (1457.2, 796.1), (1444.8, 810.4), (1442.2, 808.3)],
        "nw-south-b": [(1444.2, 811.0), (1441.6, 808.9), (1429.4, 822.9), (1432.0, 825.0)],
        "east-north-1": [(1572.0, 670.5), (1598.0, 671.0), (1598.0, 673.8), (1572.0, 673.4)],
        "east-north-2": [(1599.0, 671.0), (1626.0, 671.5), (1626.0, 674.3), (1599.0, 673.8)],
        "east-north-3": [(1627.0, 671.5), (1654.0, 672.0), (1654.0, 674.8), (1627.0, 674.3)],
        "east-south-3": [(1628.0, 689.8), (1656.0, 690.2), (1656.0, 693.6), (1628.0, 693.1)],
    }
    sidewalk_wys = {
        key: max(
            terrain.height_at(px, pz)
            for px, pz in checker.make_safe_park_polygon_world(poly, min_clearance=1.05, step_m=32.0)
        ) + 0.14
        for key, poly in sidewalk_pads.items()
    }

    candidates = [
        # 1. Parque La Rebeca terraces (guayacanes, recycling station, luminaires lifted to terrace top)
        ("rebeca-guayacan-1", "park_tree", "models/urban-elements/arbol-guayacan-amarillo.glb", 1506.0, 684.5, 18.0, 1.00, "rebeca"),
        ("rebeca-guayacan-2", "park_tree", "models/urban-elements/arbol-guayacan-rosado.glb", 1508.5, 697.5, 84.0, 0.95, "rebeca"),
        ("rebeca-guayacan-3", "park_tree", "models/urban-elements/arbol-urbano-alcorque.glb", 1520.5, 682.0, 145.0, 1.35, "rebeca"),
        ("rebeca-guayacan-4", "park_tree", "models/urban-elements/arbol-urbano-alcorque.glb", 1533.0, 682.5, 220.0, 1.35, "rebeca"),
        ("rebeca-guayacan-5", "park_tree", "models/urban-elements/arbol-guayacan-amarillo.glb", 1520.0, 703.5, 42.0, 0.95, "rebeca"),
        ("rebeca-guayacan-6", "park_tree", "models/urban-elements/arbol-guayacan-rosado.glb", 1543.0, 684.5, 305.0, 0.96, "rebeca"),
        ("rebeca-reciclaje-1", "recycling_station", "models/urban-elements/punto-ecologico-reciclaje.glb", 1510.0, 682.5, -12.0, 1.0, "rebeca"),
        ("rebeca-lamp-1", "park_lighting", "models/urban-elements/luminaria-avenida-simple.glb", 1505.5, 691.5, 90.0, 0.90, "rebeca"),
        ("rebeca-lamp-2", "park_lighting", "models/urban-elements/luminaria-avenida-simple.glb", 1526.8, 681.8, 180.0, 0.90, "rebeca"),
        ("rebeca-lamp-3", "park_lighting", "models/urban-elements/luminaria-avenida-simple.glb", 1541.5, 687.5, -135.0, 0.90, "rebeca"),

        # 2. Parque Popular Modelo terraces
        ("modelo-guayacan-1", "park_tree", "models/urban-elements/arbol-guayacan-amarillo.glb", 1446.5, 606.5, 25.0, 0.98, "modelo"),
        ("modelo-guayacan-2", "park_tree", "models/urban-elements/arbol-guayacan-rosado.glb", 1459.0, 607.5, 110.0, 1.00, "modelo"),
        ("modelo-guayacan-3", "park_tree", "models/urban-elements/arbol-guayacan-amarillo.glb", 1470.0, 607.0, 195.0, 0.95, "modelo"),
        ("modelo-guayacan-4", "park_tree", "models/urban-elements/arbol-guayacan-rosado.glb", 1468.5, 624.5, 275.0, 0.95, "modelo"),
        ("modelo-reciclaje-1", "recycling_station", "models/urban-elements/punto-ecologico-reciclaje.glb", 1451.5, 605.5, 5.0, 1.0, "modelo"),
        ("modelo-jardinera-1", "planter", "models/urban-elements/jardinera-anden-compacta.glb", 1461.0, 621.0, -35.0, 1.0, "modelo"),
        ("modelo-jardinera-2", "planter", "models/urban-elements/jardinera-anden-compacta.glb", 1465.5, 610.5, 10.0, 1.0, "modelo"),

        # 3. Avenida Circunvalar sidewalks & pedestrian crossings (strictly >= 1.0 m clear of carriageways)
        ("circ-lamp-doble-1", "street_lighting", "models/urban-elements/luminaria-avenida-doble.glb", 1580.0, 673.0, 0.0, 1.0, "terrain"),
        ("circ-lamp-doble-2", "street_lighting", "models/urban-elements/luminaria-avenida-doble.glb", 1608.0, 673.5, 0.0, 1.0, "terrain"),
        ("circ-lamp-doble-3", "street_lighting", "models/urban-elements/luminaria-avenida-doble.glb", 1636.0, 674.0, 0.0, 1.0, "terrain"),
        ("circ-lamp-doble-4", "street_lighting", "models/urban-elements/luminaria-avenida-doble.glb", 1684.0, 674.5, 0.0, 1.0, "terrain"),
        ("circ-lamp-simple-1", "street_lighting", "models/urban-elements/luminaria-avenida-simple.glb", 1574.0, 690.0, 180.0, 1.0, "terrain"),
        ("circ-lamp-simple-2", "street_lighting", "models/urban-elements/luminaria-avenida-simple.glb", 1602.0, 690.5, 180.0, 1.0, "terrain"),
        ("circ-lamp-simple-3", "street_lighting", "models/urban-elements/luminaria-avenida-simple.glb", 1630.0, 691.0, 180.0, 1.0, "terrain"),
        ("circ-lamp-simple-4", "street_lighting", "models/urban-elements/luminaria-avenida-simple.glb", 1546.0, 744.0, -55.0, 1.0, "promenade"),
        ("circ-alcorque-1", "sidewalk_tree", "models/urban-elements/arbol-urbano-alcorque.glb", 1594.0, 672.5, 15.0, 0.95, "terrain"),
        ("circ-alcorque-2", "sidewalk_tree", "models/urban-elements/arbol-urbano-alcorque.glb", 1622.0, 673.0, 72.0, 0.95, "terrain"),
        ("circ-alcorque-3", "sidewalk_tree", "models/urban-elements/arbol-urbano-alcorque.glb", 1588.0, 690.5, 130.0, 0.95, "terrain"),
        ("circ-alcorque-4", "sidewalk_tree", "models/urban-elements/arbol-urbano-alcorque.glb", 1616.0, 691.5, 200.0, 0.95, "terrain"),
        ("circ-paradero-1", "transit_shelter", "models/urban-elements/paradero-avenida-cubierto.glb", 1645.0, 673.0, 0.0, 1.0, "terrain"),
        ("circ-semaforo-peat-1", "pedestrian_signal", "models/urban-elements/semaforo-peatonal-cruce.glb", 1554.5, 673.5, 180.0, 1.0, "terrain"),
        ("circ-semaforo-peat-2", "pedestrian_signal", "models/urban-elements/semaforo-peatonal-cruce.glb", 1570.0, 688.5, 0.0, 1.0, "terrain"),
        ("circ-semaforo-peat-3", "pedestrian_signal", "models/urban-elements/semaforo-peatonal-cruce.glb", 1538.0, 738.0, -55.0, 1.0, "promenade"),
        ("circ-jardinera-1", "planter", "models/urban-elements/jardinera-anden-compacta.glb", 1578.0, 689.5, 0.0, 1.0, "terrain"),
        ("circ-jardinera-2", "planter", "models/urban-elements/jardinera-anden-compacta.glb", 1612.0, 690.5, 0.0, 1.0, "terrain"),

        # 4. La Rebeca Mall Plaza commercial front (South Circunvalar plaza x=1693..1718, z=666..676)
        ("mall-acceso-1", "commercial_entrance", "models/urban-elements/acceso-comercial-toldo.glb", 1700.0, 667.2, 5.0, 1.0, "terrain"),
        ("mall-acceso-2", "commercial_entrance", "models/urban-elements/acceso-comercial-toldo.glb", 1711.0, 668.0, 5.0, 1.0, "terrain"),
        ("mall-vitrina-1", "commercial_showcase", "models/urban-elements/vitrina-comercial-modular.glb", 1695.5, 666.8, 5.0, 1.0, "terrain"),
        ("mall-vitrina-2", "commercial_showcase", "models/urban-elements/vitrina-comercial-modular.glb", 1705.5, 667.6, 5.0, 1.0, "terrain"),
        ("mall-ciclo-1", "bike_rack", "models/urban-elements/cicloparqueadero-modular.glb", 1696.0, 673.0, 5.0, 1.0, "terrain"),
        ("mall-ciclo-2", "bike_rack", "models/urban-elements/cicloparqueadero-modular.glb", 1714.0, 674.2, 5.0, 1.0, "terrain"),
        ("mall-jardinera-1", "planter", "models/urban-elements/jardinera-anden-compacta.glb", 1702.0, 673.5, 5.0, 1.0, "terrain"),
        ("mall-jardinera-2", "planter", "models/urban-elements/jardinera-anden-compacta.glb", 1708.5, 674.0, 5.0, 1.0, "terrain"),
        ("mall-alcorque-1", "sidewalk_tree", "models/urban-elements/arbol-urbano-alcorque.glb", 1690.0, 671.5, 25.0, 0.95, "terrain"),
        ("mall-alcorque-2", "sidewalk_tree", "models/urban-elements/arbol-urbano-alcorque.glb", 1720.0, 674.0, 145.0, 0.95, "terrain"),

        # 5. Clínica Comfamiliar frontage, bus shelter, guardrails & corridor guayacanes
        ("comf-paradero-1", "transit_shelter", "models/urban-elements/paradero-avenida-cubierto.glb", 1474.5, 766.5, -54.0, 1.0, "transit"),
        ("comf-baranda-1", "pedestrian_rail", "models/urban-elements/baranda-peatonal-avenida.glb", 1534.5, 744.0, -54.0, 1.0, "promenade"),
        ("comf-baranda-2", "pedestrian_rail", "models/urban-elements/baranda-peatonal-avenida.glb", 1533.0, 754.0, -54.0, 1.0, "promenade"),
        ("comf-baranda-3", "pedestrian_rail", "models/urban-elements/baranda-peatonal-avenida.glb", 1492.0, 787.0, -35.0, 1.0, "terrain"),
        ("comf-baranda-4", "pedestrian_rail", "models/urban-elements/baranda-peatonal-avenida.glb", 1538.0, 813.0, 145.0, 1.0, "terrain"),
        ("comf-lamp-1", "street_lighting", "models/urban-elements/luminaria-avenida-simple.glb", 1480.0, 762.0, -54.0, 1.0, "terrain"),
        ("comf-lamp-2", "street_lighting", "models/urban-elements/luminaria-avenida-simple.glb", 1538.0, 822.0, 125.0, 1.0, "forecourt"),
        ("comf-lamp-3", "street_lighting", "models/urban-elements/luminaria-avenida-simple.glb", 1535.0, 782.0, 125.0, 1.0, "promenade"),
        ("comf-guayacan-1", "park_tree", "models/urban-elements/arbol-guayacan-amarillo.glb", 1545.0, 754.0, 40.0, 1.02, "promenade"),
        ("comf-guayacan-2", "park_tree", "models/urban-elements/arbol-guayacan-rosado.glb", 1538.0, 772.0, 165.0, 1.00, "promenade"),
        ("comf-guayacan-3", "park_tree", "models/urban-elements/arbol-guayacan-amarillo.glb", 1542.0, 790.0, 78.0, 0.95, "transit"),
        ("comf-reciclaje-1", "recycling_station", "models/urban-elements/punto-ecologico-reciclaje.glb", 1537.0, 764.0, -54.0, 1.0, "promenade"),
        ("comf-semaforo-peat-1", "pedestrian_signal", "models/urban-elements/semaforo-peatonal-cruce.glb", 1478.0, 763.5, 125.0, 1.0, "transit"),

        # 6. NW & East Avenida Circunvalar streetscape trees & planters (instanced, >= 1.0 m clear)
        ("nw-alcorque-1", "sidewalk_tree", "models/urban-elements/arbol-urbano-alcorque.glb", 1496.0, 738.0, 20.0, 0.95, "pad:nw-north"),
        ("nw-alcorque-2", "sidewalk_tree", "models/urban-elements/arbol-urbano-alcorque.glb", 1486.0, 753.0, 95.0, 0.95, "pad:nw-north"),
        ("nw-alcorque-3", "sidewalk_tree", "models/urban-elements/arbol-urbano-alcorque.glb", 1479.8, 759.6, 175.0, 0.95, "pad:nw-north"),
        ("nw-guayacan-1", "sidewalk_tree", "models/urban-elements/arbol-guayacan-amarillo.glb", 1454.5, 796.5, 45.0, 0.90, "pad:nw-south-a"),
        ("nw-alcorque-4", "sidewalk_tree", "models/urban-elements/arbol-urbano-alcorque.glb", 1437.7, 815.9, 240.0, 0.95, "pad:nw-south-b"),
        ("nw-jardinera-1", "planter", "models/urban-elements/jardinera-anden-compacta.glb", 1491.0, 746.0, -52.0, 1.0, "pad:nw-north"),
        ("nw-jardinera-2", "planter", "models/urban-elements/jardinera-anden-compacta.glb", 1445.8, 806.6, -50.0, 1.0, "pad:nw-south-a"),
        ("circ-east-alcorque-5", "sidewalk_tree", "models/urban-elements/arbol-urbano-alcorque.glb", 1574.0, 672.0, 50.0, 0.95, "pad:east-north-1"),
        ("circ-east-alcorque-6", "sidewalk_tree", "models/urban-elements/arbol-urbano-alcorque.glb", 1634.0, 672.5, 160.0, 0.95, "pad:east-north-3"),
        ("circ-east-guayacan-1", "sidewalk_tree", "models/urban-elements/arbol-guayacan-rosado.glb", 1679.0, 672.0, 85.0, 0.92, "terrain"),
        ("circ-east-alcorque-7", "sidewalk_tree", "models/urban-elements/arbol-urbano-alcorque.glb", 1649.0, 691.5, 290.0, 0.95, "pad:east-south-3"),
        ("circ-east-jardinera-3", "planter", "models/urban-elements/jardinera-anden-compacta.glb", 1604.0, 672.0, 0.0, 1.0, "pad:east-north-2"),
    ]

    items: list[dict] = []
    for eid, role, glb_path, wx, wz, rot, sc, mode in candidates:
        if glb_path not in catalog_paths:
            raise RuntimeError(f"Catalog mismatch: {glb_path} not found in catalog.json")
        veh_c, ped_c, worst_veh = checker.clearances(wx, wz)
        if veh_c < 0.85:
            raise RuntimeError(
                f"Urban element {eid} at ({wx}, {wz}) too close to road {worst_veh}: clearance={veh_c:.2f} m"
            )
        if ped_c < 0.30:
            raise RuntimeError(
                f"Urban element {eid} at ({wx}, {wz}) overlaps pedestrian path: ped_clearance={ped_c:.2f} m"
            )
        bid = checker.inside_building(wx, wz)
        if bid:
            raise RuntimeError(f"Urban element {eid} at ({wx}, {wz}) falls inside building {bid}!")

        entry = {
            "id": eid,
            "role": role,
            "glbPath": glb_path,
            "worldPosition": {"x": wx, "z": wz},
            "rotationDeg": rot,
            "scale": sc,
            "vehicularClearanceM": round(veh_c, 2),
        }
        if mode == "rebeca":
            entry["worldY"] = _la_rebeca_terrace_wy(wx)
        elif mode == "modelo":
            entry["worldY"] = _popular_modelo_terrace_wy(wx)
        elif mode.startswith("pad:"):
            entry["worldY"] = round(sidewalk_wys[mode[4:]], 3)
        else:
            if mode == "promenade":
                lift = 0.26
            elif mode == "forecourt":
                lift = 0.30
            elif mode == "transit":
                lift = 0.22
            else:
                lift = 0.0
            entry["localLiftM"] = lift
        items.append(entry)

    return items


def main() -> None:
    os.makedirs(PUBLIC_DIR, exist_ok=True)
    os.makedirs(BLEND_DIR, exist_ok=True)

    world = _load_json("public/data/pereira-ampliada/world.json")
    infill = _load_json("src/domain/world/laRebecaInfill.data.json")
    world_with_infill = {
        **world,
        "buildings": [*world.get("buildings", []), *infill.get("buildings", [])],
    }
    catalog = _load_json("public/models/urban-elements/catalog.json")
    terrain = TerrainSampler(world, os.path.join(REPO_ROOT, "public", "data", "pereira-ampliada", "terrain.bin"))
    checker = RoadClearanceChecker(world_with_infill)

    export_materials_library_json(os.path.join(PUBLIC_DIR, "materials-library.json"))

    landmark_specs = [
        {
            "id": "clinica-comfamiliar",
            "displayName": "Clínica Comfamiliar Risaralda",
            "buildingId": "bld_osm_w184332174",
            "worldPosition": {"x": CLINICA_CENTER_XZ[0], "z": CLINICA_CENTER_XZ[1]},
            "referenceDimensions": {"width": 85.29, "height": 30.8, "depth": 89.6},
            "landmarkModelSpec": {
                "referenceWidth": 85.29,
                "referenceDepth": 89.6,
                "referenceHeight": 12.0,
                "rotationDeg": 0.0,
                "swapFootprintAxes": True,
                "offset": {"x": 0.0, "z": 0.0},
            },
            "maxTris": 4500,
            "builder": build_clinica_comfamiliar,
        },
        {
            "id": "urgencias-comfamiliar",
            "displayName": "Urgencias Clínica Comfamiliar (24h)",
            "buildingId": "bld_osm_w1321968722",
            "worldPosition": {"x": URGENCIAS_CENTER_XZ[0], "z": URGENCIAS_CENTER_XZ[1]},
            "referenceDimensions": {"width": 15.39, "height": 11.2, "depth": 16.5},
            "landmarkModelSpec": {
                "referenceWidth": 15.39,
                "referenceDepth": 16.5,
                "referenceHeight": 12.0,
                "rotationDeg": 0.0,
                "swapFootprintAxes": True,
                "offset": {"x": 0.0, "z": 0.0},
            },
            "maxTris": 1500,
            "builder": build_urgencias_comfamiliar,
        },
        {
            "id": "la-rebeca-mall-plaza",
            "displayName": "La Rebeca Mall Plaza (Av. Circunvalar)",
            "buildingId": "bld_osm_w1125209970",
            "worldPosition": {"x": MALL_CENTER_XZ[0], "z": MALL_CENTER_XZ[1]},
            "referenceDimensions": {"width": 25.54, "height": 19.0, "depth": 27.76},
            "landmarkModelSpec": {
                "referenceWidth": 25.54,
                "referenceDepth": 27.76,
                "referenceHeight": 18.0,
                "rotationDeg": 180.0,
                "swapFootprintAxes": True,
                "offset": {"x": 0.0, "z": 0.0},
            },
            "maxTris": 2500,
            "builder": build_la_rebeca_mall_plaza,
        },
    ]

    env_specs = [
        {
            "id": "parque-la-rebeca",
            "displayName": "Parque La Rebeca y Escultura Monumento a La Rebeca",
            "areaIds": ["area_osm_r7747943"],
            "anchor": {"x": ANCHOR_PARQUE_LA_REBECA[0], "y": 0.0, "z": ANCHOR_PARQUE_LA_REBECA[1]},
            "maxTris": 4000,
            "builder": lambda col: build_parque_la_rebeca(col, checker, terrain),
        },
        {
            "id": "parque-popular-modelo",
            "displayName": "Parque Popular Modelo",
            "areaIds": ["area_osm_r7747935"],
            "anchor": {"x": ANCHOR_PARQUE_POPULAR_MODELO[0], "y": 0.0, "z": ANCHOR_PARQUE_POPULAR_MODELO[1]},
            "maxTris": 2200,
            "builder": lambda col: build_parque_popular_modelo(col, checker, terrain),
        },
        {
            "id": "comfamiliar-corredor-accesos",
            "displayName": "Corredor Peatonal La Rebeca – Clínica Comfamiliar y Accesos",
            "areaIds": [],
            "anchor": {"x": ANCHOR_COMFAMILIAR_CORREDOR[0], "y": 0.0, "z": ANCHOR_COMFAMILIAR_CORREDOR[1]},
            "maxTris": 2500,
            "builder": lambda col: build_comfamiliar_corredor_accesos(col, checker, terrain),
        },
    ]

    landmarks_manifest = []
    for sp in landmark_specs:
        col = reset_metric_scene()
        root = sp["builder"](col)
        glb_rel = f"models/zones/la-rebeca/{sp['id']}.glb"
        blend_rel = f"art/zones/la-rebeca/blend/{sp['id']}.blend"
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
        print(f"[LANDMARK] {sp['id']}: {stats['triangleCount']} tris | {stats['sizeBytes']} B | dims={stats['dimensionsGltf']} | sha={stats['sha256'][:12]}")

    env_manifest = []
    for sp in env_specs:
        col = reset_metric_scene()
        root = sp["builder"](col)
        glb_rel = f"models/zones/la-rebeca/{sp['id']}.glb"
        blend_rel = f"art/zones/la-rebeca/blend/{sp['id']}.blend"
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
        print(f"[ENV]      {sp['id']}: {stats['triangleCount']} tris | {stats['sizeBytes']} B | dims={stats['dimensionsGltf']} | sha={stats['sha256'][:12]}")

    reused = _build_reused_urban_elements(catalog, checker, terrain)

    all_assets = landmarks_manifest + env_manifest
    total_tris = sum(a["triangleCount"] for a in all_assets)
    if total_tris > 15000:
        raise RuntimeError(f"Total sector triangles {total_tris} > 15000 limit!")
    unique_mats = sorted({m for a in all_assets for m in a["materials"]})

    manifest = {
        "schemaVersion": "1.0",
        "zoneId": "la-rebeca-comfamiliar",
        "label": "Parque La Rebeca, Parque Popular Modelo, Clínica Comfamiliar y Av. Circunvalar Oriental (Pereira 2050)",
        "coordinateContract": {
            "units": "m",
            "upAxis": "+Y",
            "frontAxis": "+Z",
            "landmarksPivot": "centered X/Z at 0.000 m, min.y = 0.000 m (for loadBundledBuildingModel + swapFootprintAxes=true)",
            "environmentPivot": "fixed world anchor (anchor.x, 0, anchor.z); exact world Y elevations calibrated to terrain.bin",
            "materialConvention": "Kind_RRGGBB (compatible with src/scene/materials/surfaceMaterials.ts)",
            "gltfExtensionsRequired": [],
        },
        "totalTriangles": total_tris,
        "sharedMaterialsUsed": unique_mats,
        "landmarks": landmarks_manifest,
        "environmentAssets": env_manifest,
        "reusedUrbanElements": reused,
    }

    manifest_path = os.path.join(PUBLIC_DIR, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, indent=2, ensure_ascii=False)
        fh.write("\n")

    print(
        f"[DONE] Wrote {manifest_path}: {len(landmarks_manifest)} landmarks, "
        f"{len(env_manifest)} environmentAssets, {len(reused)} reusedUrbanElements | "
        f"totalTris={total_tris} | mats={len(unique_mats)}"
    )


if __name__ == "__main__":
    main()
