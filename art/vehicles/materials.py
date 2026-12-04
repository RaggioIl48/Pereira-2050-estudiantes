"""Core glTF 2.0 PBR material library for Pereira 2050 urban vehicles.

Every material uses the `Kind_RRGGBB` naming contract from `src/scene/materials/surfaceMaterials.ts`
and strictly avoids glTF extensions (no Clearcoat, no Transmission, no Sheen, no Texture Transform,
and `Emission Strength <= 1.0`) so `GLTFLoader` in `three@0.160.0` and `inspectGlb()` load every
GLB cleanly without extra decoders or extensions.
"""

from __future__ import annotations

import json
import os
from dataclasses import asdict, dataclass

import bpy


@dataclass(frozen=True)
class VehicleMaterialSpec:
    name: str
    kind: str
    category: str
    label_es: str
    hex_rgb: str
    roughness: float
    metalness: float
    emissive: float = 0.0
    albedo_texture: str | None = None
    normal_texture: str | None = None
    roughness_texture: str | None = None
    normal_strength: float = 0.85


VEHICLE_MATERIAL_SPECS: tuple[VehicleMaterialSpec, ...] = (
    # Car Paints (with baked UV livery/detail maps)
    VehicleMaterialSpec(
        "CarPaint_f2b705",
        "CarPaint",
        "carroceria",
        "Amarillo taxi urbano colombiano",
        "f2b705",
        0.24,
        0.18,
        albedo_texture="taxi_livery_albedo.png",
    ),
    VehicleMaterialSpec(
        "CarPaint_f0f3f6",
        "CarPaint",
        "carroceria",
        "Blanco carrocería buseta con franjas Pereira",
        "f0f3f6",
        0.26,
        0.12,
        albedo_texture="buseta_livery_albedo.png",
    ),
    VehicleMaterialSpec(
        "CarPaint_315b80",
        "CarPaint",
        "carroceria",
        "Azul acero metálico compacto particular",
        "315b80",
        0.22,
        0.34,
        albedo_texture="compacto_detail_albedo.png",
    ),
    VehicleMaterialSpec(
        "CarPaint_b82323",
        "CarPaint",
        "carroceria",
        "Rojo carmesí motocicleta urbana",
        "b82323",
        0.22,
        0.25,
        albedo_texture="moto_detail_albedo.png",
    ),
    # Glass (reflective dark automotive glazing)
    VehicleMaterialSpec(
        "Glass_1d2833",
        "Glass",
        "cristales",
        "Vidrio automotriz polarizado oscuro",
        "1d2833",
        0.08,
        0.35,
    ),
    VehicleMaterialSpec(
        "Glass_293542",
        "Glass",
        "cristales",
        "Espejo retrovisor reflectante",
        "293542",
        0.04,
        0.75,
    ),
    # Rubber & Trim
    VehicleMaterialSpec(
        "Rubber_1c1e22",
        "Rubber",
        "llantas",
        "Caucho neumático con labrado PBR",
        "1c1e22",
        0.84,
        0.0,
        albedo_texture="vehicle_tire_albedo.png",
        normal_texture="vehicle_tire_normal.png",
        roughness_texture="vehicle_tire_roughness.png",
        normal_strength=0.9,
    ),
    VehicleMaterialSpec(
        "Rubber_23252a",
        "Rubber",
        "molduras",
        "Moldura, pilar, parachoques y sillín mate",
        "23252a",
        0.78,
        0.0,
    ),
    # Metals (rims, chrome exhaust, fork stanchions, engine, chassis)
    VehicleMaterialSpec(
        "Metal_b8bfc7",
        "Metal",
        "metal",
        "Aleación rines automotrices",
        "b8bfc7",
        0.28,
        0.88,
    ),
    VehicleMaterialSpec(
        "Metal_cfd6de",
        "Metal",
        "metal",
        "Cromo brillante exosto y barras telescópicas",
        "cfd6de",
        0.16,
        0.95,
    ),
    VehicleMaterialSpec(
        "Metal_5d646d",
        "Metal",
        "metal",
        "Fundición motor y cáliper freno",
        "5d646d",
        0.48,
        0.82,
    ),
    VehicleMaterialSpec(
        "Metal_8e959e",
        "Metal",
        "metal",
        "Aluminio cepillado tapas y discos",
        "8e959e",
        0.34,
        0.86,
    ),
    VehicleMaterialSpec(
        "Metal_262a30",
        "Metal",
        "metal",
        "Acero pintado negro chasis, parrilla y soportes",
        "262a30",
        0.44,
        0.75,
    ),
    # Solid Paints (plates, roof pods, steps)
    VehicleMaterialSpec(
        "Paint_eab308",
        "Paint",
        "placas_y_detalles",
        "Placa servicio público amarilla genérica",
        "eab308",
        0.45,
        0.0,
    ),
    VehicleMaterialSpec(
        "Paint_e8ecf0",
        "Paint",
        "placas_y_detalles",
        "Placa particular blanca genérica",
        "e8ecf0",
        0.45,
        0.0,
    ),
    VehicleMaterialSpec(
        "Paint_dce1e6",
        "Paint",
        "placas_y_detalles",
        "Carcasa blanca módulo techo buseta",
        "dce1e6",
        0.42,
        0.0,
    ),
    VehicleMaterialSpec(
        "Paint_22262b",
        "Paint",
        "placas_y_detalles",
        "Gris antracita pasos de rueda y base",
        "22262b",
        0.68,
        0.0,
    ),
    # Emissive Lights (strictly strength <= 1.0 to avoid KHR_materials_emissive_strength)
    VehicleMaterialSpec(
        "Emissive_fff2c8",
        "Emissive",
        "luces",
        "Faro delantero halógeno cálido",
        "fff2c8",
        0.18,
        0.0,
        emissive=1.0,
    ),
    VehicleMaterialSpec(
        "Emissive_f8fafc",
        "Emissive",
        "luces",
        "Faro delantero LED blanco",
        "f8fafc",
        0.16,
        0.0,
        emissive=1.0,
    ),
    VehicleMaterialSpec(
        "Emissive_fff2c2",
        "Emissive",
        "luces",
        "Aviso iluminado techo TAXI",
        "fff2c2",
        0.30,
        0.0,
        emissive=1.0,
    ),
    VehicleMaterialSpec(
        "Emissive_ffae1a",
        "Emissive",
        "luces",
        "Rutero LED ámbar frontal buseta",
        "ffae1a",
        0.28,
        0.0,
        emissive=1.0,
    ),
    VehicleMaterialSpec(
        "Emissive_f59e0b",
        "Emissive",
        "luces",
        "Direccional y gálibo ámbar",
        "f59e0b",
        0.25,
        0.0,
        emissive=1.0,
    ),
    VehicleMaterialSpec(
        "Emissive_d92626",
        "Emissive",
        "luces",
        "Luz trasera / stop rojo",
        "d92626",
        0.24,
        0.0,
        emissive=1.0,
    ),
)

SPEC_BY_NAME: dict[str, VehicleMaterialSpec] = {s.name: s for s in VEHICLE_MATERIAL_SPECS}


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


def _load_packed_image(filepath: str, colorspace: str) -> bpy.types.Image:
    name = os.path.basename(filepath)
    existing = bpy.data.images.get(name)
    if existing is not None:
        bpy.data.images.remove(existing)
    img = bpy.data.images.load(filepath, check_existing=False)
    img.name = name
    img.colorspace_settings.name = colorspace
    img.pack()
    return img


def ensure_vehicle_material(name: str, textures_dir: str) -> bpy.types.Material:
    """Create or return a strictly core-glTF-2.0 compliant material."""
    mat = bpy.data.materials.get(name)
    if mat is not None:
        return mat

    spec = SPEC_BY_NAME[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (420, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (120, 0)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    rgb = _hex_to_linear_rgb(spec.hex_rgb)
    bsdf.inputs["Base Color"].default_value = (rgb[0], rgb[1], rgb[2], 1.0)
    bsdf.inputs["Roughness"].default_value = spec.roughness
    bsdf.inputs["Metallic"].default_value = spec.metalness

    # Ensure zero glTF extensions (no clearcoat/transmission/sheen/ior/specular overrides)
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

    if spec.emissive > 0.0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (rgb[0], rgb[1], rgb[2], 1.0)
        if "Emission Strength" in bsdf.inputs:
            # Must stay <= 1.0 to avoid KHR_materials_emissive_strength
            bsdf.inputs["Emission Strength"].default_value = min(1.0, spec.emissive)
    else:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (0.0, 0.0, 0.0, 1.0)
        if "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = 0.0

    # Wire embedded PNG maps directly without ShaderNodeMapping (avoids KHR_texture_transform)
    if spec.albedo_texture:
        tex_path = os.path.join(textures_dir, spec.albedo_texture)
        tex_node = nt.nodes.new("ShaderNodeTexImage")
        tex_node.location = (-260, 220)
        tex_node.image = _load_packed_image(tex_path, "sRGB")
        nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])

    if spec.roughness_texture:
        rough_path = os.path.join(textures_dir, spec.roughness_texture)
        rough_node = nt.nodes.new("ShaderNodeTexImage")
        rough_node.location = (-260, -20)
        rough_node.image = _load_packed_image(rough_path, "Non-Color")
        nt.links.new(rough_node.outputs["Color"], bsdf.inputs["Roughness"])

    if spec.normal_texture:
        norm_path = os.path.join(textures_dir, spec.normal_texture)
        norm_tex = nt.nodes.new("ShaderNodeTexImage")
        norm_tex.location = (-480, -280)
        norm_tex.image = _load_packed_image(norm_path, "Non-Color")
        norm_map = nt.nodes.new("ShaderNodeNormalMap")
        norm_map.location = (-160, -280)
        norm_map.space = "TANGENT"
        norm_map.inputs["Strength"].default_value = spec.normal_strength
        nt.links.new(norm_tex.outputs["Color"], norm_map.inputs["Color"])
        nt.links.new(norm_map.outputs["Normal"], bsdf.inputs["Normal"])

    mat.diffuse_color = (rgb[0], rgb[1], rgb[2], 1.0)
    mat.roughness = spec.roughness
    mat.metallic = spec.metalness
    mat.use_backface_culling = True
    if hasattr(mat, "surface_render_method"):
        mat.surface_render_method = "DITHERED"

    return mat


def ensure_all_vehicle_materials(textures_dir: str) -> dict[str, bpy.types.Material]:
    return {spec.name: ensure_vehicle_material(spec.name, textures_dir) for spec in VEHICLE_MATERIAL_SPECS}


def write_materials_manifest(out_path: str) -> None:
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    payload = {
        "schemaVersion": "1.0.0",
        "namingConvention": "Kind_RRGGBB",
        "compatibleWith": "src/scene/materials/surfaceMaterials.ts",
        "coreGltf2Only": True,
        "materials": [asdict(spec) for spec in VEHICLE_MATERIAL_SPECS],
    }
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2, ensure_ascii=False)
        f.write("\n")
