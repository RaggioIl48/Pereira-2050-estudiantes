"""End-to-end deterministic builder for the Pereira 2050 Reusable Urban Elements Library.

Run from the worktree root using Blender 5.2.2 LTS (sequential single-process execution):
  blender --background --factory-startup --python-exit-code 1 --python art/urban-elements/build_urban_elements.py -- --package paraderos
  blender --background --factory-startup --python-exit-code 1 --python art/urban-elements/build_urban_elements.py -- --package all
"""

from __future__ import annotations

import argparse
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

from geometry_utils import UrbanAssetResult  # noqa: E402
from materials import ensure_all_urban_materials, write_materials_manifest  # noqa: E402
from studio_render import (  # noqa: E402
    add_studio_backdrop_wall,
    compute_framed_camera,
    layout_objects_along_x,
    render_camera,
    setup_urban_studio,
)
from textures import generate_all_urban_textures  # noqa: E402

TEX_DIR = os.path.join(HERE, "textures")
BLEND_DIR = os.path.join(HERE, "blend")
PUBLIC_DIR = os.path.join(ROOT, "public", "models", "urban-elements")
EVIDENCE_DIR = os.path.join(ROOT, "docs", "evidence", "G1", "URBAN-ELEMENTS-1")
CATALOG_PATH = os.path.join(PUBLIC_DIR, "catalog.json")

EXISTING_INVENTORY_DO_NOT_DUPLICATE = {
    "streetPropsGlb": {
        "path": "public/models/props/street-props.glb",
        "forwardAxis": "+X",
        "coveredNodes": [
            "prop:tree:0..3 (arbol verde generico)",
            "prop:tree_lite:0..2",
            "prop:palm:0..2",
            "prop:planter:0..1 (jardinera 4.8x4.8m plaza)",
            "prop:bench:0..1 (madera/hierro y concreto plaza)",
            "prop:bin:0 (caneca individual simple)",
            "prop:bollard:0 (bolardo cilíndrico simple)",
            "prop:lamp:0..1 (farol colonial y luminaria plato plaza)",
            "prop:street_lamp:0 (farol colonial 6.0m)",
            "prop:shoeshine:0, prop:flagpole:0, prop:cart:0..3",
            "prop:person:0..9, prop:person_standing:0..5, prop:car:0..7, prop:bus:0..1",
        ],
    },
    "modularBuildingsComponentsKit": {
        "path": "public/models/modular-buildings/components-kit.glb",
        "notes": "Modulos arquitectonicos embebidos en muro completo (no adosables independientes).",
    },
    "ciudadVictoriaStation": {
        "path": "public/models/zones/ciudad-victoria/estacion-victoria.glb",
        "notes": "Estacion troncal Megabus especifica (24m), no paradero reutilizable de calle.",
    },
    "approvedLandmarksUntouched": [
        "public/models/plaza-bolivar/bolivar-desnudo.glb",
        "public/models/plaza-bolivar/cathedral.glb",
    ],
}

PACKAGE_RENDER_FILES = {
    "paraderos": "pkg-01-paraderos.png",
    "semaforos": "pkg-02-semaforos-senales.png",
    "arboles": "pkg-03-arboles-pereira.png",
    "luminarias": "pkg-04-luminarias.png",
    "mobiliario": "pkg-05-mobiliario-publico.png",
    "comercial": "pkg-06-elementos-comerciales.png",
}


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
    mats = ensure_all_urban_materials(TEX_DIR)
    import bmesh

    bm = bmesh.new()
    for idx, mat in enumerate(mats.values()):
        sub = bmesh.new()
        bmesh.ops.create_cube(sub, size=0.45)
        ox = (idx % 8) * 0.65
        oy = (idx // 8) * 0.65
        for v in sub.verts:
            v.co.x += ox
            v.co.y += oy
            v.co.z += 0.225
        vmap = {v: bm.verts.new(v.co) for v in sub.verts}
        for f in sub.faces:
            nf = bm.faces.new([vmap[v] for v in f.verts])
            nf.material_index = idx
        sub.free()

    mesh = bpy.data.meshes.new("UrbanMaterialSwatchesMesh")
    bm.to_mesh(mesh)
    bm.free()
    for mat in mats.values():
        mesh.materials.append(mat)
    obj = bpy.data.objects.new("UrbanMaterialSwatches", mesh)
    root_col.objects.link(obj)
    bpy.ops.file.pack_all()
    os.makedirs(BLEND_DIR, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLEND_DIR, "pereira_urban_materials.blend"))


def _export_single_asset(
    builder_call,
    render_rel: str,
) -> dict:
    root_col = _reset_metric_scene()
    mats = ensure_all_urban_materials(TEX_DIR)
    col = bpy.data.collections.new("UrbanElementAsset")
    root_col.children.link(col)

    res: UrbanAssetResult = builder_call(col, mats)

    # Save standalone .blend source with packed PNG images
    bpy.ops.file.pack_all()
    os.makedirs(BLEND_DIR, exist_ok=True)
    blend_rel = f"art/urban-elements/blend/{res.slug}.blend"
    blend_abs = os.path.join(BLEND_DIR, f"{res.slug}.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_abs)

    # Export strictly selected hierarchy to Core GLB 2.0
    os.makedirs(PUBLIC_DIR, exist_ok=True)
    glb_rel = f"models/urban-elements/{res.slug}.glb"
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
    if glb_stats["extensionsUsed"] or glb_stats["extensionsRequired"]:
        raise RuntimeError(
            f"{res.slug}: non-core glTF extensions emitted: "
            f"used={glb_stats['extensionsUsed']} req={glb_stats['extensionsRequired']}"
        )

    return {
        "id": res.slug,
        "displayName": res.display_name,
        "packageId": res.package_id,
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
        "animatableNodes": res.animatable_nodes,
        "materials": glb_stats["materials"],
        "embeddedImages": glb_stats["embeddedImages"],
        "extensionsUsed": glb_stats["extensionsUsed"],
        "extensionsRequired": glb_stats["extensionsRequired"],
        "render": render_rel,
        "notes": res.notes,
    }


def _render_package_sheet(pkg_id: str, package_fn) -> list[str]:
    """Build all assets of one package into one studio scene and capture EEVEE QA views."""
    root_col = _reset_metric_scene()
    mats = ensure_all_urban_materials(TEX_DIR)
    col = bpy.data.collections.new(f"Package_{pkg_id}")
    root_col.children.link(col)

    results: list[UrbanAssetResult] = package_fn(col, mats)
    roots = [r.root for r in results]

    z_offsets = None
    gap = 1.4
    yaw = -24.0
    pitch = 12.0
    lens = 40.0
    fill_margin = 1.24

    if pkg_id == "semaforos":
        gap = 1.65
        yaw = -18.0
        pitch = 10.0
        lens = 38.0
    elif pkg_id == "arboles":
        gap = 2.0
        yaw = -22.0
        pitch = 11.0
        lens = 36.0
    elif pkg_id == "luminarias":
        gap = 2.1
        yaw = -34.0
        pitch = 11.0
        lens = 35.0
    elif pkg_id == "mobiliario":
        gap = 1.15
        yaw = -22.0
        pitch = 14.0
        lens = 42.0
    elif pkg_id == "comercial":
        gap = 1.25
        yaw = -20.0
        pitch = 8.0
        lens = 38.0
        z_offsets = {
            "aviso-fachada-caja-luz": 2.95,
            "aviso-bandera-comercial": 2.65,
        }

    layout_objects_along_x(roots, gap=gap, z_offsets=z_offsets)
    studio_col = setup_urban_studio(ground_size=90.0, with_scale_bars=True, tick_y=-3.2, tick_span=10)
    if pkg_id == "comercial":
        add_studio_backdrop_wall(studio_col, width=16.0, height=4.5, y_pos=0.01)

    render_name = PACKAGE_RENDER_FILES[pkg_id]
    out_abs = os.path.join(EVIDENCE_DIR, render_name)
    loc, target = compute_framed_camera(roots, yaw_deg=yaw, pitch_deg=pitch, lens=lens, fill_margin=fill_margin)
    render_camera(studio_col, out_abs, loc, target, lens=lens)
    written = [os.path.relpath(out_abs, ROOT).replace("\\", "/")]

    # Extra closeup of traffic signs & pedestrian aspect for legibility QA
    if pkg_id == "semaforos":
        sign_roots = [
            r.root for r in results
            if r.slug in ("semaforo-peatonal-cruce", "senal-pare-octagonal", "senal-preventiva-cruce", "senal-reglamentaria-velocidad")
        ]
        if sign_roots:
            c_loc, c_tgt = compute_framed_camera(sign_roots, yaw_deg=-10.0, pitch_deg=4.0, lens=46.0, fill_margin=1.18)
            detail_abs = os.path.join(EVIDENCE_DIR, "pkg-02-senales-detalle.png")
            render_camera(studio_col, detail_abs, c_loc, c_tgt, lens=46.0)
            written.append(os.path.relpath(detail_abs, ROOT).replace("\\", "/"))

    return written


def _package_registry():
    from paraderos import (
        build_package_paraderos,
        build_paradero_avenida_cubierto,
        build_paradero_barrial_poste,
    )

    registry = {
        "paraderos": {
            "package_fn": build_package_paraderos,
            "builders": [
                build_paradero_barrial_poste,
                build_paradero_avenida_cubierto,
            ],
        },
    }

    try:
        from semaforos_senales import (
            build_package_semaforos_senales,
            build_semaforo_avenida_mensula,
            build_semaforo_peatonal_cruce,
            build_semaforo_vehicular_poste,
            build_senal_pare_octagonal,
            build_senal_preventiva_cruce,
            build_senal_reglamentaria_velocidad,
        )
        registry["semaforos"] = {
            "package_fn": build_package_semaforos_senales,
            "builders": [
                build_semaforo_vehicular_poste,
                build_semaforo_avenida_mensula,
                build_semaforo_peatonal_cruce,
                build_senal_pare_octagonal,
                build_senal_preventiva_cruce,
                build_senal_reglamentaria_velocidad,
            ],
        }
    except ImportError:
        pass

    try:
        from arboles import (
            build_arbol_guayacan_amarillo,
            build_arbol_guayacan_rosado,
            build_arbol_urbano_alcorque,
            build_package_arboles,
        )
        registry["arboles"] = {
            "package_fn": build_package_arboles,
            "builders": [
                build_arbol_guayacan_amarillo,
                build_arbol_guayacan_rosado,
                build_arbol_urbano_alcorque,
            ],
        }
    except ImportError:
        pass

    try:
        from luminarias import (
            build_luminaria_avenida_doble,
            build_luminaria_avenida_simple,
            build_luminaria_residencial_brazo,
            build_package_luminarias,
        )
        registry["luminarias"] = {
            "package_fn": build_package_luminarias,
            "builders": [
                build_luminaria_residencial_brazo,
                build_luminaria_avenida_simple,
                build_luminaria_avenida_doble,
            ],
        }
    except ImportError:
        pass

    try:
        from mobiliario import (
            build_baranda_peatonal_avenida,
            build_cicloparqueadero_modular,
            build_hidrante_urbano,
            build_jardinera_anden_compacta,
            build_package_mobiliario,
            build_punto_ecologico_reciclaje,
        )
        registry["mobiliario"] = {
            "package_fn": build_package_mobiliario,
            "builders": [
                build_punto_ecologico_reciclaje,
                build_cicloparqueadero_modular,
                build_jardinera_anden_compacta,
                build_baranda_peatonal_avenida,
                build_hidrante_urbano,
            ],
        }
    except ImportError:
        pass

    try:
        from comercial import (
            build_acceso_comercial_toldo,
            build_aviso_bandera_comercial,
            build_aviso_fachada_caja_luz,
            build_package_comercial,
            build_vitrina_comercial_modular,
        )
        registry["comercial"] = {
            "package_fn": build_package_comercial,
            "builders": [
                build_vitrina_comercial_modular,
                build_aviso_fachada_caja_luz,
                build_aviso_bandera_comercial,
                build_acceso_comercial_toldo,
            ],
        }
    except ImportError:
        pass

    return registry


def _build_showcase(registry: dict) -> str:
    """Create master lineup `.blend` and render comparative scale lineup across all packages."""
    root_col = _reset_metric_scene()
    mats = ensure_all_urban_materials(TEX_DIR)

    row_order = [
        ("arboles", 11.5),
        ("luminarias", 6.0),
        ("paraderos", 1.2),
        ("semaforos", -3.8),
        ("mobiliario", -8.4),
        ("comercial", -12.6),
    ]
    all_roots: list[bpy.types.Object] = []
    for pkg_id, row_y in row_order:
        if pkg_id not in registry:
            continue
        col = bpy.data.collections.new(f"Showcase_{pkg_id}")
        root_col.children.link(col)
        results: list[UrbanAssetResult] = registry[pkg_id]["package_fn"](col, mats)
        roots = [r.root for r in results]
        z_offsets = (
            {"aviso-fachada-caja-luz": 2.95, "aviso-bandera-comercial": 2.65}
            if pkg_id == "comercial"
            else None
        )
        layout_objects_along_x(roots, gap=1.8 if pkg_id != "arboles" else 2.2, z_offsets=z_offsets)
        for r in roots:
            r.location.y = row_y
        all_roots.extend(roots)

    bpy.context.view_layer.update()
    bpy.ops.file.pack_all()
    os.makedirs(BLEND_DIR, exist_ok=True)
    blend_abs = os.path.join(BLEND_DIR, "pereira_urban_elements_showcase.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_abs)

    studio_col = setup_urban_studio(ground_size=160.0, with_scale_bars=True, tick_y=-14.8, tick_span=16)
    loc, target = compute_framed_camera(all_roots, yaw_deg=-22.0, pitch_deg=26.0, lens=34.0, fill_margin=1.18)
    out_abs = os.path.join(EVIDENCE_DIR, "lineup-general-escala.png")
    render_camera(studio_col, out_abs, loc, target, lens=32.0)
    return os.path.relpath(out_abs, ROOT).replace("\\", "/")


def _load_existing_elements() -> dict[str, dict]:
    if not os.path.exists(CATALOG_PATH):
        return {}
    with open(CATALOG_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)
    return {entry["id"]: entry for entry in data.get("elements", [])}


def _write_catalog(
    elements_by_id: dict[str, dict],
    tex_paths: dict[str, str],
    showcase_render: str | None = None,
) -> None:
    package_order = {"paraderos": 1, "semaforos": 2, "arboles": 3, "luminarias": 4, "mobiliario": 5, "comercial": 6}
    ordered = sorted(
        elements_by_id.values(),
        key=lambda e: (package_order.get(e["packageId"], 99), e["id"]),
    )
    catalog = {
        "schemaVersion": "1.0.0",
        "project": "Pereira 2050 — Biblioteca de Elementos Urbanos Reutilizables",
        "authoringEnvironment": {
            "tool": f"Blender {bpy.app.version_string}",
            "mode": "headless bpy pipeline (Blender MCP server was not active in session)",
        },
        "conventions": {
            "units": "meters",
            "forwardAxis": "+Z",
            "upAxis": "+Y",
            "materialContract": "Kind_RRGGBB (compatible with surfaceMaterials.ts and standalone GLTFLoader)",
            "compression": "none (no Draco, Meshopt, or KTX2)",
            "orientationNote": (
                "Static elements face +Z (matching modular-buildings and vehicles). "
                "Legacy public/models/props/street-props.glb faces +X (apply rotation.y = heading - Math.PI / 2 if mixing)."
            ),
            "pivots": {
                "ground_center": "Centered in X/Z at ground plane min.y = 0.000m",
                "ground_pole_base": "Pole axis centered at (0, 0, 0) with min.y = 0.000m; arm projects along -X (mensula) or +Z (luminaires)",
                "ground_rear_center": "Centered in X, ground min.y = 0.000m, wall mounting rear plane at min.z = 0.000m projecting +Z",
                "wall_mount_center": "Centered in X, bottom min.y = 0.000m, wall mounting rear plane at min.z = 0.000m projecting +Z",
            },
        },
        "existingInventoryDoNotDuplicate": EXISTING_INVENTORY_DO_NOT_DUPLICATE,
        "textures": sorted(os.path.relpath(p, ROOT).replace("\\", "/") for p in tex_paths.values()),
        "materialsLibrary": "models/urban-elements/materials-library.json",
        "showcaseBlend": "art/urban-elements/blend/pereira_urban_elements_showcase.blend",
        "showcaseRender": showcase_render or "docs/evidence/G1/URBAN-ELEMENTS-1/lineup-general-escala.png",
        "elementCount": len(ordered),
        "totalTriangles": sum(e["triangleCount"] for e in ordered),
        "elements": ordered,
    }
    with open(CATALOG_PATH, "w", encoding="utf-8") as f:
        json.dump(catalog, f, indent=2, ensure_ascii=False)
        f.write("\n")


def main() -> None:
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--package",
        default="all",
        choices=["paraderos", "semaforos", "arboles", "luminarias", "mobiliario", "comercial", "showcase", "all"],
    )
    args = parser.parse_args(argv)

    os.makedirs(TEX_DIR, exist_ok=True)
    os.makedirs(BLEND_DIR, exist_ok=True)
    os.makedirs(PUBLIC_DIR, exist_ok=True)
    os.makedirs(EVIDENCE_DIR, exist_ok=True)

    tex_paths = generate_all_urban_textures(TEX_DIR)
    write_materials_manifest(os.path.join(PUBLIC_DIR, "materials-library.json"))
    _build_materials_blend()

    registry = _package_registry()
    elements_by_id = _load_existing_elements()

    target_pkgs = (
        list(registry.keys())
        if args.package == "all"
        else ([] if args.package == "showcase" else [args.package])
    )

    for pkg_id in target_pkgs:
        if pkg_id not in registry:
            raise RuntimeError(f"Package '{pkg_id}' module is not available yet.")
        pkg = registry[pkg_id]
        renders = _render_package_sheet(pkg_id, pkg["package_fn"])
        main_render = renders[0]
        for b_fn in pkg["builders"]:
            entry = _export_single_asset(b_fn, main_render)
            elements_by_id[entry["id"]] = entry

    showcase_render = None
    if args.package in ("showcase", "all"):
        showcase_render = _build_showcase(registry)

    _write_catalog(elements_by_id, tex_paths, showcase_render=showcase_render)
    print(
        "URBAN_ELEMENTS_BUILT "
        + json.dumps(
            {
                "package": args.package,
                "builtPackages": target_pkgs,
                "catalogCount": len(elements_by_id),
                "totalTris": sum(e["triangleCount"] for e in elements_by_id.values()),
            }
        )
    )


if __name__ == "__main__":
    main()
