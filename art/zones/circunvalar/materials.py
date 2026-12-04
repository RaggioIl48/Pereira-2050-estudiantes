"""Material library for Avenida Circunvalar (Pereira 2050) following Kind_RRGGBB convention.

All material names match the kinds supported by `src/scene/materials/surfaceMaterials.ts`.
GLB exports are strictly image-free (`export_image_format="NONE"`, zero extensions) with
metric UVs (`1 UV = 1 m`) so `applySurfaceMaterials()` binds Poly Haven CC0 PBR maps in
Three.js r160 while standalone `GLTFLoader` displays calibrated linear colors. For Blender
EEVEE studio renders, `apply_cc0_preview_textures` attaches local CC0 JPEG maps from
`public/textures/`.
"""

from __future__ import annotations

import json
import os
from dataclasses import asdict, dataclass
from typing import Any

import bpy


@dataclass(frozen=True)
class CircunvalarMaterialSpec:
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

CIRCUNVALAR_MATERIALS: tuple[CircunvalarMaterialSpec, ...] = (
    # Concreto, pañete y piedra (monumentos, muros de contención, losas y fachadas)
    CircunvalarMaterialSpec("Concrete_e4dfd5", "Concrete", "concreto", "Concreto arquitectónico claro arco Prometeo y losas", "e4dfd5", 0.80, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45),
    CircunvalarMaterialSpec("Concrete_d8d4cc", "Concrete", "concreto", "Concreto claro escultura La Rebeca y bancas", "d8d4cc", 0.80, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45),
    CircunvalarMaterialSpec("Concrete_b5b0a6", "Concrete", "concreto", "Concreto medio muros de terraza y gradas", "b5b0a6", 0.84, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45),
    CircunvalarMaterialSpec("Concrete_8b867d", "Concrete", "concreto", "Concreto oscuro zócalos de pendiente", "8b867d", 0.86, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45),
    CircunvalarMaterialSpec("Plaster_efeae0", "Plaster", "panete", "Pañete marfil cálido torre Capitol", "efeae0", 0.78, 0.0, "plastered_wall_04", 3.0, 1.0, 0.55),
    CircunvalarMaterialSpec("Plaster_d9cfc1", "Plaster", "panete", "Pañete arena claro fachadas", "d9cfc1", 0.80, 0.0, "plastered_wall_04", 3.0, 1.0, 0.55),
    CircunvalarMaterialSpec("Stone_8b857b", "Stone", "piedra", "Piedra natural zócalos y pedestales", "8b857b", 0.78, 0.0, "concrete_wall_008", 2.2, 1.0, 0.55),
    CircunvalarMaterialSpec("Stone_c6bfb2", "Stone", "piedra", "Piedra clara bordes de fuente y jardineras", "c6bfb2", 0.76, 0.0, "concrete_wall_008", 2.2, 1.0, 0.55),
    CircunvalarMaterialSpec("Stone_5f5a52", "Stone", "piedra", "Piedra basalto oscura peldaños y remates", "5f5a52", 0.82, 0.0, "concrete_wall_008", 2.2, 1.0, 0.55),

    # Ladrillo y cubiertas (identidad arquitectónica pereirana en Circunvalar)
    CircunvalarMaterialSpec("Brick_9e4f36", "Brick", "ladrillo", "Ladrillo a la vista terracota Circunvalar", "9e4f36", 0.84, 0.0, "red_brick_03", 2.4, 0.45, 0.20),
    CircunvalarMaterialSpec("Brick_7d3c28", "Brick", "ladrillo", "Ladrillo oscuro machones y recuadros", "7d3c28", 0.86, 0.0, "red_brick_03", 2.4, 0.45, 0.20),
    CircunvalarMaterialSpec("Roof_6e7278", "Roof", "cubierta", "Cubierta técnica gris edificio Capitol", "6e7278", 0.82, 0.0, "concrete_wall_008", 4.0, 1.0, 0.30),

    # Pavimentos de parques, senderos y andenes
    CircunvalarMaterialSpec("Paving_c47b63", "Paving", "pavimento", "Adoquín terracota cálido plazoletas", "c47b63", 0.80, 0.0, "patterned_paving_02", 3.0, 0.6, 0.35),
    CircunvalarMaterialSpec("Paving_b8aea0", "Paving", "pavimento", "Adoquín claro senderos y franjas", "b8aea0", 0.80, 0.0, "patterned_paving_02", 3.0, 0.6, 0.35),
    CircunvalarMaterialSpec("Paving_7d7972", "Paving", "pavimento", "Adoquín gris grafito bandas de borde", "7d7972", 0.82, 0.0, "patterned_paving_02", 3.0, 0.6, 0.35),
    CircunvalarMaterialSpec("Sidewalk_cfc9be", "Sidewalk", "anden", "Andén concreto escobado perimetral", "cfc9be", 0.84, 0.0, "cobblestone_floor_08", 2.6, 0.6, 0.38),
    CircunvalarMaterialSpec("Cobble_9a948a", "Cobble", "adoquin", "Adoquín rústico plazoleta La Rebeca", "9a948a", 0.85, 0.0, "cobblestone_floor_08", 2.0, 0.6, 0.30),
    CircunvalarMaterialSpec("Curb_b8b2a8", "Curb", "sardinel", "Sardinel prefabricado perimetral", "b8b2a8", 0.80, 0.0, "concrete_wall_008", 2.0, 1.0, 0.40),

    # Vidrios y lámina de agua
    CircunvalarMaterialSpec("Glass_2c3e4c", "Glass", "vidrio", "Vidrio fachada y vitrinas oscuras", "2c3e4c", 0.08, 0.35),
    CircunvalarMaterialSpec("Glass_4c7b92", "Glass", "agua", "Lámina de agua fuente La Rebeca", "4c7b92", 0.08, 0.35),
    CircunvalarMaterialSpec("GlassLit_f4dc9e", "GlassLit", "vidrio_iluminado", "Vitrina comercial cálida restaurantes", "f4dc9e", 0.20, 0.0, emissive=0.55),
    CircunvalarMaterialSpec("GlassRail_9db3ba", "GlassRail", "baranda_vidrio", "Baranda vidrio templado balcones", "9db3ba", 0.05, 0.0, alpha=0.32, double_sided=True),

    # Metales, bronce escultórico y madera
    CircunvalarMaterialSpec("Bronze_4b3d2e", "Bronze", "bronce", "Bronce oscuro patinado Prometeo", "4b3d2e", 0.40, 1.0),
    CircunvalarMaterialSpec("Metal_78442a", "Metal", "metal", "Acero corten / hierro oxidado La Julia (original)", "78442a", 0.52, 0.78),
    CircunvalarMaterialSpec("Metal_3b4249", "Metal", "metal", "Acero grafito carpinterías, pórticos y barandas", "3b4249", 0.45, 0.85),
    CircunvalarMaterialSpec("Metal_aeb6bd", "Metal", "metal", "Aluminio anodizado quiebrasoles y remates", "aeb6bd", 0.35, 0.85),
    CircunvalarMaterialSpec("Wood_8b5e3c", "Wood", "madera", "Madera teca pérgolas y listones de bancas", "8b5e3c", 0.68, 0.0),

    # Toldos, acentos, señalética y vegetación
    CircunvalarMaterialSpec("Awning_b8432e", "Awning", "toldo", "Toldo terracota café / restaurante Circunvalar", "b8432e", 0.90, 0.0, double_sided=True),
    CircunvalarMaterialSpec("Awning_244c3c", "Awning", "toldo", "Toldo verde cafetal terraza comercial", "244c3c", 0.90, 0.0, double_sided=True),
    CircunvalarMaterialSpec("Paint_d97a26", "Paint", "pintura", "Acento cálido llama Prometeo / señalización", "d97a26", 0.55, 0.0),
    CircunvalarMaterialSpec("Emissive_fff2d6", "Emissive", "iluminacion", "Luminaria cálida y antorcha Prometeo", "fff2d6", 0.35, 0.0, emissive=0.95),
    CircunvalarMaterialSpec("Grass_4e7538", "Grass", "vegetacion", "Prado verde jardineras y zonas blandas", "4e7538", 0.88, 0.0),
    CircunvalarMaterialSpec("Leaf_3c6e31", "Leaf", "vegetacion", "Arbusto ornamental jardineras bajas", "3c6e31", 0.88, 0.0),
    CircunvalarMaterialSpec("Marking_e8b41c", "Marking", "senalizacion", "Franja táctil amarilla en rampas y cruces", "e8b41c", 0.65, 0.0),
)

SPEC_BY_NAME: dict[str, CircunvalarMaterialSpec] = {s.name: s for s in CIRCUNVALAR_MATERIALS}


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


def _calibrated_linear_colour(spec: CircunvalarMaterialSpec) -> tuple[float, float, float]:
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
    """Attach Poly Haven CC0 maps in-memory for Blender EEVEE studio renders and .blend inspection."""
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
        "texturesOrigin": "Poly Haven CC0 1.0 (public/textures/)",
        "materials": [asdict(preset) for preset in CIRCUNVALAR_MATERIALS],
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, indent=2, ensure_ascii=False)
        fh.write("\n")
    return payload
