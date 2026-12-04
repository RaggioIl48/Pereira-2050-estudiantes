"""Material library for Ciudad Victoria (Pereira 2050) following Kind_RRGGBB convention.

All material names strictly match the kinds supported by `src/scene/materials/surfaceMaterials.ts`.
GLB exports are kept image-free (`export_image_format="NONE"`) with clean core-glTF-2.0
`Principled BSDF` values (zero extensions) and metric UVs so `applySurfaceMaterials()` binds
Poly Haven CC0 PBR maps automatically in Three.js while standalone `GLTFLoader` renders accurate
tints. For Blender EEVEE studio renders, `apply_cc0_preview_textures` attaches the local CC0 JPEG
maps from `public/textures/`.
"""

from __future__ import annotations

import json
import os
from dataclasses import asdict, dataclass
from typing import Any

import bpy


@dataclass(frozen=True)
class VictoriaMaterialSpec:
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

VICTORIA_MATERIALS: tuple[VictoriaMaterialSpec, ...] = (
    # Concreto, pañete y piedra (fachadas blancas/crema reales y basamentos)
    VictoriaMaterialSpec("Plaster_efeae0", "Plaster", "panete", "Pañete blanco marfil Lucy Tejada", "efeae0", 0.80, 0.0, "plastered_wall_04", 3.0, 1.0, 0.55),
    VictoriaMaterialSpec("Plaster_f0efe9", "Plaster", "panete", "Pañete blanco luminoso Victoria Plaza", "f0efe9", 0.78, 0.0, "plastered_wall_04", 3.0, 1.0, 0.55),
    VictoriaMaterialSpec("Plaster_eceae4", "Plaster", "panete", "Pañete blanco marco Torre Central", "eceae4", 0.80, 0.0, "plastered_wall_04", 3.0, 1.0, 0.55),
    VictoriaMaterialSpec("Concrete_e4dfd5", "Concrete", "concreto", "Concreto arquitectónico claro", "e4dfd5", 0.82, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45),
    VictoriaMaterialSpec("Concrete_d8d4cc", "Concrete", "concreto", "Concreto gris claro gradas y cintas", "d8d4cc", 0.82, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45),
    VictoriaMaterialSpec("Concrete_b5b0a6", "Concrete", "concreto", "Concreto estructural medio muros", "b5b0a6", 0.84, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45),
    VictoriaMaterialSpec("Concrete_8b867d", "Concrete", "concreto", "Concreto oscuro zócalo y accesos", "8b867d", 0.86, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45),
    VictoriaMaterialSpec("Concrete_3a3d42", "Concrete", "concreto", "Sombra interior boca parqueadero", "3a3d42", 0.90, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45),
    VictoriaMaterialSpec("Stone_8b857b", "Stone", "piedra", "Piedra zócalo comercial", "8b857b", 0.78, 0.0, "concrete_wall_008", 2.2, 1.0, 0.55),
    VictoriaMaterialSpec("Stone_c6bfb2", "Stone", "piedra", "Piedra clara brocal y remates", "c6bfb2", 0.78, 0.0, "concrete_wall_008", 2.2, 1.0, 0.55),
    VictoriaMaterialSpec("Stone_4a6270", "Stone", "piedra", "Fondo azul-pizarra espejo de agua", "4a6270", 0.72, 0.0, "concrete_wall_008", 2.2, 1.0, 0.55),
    VictoriaMaterialSpec("Curb_c8c2b8", "Curb", "bordillo", "Bordillo concreto prefabricado", "c8c2b8", 0.84, 0.0, "concrete_wall_008", 2.0, 1.0, 0.40),
    # Ladrillo / terracota
    VictoriaMaterialSpec("Brick_8e4e34", "Brick", "ladrillo", "Ladrillo terracota Torre Central", "8e4e34", 0.85, 0.0, "red_brick_03", 2.4, 0.45, 0.20),
    VictoriaMaterialSpec("Brick_a65d3f", "Brick", "ladrillo", "Ladrillo cálido alcorques y detalles", "a65d3f", 0.85, 0.0, "red_brick_03", 2.4, 0.45, 0.20),
    # Cubiertas y pisos de plaza
    VictoriaMaterialSpec("RoofTile_963e34", "RoofTile", "cubierta", "Cubierta metálica terracota Lucy Tejada", "963e34", 0.72, 0.0, "roof_tiles_14", 2.6, 0.50, 0.20),
    VictoriaMaterialSpec("Roof_7a7e82", "Roof", "cubierta", "Cubierta técnica gris neutra", "7a7e82", 0.85, 0.0, "concrete_wall_008", 4.0, 1.0, 0.30),
    VictoriaMaterialSpec("Paving_b8927d", "Paving", "pavimento", "Adoquín terracota-rosado terraza norte", "b8927d", 0.84, 0.0, "patterned_paving_02", 3.0, 0.60, 0.35),
    VictoriaMaterialSpec("Paving_a8988d", "Paving", "pavimento", "Adoquín gris-cálido explanada sur", "a8988d", 0.86, 0.0, "patterned_paving_02", 3.0, 0.60, 0.35),
    VictoriaMaterialSpec("Sidewalk_b7b0a4", "Sidewalk", "anden", "Loseta peatonal perimetral", "b7b0a4", 0.86, 0.0, "cobblestone_floor_08", 2.6, 0.60, 0.38),
    # Vidrio arquitectónico (baja rugosidad y reflectividad controlada)
    VictoriaMaterialSpec("Glass_2c3e4c", "Glass", "vidrio", "Vidrio muro cortina oscuro Lucy Tejada", "2c3e4c", 0.08, 0.35),
    VictoriaMaterialSpec("Glass_235260", "Glass", "vidrio", "Vidrio azul-petróleo Torre Central", "235260", 0.08, 0.35),
    VictoriaMaterialSpec("Glass_2f4654", "Glass", "vidrio", "Vidrio comercial azulado Victoria Plaza", "2f4654", 0.08, 0.35),
    VictoriaMaterialSpec("Glass_4c7b92", "Glass", "vidrio", "Vidrio lucernario bóveda y estación", "4c7b92", 0.10, 0.25),
    VictoriaMaterialSpec("Glass_3b789c", "Glass", "vidrio", "Lámina de agua reflectiva espejo de agua", "3b789c", 0.04, 0.20),
    VictoriaMaterialSpec("GlassLit_f4dc9e", "GlassLit", "vidrio", "Acceso y vitrina interior iluminada", "f4dc9e", 0.22, 0.0, emissive=0.45),
    # Metales estructurales y cubiertas metálicas
    VictoriaMaterialSpec("Metal_aeb6bd", "Metal", "metal", "Aluminio plateado cubierta Megabús y costillas", "aeb6bd", 0.36, 0.82),
    VictoriaMaterialSpec("Metal_6b737b", "Metal", "metal", "Acero gris medio perfilería y mástiles", "6b737b", 0.42, 0.85),
    VictoriaMaterialSpec("Metal_3a424a", "Metal", "metal", "Acero grafito oscuro estructura BRT y torres", "3a424a", 0.45, 0.85),
    # Acentos cromáticos arquitectónicos, señalización táctica, vegetación, banderas y mural abstracto
    VictoriaMaterialSpec("Paint_1d5fb8", "Paint", "pintura", "Azul cobalto aleros Victoria Plaza", "1d5fb8", 0.48, 0.0),
    VictoriaMaterialSpec("Paint_23579e", "Paint", "pintura", "Azul institucional basamento Torre Central", "23579e", 0.50, 0.0),
    VictoriaMaterialSpec("Paint_c4262c", "Paint", "pintura", "Rojo carmesí panel superior Victoria Plaza", "c4262c", 0.50, 0.0),
    VictoriaMaterialSpec("Paint_1d8a46", "Paint", "pintura", "Verde institucional sistema Megabús", "1d8a46", 0.48, 0.0),
    VictoriaMaterialSpec("Paint_e3a622", "Paint", "pintura", "Ocre dorado mosaico Lucy Tejada", "e3a622", 0.56, 0.0),
    VictoriaMaterialSpec("Paint_d95632", "Paint", "pintura", "Terracota vivo mosaico Lucy Tejada", "d95632", 0.56, 0.0),
    VictoriaMaterialSpec("Paint_2e6ea6", "Paint", "pintura", "Azul andino mosaico Lucy Tejada", "2e6ea6", 0.56, 0.0),
    VictoriaMaterialSpec("Paint_4d8b55", "Paint", "pintura", "Verde cafetal mosaico Lucy Tejada", "4d8b55", 0.56, 0.0),
    VictoriaMaterialSpec("Paint_ece8e0", "Paint", "pintura", "Blanco frisos y remates limpios", "ece8e0", 0.58, 0.0),
    VictoriaMaterialSpec("Marking_e8b41c", "Marking", "senalizacion", "Franja táctil amarilla plataforma Megabús", "e8b41c", 0.62, 0.0),
    VictoriaMaterialSpec("Grass_4e7538", "Grass", "vegetacion", "Prado verde jardineras y talud plaza", "4e7538", 0.88, 0.0),
    VictoriaMaterialSpec("Flag_f2c61f", "Flag", "bandera", "Bandera amarillo Colombia/Pereira", "f2c61f", 0.88, 0.0, double_sided=True),
    VictoriaMaterialSpec("Flag_184ca3", "Flag", "bandera", "Bandera azul Colombia", "184ca3", 0.88, 0.0, double_sided=True),
    VictoriaMaterialSpec("Flag_c62828", "Flag", "bandera", "Bandera rojo Colombia/Pereira", "c62828", 0.88, 0.0, double_sided=True),
    VictoriaMaterialSpec("Flag_1c7a43", "Flag", "bandera", "Bandera verde Risaralda", "1c7a43", 0.88, 0.0, double_sided=True),
    VictoriaMaterialSpec("Emissive_fff2d6", "Emissive", "iluminacion", "Reflector LED cálido torres plaza", "fff2d6", 0.24, 0.0, emissive=0.90),
)

SPEC_BY_NAME: dict[str, VictoriaMaterialSpec] = {s.name: s for s in VICTORIA_MATERIALS}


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


def _calibrated_linear_colour(spec: VictoriaMaterialSpec) -> tuple[float, float, float]:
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
        "materials": [asdict(preset) for preset in VICTORIA_MATERIALS],
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, indent=2, ensure_ascii=False)
        fh.write("\n")
    return payload
