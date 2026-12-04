"""Shared material library for Parque Arboleda & Avenida Circunvalar (Pereira 2050).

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
class ParqueArboledaMaterialSpec:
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

PARQUE_ARBOLEDA_MATERIALS: tuple[ParqueArboledaMaterialSpec, ...] = (
    # Concrete, plaster & stone (commercial podium, C-frame, tower gable, hillside parking base, plaza)
    ParqueArboledaMaterialSpec(
        "Concrete_f0ece4", "Concrete", "concreto",
        "Concreto blanco cálido marco volado C y galería superior de torre",
        "f0ece4", 0.74, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45,
    ),
    ParqueArboledaMaterialSpec(
        "Concrete_d8d4cc", "Concrete", "concreto",
        "Concreto arquitectónico gris claro testero oriental Torre de Oficinas y marcos",
        "d8d4cc", 0.78, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45,
    ),
    ParqueArboledaMaterialSpec(
        "Concrete_5f5c57", "Concrete", "concreto",
        "Concreto gris oscuro basamento ladera Carrera 12 Bis y costado Calle 5",
        "5f5c57", 0.86, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45,
    ),
    ParqueArboledaMaterialSpec(
        "Concrete_3d4044", "Concrete", "concreto",
        "Concreto carbón oscuro rampa peatonal y jardineras remodelación 2024-2025",
        "3d4044", 0.84, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45,
    ),
    ParqueArboledaMaterialSpec(
        "Plaster_e2d7c5", "Plaster", "panete",
        "Paneles prefabricados arena/crema cálido fachada comercial Circunvalar",
        "e2d7c5", 0.76, 0.0, "plastered_wall_04", 3.0, 1.0, 0.55,
    ),
    ParqueArboledaMaterialSpec(
        "Plaster_f0ece4", "Plaster", "panete",
        "Pañete blanco moderno edificio esquina Calle 5 y comercios vecinos",
        "f0ece4", 0.76, 0.0, "plastered_wall_04", 3.0, 1.0, 0.55,
    ),
    ParqueArboledaMaterialSpec(
        "Stone_4b4f54", "Stone", "piedra",
        "Granito gris oscuro escalinatas y zócalo plazoleta Circunvalar",
        "4b4f54", 0.78, 0.0, "concrete_wall_008", 2.2, 1.0, 0.55,
    ),
    ParqueArboledaMaterialSpec(
        "Brick_9e4f36", "Brick", "ladrillo",
        "Ladrillo terracota torre residencial vecina Calle 6",
        "9e4f36", 0.84, 0.0, "red_brick_03", 2.4, 0.45, 0.20,
    ),
    ParqueArboledaMaterialSpec(
        "Roof_6e7278", "Roof", "cubierta",
        "Cubierta técnica gris podio comercial y torre de oficinas",
        "6e7278", 0.82, 0.0, "concrete_wall_008", 4.0, 1.0, 0.30,
    ),

    # Paving, sidewalks & curbs
    ParqueArboledaMaterialSpec(
        "Sidewalk_c8c3b8", "Sidewalk", "anden",
        "Andén concreto gris claro frente Circunvalar, Calle 5 y Carrera 12 Bis",
        "c8c3b8", 0.84, 0.0, "cobblestone_floor_08", 2.6, 0.60, 0.38,
    ),
    ParqueArboledaMaterialSpec(
        "Paving_a8a39a", "Paving", "pavimento",
        "Pavimento loseta plazoleta frontal Parque Arboleda",
        "a8a39a", 0.80, 0.0, "patterned_paving_02", 3.0, 0.60, 0.35,
    ),
    ParqueArboledaMaterialSpec(
        "Curb_b0aba0", "Curb", "sardinel",
        "Sardinel concreto perimetral andenes Circunvalar",
        "b0aba0", 0.80, 0.0, "concrete_wall_008", 2.0, 1.0, 0.40,
    ),

    # Glass & curtain walls
    ParqueArboledaMaterialSpec(
        "Glass_2c6a6c", "Glass", "vidrio",
        "Muro cortina vidrio verde-azulado (teal-green) Torre Empresarial Parque Arboleda",
        "2c6a6c", 0.08, 0.35,
    ),
    ParqueArboledaMaterialSpec(
        "Glass_4e8f91", "Glass", "vidrio",
        "Muro cortina vidrio teal-verde reflectivo diurno Torre Empresarial y lucernario",
        "4e8f91", 0.08, 0.35,
    ),
    ParqueArboledaMaterialSpec(
        "Glass_5a7c8c", "Glass", "vidrio",
        "Vidrio arquitectónico azul-grisáceo diurno vitrinas, portal y edificios vecinos",
        "5a7c8c", 0.08, 0.35,
    ),
    ParqueArboledaMaterialSpec(
        "GlassLit_6ba6a0", "GlassLit", "vidrio_iluminado",
        "Paños luminosos vidrio teal oficinas y lucernario cubierta",
        "6ba6a0", 0.20, 0.0, emissive=0.45,
    ),
    ParqueArboledaMaterialSpec(
        "GlassLit_d8e8ec", "GlassLit", "vidrio_iluminado",
        "Paño luminoso vidrio claro medallón y lucernario de acceso principal",
        "d8e8ec", 0.20, 0.0, emissive=0.45,
    ),
    ParqueArboledaMaterialSpec(
        "Glass_20343f", "Glass", "vidrio",
        "Vidrio templado oscuro portal doble altura y vitrinas",
        "20343f", 0.08, 0.35,
    ),
    ParqueArboledaMaterialSpec(
        "GlassLit_f4dc9e", "GlassLit", "vidrio_iluminado",
        "Vitrinas y terrazas gastronómicas iluminadas cálidas",
        "f4dc9e", 0.20, 0.0, emissive=0.55,
    ),
    ParqueArboledaMaterialSpec(
        "GlassRail_9db3ba", "GlassRail", "baranda_vidrio",
        "Baranda vidrio templado terrazas piso 3 y balcones",
        "9db3ba", 0.05, 0.0, alpha=0.32, double_sided=True,
    ),

    # Metals & timber
    ParqueArboledaMaterialSpec(
        "Metal_9aa2a8", "Metal", "metal",
        "Louvers metálicos horizontales gris plateado parqueaderos Carrera 12 Bis",
        "9aa2a8", 0.42, 0.85,
    ),
    ParqueArboledaMaterialSpec(
        "Metal_787f86", "Metal", "metal",
        "Marquesina inclinada metálica gris sobre acceso principal",
        "787f86", 0.40, 0.85,
    ),
    ParqueArboledaMaterialSpec(
        "Metal_eceae6", "Metal", "metal",
        "Bastidores metálicos blancos pórtico central",
        "eceae6", 0.38, 0.75,
    ),
    ParqueArboledaMaterialSpec(
        "Metal_24282c", "Metal", "metal",
        "Perfilería aluminio negro portal, vitrinas, barandas y parteluces",
        "24282c", 0.45, 0.85,
    ),
    ParqueArboledaMaterialSpec(
        "Wood_9c6234", "Wood", "madera",
        "Listones verticales y fascias en madera cálida portal y pérgolas",
        "9c6234", 0.68, 0.0,
    ),

    # Architectural accents, awnings, signage & landscaping
    ParqueArboledaMaterialSpec(
        "Paint_b8292e", "Paint", "pintura",
        "Acento arquitectónico rojo caja de cine / cielo raso terraza SE",
        "b8292e", 0.56, 0.0,
    ),
    ParqueArboledaMaterialSpec(
        "Awning_a8322d", "Awning", "toldo",
        "Toldo/sombrilla rojo corredor gastronómico acera sur Circunvalar",
        "a8322d", 0.90, 0.0, double_sided=True,
    ),
    ParqueArboledaMaterialSpec(
        "Marking_e8b41c", "Marking", "senalizacion",
        "Franja podotáctil amarilla en rampa accesible y acceso peatonal",
        "e8b41c", 0.68, 0.0,
    ),
    ParqueArboledaMaterialSpec(
        "Leaf_3b6e3a", "Leaf", "vegetacion",
        "Muro verde vivo y follaje tropical en jardineras del acceso",
        "3b6e3a", 0.88, 0.0,
    ),
    ParqueArboledaMaterialSpec(
        "Grass_4e7538", "Grass", "vegetacion",
        "Cobertura verde en jardineras y franjas de andén",
        "4e7538", 0.88, 0.0,
    ),
)

SPEC_BY_NAME: dict[str, ParqueArboledaMaterialSpec] = {s.name: s for s in PARQUE_ARBOLEDA_MATERIALS}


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


def _calibrated_linear_colour(spec: ParqueArboledaMaterialSpec) -> tuple[float, float, float]:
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
        "sharedMaterialCount": len(PARQUE_ARBOLEDA_MATERIALS),
        "texturesOrigin": "Poly Haven CC0 1.0 (public/textures/)",
        "materials": [asdict(preset) for preset in PARQUE_ARBOLEDA_MATERIALS],
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, indent=2, ensure_ascii=False)
        fh.write("\n")
    return payload
