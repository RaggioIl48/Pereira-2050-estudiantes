# Derives optimized copies of the Gemini/Antigravity monument without touching the original.
#
#   blender --background --factory-startup --python optimize_ag.py -- <source.glb> <out_dir>
#
# Every variant: rotated -90 deg about the vertical so the leap points to glTF +X (the
# BOLIVAR_MODEL contract in src/domain/world/zones.ts), then each sculpture mesh is decimated
# (collapse) to a per-part triangle target. Outputs:
#   ag-contract-25k.glb  ~25k triangles, no images, materials Bronze_RRGGBB / Stone_RRGGBB (guide 8.6)
#   ag-contract-50k.glb  same, ~50k triangles (to see what the 25k cut costs)
#   ag-pbr-25k-1k.glb    ~25k triangles, own PBR maps resized to 1024 px JPEG (needs a contract exception)
import bpy
import json
import math
import os
import sys

argv = sys.argv[sys.argv.index("--") + 1:]
SOURCE, OUT = argv[0], argv[1]
os.makedirs(OUT, exist_ok=True)

# Triangles per part for the 25k budget (the original has 108,516). Scaled x2 for 50k.
TARGETS_25K = {"Caballo": 7200, "Bolivar_Desnudo": 6800, "Banderas_Escultoricas": 7400, "Antorcha_Llama": 2600}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=SOURCE)
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    # Rotate about the vertical (Blender Z) so the leap (glTF -Z, Blender +Y) points to +X.
    for o in bpy.context.scene.objects:
        if o.parent is None:
            o.rotation_mode = "XYZ"
            o.rotation_euler.rotate_axis("Z", math.radians(-90))
    bpy.context.view_layer.update()
    for o in meshes:
        bpy.context.view_layer.objects.active = o
        o.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    bpy.ops.object.select_all(action="DESELECT")
    # Same traceability tag as art/plaza-bolivar/build_bolivar_monument.py (custom property -> glTF extras).
    for o in bpy.context.scene.objects:
        if o.parent is None:
            o["buildingId"] = "bolivar-pedestal"
    return meshes


def tri_count(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def decimate(meshes, scale):
    report = {}
    for o in meshes:
        before = tri_count(o)
        target = TARGETS_25K.get(o.name)
        if target:
            target *= scale
            mod = o.modifiers.new("decimate", "DECIMATE")
            mod.decimate_type = "COLLAPSE"
            mod.ratio = min(1.0, target / before)
            mod.use_collapse_triangulate = True
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.modifier_apply(modifier=mod.name)
        report[o.name] = {"before": before, "after": tri_count(o)}
    return report


def mean_colour(image):
    px = image.pixels[:]
    n = len(px) // 4
    step = max(1, n // 65536)
    acc = [0.0, 0.0, 0.0]
    count = 0
    for i in range(0, n, step):
        for c in range(3):
            acc[c] += px[i * 4 + c]
        count += 1
    linear = [a / count for a in acc]
    srgb = [(12.92 * v if v <= 0.0031308 else 1.055 * v ** (1 / 2.4) - 0.055) for v in linear]
    return "".join(f"{round(max(0, min(1, v)) * 255):02x}" for v in srgb)


def base_image(material):
    for node in material.node_tree.nodes:
        if node.type == "BSDF_PRINCIPLED":
            link = node.inputs["Base Color"].links
            if link:
                src = link[0].from_node
                while src.type != "TEX_IMAGE" and src.inputs and src.inputs[0].links:
                    src = src.inputs[0].links[0].from_node
                if src.type == "TEX_IMAGE":
                    return src.image
    return None


def contract_materials(meshes):
    names = {}
    for o in meshes:
        for slot in o.material_slots:
            m = slot.material
            if m is None or m.name in names.values():
                continue
            kind = "Stone" if "Granito" in m.name or "Pedestal" in m.name else "Bronze"
            img = base_image(m)
            hexc = mean_colour(img) if img else ("6e6046" if kind == "Bronze" else "bcb8ae")
            old = m.name
            m.name = f"{kind}_{hexc}"
            names[old] = m.name
    # Drop the patina colour attribute: the library material does not read vertex colours.
    for o in meshes:
        for attr in list(o.data.color_attributes):
            o.data.color_attributes.remove(attr)
    return names


def resize_images(size):
    for img in bpy.data.images:
        if img.size[0] > size:
            img.scale(size, size)
        img.file_format = "JPEG"


def export(name, images):
    path = os.path.join(OUT, name)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_image_format="JPEG" if images else "NONE",
        export_jpeg_quality=85,
        export_materials="EXPORT",
        export_tangents=images,
        export_vertex_color="MATERIAL" if images else "NONE",
        export_yup=True,
        export_apply=True,
        export_extras=True,
        export_cameras=False,
        export_lights=False,
    )
    return {"file": name, "bytes": os.path.getsize(path)}


summary = []
for scale, name in ((1, "ag-contract-25k.glb"), (2, "ag-contract-50k.glb")):
    meshes = reset()
    parts = decimate(meshes, scale)
    mats = contract_materials(meshes)
    summary.append({**export(name, False), "parts": parts, "materials": mats})

meshes = reset()
parts = decimate(meshes, 1)
resize_images(1024)
summary.append({**export("ag-pbr-25k-1k.glb", True), "parts": parts})

with open(os.path.join(OUT, "optimize-report.json"), "w", encoding="utf-8") as f:
    json.dump(summary, f, indent=2)
print("OPTIMIZE_DONE", json.dumps([{k: s[k] for k in ("file", "bytes")} for s in summary]))
