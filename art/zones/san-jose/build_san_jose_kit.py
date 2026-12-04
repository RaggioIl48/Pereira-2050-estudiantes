"""Builds the San José – Pereira Plaza – Circunvalar sector landmarks in Blender 5.2 headless.

Writes one imageless Core glTF 2.0 file per building to `public/models/zones/san-jose/`, the `.blend`
sources to `art/zones/san-jose/blend/`, and the placement of every model on its editable building to
`src/domain/world/sanJose.models.json`.

Usage:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python art/zones/san-jose/build_san_jose_kit.py [-- --only iglesia-san-jose]
"""

from __future__ import annotations

import importlib
import json
import os
import sys

import bpy

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

from common import REPO_ROOT, Site, bbox  # noqa: E402
from geometry_utils import (  # noqa: E402
    _read_glb_stats,
    count_hierarchy_triangles,
    measure_hierarchy_bounds,
    reset_metric_scene,
)

PUBLIC_DIR = os.path.join(REPO_ROOT, "public", "models", "zones", "san-jose")
BLEND_DIR = os.path.join(HERE, "blend")
MODELS_JSON = os.path.join(REPO_ROOT, "src", "domain", "world", "sanJose.models.json")
SIZE_LIMIT = 700 * 1024

# slug, building id, builder module
LANDMARKS = (
    ("iglesia-san-jose", "bld_osm_w806202994", "build_iglesia"),
    ("movich-pereira", "bld_osm_w128799666", "build_movich"),
    ("pereira-plaza", "bld_osm_w128799665", "build_pereira_plaza"),
    ("esquina-mcdonalds", "bld_osm_w652498901", "build_mcdonalds"),
)


def export(root: bpy.types.Object, slug: str) -> dict:
    glb_path = os.path.join(PUBLIC_DIR, f"{slug}.glb")
    os.makedirs(PUBLIC_DIR, exist_ok=True)
    os.makedirs(BLEND_DIR, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    root.select_set(True)
    bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_tangents=False,
        export_materials="EXPORT",
        export_image_format="NONE",
        export_animations=False,
        export_draco_mesh_compression_enable=False,
    )
    stats = _read_glb_stats(glb_path)
    if stats["extensionsUsed"] or stats["embeddedImages"]:
        raise RuntimeError(f"{slug}: GLB must be imageless Core glTF 2.0")
    if stats["sizeBytes"] > SIZE_LIMIT:
        raise RuntimeError(f"{slug}: {stats['sizeBytes']} B exceeds {SIZE_LIMIT} B")
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLEND_DIR, f"{slug}.blend"))
    return stats


def main() -> None:
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    only = args[args.index("--only") + 1].split(",") if "--only" in args else None

    models: dict[str, dict] = {}
    if os.path.exists(MODELS_JSON):
        with open(MODELS_JSON, encoding="utf-8") as fh:
            models = json.load(fh)

    for slug, building_id, module in LANDMARKS:
        if only and slug not in only:
            continue
        if not os.path.exists(os.path.join(HERE, f"{module}.py")):
            continue
        collection = reset_metric_scene()
        site = Site()
        root, model = importlib.import_module(module).build(site, collection)
        mins, maxs = measure_hierarchy_bounds(root)
        min_x, max_x, min_z, max_z = bbox(site.footprint(building_id))
        position = ((min_x + max_x) * 0.5, (min_z + max_z) * 0.5)
        size = (maxs.x - mins.x, maxs.z - mins.z, maxs.y - mins.y)
        centre = (model.anchor[0] + (mins.x + maxs.x) * 0.5, model.anchor[1] - (mins.y + maxs.y) * 0.5)
        # Same samples as `landmarkPlacement` + `ModelBuilding` with rotation 0.
        ground = min(site.height(*centre), site.height(centre[0], centre[1] + size[2] * 0.5))
        height = site.buildings[building_id]["height"]
        triangles, _ = count_hierarchy_triangles(root)
        stats = export(root, slug)
        models[building_id] = {
            "slug": slug,
            "referenceWidth": round(max_x - min_x, 2),
            "referenceDepth": round(max_z - min_z, 2),
            "referenceHeight": height,
            "offset": {"x": round(centre[0] - position[0], 3), "z": round(centre[1] - position[1], 3)},
            "baseDropM": round(ground - (model.bottom + mins.z), 3),
            "sizeM": [round(v, 2) for v in size],
            "triangles": triangles,
            "bytes": stats["sizeBytes"],
            "materials": len(stats["materials"]),
            "sha256": stats["sha256"],
        }
        print("BUILT", slug, json.dumps(models[building_id]))

    with open(MODELS_JSON, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(models, fh, indent=2)
        fh.write("\n")


main()
