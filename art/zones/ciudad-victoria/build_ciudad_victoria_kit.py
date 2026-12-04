"""Orchestrator and georeferenced manifest generator for Ciudad Victoria (Pereira 2050).

Run sequentially from the worktree root using Blender 5.2.2 LTS:
  blender --background --factory-startup --python-exit-code 1 --python art/zones/ciudad-victoria/build_ciudad_victoria_kit.py -- --step all
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import sys

import bpy
from mathutils import Euler, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

from build_centro_comercial_victoria import build_centro_comercial_victoria  # noqa: E402
from build_estacion_victoria import build_estacion_victoria  # noqa: E402
from build_lucy_tejada import build_lucy_tejada  # noqa: E402
from build_plaza_ciudad_victoria import build_plaza_ciudad_victoria  # noqa: E402
from build_torre_central import build_torre_central  # noqa: E402
from geometry_utils import reset_metric_scene  # noqa: E402
from materials import VICTORIA_MATERIALS, apply_cc0_preview_textures, export_materials_library_json  # noqa: E402
from studio_render import render_framed_turntable, setup_architecture_studio  # noqa: E402

PUBLIC_DIR = os.path.join(ROOT, "public", "models", "zones", "ciudad-victoria")
TEXTURES_ROOT = os.path.join(ROOT, "public", "textures")
EVIDENCE_DIR = os.path.join(ROOT, "docs", "evidence", "G1", "CIUDAD-VICTORIA-2")
MANIFEST_PATH = os.path.join(PUBLIC_DIR, "manifest.json")
MATERIALS_JSON_PATH = os.path.join(PUBLIC_DIR, "materials-library.json")

PLAZA_CENTER_XZ = (243.60, 335.80)
PLAZA_GRID_DEG = -7.0


def _local_to_world_xz(lx: float, lz: float) -> dict[str, float]:
    rad = math.radians(PLAZA_GRID_DEG)
    c = math.cos(rad)
    s = math.sin(rad)
    return {
        "x": round(PLAZA_CENTER_XZ[0] + lx * c + lz * s, 3),
        "z": round(PLAZA_CENTER_XZ[1] - lx * s + lz * c, 3),
    }


def _file_stats(rel_glb: str) -> dict:
    abs_path = os.path.join(ROOT, "public", rel_glb)
    with open(abs_path, "rb") as fh:
        data = fh.read()
    import struct

    json_len = struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20 : 20 + json_len].decode("utf-8"))
    return {
        "sizeBytes": len(data),
        "sha256": hashlib.sha256(data).hexdigest(),
        "nodes": [n.get("name", "") for n in doc.get("nodes", [])],
        "materials": [m.get("name", "") for m in doc.get("materials", [])],
        "extensionsUsed": doc.get("extensionsUsed", []),
        "extensionsRequired": doc.get("extensionsRequired", []),
    }


def _reused_urban_elements() -> list[dict]:
    """Curated georeferenced placements reusing Antigravity's urban-elements & street-props."""
    placements: list[dict] = []

    def add_el(
        instance_id: str,
        element_id: str,
        glb_path: str,
        lx: float,
        ly_surface: float,
        lz: float,
        rel_rot_deg: float = 0.0,
        scale: float = 1.0,
        zone_part: str = "plaza",
        source_catalog: str = "urban-elements",
    ) -> None:
        placements.append({
            "instanceId": instance_id,
            "elementId": element_id,
            "sourceCatalog": source_catalog,
            "glbPath": glb_path,
            "zonePart": zone_part,
            "localPlazaOffsetM": {"x": round(lx, 2), "y": round(ly_surface, 2), "z": round(lz, 2)},
            "worldPositionXZ": _local_to_world_xz(lx, lz),
            "rotationDeg": round(PLAZA_GRID_DEG + rel_rot_deg, 1),
            "scale": scale,
        })

    # 1. Six royal palms along Carrera 10 north terrace alcorques (street-props.glb)
    for i, px in enumerate((-25.0, -15.0, -5.0, 5.0, 15.0, 25.0)):
        add_el(
            f"palm_cra10_{i + 1}",
            f"prop:palm:{i % 3}",
            "models/props/street-props.glb",
            px,
            4.48,
            -54.5,
            rel_rot_deg=(i * 47) % 360,
            scale=1.12,
            zone_part="paseo_norte_carrera10",
            source_catalog="street-props",
        )

    # 2. Yellow and pink Guayacan flowering trees framing terraces & lower corner planters
    guayacan_spots = [
        ("guayacan_terraza_nw", "arbol-guayacan-amarillo", -35.0, 4.97, -42.0, 15),
        ("guayacan_terraza_w", "arbol-guayacan-rosado", -35.0, 4.97, -24.0, 75),
        ("guayacan_calle16_n", "arbol-guayacan-amarillo", 34.5, 4.25, -45.0, -25),
        ("guayacan_calle16_m", "arbol-guayacan-rosado", 34.5, 4.25, -18.0, 40),
        ("guayacan_esplanada_nw", "arbol-guayacan-amarillo", -31.0, 2.82, 14.0, 30),
        ("guayacan_esplanada_ne", "arbol-guayacan-rosado", 31.0, 2.82, 14.0, -60),
        ("guayacan_esplanada_sw", "arbol-guayacan-rosado", -31.0, 2.82, 48.0, 110),
        ("guayacan_esplanada_se", "arbol-guayacan-amarillo", 31.0, 2.82, 48.0, -15),
    ]
    for iid, eid, lx, ly, lz, rot in guayacan_spots:
        add_el(iid, eid, f"models/urban-elements/{eid}.glb", lx, ly, lz, rot, 1.0, "arbolado_plaza")

    # 3. Alcorque urban street trees along Calle 17 & Calle 16 outer edges
    for i, (lx, lz) in enumerate([(-36.2, -32.0), (-36.2, 4.0), (35.5, 28.0), (35.5, -30.0)]):
        ly = 4.25 if lz < 0 else 2.48
        add_el(
            f"alcorque_perimetro_{i + 1}",
            "arbol-urbano-alcorque",
            "models/urban-elements/arbol-urbano-alcorque.glb",
            lx,
            ly,
            lz,
            rel_rot_deg=i * 90,
            zone_part="arborizacion_perimetral",
        )

    # 4. LED Luminaires (avenue double on Carrera 10, avenue single & residential arm on plaza)
    for i, lx in enumerate((-29.0, 0.0, 29.0)):
        add_el(
            f"lum_cra10_doble_{i + 1}",
            "luminaria-avenida-doble",
            "models/urban-elements/luminaria-avenida-doble.glb",
            lx,
            4.25,
            -59.5,
            rel_rot_deg=0,
            zone_part="corredor_carrera10",
        )
    for i, (lx, ly, lz, rot) in enumerate([
        (-36.5, 4.25, -46.0, 90),
        (-36.5, 4.25, -14.0, 90),
        (-36.5, 2.48, 22.0, 90),
        (-36.5, 2.48, 52.0, 90),
        (36.5, 4.25, -46.0, -90),
        (36.5, 4.25, -14.0, -90),
        (36.5, 2.48, 22.0, -90),
        (36.5, 2.48, 52.0, -90),
    ]):
        add_el(
            f"lum_perimetro_{i + 1}",
            "luminaria-avenida-simple",
            "models/urban-elements/luminaria-avenida-simple.glb",
            lx,
            ly,
            lz,
            rel_rot_deg=rot,
            zone_part="iluminacion_perimetral",
        )
    for i, (lx, ly, lz, rot) in enumerate([
        (-20.0, 4.25, -24.0, 0),
        (8.0, 4.25, -24.0, 0),
        (-20.0, 2.48, 26.0, 180),
        (20.0, 2.48, 26.0, 180),
    ]):
        add_el(
            f"lum_interior_{i + 1}",
            "luminaria-residencial-brazo",
            "models/urban-elements/luminaria-residencial-brazo.glb",
            lx,
            ly,
            lz,
            rel_rot_deg=rot,
            zone_part="iluminacion_interior",
        )

    # 5. Pedestrian safety railings along upper terrace Calle 17 retaining edge
    for i in range(6):
        add_el(
            f"baranda_calle17_{i + 1}",
            "baranda-peatonal-avenida",
            "models/urban-elements/baranda-peatonal-avenida.glb",
            -38.1,
            4.25,
            -46.0 + i * 2.2,
            rel_rot_deg=90,
            zone_part="borde_calle17",
        )

    # 6. Civic street furniture: compact planters, bike rack, recycling point, bus shelter & signals
    for i, (lx, ly, lz, rot) in enumerate([
        (-10.0, 4.25, -45.5, 0),
        (0.0, 4.25, -45.5, 0),
        (10.0, 4.25, -45.5, 0),
        (-18.0, 2.48, 56.0, 180),
        (18.0, 2.48, 56.0, 180),
    ]):
        add_el(
            f"jardinera_{i + 1}",
            "jardinera-anden-compacta",
            "models/urban-elements/jardinera-anden-compacta.glb",
            lx,
            ly,
            lz,
            rel_rot_deg=rot,
            zone_part="mobiliario_plaza",
        )
    add_el(
        "cicloparqueadero_norte",
        "cicloparqueadero-modular",
        "models/urban-elements/cicloparqueadero-modular.glb",
        31.5,
        4.25,
        -49.0,
        rel_rot_deg=-90,
        zone_part="mobiliario_plaza",
    )
    add_el(
        "punto_ecologico_norte",
        "punto-ecologico-reciclaje",
        "models/urban-elements/punto-ecologico-reciclaje.glb",
        31.5,
        4.25,
        -44.0,
        rel_rot_deg=-90,
        zone_part="mobiliario_plaza",
    )
    add_el(
        "paradero_calle16",
        "paradero-avenida-cubierto",
        "models/urban-elements/paradero-avenida-cubierto.glb",
        37.6,
        2.48,
        28.0,
        rel_rot_deg=90,
        zone_part="borde_calle16",
    )
    add_el(
        "semaforo_mensula_cra10_c17",
        "semaforo-avenida-mensula",
        "models/urban-elements/semaforo-avenida-mensula.glb",
        -37.6,
        4.25,
        -59.0,
        rel_rot_deg=0,
        zone_part="cruces_viales",
    )
    add_el(
        "semaforo_peaton_cra10_c17",
        "semaforo-peatonal-cruce",
        "models/urban-elements/semaforo-peatonal-cruce.glb",
        -35.8,
        4.25,
        -59.6,
        rel_rot_deg=180,
        zone_part="cruces_viales",
    )
    add_el(
        "semaforo_peaton_cra10_c16",
        "semaforo-peatonal-cruce",
        "models/urban-elements/semaforo-peatonal-cruce.glb",
        35.8,
        4.25,
        -59.6,
        rel_rot_deg=180,
        zone_part="cruces_viales",
    )

    return placements


def render_landmarks_studio_sheet() -> str:
    """Import our 4 landmark GLBs in a tight 2x2 studio layout in Blender EEVEE for visual QA."""
    reset_metric_scene()
    studio = setup_architecture_studio(ground_size=420.0)

    placements = [
        ("CentroCulturalLucyTejada", os.path.join(PUBLIC_DIR, "lucy-tejada.glb"), (-44.0, 28.0, 0.0), 0.0),
        ("TorreCentralPH", os.path.join(PUBLIC_DIR, "torre-central.glb"), (44.0, 28.0, 0.0), -90.0),
        ("CentroComercialVictoriaPlaza", os.path.join(PUBLIC_DIR, "centro-comercial-victoria.glb"), (-44.0, -48.0, 0.0), 0.0),
        ("EstacionMegabusVictoria", os.path.join(PUBLIC_DIR, "estacion-victoria.glb"), (44.0, -52.0, 0.0), 0.0),
    ]
    roots: list[bpy.types.Object] = []
    for _label, glb_path, loc, yaw_deg in placements:
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=glb_path)
        imported = [o for o in bpy.data.objects if o not in before]
        top = [o for o in imported if o.parent is None][0]
        top.rotation_mode = "XYZ"
        top.location = Vector(loc)
        top.rotation_euler = Euler((0.0, 0.0, math.radians(yaw_deg)), "XYZ")
        roots.append(top)

    apply_cc0_preview_textures(list(bpy.data.materials), TEXTURES_ROOT)
    out = os.path.join(EVIDENCE_DIR, "13-hitos-estudio-blender.png")
    render_framed_turntable(studio, roots, out, yaw_deg=-18.0, pitch_deg=24.0, lens=42.0, fill_margin=1.12)
    print("STUDIO_LANDMARKS_RENDER", out)
    return out


def build_manifest(landmark_results: dict[str, dict], plaza_result: dict) -> dict:
    preserved_exito = _file_stats("models/zones/ciudad-victoria/exito-victoria.glb")
    preserved_san_jose = _file_stats("models/zones/ciudad-victoria/iglesia-san-jose.glb")

    manifest = {
        "schemaVersion": "2.0",
        "zoneId": "ciudad-victoria",
        "label": "Ciudad Victoria (Pereira)",
        "baseCommit": "a624352",
        "coordinateContract": {
            "units": "m",
            "upAxis": "+Y",
            "frontAxis": "+Z",
            "pivot": "centered X/Z at 0.000 m, min.y = 0.000 m",
            "materialConvention": "Kind_RRGGBB (compatible with src/scene/materials/surfaceMaterials.ts)",
            "gltfExtensionsRequired": [],
        },
        "landmarks": [
            {
                "id": "lucy-tejada",
                "displayName": "Centro Cultural Lucy Tejada",
                "buildingId": "bld_osm_w483566195",
                "status": "upgraded",
                "glbPath": "models/zones/ciudad-victoria/lucy-tejada.glb",
                "blendPath": "art/zones/ciudad-victoria/blend/lucy-tejada.blend",
                "worldPosition": {"x": 258.31, "z": 232.87},
                "rotationDeg": -7,
                "landmarkModelSpec": {
                    "referenceWidth": 70.97,
                    "referenceDepth": 55.84,
                    "referenceHeight": 9,
                    "rotationDeg": -7,
                    "offset": {"x": 0, "z": 0},
                },
                "verifiedTraits": [
                    "Altura real ~24 m",
                    "Marco portal blanco-crema con vano profundo y escalinata occidental en Calle 17",
                    "Volumen blanco en voladizo sobre el vano de acceso",
                    "Muro cortina oscuro reflectivo con franja mural cromatica libre de IP",
                    "Fachada norte con voladizo inclinado y Exporampa visible tras el vidrio",
                    "Cubierta metalica acanalada terracota y lucernario longitudinal",
                ],
                **landmark_results["lucy-tejada"],
            },
            {
                "id": "torre-central",
                "displayName": "Edificio Torre Central P.H.",
                "buildingId": "bld_osm_w483566203",
                "status": "new",
                "glbPath": "models/zones/ciudad-victoria/torre-central.glb",
                "blendPath": "art/zones/ciudad-victoria/blend/torre-central.blend",
                "worldPosition": {"x": 146.97, "z": 281.37},
                "rotationDeg": -7,
                "landmarkModelSpec": {
                    "referenceWidth": 70.17,
                    "referenceDepth": 46.3,
                    "referenceHeight": 9,
                    "rotationDeg": -7,
                    "offset": {"x": 0, "z": 0},
                },
                "verifiedTraits": [
                    "10 pisos (36.5 m con remate tecnico y antenas) en Carrera 10 # 17-55",
                    "Basamento comercial en L de 3 pisos con cornisa azul sobre Carrera 10",
                    "Torre oriental mirando a Plaza Civica por encima del inmueble esquinero",
                    "Marco exterior terracota-ladrillo, marco interior blanco y 3 crujias de vidrio azul-petroleo",
                ],
                **landmark_results["torre-central"],
            },
            {
                "id": "centro-comercial-victoria",
                "displayName": "Victoria Centro Comercial",
                "buildingId": "bld_osm_w511379937",
                "status": "upgraded",
                "glbPath": "models/zones/ciudad-victoria/centro-comercial-victoria.glb",
                "blendPath": "art/zones/ciudad-victoria/blend/centro-comercial-victoria.blend",
                "worldPosition": {"x": 150.16, "z": 354.44},
                "rotationDeg": 83,
                "landmarkModelSpec": {
                    "referenceWidth": 76.7,
                    "referenceDepth": 71.05,
                    "referenceHeight": 9,
                    "rotationDeg": 83,
                    "offset": {"x": 0, "z": 0},
                },
                "verifiedTraits": [
                    "5 niveles comerciales contemporaneos en blanco luminoso sobre Calle 17",
                    "Boveda central curva acristalada con costillas metalicas en cubierta",
                    "Aleros curvos azul cobalto, marquesina de acceso y panel arquitectonico rojo (sin marcas)",
                ],
                **landmark_results["centro-comercial-victoria"],
            },
            {
                "id": "estacion-victoria",
                "displayName": "Estacion Megabus Victoria",
                "buildingId": "bld_osm_r7428557",
                "status": "upgraded",
                "glbPath": "models/zones/ciudad-victoria/estacion-victoria.glb",
                "blendPath": "art/zones/ciudad-victoria/blend/estacion-victoria.blend",
                "worldPosition": {"x": 261.0, "z": 265.95},
                "rotationDeg": -7,
                "landmarkModelSpec": {
                    "referenceWidth": 24.55,
                    "referenceDepth": 7.57,
                    "referenceHeight": 12,
                    "rotationDeg": -7,
                    "offset": {"x": 0, "z": 0},
                },
                "verifiedTraits": [
                    "Plataforma BRT elevada con franja tactil amarilla y puertas deslizantes",
                    "Cubierta metalica plateada acanalada levemente abovedada",
                    "Rampa peatonal accesible con barandas tubulares y porticos con verde institucional",
                ],
                **landmark_results["estacion-victoria"],
            },
            {
                "id": "exito-victoria",
                "displayName": "Almacen Exito Victoria (preservado)",
                "buildingId": "bld_osm_w132158834",
                "status": "preserved",
                "glbPath": "models/zones/ciudad-victoria/exito-victoria.glb",
                "blendPath": None,
                "worldPosition": {"x": 362.13, "z": 349.54},
                "rotationDeg": -97,
                **preserved_exito,
            },
            {
                "id": "iglesia-san-jose",
                "displayName": "Iglesia San Jose (preservada)",
                "buildingId": "bld_osm_w806202994",
                "status": "preserved",
                "glbPath": "models/zones/ciudad-victoria/iglesia-san-jose.glb",
                "blendPath": None,
                "worldPosition": {"x": 323.87, "z": 544.61},
                "rotationDeg": -97,
                **preserved_san_jose,
            },
        ],
        "publicSpace": {
            "id": "plaza-civica-ciudad-victoria",
            "displayName": "Plaza Civica Ciudad Victoria",
            "areaId": "area_osm_r6038771",
            "status": "new",
            "glbPath": "models/zones/ciudad-victoria/plaza-civica-ciudad-victoria.glb",
            "blendPath": "art/zones/ciudad-victoria/blend/plaza-civica-ciudad-victoria.blend",
            "worldPosition": {"x": PLAZA_CENTER_XZ[0], "z": PLAZA_CENTER_XZ[1]},
            "rotationDeg": PLAZA_GRID_DEG,
            "terrainElevationRangeM": {"min": -18.1, "max": -9.8},
            "integrationGuidance": (
                "Anclar en (243.60, groundBase, 335.80) con rotation.y = -7 deg; el zocalo inferior de 2.48 m "
                "absorbe la pendiente SRTM hacia Calle 17 sin flotar y conserva >= 1.5 m de retiro respecto a "
                "las calzadas perimetrales de Carrera 10, Calle 16 y Calle 17."
            ),
            "subNodes": [
                "plaza_base_retaining_plinth",
                "plaza_paving_upper_terrace",
                "plaza_paving_lower_esplanade",
                "plaza_gradas_anfiteatro",
                "plaza_espejo_agua",
                "plaza_jardineras_talud",
                "plaza_astas_banderas",
                "plaza_torres_iluminacion",
            ],
            **plaza_result,
        },
        "reusedUrbanElements": _reused_urban_elements(),
        "surroundingRecommendations": {
            "suppressWhenVictoriaPlazaLoaded": ["bld_osm_w511379939", "bld_osm_w511379938"],
            "buildingSpecOverrides": [
                {
                    "id": "bld_osm_w483566202",
                    "archetype": "republican_arcade",
                    "observedFloors": 2,
                    "referenceHeight": 8.5,
                    "heightEvidence": "observed",
                    "reason": "Edificio esquinero republicano de 2 pisos en Carrera 10 x Calle 17 delante de Torre Central",
                },
                {
                    "id": "bld_osm_w483566203",
                    "role": "landmark",
                    "note": "Registrar torre-central.glb en CIUDAD_VICTORIA_ZONE.landmarks",
                },
            ],
        },
    }

    os.makedirs(PUBLIC_DIR, exist_ok=True)
    with open(MANIFEST_PATH, "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, indent=2, ensure_ascii=False)
        fh.write("\n")
    return manifest


def run_all(step: str) -> None:
    if step in ("materials", "all"):
        export_materials_library_json(MATERIALS_JSON_PATH)
        print("MATERIALS_JSON", MATERIALS_JSON_PATH, len(VICTORIA_MATERIALS))

    landmark_results: dict[str, dict] = {}
    if step in ("landmarks", "all"):
        col = reset_metric_scene()
        _, landmark_results["lucy-tejada"] = build_lucy_tejada(col)
        col = reset_metric_scene()
        _, landmark_results["torre-central"] = build_torre_central(col)
        col = reset_metric_scene()
        _, landmark_results["centro-comercial-victoria"] = build_centro_comercial_victoria(col)
        col = reset_metric_scene()
        _, landmark_results["estacion-victoria"] = build_estacion_victoria(col)

    plaza_result: dict = {}
    if step in ("plaza", "all"):
        col = reset_metric_scene()
        _, plaza_result = build_plaza_ciudad_victoria(col)

    if step == "all":
        manifest = build_manifest(landmark_results, plaza_result)
        print("MANIFEST_WRITTEN", MANIFEST_PATH, "reused=", len(manifest["reusedUrbanElements"]))

    if step in ("studio-landmarks", "studio", "all"):
        render_landmarks_studio_sheet()


def main() -> None:
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--step",
        choices=("materials", "landmarks", "plaza", "studio-landmarks", "studio", "all"),
        default="all",
    )
    args = parser.parse_args(argv)
    run_all(args.step)


if __name__ == "__main__":
    main()
