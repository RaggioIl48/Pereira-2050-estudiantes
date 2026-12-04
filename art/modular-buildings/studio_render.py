"""Comparable outdoor Pereira daylight studio renderer using Blender 5.2 EEVEE.

Renders individual 3/4, front elevation, rear 3/4, variant comparisons, and a side-by-side
street lineup under identical calibrated lighting and camera geometry.
"""

from __future__ import annotations

import math
import os
from typing import Iterable

import bmesh
import bpy
from mathutils import Vector

from material_library import apply_cc0_preview_textures  # type: ignore  # noqa: E402


def _clear_collection(name: str) -> None:
    if name in bpy.data.collections:
        col = bpy.data.collections[name]
        for obj in list(col.objects):
            bpy.data.objects.remove(obj, do_unlink=True)
        bpy.data.collections.remove(col)


def setup_pereira_daylight_studio(ground_size: float = 90.0) -> bpy.types.Collection:
    """Configure deterministic outdoor Pereira daylight studio in `Studio_Pereira`."""
    _clear_collection("Studio_Pereira")
    col = bpy.data.collections.new("Studio_Pereira")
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
    scene.view_settings.exposure = 0.0

    world = bpy.data.worlds.get("PereiraStudioWorld") or bpy.data.worlds.new("PereiraStudioWorld")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputWorld")
    out.location = (560, 0)
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.location = (300, 0)
    bg.inputs["Strength"].default_value = 0.95
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    tex_coord.location = (-580, 0)
    sep_xyz = nt.nodes.new("ShaderNodeSeparateXYZ")
    sep_xyz.location = (-360, 0)
    nt.links.new(tex_coord.outputs["Generated"], sep_xyz.inputs["Vector"])

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.location = (-120, 40)
    cr = ramp.color_ramp
    cr.elements[0].position = 0.0
    cr.elements[0].color = (0.34, 0.33, 0.31, 1.0)
    cr.elements[1].position = 0.50
    cr.elements[1].color = (0.76, 0.83, 0.91, 1.0)
    e2 = cr.elements.new(0.72)
    e2.color = (0.44, 0.62, 0.86, 1.0)
    e3 = cr.elements.new(0.96)
    e3.color = (0.26, 0.44, 0.72, 1.0)
    nt.links.new(sep_xyz.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])

    # Warm tropical sun from front-right (+X, -Y, +Z) so street facades show crisp architectural relief
    sun_data = bpy.data.lights.new("Pereira_Sun", type="SUN")
    sun_data.energy = 3.8
    sun_data.color = (1.0, 0.95, 0.86)
    sun_data.angle = math.radians(1.6)
    sun_obj = bpy.data.objects.new("Pereira_Sun", sun_data)
    sun_dir = Vector((-0.62, 0.56, -0.55)).normalized()
    sun_obj.rotation_euler = sun_dir.to_track_quat("-Z", "Y").to_euler()
    col.objects.link(sun_obj)

    # Soft cool sky fill from opposite front-left to preserve readable details in shadow
    fill_data = bpy.data.lights.new("Pereira_SkyFill", type="AREA")
    fill_data.energy = 1400.0
    fill_data.color = (0.76, 0.86, 1.0)
    fill_data.size = 18.0
    fill_obj = bpy.data.objects.new("Pereira_SkyFill", fill_data)
    fill_obj.location = (-18.0, -22.0, 14.0)
    fill_obj.rotation_euler = (Vector((0.0, 0.0, 4.0)) - fill_obj.location).to_track_quat("-Z", "Y").to_euler()
    col.objects.link(fill_obj)

    # Neutral matte sidewalk/plaza base plane at Z=-0.002 for clean contact shadows
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=ground_size)
    mesh = bpy.data.meshes.new("StudioGroundMesh")
    bm.to_mesh(mesh)
    bm.free()
    gnd = bpy.data.objects.new("StudioGround", mesh)
    gnd.location = (0.0, 0.0, -0.002)
    mat_gnd = bpy.data.materials.new("StudioGroundMat")
    mat_gnd.use_nodes = True
    bsdf = mat_gnd.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.28, 0.27, 0.25, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.88
    gnd.data.materials.append(mat_gnd)
    col.objects.link(gnd)

    return col


def _ensure_camera(col: bpy.types.Collection, name: str = "StudioCam") -> bpy.types.Object:
    cam_obj = bpy.data.objects.get(name)
    if cam_obj is None:
        cam_data = bpy.data.cameras.new(name)
        cam_obj = bpy.data.objects.new(name, cam_data)
        col.objects.link(cam_obj)
    bpy.context.scene.camera = cam_obj
    return cam_obj


def render_view(
    col: bpy.types.Collection,
    out_path: str,
    loc: tuple[float, float, float],
    target: tuple[float, float, float],
    lens: float = 38.0,
) -> str:
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    cam_obj = _ensure_camera(col)
    cam_obj.data.lens = lens
    cam_obj.data.clip_start = 0.2
    cam_obj.data.clip_end = 500.0
    cam_obj.location = Vector(loc)
    cam_obj.rotation_euler = (Vector(target) - cam_obj.location).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    return out_path


def render_building_views(
    obj: bpy.types.Object,
    slug: str,
    w: float,
    d: float,
    h: float,
    evidence_dir: str,
    textures_root: str,
    variant_overrides: dict[str, str] | None = None,
    apply_variant_fn=None,
) -> dict[str, str]:
    """Render default (3/4, front, rear-3/4) and variant (3/4) views for one building."""
    col = setup_pereira_daylight_studio(ground_size=80.0)
    apply_cc0_preview_textures(list(obj.data.materials), textures_root)

    span = max(w, d, h * 1.15)
    target = (0.0, 0.0, h * 0.48)
    cam_34 = (span * 1.18 + 3.5, -span * 1.32 - 4.5, h * 0.56 + 3.0)
    cam_front = (0.0, -d * 0.5 - span * 1.65, h * 0.50 + 0.5)
    cam_rear = (-span * 1.18 - 3.5, span * 1.28 + 4.5, h * 0.62 + 3.5)

    outputs = {
        "threeQuarterDefault": render_view(col, os.path.join(evidence_dir, f"{slug}-34-default.png"), cam_34, target, lens=34.0),
        "front": render_view(col, os.path.join(evidence_dir, f"{slug}-frontal.png"), cam_front, (0.0, 0.0, h * 0.48), lens=36.0),
        "rearThreeQuarter": render_view(col, os.path.join(evidence_dir, f"{slug}-trasera-34.png"), cam_rear, target, lens=34.0),
    }

    if variant_overrides and apply_variant_fn is not None:
        mats = apply_variant_fn(obj, variant_overrides)
        apply_cc0_preview_textures(mats, textures_root)
        outputs["threeQuarterVariant"] = render_view(
            col, os.path.join(evidence_dir, f"{slug}-34-variante.png"), cam_34, target, lens=34.0
        )

    return outputs


def render_lineup_comparison(
    objs: Iterable[bpy.types.Object],
    offsets_x: list[float],
    out_path: str,
    textures_root: str,
) -> str:
    """Render all 3 example buildings side-by-side along a shared street frontage."""
    col = setup_pereira_daylight_studio(ground_size=140.0)
    all_mats: list[bpy.types.Material] = []
    for obj, ox in zip(objs, offsets_x):
        obj.location = (ox, 0.0, 0.0)
        all_mats.extend(m for m in obj.data.materials if m is not None)
    apply_cc0_preview_textures(all_mats, textures_root)

    return render_view(
        col,
        out_path,
        loc=(16.0, -64.0, 18.0),
        target=(2.0, 0.0, 8.8),
        lens=34.0,
    )


def render_components_showcase(
    comp_objs: Iterable[bpy.types.Object],
    out_path: str,
    textures_root: str,
) -> str:
    """Render all 8 modular architectural components cleanly in studio lighting."""
    col = setup_pereira_daylight_studio(ground_size=120.0)
    all_mats: list[bpy.types.Material] = []
    for obj in comp_objs:
        all_mats.extend(m for m in obj.data.materials if m is not None)
    apply_cc0_preview_textures(all_mats, textures_root)

    return render_view(
        col,
        out_path,
        loc=(6.0, -40.0, 11.0),
        target=(0.0, 0.0, 1.8),
        lens=28.0,
    )
