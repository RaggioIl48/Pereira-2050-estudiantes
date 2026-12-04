"""Calibrated Pereira daylight studio renderer for 3D urban vehicle QA (Blender 5.2 EEVEE).

Renders:
- Per-vehicle 3/4 front (front +Z / sidewalk -X), 3/4 rear (rear -Z / driver +X), and right profile (-X)
- Side-by-side metric scale lineup of all 4 vehicles (`lineup-4-vehiculos-escala.png`)
- Articulated steering & wheel spin demonstration (`animacion-ruedas-giro.png`)
"""

from __future__ import annotations

import math
import os
from typing import Iterable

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


def setup_vehicle_studio(ground_size: float = 40.0, with_scale_bars: bool = False) -> bpy.types.Collection:
    _clear_collection("Studio_Vehicles")
    col = bpy.data.collections.new("Studio_Vehicles")
    bpy.context.scene.collection.children.link(col)

    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    if hasattr(scene.eevee, "taa_render_samples"):
        scene.eevee.taa_render_samples = 48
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

    world = bpy.data.worlds.get("VehicleStudioWorld") or bpy.data.worlds.new("VehicleStudioWorld")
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
    cr.elements[0].color = (0.30, 0.31, 0.33, 1.0)
    cr.elements[1].position = 0.50
    cr.elements[1].color = (0.78, 0.84, 0.90, 1.0)
    e2 = cr.elements.new(0.75)
    e2.color = (0.48, 0.66, 0.88, 1.0)
    nt.links.new(sep_xyz.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])

    # Key Sun (front-left-high to sculpt side panels & roof cleanly)
    sun_data = bpy.data.lights.new("Studio_Sun", type="SUN")
    sun_data.energy = 3.6
    sun_data.color = (1.0, 0.96, 0.88)
    sun_data.angle = math.radians(1.8)
    sun_obj = bpy.data.objects.new("Studio_Sun", sun_data)
    sun_dir = Vector((0.55, 0.62, -0.56)).normalized()
    sun_obj.rotation_euler = sun_dir.to_track_quat("-Z", "Y").to_euler()
    col.objects.link(sun_obj)

    # Cool sky fill from front-right (-X, -Y)
    fill_data = bpy.data.lights.new("Studio_SkyFill", type="AREA")
    fill_data.energy = 850.0
    fill_data.color = (0.80, 0.88, 1.0)
    fill_data.size = 12.0
    fill_obj = bpy.data.objects.new("Studio_SkyFill", fill_data)
    fill_obj.location = (-10.0, -12.0, 8.0)
    fill_obj.rotation_euler = (Vector((0.0, 0.0, 1.0)) - fill_obj.location).to_track_quat("-Z", "Y").to_euler()
    col.objects.link(fill_obj)

    # Subtle rear rim fill so dark tires & dark rear glazing keep sharp silhouettes
    rim_data = bpy.data.lights.new("Studio_RimFill", type="AREA")
    rim_data.energy = 550.0
    rim_data.color = (0.95, 0.96, 1.0)
    rim_data.size = 10.0
    rim_obj = bpy.data.objects.new("Studio_RimFill", rim_data)
    rim_obj.location = (8.0, 11.0, 6.0)
    rim_obj.rotation_euler = (Vector((0.0, 0.0, 1.0)) - rim_obj.location).to_track_quat("-Z", "Y").to_euler()
    col.objects.link(rim_obj)

    # Neutral matte asphalt studio floor at Z = -0.001 m for crisp tire contact shadows
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=ground_size)
    mesh = bpy.data.meshes.new("StudioFloorMesh")
    bm.to_mesh(mesh)
    bm.free()
    gnd = bpy.data.objects.new("StudioFloor", mesh)
    gnd.location = (0.0, 0.0, -0.001)
    mat_gnd = bpy.data.materials.new("StudioAsphaltMat")
    mat_gnd.use_nodes = True
    bsdf = mat_gnd.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.14, 0.145, 0.155, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.88
    gnd.data.materials.append(mat_gnd)
    col.objects.link(gnd)

    if with_scale_bars:
        # Subtle 1m metric ticks along front line (y = -4.2 m) for scale check
        mat_tick = bpy.data.materials.new("StudioTickMat")
        mat_tick.use_nodes = True
        mat_tick.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.72, 0.74, 0.76, 1.0)
        bm_ticks = bmesh.new()
        for i in range(-6, 7):
            m = bm_ticks.verts
            bmesh.ops.create_cube(bm_ticks, size=1.0)
            for v in bm_ticks.verts[-8:]:
                v.co.x = v.co.x * 0.04 + i * 1.0
                v.co.y = v.co.y * 0.65 - 4.35
                v.co.z = v.co.z * 0.004 + 0.002
        tick_mesh = bpy.data.meshes.new("StudioTicksMesh")
        bm_ticks.to_mesh(tick_mesh)
        bm_ticks.free()
        ticks_obj = bpy.data.objects.new("StudioScaleTicks", tick_mesh)
        ticks_obj.data.materials.append(mat_tick)
        col.objects.link(ticks_obj)

    return col


def _render_camera(
    col: bpy.types.Collection,
    out_path: str,
    loc: tuple[float, float, float],
    target: tuple[float, float, float],
    lens: float = 42.0,
) -> str:
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    cam_obj = bpy.data.objects.get("StudioVehicleCam")
    if cam_obj is None:
        cam_data = bpy.data.cameras.new("StudioVehicleCam")
        cam_obj = bpy.data.objects.new("StudioVehicleCam", cam_data)
        col.objects.link(cam_obj)
    bpy.context.scene.camera = cam_obj
    cam_obj.data.lens = lens
    cam_obj.data.clip_start = 0.1
    cam_obj.data.clip_end = 250.0
    cam_obj.location = Vector(loc)
    cam_obj.rotation_euler = (Vector(target) - cam_obj.location).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    return out_path


def render_individual_vehicle_views(
    root: bpy.types.Object,
    slug: str,
    evidence_dir: str,
) -> dict[str, str]:
    col = setup_vehicle_studio(ground_size=45.0)
    mins, maxs = measure_hierarchy_bounds(root)
    size = maxs - mins
    center = (mins + maxs) * 0.5
    span = max(size.x, size.y, size.z)
    target = (center.x, center.y, center.z * 0.92)

    # 3/4 Front-Right (-X sidewalk, -Y front=+Z glTF)
    loc_front_34 = (
        center.x - span * 0.96 - 0.7,
        center.y - span * 1.15 - 0.9,
        center.z + span * 0.42 + 0.55,
    )
    # 3/4 Rear-Left (+X driver, +Y rear=-Z glTF)
    loc_rear_34 = (
        center.x + span * 0.96 + 0.7,
        center.y + span * 1.15 + 0.9,
        center.z + span * 0.45 + 0.55,
    )
    # Right sidewalk profile (-X pure side elevation)
    loc_profile = (
        center.x - span * 1.68 - 0.9,
        center.y,
        center.z * 0.98 + 0.12,
    )

    return {
        "frontThreeQuarter": _render_camera(
            col,
            os.path.join(evidence_dir, f"{slug}-34-frontal.png"),
            loc_front_34,
            target,
            lens=42.0,
        ),
        "rearThreeQuarter": _render_camera(
            col,
            os.path.join(evidence_dir, f"{slug}-34-trasera.png"),
            loc_rear_34,
            target,
            lens=42.0,
        ),
        "profile": _render_camera(
            col,
            os.path.join(evidence_dir, f"{slug}-perfil.png"),
            loc_profile,
            (center.x, center.y, center.z * 0.92),
            lens=46.0,
        ),
    }


def render_lineup_and_steering_views(
    roots_and_offsets: list[tuple[bpy.types.Object, float]],
    evidence_dir: str,
) -> dict[str, str]:
    col = setup_vehicle_studio(ground_size=65.0, with_scale_bars=True)
    for root, ox in roots_and_offsets:
        root.location = (ox, 0.0, 0.0)

    lineup_path = _render_camera(
        col,
        os.path.join(evidence_dir, "lineup-4-vehiculos-escala.png"),
        loc=(-6.0, -10.8, 3.30),
        target=(0.25, -0.20, 0.95),
        lens=36.0,
    )

    # Articulate steering & wheel spin temporarily in memory to prove animation separation
    for root, _ in roots_and_offsets:
        for child in root.children:
            if child.name in ("steer_fl", "steer_fr"):
                child.rotation_euler.z = math.radians(22.0)
            elif child.name == "steer_front":
                child.rotation_euler.z = math.radians(24.0)
            for desc in [child, *child.children]:
                if desc.name.startswith("wheel_"):
                    desc.rotation_euler.x = math.radians(45.0)

    anim_path = _render_camera(
        col,
        os.path.join(evidence_dir, "animacion-ruedas-giro.png"),
        loc=(-5.2, -10.2, 2.55),
        target=(0.15, -0.35, 0.82),
        lens=35.0,
    )

    # Restore neutral pose cleanly
    for root, _ in roots_and_offsets:
        for child in root.children:
            child.rotation_euler = (0.0, 0.0, 0.0)
            for desc in child.children:
                desc.rotation_euler = (0.0, 0.0, 0.0)

    return {
        "lineup": lineup_path,
        "steeringAnimation": anim_path,
    }
