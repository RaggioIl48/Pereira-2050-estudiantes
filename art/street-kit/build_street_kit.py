"""Deterministic Blender 5.2 builder for Pereira 2050 Street Visual Kit.

Run sequentially inside the worktree root:
  blender --background --factory-startup --python-exit-code 1 --python art/street-kit/build_street_kit.py -- --step materials
  blender --background --factory-startup --python-exit-code 1 --python art/street-kit/build_street_kit.py -- --step elements
  blender --background --factory-startup --python-exit-code 1 --python art/street-kit/build_street_kit.py -- --step lineup
  blender --background --factory-startup --python-exit-code 1 --python art/street-kit/build_street_kit.py -- --step demo
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import struct
import sys

import bmesh
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

from elements import ALL_ELEMENT_BUILDERS  # noqa: E402
from geometry_utils import StreetAssetResult, measure_hierarchy_bounds  # noqa: E402
from materials import (  # noqa: E402
    PBR_BLENDER_SETS,
    ensure_all_pbr_surface_materials,
    ensure_all_street_materials,
    write_materials_manifest,
)
from studio_render import compute_framed_camera, render_camera, setup_street_studio  # noqa: E402

TEX_DIR = os.path.join(HERE, "textures")
BLEND_DIR = os.path.join(HERE, "blend")
PUBLIC_MODELS_DIR = os.path.join(ROOT, "public", "models", "street-kit")
PUBLIC_TEX_MANIFEST = os.path.join(ROOT, "public", "textures", "street-kit", "textures-manifest.json")
EVIDENCE_DIR = os.path.join(ROOT, "docs", "evidence", "G1", "STREET-KIT-1")
CATALOG_PATH = os.path.join(PUBLIC_MODELS_DIR, "catalog.json")


def _reset_metric_scene() -> bpy.types.Collection:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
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
    return {
        "sha256": sha256,
        "sizeBytes": len(data),
        "nodes": nodes,
        "nodeCount": len(nodes),
        "materials": materials,
        "embeddedImages": images,
        "extensionsUsed": doc.get("extensionsUsed", []),
        "extensionsRequired": doc.get("extensionsRequired", []),
    }


def build_materials_showcase() -> str:
    """Create 5 wide metric PBR swatch slabs, pack textures into .blend, and render QA sheet."""
    root_col = _reset_metric_scene()
    pbr_mats = ensure_all_pbr_surface_materials(TEX_DIR)
    col = bpy.data.collections.new("MaterialSwatches")
    root_col.children.link(col)

    swatch_objs: list[bpy.types.Object] = []
    # 5 slabs of 4.8 x 4.8 m spaced at 5.6 m along X so repeated metric tiling is clearly testable
    swatch_w = 4.8
    gap = 0.85
    total_w = len(PBR_BLENDER_SETS) * swatch_w + (len(PBR_BLENDER_SETS) - 1) * gap
    start_x = -total_w * 0.5 + swatch_w * 0.5

    for idx, (mat_name, set_id, tile_m, _, _) in enumerate(PBR_BLENDER_SETS):
        cx = start_x + idx * (swatch_w + gap)
        bm = bmesh.new()
        uv_layer = bm.loops.layers.uv.new("UVMap")
        bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts:
            v.co.x = v.co.x * swatch_w
            v.co.y = v.co.y * swatch_w
            v.co.z = (v.co.z + 0.5) * 0.14
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.02, segments=1, affect="EDGES")
        for f in bm.faces:
            for loop in f.loops:
                co = loop.vert.co
                # Metric UV coordinates in metres (matches planarUvs & ShaderNodeMapping 1/tile_m)
                loop[uv_layer].uv = (co.x + swatch_w * 0.5, co.y + swatch_w * 0.5)
        mesh = bpy.data.meshes.new(f"Swatch_{set_id}_mesh")
        bm.to_mesh(mesh)
        bm.free()
        mesh.materials.append(pbr_mats[mat_name])
        obj = bpy.data.objects.new(f"Swatch_{set_id}", mesh)
        obj.location = (cx, 0.0, 0.0)
        col.objects.link(obj)
        swatch_objs.append(obj)

    bpy.context.view_layer.update()
    bpy.ops.file.pack_all()
    os.makedirs(BLEND_DIR, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLEND_DIR, "pereira_street_materials.blend"))

    studio_col = setup_street_studio(ground_size=120.0, with_scale_bars=True, tick_y=-3.1, tick_span=14)
    out_abs = os.path.join(EVIDENCE_DIR, "01-materiales-pbr-muestrario.png")
    loc, target = compute_framed_camera(swatch_objs, yaw_deg=-12.0, pitch_deg=34.0, lens=42.0, fill_margin=1.12)
    render_camera(studio_col, out_abs, loc, target, lens=42.0)
    return os.path.relpath(out_abs, ROOT).replace("\\", "/")


def export_all_elements(render_rel: str) -> list[dict]:
    """Build each modular asset cleanly, save packed .blend, export Core GLB 2.0, collect metadata."""
    entries: list[dict] = []
    for builder_fn in ALL_ELEMENT_BUILDERS:
        root_col = _reset_metric_scene()
        mats = ensure_all_street_materials(TEX_DIR)
        col = bpy.data.collections.new("StreetElement")
        root_col.children.link(col)

        res: StreetAssetResult = builder_fn(col, mats)

        bpy.ops.file.pack_all()
        os.makedirs(BLEND_DIR, exist_ok=True)
        blend_rel = f"art/street-kit/blend/{res.slug}.blend"
        blend_abs = os.path.join(BLEND_DIR, f"{res.slug}.blend")
        bpy.ops.wm.save_as_mainfile(filepath=blend_abs)

        os.makedirs(PUBLIC_MODELS_DIR, exist_ok=True)
        glb_rel = f"models/street-kit/{res.slug}.glb"
        glb_abs = os.path.join(PUBLIC_MODELS_DIR, f"{res.slug}.glb")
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
        if glb_stats["extensionsUsed"] or glb_stats["extensionsRequired"]:
            raise RuntimeError(
                f"{res.slug}: glTF extensions emitted: used={glb_stats['extensionsUsed']} "
                f"req={glb_stats['extensionsRequired']}"
            )

        entries.append(
            {
                "id": res.slug,
                "displayName": res.display_name,
                "category": res.category,
                "glbPath": glb_rel,
                "blendPath": blend_rel,
                "forwardAxis": "+Z",
                "upAxis": "+Y",
                "pivot": {
                    "type": res.pivot_type,
                    "minY": 0.0,
                    "description": res.pivot_description,
                },
                "dimensionsM": {
                    "width": res.dimensions_gltf[0],
                    "height": res.dimensions_gltf[1],
                    "depth": res.dimensions_gltf[2],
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
                "render": render_rel,
                "notes": res.notes,
            }
        )
        print(
            f"  GLB_OK {res.slug:<30} | tris={res.triangle_count:>4} | "
            f"{glb_stats['sizeBytes']/1024:>5.1f} KB | dim={res.dimensions_gltf}"
        )
    return entries


def build_elements_lineup() -> str:
    """Create calibrated studio lineup `.blend` and render all 12 modular elements together."""
    root_col = _reset_metric_scene()
    mats = ensure_all_street_materials(TEX_DIR)
    col = bpy.data.collections.new("StreetKitLineup")
    root_col.children.link(col)

    results = [fn(col, mats) for fn in ALL_ELEMENT_BUILDERS]
    by_id = {r.slug: r.root for r in results}

    # Row 1 (rear, Y=+2.6 m): curbs & pedestrian ramps
    row1_ids = [
        "bordillo-recto-2m",
        "bordillo-recto-amarillo-2m",
        "bordillo-transicion-rebaje-1m",
        "bordillo-curvo-r4-45deg",
        "rampa-peatonal-cruce",
        "rampa-peatonal-esquina",
    ]
    # Row 2 (front, Y=-2.2 m): markings & drainage
    row2_ids = [
        "paso-cebra-modulo-3m",
        "linea-pare-modulo-3m",
        "flecha-carril-recta",
        "flecha-carril-giro",
        "tapa-alcantarilla-circular",
        "sumidero-rejilla-cuneta",
    ]

    def place_row(ids: list[str], y_pos: float, gap: float) -> None:
        widths: list[tuple[bpy.types.Object, float, float]] = []
        total_w = 0.0
        for eid in ids:
            obj = by_id[eid]
            mins, maxs = measure_hierarchy_bounds(obj)
            w = max(0.4, maxs.x - mins.x)
            widths.append((obj, mins.x, maxs.x))
            total_w += w
        total_w += gap * max(0, len(ids) - 1)
        cursor = -total_w * 0.5
        for obj, min_x, max_x in widths:
            w = max(0.4, max_x - min_x)
            cx_local = 0.5 * (min_x + max_x)
            obj.location = (cursor + w * 0.5 - cx_local, y_pos, 0.0)
            cursor += w + gap

    place_row(row1_ids, y_pos=2.8, gap=1.1)
    place_row(row2_ids, y_pos=-2.3, gap=1.2)
    bpy.context.view_layer.update()

    bpy.ops.file.pack_all()
    os.makedirs(BLEND_DIR, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLEND_DIR, "pereira_street_kit_lineup.blend"))

    studio_col = setup_street_studio(ground_size=140.0, with_scale_bars=True, tick_y=-5.6, tick_span=12)
    out_abs = os.path.join(EVIDENCE_DIR, "02-elementos-modulares-lineup.png")
    all_objs = list(by_id.values())
    loc, target = compute_framed_camera(all_objs, yaw_deg=-18.0, pitch_deg=32.0, lens=36.0, fill_margin=1.16)
    render_camera(studio_col, out_abs, loc, target, lens=36.0)
    return os.path.relpath(out_abs, ROOT).replace("\\", "/")


def write_catalog(entries: list[dict], lineup_render: str, swatches_render: str) -> None:
    tex_manifest = {}
    if os.path.exists(PUBLIC_TEX_MANIFEST):
        with open(PUBLIC_TEX_MANIFEST, "r", encoding="utf-8") as f:
            tex_manifest = json.load(f)

    catalog = {
        "schemaVersion": "1.0.0",
        "project": "Pereira 2050 — Kit Visual Modular de Calles",
        "authoringEnvironment": {
            "tool": f"Blender {bpy.app.version_string}",
            "mode": "headless bpy pipeline (Blender MCP server was not active in session)",
        },
        "conventions": {
            "units": "meters",
            "forwardAxis": "+Z",
            "upAxis": "+Y",
            "materialContract": "Kind_RRGGBB (compatible with surfaceMaterials.ts and standalone GLTFLoader)",
            "compression": "none (Core glTF 2.0, zero extensions)",
            "kerbHeightM": 0.15,
        },
        "applicationParameters": {
            "roadPlacementOffsetY": 0.008,
            "markingPolygonOffsetFactor": -3,
            "tilingScalesM": {
                "pereira_asphalt_urban": 6.0,
                "pereira_asphalt_aged": 8.0,
                "pereira_pavement_residential": 6.0,
                "pereira_sidewalk_concrete": 2.4,
                "pereira_curb_gutter": 2.0,
            },
            "recommendedInstancing": [
                "bordillo-recto-2m",
                "bordillo-recto-amarillo-2m",
                "bordillo-curvo-r4-45deg",
                "paso-cebra-modulo-3m",
                "sumidero-rejilla-cuneta",
                "tapa-alcantarilla-circular",
            ],
            "integrationNote": (
                "Preservar materiales que ya poseen .map al aplicar applySurfaceMaterials() para no "
                "sobrescribir las franjas podotáctiles ni el relieve de alcantarilla."
            ),
        },
        "texturesManifest": "textures/street-kit/textures-manifest.json",
        "pbrMaterialCount": len(tex_manifest.get("pbrSets", [])),
        "decalCount": len(tex_manifest.get("decals", [])),
        "materialsLibrary": "models/street-kit/materials-library.json",
        "materialsBlend": "art/street-kit/blend/pereira_street_materials.blend",
        "materialsRender": swatches_render,
        "lineupBlend": "art/street-kit/blend/pereira_street_kit_lineup.blend",
        "lineupRender": lineup_render,
        "elementCount": len(entries),
        "totalTriangles": sum(e["triangleCount"] for e in entries),
        "totalGlbBytes": sum(e["sizeBytes"] for e in entries),
        "elements": entries,
    }
    os.makedirs(PUBLIC_MODELS_DIR, exist_ok=True)
    with open(CATALOG_PATH, "w", encoding="utf-8") as f:
        json.dump(catalog, f, indent=2, ensure_ascii=False)
        f.write("\n")


def main() -> None:
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--step",
        default="all",
        choices=["materials", "elements", "lineup", "demo", "all"],
    )
    args = parser.parse_args(argv)

    os.makedirs(BLEND_DIR, exist_ok=True)
    os.makedirs(PUBLIC_MODELS_DIR, exist_ok=True)
    os.makedirs(EVIDENCE_DIR, exist_ok=True)

    swatches_render = "docs/evidence/G1/STREET-KIT-1/01-materiales-pbr-muestrario.png"
    lineup_render = "docs/evidence/G1/STREET-KIT-1/02-elementos-modulares-lineup.png"

    if args.step in ("materials", "all"):
        swatches_render = build_materials_showcase()

    if args.step in ("lineup", "all"):
        lineup_render = build_elements_lineup()

    if args.step in ("elements", "all"):
        write_materials_manifest(os.path.join(PUBLIC_MODELS_DIR, "materials-library.json"))
        entries = export_all_elements(lineup_render)
        write_catalog(entries, lineup_render, swatches_render)

    if args.step in ("demo", "all"):
        from demo_circunvalar import build_and_render_demo  # noqa: E402

        build_and_render_demo()

    print(f"STREET_KIT_BUILD_DONE step={args.step}")


if __name__ == "__main__":
    main()
