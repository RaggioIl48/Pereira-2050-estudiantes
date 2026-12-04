"""Builds the Cathedral / Plaza de Bolívar scene geometry in Blender and exports one FBX.

Run from experiments/unity-catedral-urp:
  blender --background --factory-startup --python-exit-code 1 --python pipeline/build_models.py

Input : pipeline/generated/layout.json (from export_layout.mjs)
Output: Assets/Models/Generated/pereira_catedral.fbx and pipeline/generated/model_stats.json
"""
import json
import math
import os
import random
import sys
import time

import bmesh
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import buildings as bk  # noqa: E402
import cathedral as cath  # noqa: E402
import props  # noqa: E402
from meshkit import Builder, Frame, Z, frame_at, get_material, reproject_uvs  # noqa: E402

ROOT = os.path.dirname(HERE)
LAYOUT = os.path.join(HERE, "generated", "layout.json")
OUT_FBX = os.path.join(ROOT, "Assets", "Models", "Generated", "pereira_catedral.fbx")
OUT_STATS = os.path.join(HERE, "generated", "model_stats.json")

SIDEWALK_H = 0.15
PLAZA_H = 0.30
EYE = 1.65
DETAIL_FULL_R = 105.0
DETAIL_LITE_R = 150.0

t0 = time.time()
bpy.ops.wm.read_factory_settings(use_empty=True)
layout = json.load(open(LAYOUT, encoding="utf8"))
rng = random.Random(2050)
CENTER = Vector((layout["center"]["x"], -layout["center"]["z"]))
EXTENT = layout["radius"] + 25.0


def to_bl(p):
    return Vector((p[0], -p[1]))


# -- plaza frame (same construction as plazaFurnitureLayout in the Three.js project) -------------
plaza_area = next(a for a in layout["areas"] if a["type"] == "plaza")
plaza_poly, _ = bk.clean_polygon(plaza_area["polygon"])
_n = len(plaza_poly)
_tw = sum(plaza_poly[i].x * plaza_poly[(i + 1) % _n].y - plaza_poly[(i + 1) % _n].x * plaza_poly[i].y for i in range(_n))
PC = Vector((
    sum((plaza_poly[i].x + plaza_poly[(i + 1) % _n].x) * (plaza_poly[i].x * plaza_poly[(i + 1) % _n].y - plaza_poly[(i + 1) % _n].x * plaza_poly[i].y) for i in range(_n)) / (3 * _tw),
    sum((plaza_poly[i].y + plaza_poly[(i + 1) % _n].y) * (plaza_poly[i].x * plaza_poly[(i + 1) % _n].y - plaza_poly[(i + 1) % _n].x * plaza_poly[i].y) for i in range(_n)) / (3 * _tw),
))
ANG = math.radians(-7.0)
PF = Frame((PC.x, PC.y, 0), (math.cos(ANG), math.sin(ANG), 0), (math.sin(ANG), -math.cos(ANG), 0))


def plaza_xy(u, v):
    p = PF.p(u, v, 0)
    return Vector((p.x, p.y))


# -- footprints ------------------------------------------------------------------------------------
entries = []
for bld in layout["buildings"]:
    poly, area = bk.clean_polygon(bld["footprint"])
    if len(poly) < 3 or area < 6:
        continue
    xs, ys = [p.x for p in poly], [p.y for p in poly]
    entries.append({"b": bld, "poly": poly, "bbox": (min(xs), min(ys), max(xs), max(ys)), "c": Vector((sum(xs) / len(xs), sum(ys) / len(ys)))})
ANNEX = {"id": "cathedral_annex", "height": 9.0, "archetype": None, "wall": "Plaster_e2c9b9", "footprint": [[-126.9, -29.4], [-130.4, -13.8], [-96.5, -10.06], [-94.24, -28.31]]}


def in_any_building(p, margin=0.0):
    for e in entries:
        x0, y0, x1, y1 = e["bbox"]
        if x0 - margin <= p.x <= x1 + margin and y0 - margin <= p.y <= y1 + margin:
            if bk.point_in_poly(p, e["poly"]):
                return True
            if margin:
                for dx, dy in ((margin, 0), (-margin, 0), (0, margin), (0, -margin)):
                    if bk.point_in_poly(p + Vector((dx, dy)), e["poly"]):
                        return True
    return False


# -- roads -----------------------------------------------------------------------------------------
roads = []
for r in layout["roads"]:
    pts = [to_bl(p) for p in r["nodes"]]
    if r["bridge"] or len(pts) < 2:
        continue
    length = sum((pts[i + 1] - pts[i]).length for i in range(len(pts) - 1))
    roads.append({"type": r["type"], "label": r["label"] or "", "w": max(float(r["width"]), 6.0) if r["type"] != "peatonal" else float(r["width"]), "pts": pts, "len": length})
car_roads = [r for r in roads if r["type"] != "peatonal"]


def walk(pts, step, start=0.0):
    """Yields (position, unit direction) every `step` metres along a polyline."""
    d_next = start
    travelled = 0.0
    for i in range(len(pts) - 1):
        seg = pts[i + 1] - pts[i]
        length = seg.length
        if length < 1e-6:
            continue
        direction = seg / length
        while d_next <= travelled + length:
            yield pts[i] + direction * (d_next - travelled), direction
            d_next += step() if callable(step) else step
        travelled += length


def on_road(p, margin=0.3):
    for r in car_roads:
        half = r["w"] / 2 + margin
        for i in range(len(r["pts"]) - 1):
            a, c = r["pts"][i], r["pts"][i + 1]
            seg = c - a
            t = max(0.0, min(1.0, (p - a).dot(seg) / max(1e-9, seg.length_squared)))
            if (a + seg * t - p).length < half:
                return True
    return False


# == ground ========================================================================================
ground = Builder("Ground")
E = EXTENT
ground.face([(-E + CENTER.x, -E + CENTER.y, 0), (E + CENTER.x, -E + CENTER.y, 0), (E + CENTER.x, E + CENTER.y, 0), (-E + CENTER.x, E + CENTER.y, 0)], "Asphalt_4a4b4d", Z)

slab_b = Builder("SidewalkSlab")
slab_b.box(Frame((CENTER.x, CENTER.y, 0), (1, 0, 0), (0, 1, 0)), -E, E, -E, E, -0.2, SIDEWALK_H, "Sidewalk_c4beb2")
slab = slab_b.to_object()
cut_b = Builder("RoadCutter")
for r in car_roads:
    half = r["w"] / 2
    for i in range(len(r["pts"]) - 1):
        a, c = r["pts"][i], r["pts"][i + 1]
        d = c - a
        if d.length < 0.05:
            continue
        ex = d.normalized()
        cut_b.box(Frame((a.x, a.y, 0), (ex.x, ex.y, 0), (-ex.y, ex.x, 0)), 0, d.length, -half, half, -1.0, 1.0, "Asphalt_4a4b4d")
    for p in r["pts"]:
        cut_b.cyl(Frame((p.x, p.y, 0), (1, 0, 0), (0, 1, 0)), 0, 0, -1.0, 1.0, half, half, 14, "Asphalt_4a4b4d", cap_top=True, cap_bot=True)
cutter = cut_b.to_object()
mod = slab.modifiers.new("roads", "BOOLEAN")
mod.operation = "DIFFERENCE"
mod.object = cutter
mod.solver = "EXACT"
mod.use_self = True
depsgraph = bpy.context.evaluated_depsgraph_get()
cut_mesh = bpy.data.meshes.new_from_object(slab.evaluated_get(depsgraph))
boolean_ok = len(cut_mesh.polygons) > 12
sidewalk = bpy.data.objects.new("Sidewalks", cut_mesh)
bpy.context.scene.collection.objects.link(sidewalk)
bpy.data.objects.remove(slab)
bpy.data.objects.remove(cutter)
cut_mesh.materials.clear()
cut_mesh.materials.append(get_material("Sidewalk_c4beb2"))
cut_mesh.materials.append(get_material("Curb_a7a39a"))
bm = bmesh.new()
bm.from_mesh(cut_mesh)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -0.5], context="FACES")
for f in bm.faces:
    f.material_index = 0 if f.normal.z > 0.5 else 1
    f.smooth = False
bm.to_mesh(cut_mesh)
bm.free()
cut_mesh.update()
reproject_uvs(sidewalk)
print(f"sidewalk boolean ok={boolean_ok} polys={len(cut_mesh.polygons)}")

# pedestrian streets, lane markings, crosswalks
for k, r in enumerate(roads):
    if r["type"] == "peatonal":
        half = r["w"] / 2
        for i in range(len(r["pts"]) - 1):
            a, c = r["pts"][i], r["pts"][i + 1]
            d = c - a
            if d.length < 0.05:
                continue
            ex = d.normalized()
            fr = Frame((a.x, a.y, 0), (ex.x, ex.y, 0), (-ex.y, ex.x, 0))
            h = SIDEWALK_H + 0.012 + 0.002 * (k % 3)
            ground.face([fr.p(0, -half, h), fr.p(d.length, -half, h), fr.p(d.length, half, h), fr.p(0, half, h)], "Cobble_b9b0a2", Z)
        continue
    if r["w"] >= 7.0 and r["len"] > 18:
        for p, d in walk(r["pts"], 8.0, 5.0):
            fr = Frame((p.x, p.y, 0), (d.x, d.y, 0), (-d.y, d.x, 0))
            ground.face([fr.p(0, -0.07, 0.012), fr.p(3.0, -0.07, 0.012), fr.p(3.0, 0.07, 0.012), fr.p(0, 0.07, 0.012)], "Marking_e6e3d8", Z)
    if r["len"] > 34:
        for end in (0, 1):
            pts = r["pts"] if end == 0 else list(reversed(r["pts"]))
            p, d = next(walk(pts, 1000.0, 7.5))
            if (p - PC).length > 110:
                continue
            fr = Frame((p.x, p.y, 0), (d.x, d.y, 0), (-d.y, d.x, 0))
            n = int((r["w"] - 0.6) / 0.95)
            for s in range(n):
                o = -r["w"] / 2 + 0.5 + s * (r["w"] - 1.0) / max(1, n - 1)
                ground.face([fr.p(0, o - 0.25, 0.013), fr.p(3.2, o - 0.25, 0.013), fr.p(3.2, o + 0.25, 0.013), fr.p(0, o + 0.25, 0.013)], "Marking_e6e3d8", Z)

# plaza slab and paving pattern
ground.prism([(p.x, p.y) for p in plaza_poly], 0.0, PLAZA_H, "Stone_a59e90", "Paving_d9d0c2")
uv = [((p - PC).dot(Vector((PF.ex.x, PF.ex.y))), (p - PC).dot(Vector((PF.ey.x, PF.ey.y)))) for p in plaza_poly]
us, vs = sorted(u for u, _ in uv), sorted(v for _, v in uv)
U0, U1, V0, V1 = us[1] + 1.8, us[2] - 1.8, vs[1] + 1.8, vs[2] - 1.8
band = "Stone_ece5d6"
bh = PLAZA_H + 0.006


def plaza_band(u0, u1, v0, v1, mat=band, h=bh):
    ground.face([PF.p(u0, v0, h), PF.p(u1, v0, h), PF.p(u1, v1, h), PF.p(u0, v1, h)], mat, Z)


for u0, u1, v0, v1 in ((U0, U1, V0, V0 + 0.9), (U0, U1, V1 - 0.9, V1), (U0, U0 + 0.9, V0 + 0.9, V1 - 0.9), (U1 - 0.9, U1, V0 + 0.9, V1 - 0.9)):
    plaza_band(u0, u1, v0, v1)
step = 9.6
k = 1
while k * step < max(U1, -U0):
    for s in (-1, 1):
        u = s * k * step
        if U0 + 2 < u < U1 - 2:
            for v0, v1 in ((V0 + 0.9, -10.5), (10.5, V1 - 0.9)) if abs(u) < 10.5 else ((V0 + 0.9, V1 - 0.9),):
                plaza_band(u - 0.22, u + 0.22, v0, v1)
        if V0 + 2 < u < V1 - 2:
            for u0, u1 in ((U0 + 0.9, -10.5), (10.5, U1 - 0.9)) if abs(u) < 10.5 else ((U0 + 0.9, U1 - 0.9),):
                plaza_band(u0, u1, u - 0.22, u + 0.22, h=bh + 0.002)
    k += 1
for u0, u1, v0, v1 in ((-10.5, 10.5, -10.5, -9.9), (-10.5, 10.5, 9.9, 10.5), (-10.5, -9.9, -9.9, 9.9), (9.9, 10.5, -9.9, 9.9)):
    plaza_band(u0, u1, v0, v1, "Stone_8f8778", bh + 0.004)
plaza_band(-9.9, 9.9, -9.9, 9.9, "Cobble_cfc6b6", bh + 0.001)

# == buildings =====================================================================================
others_all = [(e["bbox"], e["poly"]) for e in entries]
bld_builders = {"Buildings_Plaza": Builder("Buildings_Plaza")}
counts = {"full": 0, "lite": 0, "flat": 0}
cathedral_poly = None
for idx, e in enumerate(entries):
    bld = e["b"]
    if bld["id"] == layout["cathedralId"]:
        cathedral_poly = e["poly"]
        continue
    dist = (e["c"] - PC).length
    if bld.get("archetype") or dist < DETAIL_FULL_R:
        detail = 2
        counts["full"] += 1
    elif dist < DETAIL_LITE_R:
        detail = 1
        counts["lite"] += 1
    else:
        detail = 0
        counts["flat"] += 1
    if bld.get("archetype"):
        name = "Buildings_Plaza"
    else:
        name = f"Buildings_Q{(1 if e['c'].x > PC.x else 0) + (2 if e['c'].y > PC.y else 0)}"
    builder = bld_builders.setdefault(name, Builder(name))
    others = others_all[:idx] + others_all[idx + 1 :]
    bk.build_building(builder, bld, others, detail)
bk.build_building(bld_builders["Buildings_Plaza"], ANNEX, [], 2, forced_kind="republican")

cathedral_b = Builder("Cathedral")
front = Vector((0.9913, -0.1317))
CATH = cath.build_cathedral(cathedral_b, (-53.95, 35.8), front)

# == props =========================================================================================
hard = Builder("Props_Hard")
smooth = Builder("Props_Smooth", smooth=True)
veg = Builder("Vegetation", smooth=True)
vehicles = Builder("Vehicles", smooth=True)
people = Builder("People", smooth=True)

mon_angle = math.atan2(PF.ex.y, PF.ex.x) + math.pi
props.monument(hard, smooth, frame_at(PC.x, PC.y, mon_angle, PLAZA_H))

PLANTERS = [(-28, -27, "shade"), (-16.5, -27, "palm"), (16.5, -27, "palm"), (28, -27, "shade"), (-28, -16, "palm"), (-16.5, -16, "shade"), (16.5, -16, "shade"), (28, -16, "palm"),
            (-28, 16, "palm"), (-16.5, 16, "shade"), (16.5, 16, "shade"), (28, 16, "palm"), (-28, 27, "shade"), (-16.5, 27, "palm"), (16.5, 27, "palm"), (28, 27, "shade")]
kiosk = to_bl((22.63, 3.43))
plaza_angle = math.atan2(PF.ex.y, PF.ex.x)
planter_centres = []
for i, (u, v, variant) in enumerate(PLANTERS):
    p = plaza_xy(u, v)
    if not bk.point_in_poly(p, plaza_poly) or (p - kiosk).length < 7.5:
        continue
    planter_centres.append(p)
    fr = frame_at(p.x, p.y, plaza_angle, PLAZA_H)
    props.planter(hard, veg, fr, rng)
    tree_fr = frame_at(p.x, p.y, rng.uniform(0, 6.28), PLAZA_H + 0.5)
    if variant == "palm":
        props.palm(veg, tree_fr, rng, 7.8 + rng.uniform(-0.6, 0.8))
    else:
        props.shade_tree(veg, tree_fr, rng, 4.6 + rng.uniform(-0.3, 0.5), 3.6 + rng.uniform(-0.3, 0.5))
    bv = v + (3.05 if v < 0 else -3.05)
    bp = plaza_xy(u, bv)
    if bk.point_in_poly(bp, plaza_poly):
        props.bench(hard, frame_at(bp.x, bp.y, plaza_angle + (0 if v < 0 else math.pi), PLAZA_H))
        if i % 2 == 0:
            tp = plaza_xy(u + 1.7, bv)
            props.trash_bin(smooth, frame_at(tp.x, tp.y, 0, PLAZA_H))
for u, v in ((-9.5, -8.5), (9.5, -8.5), (-9.5, 8.5), (9.5, 8.5), (-31, -8.5), (-31, 8.5), (31, -8.5), (31, 8.5), (-8.5, -31), (8.5, -31), (-8.5, 31), (8.5, 31), (-38, -36), (38, -36), (-38, 36), (38, 36)):
    p = plaza_xy(u, v)
    if bk.point_in_poly(p, plaza_poly) and (p - kiosk).length > 6:
        props.lamp(hard, smooth, frame_at(p.x, p.y, 0, PLAZA_H), 4.4)
for i in range(len(plaza_poly)):
    a, c = plaza_poly[i], plaza_poly[(i + 1) % len(plaza_poly)]
    inward = (PC - (a + c) / 2).normalized()
    n = int((c - a).length / 4.5)
    for s in range(1, n):
        if s % 6 in (0, 1):
            continue
        p = a + (c - a) * s / n + inward * 0.7
        props.bollard(smooth, frame_at(p.x, p.y, 0, PLAZA_H))
for v in (-3.5, 0.0, 3.5):
    p = plaza_xy(U1 - 4.5, v)
    props.flagpole(hard, smooth, frame_at(p.x, p.y, plaza_angle + math.pi / 2 + 0.3, PLAZA_H))
for u, v in ((-34, -6), (-35, 22), (34, -22), (5, 38), (-6, -39)):
    p = plaza_xy(u, v)
    if bk.point_in_poly(p, plaza_poly):
        props.vendor_cart(hard, smooth, frame_at(p.x, p.y, rng.uniform(0, 6.28), PLAZA_H), rng)

# people on the plaza
placed = 0
tries = 0
while placed < 60 and tries < 2000:
    tries += 1
    u, v = rng.uniform(U0, U1), rng.uniform(V0, V1)
    p = plaza_xy(u, v)
    if math.hypot(u, v) < 9.5 or any((p - c).length < 3.6 for c in planter_centres) or (p - kiosk).length < 5:
        continue
    a = rng.uniform(0, 6.28)
    if rng.random() < 0.3:
        props.person(people, frame_at(p.x, p.y, a, PLAZA_H), rng, walking=False)
        q = p + Vector((math.cos(a), math.sin(a))) * 0.75
        props.person(people, frame_at(q.x, q.y, a + math.pi, PLAZA_H), rng, walking=False)
        placed += 2
    else:
        props.person(people, frame_at(p.x, p.y, a, PLAZA_H), rng)
        placed += 1

# street side: trees, lamps, pedestrians, vehicles
street_people = street_trees = street_lamps = cars = 0
for ri, r in enumerate(car_roads):
    if r["len"] < 12:
        continue
    half = r["w"] / 2
    for side in (-1, 1):
        for p, d in walk(r["pts"], lambda: rng.uniform(5.0, 9.0), rng.uniform(2, 6)):
            q = p + Vector((-d.y, d.x)) * side * (half + 1.5)
            if (q - PC).length > 165 or in_any_building(q, 0.9) or on_road(q, 0.5):
                continue
            inside_plaza = bk.point_in_poly(q, plaza_poly)
            roll = rng.random()
            h = PLAZA_H if inside_plaza else SIDEWALK_H
            if roll < 0.14 and not inside_plaza and not in_any_building(q, 2.0):
                props.shade_tree(veg, frame_at(q.x, q.y, rng.uniform(0, 6.28), h), rng, rng.uniform(3.0, 3.8), rng.uniform(2.0, 2.7))
                street_trees += 1
            elif roll < 0.24 and not inside_plaza:
                props.lamp(hard, smooth, frame_at(q.x, q.y, 0, h), 6.0)
                street_lamps += 1
            elif roll < 0.5 and (q - PC).length < 120:
                a = math.atan2(d.y, d.x) + (0 if rng.random() < 0.5 else math.pi) + rng.uniform(-0.2, 0.2)
                props.person(people, frame_at(q.x, q.y, a, h), rng)
                street_people += 1
    if r["len"] < 24:
        continue
    forward = (ri % 2) == 0
    pts = r["pts"] if forward else list(reversed(r["pts"]))
    lanes = (half / 2, -half / 2) if r["w"] >= 7.0 else (0.0,)
    for li, lane in enumerate(lanes):
        lane_pts = pts if li == 0 else list(reversed(pts))
        for p, d in walk(lane_pts, lambda: rng.uniform(9.0, 22.0), rng.uniform(11.0, 16.0)):
            if rng.random() < 0.35 or (p - lane_pts[-1]).length < 12 or (p - PC).length > 170:
                continue
            q = p + Vector((d.y, -d.x)) * abs(lane)
            fr = frame_at(q.x, q.y, math.atan2(d.y, d.x), 0)
            if cars % 17 == 9 and r["w"] >= 7.0:
                props.bus(vehicles, fr, rng)
            else:
                props.car(vehicles, fr, rng)
            cars += 1

# == objects, cameras, export ======================================================================
objects = [sidewalk]
stats = {"sidewalks": len(sidewalk.data.polygons)}
for builder in [ground, cathedral_b, hard, smooth, veg, vehicles, people] + list(bld_builders.values()):
    obj = builder.to_object()
    if obj:
        objects.append(obj)
        stats[builder.name] = builder.tri_count()


def camera(name, pos, look, pitch=None, fov=70, eye=PLAZA_H + EYE):
    p = Vector((pos[0], -pos[1], eye))
    if pitch is None:
        target = Vector((look[0], -look[1], look[2]))
    else:
        flat = Vector((look[0] - pos[0], -(look[1] - pos[1]), 0)).normalized()
        target = p + flat * 100 + Z * 100 * math.tan(pitch)
    for prefix, co in (("CAM", p), ("TGT", target)):
        empty = bpy.data.objects.new(f"{prefix}_{name}_fov{fov}", None)
        empty.location = co
        bpy.context.scene.collection.objects.link(empty)


# Same viewpoints as tests/e2e/plaza-bolivar.spec.ts (docs/evidence/G1/AG-PLAZA-1/after-metrics.json).
camera("02-frente-occidental-catedral", (-12, -16), (-75, -24), 0.1205)
camera("03-frente-norte-carrera7", (4, 16), (6, -66), 0.1415)
camera("04-frente-oriental-calle19", (-14, 14), (62, 14), 0.1205)
camera("05-frente-sur-carrera8", (-8, -10), (-10, 80), 0.1415)
camera("06-monumento-y-catedral", (16, -8), (-75, -26), 0.0995)
camera("07-plaza-oblicua-benchmark", (55, 115), (-8, -5, 0.0), None, fov=45, eye=90.0)

os.makedirs(os.path.dirname(OUT_FBX), exist_ok=True)
bpy.ops.export_scene.fbx(
    filepath=OUT_FBX,
    use_selection=False,
    object_types={"MESH", "EMPTY"},
    apply_scale_options="FBX_SCALE_UNITS",
    axis_forward="-Z",
    axis_up="Y",
    bake_space_transform=True,
    mesh_smooth_type="OFF",
    use_triangles=True,
    use_tspace=False,
    add_leaf_bones=False,
    bake_anim=False,
)
stats.update({
    "buildings": counts,
    "streetTrees": street_trees,
    "streetLamps": street_lamps,
    "streetPeople": street_people,
    "plazaPeople": placed,
    "vehicles": cars,
    "materials": len(bpy.data.materials),
    "sidewalkBooleanOk": boolean_ok,
    "fbxBytes": os.path.getsize(OUT_FBX),
    "seconds": round(time.time() - t0, 1),
    "blender": bpy.app.version_string,
})
json.dump(stats, open(OUT_STATS, "w", encoding="utf8"), indent=2)
print("STATS " + json.dumps(stats))
