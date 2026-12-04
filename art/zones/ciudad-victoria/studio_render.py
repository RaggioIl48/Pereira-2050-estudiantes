"""Calibrated Pereira daylight EEVEE studio renderer for Ciudad Victoria landmarks (Blender 5.2)."""

from __future__ import annotations

import math
import os

import bmesh
import bpy
from mathutils import Vector

from geometry_utils import measure_hierarchy_bounds


def setup_architecture_studio(ground_size: float = 280.0) -> bpy.types.Collection:
    if "Studio_Victoria" in bpy.data.collections:
        col = bpy.data.collections["Studio_Victoria"]
        for obj in list(col.objects):
            bpy.data.objects.remove(obj, do_unlink=True)
        bpy.data.collections.remove(col)

    col = bpy.data.collections.new("Studio_Victoria")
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

    world = bpy.data.worlds.get("VictoriaStudioWorld") or bpy.data.worlds.new("VictoriaStudioWorld")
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
    cr.elements[0].color = (0.36, 0.39, 0.44, 1.0)
    cr.elements[1].position = 0.52
    cr.elements[1].color = (0.76, 0.85, 0.94, 1.0)
    e2 = cr.elements.new(0.80)
    e2.color = (0.45, 0.65, 0.90, 1.0)
    nt.links.new(sep_xyz.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])

    # Warm crisp Pereira sun
    sun_data = bpy.data.lights.new("Victoria_Sun", type="SUN")
    sun_data.energy = 3.6
    sun_data.color = (1.0, 0.96, 0.89)
    sun_data.angle = math.radians(1.6)
    sun_obj = bpy.data.objects.new("Victoria_Sun", sun_data)
    sun_dir = Vector((0.50, 0.58, -0.64)).normalized()
    sun_obj.rotation_euler = sun_dir.to_track_quat("-Z", "Y").to_euler()
    col.objects.link(sun_obj)

    # Sky fill from opposite quadrant
    fill_data = bpy.data.lights.new("Victoria_SkyFill", type="SUN")
    fill_data.energy = 0.75
    fill_data.color = (0.80, 0.90, 1.0)
    fill_obj = bpy.data.objects.new("Victoria_SkyFill", fill_data)
    fill_dir = Vector((-0.55, -0.55, -0.62)).normalized()
    fill_obj.rotation_euler = fill_dir.to_track_quat("-Z", "Y").to_euler()
    col.objects.link(fill_obj)

    # Neutral matte studio floor at Z = -0.02 m
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=ground_size)
    mesh = bpy.data.meshes.new("VictoriaStudioFloorMesh")
    bm.to_mesh(mesh)
    bm.free()
    gnd = bpy.data.objects.new("VictoriaStudioFloor", mesh)
    gnd.location = (0.0, 0.0, -0.02)
    mat_gnd = bpy.data.materials.new("VictoriaStudioFloorMat")
    mat_gnd.use_nodes = True
    bsdf = mat_gnd.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.20, 0.21, 0.22, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.90
    gnd.data.materials.append(mat_gnd)
    col.objects.link(gnd)

    return col


def render_framed_turntable(
    col: bpy.types.Collection,
    roots: list[bpy.types.Object],
    out_path: str,
    yaw_deg: float = -34.0,
    pitch_deg: float = 22.0,
    lens: float = 40.0,
    fill_margin: float = 1.28,
) -> str:
    mins = Vector((float("inf"), float("inf"), float("inf")))
    maxs = Vector((float("-inf"), float("-inf"), float("-inf")))
    for r in roots:
        a, b = measure_hierarchy_bounds(r)
        mins.x = min(mins.x, a.x)
        mins.y = min(mins.y, a.y)
        mins.z = min(mins.z, a.z)
        maxs.x = max(maxs.x, b.x)
        maxs.y = max(maxs.y, b.y)
        maxs.z = max(maxs.z, b.z)

    center = (mins + maxs) * 0.5
    center.z = mins.z + (maxs.z - mins.z) * 0.44
    span = maxs - mins
    radius = max(1.0, span.length * 0.5)

    fov_h = 2.0 * math.atan(18.0 / lens)
    fov_v = 2.0 * math.atan((18.0 * 9.0 / 16.0) / lens)
    dist = (radius * fill_margin) / math.sin(min(fov_h, fov_v) * 0.5)

    yaw = math.radians(yaw_deg)
    pitch = math.radians(pitch_deg)
    offset = Vector((
        dist * math.cos(pitch) * math.sin(yaw),
        -dist * math.cos(pitch) * math.cos(yaw),
        dist * math.sin(pitch),
    ))
    loc = center + offset

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    cam_obj = bpy.data.objects.get("VictoriaStudioCam")
    if cam_obj is None:
        cam_data = bpy.data.cameras.new("VictoriaStudioCam")
        cam_obj = bpy.data.objects.new("VictoriaStudioCam", cam_data)
        col.objects.link(cam_obj)
    bpy.context.scene.camera = cam_obj
    cam_obj.data.lens = lens
    cam_obj.data.clip_start = 0.2
    cam_obj.data.clip_end = 1000.0
    cam_obj.location = loc
    cam_obj.rotation_euler = (center - loc).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    return out_path
