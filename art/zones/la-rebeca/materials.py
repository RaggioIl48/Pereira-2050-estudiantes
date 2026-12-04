"""Shared material library for Parque La Rebeca, Parque Popular Modelo & Clínica Comfamiliar (Pereira 2050).

Follows the `Kind_RRGGBB` PBR convention compatible with `src/scene/materials/surfaceMaterials.ts`.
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
class LaRebecaMaterialSpec:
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
    "red_brick_03": 0.107,
}

LA_REBECA_MATERIALS: tuple[LaRebecaMaterialSpec, ...] = (
    # Concrete & stone (parks, terraces, retaining walls, plinths, La Rebeca sculpture)
    LaRebecaMaterialSpec(
        "Concrete_e4dfd5", "Concrete", "concreto",
        "Ferroconcreto cálido escultura La Rebeca y cornisas Mall Plaza",
        "e4dfd5", 0.78, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45,
    ),
    LaRebecaMaterialSpec(
        "Concrete_d8d4cc", "Concrete", "concreto",
        "Concreto arquitectónico claro bancas, muretes y remates",
        "d8d4cc", 0.80, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45,
    ),
    LaRebecaMaterialSpec(
        "Concrete_b5b0a6", "Concrete", "concreto",
        "Concreto medio contrahuellas, rampas y zócalos de parque",
        "b5b0a6", 0.84, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45,
    ),
    LaRebecaMaterialSpec(
        "Concrete_6f6c66", "Concrete", "concreto",
        "Concreto estructural oscuro muros de contención y basamento Comfamiliar",
        "6f6c66", 0.86, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45,
    ),
    LaRebecaMaterialSpec(
        "Stone_c6bfb2", "Stone", "piedra",
        "Piedra clara taza de fuente, pedestal, jardineras y peldaños",
        "c6bfb2", 0.76, 0.0, "concrete_wall_008", 2.2, 1.0, 0.55,
    ),
    LaRebecaMaterialSpec(
        "Stone_8b857b", "Stone", "piedra",
        "Piedra natural muros de contención, borde de fuente y zócalo Mall Plaza",
        "8b857b", 0.80, 0.0, "concrete_wall_008", 2.2, 1.0, 0.55,
    ),

    # Brick, plaster & roofs (Clínica Comfamiliar, Urgencias, La Rebeca Mall Plaza)
    LaRebecaMaterialSpec(
        "Brick_9e4f36", "Brick", "ladrillo",
        "Ladrillo terracota a la vista Clínica Comfamiliar y Mall Plaza",
        "9e4f36", 0.84, 0.0, "red_brick_03", 2.4, 0.45, 0.20,
    ),
    LaRebecaMaterialSpec(
        "Brick_7d3c28", "Brick", "ladrillo",
        "Ladrillo oscuro machones y basamento en ladera Comfamiliar",
        "7d3c28", 0.86, 0.0, "red_brick_03", 2.4, 0.45, 0.20,
    ),
    LaRebecaMaterialSpec(
        "Plaster_efeae0", "Plaster", "panete",
        "Pañete crema claro pisos superiores La Rebeca Mall Plaza",
        "efeae0", 0.78, 0.0, "plastered_wall_04", 3.0, 1.0, 0.55,
    ),
    LaRebecaMaterialSpec(
        "Roof_6e7278", "Roof", "cubierta",
        "Cubierta técnica gris edificios institucionales y comerciales",
        "6e7278", 0.82, 0.0, "concrete_wall_008", 4.0, 1.0, 0.30,
    ),

    # Park paving, sidewalks & curbs
    LaRebecaMaterialSpec(
        "Cobble_9a948a", "Cobble", "adoquin",
        "Adoquín radial piedra plazoleta central Fuente La Rebeca",
        "9a948a", 0.84, 0.0, "cobblestone_floor_08", 2.0, 0.60, 0.30,
    ),
    LaRebecaMaterialSpec(
        "Paving_c47b63", "Paving", "pavimento",
        "Adoquín terracota senderos de parque y corredor peatonal",
        "c47b63", 0.80, 0.0, "patterned_paving_02", 3.0, 0.60, 0.35,
    ),
    LaRebecaMaterialSpec(
        "Paving_b8aea0", "Paving", "pavimento",
        "Adoquín claro terrazas y anillos peatonales",
        "b8aea0", 0.80, 0.0, "patterned_paving_02", 3.0, 0.60, 0.35,
    ),
    LaRebecaMaterialSpec(
        "Sidewalk_cfc9be", "Sidewalk", "anden",
        "Andén concreto escobado accesos y plazoletas",
        "cfc9be", 0.84, 0.0, "cobblestone_floor_08", 2.6, 0.60, 0.38,
    ),
    LaRebecaMaterialSpec(
        "Curb_b8b2a8", "Curb", "sardinel",
        "Sardinel prefabricado perimetral parques y corredor",
        "b8b2a8", 0.80, 0.0, "concrete_wall_008", 2.0, 1.0, 0.40,
    ),

    # Glass & fountain water
    LaRebecaMaterialSpec(
        "Glass_4c7b92", "Glass", "agua",
        "Lámina de agua turquesa Fuente La Rebeca",
        "4c7b92", 0.08, 0.35,
    ),
    LaRebecaMaterialSpec(
        "Glass_263a4a", "Glass", "vidrio",
        "Vidrio arquitectónico tintado oscuro fachadas",
        "263a4a", 0.08, 0.35,
    ),
    LaRebecaMaterialSpec(
        "GlassLit_d8ecff", "GlassLit", "vidrio_iluminado",
        "Vidrio clínico iluminado frío Clínica y Urgencias Comfamiliar",
        "d8ecff", 0.20, 0.0, emissive=0.55,
    ),
    LaRebecaMaterialSpec(
        "GlassLit_f4dc9e", "GlassLit", "vidrio_iluminado",
        "Vitrina gastronómica cálida La Rebeca Mall Plaza",
        "f4dc9e", 0.20, 0.0, emissive=0.55,
    ),
    LaRebecaMaterialSpec(
        "GlassRail_9db3ba", "GlassRail", "baranda_vidrio",
        "Vidrio templado balcones Mall Plaza y chorros de agua",
        "9db3ba", 0.05, 0.0, alpha=0.32, double_sided=True,
    ),

    # Metals & timber
    LaRebecaMaterialSpec(
        "Metal_1d4e89", "Metal", "metal",
        "Aluminio azul institucional Comfamiliar carpinterías y pórtico",
        "1d4e89", 0.42, 0.85,
    ),
    LaRebecaMaterialSpec(
        "Metal_3b4249", "Metal", "metal",
        "Acero grafito barandas, celosías técnicas y carpintería Mall Plaza",
        "3b4249", 0.45, 0.85,
    ),
    LaRebecaMaterialSpec(
        "Wood_8b5e3c", "Wood", "madera",
        "Madera teca listones de bancas y pérgola gastronómica Mall Plaza",
        "8b5e3c", 0.68, 0.0,
    ),

    # Institutional paint, awnings, tactile markings, emissive & landscaping
    LaRebecaMaterialSpec(
        "Paint_1b5ca8", "Paint", "pintura",
        "Franja institucional azul Comfamiliar antepechos y ático",
        "1b5ca8", 0.58, 0.0,
    ),
    LaRebecaMaterialSpec(
        "Paint_c82828", "Paint", "pintura",
        "Rojo cruz y franja Urgencias 24h Clínica Comfamiliar",
        "c82828", 0.56, 0.0,
    ),
    LaRebecaMaterialSpec(
        "Awning_244c3c", "Awning", "toldo",
        "Toldo verde cafetal comercios La Rebeca Mall Plaza",
        "244c3c", 0.90, 0.0, double_sided=True,
    ),
    LaRebecaMaterialSpec(
        "Marking_e8b41c", "Marking", "senalizacion",
        "Franja podotáctil amarilla en rampas y cruces peatonales",
        "e8b41c", 0.68, 0.0,
    ),
    LaRebecaMaterialSpec(
        "Emissive_fff2d6", "Emissive", "iluminacion",
        "Señalética iluminada Urgencias 24h y acento pórtico",
        "fff2d6", 0.38, 0.0, emissive=0.95,
    ),
    LaRebecaMaterialSpec(
        "Grass_4e7538", "Grass", "vegetacion",
        "Prado verde jardineras eje cafetero y parques",
        "4e7538", 0.88, 0.0,
    ),
    LaRebecaMaterialSpec(
        "Flower_c96a5b", "Flower", "vegetacion",
        "Jardín floral coral/terracota jardineras paisajísticas",
        "c96a5b", 0.88, 0.0,
    ),
)

SPEC_BY_NAME: dict[str, LaRebecaMaterialSpec] = {s.name: s for s in LA_REBECA_MATERIALS}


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


def _calibrated_linear_colour(spec: LaRebecaMaterialSpec) -> tuple[float, float, float]:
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
    if spec.emissive > 0.0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (rgb[0], rgb[1], rgb[2], 1.0)
        if "Emission Strength" in bsdf.inputs:
            # Clamp <= 1.0 so Blender never emits KHR_materials_emissive_strength
            bsdf.inputs["Emission Strength"].default_value = min(1.0, spec.emissive)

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
        "sharedMaterialCount": len(LA_REBECA_MATERIALS),
        "texturesOrigin": "Poly Haven CC0 1.0 (public/textures/)",
        "materials": [asdict(preset) for preset in LA_REBECA_MATERIALS],
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, indent=2, ensure_ascii=False)
        fh.write("\n")
    return payload
