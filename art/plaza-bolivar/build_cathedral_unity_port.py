"""Exports the Cathedral exterior of the Unity experiment as the bundled GLB.

Run from the repository root:
  blender --background --factory-startup --python-exit-code 1 --python art/plaza-bolivar/build_cathedral_unity_port.py

Geometry comes from experiments/unity-catedral-urp/pipeline/cathedral.py (original, approximate
proportions). The facade faces glTF +Z; the origin is the facade centre at ground level. Materials
keep the Kind_RRGGBB names that src/scene/materials/surfaceMaterials.ts maps to PBR surfaces, so the
GLB carries no images.
"""
import json
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "experiments", "unity-catedral-urp", "pipeline"))

import cathedral as cath  # noqa: E402
from meshkit import Builder  # noqa: E402

CATHEDRAL_ID = "bld_osm_w384169521"
OUT = os.path.join(ROOT, "public", "models", "plaza-bolivar", "cathedral.glb")

bpy.ops.wm.read_factory_settings(use_empty=True)
builder = Builder("Catedral")
# Blender -Y becomes glTF +Z on export (Y up).
cath.build_cathedral(builder, (0.0, 0.0), (0.0, -1.0))
obj = builder.to_object()
obj["buildingId"] = CATHEDRAL_ID
for material in obj.data.materials:
    material.metallic = 0.7 if material.name == cath.SILVER else 0.0
    material.roughness = 0.36 if material.name == cath.SILVER else 0.8

bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format="GLB",
    export_yup=True,
    export_extras=True,
    export_texcoords=True,
    export_normals=True,
    export_materials="EXPORT",
    export_image_format="NONE",
    export_animations=False,
)

xs = [v.co.x for v in obj.data.vertices]
ys = [v.co.y for v in obj.data.vertices]
zs = [v.co.z for v in obj.data.vertices]
print("CATHEDRAL " + json.dumps({
    "triangles": builder.tri_count(),
    "materials": len(obj.data.materials),
    "bytes": os.path.getsize(OUT),
    "size_m": [round(max(xs) - min(xs), 2), round(max(zs) - min(zs), 2), round(max(ys) - min(ys), 2)],
    "front_z_m": round(-min(ys), 2),
    "back_z_m": round(-max(ys), 2),
}))
