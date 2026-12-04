"""Builds the neo-Gothic Iglesia San Jose GLB (bld_osm_w806202994).

Run from the repository root:
  blender --background --factory-startup --python-exit-code 1 --python art/zones/ciudad-victoria/build_iglesia_san_jose.py
"""
import json
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
sys.path.insert(0, os.path.join(ROOT, "experiments", "unity-catedral-urp", "pipeline"))

from meshkit import WORLD, Builder  # noqa: E402

BUILDING_ID = "bld_osm_w806202994"
OUT_DIR = os.path.join(ROOT, "public", "models", "zones", "ciudad-victoria")
OUT = os.path.join(OUT_DIR, "iglesia-san-jose.glb")
os.makedirs(OUT_DIR, exist_ok=True)


def cbox(b: Builder, mat: str, cx: float, cy: float, cz: float, sx: float, sy: float, sz: float) -> None:
    b.box(WORLD, cx - sx / 2, cx + sx / 2, cy - sy / 2, cy + sy / 2, cz - sz / 2, cz + sz / 2, mat)


def gable_roof(b: Builder, mat: str, cx: float, cy: float, z0: float, sx: float, sy: float, peak_h: float) -> None:
    x0, x1 = cx - sx / 2, cx + sx / 2
    y0, y1 = cy - sy / 2, cy + sy / 2
    z1 = z0 + peak_h
    b.face([(x0, y0, z0), (x0, y1, z0), (cx, y1, z1), (cx, y0, z1)], mat, (-1, 0, 0.5))
    b.face([(x1, y0, z0), (x1, y1, z0), (cx, y1, z1), (cx, y0, z1)], mat, (1, 0, 0.5))
    b.face([(x0, y0, z0), (x1, y0, z0), (cx, y0, z1)], mat, (0, -1, 0))
    b.face([(x0, y1, z0), (x1, y1, z0), (cx, y1, z1)], mat, (0, 1, 0))


def pyramid(b: Builder, mat: str, cx: float, cy: float, z0: float, sx: float, sy: float, h: float) -> None:
    x0, x1 = cx - sx / 2, cx + sx / 2
    y0, y1 = cy - sy / 2, cy + sy / 2
    tip = (cx, cy, z0 + h)
    b.face([(x0, y0, z0), (x1, y0, z0), tip], mat, (0, -1, 0.5))
    b.face([(x1, y0, z0), (x1, y1, z0), tip], mat, (1, 0, 0.5))
    b.face([(x1, y1, z0), (x0, y1, z0), tip], mat, (0, 1, 0.5))
    b.face([(x0, y1, z0), (x0, y0, z0), tip], mat, (-1, 0, 0.5))


def build_iglesia_san_jose(b: Builder) -> None:
    plaster = "Plaster_e6decb"
    stone = "Stone_c8bea8"
    trim = "Concrete_d6cebc"
    roof = "RoofTile_8c4a38"
    wood = "Wood_5a3924"
    stained = "GlassStained_5e82a8"
    metal = "Metal_4a4845"

    w, d = 32.0, 52.0

    # Stone foundation plinth & front stairs
    cbox(b, stone, 0, 0, -0.25, w + 1.2, d + 1.0, 1.1)
    cbox(b, stone, 0, -d / 2 - 1.0, 0.25, 16.0, 2.0, 0.5)

    # Central high nave & flanking aisles
    cbox(b, plaster, 0, 1.0, 7.5, 16.0, d - 4.0, 14.0)
    for side in (-1, 1):
        cbox(b, plaster, side * 12.0, 1.5, 4.8, 8.0, d - 6.0, 8.6)
        cbox(b, roof, side * 12.0, 1.5, 9.3, 8.4, d - 5.8, 0.45)

    # Pitched nave roof
    gable_roof(b, roof, 0, 1.0, 14.5, 16.6, d - 3.6, 4.8)

    # Side buttresses & stained-glass lancet windows (referencing the 48 vitrales)
    for iy in range(-3, 4):
        wy = iy * 6.5 + 1.0
        for side in (-1, 1):
            cbox(b, stone, side * 16.2, wy, 4.5, 0.9, 1.0, 8.8)
            cbox(b, stained, side * 16.02, wy + 3.2, 5.0, 0.2, 1.5, 4.8)
            cbox(b, stained, side * 8.05, wy + 3.2, 11.5, 0.2, 1.4, 3.0)

    # Neo-Gothic frontis & bell tower facing Carrera 13 (+Z local = Blender -Y)
    fy = -d / 2 + 0.5
    cbox(b, stone, 0, fy, 8.0, 26.0, 3.2, 15.0)
    for px, pw, ph in ((-7.0, 3.6, 6.0), (0.0, 5.2, 7.6), (7.0, 3.6, 6.0)):
        cbox(b, trim, px, fy - 1.65, ph / 2 + 0.3, pw + 0.8, 0.4, ph + 0.4)
        cbox(b, wood, px, fy - 1.75, ph / 2 + 0.2, pw, 0.3, ph)

    # Rose window & central bell tower with spire
    cbox(b, trim, 0, fy - 1.7, 11.4, 4.2, 0.35, 4.2)
    cbox(b, stained, 0, fy - 1.85, 11.4, 3.2, 0.25, 3.2)
    cbox(b, stone, 0, fy + 0.2, 18.0, 8.2, 6.4, 8.0)
    cbox(b, stained, 0, fy - 3.05, 18.2, 2.4, 0.25, 4.2)
    pyramid(b, roof, 0, fy + 0.2, 22.0, 7.6, 5.8, 5.5)
    cbox(b, metal, 0, fy + 0.2, 28.0, 0.25, 0.25, 2.0)
    cbox(b, metal, 0, fy + 0.2, 28.4, 1.2, 0.25, 0.25)

    # Flanking corner pinnacles
    for side in (-1, 1):
        cbox(b, stone, side * 11.5, fy, 16.5, 3.2, 3.0, 3.6)
        pyramid(b, trim, side * 11.5, fy, 18.3, 3.0, 2.8, 3.2)


bpy.ops.wm.read_factory_settings(use_empty=True)
builder = Builder("IglesiaSanJose")
build_iglesia_san_jose(builder)
obj = builder.to_object()
obj["buildingId"] = BUILDING_ID
for mat in obj.data.materials:
    mat.metallic = 0.0
    mat.roughness = 0.8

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
print("IGLESIA_SAN_JOSE " + json.dumps({
    "triangles": builder.tri_count(),
    "materials": len(obj.data.materials),
    "bytes": os.path.getsize(OUT),
    "size_m": [round(max(xs) - min(xs), 2), round(max(zs) - min(zs), 2), round(max(ys) - min(ys), 2)],
}))
