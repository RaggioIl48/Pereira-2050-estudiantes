"""Exports the street prop library (vegetation, furniture, pedestrians, vehicles) as one GLB.

Run from the repository root:
  blender --background --factory-startup --python-exit-code 1 --python art/props/build_street_props.py

Geometry comes from experiments/unity-catedral-urp/pipeline/props.py (original stylised models).
Every prop is its own node named `prop:<kind>:<variant>`, standing on the origin with its front
along +X. Materials keep the Kind_RRGGBB names that src/scene/materials/surfaceMaterials.ts maps
to PBR surfaces, so the GLB carries no images.
"""
import json
import math
import os
import random
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "experiments", "unity-catedral-urp", "pipeline"))

import props  # noqa: E402
from meshkit import Builder, Frame, Z  # noqa: E402

OUT = os.path.join(ROOT, "public", "models", "props", "street-props.glb")

bpy.ops.wm.read_factory_settings(use_empty=True)
ORIGIN = Frame((0, 0, 0), (1, 0, 0), (0, 1, 0))
stats = {}


def emit(kind, variant, build, smooth):
    hard = Builder(f"prop:{kind}:{variant}:hard")
    soft = Builder(f"prop:{kind}:{variant}:soft", smooth=True)
    build(hard, soft)
    parts = [o for o in (hard.to_object(), soft.to_object()) if o is not None]
    if not smooth:
        pass
    # One node per prop: join hard and smooth parts (normals are kept per part).
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.name = f"prop:{kind}:{variant}"
    obj.select_set(False)
    stats[obj.name] = sum(len(p.vertices) - 2 for p in obj.data.polygons)


def lite_tree(sb, rng):
    """Low-cost tree for city-wide scattering: trunk and three crown blobs."""
    bark = "Bark_5a4332"
    sb.tube((0, 0, 0), (0, 0, 2.6), 0.22, 0.14, 6, bark, cap=False)
    for k in range(3):
        a = 2 * math.pi * k / 3 + rng.uniform(0, 1)
        c = (math.cos(a) * 0.9, math.sin(a) * 0.9, 3.4 + rng.uniform(-0.2, 0.4))
        r = rng.uniform(1.2, 1.6)
        sb.blob(c, r, r, r * 0.8, rng.choice(props.LEAVES), subdiv=1, amp=0.2, freq=1.5, seed=rng.random() * 9)
    sb.blob((0, 0, 4.2), 1.4, 1.4, 1.1, rng.choice(props.LEAVES), subdiv=1, amp=0.2, seed=rng.random() * 9)


for i in range(4):
    rng = random.Random(100 + i)
    emit("tree", i, lambda hb, sb, rng=rng: props.shade_tree(sb, ORIGIN, rng, 4.4 + rng.uniform(-0.3, 0.5), 3.4 + rng.uniform(-0.3, 0.5)), True)
for i in range(3):
    rng = random.Random(200 + i)
    emit("tree_lite", i, lambda hb, sb, rng=rng: lite_tree(sb, rng), True)
for i in range(3):
    rng = random.Random(300 + i)
    emit("palm", i, lambda hb, sb, rng=rng: props.palm(sb, ORIGIN, rng, 7.6 + rng.uniform(-0.4, 0.8)), True)
for i in range(2):
    rng = random.Random(400 + i)
    emit("planter", i, lambda hb, sb, rng=rng: props.planter(hb, sb, ORIGIN, rng), False)
emit("bench", 0, lambda hb, sb: props.bench(hb, ORIGIN), False)
emit("bench", 1, lambda hb, sb: props.plaza_bench(hb, ORIGIN), False)
emit("shoeshine", 0, lambda hb, sb: props.shoeshine(hb, ORIGIN), False)
emit("lamp", 0, lambda hb, sb: props.lamp(hb, sb, ORIGIN, 4.4), False)
emit("lamp", 1, lambda hb, sb: props.plaza_lamp(hb, sb, ORIGIN, 4.4), False)
emit("street_lamp", 0, lambda hb, sb: props.lamp(hb, sb, ORIGIN, 6.0), False)
emit("bin", 0, lambda hb, sb: props.trash_bin(sb, ORIGIN), False)
emit("bollard", 0, lambda hb, sb: props.bollard(sb, ORIGIN), False)
emit("flagpole", 0, lambda hb, sb: props.flagpole(hb, sb, ORIGIN), False)
for i in range(4):
    rng = random.Random(500 + i)
    emit("cart", i, lambda hb, sb, rng=rng: props.vendor_cart(hb, sb, ORIGIN, rng), False)
for i in range(10):
    rng = random.Random(600 + i)
    emit("person", i, lambda hb, sb, rng=rng: props.person(sb, ORIGIN, rng, walking=True), True)
for i in range(6):
    rng = random.Random(700 + i)
    emit("person_standing", i, lambda hb, sb, rng=rng: props.person(sb, ORIGIN, rng, walking=False), True)
for i, paint in enumerate(["CarPaint_c9ccd1", "CarPaint_2b2e33", "CarPaint_8f1d1d", "CarPaint_e9e9e6", "CarPaint_27436b", "CarPaint_6e6f73", "CarPaint_f2c318", "CarPaint_f2c318"]):
    rng = random.Random(800 + i)
    original = props.CAR_PAINTS
    props.CAR_PAINTS = [paint]
    emit("car", i, lambda hb, sb, rng=rng: props.car(sb, ORIGIN, rng), True)
    props.CAR_PAINTS = original
for i in range(2):
    rng = random.Random(900 + i)
    emit("bus", i, lambda hb, sb, rng=rng: props.bus(sb, ORIGIN, rng), True)

for material in bpy.data.materials:
    material.metallic = 0.0
    material.roughness = 0.8

os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format="GLB",
    export_yup=True,
    export_extras=False,
    export_texcoords=True,
    export_normals=True,
    export_materials="EXPORT",
    export_image_format="NONE",
    export_animations=False,
)
print("PROPS " + json.dumps({"props": len(stats), "triangles": sum(stats.values()), "bytes": os.path.getsize(OUT), "each": stats}))
