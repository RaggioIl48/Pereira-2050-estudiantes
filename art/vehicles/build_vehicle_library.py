"""End-to-end deterministic builder for the Pereira 2050 Urban Vehicle Library.

Run from the worktree root using Blender 5.2.2 LTS:
  blender --background --factory-startup --python-exit-code 1 --python art/vehicles/build_vehicle_library.py

Produces:
- Source PNG textures in `art/vehicles/textures/`
- Clean `.blend` sources in `art/vehicles/blend/`
- Core glTF 2.0 `.glb` files and `manifest.json` / `materials-library.json` in `public/models/vehicles/`
- Calibrated EEVEE QA captures in `docs/evidence/G1/VEHICLES-LIB-1/`
"""

from __future__ import annotations

import hashlib
import json
import os
import struct
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

from materials import ensure_all_vehicle_materials, write_materials_manifest  # noqa: E402
from studio_render import render_individual_vehicle_views, render_lineup_and_steering_views  # noqa: E402
from textures import generate_all_textures  # noqa: E402
from vehicles import (  # noqa: E402
    VehicleBuildResult,
    build_buseta_urbana,
    build_compacto_urbano,
    build_motocicleta_urbana,
    build_taxi_urbano,
)

TEX_DIR = os.path.join(HERE, "textures")
BLEND_DIR = os.path.join(HERE, "blend")
PUBLIC_DIR = os.path.join(ROOT, "public", "models", "vehicles")
EVIDENCE_DIR = os.path.join(ROOT, "docs", "evidence", "G1", "VEHICLES-LIB-1")


def _reset_metric_scene() -> bpy.types.Collection:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    return scene.collection


def _select_hierarchy(root: bpy.types.Object) -> None:
    bpy.ops.object.select_all(action="DESELECT")
    stack = [root]
    while stack:
        obj = stack.pop()
        obj.select_set(True)
        stack.extend(obj.children)
    bpy.context.view_layer.objects.active = root


def _read_glb_stats(glb_path: str) -> dict:
    with open(glb_path, "rb") as f:
        data = f.read()
    sha256 = hashlib.sha256(data).hexdigest()
    json_len = struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20 : 20 + json_len].decode("utf-8"))
    nodes = [n.get("name", "") for n in doc.get("nodes", [])]
    materials = [m.get("name", "") for m in doc.get("materials", [])]
    images = len(doc.get("images", []))
    extensions_used = doc.get("extensionsUsed", [])
    extensions_required = doc.get("extensionsRequired", [])
    return {
        "sha256": sha256,
        "sizeBytes": len(data),
        "nodes": nodes,
        "nodeCount": len(nodes),
        "materials": materials,
        "embeddedImages": images,
        "extensionsUsed": extensions_used,
        "extensionsRequired": extensions_required,
    }


def _build_materials_blend() -> None:
    root_col = _reset_metric_scene()
    mats = ensure_all_vehicle_materials(TEX_DIR)
    # Create clean material preview swatches on a single helper object excluded from runtime GLBs
    import bmesh

    bm = bmesh.new()
    for idx, (mat_name, mat) in enumerate(mats.items()):
        sub = bmesh.new()
        bmesh.ops.create_cube(sub, size=0.45)
        ox = (idx % 6) * 0.65
        oy = (idx // 6) * 0.65
        for v in sub.verts:
            v.co.x += ox
            v.co.y += oy
            v.co.z += 0.225
        vmap = {v: bm.verts.new(v.co) for v in sub.verts}
        for f in sub.faces:
            nf = bm.faces.new([vmap[v] for v in f.verts])
            nf.material_index = idx
        sub.free()

    mesh = bpy.data.meshes.new("VehicleMaterialSwatchesMesh")
    bm.to_mesh(mesh)
    bm.free()
    for mat in mats.values():
        mesh.materials.append(mat)
    obj = bpy.data.objects.new("VehicleMaterialSwatches", mesh)
    root_col.objects.link(obj)
    bpy.ops.file.pack_all()
    os.makedirs(BLEND_DIR, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLEND_DIR, "pereira_vehicle_materials.blend"))


def _build_and_export_vehicle(builder_fn) -> dict:
    root_col = _reset_metric_scene()
    mats = ensure_all_vehicle_materials(TEX_DIR)
    col = bpy.data.collections.new("VehicleAsset")
    root_col.children.link(col)

    res: VehicleBuildResult = builder_fn(col, mats)

    # Save pristine .blend source with packed PBR images before adding studio elements
    bpy.ops.file.pack_all()
    os.makedirs(BLEND_DIR, exist_ok=True)
    blend_rel = f"art/vehicles/blend/{res.slug}.blend"
    blend_abs = os.path.join(BLEND_DIR, f"{res.slug}.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_abs)

    # Export strictly selected vehicle hierarchy to GLB 2.0 (Y-up, +Z forward, no Draco)
    os.makedirs(PUBLIC_DIR, exist_ok=True)
    glb_rel = f"models/vehicles/{res.slug}.glb"
    glb_abs = os.path.join(PUBLIC_DIR, f"{res.slug}.glb")
    _select_hierarchy(res.root)
    bpy.ops.export_scene.gltf(
        filepath=glb_abs,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_texcoords=True,
        export_normals=True,
        export_tangents=False,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_extras=True,
        export_animations=False,
        export_draco_mesh_compression_enable=False,
    )

    glb_stats = _read_glb_stats(glb_abs)

    # Render individual studio views after GLB export
    renders = render_individual_vehicle_views(res.root, res.slug, EVIDENCE_DIR)

    return {
        "id": res.slug,
        "displayName": res.display_name,
        "category": res.category,
        "glbPath": glb_rel,
        "blendPath": blend_rel,
        "forwardAxis": "+Z",
        "upAxis": "+Y",
        "driverSideAxis": "+X",
        "sidewalkSideAxis": "-X",
        "pivot": {
            "type": "ground_center",
            "minY": 0.0,
            "description": "Centered in X/Z on tire ground contact plane Y=0.000m",
        },
        "dimensionsM": {
            "width": res.dimensions_gltf[0],
            "height": res.dimensions_gltf[1],
            "length": res.dimensions_gltf[2],
        },
        "wheelRadiusM": {
            "front": res.wheel_radius_front,
            "rear": res.wheel_radius_rear,
        },
        "triangleCount": res.triangle_count,
        "vertexCount": res.vertex_count,
        "sizeBytes": glb_stats["sizeBytes"],
        "sha256": glb_stats["sha256"],
        "nodeCount": glb_stats["nodeCount"],
        "nodes": glb_stats["nodes"],
        "materials": glb_stats["materials"],
        "embeddedImages": glb_stats["embeddedImages"],
        "extensionsUsed": glb_stats["extensionsUsed"],
        "extensionsRequired": glb_stats["extensionsRequired"],
        "animationHierarchy": res.animation_hierarchy,
        "renders": [os.path.relpath(p, ROOT).replace("\\", "/") for p in renders.values()],
        "notes": res.notes,
    }


def _build_lineup_and_renders() -> dict[str, str]:
    root_col = _reset_metric_scene()
    mats = ensure_all_vehicle_materials(TEX_DIR)
    col = bpy.data.collections.new("VehicleLineup")
    root_col.children.link(col)

    moto = build_motocicleta_urbana(col, mats)
    taxi = build_taxi_urbano(col, mats)
    compacto = build_compacto_urbano(col, mats)
    buseta = build_buseta_urbana(col, mats)

    placements = [
        (moto.root, -3.5),
        (taxi.root, -1.4),
        (compacto.root, 1.2),
        (buseta.root, 4.3),
    ]
    for root, ox in placements:
        root.location = (ox, 0.0, 0.0)

    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLEND_DIR, "pereira_vehicles_lineup.blend"))

    renders = render_lineup_and_steering_views(placements, EVIDENCE_DIR)
    return {k: os.path.relpath(v, ROOT).replace("\\", "/") for k, v in renders.items()}


def main() -> None:
    os.makedirs(TEX_DIR, exist_ok=True)
    os.makedirs(BLEND_DIR, exist_ok=True)
    os.makedirs(PUBLIC_DIR, exist_ok=True)
    os.makedirs(EVIDENCE_DIR, exist_ok=True)

    tex_paths = generate_all_textures(TEX_DIR)
    write_materials_manifest(os.path.join(PUBLIC_DIR, "materials-library.json"))
    _build_materials_blend()

    builders = [
        build_taxi_urbano,
        build_buseta_urbana,
        build_compacto_urbano,
        build_motocicleta_urbana,
    ]
    vehicle_entries = [_build_and_export_vehicle(fn) for fn in builders]
    lineup_renders = _build_lineup_and_renders()

    manifest = {
        "schemaVersion": "1.0.0",
        "project": "Pereira 2050 — Biblioteca de Vehículos Urbanos",
        "authoringEnvironment": {
            "tool": f"Blender {bpy.app.version_string}",
            "mode": "headless bpy pipeline (Blender MCP server was not active in session)",
        },
        "conventions": {
            "units": "meters",
            "forwardAxis": "+Z",
            "upAxis": "+Y",
            "rightSidewalkAxis": "-X",
            "leftDriverAxis": "+X",
            "pivot": "ground_center (minY = 0.000m)",
            "materialContract": "Kind_RRGGBB (compatible with surfaceMaterials.ts and standalone GLTFLoader)",
            "compression": "none (no Draco, Meshopt, or KTX2)",
            "orientationNote": (
                "Matches VEHICLE_FORWARD_AXIS (+Z) in src/scene/geometry/vehicleGeometry.ts. "
                "Legacy static props/street-props.glb and bolivar-desnudo.glb use +X."
            ),
        },
        "textures": sorted(
            os.path.relpath(p, ROOT).replace("\\", "/") for p in tex_paths.values()
        ),
        "materialsLibrary": "models/vehicles/materials-library.json",
        "lineupBlend": "art/vehicles/blend/pereira_vehicles_lineup.blend",
        "lineupRenders": lineup_renders,
        "vehicles": vehicle_entries,
    }

    manifest_path = os.path.join(PUBLIC_DIR, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)
        f.write("\n")

    print("VEHICLES_BUILT " + json.dumps([
        {
            "id": v["id"],
            "tris": v["triangleCount"],
            "bytes": v["sizeBytes"],
            "dimsM": v["dimensionsM"],
            "extUsed": v["extensionsUsed"],
            "extReq": v["extensionsRequired"],
        }
        for v in vehicle_entries
    ]))


if __name__ == "__main__":
    main()
