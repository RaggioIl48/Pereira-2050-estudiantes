"""Orchestrator for Avenida Circunvalar (Pereira 2050) identity assets.

Builds the 4 landmarks in Blender 5.2 headless, exports Core glTF 2.0 (.glb) + .blend sources,
renders EEVEE studio turntables + 2x2 contact sheet (`17-hitos-estudio-blender.png`),
writes `public/models/zones/circunvalar/materials-library.json` and the georeferenced
`public/models/zones/circunvalar/manifest.json` (including reused urban-elements instances
and deferred integration targets for Parque Arboleda and Parque Popular Modelo).

Usage:
  blender --background --factory-startup --python-exit-code 1 --python art/zones/circunvalar/build_circunvalar_kit.py
"""

from __future__ import annotations

import json
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "..", ".."))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import bpy  # noqa: E402

from build_edificio_capitol import (  # noqa: E402
    ROTATION_DEG as CAPITOL_ROT_DEG,
    WORLD_CENTER_XZ as CAPITOL_XZ,
    build_edificio_capitol,
)
from build_parque_fundadores import (  # noqa: E402
    ANCHOR_XZ as FUNDADORES_ANCHOR,
    LOWER_TERRACE_M as FUNDADORES_LOWER_M,
    MONUMENT_WORLD_XZ as PROMETEO_XZ,
    build_parque_fundadores,
)
from build_parque_la_julia import (  # noqa: E402
    ANCHOR_XZ as LA_JULIA_ANCHOR,
    HELADA_WORLD_XZ,
    LOWER_TERRACE_M as LA_JULIA_LOWER_M,
    MONUMENT_WORLD_XZ as LA_JULIA_MONUMENT_XZ,
    build_parque_la_julia,
)
from build_parque_la_rebeca import (  # noqa: E402
    ANCHOR_XZ as LA_REBECA_ANCHOR,
    CENTROID_WORLD_XZ as LA_REBECA_CENTROID,
    LOWER_TERRACE_M as LA_REBECA_LOWER_M,
    build_parque_la_rebeca,
)
from geometry_utils import export_glb_and_blend, reset_metric_scene  # noqa: E402
from materials import export_materials_library_json  # noqa: E402
from studio_render import render_framed_turntable, setup_architecture_studio  # noqa: E402

PUBLIC_DIR = os.path.join(REPO_ROOT, "public", "models", "zones", "circunvalar")
BLEND_DIR = os.path.join(SCRIPT_DIR, "blend")
TEXTURES_ROOT = os.path.join(REPO_ROOT, "public", "textures")
EVIDENCE_DIR = os.path.join(REPO_ROOT, "docs", "evidence", "G1", "CIRCUNVALAR-IDENTIDAD-1")
STUDIO_TMP_DIR = os.path.join(EVIDENCE_DIR, "_studio_tmp")


def _load_circunvalar_json() -> dict:
    path = os.path.join(REPO_ROOT, "src", "domain", "world", "circunvalar.json")
    with open(path, "r", encoding="utf-8") as fh:
        return json.load(fh)


def _build_reused_urban_elements(circ: dict) -> list[dict]:
    """Build georeferenced instances reusing `public/models/urban-elements/*.glb` without duplicating assets."""
    items: list[dict] = []

    # 1. All 26 OSM roadside trees from circunvalar.json alternating guayacanes & urban trees
    tree_models = [
        "models/urban-elements/arbol-guayacan-amarillo.glb",
        "models/urban-elements/arbol-guayacan-rosado.glb",
        "models/urban-elements/arbol-urbano-alcorque.glb",
    ]
    for idx, t in enumerate(circ.get("roadsideTrees", [])):
        items.append({
            "id": f"roadside-tree-{t['osmId']}",
            "role": "roadside_tree_osm",
            "osmId": t["osmId"],
            "glbPath": tree_models[idx % len(tree_models)],
            "worldPosition": {"x": t["x"], "z": t["z"]},
            "rotationDeg": (idx * 37) % 360,
            "scale": 1.05 if idx % 3 != 2 else 0.95,
            "sector": "pilot_fundadores_la_julia",
        })

    # 2. Park perimeter & social trees inside Fundadores (3), La Julia (7), and La Rebeca (5)
    park_trees = [
        # Fundadores
        ("fundadores-tree-1", "models/urban-elements/arbol-guayacan-amarillo.glb", 564.2, 668.2, 1.0, "pilot_fundadores_la_julia", 1.15),
        ("fundadores-tree-2", "models/urban-elements/arbol-guayacan-rosado.glb", 562.5, 659.8, 0.95, "pilot_fundadores_la_julia", 1.15),
        ("fundadores-tree-3", "models/urban-elements/arbol-urbano-alcorque.glb", 550.2, 669.4, 0.95, "pilot_fundadores_la_julia", 0.25),
        # La Julia
        ("julia-tree-1", "models/urban-elements/arbol-guayacan-amarillo.glb", 836.5, 684.5, 1.05, "pilot_fundadores_la_julia", 0.15),
        ("julia-tree-2", "models/urban-elements/arbol-guayacan-rosado.glb", 844.5, 692.2, 1.0, "pilot_fundadores_la_julia", 0.35),
        ("julia-tree-3", "models/urban-elements/arbol-urbano-alcorque.glb", 856.2, 701.5, 1.05, "pilot_fundadores_la_julia", 0.65),
        ("julia-tree-4", "models/urban-elements/arbol-guayacan-amarillo.glb", 856.8, 725.5, 1.05, "pilot_fundadores_la_julia", 0.70),
        ("julia-tree-5", "models/urban-elements/arbol-guayacan-rosado.glb", 858.0, 738.5, 1.1, "pilot_fundadores_la_julia", 0.85),
        ("julia-tree-6", "models/urban-elements/arbol-guayacan-amarillo.glb", 847.2, 744.2, 1.0, "pilot_fundadores_la_julia", 0.85),
        ("julia-tree-7", "models/urban-elements/arbol-urbano-alcorque.glb", 863.2, 733.5, 0.95, "pilot_fundadores_la_julia", 0.85),
        # La Rebeca (eastern extension)
        ("rebeca-tree-1", "models/urban-elements/arbol-guayacan-amarillo.glb", 1506.0, 683.0, 1.1, "eastern_extension_la_rebeca", 0.25),
        ("rebeca-tree-2", "models/urban-elements/arbol-guayacan-rosado.glb", 1546.0, 682.5, 1.05, "eastern_extension_la_rebeca", 0.25),
        ("rebeca-tree-3", "models/urban-elements/arbol-guayacan-amarillo.glb", 1515.0, 718.0, 1.05, "eastern_extension_la_rebeca", 0.25),
        ("rebeca-tree-4", "models/urban-elements/arbol-urbano-alcorque.glb", 1536.0, 699.5, 1.0, "eastern_extension_la_rebeca", 0.25),
        ("rebeca-tree-5", "models/urban-elements/arbol-guayacan-rosado.glb", 1519.0, 681.5, 1.0, "eastern_extension_la_rebeca", 0.25),
    ]
    for tid, glb, tx, tz, sc, sec, lift in park_trees:
        items.append({
            "id": tid,
            "role": "park_tree",
            "glbPath": glb,
            "worldPosition": {"x": tx, "z": tz},
            "rotationDeg": (hash(tid) % 360),
            "scale": sc,
            "localLiftM": lift,
            "sector": sec,
        })

    # 3. Gastronomic / commercial corridor frontage kit along Fundadores-La Julia
    commercial_frontage = [
        # North frontage strip (restaurants/cafes west & east of Capitol at Z ~ 645..648)
        ("shop-awning-1", "models/urban-elements/acceso-comercial-toldo.glb", 620.0, 646.5, 0, 1.0, "pilot_fundadores_la_julia"),
        ("shop-window-1", "models/urban-elements/vitrina-comercial-modular.glb", 628.0, 646.5, 0, 1.0, "pilot_fundadores_la_julia"),
        ("shop-sign-1", "models/urban-elements/aviso-bandera-comercial.glb", 635.0, 648.0, 0, 1.0, "pilot_fundadores_la_julia"),
        ("shop-awning-2", "models/urban-elements/acceso-comercial-toldo.glb", 690.0, 646.8, 0, 1.0, "pilot_fundadores_la_julia"),
        ("shop-window-2", "models/urban-elements/vitrina-comercial-modular.glb", 706.0, 646.8, 0, 1.0, "pilot_fundadores_la_julia"),
        ("shop-lightbox-1", "models/urban-elements/aviso-fachada-caja-luz.glb", 714.0, 647.2, 0, 1.0, "pilot_fundadores_la_julia"),
        ("shop-awning-3", "models/urban-elements/acceso-comercial-toldo.glb", 745.0, 648.0, 0, 1.0, "pilot_fundadores_la_julia"),
        ("shop-window-3", "models/urban-elements/vitrina-comercial-modular.glb", 778.0, 648.2, 0, 1.0, "pilot_fundadores_la_julia"),
        ("shop-sign-2", "models/urban-elements/aviso-bandera-comercial.glb", 785.0, 649.5, 0, 1.0, "pilot_fundadores_la_julia"),
        # South frontage strip (cafes along Z ~ 673..676)
        ("shop-awning-4", "models/urban-elements/acceso-comercial-toldo.glb", 658.0, 672.5, 180, 1.0, "pilot_fundadores_la_julia"),
        ("shop-window-4", "models/urban-elements/vitrina-comercial-modular.glb", 674.0, 672.5, 180, 1.0, "pilot_fundadores_la_julia"),
        ("shop-awning-5", "models/urban-elements/acceso-comercial-toldo.glb", 708.0, 673.2, 180, 1.0, "pilot_fundadores_la_julia"),
        ("shop-lightbox-2", "models/urban-elements/aviso-fachada-caja-luz.glb", 736.0, 673.5, 180, 1.0, "pilot_fundadores_la_julia"),
        ("shop-awning-6", "models/urban-elements/acceso-comercial-toldo.glb", 770.0, 673.8, 180, 1.0, "pilot_fundadores_la_julia"),
    ]
    for cid, glb, cx, cz, rot, sc, sec in commercial_frontage:
        items.append({
            "id": cid,
            "role": "commercial_frontage",
            "glbPath": glb,
            "worldPosition": {"x": cx, "z": cz},
            "rotationDeg": rot,
            "scale": sc,
            "sector": sec,
        })

    # 4. Avenue street lighting, transit shelters, bike racks, pedestrian rails & signals
    avenue_furniture = [
        ("lamp-circ-1", "models/urban-elements/luminaria-avenida-doble.glb", 575.0, 653.0, 2, 1.0, "pilot_fundadores_la_julia"),
        ("lamp-circ-2", "models/urban-elements/luminaria-avenida-doble.glb", 630.0, 654.2, 2, 1.0, "pilot_fundadores_la_julia"),
        ("lamp-circ-3", "models/urban-elements/luminaria-avenida-doble.glb", 685.0, 655.8, 2, 1.0, "pilot_fundadores_la_julia"),
        ("lamp-circ-4", "models/urban-elements/luminaria-avenida-doble.glb", 740.0, 657.6, 2, 1.0, "pilot_fundadores_la_julia"),
        ("lamp-circ-5", "models/urban-elements/luminaria-avenida-doble.glb", 795.0, 659.4, 2, 1.0, "pilot_fundadores_la_julia"),
        ("lamp-julia-1", "models/urban-elements/luminaria-avenida-simple.glb", 833.0, 686.0, -70, 1.0, "pilot_fundadores_la_julia"),
        ("lamp-julia-2", "models/urban-elements/luminaria-avenida-simple.glb", 854.0, 718.0, 110, 1.0, "pilot_fundadores_la_julia"),
        ("lamp-rebeca-1", "models/urban-elements/luminaria-avenida-simple.glb", 1518.0, 682.0, 0, 1.0, "eastern_extension_la_rebeca"),
        ("lamp-rebeca-2", "models/urban-elements/luminaria-avenida-simple.glb", 1536.0, 692.0, 180, 1.0, "eastern_extension_la_rebeca"),
        ("shelter-circ-1", "models/urban-elements/paradero-avenida-cubierto.glb", 612.0, 651.5, 4, 1.0, "pilot_fundadores_la_julia"),
        ("shelter-circ-2", "models/urban-elements/paradero-avenida-cubierto.glb", 788.0, 669.5, 182, 1.0, "pilot_fundadores_la_julia"),
        ("bikerack-fundadores", "models/urban-elements/cicloparqueadero-modular.glb", 548.0, 654.0, 12, 1.0, "pilot_fundadores_la_julia"),
        ("bikerack-julia", "models/urban-elements/cicloparqueadero-modular.glb", 841.0, 681.5, -25, 1.0, "pilot_fundadores_la_julia"),
        ("recycle-fundadores", "models/urban-elements/punto-ecologico-reciclaje.glb", 560.0, 667.0, 0, 1.0, "pilot_fundadores_la_julia"),
        ("recycle-julia", "models/urban-elements/punto-ecologico-reciclaje.glb", 856.0, 706.0, 90, 1.0, "pilot_fundadores_la_julia"),
        ("planter-capitol-1", "models/urban-elements/jardinera-anden-compacta.glb", 662.0, 647.5, 0, 1.0, "pilot_fundadores_la_julia"),
        ("planter-capitol-2", "models/urban-elements/jardinera-anden-compacta.glb", 674.0, 647.5, 0, 1.0, "pilot_fundadores_la_julia"),
        ("rail-fundadores-1", "models/urban-elements/baranda-peatonal-avenida.glb", 554.0, 651.2, -12, 1.0, "pilot_fundadores_la_julia"),
        ("signal-fundadores", "models/urban-elements/semaforo-avenida-mensula.glb", 541.5, 646.5, 8, 1.0, "pilot_fundadores_la_julia"),
        ("ped-signal-julia", "models/urban-elements/semaforo-peatonal-cruce.glb", 826.5, 670.5, 165, 1.0, "pilot_fundadores_la_julia"),
    ]
    for fid, glb, fx, fz, rot, sc, sec in avenue_furniture:
        items.append({
            "id": fid,
            "role": "avenue_furniture",
            "glbPath": glb,
            "worldPosition": {"x": fx, "z": fz},
            "rotationDeg": rot,
            "scale": sc,
            "sector": sec,
        })

    return items


def main() -> None:
    os.makedirs(PUBLIC_DIR, exist_ok=True)
    os.makedirs(BLEND_DIR, exist_ok=True)
    os.makedirs(STUDIO_TMP_DIR, exist_ok=True)

    export_materials_library_json(os.path.join(PUBLIC_DIR, "materials-library.json"))

    specs = [
        {
            "id": "parque-fundadores-prometeo",
            "displayName": "Parque Fundadores / Monumento a los Fundadores ('El Prometeo')",
            "kind": "public_space",
            "osmRef": "area_osm_w554568378 + node_5286390413",
            "areaId": "area_osm_w554568378",
            "sector": "pilot_fundadores_la_julia",
            "integrationStatus": "active_pilot_corridor",
            "worldPosition": {"x": FUNDADORES_ANCHOR[0], "z": FUNDADORES_ANCHOR[1]},
            "monumentPosition": {"x": PROMETEO_XZ[0], "z": PROMETEO_XZ[1]},
            "lowerTerraceM": FUNDADORES_LOWER_M,
            "rotationDeg": 0,
            "builder": build_parque_fundadores,
            "studioCam": {"yaw": -38.0, "pitch": 24.0, "lens": 38.0},
            "verifiedTraits": [
                "Poligono OSM exacto area_osm_w554568378 (490.5 m2) en entrada occidental de Circunvalar",
                "Zocalo de contencion y terraza escalonada adaptada a pendiente W->E (+0.73..+6.77 m)",
                "Monumento a los Fundadores ('El Prometeo', Rodrigo Arenas Betancourt, 1965) en nodo OSM 5286390413",
                "Arco parabolico en concreto arquitectonico y figura en bronce patinado alzando la llama",
            ],
        },
        {
            "id": "parque-la-julia",
            "displayName": "Parque La Julia y Escultura 'La Julia'",
            "kind": "public_space",
            "osmRef": "area_osm_w975803778 + node_10287815153",
            "areaId": "area_osm_w975803778",
            "sector": "pilot_fundadores_la_julia",
            "integrationStatus": "active_pilot_corridor",
            "worldPosition": {"x": LA_JULIA_ANCHOR[0], "z": LA_JULIA_ANCHOR[1]},
            "monumentPosition": {"x": LA_JULIA_MONUMENT_XZ[0], "z": LA_JULIA_MONUMENT_XZ[1]},
            "preservedInternalBuilding": {"id": "bld_osm_w1125011355", "x": HELADA_WORLD_XZ[0], "z": HELADA_WORLD_XZ[1]},
            "lowerTerraceM": LA_JULIA_LOWER_M,
            "rotationDeg": 0,
            "builder": build_parque_la_julia,
            "studioCam": {"yaw": -46.0, "pitch": 26.0, "lens": 36.0},
            "verifiedTraits": [
                "Poligono OSM exacto de 18 vertices area_osm_w975803778 (1,462.6 m2)",
                "Tres terrazas longitudinales con escalinatas absorbiendo +4.8 m de pendiente N->S",
                "Plataforma pavimentada despejada respetando el quiosco existente bld_osm_w1125011355 (Helada)",
                "Escultura 'La Julia' (Jhon Castles, 2019) en proa norte: tripode retorcido en acero oxidado original",
            ],
        },
        {
            "id": "edificio-capitol-circunvalar",
            "displayName": "Edificio Capitol · Frente Comercial y Residencial Circunvalar",
            "kind": "building_landmark",
            "osmRef": "bld_osm_w806198864",
            "buildingId": "bld_osm_w806198864",
            "sector": "pilot_fundadores_la_julia",
            "integrationStatus": "active_pilot_corridor",
            "worldPosition": {"x": CAPITOL_XZ[0], "z": CAPITOL_XZ[1]},
            "lowerTerraceM": 0.0,
            "rotationDeg": CAPITOL_ROT_DEG,
            "landmarkModelSpec": {
                "referenceWidth": 18.57,
                "referenceDepth": 21.63,
                "referenceHeight": 24.0,
                "rotationDeg": CAPITOL_ROT_DEG,
                "offset": {"x": 0, "z": 0},
            },
            "builder": build_edificio_capitol,
            "studioCam": {"yaw": -32.0, "pitch": 20.0, "lens": 40.0},
            "verifiedTraits": [
                "8 niveles verificados en OSM (24.0 m) sobre bld_osm_w806198864 frente a Av. Circunvalar",
                "Basamento gastronomico de doble altura con porticos, vitrinas iluminadas, pergola y toldos",
                "Torre en ladrillo a la vista, losas blancas continuas, balcones de vidrio templado y quiebrasoles",
            ],
        },
        {
            "id": "parque-la-rebeca",
            "displayName": "Parque La Rebeca y Fuente Ornamental",
            "kind": "public_space",
            "osmRef": "area_osm_r7747943 + node_5351777001",
            "areaId": "area_osm_r7747943",
            "sector": "eastern_extension_la_rebeca",
            "integrationStatus": "ready_for_eastern_extension",
            "worldPosition": {"x": LA_REBECA_ANCHOR[0], "z": LA_REBECA_ANCHOR[1]},
            "monumentPosition": {"x": LA_REBECA_CENTROID[0], "z": LA_REBECA_CENTROID[1]},
            "lowerTerraceM": LA_REBECA_LOWER_M,
            "rotationDeg": 0,
            "builder": build_parque_la_rebeca,
            "studioCam": {"yaw": -36.0, "pitch": 26.0, "lens": 38.0},
            "verifiedTraits": [
                "Poligono OSM existente area_osm_r7747943 (1,966.5 m2) en confluencia Calle 3 x Cra 13",
                "Fuente circular escalonada con lamina de agua y escultura 'La Rebeca' (Leonidas Mendez Vera)",
                "Senderos radiales en adoquin, rampas accesibles y bancas curvas con retiro vial de 1.2 m",
                "Preparado fuera del tramo piloto actual para la integracion de Circunvalar oriental",
            ],
        },
    ]

    landmarks_manifest = []
    studio_renders = []

    for sp in specs:
        col = reset_metric_scene()
        root = sp["builder"](col)
        glb_rel = f"models/zones/circunvalar/{sp['id']}.glb"
        blend_rel = f"art/zones/circunvalar/blend/{sp['id']}.blend"
        glb_abs = os.path.join(REPO_ROOT, "public", glb_rel)
        blend_abs = os.path.join(REPO_ROOT, blend_rel)

        stats = export_glb_and_blend(root, glb_abs, blend_abs, TEXTURES_ROOT)
        studio_col = setup_architecture_studio()
        studio_png = os.path.join(STUDIO_TMP_DIR, f"{sp['id']}.png")
        render_framed_turntable(
            studio_col,
            [root],
            studio_png,
            yaw_deg=sp["studioCam"]["yaw"],
            pitch_deg=sp["studioCam"]["pitch"],
            lens=sp["studioCam"]["lens"],
        )
        studio_renders.append({"id": sp["id"], "png": studio_png, "stats": stats})

        entry = {
            "id": sp["id"],
            "displayName": sp["displayName"],
            "kind": sp["kind"],
            "osmRef": sp["osmRef"],
            "sector": sp["sector"],
            "integrationStatus": sp["integrationStatus"],
            "glbPath": glb_rel,
            "blendPath": blend_rel,
            "worldPosition": sp["worldPosition"],
            "lowerTerraceM": sp["lowerTerraceM"],
            "rotationDeg": sp["rotationDeg"],
            "verifiedTraits": sp["verifiedTraits"],
            **stats,
        }
        if "areaId" in sp:
            entry["areaId"] = sp["areaId"]
        if "buildingId" in sp:
            entry["buildingId"] = sp["buildingId"]
        if "landmarkModelSpec" in sp:
            entry["landmarkModelSpec"] = sp["landmarkModelSpec"]
        if "monumentPosition" in sp:
            entry["monumentPosition"] = sp["monumentPosition"]
        if "preservedInternalBuilding" in sp:
            entry["preservedInternalBuilding"] = sp["preservedInternalBuilding"]
        landmarks_manifest.append(entry)
        print(
            f"[OK] {sp['id']}: {stats['triangleCount']} tris, "
            f"{stats['sizeBytes']} bytes, dims={stats['dimensionsGltf']}"
        )

    circ_data = _load_circunvalar_json()
    reused_elements = _build_reused_urban_elements(circ_data)

    manifest = {
        "schemaVersion": "1.0",
        "zoneId": "avenida-circunvalar",
        "label": "Avenida Circunvalar · Identidad Urbana (Pereira 2050)",
        "baseCommit": "e4d928d",
        "coordinateContract": {
            "units": "m",
            "upAxis": "+Y",
            "frontAxis": "+Z",
            "pivot": "centered X/Z at 0.000 m, min.y = 0.000 m",
            "materialConvention": "Kind_RRGGBB (compatible with src/scene/materials/surfaceMaterials.ts)",
            "gltfExtensionsRequired": [],
        },
        "landmarks": landmarks_manifest,
        "reusedUrbanElements": reused_elements,
        "deferredIntegration": [
            {
                "id": "parque-arboleda",
                "displayName": "Centro Comercial Parque Arboleda",
                "osmRef": "bld_osm_w131705685",
                "wgs84": {"lat": 4.80749, "lon": -75.68381},
                "worldPosition": {"x": 1199.29, "z": 759.96},
                "terrainElevationM": 18.30,
                "footprintBoundingBoxM": {"width": 96.25, "depth": 163.84, "areaM2": 10302.0},
                "osmLevels": 5,
                "osmHeightM": 15.0,
                "reasonDeferred": "Ubicado ~350 m al este de La Julia, fuera del tramo piloto actual Fundadores-La Julia (X 537..875 m).",
                "integrationContract": "Conectar cuando se extienda el corredor Circunvalar hacia Arboleda-Pinares modelando basamento escalonado en ladera, cubierta de luz natural y torre de oficinas.",
            },
            {
                "id": "parque-popular-modelo",
                "displayName": "Parque Popular Modelo",
                "osmRef": "area_osm_r7747935",
                "wgs84": {"lat": 4.80879, "lon": -75.68151},
                "worldPosition": {"x": 1454.33, "z": 614.93},
                "terrainElevationM": 42.75,
                "areaM2": 1512.6,
                "reasonDeferred": "Ubicado en el extremo oriental junto a Parque La Rebeca, fuera del tramo piloto actual.",
                "integrationContract": "Conectar junto con Parque La Rebeca al habilitar la zona oriental de Avenida Circunvalar.",
            },
        ],
    }

    manifest_path = os.path.join(PUBLIC_DIR, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, indent=2, ensure_ascii=False)
        fh.write("\n")

    print(f"[DONE] Wrote {manifest_path} with {len(landmarks_manifest)} landmarks and {len(reused_elements)} reused urban instances.")


if __name__ == "__main__":
    main()
