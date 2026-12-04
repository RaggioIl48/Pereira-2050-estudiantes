"""Material library for Parque El Lago Uribe Uribe (Pereira 2050).

Follows the `Kind_RRGGBB` PBR convention of `src/scene/materials/surfaceMaterials.ts`.
Exports are strictly imageless Core glTF 2.0 (`export_image_format="NONE"`, zero extensions)
with metric UVs (`1 UV = 1 m`).
"""

from __future__ import annotations

import json
import os
from dataclasses import asdict, dataclass
from typing import Any

import bpy


@dataclass(frozen=True)
class ParkMaterialSpec:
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
    "cobblestone_floor_08": 0.281,
    "concrete_wall_008": 0.242,
    "patterned_paving_02": 0.135,
    "plastered_wall_04": 0.262,
    "roof_tiles_14": 0.087,
}

PARK_MATERIALS: tuple[ParkMaterialSpec, ...] = (
    # Plaza, causeway, coping and lake
    ParkMaterialSpec("Stone_b3a998", "Stone", "piedra", "Losa de piedra gris beige de la plaza y la calzada del lago",
                     "b3a998", 0.82, 0.0, "concrete_wall_008", 2.2, 1.0, 0.55),
    ParkMaterialSpec("Stone_a79f8e", "Stone", "piedra", "Piedra gris del borde del lago y de los muros de la calzada",
                     "a79f8e", 0.84, 0.0, "concrete_wall_008", 2.2, 1.0, 0.55),
    ParkMaterialSpec("Concrete_c2bdb2", "Concrete", "concreto", "Concreto claro de los pedestales de los chorros",
                     "c2bdb2", 0.80, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45),
    ParkMaterialSpec("Curb_9d998f", "Curb", "bordillo", "Bordillo de los prados y jardineras",
                     "9d998f", 0.86, 0.0, "concrete_wall_008", 2.0, 1.0, 0.40),
    ParkMaterialSpec("Grass_5e8d3a", "Grass", "vegetacion", "Prado de los segmentos norte y sur",
                     "5e8d3a", 0.88, 0.0),
    ParkMaterialSpec("Leaf_93b43c", "Leaf", "vegetacion", "Seto bajo verde amarillento que rodea el lago",
                     "93b43c", 0.88, 0.0),
    ParkMaterialSpec("Paint_9ca67c", "Paint", "agua", "Lamina de agua verde grisacea (fotos 1 y 2); mate para no reflejar el cielo",
                     "9ca67c", 0.55, 0.0),
    ParkMaterialSpec("Paint_9ba35a", "Paint", "pintura", "Fondo verde oliva del estanque (se ve amarillo verdoso en la foto 2)",
                     "9ba35a", 0.7, 0.0),
    ParkMaterialSpec("GlassRail_cfe0e6", "GlassRail", "vidrio", "Vidrio claro translucido de cafe y estaciones",
                     "cfe0e6", 0.05, 0.0, alpha=0.4, double_sided=True),
    ParkMaterialSpec("GlassRail_dfeff2", "GlassRail", "agua", "Chorros de agua translucidos",
                     "dfeff2", 0.05, 0.0, alpha=0.45, double_sided=True),
    # Iglesia San Antonio Maria Claret
    ParkMaterialSpec("Stone_d6c593", "Stone", "piedra", "Piedra arenisca crema amarillenta de la fachada de la iglesia",
                     "d6c593", 0.80, 0.0, "concrete_wall_008", 2.2, 1.0, 0.55),
    ParkMaterialSpec("Plaster_e2d6ac", "Plaster", "panete", "Panete crema de la torre y de la cupula",
                     "e2d6ac", 0.78, 0.0, "plastered_wall_04", 3.0, 1.0, 0.55),
    ParkMaterialSpec("Stone_8c8576", "Stone", "piedra", "Piedra gris de la aguja y los pinaculos",
                     "8c8576", 0.84, 0.0, "concrete_wall_008", 2.2, 1.0, 0.55),
    ParkMaterialSpec("Stone_b79a66", "Stone", "piedra", "Ocre de la cupula",
                     "b79a66", 0.80, 0.0, "concrete_wall_008", 2.2, 1.0, 0.55),
    ParkMaterialSpec("Stone_c9bfa6", "Stone", "piedra", "Molduras y cornisas claras",
                     "c9bfa6", 0.80, 0.0, "concrete_wall_008", 2.2, 1.0, 0.55),
    ParkMaterialSpec("Roof_7b736a", "Roof", "cubierta", "Cubierta gris de naves y capillas",
                     "7b736a", 0.82, 0.0, "concrete_wall_008", 4.0, 1.0, 0.30),
    ParkMaterialSpec("Paint_ece6d6", "Paint", "pintura", "Esferas blancas de los relojes",
                     "ece6d6", 0.6, 0.0),
    # Glass, metal and the administrative tower
    ParkMaterialSpec("Glass_263a4a", "Glass", "vidrio", "Vidrio tintado oscuro",
                     "263a4a", 0.08, 0.35),
    ParkMaterialSpec("Glass_1f2c38", "Glass", "vidrio", "Muro cortina azul oscuro de la Unidad Administrativa",
                     "1f2c38", 0.08, 0.35),
    ParkMaterialSpec("Metal_3b4249", "Metal", "metal", "Acero grafito",
                     "3b4249", 0.45, 0.85),
    ParkMaterialSpec("Metal_9aa2aa", "Metal", "metal", "Acero galvanizado de las estaciones",
                     "9aa2aa", 0.38, 0.85),
    ParkMaterialSpec("Concrete_d8d1c3", "Concrete", "concreto", "Franja vertical crema de la Unidad Administrativa",
                     "d8d1c3", 0.80, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45),
    ParkMaterialSpec("Concrete_8e8a82", "Concrete", "concreto", "Losas y antepechos grises",
                     "8e8a82", 0.84, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45),
    # Cafe pavilion and Megabus stations
    ParkMaterialSpec("Paint_f1efe9", "Paint", "pintura", "Cubierta blanca delgada del pabellon",
                     "f1efe9", 0.6, 0.0),
    ParkMaterialSpec("Wood_9a6b45", "Wood", "madera", "Celosia de madera del pabellon",
                     "9a6b45", 0.68, 0.0),
    ParkMaterialSpec("Brick_8f4f3c", "Brick", "ladrillo", "Panel de ladrillo rojizo del pabellon",
                     "8f4f3c", 0.8, 0.0, "red_brick_03", 2.4, 0.45, 0.20),
    ParkMaterialSpec("Paving_b8b0a2", "Paving", "pavimento", "Plataforma de las estaciones",
                     "b8b0a2", 0.80, 0.0, "patterned_paving_02", 3.0, 0.60, 0.35),
)
SPEC_BY_NAME: dict[str, ParkMaterialSpec] = {s.name: s for s in PARK_MATERIALS}


def _srgb_to_linear(c: float) -> float:
    if c <= 0.04045:
        return c / 12.92
    return ((c + 0.055) / 1.055) ** 2.4


def _hex_to_linear_rgb(hex_rgb: str) -> tuple[float, float, float]:
    h = hex_rgb.lstrip("#")
    return (
        _srgb_to_linear(int(h[0:2], 16) / 255.0),
        _srgb_to_linear(int(h[2:4], 16) / 255.0),
        _srgb_to_linear(int(h[4:6], 16) / 255.0),
    )


def _calibrated_linear_colour(spec: ParkMaterialSpec) -> tuple[float, float, float]:
    r, g, b = _hex_to_linear_rgb(spec.hex_rgb)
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
    """Create or return a clean Core-glTF-2.0 Principled BSDF material (zero extensions)."""
    mat = bpy.data.materials.get(name)
    if mat is not None:
        return mat
    spec = SPEC_BY_NAME[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (320, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (0, 0)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    rgb = _hex_to_linear_rgb(spec.hex_rgb)
    bsdf.inputs["Base Color"].default_value = (rgb[0], rgb[1], rgb[2], 1.0)
    bsdf.inputs["Roughness"].default_value = spec.roughness
    bsdf.inputs["Metallic"].default_value = spec.metalness
    if "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = spec.alpha

    mat.diffuse_color = (rgb[0], rgb[1], rgb[2], spec.alpha)
    mat.roughness = spec.roughness
    mat.metallic = spec.metalness
    mat.use_backface_culling = not spec.double_sided
    if hasattr(mat, "surface_render_method"):
        mat.surface_render_method = "BLENDED" if spec.alpha < 0.999 else "DITHERED"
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
    """Attach Poly Haven CC0 maps in-memory for .blend inspection (never exported to GLB)."""
    for mat in materials:
        spec = SPEC_BY_NAME.get(mat.name)
        if spec is None or not spec.texture_set or not spec.repeat_m:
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

        tex_diff = nt.nodes.new("ShaderNodeTexImage")
        tex_diff.location = (-380, 260)
        tex_diff.image = _load_image_cached(diff_path, "sRGB")
        nt.links.new(mapping.outputs["Vector"], tex_diff.inputs["Vector"])

        tint_node = nt.nodes.new("ShaderNodeMix")
        tint_node.data_type = "RGBA"
        tint_node.blend_type = "MULTIPLY"
        tint_node.location = (-60, 260)
        tint_node.inputs["Factor"].default_value = 1.0
        cal = _calibrated_linear_colour(spec)
        tint_node.inputs[7].default_value = (cal[0], cal[1], cal[2], 1.0)
        nt.links.new(tex_diff.outputs["Color"], tint_node.inputs[6])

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
        "sharedMaterialCount": len(PARK_MATERIALS),
        "texturesOrigin": "Poly Haven CC0 1.0 (public/textures/)",
        "materials": [asdict(preset) for preset in PARK_MATERIALS],
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, indent=2, ensure_ascii=False)
        fh.write("\n")
    return payload
