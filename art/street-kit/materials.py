"""Core glTF 2.0 material library & Blender PBR showcase shader builder for Street Visual Kit.

Two clean tiers:
1. GLB-exported materials (`Kind_RRGGBB`) strictly compatible with `src/scene/materials/surfaceMaterials.ts`,
   avoiding all glTF extensions (no Mapping nodes, no Clearcoat/Sheen/Transmission, no Emission > 1.0).
2. Full 1024px PBR Blender materials (`StreetKit_*`) using the 5 generated Pereira surface texture sets
   (`diff.png`, `normal.png`, `arm.png`) for the Blender material showcase and Circunvalar demo scene.
"""

from __future__ import annotations

import json
import os
from dataclasses import asdict, dataclass

import bpy


@dataclass(frozen=True)
class StreetMaterialSpec:
    name: str
    kind: str
    category: str
    label_es: str
    hex_rgb: str
    roughness: float
    metalness: float
    albedo_texture: str | None = None
    double_sided: bool = False


STREET_MATERIAL_SPECS: tuple[StreetMaterialSpec, ...] = (
    # Curbs, gutters, sidewalks & concrete collars (Kind_RRGGBB compatible with surfaceMaterials.ts)
    StreetMaterialSpec("Curb_c4c0b6", "Curb", "bordillo", "Concreto prefabricado sardinel gris claro", "c4c0b6", 0.84, 0.0),
    StreetMaterialSpec("Concrete_8e8b84", "Concrete", "cuneta", "Concreto cuneta escorrentia", "8e8b84", 0.86, 0.0),
    StreetMaterialSpec("Concrete_96948d", "Concrete", "drenaje", "Brocal y marco concreto prefabricado", "96948d", 0.85, 0.0),
    StreetMaterialSpec("Concrete_a8a49c", "Concrete", "rampa", "Concreto rampa peatonal antideslizante", "a8a49c", 0.85, 0.0),
    StreetMaterialSpec("Sidewalk_c2bdb4", "Sidewalk", "anden", "Anden modular loseta concreto", "c2bdb4", 0.84, 0.0),
    # Traffic-yellow no-parking curb paint & tactile warning strip
    StreetMaterialSpec("Paint_e6a817", "Paint", "pintura", "Pintura amarilla vial bordillo prohibitivo", "e6a817", 0.56, 0.0),
    StreetMaterialSpec(
        "Paint_eab01e",
        "Paint",
        "accesibilidad",
        "Loseta podotactil alerta amarilla",
        "eab01e",
        0.72,
        0.0,
        albedo_texture="tactile_warning_yellow.png",
    ),
    # Road horizontal thermoplastic markings
    StreetMaterialSpec(
        "Marking_eef0f2",
        "Marking",
        "senalizacion",
        "Pintura termoplastica blanca antideslizante",
        "eef0f2",
        0.70,
        0.0,
        albedo_texture="marking_thermoplastic_wear.png",
    ),
    # Municipal cast iron & recessed sump shadow pocket
    StreetMaterialSpec(
        "Metal_34383e",
        "Metal",
        "drenaje",
        "Hierro fundido tapa alcantarilla",
        "34383e",
        0.62,
        0.78,
        albedo_texture="manhole_cast_iron.png",
    ),
    StreetMaterialSpec("Metal_5a626b", "Metal", "drenaje", "Hierro ductil rejilla sumidero", "5a626b", 0.46, 0.78),
    StreetMaterialSpec("Asphalt_1c1e21", "Asphalt", "drenaje", "Fondo interior oscuro sumidero", "1c1e21", 0.94, 0.0),
)

SPEC_BY_NAME: dict[str, StreetMaterialSpec] = {s.name: s for s in STREET_MATERIAL_SPECS}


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


def _load_packed_image(filepath: str, colorspace: str, unique_name: str | None = None) -> bpy.types.Image:
    name = unique_name or os.path.basename(filepath)
    existing = bpy.data.images.get(name)
    if existing is not None:
        bpy.data.images.remove(existing)
    img = bpy.data.images.load(filepath, check_existing=False)
    img.name = name
    img.colorspace_settings.name = colorspace
    img.pack()
    return img


def ensure_street_material(name: str, textures_dir: str) -> bpy.types.Material:
    """Create or return a Core glTF 2.0 material with zero extensions."""
    mat = bpy.data.materials.get(name)
    if mat is not None:
        return mat

    spec = SPEC_BY_NAME[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (400, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (120, 0)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    rgb = _hex_to_linear_rgb(spec.hex_rgb)
    bsdf.inputs["Base Color"].default_value = (rgb[0], rgb[1], rgb[2], 1.0)
    bsdf.inputs["Roughness"].default_value = spec.roughness
    bsdf.inputs["Metallic"].default_value = spec.metalness

    for key, val in (
        ("IOR", 1.5),
        ("Specular IOR Level", 0.5),
        ("Coat Weight", 0.0),
        ("Sheen Weight", 0.0),
        ("Transmission Weight", 0.0),
        ("Alpha", 1.0),
    ):
        if key in bsdf.inputs:
            bsdf.inputs[key].default_value = val

    if spec.albedo_texture:
        tex_path = os.path.join(textures_dir, spec.albedo_texture)
        tex_node = nt.nodes.new("ShaderNodeTexImage")
        tex_node.location = (-220, 140)
        tex_node.image = _load_packed_image(tex_path, "sRGB", unique_name=spec.albedo_texture)
        tex_node.extension = "REPEAT"
        nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])

    mat.diffuse_color = (rgb[0], rgb[1], rgb[2], 1.0)
    mat.roughness = spec.roughness
    mat.metallic = spec.metalness
    mat.use_backface_culling = not spec.double_sided
    return mat


def ensure_all_street_materials(textures_dir: str) -> dict[str, bpy.types.Material]:
    return {spec.name: ensure_street_material(spec.name, textures_dir) for spec in STREET_MATERIAL_SPECS}


# ---------------------------------------------------------------------------
# Full PBR Blender Materials (used for swatches and Circunvalar demo scene)
# ---------------------------------------------------------------------------

PBR_BLENDER_SETS = [
    ("StreetKit_Asphalt_Urban", "pereira_asphalt_urban", 6.0, 1.0, (1.0, 1.0, 1.0)),
    ("StreetKit_Asphalt_Aged", "pereira_asphalt_aged", 8.0, 1.0, (1.0, 1.0, 1.0)),
    ("StreetKit_Pavement_Residential", "pereira_pavement_residential", 6.0, 0.9, (1.0, 1.0, 1.0)),
    ("StreetKit_Sidewalk_Concrete", "pereira_sidewalk_concrete", 2.4, 1.0, (1.0, 1.0, 1.0)),
    ("StreetKit_Curb_Gutter", "pereira_curb_gutter", 2.0, 1.0, (1.0, 1.0, 1.0)),
]


def ensure_pbr_surface_material(
    mat_name: str,
    set_id: str,
    textures_dir: str,
    tile_size_m: float,
    normal_strength: float = 1.0,
    tint_rgb: tuple[float, float, float] = (1.0, 1.0, 1.0),
) -> bpy.types.Material:
    """Create a full 3-map (diff + OpenGL normal + ARM) Blender PBR shader for swatches/demo."""
    mat = bpy.data.materials.get(mat_name)
    if mat is not None:
        return mat

    set_dir = os.path.join(textures_dir, set_id)
    mat = bpy.data.materials.new(name=mat_name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (620, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (300, 0)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    coord = nt.nodes.new("ShaderNodeTexCoord")
    coord.location = (-780, 0)
    mapping = nt.nodes.new("ShaderNodeMapping")
    mapping.location = (-580, 0)
    inv_scale = 1.0 / max(tile_size_m, 0.01)
    mapping.inputs["Scale"].default_value = (inv_scale, inv_scale, 1.0)
    nt.links.new(coord.outputs["UV"], mapping.inputs["Vector"])

    # Diff (sRGB) * AO * optional tint
    tex_diff = nt.nodes.new("ShaderNodeTexImage")
    tex_diff.location = (-320, 260)
    tex_diff.image = _load_packed_image(os.path.join(set_dir, "diff.png"), "sRGB", f"{set_id}_diff.png")

    tex_arm = nt.nodes.new("ShaderNodeTexImage")
    tex_arm.location = (-320, -20)
    tex_arm.image = _load_packed_image(os.path.join(set_dir, "arm.png"), "Non-Color", f"{set_id}_arm.png")

    tex_nrm = nt.nodes.new("ShaderNodeTexImage")
    tex_nrm.location = (-320, -300)
    tex_nrm.image = _load_packed_image(os.path.join(set_dir, "normal.png"), "Non-Color", f"{set_id}_normal.png")

    for t in (tex_diff, tex_arm, tex_nrm):
        t.extension = "REPEAT"
        nt.links.new(mapping.outputs["Vector"], t.inputs["Vector"])

    sep_arm = nt.nodes.new("ShaderNodeSeparateColor")
    sep_arm.location = (-40, -20)
    nt.links.new(tex_arm.outputs["Color"], sep_arm.inputs["Color"])

    # AO subtle shading into albedo (mix 0.35 so shadows never double-crush)
    ao_mix = nt.nodes.new("ShaderNodeMix")
    ao_mix.data_type = "RGBA"
    ao_mix.blend_type = "MULTIPLY"
    ao_mix.inputs["Factor"].default_value = 0.45
    ao_mix.location = (-20, 260)
    nt.links.new(tex_diff.outputs["Color"], ao_mix.inputs[6])
    nt.links.new(sep_arm.outputs["Red"], ao_mix.inputs[7])

    if tint_rgb != (1.0, 1.0, 1.0):
        tint_mix = nt.nodes.new("ShaderNodeMix")
        tint_mix.data_type = "RGBA"
        tint_mix.blend_type = "MULTIPLY"
        tint_mix.inputs["Factor"].default_value = 1.0
        tint_mix.inputs[7].default_value = (tint_rgb[0], tint_rgb[1], tint_rgb[2], 1.0)
        tint_mix.location = (130, 260)
        nt.links.new(ao_mix.outputs[2], tint_mix.inputs[6])
        nt.links.new(tint_mix.outputs[2], bsdf.inputs["Base Color"])
    else:
        nt.links.new(ao_mix.outputs[2], bsdf.inputs["Base Color"])

    nt.links.new(sep_arm.outputs["Green"], bsdf.inputs["Roughness"])
    nt.links.new(sep_arm.outputs["Blue"], bsdf.inputs["Metallic"])

    nrm_map = nt.nodes.new("ShaderNodeNormalMap")
    nrm_map.location = (40, -280)
    nrm_map.inputs["Strength"].default_value = normal_strength
    nt.links.new(tex_nrm.outputs["Color"], nrm_map.inputs["Color"])
    nt.links.new(nrm_map.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def ensure_all_pbr_surface_materials(textures_dir: str) -> dict[str, bpy.types.Material]:
    return {
        mat_name: ensure_pbr_surface_material(mat_name, set_id, textures_dir, tile_m, n_str, tint)
        for mat_name, set_id, tile_m, n_str, tint in PBR_BLENDER_SETS
    }


def write_materials_manifest(out_path: str) -> None:
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    payload = {
        "schemaVersion": "1.0.0",
        "namingConvention": "Kind_RRGGBB",
        "compatibleWith": "src/scene/materials/surfaceMaterials.ts",
        "coreGltf2Only": True,
        "materials": [asdict(spec) for spec in STREET_MATERIAL_SPECS],
    }
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2, ensure_ascii=False)
        f.write("\n")
