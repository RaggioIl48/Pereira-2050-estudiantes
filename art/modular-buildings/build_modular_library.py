"""Single-process Blender CLI generator for the Pereira 2050 Modular Building Library.

Run from the repository (or worktree) root:
  "C:\\Program Files\\Blender Foundation\\Blender 5.2\\blender.exe" --background --factory-startup --python-exit-code 1 --python art/modular-buildings/build_modular_library.py
"""

from __future__ import annotations

import hashlib
import json
import os
import struct
import sys
from dataclasses import asdict
from typing import Any

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

from components import build_components_kit_blend_and_glb  # noqa: E402
from families import (  # noqa: E402
    ARCHITECTURAL_FAMILIES,
    EXAMPLE_BUILDINGS,
    apply_variant_to_object,
    build_preset_object,
)
from material_library import build_materials_blend, export_materials_library_json  # noqa: E402
from studio_render import (  # noqa: E402
    render_building_views,
    render_components_showcase,
    render_lineup_comparison,
)

BLEND_DIR = os.path.join(HERE, "blend")
PUBLIC_DIR = os.path.join(ROOT, "public", "models", "modular-buildings")
TEXTURES_ROOT = os.path.join(ROOT, "public", "textures")
EVIDENCE_DIR = os.path.join(ROOT, "docs", "evidence", "G1", "MODULAR-BUILDINGS-1")
DOMAIN_CATALOG_DATA = os.path.join(ROOT, "src", "domain", "world", "modularAssetCatalog.data.json")
PUBLIC_CATALOG_JSON = os.path.join(PUBLIC_DIR, "catalog.json")


def _sha256_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        while chunk := fh.read(65536):
            h.update(chunk)
    return h.hexdigest()


def inspect_glb_metrics(glb_path: str) -> dict[str, Any]:
    """Read exact triangle count, vertex count, materials and Y-up bounds from binary GLB."""
    with open(glb_path, "rb") as fh:
        data = fh.read()
    magic, version, total_len = struct.unpack_from("<4sII", data, 0)
    if magic != b"glTF" or version != 2 or total_len != len(data):
        raise RuntimeError(f"Invalid GLB header in {glb_path}")
    json_len, chunk_type = struct.unpack_from("<I4s", data, 12)
    if chunk_type != b"JSON":
        raise RuntimeError(f"Missing JSON chunk in {glb_path}")
    doc = json.loads(data[20 : 20 + json_len].decode("utf-8"))

    accessors = doc.get("accessors", [])
    total_tris = 0
    total_verts = 0
    gmin = [float("inf"), float("inf"), float("inf")]
    gmax = [float("-inf"), float("-inf"), float("-inf")]

    # Account for node translation/scale if present (top-level nodes)
    nodes = doc.get("nodes", [])
    meshes = doc.get("meshes", [])
    for node in nodes:
        if "mesh" not in node:
            continue
        tx, ty, tz = node.get("translation", [0.0, 0.0, 0.0])
        sx, sy, sz = node.get("scale", [1.0, 1.0, 1.0])
        mesh = meshes[node["mesh"]]
        for prim in mesh.get("primitives", []):
            pos_idx = prim["attributes"]["POSITION"]
            pos_acc = accessors[pos_idx]
            total_verts += int(pos_acc["count"])
            if "indices" in prim:
                total_tris += int(accessors[prim["indices"]]["count"]) // 3
            else:
                total_tris += int(pos_acc["count"]) // 3
            pmin = pos_acc.get("min", [0.0, 0.0, 0.0])
            pmax = pos_acc.get("max", [0.0, 0.0, 0.0])
            for k, (tr, sc) in enumerate(((tx, sx), (ty, sy), (tz, sz))):
                a = pmin[k] * sc + tr
                b = pmax[k] * sc + tr
                gmin[k] = min(gmin[k], a, b)
                gmax[k] = max(gmax[k], a, b)

    mat_names = [m.get("name", "") for m in doc.get("materials", [])]
    return {
        "fileSizeBytes": len(data),
        "sha256": _sha256_file(glb_path),
        "triangleCount": total_tris,
        "vertexCount": total_verts,
        "nodeCount": len(nodes),
        "materialCount": len(mat_names),
        "materialsUsed": mat_names,
        "embeddedImages": len(doc.get("images", [])),
        "extensionsRequired": doc.get("extensionsRequired", []),
        "bboxMin": [round(v, 4) for v in gmin],
        "bboxMax": [round(v, 4) for v in gmax],
        "dimensions": {
            "width": round(gmax[0] - gmin[0], 3),
            "height": round(gmax[1] - gmin[1], 3),
            "depth": round(gmax[2] - gmin[2], 3),
        },
    }


def _export_object_glb(obj: bpy.types.Object, glb_path: str) -> None:
    os.makedirs(os.path.dirname(glb_path), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_extras=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="NONE",
        export_draco_mesh_compression_enable=False,
        export_animations=False,
    )


VARIANT_PREVIEW_INDEX = {
    "mod_vivienda_ladrillo_3p": 2,
    "mod_comercial_locales_3p": 1,
    "mod_concreto_moderno_5p": 2,
}


def main() -> None:
    if hasattr(bpy.context.preferences.filepaths, "file_preview_type"):
        bpy.context.preferences.filepaths.file_preview_type = "NONE"
    os.makedirs(BLEND_DIR, exist_ok=True)
    os.makedirs(PUBLIC_DIR, exist_ok=True)
    os.makedirs(EVIDENCE_DIR, exist_ok=True)

    # 1. Materials library JSON & .blend
    mat_json_path = os.path.join(PUBLIC_DIR, "materials-library.json")
    mat_blend_path = os.path.join(BLEND_DIR, "pereira_materials.blend")
    export_materials_library_json(mat_json_path)
    build_materials_blend(mat_blend_path, TEXTURES_ROOT)
    print(f"[MODULAR] Materials library exported -> {mat_json_path}")

    # 2. Reusable modular components kit .blend, .glb, and showcase render
    kit_blend_path = os.path.join(BLEND_DIR, "pereira_modular_kit.blend")
    kit_glb_path = os.path.join(PUBLIC_DIR, "components-kit.glb")
    kit_info = build_components_kit_blend_and_glb(kit_blend_path, kit_glb_path)
    kit_metrics = inspect_glb_metrics(kit_glb_path)
    comp_objs = [o for o in bpy.data.objects if o.name.startswith("comp_")]
    showcase_png = render_components_showcase(
        comp_objs,
        os.path.join(EVIDENCE_DIR, "componentes-kit-showcase.png"),
        TEXTURES_ROOT,
    )
    print(f"[MODULAR] Components kit exported ({kit_metrics['triangleCount']} tris, {kit_metrics['fileSizeBytes']} B) -> {showcase_png}")

    # 3. Three example modular buildings (.blend source, optimized .glb, binary metrics, studio PNGs)
    asset_entries: list[dict[str, Any]] = []
    for preset in EXAMPLE_BUILDINGS:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        scene = bpy.context.scene
        scene.unit_settings.system = "METRIC"
        scene.unit_settings.scale_length = 1.0

        obj, _ = build_preset_object(preset)

        blend_path = os.path.join(BLEND_DIR, f"{preset.slug}.blend")
        bpy.ops.wm.save_as_mainfile(filepath=blend_path)

        glb_path = os.path.join(PUBLIC_DIR, f"{preset.slug}.glb")
        _export_object_glb(obj, glb_path)
        metrics = inspect_glb_metrics(glb_path)

        v_idx = VARIANT_PREVIEW_INDEX.get(preset.id, 1)
        variant_for_render = preset.variants[v_idx] if len(preset.variants) > v_idx else None
        renders = render_building_views(
            obj,
            preset.slug,
            metrics["dimensions"]["width"],
            metrics["dimensions"]["depth"],
            metrics["dimensions"]["height"],
            EVIDENCE_DIR,
            TEXTURES_ROOT,
            variant_overrides=variant_for_render.material_overrides if variant_for_render else None,
            apply_variant_fn=apply_variant_to_object,
        )

        entry = {
            "id": preset.id,
            "slug": preset.slug,
            "name": preset.name,
            "family": preset.family,
            "compatibleBuildingTypes": list(preset.compatible_building_types),
            "description": preset.description,
            "dimensions": {
                "width": metrics["dimensions"]["width"],
                "depth": metrics["dimensions"]["depth"],
                "height": metrics["dimensions"]["height"],
                "nominalFootprintWidth": preset.width_m,
                "nominalFootprintDepth": preset.depth_m,
                "floors": preset.floors,
                "units": "m",
                "footprintType": "rectangular",
                "pivot": "base-center",
                "frontAxis": "+Z",
            },
            "editableMaterials": [
                {
                    "slot": slot.slot,
                    "label": slot.label,
                    "defaultMaterial": slot.default_material,
                    "allowedMaterials": list(slot.allowed_materials),
                }
                for slot in preset.editable_slots
            ],
            "variants": [
                {
                    "id": v.id,
                    "name": v.name,
                    "description": v.description,
                    "materialOverrides": dict(v.material_overrides),
                }
                for v in preset.variants
            ],
            "file": {
                "glbPath": f"models/modular-buildings/{preset.slug}.glb",
                "blendPath": f"art/modular-buildings/blend/{preset.slug}.blend",
                "sha256": metrics["sha256"],
            },
            "sizeBytes": metrics["fileSizeBytes"],
            "triangleCount": metrics["triangleCount"],
            "vertexCount": metrics["vertexCount"],
            "materialCount": metrics["materialCount"],
            "materialsUsed": metrics["materialsUsed"],
            "origin": {
                "author": "Pereira 2050 — Gemini 4 Argon (Blender 5.2 LTS procedural)",
                "methodology": "Modular facade component assembly (meshkit.py + components.py)",
                "sourceScript": "art/modular-buildings/families.py",
                "license": "Original project asset (Pereira 2050); runtime PBR maps Poly Haven CC0 1.0",
                "geoAccuracy": "Context typology prototype (not parcel-specific survey)",
            },
            "renders": {k: os.path.relpath(v, ROOT).replace("\\", "/") for k, v in renders.items()},
        }
        asset_entries.append(entry)
        print(
            f"[MODULAR] Building {preset.id}: {metrics['triangleCount']} tris, "
            f"{metrics['fileSizeBytes']} B, bbox={metrics['dimensions']}"
        )

    # 4. Comparable side-by-side lineup renders (default vs variant)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0

    lineup_objs = [build_preset_object(preset)[0] for preset in EXAMPLE_BUILDINGS]
    offsets_x = [-18.0, -1.0, 19.0]
    render_lineup_comparison(
        lineup_objs,
        offsets_x,
        os.path.join(EVIDENCE_DIR, "lineup-3-edificios-default.png"),
        TEXTURES_ROOT,
    )
    for preset, obj in zip(EXAMPLE_BUILDINGS, lineup_objs):
        v_idx = VARIANT_PREVIEW_INDEX.get(preset.id, 1)
        if len(preset.variants) > v_idx:
            apply_variant_to_object(obj, preset.variants[v_idx].material_overrides)
    render_lineup_comparison(
        lineup_objs,
        offsets_x,
        os.path.join(EVIDENCE_DIR, "lineup-3-edificios-variantes.png"),
        TEXTURES_ROOT,
    )

    # 5. Authoritative Asset Catalog Manifest (synced identically to public/ and src/domain/)
    catalog = {
        "schemaVersion": "1.0.0",
        "project": "Pereira 2050",
        "generatedWith": f"Blender {bpy.app.version_string}",
        "threeJsCompatibility": {
            "threeVersion": "0.160.0",
            "loader": "GLTFLoader",
            "compression": "none",
            "embeddedImages": 0,
            "materialConvention": "Kind_RRGGBB",
            "maxModelBytes": 10485760,
        },
        "families": [
            {
                "id": fam.id,
                "name": fam.name,
                "description": fam.description,
                "compatibleBuildingTypes": list(fam.compatible_building_types),
                "floorsRange": list(fam.floors_range),
                "heightRangeM": list(fam.height_range_m),
                "typicalFootprintM": fam.typical_footprint_m,
                "variationAxes": list(fam.variation_axes),
                "status": fam.status,
            }
            for fam in ARCHITECTURAL_FAMILIES
        ],
        "componentsKit": {
            "id": "mod_components_kit",
            "name": "Kit de Componentes Arquitectónicos Modulares",
            "glbPath": "models/modular-buildings/components-kit.glb",
            "blendPath": "art/modular-buildings/blend/pereira_modular_kit.blend",
            "sha256": kit_metrics["sha256"],
            "sizeBytes": kit_metrics["fileSizeBytes"],
            "triangleCount": kit_metrics["triangleCount"],
            "components": kit_info["components"],
            "geometryNodesGroup": kit_info["geometryNodesGroup"],
        },
        "materialLibraryPath": "models/modular-buildings/materials-library.json",
        "assets": asset_entries,
    }

    for target in (PUBLIC_CATALOG_JSON, DOMAIN_CATALOG_DATA):
        os.makedirs(os.path.dirname(target), exist_ok=True)
        with open(target, "w", encoding="utf-8") as fh:
            json.dump(catalog, fh, indent=2, ensure_ascii=False)
            fh.write("\n")

    print("[MODULAR] Catalog written to:")
    print(f"  - {PUBLIC_CATALOG_JSON}")
    print(f"  - {DOMAIN_CATALOG_DATA}")


if __name__ == "__main__":
    main()
