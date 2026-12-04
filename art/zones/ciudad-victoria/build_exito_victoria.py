"""Builds the upgraded Exito Victoria commercial complex GLB (brand-free architectural volume).

Run from the repository root:
  blender --background --factory-startup --python-exit-code 1 --python art/zones/ciudad-victoria/build_exito_victoria.py
"""
import json
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
sys.path.insert(0, os.path.join(ROOT, "experiments", "unity-catedral-urp", "pipeline"))

from meshkit import WORLD, Builder  # noqa: E402

BUILDING_ID = "bld_osm_w132158834"
OUT_DIR = os.path.join(ROOT, "public", "models", "zones", "ciudad-victoria")
OUT = os.path.join(OUT_DIR, "exito-victoria.glb")
os.makedirs(OUT_DIR, exist_ok=True)


def cbox(b: Builder, mat: str, cx: float, cy: float, cz: float, sx: float, sy: float, sz: float) -> None:
    b.box(WORLD, cx - sx / 2, cx + sx / 2, cy - sy / 2, cy + sy / 2, cz - sz / 2, cz + sz / 2, mat)


def gable_skylight(b: Builder, frame_mat: str, glass_mat: str, cx: float, cy: float, z0: float, sx: float, sy: float, h: float) -> None:
    cbox(b, frame_mat, cx, cy, z0 + 0.25, sx, sy, 0.5)
    x0, x1 = cx - sx / 2 + 0.4, cx + sx / 2 - 0.4
    y0, y1 = cy - sy / 2 + 0.4, cy + sy / 2 - 0.4
    z1 = z0 + 0.5 + h
    b.face([(x0, y0, z0 + 0.5), (x0, y1, z0 + 0.5), (cx, y1, z1), (cx, y0, z1)], glass_mat, (-1, 0, 0.5))
    b.face([(x1, y0, z0 + 0.5), (x1, y1, z0 + 0.5), (cx, y1, z1), (cx, y0, z1)], glass_mat, (1, 0, 0.5))
    b.face([(x0, y0, z0 + 0.5), (x1, y0, z0 + 0.5), (cx, y0, z1)], frame_mat, (0, -1, 0))
    b.face([(x0, y1, z0 + 0.5), (x1, y1, z0 + 0.5), (cx, y1, z1)], frame_mat, (0, 1, 0))


def build_exito_victoria(b: Builder) -> None:
    concrete = "Concrete_d6d0c5"
    plaster = "Plaster_e4ddd2"
    stone_dark = "Stone_6f6d68"
    stone_light = "Stone_bab2a4"
    metal_dark = "Metal_444b52"
    metal_light = "Metal_7d848b"
    glass = "Glass_7c98a8"
    glass_lit = "GlassLit_f4d898"
    roof = "Roof_787c80"

    # Main facade faces Carrera 10 / Plaza Ciudad Victoria (+Z local = Blender -Y)
    w, d = 118.0, 128.0

    # 1. Ground plinth & continuous commercial arcade sidewalk along Carrera 10
    cbox(b, stone_dark, 0, 0, -0.35, w + 1.4, d + 1.4, 0.7)
    cbox(b, stone_light, 0, -d / 2 - 1.6, 0.15, w - 4.0, 3.2, 0.3)

    # 2. Recessed ground-floor retail gallery & double-height glazed entrance pavilions
    cbox(b, stone_dark, 0, 1.2, 2.3, w - 3.6, d - 2.6, 4.6)
    cbox(b, glass, 0, -d / 2 + 1.5, 2.6, 68.0, 0.4, 4.4)
    for gx in (-24.0, 0.0, 24.0):
        cbox(b, glass_lit, gx, -d / 2 + 1.3, 2.2, 12.0, 0.25, 3.6)

    # Corner glazed entrance towers at Calle 16 (-X) and Calle 18 (+X)
    for sx in (-1, 1):
        cx = sx * (w / 2 - 9.0)
        cbox(b, concrete, cx, -d / 2 + 2.5, 7.6, 17.5, 9.0, 15.2)
        cbox(b, glass, cx, -d / 2 - 1.8, 7.2, 13.0, 0.5, 11.4)
        cbox(b, metal_dark, cx, -d / 2 - 2.1, 14.5, 18.8, 2.2, 0.6)

    # Deep cantilevered pedestrian canopy & structural colonnade along Carrera 10
    cbox(b, metal_dark, 0, -d / 2 - 1.4, 4.9, 84.0, 5.2, 0.48)
    cbox(b, metal_light, 0, -d / 2 - 3.8, 5.05, 84.2, 0.45, 0.55)
    for ix in range(-4, 5):
        cbox(b, concrete, ix * 10.0, -d / 2 - 3.2, 2.45, 0.75, 0.75, 4.9)

    # 3. Upper levels (levels 2-3): articulated bays, horizontal louvers & upper gallery glazing
    cbox(b, plaster, 0, 1.8, 8.8, w - 1.6, d - 4.0, 8.4)
    cbox(b, glass, 0, -d / 2 + 0.1, 8.6, 74.0, 0.3, 4.8)
    for lz in (6.8, 8.2, 9.6, 11.0):
        cbox(b, metal_light, 0, -d / 2 - 0.35, lz, 76.0, 0.7, 0.18)

    # Vertical structural ribs along front and side streets (Calle 16 / Calle 18)
    for ix in range(-5, 6):
        cbox(b, concrete, ix * 10.5, -d / 2 + 0.1, 6.8, 1.2, 1.1, 13.4)
    for side in (-1, 1):
        for iy in range(-4, 5):
            wy = iy * 12.0
            cbox(b, concrete, side * (w / 2 - 0.15), wy, 6.8, 1.1, 1.1, 13.4)
            cbox(b, glass, side * (w / 2 - 0.65), wy + 6.0, 2.5, 0.3, 8.2, 3.8)
            cbox(b, glass, side * (w / 2 - 0.65), wy + 6.0, 8.8, 0.3, 8.2, 2.8)
            cbox(b, metal_dark, side * (w / 2 - 0.35), wy + 6.0, 10.4, 0.85, 8.8, 0.25)

    # 4. Rooftop parapet, vaulted skylights & mechanical penthouses
    cbox(b, roof, 0, 1.8, 13.1, w - 1.8, d - 4.2, 0.25)
    cbox(b, concrete, 0, -d / 2 + 0.4, 13.6, w - 1.6, 0.7, 1.1)
    cbox(b, concrete, 0, d / 2 - 0.3, 13.6, w - 1.6, 0.7, 1.1)
    for side in (-1, 1):
        cbox(b, concrete, side * (w / 2 - 0.9), 1.8, 13.6, 0.7, d - 4.2, 1.1)

    for sy in (-30.0, 0.0, 30.0):
        gable_skylight(b, metal_dark, glass, 0, sy, 13.2, 58.0, 7.2, 2.2)

    cbox(b, metal_light, -26.0, 20.0, 14.3, 16.0, 12.0, 2.4)
    cbox(b, metal_light, 26.0, 22.0, 14.1, 14.0, 10.0, 2.0)


bpy.ops.wm.read_factory_settings(use_empty=True)
builder = Builder("ExitoVictoria")
build_exito_victoria(builder)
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
print("EXITO_VICTORIA " + json.dumps({
    "triangles": builder.tri_count(),
    "materials": len(obj.data.materials),
    "bytes": os.path.getsize(OUT),
    "size_m": [round(max(xs) - min(xs), 2), round(max(zs) - min(zs), 2), round(max(ys) - min(ys), 2)],
}))
