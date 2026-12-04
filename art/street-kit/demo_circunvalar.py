"""Isolated Avenida Circunvalar (Fundadores-La Julia) comparative demonstration.

Builds `art/street-kit/blend/demo_circunvalar_fundadores_la_julia.blend` containing:
- `Corridor_Context`: read-only approved Pereira modular buildings, urban elements, trees & vehicles
- `Street_BEFORE_a624352`: faithful baseline appearance of a624352 (raw asphalt_02 + grass edges)
- `Street_AFTER_Kit`: full Street Visual Kit applied (5 PBR sets, decals, 12 modular GLB elements)

Renders 6 comparative EEVEE captures (`03`..`08`) into `docs/evidence/G1/STREET-KIT-1/`.
NOTE: This is an isolated visual demonstration scene; it does not modify `src/`.
"""

from __future__ import annotations

import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

from materials import _load_packed_image, ensure_all_pbr_surface_materials  # noqa: E402
from studio_render import render_camera  # noqa: E402

TEX_DIR = os.path.join(HERE, "textures")
PUBLIC_DIR = os.path.join(ROOT, "public")
BLEND_DIR = os.path.join(HERE, "blend")
EVIDENCE_DIR = os.path.join(ROOT, "docs", "evidence", "G1", "STREET-KIT-1")


def _reset_scene() -> bpy.types.Collection:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    return scene.collection


def _setup_pereira_daylight() -> bpy.types.Collection:
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    if hasattr(scene.eevee, "taa_render_samples"):
        scene.eevee.taa_render_samples = 32
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"

    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.05

    world = bpy.data.worlds.new("CircunvalarWorld")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 0.85
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    sep_xyz = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tex_coord.outputs["Generated"], sep_xyz.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    cr = ramp.color_ramp
    cr.elements[0].position = 0.0
    cr.elements[0].color = (0.48, 0.56, 0.64, 1.0)
    cr.elements[1].position = 0.52
    cr.elements[1].color = (0.68, 0.80, 0.92, 1.0)
    e2 = cr.elements.new(0.82)
    e2.color = (0.36, 0.58, 0.86, 1.0)
    nt.links.new(sep_xyz.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])

    lcol = bpy.data.collections.new("Lighting")
    scene.collection.children.link(lcol)

    # Match `src/scene/rendering/SunLight.tsx` SUN_DIRECTION = (0.7, 0.64, -0.32) -> Blender (0.7, 0.32, 0.64)
    sun_data = bpy.data.lights.new("Pereira_Sun", type="SUN")
    sun_data.energy = 3.6
    sun_data.color = (1.0, 0.945, 0.84)  # #fff1d6
    sun_data.angle = math.radians(1.6)
    sun_obj = bpy.data.objects.new("Pereira_Sun", sun_data)
    # Light travels along -direction: vector from sun toward origin is (-0.70, -0.32, -0.64)
    travel_dir = Vector((-0.70, -0.32, -0.64)).normalized()
    sun_obj.rotation_euler = travel_dir.to_track_quat("-Z", "Y").to_euler()
    lcol.objects.link(sun_obj)

    fill_data = bpy.data.lights.new("Andean_SkyFill", type="AREA")
    fill_data.energy = 1200.0
    fill_data.color = (0.80, 0.90, 1.0)
    fill_data.size = 30.0
    fill_obj = bpy.data.objects.new("Andean_SkyFill", fill_data)
    fill_obj.location = (-25.0, -25.0, 18.0)
    fill_obj.rotation_euler = (Vector((0.0, 0.0, 1.0)) - fill_obj.location).to_track_quat("-Z", "Y").to_euler()
    lcol.objects.link(fill_obj)

    return lcol


def _make_simple_mat(name: str, rgb: tuple[float, float, float], roughness: float = 0.88) -> bpy.types.Material:
    mat = bpy.data.materials.get(name)
    if mat is not None:
        return mat
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (rgb[0], rgb[1], rgb[2], 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    return mat


def _make_baseline_asphalt_mat() -> bpy.types.Material:
    """Replicate a624352 `createAsphaltMaterial()` using public/textures/asphalt_02 at 5.0 m tile."""
    mat = bpy.data.materials.new("Baseline_a624352_Asphalt")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    coord = nt.nodes.new("ShaderNodeTexCoord")
    mapping = nt.nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (0.2, 0.2, 1.0)  # 1 / 5.0 m
    nt.links.new(coord.outputs["UV"], mapping.inputs["Vector"])

    tex_dir = os.path.join(PUBLIC_DIR, "textures", "asphalt_02")
    t_diff = nt.nodes.new("ShaderNodeTexImage")
    t_diff.image = _load_packed_image(os.path.join(tex_dir, "diff.jpg"), "sRGB", "base_asphalt02_diff.jpg")
    t_nrm = nt.nodes.new("ShaderNodeTexImage")
    t_nrm.image = _load_packed_image(os.path.join(tex_dir, "normal.jpg"), "Non-Color", "base_asphalt02_nrm.jpg")
    t_arm = nt.nodes.new("ShaderNodeTexImage")
    t_arm.image = _load_packed_image(os.path.join(tex_dir, "arm.jpg"), "Non-Color", "base_asphalt02_arm.jpg")

    for t in (t_diff, t_nrm, t_arm):
        t.extension = "REPEAT"
        nt.links.new(mapping.outputs["Vector"], t.inputs["Vector"])

    # Match RoadsLayer.tsx flat vertex colour [0.36, 0.37, 0.40] normalized by 1/0.105 mixed 65%
    norm_mul = nt.nodes.new("ShaderNodeMix")
    norm_mul.data_type = "RGBA"
    norm_mul.blend_type = "MULTIPLY"
    norm_mul.inputs["Factor"].default_value = 0.65
    norm_mul.inputs[6].default_value = (0.145, 0.152, 0.172, 1.0)
    nt.links.new(t_diff.outputs["Color"], norm_mul.inputs[7])
    nt.links.new(norm_mul.outputs[2], bsdf.inputs["Base Color"])

    sep = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(t_arm.outputs["Color"], sep.inputs["Color"])
    nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])

    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nmap.inputs["Strength"].default_value = 0.8
    nt.links.new(t_nrm.outputs["Color"], nmap.inputs["Color"])
    nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def _make_decal_mat(name: str, png_path: str, repeat_u: float = 1.0, repeat_v: float = 1.0) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.72
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    coord = nt.nodes.new("ShaderNodeTexCoord")
    mapping = nt.nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (repeat_u, repeat_v, 1.0)
    nt.links.new(coord.outputs["UV"], mapping.inputs["Vector"])

    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = _load_packed_image(png_path, "sRGB", os.path.basename(png_path))
    tex.extension = "REPEAT"
    nt.links.new(mapping.outputs["Vector"], tex.inputs["Vector"])
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
    if hasattr(mat, "surface_render_method"):
        mat.surface_render_method = "BLENDED"
    return mat


def _add_planar_rect(
    name: str,
    col: bpy.types.Collection,
    mat: bpy.types.Material,
    x0: float,
    x1: float,
    y0: float,
    y1: float,
    z: float,
    world_uv: bool = True,
    thickness: float = 0.0,
) -> bpy.types.Object:
    bm = bmesh.new()
    uv_l = bm.loops.layers.uv.new("UVMap")
    if thickness > 0.0:
        bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts:
            v.co.x = x0 if v.co.x < 0 else x1
            v.co.y = y0 if v.co.y < 0 else y1
            v.co.z = (z - thickness) if v.co.z < 0 else z
    else:
        verts = [
            bm.verts.new((x0, y0, z)),
            bm.verts.new((x1, y0, z)),
            bm.verts.new((x1, y1, z)),
            bm.verts.new((x0, y1, z)),
        ]
        bm.faces.new(verts)

    for f in bm.faces:
        for loop in f.loops:
            co = loop.vert.co
            if world_uv:
                loop[uv_l].uv = (co.x, co.y)
            else:
                loop[uv_l].uv = (
                    (co.x - x0) / max(x1 - x0, 1e-6),
                    (co.y - y0) / max(y1 - y0, 1e-6),
                )
    mesh = bpy.data.meshes.new(f"{name}_mesh")
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    col.objects.link(obj)
    return obj


def _add_sidewalk_with_corner_arc_and_cutout(
    name: str,
    col: bpy.types.Collection,
    mat: bpy.types.Material,
    x0: float,
    x1: float,
    y0: float,
    y1: float,
    z_top: float,
    cutout_x: tuple[float, float] | None = None,
    arc_corner: str | None = None,
) -> bpy.types.Object:
    """Create a solid 0.15 m raised sidewalk slab with optional ramp cutout & R=4 m corner fillet."""
    bm = bmesh.new()
    uv_l = bm.loops.layers.uv.new("UVMap")

    # Build clean 2D polygon perimeter in XY (CCW)
    pts: list[tuple[float, float]] = []
    if arc_corner == "west":
        # Slab x in [-44, -3.5], y in [5.25, 8.05]; corner fillet arc from (-7.5, 5.25) to (-3.5, 9.25)
        # Extended sidewalk along side street up to y=+30: x in [-6.3, -3.5], y in [8.05, 30]
        pts = [(x0, y0)]
        if cutout_x is not None:
            cx0, cx1 = cutout_x
            pts.extend([(cx0, y0), (cx0, y0 + 1.50), (cx1, y0 + 1.50), (cx1, y0)])
        # Corner arc R=4.0 centered at (-7.5, +9.25) from theta=0 (-7.5, 5.25) to theta=pi/2 (-3.5, 9.25)
        for k in range(9):
            th = (math.pi * 0.5) * (k / 8.0)
            pts.append((-7.5 + 4.0 * math.sin(th), 5.25 + 4.0 * (1.0 - math.cos(th))))
        # Up side street curb edge to y=30, skipping side-street ramp cutout at y in [9.10, 11.30]
        pts.extend([(-3.5, 9.25), (-3.5, 9.10)])  # already at 9.25 -> extend cleanly
        # Replace exact arc end -> side street ramp cutout starts at y=9.35..11.55 or y=9.5..11.7?
        # Wait: let's keep side street crosswalk at y=10.6 (ramp y in [9.50, 11.70]) so it clears arc end 9.25 cleanly!
        pts.pop()
        pts.pop()
        pts.extend([
            (-3.5, 9.50),
            (-5.00, 9.50),
            (-5.00, 11.70),
            (-3.5, 11.70),
            (-3.5, 30.0),
            (-6.3, 30.0),
            (-6.3, y1),
            (x0, y1),
        ])
    elif arc_corner == "east":
        pts = [(x0, y0)]
        if cutout_x is not None:
            cx0, cx1 = cutout_x
            pts.extend([(cx0, y0), (cx0, y0 + 1.50), (cx1, y0 + 1.50), (cx1, y0)])
        pts.extend([(x1, y0), (x1, y1), (6.3, y1), (6.3, 30.0), (3.5, 30.0), (3.5, 11.70), (5.00, 11.70), (5.00, 9.50), (3.5, 9.50), (3.5, 9.25)])
        for k in range(9):
            th = (math.pi * 0.5) * (k / 8.0)
            pts.append((3.5 + 4.0 * (1.0 - math.cos(th)), 9.25 - 4.0 * math.sin(th)))
    else:
        # South sidewalk (y0=-7.85, y1=-5.25), curb edge at y1=-5.25
        pts = [(x0, y0), (x1, y0), (x1, y1)]
        # Cutout for SE park ramp & main crosswalk ramp
        pts.extend([(22.8, y1), (22.8, y0), (20.2, y0), (20.2, y1)])
        if cutout_x is not None:
            cx0, cx1 = cutout_x
            pts.extend([(cx1, y1), (cx1, y1 - 1.50), (cx0, y1 - 1.50), (cx0, y1)])
        pts.append((x0, y1))

    # Remove consecutive duplicate points
    clean_pts: list[tuple[float, float]] = []
    for p in pts:
        if not clean_pts or math.hypot(p[0] - clean_pts[-1][0], p[1] - clean_pts[-1][1]) > 1e-4:
            clean_pts.append(p)

    bot = [bm.verts.new((px, py, 0.0)) for px, py in clean_pts]
    top = [bm.verts.new((px, py, z_top)) for px, py in clean_pts]
    bm.faces.new(list(reversed(bot)))
    bm.faces.new(top)
    n = len(clean_pts)
    for i in range(n):
        inext = (i + 1) % n
        bm.faces.new([bot[i], bot[inext], top[inext], top[i]])

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    for f in bm.faces:
        for loop in f.loops:
            co = loop.vert.co
            loop[uv_l].uv = (co.x, co.y)

    mesh = bpy.data.meshes.new(f"{name}_mesh")
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    col.objects.link(obj)
    return obj


class GlbCache:
    """Loads each read-only GLB once into a hidden template collection and duplicates cleanly."""

    def __init__(self, scene_col: bpy.types.Collection) -> None:
        self.tpl_col = bpy.data.collections.new("_Templates")
        self.tpl_col.hide_viewport = True
        self.tpl_col.hide_render = True
        scene_col.children.link(self.tpl_col)
        self.cache: dict[str, tuple[list[bpy.types.Object], Vector, Vector]] = {}

    def _load(self, rel_path: str) -> tuple[list[bpy.types.Object], Vector, Vector]:
        if rel_path in self.cache:
            return self.cache[rel_path]
        abs_path = os.path.join(PUBLIC_DIR, rel_path)
        tmp = bpy.data.collections.new("_ImportTmp")
        bpy.context.scene.collection.children.link(tmp)

        def find_layer_col(lc, target_name):
            if lc.collection.name == target_name:
                return lc
            for c in lc.children:
                found = find_layer_col(c, target_name)
                if found:
                    return found
            return None

        prev_lc = bpy.context.view_layer.active_layer_collection
        bpy.context.view_layer.active_layer_collection = find_layer_col(
            bpy.context.view_layer.layer_collection, "_ImportTmp"
        )
        bpy.ops.import_scene.gltf(filepath=abs_path)
        bpy.context.view_layer.active_layer_collection = prev_lc

        objs = list(tmp.objects)
        for o in objs:
            tmp.objects.unlink(o)
            self.tpl_col.objects.link(o)
        bpy.data.collections.remove(tmp)

        bpy.context.view_layer.update()
        mins = Vector((float("inf"), float("inf"), float("inf")))
        maxs = Vector((float("-inf"), float("-inf"), float("-inf")))
        for o in objs:
            if o.type == "MESH":
                m = o.matrix_world
                for v in o.data.vertices:
                    w = m @ v.co
                    mins.x = min(mins.x, w.x)
                    mins.y = min(mins.y, w.y)
                    mins.z = min(mins.z, w.z)
                    maxs.x = max(maxs.x, w.x)
                    maxs.y = max(maxs.y, w.y)
                    maxs.z = max(maxs.z, w.z)

        self.cache[rel_path] = (objs, mins, maxs)
        return self.cache[rel_path]

    def bounds(self, rel_path: str) -> tuple[Vector, Vector]:
        _, mins, maxs = self._load(rel_path)
        return mins, maxs

    def spawn(
        self,
        rel_path: str,
        target_col: bpy.types.Collection,
        name: str,
        location: tuple[float, float, float],
        rot_z_deg: float = 0.0,
        scale: tuple[float, float, float] = (1.0, 1.0, 1.0),
    ) -> bpy.types.Object:
        src_objs, _, _ = self._load(rel_path)
        anchor = bpy.data.objects.new(name, None)
        anchor.location = location
        anchor.rotation_euler = (0.0, 0.0, math.radians(rot_z_deg))
        anchor.scale = scale
        target_col.objects.link(anchor)

        clone_map: dict[bpy.types.Object, bpy.types.Object] = {}
        for src in src_objs:
            cp = src.copy()
            # Share mesh data for lightweight instancing
            target_col.objects.link(cp)
            clone_map[src] = cp
        for src in src_objs:
            cp = clone_map[src]
            if src.parent is not None and src.parent in clone_map:
                cp.parent = clone_map[src.parent]
            else:
                cp.parent = anchor
        return anchor


def _build_ground_and_context(scene_col: bpy.types.Collection, cache: GlbCache) -> None:
    ctx = bpy.data.collections.new("Corridor_Context")
    scene_col.children.link(ctx)

    # Shared Park grass outside corridor (y < -7.85) & far backdrop at z=+0.12 m so BEFORE & AFTER sit on solid ground
    grass_mat = _make_simple_mat("Context_ParkGrass", (0.14, 0.27, 0.10), roughness=0.92)
    soil_mat = _make_simple_mat("Context_FarGround", (0.17, 0.24, 0.13), roughness=0.94)
    _add_planar_rect("Park_Lawn_South", ctx, grass_mat, -70.0, 70.0, -55.0, -7.85, 0.14, thickness=0.5)
    _add_planar_rect("North_Backdrop_Ground", ctx, soil_mat, -70.0, 70.0, 12.0, 65.0, 0.12, thickness=0.5)

    # North commercial building frontage (placed cleanly at y >= +8.05, z = 0.15 m)
    # West block (x in [-42, -8]): concrete modern 5p, brick 3p, commercial 3p
    west_buildings = [
        ("Bld_W_Concreto5p", "models/modular-buildings/concreto-moderno-5p.glb", -33.0),
        ("Bld_W_Comercial3p", "models/modular-buildings/comercial-locales-3p.glb", -16.5),
    ]
    east_buildings = [
        ("Bld_E_Comercial3p", "models/modular-buildings/comercial-locales-3p.glb", 15.8),
        ("Bld_E_Vivienda3p", "models/modular-buildings/vivienda-ladrillo-3p.glb", 29.5),
        ("Bld_E_Concreto5p", "models/modular-buildings/concreto-moderno-5p.glb", 43.5),
    ]
    for bname, rel, bx in west_buildings + east_buildings:
        mins, _ = cache.bounds(rel)
        # In Blender Z-up, front face is at mins.y (glTF +Z); seat front wall at y = +8.10 m, base at z = 0.150 m
        cache.spawn(rel, ctx, bname, (bx, 8.10 - mins.y, 0.150 - mins.z), rot_z_deg=0.0)

    # Side-street residential buildings flanking x = -6.3 and x = +6.3 (cleared north of main-frontage buildings)
    rel_viv = "models/modular-buildings/vivienda-ladrillo-3p.glb"
    viv_min, _ = cache.bounds(rel_viv)
    cache.spawn(rel_viv, ctx, "Bld_SideW_Vivienda", (-6.35 + viv_min.y, 28.0, 0.150 - viv_min.z), rot_z_deg=90.0)
    cache.spawn(rel_viv, ctx, "Bld_SideE_Vivienda", (6.35 - viv_min.y, 28.0, 0.150 - viv_min.z), rot_z_deg=-90.0)

    # Approved Urban Elements (trees, luminaires, bus shelter, traffic lights, planters)
    tree_placements = [
        ("Tree_GuayacanY_1", "models/urban-elements/arbol-guayacan-amarillo.glb", -26.0, -10.2, 0.14),
        ("Tree_GuayacanP_1", "models/urban-elements/arbol-guayacan-rosado.glb", -4.5, -10.5, 0.14),
        ("Tree_GuayacanY_2", "models/urban-elements/arbol-guayacan-amarillo.glb", 17.5, -10.2, 0.14),
        ("Tree_GuayacanP_2", "models/urban-elements/arbol-guayacan-rosado.glb", 32.0, -10.4, 0.14),
        ("Tree_Alcorque_N1", "models/urban-elements/arbol-urbano-alcorque.glb", -23.0, 7.1, 0.15),
        ("Tree_Alcorque_N2", "models/urban-elements/arbol-urbano-alcorque.glb", 21.0, 7.1, 0.15),
    ]
    for name, rel, tx, ty, tz in tree_placements:
        cache.spawn(rel, ctx, name, (tx, ty, tz), rot_z_deg=(abs(tx) * 17.0) % 360.0)

    # Street furniture & traffic signals (both states share these vertical fixtures!)
    fixtures = [
        ("Paradero_Circunvalar", "models/urban-elements/paradero-avenida-cubierto.glb", 13.5, -6.7, 0.15, 180.0),
        ("Reciclaje_Paradero", "models/urban-elements/punto-ecologico-reciclaje.glb", 17.0, -6.8, 0.15, 180.0),
        ("Jardinera_N1", "models/urban-elements/jardinera-anden-compacta.glb", -16.5, 7.2, 0.15, 0.0),
        ("Jardinera_S1", "models/urban-elements/jardinera-anden-compacta.glb", -4.0, -7.0, 0.15, 180.0),
        ("Luminaria_S1", "models/urban-elements/luminaria-avenida-simple.glb", -27.5, -5.85, 0.15, 180.0),
        ("Luminaria_S2", "models/urban-elements/luminaria-avenida-simple.glb", 2.0, -5.85, 0.15, 180.0),
        ("Luminaria_S3", "models/urban-elements/luminaria-avenida-simple.glb", 26.0, -5.85, 0.15, 180.0),
        ("Luminaria_N1", "models/urban-elements/luminaria-avenida-simple.glb", -20.0, 5.85, 0.15, 0.0),
        ("Luminaria_N2", "models/urban-elements/luminaria-avenida-simple.glb", 10.5, 5.85, 0.15, 0.0),
        ("Semaforo_Mensula_Cruce", "models/urban-elements/semaforo-avenida-mensula.glb", -8.8, -5.85, 0.15, -90.0),
        ("Semaforo_Peaton_N", "models/urban-elements/semaforo-peatonal-cruce.glb", -9.4, 5.75, 0.15, 0.0),
        ("Semaforo_Peaton_S", "models/urban-elements/semaforo-peatonal-cruce.glb", -9.4, -5.75, 0.15, 180.0),
        ("Senal_Cruce_Preventiva", "models/urban-elements/senal-preventiva-cruce.glb", -16.2, -5.85, 0.15, -90.0),
    ]
    for name, rel, fx, fy, fz, frot in fixtures:
        cache.spawn(rel, ctx, name, (fx, fy, fz), rot_z_deg=frot)

    # Vehicles in realistic Circunvalar lanes (z = 0.000 m)
    # Note: vehicles face glTF +Z (Blender -Y), so rot_z=+90° points +X East, rot_z=-90° points -X West
    vehicles = [
        ("Veh_Buseta_East", "models/vehicles/buseta-urbana.glb", 5.5, -3.50, 0.0, 90.0),
        ("Veh_Taxi_East", "models/vehicles/taxi-urbano.glb", -2.5, -0.25, 0.0, 90.0),
        ("Veh_Compacto_West", "models/vehicles/compacto-urbano.glb", 8.5, 3.35, 0.0, -90.0),
        ("Veh_Moto_East", "models/vehicles/motocicleta-urbana.glb", -16.8, -0.35, 0.0, 90.0),
    ]
    for name, rel, vx, vy, vz, vrot in vehicles:
        cache.spawn(rel, ctx, name, (vx, vy, vz), rot_z_deg=vrot)


def _build_before_collection(scene_col: bpy.types.Collection) -> bpy.types.Collection:
    col = bpy.data.collections.new("Street_BEFORE_a624352")
    scene_col.children.link(col)

    asph = _make_baseline_asphalt_mat()
    grass = _make_simple_mat("Baseline_RawTerrainGreen", (0.16, 0.29, 0.11), roughness=0.92)
    edge_pale = _make_simple_mat("Baseline_PaleEdge", (0.64, 0.62, 0.56), roughness=0.88)
    center_yellow = _make_simple_mat("Baseline_YellowDash", (0.88, 0.72, 0.24), roughness=0.75)

    # Raw a624352 asphalt surface (no sidewalks, no curbs, no ramps, no crosswalks)
    _add_planar_rect("Before_Main_Asphalt", col, asph, -44.0, 46.0, -5.25, 5.25, 0.000, world_uv=True, thickness=0.05)
    _add_planar_rect("Before_Side_Asphalt", col, asph, -3.5, 3.5, 5.25, 32.0, 0.000, world_uv=True, thickness=0.05)

    # Raw green grass meeting carriageway & building plinths directly (no concrete sidewalks)
    _add_planar_rect("Before_Grass_NW", col, grass, -70.0, -3.5, 5.25, 65.0, 0.145, thickness=0.20)
    _add_planar_rect("Before_Grass_NE", col, grass, 3.5, 70.0, 5.25, 65.0, 0.145, thickness=0.20)
    _add_planar_rect("Before_Grass_S", col, grass, -70.0, 70.0, -7.85, -5.25, 0.145, thickness=0.20)

    # a624352 thin pale edge strips (0.45 m) & thin yellow dashed centerline (0.16 m)
    _add_planar_rect("Before_Edge_S", col, edge_pale, -44.0, 46.0, -5.18, -4.73, 0.012, world_uv=True)
    _add_planar_rect("Before_Edge_NW", col, edge_pale, -44.0, -4.0, 4.73, 5.18, 0.012, world_uv=True)
    _add_planar_rect("Before_Edge_NE", col, edge_pale, 4.0, 46.0, 4.73, 5.18, 0.012, world_uv=True)
    for k in range(-8, 9):
        if -4.0 <= k * 5.0 <= 4.0:
            continue
        dx0 = k * 5.0 - 1.25
        _add_planar_rect(f"Before_Dash_{k}", col, center_yellow, dx0, dx0 + 2.5, -0.08, 0.08, 0.014, world_uv=True)

    return col


def _build_after_collection(scene_col: bpy.types.Collection, cache: GlbCache) -> bpy.types.Collection:
    col = bpy.data.collections.new("Street_AFTER_Kit")
    scene_col.children.link(col)

    pbr = ensure_all_pbr_surface_materials(TEX_DIR)

    # 1. Pavements (urban asphalt on Circunvalar, aged asphalt on crossing apron, residential concrete on side street)
    _add_planar_rect("After_Asphalt_West", col, pbr["StreetKit_Asphalt_Urban"], -44.0, -9.0, -5.25, 5.25, 0.000, thickness=0.06)
    _add_planar_rect("After_Asphalt_CrossingAged", col, pbr["StreetKit_Asphalt_Aged"], -9.0, 9.0, -5.25, 5.25, 0.000, thickness=0.06)
    _add_planar_rect("After_Asphalt_East", col, pbr["StreetKit_Asphalt_Urban"], 9.0, 46.0, -5.25, 5.25, 0.000, thickness=0.06)
    _add_planar_rect("After_SideStreet_Residential", col, pbr["StreetKit_Pavement_Residential"], -7.5, 7.5, 5.25, 32.0, -0.002, thickness=0.06)

    # 2. Raised 0.15 m precast concrete loseta sidewalks (cut cleanly around ramps and R=4 m corners)
    _add_sidewalk_with_corner_arc_and_cutout(
        "After_Sidewalk_NW",
        col,
        pbr["StreetKit_Sidewalk_Concrete"],
        x0=-44.0,
        x1=-7.5,
        y0=5.25,
        y1=8.05,
        z_top=0.150,
        cutout_x=(-12.10, -9.90),
        arc_corner="west",
    )
    _add_sidewalk_with_corner_arc_and_cutout(
        "After_Sidewalk_NE",
        col,
        pbr["StreetKit_Sidewalk_Concrete"],
        x0=7.5,
        x1=46.0,
        y0=5.25,
        y1=8.05,
        z_top=0.150,
        cutout_x=None,
        arc_corner="east",
    )
    # South sidewalk divided neatly around the main ramp (-12.10..-9.90) & SE park plaza corner ramp (+17.5..+20.1)
    _add_sidewalk_with_corner_arc_and_cutout(
        "After_Sidewalk_S",
        col,
        pbr["StreetKit_Sidewalk_Concrete"],
        x0=-44.0,
        x1=46.0,
        y0=-7.85,
        y1=-5.25,
        z_top=0.150,
        cutout_x=(-12.10, -9.90),
        arc_corner=None,
    )

    # 3. Modular Straight, Yellow, Curved & Transition Curbs
    # South curb run (-44..+46), skipping [-12.10, -9.90] ramp; yellow zone near bus stop [+8, +18] & crossing [-10, -4]
    def place_curb_run(xs: list[float], y: float, rot_deg: float, yellow_ranges: list[tuple[float, float]]) -> None:
        for idx, cx in enumerate(xs):
            is_yel = any(a <= cx <= b for a, b in yellow_ranges)
            slug = "models/street-kit/bordillo-recto-amarillo-2m.glb" if is_yel else "models/street-kit/bordillo-recto-2m.glb"
            cache.spawn(slug, col, f"Curb_{int(y)}_{idx}", (cx, y, 0.000), rot_z_deg=rot_deg)

    south_xs = [x for x in range(-43, 46, 2) if not (-12.2 < x < -9.8) and not (18.5 < x < 23.5)]
    place_curb_run(south_xs, -5.25, 180.0, [(-9.5, -5.5), (9.0, 17.5)])

    # North West curb (-44..-7.5), skipping [-12.10, -9.90] ramp
    nw_xs = [x for x in range(-43, -8, 2) if not (-12.2 < x < -9.8)]
    place_curb_run(nw_xs, 5.25, 0.0, [(-9.5, -7.5)])
    # Fill tiny 0.4 m bridge between -9.9 and -7.5 cleanly with transition/yellow piece at -8.5
    cache.spawn("models/street-kit/bordillo-recto-amarillo-2m.glb", col, "Curb_NW_CornerLead", (-8.5, 5.25, 0.000), rot_z_deg=0.0)

    # North East curb (+7.5..+46)
    ne_xs = list(range(9, 46, 2))
    place_curb_run(ne_xs, 5.25, 0.0, [(7.5, 12.0)])
    cache.spawn("models/street-kit/bordillo-recto-amarillo-2m.glb", col, "Curb_NE_CornerLead", (8.5, 5.25, 0.000), rot_z_deg=0.0)

    # Curved 45° corners (4 pieces forming both R=4.0m 90° intersection corners)
    cache.spawn("models/street-kit/bordillo-curvo-r4-45deg.glb", col, "Corner_W1", (-7.5, 5.25, 0.000), rot_z_deg=0.0)
    cache.spawn("models/street-kit/bordillo-curvo-r4-45deg.glb", col, "Corner_W2", (-4.6716, 6.4216, 0.000), rot_z_deg=45.0)
    cache.spawn("models/street-kit/bordillo-curvo-r4-45deg.glb", col, "Corner_E1", (3.5, 9.25, 0.000), rot_z_deg=-90.0)
    cache.spawn("models/street-kit/bordillo-curvo-r4-45deg.glb", col, "Corner_E2", (4.6716, 6.4216, 0.000), rot_z_deg=-45.0)

    # Side street straight curbs (y in [12.7, 30.0])
    for sy in range(13, 30, 2):
        cache.spawn("models/street-kit/bordillo-recto-2m.glb", col, f"SideCurb_W_{sy}", (-3.5, float(sy), 0.000), rot_z_deg=90.0)
        cache.spawn("models/street-kit/bordillo-recto-2m.glb", col, f"SideCurb_E_{sy}", (3.5, float(sy), 0.000), rot_z_deg=-90.0)

    # 4. Accessible Pedestrian Ramps & Curb Transitions
    cache.spawn("models/street-kit/rampa-peatonal-cruce.glb", col, "Ramp_Circ_N", (-11.0, 5.25, 0.000), rot_z_deg=0.0)
    cache.spawn("models/street-kit/rampa-peatonal-cruce.glb", col, "Ramp_Circ_S", (-11.0, -5.25, 0.000), rot_z_deg=180.0)
    cache.spawn("models/street-kit/rampa-peatonal-cruce.glb", col, "Ramp_Side_W", (-3.5, 10.6, 0.000), rot_z_deg=90.0)
    cache.spawn("models/street-kit/rampa-peatonal-cruce.glb", col, "Ramp_Side_E", (3.5, 10.6, 0.000), rot_z_deg=-90.0)
    # Corner fan ramp & curb transition at park walkway bay on SE side
    cache.spawn("models/street-kit/rampa-peatonal-esquina.glb", col, "Ramp_Park_SE", (21.5, -6.55, 0.000), rot_z_deg=90.0)
    cache.spawn("models/street-kit/bordillo-transicion-rebaje-1m.glb", col, "Curb_Trans_SE", (19.5, -5.25, 0.000), rot_z_deg=180.0)

    # 5. Crosswalks & Stop Lines (3 modules = 10.50 m exact across Circunvalar, 2 modules = 7.0 m across side street)
    for idx, cy in enumerate((-3.50, 0.00, 3.50)):
        cache.spawn("models/street-kit/paso-cebra-modulo-3m.glb", col, f"Cebra_Circ_{idx}", (-11.0, cy, 0.004), rot_z_deg=90.0)
    for idx, cy in enumerate((-3.50, 0.00)):
        cache.spawn("models/street-kit/linea-pare-modulo-3m.glb", col, f"Pare_Circ_East_{idx}", (-14.2, cy, 0.004), rot_z_deg=90.0)
    cache.spawn("models/street-kit/linea-pare-modulo-3m.glb", col, "Pare_Circ_West_0", (9.8, 3.50, 0.004), rot_z_deg=90.0)

    for idx, cx in enumerate((-1.75, 1.75)):
        cache.spawn("models/street-kit/paso-cebra-modulo-3m.glb", col, f"Cebra_Side_{idx}", (cx, 10.6, 0.004), rot_z_deg=0.0)
    cache.spawn("models/street-kit/linea-pare-modulo-3m.glb", col, "Pare_Side_S", (-1.75, 13.0, 0.004), rot_z_deg=0.0)

    # 6. Directional Lane Arrows
    cache.spawn("models/street-kit/flecha-carril-recta.glb", col, "Arrow_East_S", (-21.0, -3.50, 0.004), rot_z_deg=90.0)
    cache.spawn("models/street-kit/flecha-carril-recta.glb", col, "Arrow_East_C", (-21.0, 0.00, 0.004), rot_z_deg=90.0)
    cache.spawn("models/street-kit/flecha-carril-giro.glb", col, "Arrow_West_N", (14.5, 3.50, 0.004), rot_z_deg=-90.0)

    # 7. Double Yellow Centerline (separating Westbound N lane y=+1.75..+5.25 from 2 Eastbound lanes y=-5.25..+1.75)
    # & Dashed White Lane Divider between the 2 Eastbound lanes (y=-1.75)
    decals_dir = os.path.join(PUBLIC_DIR, "textures", "street-kit", "decals")
    mat_dbl_yellow = _make_decal_mat("Decal_DoubleYellow", os.path.join(decals_dir, "decal_linea_doble_amarilla.png"))
    mat_dash_white = _make_decal_mat("Decal_DashWhite", os.path.join(decals_dir, "decal_linea_carril_blanca_discontinua.png"))

    # Note: decal textures are vertical (U=width, V=length). Rotate UV or align planar rect with 90deg rotation:
    def add_road_line_strip(name_pfx: str, mat: bpy.types.Material, x_start: float, x_end: float, y_center: float, half_w: float, seg_len: float) -> None:
        x = x_start
        idx = 0
        while x + 0.5 < x_end:
            seg = min(seg_len, x_end - x)
            bm = bmesh.new()
            uv_l = bm.loops.layers.uv.new("UVMap")
            verts = [
                bm.verts.new((x, y_center - half_w, 0.008)),
                bm.verts.new((x + seg, y_center - half_w, 0.008)),
                bm.verts.new((x + seg, y_center + half_w, 0.008)),
                bm.verts.new((x, y_center + half_w, 0.008)),
            ]
            f = bm.faces.new(verts)
            # Map local U across width (Y) and local V along road (X)
            for loop, uv in zip(f.loops, [(0.0, 0.0), (0.0, seg / seg_len), (1.0, seg / seg_len), (1.0, 0.0)]):
                loop[uv_l].uv = uv
            mesh = bpy.data.meshes.new(f"{name_pfx}_{idx}_mesh")
            bm.to_mesh(mesh)
            bm.free()
            mesh.materials.append(mat)
            obj = bpy.data.objects.new(f"{name_pfx}_{idx}", mesh)
            col.objects.link(obj)
            x += seg
            idx += 1

    # Double yellow divider at y = +1.75, breaking cleanly across crosswalk (-13..-9) & junction (-6..+6)
    add_road_line_strip("Line_DblYel_W", mat_dbl_yellow, -44.0, -13.0, 1.75, 0.24, 4.0)
    add_road_line_strip("Line_DblYel_E", mat_dbl_yellow, 7.0, 44.0, 1.75, 0.24, 4.0)
    # Dashed white divider between Eastbound lanes at y = -1.75
    add_road_line_strip("Line_DashW_W", mat_dash_white, -44.0, -13.0, -1.75, 0.12, 8.0)
    add_road_line_strip("Line_DashW_E", mat_dash_white, 7.0, 44.0, -1.75, 0.12, 8.0)

    # 8. Municipal Manholes & Gutter Storm Drains
    for idx, (mx, my) in enumerate([(-22.5, -1.4), (-3.0, -1.5), (16.5, 0.8)]):
        cache.spawn("models/street-kit/tapa-alcantarilla-circular.glb", col, f"Manhole_{idx}", (mx, my, 0.001), rot_z_deg=25.0 * idx)
    # Gutter storm grates tucked inside the 0.37 m gutter apron along curbs
    drains = [
        ("Drain_NW", -13.2, 5.01, 0.0),
        ("Drain_SW", -13.2, -5.01, 180.0),
        ("Drain_NE", 10.5, 5.01, 0.0),
        ("Drain_SE", 10.5, -5.01, 180.0),
    ]
    for dname, dx, dy, drot in drains:
        cache.spawn("models/street-kit/sumidero-rejilla-cuneta.glb", col, dname, (dx, dy, 0.002), rot_z_deg=drot)

    return col


def _set_collection_visible(col: bpy.types.Collection, visible: bool) -> None:
    col.hide_viewport = not visible
    col.hide_render = not visible
    for child in col.children:
        _set_collection_visible(child, visible)


def _compose_split_ab(before_png: str, after_png: str, out_png: str) -> None:
    """Create a crisp 1280x720 side-by-side split composite using Blender's built-in Image API."""
    img_a = bpy.data.images.load(before_png, check_existing=False)
    img_b = bpy.data.images.load(after_png, check_existing=False)
    w, h = img_a.size[0], img_a.size[1]
    assert img_b.size[0] == w and img_b.size[1] == h

    import numpy as np

    px_a = np.array(img_a.pixels[:], dtype=np.float32).reshape((h, w, 4))
    px_b = np.array(img_b.pixels[:], dtype=np.float32).reshape((h, w, 4))

    split_x = w // 2
    out = np.empty_like(px_a)
    out[:, : split_x - 2, :] = px_a[:, : split_x - 2, :]
    out[:, split_x - 2 : split_x + 2, :] = (0.95, 0.96, 0.98, 1.0)
    out[:, split_x + 2 :, :] = px_b[:, split_x + 2 :, :]

    comp = bpy.data.images.new("SplitAB", width=w, height=h, alpha=False)
    comp.pixels.foreach_set(out.ravel())
    comp.filepath_raw = out_png
    comp.file_format = "PNG"
    comp.save()
    bpy.data.images.remove(img_a)
    bpy.data.images.remove(img_b)
    bpy.data.images.remove(comp)


def build_and_render_demo() -> list[str]:
    scene_col = _reset_scene()
    lcol = _setup_pereira_daylight()
    cache = GlbCache(scene_col)

    _build_ground_and_context(scene_col, cache)
    before_col = _build_before_collection(scene_col)
    after_col = _build_after_collection(scene_col, cache)

    os.makedirs(EVIDENCE_DIR, exist_ok=True)
    p_before = os.path.join(EVIDENCE_DIR, "03-circunvalar-antes.png")
    p_after = os.path.join(EVIDENCE_DIR, "04-circunvalar-despues.png")
    p_split = os.path.join(EVIDENCE_DIR, "05-circunvalar-comparativa-ab.png")
    p_detail = os.path.join(EVIDENCE_DIR, "06-circunvalar-detalle-cruce.png")
    p_aer_a = os.path.join(EVIDENCE_DIR, "07-circunvalar-aerea-antes.png")
    p_aer_b = os.path.join(EVIDENCE_DIR, "08-circunvalar-aerea-despues.png")

    street_cam = ((-19.5, -6.4, 3.1), (3.0, 1.4, 1.1), 28.0)
    detail_cam = ((-15.1, -6.3, 1.95), (-6.8, 2.0, 0.45), 32.0)
    aerial_cam = ((-32.0, -34.0, 23.0), (3.0, 2.5, 1.2), 34.0)

    # Render BEFORE captures
    _set_collection_visible(before_col, True)
    _set_collection_visible(after_col, False)
    render_camera(lcol, p_before, *street_cam)
    render_camera(lcol, p_aer_a, *aerial_cam)

    # Render AFTER captures
    _set_collection_visible(before_col, False)
    _set_collection_visible(after_col, True)
    render_camera(lcol, p_after, *street_cam)
    render_camera(lcol, p_detail, *detail_cam)
    render_camera(lcol, p_aer_b, *aerial_cam)

    # Save master .blend with AFTER active & BEFORE cleanly toggled alongside it
    bpy.context.view_layer.update()
    bpy.ops.file.pack_all()
    os.makedirs(BLEND_DIR, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLEND_DIR, "demo_circunvalar_fundadores_la_julia.blend"))

    # Create A/B split composite image
    _compose_split_ab(p_before, p_after, p_split)

    print("CIRCUNVALAR_DEMO_RENDERED_OK")
    return [p_before, p_after, p_split, p_detail, p_aer_a, p_aer_b]


if __name__ == "__main__":
    build_and_render_demo()
