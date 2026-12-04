"""Exports the Bolivar Desnudo monument of Plaza de Bolivar as the bundled GLB (PLAZA-1).

Run from the repository root:
  blender --background --factory-startup --python-exit-code 1 --python art/plaza-bolivar/build_bolivar_monument.py
Optional preview renders (Workbench) of the exported model:
  set BOLIVAR_PREVIEW=<folder> before running.

A stylised interpretation for orientation, not a replica of the sculpture (Rodrigo Arenas
Betancourt, 1963). Composition taken from public photographs listed in
docs/evidence/G1/PLAZA-SALTO/PLAZA-1/README.md: a low stone plinth; a twisted, fluted bronze stem
that opens into shell-like ribbed fans; on top, the horse leaping forward with the rider stretched
along its neck, one arm reaching forward with a streaming flame. Dimensions are estimates (class E)
from people in the photographs; the footprint keeps BOLIVAR_MONUMENT_SPEC (9.6 x 4.8 m).

Axes: monument space is x = leap direction, y = up, z = depth. Blender gets (x, -z, y), so the
glTF export (Y up) restores x, y, z: local +X is the leap direction, as the procedural monument.
Origin: centre of the plinth footprint at ground level. Units: metres. Materials keep the
Kind_RRGGBB names that src/scene/materials/surfaceMaterials.ts maps to PBR surfaces; no images.
"""
import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "experiments", "unity-catedral-urp", "pipeline"))

from meshkit import Builder  # noqa: E402

MONUMENT_ID = "bolivar-pedestal"
OUT = os.path.join(ROOT, "public", "models", "plaza-bolivar", "bolivar-desnudo.glb")
PREVIEW = os.environ.get("BOLIVAR_PREVIEW")

PLINTH_LENGTH = 9.6  # x, BOLIVAR_MONUMENT_SPEC.width
PLINTH_DEPTH = 4.8   # z, BOLIVAR_MONUMENT_SPEC.depth
PLINTH_HEIGHT = 1.2  # estimated: people sit on its edge in the photographs
PLINTH_SINK = 0.3    # below ground, so a gentle slope never shows a gap
TRIANGLE_BUDGET = 25000  # guide section 8.6

BRONZE = "Bronze_8a7556"        # horse, rider and flame: brown bronze, lightened for the scene light
BRONZE_STEM = "Bronze_6e6046"   # stem and fans: a shade darker, as in the photographs
STONE_SIDE = "Stone_67645e"     # dark granite sides
STONE_TOP = "Stone_bcb8ae"      # light polished top


def B(x, y, z):
    """Monument space to Blender space."""
    return Vector((x, -z, y))


def bake(obj):
    """Applies the modifier stack through the depsgraph and returns a plain mesh object."""
    depsgraph = bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(depsgraph))
    name = obj.name
    bpy.data.objects.remove(obj, do_unlink=True)
    baked = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(baked)
    return baked


def material(name):
    found = bpy.data.materials.get(name)
    if found:
        return found
    created = bpy.data.materials.new(name)
    created.metallic = 1.0 if name.startswith("Bronze_") else 0.0
    created.roughness = 0.4 if name.startswith("Bronze_") else 0.8
    return created


def finish(obj, material_name, smooth=True):
    obj.data.materials.clear()
    obj.data.materials.append(material(material_name))
    for polygon in obj.data.polygons:
        polygon.use_smooth = smooth
        polygon.material_index = 0
    return obj


def triangles(obj):
    return sum(len(p.vertices) - 2 for p in obj.data.polygons)


# ---------------------------------------------------------------------------------------------
# Organic parts: skin skeletons (vertex, radius) smoothed by subdivision.

def skin_figure(name, points, edges, levels=1):
    """points: list of ((x, y, z), radius or (rx, ry)); edges: index pairs. Index 0 is the root."""
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([B(*p) for p, _ in points], edges, [])
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.modifiers.new("skin", "SKIN")
    layer = mesh.skin_vertices[0]
    for i, (_, radius) in enumerate(points):
        rx, ry = radius if isinstance(radius, tuple) else (radius, radius)
        layer.data[i].radius = (rx, ry)
    layer.data[0].use_root = True
    sub = obj.modifiers.new("smooth", "SUBSURF")
    sub.levels = levels
    sub.render_levels = levels
    return bake(obj)


# Horse and rider are drawn around a body centre at y = 3.9 and then raised and enlarged, so that
# they rest on the fans and the whole monument reaches about 8 m, as estimated from the photographs.
FIGURE_SCALE = 1.1
FIGURE_LIFT = 0.55


def figure(position):
    x, y, z = position
    return (x * FIGURE_SCALE, (y - 3.9) * FIGURE_SCALE + 3.9 + FIGURE_LIFT, z * FIGURE_SCALE)


class Skeleton:
    def __init__(self, transform=None):
        self.points = []
        self.edges = []
        self.transform = transform

    def add(self, position, radius, parent=None):
        if self.transform:
            position = self.transform(position)
            radius = tuple(r * FIGURE_SCALE for r in radius) if isinstance(radius, tuple) else radius * FIGURE_SCALE
        self.points.append((position, radius))
        index = len(self.points) - 1
        if parent is not None:
            self.edges.append((parent, index))
        return index

    def chain(self, parent, *joints):
        for position, radius in joints:
            parent = self.add(position, radius, parent)
        return parent


def horse():
    """About 2.2 times life size: a body of about 3.4 m, long legs stretched in the leap."""
    s = Skeleton(figure)
    croup = s.add((-1.6, 4.0, 0.0), (0.6, 0.55))
    tail = s.chain(croup, ((-2.15, 4.15, 0.0), 0.24), ((-2.75, 4.5, 0.0), 0.24), ((-3.3, 4.85, 0.0), 0.18),
                   ((-3.7, 5.15, 0.0), 0.08))
    # Tail strands streaming up and back, close together so they read as one flowing mass.
    for dz, dy in ((-0.09, 0.18), (0.09, 0.1), (0.0, 0.3)):
        s.chain(tail - 2, ((-3.2, 4.9 + dy, dz), 0.15), ((-3.65, 5.25 + dy, dz * 1.2), 0.06))
    loin = s.add((-0.85, 4.05, 0.0), (0.6, 0.6), croup)
    barrel = s.add((-0.1, 3.95, 0.0), (0.68, 0.66), loin)
    chest = s.add((0.6, 4.0, 0.0), (0.62, 0.64), barrel)
    # Thick neck arched upwards; head lowered forward, with forehead, jaw and muzzle.
    neck = s.chain(chest, ((1.1, 4.35, 0.0), (0.44, 0.55)), ((1.55, 4.7, 0.0), (0.36, 0.46)))
    poll = s.add((1.95, 4.85, 0.0), 0.27, neck)
    s.chain(poll, ((2.25, 4.6, 0.0), (0.25, 0.32)), ((2.5, 4.2, 0.0), (0.2, 0.25)), ((2.6, 4.02, 0.0), (0.17, 0.19)))
    for side in (-1, 1):
        s.chain(poll, ((1.95, 5.15, side * 0.15), 0.07), ((1.9, 5.35, side * 0.16), 0.02))
        # Hind legs thrust back in the leap.
        s.chain(croup, ((-1.45, 3.7, side * 0.36), 0.4), ((-1.95, 3.25, side * 0.4), 0.27),
                ((-2.65, 3.05, side * 0.42), 0.17), ((-3.3, 2.85, side * 0.42), 0.12),
                ((-3.55, 2.8, side * 0.42), 0.14))
        # Forelegs folded under the chest.
        s.chain(chest, ((0.75, 3.62, side * 0.34), 0.42), ((0.9, 3.15, side * 0.4), 0.29),
                ((1.55, 3.0, side * 0.4), 0.21), ((1.35, 2.62, side * 0.4), 0.15),
                ((1.15, 2.5, side * 0.4), 0.17))
    # Mane: a flattened ridge along the neck.
    s.chain(chest, ((0.95, 4.85, 0.0), (0.06, 0.2)), ((1.45, 5.15, 0.0), (0.06, 0.22)), ((1.85, 5.15, 0.0), (0.05, 0.14)))
    return skin_figure("Caballo", s.points, s.edges, levels=1)


def rider():
    """Lying along the neck, above the horse's back; radii only shrink towards hands and feet."""
    s = Skeleton(figure)
    pelvis = s.add((-0.45, 4.95, 0.0), (0.34, 0.3))
    chest = s.chain(pelvis, ((0.1, 5.12, 0.0), 0.3), ((0.65, 5.35, 0.0), (0.38, 0.34)))
    s.chain(chest, ((1.0, 5.55, 0.0), 0.15), ((1.22, 5.72, 0.0), 0.24), ((1.38, 5.82, 0.0), 0.19))
    # Right arm reaching forward and up, holding the flame; left hand on the mane.
    hand = s.chain(chest, ((0.85, 5.5, -0.32), 0.17), ((1.45, 5.95, -0.36), 0.14), ((2.0, 6.35, -0.34), 0.11),
                   ((2.2, 6.48, -0.32), 0.1))
    s.chain(chest, ((0.85, 5.42, 0.34), 0.17), ((1.3, 5.15, 0.46), 0.14), ((1.7, 5.0, 0.38), 0.11),
            ((1.85, 4.98, 0.32), 0.1))
    for side in (-1, 1):
        s.chain(pelvis, ((-0.35, 4.8, side * 0.3), 0.25), ((0.1, 4.4, side * 0.66), 0.19),
                ((-0.5, 3.95, side * 0.64), 0.13), ((-0.72, 3.9, side * 0.58), 0.1))
    figure_obj = skin_figure("Jinete", s.points, s.edges, levels=1)
    return figure_obj, s.points[hand][0]


def flame(hand):
    """Streaming flame or banner held forward: broad flattened blades fanning from the hand."""
    s = Skeleton()
    root = s.add(hand, 0.14)
    hx, hy, hz = hand
    # A dense core with broad blades close together, so it reads as one streaming mass.
    core = s.add((hx + 0.35, hy + 0.25, hz), (0.3, 0.16), root)
    for dx, dy, dz, length in ((1.0, 0.55, 0.06, 1.3), (1.15, 0.3, -0.06, 1.2), (0.8, 0.8, 0.1, 1.1),
                               (1.2, 0.48, -0.12, 1.4), (0.95, 0.38, 0.14, 1.0), (0.7, 0.95, -0.04, 0.95),
                               (1.1, 0.68, 0.02, 1.5), (0.9, 0.2, 0.0, 1.05)):
        mid = (hx + dx * 0.6, hy + dy * 0.6 + 0.1, hz + dz * 0.5)
        tip = (hx + dx * length, hy + dy * length, hz + dz)
        s.chain(core, (mid, (0.4, 0.1)), (tip, (0.04, 0.015)))
    return skin_figure("Llama", s.points, s.edges, levels=1)


# ---------------------------------------------------------------------------------------------
# Bronze stem and ribbed fans.

def grid_object(name, rows):
    """rows: list of rows of monument-space points; quads between consecutive rows."""
    bm = bmesh.new()
    verts = [[bm.verts.new(B(*p)) for p in row] for row in rows]
    for i in range(len(rows) - 1):
        for j in range(len(rows[i]) - 1):
            bm.faces.new((verts[i][j], verts[i][j + 1], verts[i + 1][j + 1], verts[i + 1][j]))
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def stem():
    """Twisted fluted column from the plinth up into the fans."""
    rows = []
    segments = 24
    for k in range(9):
        t = k / 8
        y = PLINTH_HEIGHT - 0.05 + t * 0.95
        cx = -0.3 - 0.08 * t
        radius = 0.55 - 0.1 * t
        row = []
        for j in range(segments + 1):
            phi = 2 * math.pi * j / segments
            r = radius * (1 + 0.13 * math.sin(8 * phi + 2.4 * t))
            row.append((cx + r * math.cos(phi), y, r * 0.85 * math.sin(phi)))
        rows.append(row)
    obj = grid_object("Tallo", rows)
    return finish(obj, BRONZE_STEM)


def fan(name, pivot, a0, a1, r_in, r_out, curl, ribs, flute, nu=8, nv=56, thickness=0.09):
    """Shell-like fan in the side plane: ribs radiate from the pivot; the sheet bows in depth (curl)."""
    px, py, pz = pivot
    rows = []
    for i in range(nu + 1):
        u = i / nu
        row = []
        for j in range(nv + 1):
            v = j / nv
            theta = math.radians(a0 + (a1 - a0) * v)
            outer = r_out(v) * (1 + 0.02 * math.sin(2 * math.pi * ribs * v))  # softly scalloped rim
            r = r_in + (outer - r_in) * u
            ridge = flute * (u ** 0.7) * math.sin(2 * math.pi * ribs * v)
            z = pz + curl(u, v) + ridge
            row.append((px + r * math.cos(theta), py + r * math.sin(theta), z))
        rows.append(row)
    obj = grid_object(name, rows)
    solid = obj.modifiers.new("solid", "SOLIDIFY")
    solid.thickness = thickness
    solid.offset = 0.0
    return finish(bake(obj), BRONZE_STEM)


def smoothstep(edge0, edge1, x):
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3 - 2 * t)


def fans():
    base_y = PLINTH_HEIGHT
    return [
        # Main shell: the inverted triangle seen from the side, rising higher towards the back.
        fan("Abanico", (-0.35, base_y + 0.55, 0.0), 32, 158, 0.35,
            lambda v: 2.4 + 1.8 * smoothstep(0.35, 1.0, v),
            lambda u, v: 1.1 * math.sin(math.pi * v) * u * u,
            ribs=26, flute=0.07, nu=9, nv=96),
        # Second shell flaring to the other side.
        fan("Abanico2", (-0.5, base_y + 0.75, -0.1), 55, 165, 0.35,
            lambda v: 2.2 + 1.4 * v,
            lambda u, v: -(1.0 * math.sin(math.pi * v) + 0.3 * v) * u * u,
            ribs=22, flute=0.07, nv=80),
        # Lower blade curling forward and outwards, near the plinth.
        fan("Ala", (-0.15, base_y + 0.3, 0.15), -22, 35, 0.35,
            lambda v: 1.9 + 0.8 * math.sin(math.pi * v),
            lambda u, v: 0.9 * u * u * (0.3 + v),
            ribs=14, flute=0.07, nv=56),
        # Breaking wave behind the hind quarters, curling over the back and outwards.
        fan("Ola", (-2.0, base_y + 2.0, 0.2), 95, 215, 0.25,
            lambda v: 1.7 - 0.5 * v,
            lambda u, v: 1.2 * u * u * v,
            ribs=16, flute=0.06, nv=64),
    ]


# ---------------------------------------------------------------------------------------------

def plinth():
    builder = Builder("Pedestal")
    hx, hz = PLINTH_LENGTH / 2, PLINTH_DEPTH / 2
    rect = [(-hx, -hz), (hx, -hz), (hx, hz), (-hx, hz)]
    builder.prism(rect, -PLINTH_SINK, PLINTH_HEIGHT - 0.06, STONE_SIDE, STONE_TOP)
    inset = 0.05
    top = [(-hx + inset, -hz + inset), (hx - inset, -hz + inset), (hx - inset, hz - inset), (-hx + inset, hz - inset)]
    builder.prism(top, PLINTH_HEIGHT - 0.06, PLINTH_HEIGHT, STONE_TOP, STONE_TOP)
    # Bronze plaques on both long sides (Blender y = -z).
    for side in (-1, 1):
        y0 = side * hz
        y1 = side * (hz + 0.04)
        plaque = [(-1.1, min(y0, y1)), (1.1, min(y0, y1)), (1.1, max(y0, y1)), (-1.1, max(y0, y1))]
        builder.prism(plaque, 0.35, 0.85, BRONZE_STEM, BRONZE_STEM)
    obj = builder.to_object()
    for polygon in obj.data.polygons:
        polygon.use_smooth = False
    return obj


def join(objects):
    for obj in bpy.context.selected_objects:
        obj.select_set(False)
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.join()
    return bpy.context.view_layer.objects.active


def render_previews(obj, folder):
    os.makedirs(folder, exist_ok=True)
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "MATERIAL"
    scene.render.resolution_x = 900
    scene.render.resolution_y = 700
    for mat in obj.data.materials:
        mat.diffuse_color = (0.33, 0.29, 0.22, 1) if mat.name.startswith("Bronze_") else (0.62, 0.6, 0.56, 1)
    camera_data = bpy.data.cameras.new("Cam")
    camera_data.lens = 40
    camera = bpy.data.objects.new("Cam", camera_data)
    bpy.context.collection.objects.link(camera)
    scene.camera = camera
    target = B(0.0, 3.6, 0.0)
    for label, position in (("lado", B(0.0, 4.0, 19.0)), ("tres-cuartos", B(12.0, 3.0, 13.0)), ("frente", B(18.0, 4.0, 0.0))):
        camera.location = position
        direction = target - camera.location
        camera.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = os.path.join(folder, f"monumento-{label}.png")
        bpy.ops.render.render(write_still=True)


bpy.ops.wm.read_factory_settings(use_empty=True)
parts = [plinth(), stem(), *fans()]
horse_obj = finish(horse(), BRONZE)
rider_obj, hand = rider()
parts += [horse_obj, finish(rider_obj, BRONZE), finish(flame(hand), BRONZE)]
counts = {obj.name: triangles(obj) for obj in parts}
monument = join(parts)
monument.name = "BolivarDesnudo"
monument["buildingId"] = MONUMENT_ID
total = triangles(monument)
if total > TRIANGLE_BUDGET:
    raise SystemExit(f"over budget: {total} triangles > {TRIANGLE_BUDGET}")

os.makedirs(os.path.dirname(OUT), exist_ok=True)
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
    use_selection=False,
)

xs = [v.co.x for v in monument.data.vertices]
ys = [v.co.y for v in monument.data.vertices]
zs = [v.co.z for v in monument.data.vertices]
print("BOLIVAR " + json.dumps({
    "triangles": total,
    "parts": counts,
    "materials": [m.name for m in monument.data.materials],
    "bytes": os.path.getsize(OUT),
    "size_m": [round(max(xs) - min(xs), 2), round(max(zs) - min(zs), 2), round(max(ys) - min(ys), 2)],
    "top_m": round(max(zs), 2),
    "x_range_m": [round(min(xs), 2), round(max(xs), 2)],
}))
if PREVIEW:
    render_previews(monument, PREVIEW)
