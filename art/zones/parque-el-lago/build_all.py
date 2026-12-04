"""Builds every Parque El Lago GLB and its manifest.

Run from the repository root:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python art/zones/parque-el-lago/build_all.py [-- park church tower cafe stations]
Outputs: public/models/zones/parque-el-lago/*.glb (+ manifest.json, materials-library.json) and art/zones/parque-el-lago/blend/*.blend
"""

from __future__ import annotations

import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import bpy  # noqa: E402

from common import ANCHOR, BLEND_DIR, DATA, DESIGN, OUT_DIR, TEXTURES_ROOT  # noqa: E402
from geometry_utils import export_glb_and_blend, reset_metric_scene  # noqa: E402
from materials import PARK_MATERIALS, export_materials_library_json  # noqa: E402

SELECTED = [a for a in sys.argv[sys.argv.index("--") + 1:]] if "--" in sys.argv else []


def want(name: str) -> bool:
    return not SELECTED or name in SELECTED


def build(file_stem: str, factory, normalize_pivot: bool, extra: dict) -> dict:
    collection = reset_metric_scene()
    root = factory(collection)
    glb = os.path.join(OUT_DIR, file_stem + ".glb")
    blend = os.path.join(BLEND_DIR, file_stem + ".blend")
    stats = export_glb_and_blend(root, glb, blend, TEXTURES_ROOT, normalize_pivot=normalize_pivot)
    print(f"[parque-el-lago] {file_stem}: {stats['triangleCount']} tris, {stats['sizeBytes']} bytes, {stats['dimensionsGltf']}")
    return {"id": file_stem, "glbPath": f"models/zones/parque-el-lago/{file_stem}.glb",
            "blendPath": f"art/zones/parque-el-lago/blend/{file_stem}.blend", **extra, **stats}


def main() -> None:
    manifest_path = os.path.join(OUT_DIR, "manifest.json")
    previous = json.load(open(manifest_path, encoding="utf-8")) if os.path.exists(manifest_path) else {}
    entries: dict[str, dict] = {e["id"]: e for e in previous.get("assets", [])}

    if want("park"):
        from build_park import build_park
        entries["parque-el-lago"] = build(
            "parque-el-lago", build_park, False,
            {"kind": "anchored", "anchor": {"x": ANCHOR[0], "y": 0.0, "z": ANCHOR[1]},
             "displayName": "Parque El Lago: plaza, lago, calzada, fuente, setos y prados"},
        )
    try:
        import build_landmarks as lm
    except ModuleNotFoundError:
        lm = None
    if lm is not None:
        for key, stem, factory, extra in lm.LANDMARKS:
            if want(key):
                entries[stem] = build(stem, factory, True, {"kind": "landmark", **extra})

    os.makedirs(OUT_DIR, exist_ok=True)
    export_materials_library_json(os.path.join(OUT_DIR, "materials-library.json"))
    assets = [entries[k] for k in sorted(entries)]
    payload = {
        "schemaVersion": "1.0",
        "zoneId": "parque-el-lago",
        "label": "Parque El Lago Uribe Uribe (Pereira 2050)",
        "authoringEnvironment": {"tool": f"Blender {bpy.app.version_string}", "mode": "headless bpy pipeline"},
        "coordinateContract": {
            "units": "m", "upAxis": "+Y", "frontAxis": "+Z",
            "parkPivot": "fixed world anchor (anchor.x, groundAt(anchor), anchor.z); y = 0 is the plaza level",
            "landmarksPivot": "centered X/Z at 0.000 m, min.y = 0.000 m (for loadBundledBuildingModel)",
            "materialConvention": "Kind_RRGGBB (src/scene/materials/surfaceMaterials.ts)",
            "gltfExtensionsRequired": [],
        },
        "design": DESIGN,
        "sharedMaterialsAvailable": [m.name for m in PARK_MATERIALS],
        "totalTriangles": sum(a["triangleCount"] for a in assets),
        "assets": assets,
    }
    with open(manifest_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, indent=2, ensure_ascii=False)
        fh.write("\n")
    print("[parque-el-lago] manifest written:", manifest_path, "total tris", payload["totalTriangles"])


main()
