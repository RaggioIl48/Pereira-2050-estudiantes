"""Calibrated Pereira daylight EEVEE studio renderer for urban elements QA (1280x720)."""

from __future__ import annotations

import math
import os

import bmesh
import bpy
from mathutils import Vector

from geometry_utils import measure_hierarchy_bounds


def _clear_collection(name: str) -> None:
    if name in bpy.data.collections:
        col = bpy.data.collections[name]
        for obj in list(col.objects):
            bpy.data.objects.remove(obj, do_unlink=True)
        bpy.data.collections.remove(col)


def setup_urban_studio(
    ground_size: float = 80.0,
    with_scale_bars: bool = True,
    tick_y: float = -4.2,
    tick_span: int = 8,
) -> bpy.types.Collection:
    _clear_collection("Studio_Urban")
    col = bpy.data.collections.new("Studio_Urban")
    bpy.context.scene.collection.children.link(col)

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

    world = bpy.data.worlds.get("UrbanStudioWorld") or bpy.data.worlds.new("UrbanStudioWorld")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 0.95
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    sep_xyz = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tex_coord.outputs["Generated"], sep_xyz.inputs["Vector"])

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    cr = ramp.color_ramp
    cr.elements[0].position = 0.0
    cr.elements[0].color = (0.34, 0.35, 0.37, 1.0)
    cr.elements[1].position = 0.50
    cr.elements[1].color = (0.76, 0.83, 0.90, 1.0)
    e2 = cr.elements.new(0.78)
    e2.color = (0.48, 0.66, 0.88, 1.0)
    nt.links.new(sep_xyz.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])

    # Warm Pereira daylight Sun from front-left-high
    sun_data = bpy.data.lights.new("Studio_Sun", type="SUN")
    sun_data.energy = 3.5
    sun_data.color = (1.0, 0.96, 0.88)
    sun_data.angle = math.radians(1.8)
    sun_obj = bpy.data.objects.new("Studio_Sun", sun_data)
    sun_dir = Vector((0.48, 0.64, -0.60)).normalized()
    sun_obj.rotation_euler = sun_dir.to_track_quat("-Z", "Y").to_euler()
    col.objects.link(sun_obj)

    # Cool front sky fill (-X, -Y)
    fill_data = bpy.data.lights.new("Studio_SkyFill", type="AREA")
    fill_data.energy = 900.0
    fill_data.color = (0.82, 0.90, 1.0)
    fill_data.size = 14.0
    fill_obj = bpy.data.objects.new("Studio_SkyFill", fill_data)
    fill_obj.location = (-10.0, -14.0, 8.0)
    fill_obj.rotation_euler = (Vector((0.0, 0.0, 1.5)) - fill_obj.location).to_track_quat("-Z", "Y").to_euler()
    col.objects.link(fill_obj)

    # Subtle rear rim fill
    rim_data = bpy.data.lights.new("Studio_RimFill", type="AREA")
    rim_data.energy = 500.0
    rim_data.color = (0.95, 0.96, 1.0)
    rim_data.size = 12.0
    rim_obj = bpy.data.objects.new("Studio_RimFill", rim_data)
    rim_obj.location = (8.0, 12.0, 6.5)
    rim_obj.rotation_euler = (Vector((0.0, 0.0, 1.5)) - rim_obj.location).to_track_quat("-Z", "Y").to_euler()
    col.objects.link(rim_obj)

    # Neutral matte urban sidewalk / asphalt floor at Z = -0.001 m
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=ground_size)
    mesh = bpy.data.meshes.new("StudioFloorMesh")
    bm.to_mesh(mesh)
    bm.free()
    gnd = bpy.data.objects.new("StudioFloor", mesh)
    gnd.location = (0.0, 0.0, -0.001)
    mat_gnd = bpy.data.materials.new("StudioUrbanFloorMat")
    mat_gnd.use_nodes = True
    bsdf = mat_gnd.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.17, 0.175, 0.185, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.88
    gnd.data.materials.append(mat_gnd)
    col.objects.link(gnd)

    if with_scale_bars:
        mat_tick = bpy.data.materials.new("StudioTickMat")
        mat_tick.use_nodes = True
        mat_tick.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.76, 0.78, 0.80, 1.0)
        bm_ticks = bmesh.new()
        for i in range(-tick_span, tick_span + 1):
            bmesh.ops.create_cube(bm_ticks, size=1.0)
            for v in bm_ticks.verts[-8:]:
                v.co.x = v.co.x * 0.035 + i * 1.0
                v.co.y = v.co.y * 0.55 + tick_y
                v.co.z = v.co.z * 0.004 + 0.002
        tick_mesh = bpy.data.meshes.new("StudioTicksMesh")
        bm_ticks.to_mesh(tick_mesh)
        bm_ticks.free()
        ticks_obj = bpy.data.objects.new("StudioScaleTicks", tick_mesh)
        ticks_obj.data.materials.append(mat_tick)
        col.objects.link(ticks_obj)

    return col


def add_studio_backdrop_wall(
    col: bpy.types.Collection,
    width: float,
    height: float,
    y_pos: float = 0.02,
) -> bpy.types.Object:
    """Create a neutral plaster backdrop wall behind wall-mounted commercial props for studio QA."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= width
        v.co.y = v.co.y * 0.30 + y_pos + 0.15
        v.co.z = (v.co.z + 0.5) * height
    mesh = bpy.data.meshes.new("StudioFacadeWallMesh")
    bm.to_mesh(mesh)
    bm.free()
    wall = bpy.data.objects.new("StudioFacadeWall", mesh)
    mat = bpy.data.materials.new("StudioFacadeWallMat")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.48, 0.45, 0.41, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.86
    wall.data.materials.append(mat)
    col.objects.link(wall)
    return wall


def render_camera(
    col: bpy.types.Collection,
    out_path: str,
    loc: tuple[float, float, float],
    target: tuple[float, float, float],
    lens: float = 40.0,
) -> str:
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    cam_obj = bpy.data.objects.get("StudioUrbanCam")
    if cam_obj is None:
        cam_data = bpy.data.cameras.new("StudioUrbanCam")
        cam_obj = bpy.data.objects.new("StudioUrbanCam", cam_data)
        col.objects.link(cam_obj)
    bpy.context.scene.camera = cam_obj
    cam_obj.data.lens = lens
    cam_obj.data.clip_start = 0.1
    cam_obj.data.clip_end = 350.0
    cam_obj.location = Vector(loc)
    cam_obj.rotation_euler = (Vector(target) - cam_obj.location).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    return out_path


def compute_framed_camera(
    roots: list[bpy.types.Object],
    yaw_deg: float = -24.0,
    pitch_deg: float = 13.0,
    lens: float = 40.0,
    fill_margin: float = 1.24,
) -> tuple[tuple[float, float, float], tuple[float, float, float]]:
    """Compute a tight framing camera pointing toward the combined AABB of `roots`."""
    mins = Vector((float("inf"), float("inf"), float("inf")))
    maxs = Vector((float("-inf"), float("-inf"), float("-inf")))
    for root in roots:
        rmin, rmax = measure_hierarchy_bounds(root)
        mins.x = min(mins.x, rmin.x)
        mins.y = min(mins.y, rmin.y)
        mins.z = min(mins.z, rmin.z)
        maxs.x = max(maxs.x, rmax.x)
        maxs.y = max(maxs.y, rmax.y)
        maxs.z = max(maxs.z, rmax.z)

    center = (mins + maxs) * 0.5
    size = maxs - mins
    half_diag = 0.5 * math.sqrt(size.x ** 2 + size.y ** 2 + size.z ** 2)
    # Approximate vertical FOV from 36mm sensor / 16:9 (20.25mm vertical height)
    fov_v = 2.0 * math.atan(20.25 / (2.0 * lens))
    dist = max(3.5, (max(size.z * 0.65, size.x * 0.34, half_diag * 0.68) * fill_margin) / math.tan(fov_v * 0.5))

    yaw = math.radians(yaw_deg)
    pitch = math.radians(pitch_deg)
    dir_x = math.sin(yaw) * math.cos(pitch)
    dir_y = -math.cos(yaw) * math.cos(pitch)
    dir_z = math.sin(pitch)
    cam_pos = (
        center.x + dir_x * dist,
        center.y + dir_y * dist,
        max(1.25, center.z + dir_z * dist),
    )
    target = (center.x, center.y, center.z * 0.94)
    return cam_pos, target


def layout_objects_along_x(
    roots: list[bpy.types.Object],
    gap: float = 1.4,
    z_offsets: dict[str, float] | None = None,
) -> None:
    """Arrange objects cleanly side-by-side along X centered around X = 0."""
    widths: list[tuple[bpy.types.Object, Vector, Vector]] = []
    total_w = 0.0
    for r in roots:
        mins, maxs = measure_hierarchy_bounds(r)
        w = max(0.4, maxs.x - mins.x)
        widths.append((r, mins, maxs))
        total_w += w
    total_w += gap * max(0, len(roots) - 1)

    cursor_x = -total_w * 0.5
    for r, mins, maxs in widths:
        w = max(0.4, maxs.x - mins.x)
        cx_local = 0.5 * (mins.x + maxs.x)
        oz = z_offsets.get(r.name, 0.0) if z_offsets else 0.0
        r.location = (cursor_x + w * 0.5 - cx_local, 0.0, oz)
        cursor_x += w + gap
    bpy.context.view_layer.update()
