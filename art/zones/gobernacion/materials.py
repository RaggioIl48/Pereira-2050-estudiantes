"""Material library for Gobernacion de Risaralda & Bridges (Pereira 2050).

Follows the `Kind_RRGGBB` PBR convention compatible with `src/scene/materials/surfaceMaterials.ts`.
Uses 12 shared materials across all 9 GLB assets. Exports are strictly imageless Core glTF 2.0
(`export_image_format="NONE"`, zero extensions) with metric UVs (`1 UV = 1 m`).
"""

from __future__ import annotations

import json
import os
from dataclasses import asdict, dataclass
from typing import Any

import bpy


@dataclass(frozen=True)
class GobernacionMaterialSpec:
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

GOBERNACION_MATERIALS: tuple[GobernacionMaterialSpec, ...] = (
    # 1-3: Exposed brutalist, architectural & structural concrete
    GobernacionMaterialSpec(
        "Concrete_9c9890", "Concrete", "concreto",
        "Concreto brutalista gris medio (Palacio Gris, Anexo NE, vigas cajon y pilas)",
        "9c9890", 0.84, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45,
    ),
    GobernacionMaterialSpec(
        "Concrete_c8c3ba", "Concrete", "concreto",
        "Concreto arquitectonico claro (Instituto de Movilidad, parapetos y escalinatas)",
        "c8c3ba", 0.80, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45,
    ),
    GobernacionMaterialSpec(
        "Concrete_6f6c66", "Concrete", "concreto",
        "Concreto estructural oscuro (zapatas, muros de contencion y remates)",
        "6f6c66", 0.86, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45,
    ),
    # 4-6: Heritage plaster & roofs
    GobernacionMaterialSpec(
        "Plaster_e6dccb", "Plaster", "panete",
        "Panete crema patrimonial (Antigua Estacion del Ferrocarril)",
        "e6dccb", 0.78, 0.0, "plastered_wall_04", 3.0, 1.0, 0.55,
    ),
    GobernacionMaterialSpec(
        "RoofTile_963e34", "RoofTile", "cubierta_teja",
        "Teja de barro terracota (Antigua Estacion del Ferrocarril)",
        "963e34", 0.82, 0.0, "roof_tiles_14", 2.6, 0.50, 0.20,
    ),
    GobernacionMaterialSpec(
        "Roof_6e7278", "Roof", "cubierta",
        "Cubierta tecnica gris edificios institucionales",
        "6e7278", 0.82, 0.0, "concrete_wall_008", 4.0, 1.0, 0.30,
    ),
    # 7-9: Architectural glass & structural metals
    GobernacionMaterialSpec(
        "Glass_263a4a", "Glass", "vidrio",
        "Vidrio tintado oscuro ventanales y muros cortina",
        "263a4a", 0.08, 0.35,
    ),
    GobernacionMaterialSpec(
        "Metal_3b4249", "Metal", "metal",
        "Acero grafito carpinterias, barandas y celosias",
        "3b4249", 0.45, 0.85,
    ),
    GobernacionMaterialSpec(
        "Metal_9aa2aa", "Metal", "metal",
        "Acero galvanizado y aluminio (cerchas peatonales, quiebrasoles y pasamanos)",
        "9aa2aa", 0.38, 0.85,
    ),
    # 10-12: Institutional accent, park paving & planters
    GobernacionMaterialSpec(
        "Paint_22548a", "Paint", "pintura",
        "Franja institucional azul (Instituto de Movilidad)",
        "22548a", 0.58, 0.0,
    ),
    GobernacionMaterialSpec(
        "Paving_c47b63", "Paving", "pavimento",
        "Adoquin terracota terrazas y escalinatas Parque Olaya",
        "c47b63", 0.80, 0.0, "patterned_paving_02", 3.0, 0.60, 0.35,
    ),
    GobernacionMaterialSpec(
        "Grass_4e7538", "Grass", "vegetacion",
        "Prado verde jardineras Parque Olaya",
        "4e7538", 0.88, 0.0,
    ),
)

SPEC_BY_NAME: dict[str, GobernacionMaterialSpec] = {s.name: s for s in GOBERNACION_MATERIALS}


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


def _calibrated_linear_colour(spec: GobernacionMaterialSpec) -> tuple[float, float, float]:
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
        "sharedMaterialCount": len(GOBERNACION_MATERIALS),
        "texturesOrigin": "Poly Haven CC0 1.0 (public/textures/)",
        "materials": [asdict(preset) for preset in GOBERNACION_MATERIALS],
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, indent=2, ensure_ascii=False)
        fh.write("\n")
    return payload
