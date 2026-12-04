"""Reusable PBR material library for Pereira 2050 modular buildings.

Follows the `Kind_RRGGBB` naming convention consumed by `src/scene/materials/surfaceMaterials.ts`.
GLB exports intentionally omit image textures (keeping files tiny and self-contained) while carrying
accurate linear `Principled BSDF` factors for standalone `GLTFLoader` preview. For Blender EEVEE
studio renders, `apply_cc0_preview_textures` wires the matching Poly Haven CC0 maps from
`public/textures/`.
"""

from __future__ import annotations

import json
import os
from dataclasses import asdict, dataclass
from typing import Any

import bpy


@dataclass(frozen=True)
class MaterialPreset:
    name: str
    kind: str
    category: str
    label_es: str
    hex_rgb: str
    roughness: float
    metalness: float
    texture_set: str | None = None
    repeat_m: float | None = None
    tint_mix: float = 1.0
    albedo: float | None = None
    emissive: float = 0.0
    alpha: float = 1.0
    double_sided: bool = False


TEXTURE_MEAN_LUMINANCE: dict[str, float] = {
    "asphalt_02": 0.105,
    "cobblestone_floor_08": 0.281,
    "concrete_wall_008": 0.242,
    "patterned_paving_02": 0.135,
    "plastered_wall_04": 0.262,
    "red_brick_03": 0.107,
    "roof_tiles_14": 0.087,
}


MATERIAL_PRESETS: tuple[MaterialPreset, ...] = (
    # Ladrillo (red_brick_03)
    MaterialPreset("Brick_b4583d", "Brick", "ladrillo", "Ladrillo terracota Pereira", "b4583d", 0.85, 0.0, "red_brick_03", 2.4, 0.45, 0.20),
    MaterialPreset("Brick_9e4934", "Brick", "ladrillo", "Ladrillo tostado oscuro", "9e4934", 0.85, 0.0, "red_brick_03", 2.4, 0.45, 0.20),
    MaterialPreset("Brick_c46c4b", "Brick", "ladrillo", "Ladrillo ocre claro", "c46c4b", 0.85, 0.0, "red_brick_03", 2.4, 0.45, 0.20),
    # Concreto (concrete_wall_008)
    MaterialPreset("Concrete_c6c0b2", "Concrete", "concreto", "Concreto visto cálido", "c6c0b2", 0.82, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45),
    MaterialPreset("Concrete_b0aca4", "Concrete", "concreto", "Concreto estructural gris", "b0aca4", 0.82, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45),
    MaterialPreset("Concrete_dad6cc", "Concrete", "concreto", "Concreto claro losas", "dad6cc", 0.80, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45),
    MaterialPreset("Concrete_9aa0a3", "Concrete", "concreto", "Concreto gris frío", "9aa0a3", 0.82, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45),
    # Piedra (concrete_wall_008)
    MaterialPreset("Stone_8f887b", "Stone", "piedra", "Piedra gris zócalo", "8f887b", 0.78, 0.0, "concrete_wall_008", 2.2, 1.0, 0.55),
    MaterialPreset("Stone_d6cfc0", "Stone", "piedra", "Piedra bogotana cálida", "d6cfc0", 0.78, 0.0, "concrete_wall_008", 2.2, 1.0, 0.55),
    MaterialPreset("Stone_b5b7bb", "Stone", "piedra", "Granito claro", "b5b7bb", 0.78, 0.0, "concrete_wall_008", 2.2, 1.0, 0.55),
    # Pañete / Revoque (plastered_wall_04)
    MaterialPreset("Plaster_e9dfc8", "Plaster", "panete", "Pañete marfil cálido", "e9dfc8", 0.80, 0.0, "plastered_wall_04", 3.0, 1.0, 0.55),
    MaterialPreset("Plaster_d9c7a3", "Plaster", "panete", "Pañete arena republicano", "d9c7a3", 0.80, 0.0, "plastered_wall_04", 3.0, 1.0, 0.55),
    MaterialPreset("Plaster_cfd6d9", "Plaster", "panete", "Pañete gris azulado", "cfd6d9", 0.80, 0.0, "plastered_wall_04", 3.0, 1.0, 0.55),
    MaterialPreset("Plaster_f0e9dc", "Plaster", "panete", "Pañete blanco antiguo", "f0e9dc", 0.80, 0.0, "plastered_wall_04", 3.0, 1.0, 0.55),
    # Vidrio
    MaterialPreset("Glass_26333d", "Glass", "vidrio", "Vidrio arquitectónico oscuro", "26333d", 0.08, 0.35),
    MaterialPreset("Glass_2f4654", "Glass", "vidrio", "Vidrio comercial azulado", "2f4654", 0.08, 0.35),
    MaterialPreset("GlassLit_ebd090", "GlassLit", "vidrio", "Vitrina / ventana iluminada", "ebd090", 0.20, 0.0, emissive=0.55),
    MaterialPreset("GlassRail_9db3ba", "GlassRail", "vidrio", "Baranda vidrio templado", "9db3ba", 0.05, 0.0, alpha=0.32, double_sided=True),
    # Cubiertas
    MaterialPreset("Roof_86837c", "Roof", "cubierta", "Losa impermeable plana", "86837c", 0.85, 0.0, "concrete_wall_008", 4.0, 1.0, 0.30),
    MaterialPreset("Roof_8d8982", "Roof", "cubierta", "Losa clara técnica", "8d8982", 0.85, 0.0, "concrete_wall_008", 4.0, 1.0, 0.30),
    MaterialPreset("RoofTile_b5653c", "RoofTile", "cubierta", "Teja de barro tradicional", "b5653c", 0.78, 0.0, "roof_tiles_14", 2.6, 0.50, 0.20),
    MaterialPreset("RoofTile_a45330", "RoofTile", "cubierta", "Teja de barro envejecida", "a45330", 0.78, 0.0, "roof_tiles_14", 2.6, 0.50, 0.20),
    # Carpintería, metal, rótulos y toldos
    MaterialPreset("Wood_6b3d26", "Wood", "carpinteria", "Madera cedro cálido", "6b3d26", 0.68, 0.0),
    MaterialPreset("Wood_4a2c1d", "Wood", "carpinteria", "Madera nogal oscuro", "4a2c1d", 0.68, 0.0),
    MaterialPreset("Wood_2f5d50", "Wood", "carpinteria", "Carpintería verde café", "2f5d50", 0.68, 0.0),
    MaterialPreset("Metal_3a3f44", "Metal", "metal", "Aluminio grafito oscuro", "3a3f44", 0.45, 0.85),
    MaterialPreset("Metal_2a2d30", "Metal", "metal", "Hierro forjado negro", "2a2d30", 0.45, 0.85),
    MaterialPreset("Metal_7d858c", "Metal", "metal", "Acero galvanizado claro", "7d858c", 0.45, 0.85),
    MaterialPreset("Paint_a8322d", "Paint", "acento", "Pintura vino comercial", "a8322d", 0.60, 0.0),
    MaterialPreset("Paint_1f4e79", "Paint", "acento", "Pintura azul cívico", "1f4e79", 0.60, 0.0),
    MaterialPreset("Paint_2e6b4f", "Paint", "acento", "Pintura verde galería", "2e6b4f", 0.60, 0.0),
    MaterialPreset("Paint_efe9dc", "Paint", "acento", "Pintura crema marcos", "efe9dc", 0.60, 0.0),
    MaterialPreset("Awning_a8322d", "Awning", "acento", "Lona toldo vino", "a8322d", 0.90, 0.0, double_sided=True),
    MaterialPreset("Awning_1f4e79", "Awning", "acento", "Lona toldo azul", "1f4e79", 0.90, 0.0, double_sided=True),
    MaterialPreset("Awning_2e6b4f", "Awning", "acento", "Lona toldo verde", "2e6b4f", 0.90, 0.0, double_sided=True),
)

PRESET_BY_NAME: dict[str, MaterialPreset] = {p.name: p for p in MATERIAL_PRESETS}


KIND_FALLBACKS: dict[str, dict[str, Any]] = {
    "Brick": {"roughness": 0.85, "metalness": 0.0, "texture_set": "red_brick_03", "repeat_m": 2.4, "tint_mix": 0.45, "albedo": 0.20},
    "Concrete": {"roughness": 0.82, "metalness": 0.0, "texture_set": "concrete_wall_008", "repeat_m": 3.2, "tint_mix": 1.0, "albedo": 0.45},
    "Stone": {"roughness": 0.78, "metalness": 0.0, "texture_set": "concrete_wall_008", "repeat_m": 2.2, "tint_mix": 1.0, "albedo": 0.55},
    "Plaster": {"roughness": 0.80, "metalness": 0.0, "texture_set": "plastered_wall_04", "repeat_m": 3.0, "tint_mix": 1.0, "albedo": 0.55},
    "Roof": {"roughness": 0.85, "metalness": 0.0, "texture_set": "concrete_wall_008", "repeat_m": 4.0, "tint_mix": 1.0, "albedo": 0.30},
    "RoofTile": {"roughness": 0.78, "metalness": 0.0, "texture_set": "roof_tiles_14", "repeat_m": 2.6, "tint_mix": 0.50, "albedo": 0.20},
    "Glass": {"roughness": 0.08, "metalness": 0.35},
    "GlassLit": {"roughness": 0.20, "metalness": 0.0, "emissive": 0.55},
    "GlassRail": {"roughness": 0.05, "metalness": 0.0, "alpha": 0.32, "double_sided": True},
    "Wood": {"roughness": 0.68, "metalness": 0.0},
    "Metal": {"roughness": 0.45, "metalness": 0.85},
    "Paint": {"roughness": 0.60, "metalness": 0.0},
    "Awning": {"roughness": 0.90, "metalness": 0.0, "double_sided": True},
}


def srgb_to_linear_channel(c: float) -> float:
    if c <= 0.04045:
        return c / 12.92
    return ((c + 0.055) / 1.055) ** 2.4


def hex_to_linear_rgb(hex_rgb: str) -> tuple[float, float, float]:
    h = hex_rgb.lstrip("#")
    if len(h) != 6:
        return (0.6, 0.6, 0.6)
    r = srgb_to_linear_channel(int(h[0:2], 16) / 255.0)
    g = srgb_to_linear_channel(int(h[2:4], 16) / 255.0)
    b = srgb_to_linear_channel(int(h[4:6], 16) / 255.0)
    return (r, g, b)


def parse_material_spec(name: str) -> MaterialPreset:
    if name in PRESET_BY_NAME:
        return PRESET_BY_NAME[name]
    parts = name.split("_")
    kind = parts[0] if parts else "Paint"
    hex_rgb = parts[-1] if len(parts) > 1 and len(parts[-1]) == 6 else "cccccc"
    fb = KIND_FALLBACKS.get(kind, {"roughness": 0.75, "metalness": 0.0})
    return MaterialPreset(
        name=name,
        kind=kind,
        category=kind.lower(),
        label_es=name,
        hex_rgb=hex_rgb,
        roughness=float(fb.get("roughness", 0.75)),
        metalness=float(fb.get("metalness", 0.0)),
        texture_set=fb.get("texture_set"),
        repeat_m=fb.get("repeat_m"),
        tint_mix=float(fb.get("tint_mix", 1.0)),
        albedo=fb.get("albedo"),
        emissive=float(fb.get("emissive", 0.0)),
        alpha=float(fb.get("alpha", 1.0)),
        double_sided=bool(fb.get("double_sided", False)),
    )


def calibrated_linear_colour(spec: MaterialPreset) -> tuple[float, float, float]:
    """Matches calibratedColour in src/scene/materials/surfaceMaterials.ts for EEVEE previews."""
    r, g, b = hex_to_linear_rgb(spec.hex_rgb)
    if spec.texture_set is None or spec.albedo is None:
        return (r, g, b)
    mix = spec.tint_mix
    cr = 1.0 + (r - 1.0) * mix
    cg = 1.0 + (g - 1.0) * mix
    cb = 1.0 + (b - 1.0) * mix
    mean = TEXTURE_MEAN_LUMINANCE.get(spec.texture_set, 0.25)
    lum = 0.2126 * cr + 0.7152 * cg + 0.0722 * cb
    scale = spec.albedo / (mean * max(0.02, lum))
    cap = 4.5 / max(cr, cg, cb, 1e-3)
    k = min(scale, cap)
    return (cr * k, cg * k, cb * k)


def configure_gltf_material(name: str) -> bpy.types.Material:
    """Create or update a clean Principled BSDF material ready for imageless GLB export."""
    spec = parse_material_spec(name)
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (300, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (0, 0)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    rgb = hex_to_linear_rgb(spec.hex_rgb)
    bsdf.inputs["Base Color"].default_value = (rgb[0], rgb[1], rgb[2], 1.0)
    bsdf.inputs["Roughness"].default_value = spec.roughness
    bsdf.inputs["Metallic"].default_value = spec.metalness
    if "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = spec.alpha
    if spec.emissive > 0.0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (rgb[0], rgb[1], rgb[2], 1.0)
        if "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = spec.emissive

    mat.diffuse_color = (rgb[0], rgb[1], rgb[2], spec.alpha)
    mat.roughness = spec.roughness
    mat.metallic = spec.metalness
    mat.use_backface_culling = not spec.double_sided

    if spec.alpha < 0.999 and hasattr(mat, "surface_render_method"):
        mat.surface_render_method = "BLENDED"
    elif hasattr(mat, "surface_render_method"):
        mat.surface_render_method = "DITHERED"
    return mat


def _load_image_cached(filepath: str, colorspace: str) -> bpy.types.Image:
    name = os.path.basename(os.path.dirname(filepath)) + "_" + os.path.basename(filepath)
    img = bpy.data.images.get(name)
    if img is None:
        img = bpy.data.images.load(filepath, check_existing=True)
        img.name = name
    img.colorspace_settings.name = colorspace
    return img


def apply_cc0_preview_textures(materials: list[bpy.types.Material], textures_root: str) -> None:
    """Wire Poly Haven CC0 maps in-memory for Blender EEVEE renders ONLY (after GLB export)."""
    for mat in materials:
        spec = parse_material_spec(mat.name)
        if not spec.texture_set or not spec.repeat_m:
            continue
        tex_dir = os.path.join(textures_root, spec.texture_set)
        diff_path = os.path.join(tex_dir, "diff.jpg")
        norm_path = os.path.join(tex_dir, "normal.jpg")
        arm_path = os.path.join(tex_dir, "arm.jpg")
        if not (os.path.exists(diff_path) and os.path.exists(norm_path) and os.path.exists(arm_path)):
            continue

        mat.use_nodes = True
        nt = mat.node_tree
        nt.nodes.clear()

        out = nt.nodes.new("ShaderNodeOutputMaterial")
        out.location = (520, 0)
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.location = (220, 0)
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

        tex_coord = nt.nodes.new("ShaderNodeTexCoord")
        tex_coord.location = (-860, 0)
        mapping = nt.nodes.new("ShaderNodeMapping")
        mapping.location = (-660, 0)
        rep = 1.0 / spec.repeat_m
        mapping.inputs["Scale"].default_value = (rep, rep, 1.0)
        nt.links.new(tex_coord.outputs["UV"], mapping.inputs["Vector"])

        # Base color * calibrated tint
        tex_diff = nt.nodes.new("ShaderNodeTexImage")
        tex_diff.location = (-380, 260)
        tex_diff.image = _load_image_cached(diff_path, "sRGB")
        nt.links.new(mapping.outputs["Vector"], tex_diff.inputs["Vector"])

        tint_node = nt.nodes.new("ShaderNodeMix")
        tint_node.data_type = "RGBA"
        tint_node.blend_type = "MULTIPLY"
        tint_node.location = (-60, 260)
        tint_node.inputs["Factor"].default_value = 1.0
        cal = calibrated_linear_colour(spec)
        tint_node.inputs[7].default_value = (cal[0], cal[1], cal[2], 1.0)
        nt.links.new(tex_diff.outputs["Color"], tint_node.inputs[6])

        # ARM map: R=AO, G=Roughness, B=Metallic
        tex_arm = nt.nodes.new("ShaderNodeTexImage")
        tex_arm.location = (-380, -20)
        tex_arm.image = _load_image_cached(arm_path, "Non-Color")
        nt.links.new(mapping.outputs["Vector"], tex_arm.inputs["Vector"])

        sep_arm = nt.nodes.new("ShaderNodeSeparateColor")
        sep_arm.location = (-120, -20)
        nt.links.new(tex_arm.outputs["Color"], sep_arm.inputs["Color"])

        ao_mix = nt.nodes.new("ShaderNodeMix")
        ao_mix.data_type = "RGBA"
        ao_mix.blend_type = "MULTIPLY"
        ao_mix.location = (60, 200)
        ao_mix.inputs["Factor"].default_value = 0.55
        nt.links.new(tint_node.outputs[2], ao_mix.inputs[6])
        nt.links.new(sep_arm.outputs["Red"], ao_mix.inputs[7])
        nt.links.new(ao_mix.outputs[2], bsdf.inputs["Base Color"])

        nt.links.new(sep_arm.outputs["Green"], bsdf.inputs["Roughness"])
        nt.links.new(sep_arm.outputs["Blue"], bsdf.inputs["Metallic"])

        # OpenGL normal map
        tex_norm = nt.nodes.new("ShaderNodeTexImage")
        tex_norm.location = (-380, -320)
        tex_norm.image = _load_image_cached(norm_path, "Non-Color")
        nt.links.new(mapping.outputs["Vector"], tex_norm.inputs["Vector"])

        norm_node = nt.nodes.new("ShaderNodeNormalMap")
        norm_node.location = (-60, -320)
        norm_node.inputs["Strength"].default_value = 0.70
        nt.links.new(tex_norm.outputs["Color"], norm_node.inputs["Color"])
        nt.links.new(norm_node.outputs["Normal"], bsdf.inputs["Normal"])


def export_materials_library_json(out_path: str) -> dict[str, Any]:
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    payload = {
        "schemaVersion": "1.0",
        "convention": "Kind_RRGGBB",
        "texturesOrigin": "Poly Haven CC0 1.0 (public/textures/)",
        "materials": [asdict(preset) for preset in MATERIAL_PRESETS],
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, indent=2, ensure_ascii=False)
        fh.write("\n")
    return payload


def build_materials_blend(blend_out: str, textures_root: str) -> None:
    """Create a browsable Blender Asset Library .blend containing material swatch tiles."""
    os.makedirs(os.path.dirname(blend_out), exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0

    col = bpy.data.collections.new("Pereira_Materials")
    scene.collection.children.link(col)

    cols = 6
    spacing = 1.6
    mats: list[bpy.types.Material] = []
    for idx, preset in enumerate(MATERIAL_PRESETS):
        mat = configure_gltf_material(preset.name)
        mat.asset_mark()
        mat.asset_data.description = f"{preset.label_es} ({preset.category}) — Pereira 2050"
        mats.append(mat)

        gx = (idx % cols) * spacing
        gy = -(idx // cols) * spacing
        bpy.ops.mesh.primitive_cube_add(size=1.1, location=(gx, gy, 0.55))
        swatch = bpy.context.active_object
        swatch.name = f"Swatch_{preset.name}"
        swatch.data.name = f"Swatch_{preset.name}"
        swatch.data.materials.append(mat)
        for c in list(swatch.users_collection):
            c.objects.unlink(swatch)
        col.objects.link(swatch)

    apply_cc0_preview_textures(mats, textures_root)
    bpy.ops.wm.save_as_mainfile(filepath=blend_out)
