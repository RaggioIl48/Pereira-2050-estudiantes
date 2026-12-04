"""Calibrated Pereira daylight EEVEE studio renderer for Street Visual Kit QA (1280x720)."""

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


def setup_street_studio(
    ground_size: float = 90.0,
    with_scale_bars: bool = True,
    tick_y: float = -4.2,
    tick_span: int = 10,
    floor_color: tuple[float, float, float] = (0.14, 0.145, 0.155),
) -> bpy.types.Collection:
    _clear_collection("Studio_Street")
    col = bpy.data.collections.new("Studio_Street")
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
    scene.view_settings.exposure = 0.08

    world = bpy.data.worlds.get("StreetStudioWorld") or bpy.data.worlds.new("StreetStudioWorld")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 0.90
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    sep_xyz = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tex_coord.outputs["Generated"], sep_xyz.inputs["Vector"])

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    cr = ramp.color_ramp
    cr.elements[0].position = 0.0
    cr.elements[0].color = (0.34, 0.36, 0.38, 1.0)
    cr.elements[1].position = 0.50
    cr.elements[1].color = (0.76, 0.84, 0.91, 1.0)
    e2 = cr.elements.new(0.80)
    e2.color = (0.48, 0.67, 0.89, 1.0)
    nt.links.new(sep_xyz.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])

    # Grazing Pereira morning sun (captures pavement micro-relief, joints & bevels cleanly)
    sun_data = bpy.data.lights.new("Studio_Sun", type="SUN")
    sun_data.energy = 3.8
    sun_data.color = (1.0, 0.95, 0.86)
    sun_data.angle = math.radians(1.6)
    sun_obj = bpy.data.objects.new("Studio_Sun", sun_data)
    sun_dir = Vector((0.68, 0.42, -0.58)).normalized()
    sun_obj.rotation_euler = sun_dir.to_track_quat("-Z", "Y").to_euler()
    col.objects.link(sun_obj)

    fill_data = bpy.data.lights.new("Studio_SkyFill", type="AREA")
    fill_data.energy = 800.0
    fill_data.color = (0.82, 0.90, 1.0)
    fill_data.size = 16.0
    fill_obj = bpy.data.objects.new("Studio_SkyFill", fill_data)
    fill_obj.location = (-10.0, -14.0, 8.5)
    fill_obj.rotation_euler = (Vector((0.0, 0.0, 0.5)) - fill_obj.location).to_track_quat("-Z", "Y").to_euler()
    col.objects.link(fill_obj)

    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=ground_size)
    mesh = bpy.data.meshes.new("StudioFloorMesh")
    bm.to_mesh(mesh)
    bm.free()
    gnd = bpy.data.objects.new("StudioFloor", mesh)
    gnd.location = (0.0, 0.0, -0.002)
    mat_gnd = bpy.data.materials.new("StudioStreetFloorMat")
    mat_gnd.use_nodes = True
    bsdf = mat_gnd.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (floor_color[0], floor_color[1], floor_color[2], 1.0)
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
                v.co.y = v.co.y * 0.50 + tick_y
                v.co.z = v.co.z * 0.004 + 0.001
        tick_mesh = bpy.data.meshes.new("StudioTicksMesh")
        bm_ticks.to_mesh(tick_mesh)
        bm_ticks.free()
        ticks_obj = bpy.data.objects.new("StudioScaleTicks", tick_mesh)
        ticks_obj.data.materials.append(mat_tick)
        col.objects.link(ticks_obj)

    return col


def render_camera(
    col: bpy.types.Collection,
    out_path: str,
    loc: tuple[float, float, float],
    target: tuple[float, float, float],
    lens: float = 38.0,
) -> str:
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    cam_obj = bpy.data.objects.get("StudioStreetCam")
    if cam_obj is None:
        cam_data = bpy.data.cameras.new("StudioStreetCam")
        cam_obj = bpy.data.objects.new("StudioStreetCam", cam_data)
        col.objects.link(cam_obj)
    bpy.context.scene.camera = cam_obj
    cam_obj.data.lens = lens
    cam_obj.data.clip_start = 0.1
    cam_obj.data.clip_end = 500.0
    cam_obj.location = Vector(loc)
    cam_obj.rotation_euler = (Vector(target) - cam_obj.location).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    return out_path


def compute_framed_camera(
    roots: list[bpy.types.Object],
    yaw_deg: float = -22.0,
    pitch_deg: float = 28.0,
    lens: float = 36.0,
    fill_margin: float = 1.18,
) -> tuple[tuple[float, float, float], tuple[float, float, float]]:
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
    fov_v = 2.0 * math.atan(20.25 / (2.0 * lens))
    dist = max(4.0, (max(size.y * 0.65, size.x * 0.36, half_diag * 0.72) * fill_margin) / math.tan(fov_v * 0.5))

    yaw = math.radians(yaw_deg)
    pitch = math.radians(pitch_deg)
    dir_x = math.sin(yaw) * math.cos(pitch)
    dir_y = -math.cos(yaw) * math.cos(pitch)
    dir_z = math.sin(pitch)
    cam_pos = (
        center.x + dir_x * dist,
        center.y + dir_y * dist,
        max(1.5, center.z + dir_z * dist),
    )
    return cam_pos, (center.x, center.y, center.z)
