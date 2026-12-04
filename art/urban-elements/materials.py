"""Core glTF 2.0 PBR material library for Pereira 2050 reusable urban elements.

Every material uses the `Kind_RRGGBB` naming contract from `src/scene/materials/surfaceMaterials.ts`
and avoids glTF extensions (no Clearcoat, Transmission, Sheen, Texture Transform, Draco,
Meshopt, KTX2, or Emission Strength > 1.0) so `GLTFLoader` in `three@0.160.0` and
`inspectGlb()` parse every GLB cleanly.
"""

from __future__ import annotations

import json
import os
from dataclasses import asdict, dataclass

import bpy


@dataclass(frozen=True)
class UrbanMaterialSpec:
    name: str
    kind: str
    category: str
    label_es: str
    hex_rgb: str
    roughness: float
    metalness: float
    emissive: float = 0.0
    alpha: float = 1.0
    double_sided: bool = False
    albedo_texture: str | None = None
    emissive_from_texture: bool = False


URBAN_MATERIAL_SPECS: tuple[UrbanMaterialSpec, ...] = (
    # Concrete & Stone bases
    UrbanMaterialSpec("Concrete_9ea3a8", "Concrete", "base", "Concreto prefabricado medio", "9ea3a8", 0.86, 0.0),
    UrbanMaterialSpec("Concrete_c4bfb6", "Concrete", "base", "Concreto claro andén y jardinera", "c4bfb6", 0.84, 0.0),
    UrbanMaterialSpec("Stone_8f887b", "Stone", "base", "Zócalo y peldaño pétreo", "8f887b", 0.80, 0.0),
    # Structural & painted metals
    UrbanMaterialSpec("Metal_2a2f35", "Metal", "metal", "Acero pintado grafito oscuro", "2a2f35", 0.42, 0.82),
    UrbanMaterialSpec("Metal_4a5259", "Metal", "metal", "Aluminio estructural gris oscuro", "4a5259", 0.38, 0.85),
    UrbanMaterialSpec("Metal_9aa2aa", "Metal", "metal", "Acero galvanizado postes y arcos", "9aa2aa", 0.34, 0.88),
    UrbanMaterialSpec("Metal_c6cdd4", "Metal", "metal", "Acero inoxidable / cromo tiradores", "c6cdd4", 0.22, 0.92),
    # Glass & translucent panels
    UrbanMaterialSpec("Glass_263542", "Glass", "vidrio", "Vidrio arquitectónico comercial", "263542", 0.08, 0.35),
    UrbanMaterialSpec("GlassLit_f2d99b", "GlassLit", "vidrio", "Vitrina comercial iluminada interior", "f2d99b", 0.18, 0.0, emissive=0.55),
    UrbanMaterialSpec("GlassRail_9db3ba", "GlassRail", "vidrio", "Vidrio templado translúcido paradero", "9db3ba", 0.08, 0.0, alpha=0.35, double_sided=True),
    # Wood & Rubber
    UrbanMaterialSpec("Wood_784a2b", "Wood", "madera", "Madera inmunizada mobiliario", "784a2b", 0.68, 0.0),
    UrbanMaterialSpec("Rubber_1f2226", "Rubber", "caucho", "Sello y empaque negro mate", "1f2226", 0.82, 0.0),
    # Solid Paints & Markings
    UrbanMaterialSpec("Paint_1b7f4b", "Paint", "pintura", "Verde municipal transporte y reciclaje", "1b7f4b", 0.50, 0.0),
    UrbanMaterialSpec("Paint_2e7d47", "Paint", "pintura", "Verde caneca orgánica Res. 2184", "2e7d47", 0.52, 0.0),
    UrbanMaterialSpec("Paint_e8a81c", "Paint", "pintura", "Ámbar municipal y pulsador peatonal", "e8a81c", 0.48, 0.0),
    UrbanMaterialSpec("Paint_f0b414", "Paint", "pintura", "Amarillo vial señales y reflectivos", "f0b414", 0.45, 0.0),
    UrbanMaterialSpec("Paint_e6e9ec", "Paint", "pintura", "Blanco caneca aprovechable", "e6e9ec", 0.52, 0.0),
    UrbanMaterialSpec("Paint_24272c", "Paint", "pintura", "Negro caneca no aprovechable y viseras", "24272c", 0.58, 0.0),
    UrbanMaterialSpec("Paint_c42622", "Paint", "pintura", "Rojo tráfico hidrante y remates", "c42622", 0.42, 0.0),
    UrbanMaterialSpec("Paint_145294", "Paint", "pintura", "Azul transporte público", "145294", 0.48, 0.0),
    UrbanMaterialSpec("Paint_9e2b2b", "Paint", "pintura", "Burdeos cenefa comercial", "9e2b2b", 0.55, 0.0),
    UrbanMaterialSpec("Paint_f2ece0", "Paint", "pintura", "Crema acento comercial", "f2ece0", 0.58, 0.0),
    UrbanMaterialSpec("Marking_f4f6f8", "Marking", "senalizacion", "Banda reflectiva blanca", "f4f6f8", 0.45, 0.0),
    UrbanMaterialSpec("Awning_9e2b2b", "Awning", "toldo", "Lona toldo comercial burdeos", "9e2b2b", 0.88, 0.0, double_sided=True),
    # Emissive lights (strictly <= 1.0 to keep Core glTF 2.0)
    UrbanMaterialSpec("Emissive_fff2d6", "Emissive", "iluminacion", "LED cálido luminaria residencial y paradero", "fff2d6", 0.22, 0.0, emissive=0.95),
    UrbanMaterialSpec("Emissive_f5f7fa", "Emissive", "iluminacion", "LED blanco neutro luminaria avenida", "f5f7fa", 0.18, 0.0, emissive=1.0),
    UrbanMaterialSpec("Emissive_ffefc4", "Emissive", "iluminacion", "Plafón cálido acceso comercial", "ffefc4", 0.24, 0.0, emissive=0.90),
    UrbanMaterialSpec("Emissive_e62424", "Emissive", "semaforo", "Lente semáforo rojo encendido", "e62424", 0.22, 0.0, emissive=1.0),
    UrbanMaterialSpec("Emissive_f5a618", "Emissive", "semaforo", "Lente semáforo ámbar", "f5a618", 0.22, 0.0, emissive=0.85),
    UrbanMaterialSpec("Emissive_1fd15a", "Emissive", "semaforo", "Lente semáforo verde", "1fd15a", 0.22, 0.0, emissive=0.85),
    # Trees & Ornamental Flora (Pereira tropical / Andean palette)
    UrbanMaterialSpec("Bark_5c4b3c", "Bark", "vegetacion", "Corteza parda guayacán", "5c4b3c", 0.92, 0.0),
    UrbanMaterialSpec("Bark_6e6354", "Bark", "vegetacion", "Corteza grisácea árbol andén", "6e6354", 0.90, 0.0),
    UrbanMaterialSpec("Leaf_3c5e31", "Leaf", "vegetacion", "Follaje verde profundo", "3c5e31", 0.86, 0.0, double_sided=True),
    UrbanMaterialSpec("Leaf_4e7d40", "Leaf", "vegetacion", "Follaje verde andino medio", "4e7d40", 0.86, 0.0, double_sided=True),
    UrbanMaterialSpec("Leaf_2f552b", "Leaf", "vegetacion", "Follaje sombra", "2f552b", 0.88, 0.0, double_sided=True),
    UrbanMaterialSpec("Flower_f0bc1c", "Flower", "vegetacion", "Flor guayacán amarillo oro", "f0bc1c", 0.82, 0.0, double_sided=True),
    UrbanMaterialSpec("Flower_e0a412", "Flower", "vegetacion", "Flor guayacán amarillo profundo", "e0a412", 0.82, 0.0, double_sided=True),
    UrbanMaterialSpec("Flower_fad14b", "Flower", "vegetacion", "Flor guayacán amarillo claro", "fad14b", 0.82, 0.0, double_sided=True),
    UrbanMaterialSpec("Flower_de7c97", "Flower", "vegetacion", "Flor guayacán rosado ocobo", "de7c97", 0.82, 0.0, double_sided=True),
    UrbanMaterialSpec("Flower_c9617f", "Flower", "vegetacion", "Flor guayacán rosado intenso", "c9617f", 0.82, 0.0, double_sided=True),
    UrbanMaterialSpec("Flower_f0a3b8", "Flower", "vegetacion", "Flor guayacán rosado claro", "f0a3b8", 0.82, 0.0, double_sided=True),
    UrbanMaterialSpec("Flower_d95b38", "Flower", "vegetacion", "Inflorescencia heliconia naranja", "d95b38", 0.78, 0.0, double_sided=True),
    UrbanMaterialSpec("Grass_4a7337", "Grass", "vegetacion", "Sustrato vegetal jardinera", "4a7337", 0.90, 0.0),
    # Textured Graphic Plates (embedded PNGs inside GLB bufferView)
    UrbanMaterialSpec(
        "Paint_1b5a9e",
        "Paint",
        "grafica",
        "Placa parada transporte público",
        "1b5a9e",
        0.44,
        0.0,
        albedo_texture="paradero_bus_sign.png",
    ),
    UrbanMaterialSpec(
        "Emissive_ebf0f5",
        "Emissive",
        "grafica",
        "Tótem mapa esquemático rutas",
        "ebf0f5",
        0.38,
        0.0,
        emissive=0.45,
        albedo_texture="paradero_mapa_ruta.png",
        emissive_from_texture=True,
    ),
    UrbanMaterialSpec(
        "Paint_c41e22",
        "Paint",
        "grafica",
        "Señal PARE octagonal",
        "c41e22",
        0.42,
        0.0,
        albedo_texture="senal_pare.png",
    ),
    UrbanMaterialSpec(
        "Paint_f0b415",
        "Paint",
        "grafica",
        "Señal preventiva cruce peatonal",
        "f0b415",
        0.42,
        0.0,
        albedo_texture="senal_preventiva_cruce.png",
    ),
    UrbanMaterialSpec(
        "Paint_f4f6f8",
        "Paint",
        "grafica",
        "Señal reglamentaria velocidad 30",
        "f4f6f8",
        0.42,
        0.0,
        albedo_texture="senal_velocidad_30.png",
    ),
    UrbanMaterialSpec(
        "Emissive_ff362e",
        "Emissive",
        "grafica",
        "Semáforo peatonal PARE",
        "ff362e",
        0.26,
        0.0,
        emissive=0.90,
        albedo_texture="semaforo_peaton_stop.png",
        emissive_from_texture=True,
    ),
    UrbanMaterialSpec(
        "Emissive_26e062",
        "Emissive",
        "grafica",
        "Semáforo peatonal PASE",
        "26e062",
        0.26,
        0.0,
        emissive=0.85,
        albedo_texture="semaforo_peaton_walk.png",
        emissive_from_texture=True,
    ),
    UrbanMaterialSpec(
        "Paint_2c333b",
        "Paint",
        "grafica",
        "Cabezal gráfico punto ecológico",
        "2c333b",
        0.48,
        0.0,
        albedo_texture="reciclaje_header.png",
    ),
    UrbanMaterialSpec(
        "Emissive_f5eee0",
        "Emissive",
        "grafica",
        "Aviso luminoso fachada genérico",
        "f5eee0",
        0.30,
        0.0,
        emissive=0.72,
        albedo_texture="aviso_fachada_generico.png",
        emissive_from_texture=True,
    ),
    UrbanMaterialSpec(
        "Emissive_f4ede0",
        "Emissive",
        "grafica",
        "Aviso bandera comercial genérico",
        "f4ede0",
        0.32,
        0.0,
        emissive=0.60,
        albedo_texture="aviso_bandera_generico.png",
        emissive_from_texture=True,
    ),
)

SPEC_BY_NAME: dict[str, UrbanMaterialSpec] = {s.name: s for s in URBAN_MATERIAL_SPECS}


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


def ensure_urban_material(name: str, textures_dir: str) -> bpy.types.Material:
    """Create or return a strictly core-glTF-2.0 compliant Blender material."""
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

    for key, val in (
        ("IOR", 1.5),
        ("Specular IOR Level", 0.5),
        ("Coat Weight", 0.0),
        ("Sheen Weight", 0.0),
        ("Transmission Weight", 0.0),
        ("Alpha", spec.alpha),
    ):
        if key in bsdf.inputs:
            bsdf.inputs[key].default_value = val

    tex_node = None
    if spec.albedo_texture:
        tex_path = os.path.join(textures_dir, spec.albedo_texture)
        tex_node = nt.nodes.new("ShaderNodeTexImage")
        tex_node.location = (-260, 180)
        tex_node.image = _load_packed_image(tex_path, "sRGB")
        tex_node.extension = "EXTEND"
        nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])

    if spec.emissive > 0.0:
        if "Emission Color" in bsdf.inputs:
            if tex_node is not None and spec.emissive_from_texture:
                nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Emission Color"])
            else:
                bsdf.inputs["Emission Color"].default_value = (rgb[0], rgb[1], rgb[2], 1.0)
        if "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = min(1.0, spec.emissive)
    else:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (0.0, 0.0, 0.0, 1.0)
        if "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = 0.0

    mat.diffuse_color = (rgb[0], rgb[1], rgb[2], spec.alpha)
    mat.roughness = spec.roughness
    mat.metallic = spec.metalness
    mat.use_backface_culling = not spec.double_sided
    if hasattr(mat, "surface_render_method"):
        mat.surface_render_method = "BLENDED" if spec.alpha < 0.999 else "DITHERED"

    return mat


def ensure_all_urban_materials(textures_dir: str) -> dict[str, bpy.types.Material]:
    return {spec.name: ensure_urban_material(spec.name, textures_dir) for spec in URBAN_MATERIAL_SPECS}


def write_materials_manifest(out_path: str) -> None:
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    payload = {
        "schemaVersion": "1.0.0",
        "namingConvention": "Kind_RRGGBB",
        "compatibleWith": "src/scene/materials/surfaceMaterials.ts",
        "coreGltf2Only": True,
        "materials": [asdict(spec) for spec in URBAN_MATERIAL_SPECS],
    }
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2, ensure_ascii=False)
        f.write("\n")
