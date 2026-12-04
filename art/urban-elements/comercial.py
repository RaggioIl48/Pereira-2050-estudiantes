"""Package 6: Brand-free modular commercial storefront elements for Pereira 2050.

All elements use rear mounting planes at Blender `Y = 0.000` projecting along `-Y`
(`min.z = 0.000` projecting toward `+Z` in glTF), making them directly snap-ready onto
building facades without brands or trademarks:
- `vitrina-comercial-modular`: Grounded modular glazed vitrine with stone kickplate, lit
  display backdrop, two shelves with abstract exhibit volumes, and upper lintel.
- `aviso-fachada-caja-luz`: Wall-mounted extruded aluminum backlit storefront lightbox.
- `aviso-bandera-comercial`: Double-sided projecting bracket sign with clean generic emblem.
- `acceso-comercial-toldo`: Double-leaf glazed commercial entrance with stone step, steel
  handles, sloped burgundy awning, and warm under-canopy soffit luminaire.
"""

from __future__ import annotations

import bpy

from geometry_utils import (
    UrbanAssetResult,
    UrbanMeshBuilder,
    count_hierarchy_triangles,
    measure_hierarchy_bounds,
)


def build_vitrina_comercial_modular(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> UrbanAssetResult:
    slug = "vitrina-comercial-modular"
    b = UrbanMeshBuilder(materials)

    # Rear plane strictly at Y = 0.000, projecting toward -Y Blender (+Z glTF), ground Z = 0.000
    w = 3.20
    # Stone kickplate plinth (z = 0.0..0.46)
    b.add_box((0.0, -0.21, 0.23), (w, 0.42, 0.46), "Stone_8f887b")
    b.add_box((0.0, -0.22, 0.48), (w + 0.04, 0.44, 0.04), "Concrete_c4bfb6")

    # Dark aluminum showcase box side pillars & header lintel
    for sx in (-1.52, 1.52):
        b.add_box((sx, -0.20, 1.56), (0.16, 0.40, 2.12), "Metal_2a2f35")
    b.add_box((0.0, -0.22, 2.74), (w, 0.44, 0.28), "Metal_4a5259", bevel=0.008)

    # Interior softly lit display backplane (y = -0.025) & ceiling soffit light
    b.add_box((0.0, -0.025, 1.55), (2.88, 0.05, 2.08), "GlassLit_f2d99b")
    b.add_box((0.0, -0.18, 2.57), (2.88, 0.28, 0.03), "Emissive_ffefc4")

    # Interior timber display shelves & abstract geometric exhibit props (brand-free)
    for sz in (0.94, 1.48):
        b.add_box((0.0, -0.17, sz), (2.86, 0.26, 0.035), "Wood_784a2b")
    display_props = [
        (-1.05, -0.17, 1.07, (0.20, 0.14, 0.22), "Paint_f2ece0"),
        (-0.76, -0.17, 1.03, (0.14, 0.14, 0.14), "Paint_9e2b2b"),
        (0.02, -0.17, 1.05, (0.24, 0.15, 0.18), "Metal_c6cdd4"),
        (0.95, -0.17, 1.08, (0.18, 0.14, 0.24), "Paint_f2ece0"),
        (-0.92, -0.17, 1.59, (0.16, 0.14, 0.18), "Paint_9e2b2b"),
        (0.12, -0.17, 1.61, (0.22, 0.14, 0.22), "Paint_f2ece0"),
        (1.06, -0.17, 1.58, (0.15, 0.14, 0.16), "Metal_c6cdd4"),
    ]
    for px, py, pz, psize, pmat in display_props:
        b.add_box((px, py, pz), psize, pmat)

    # Vertical mullions & front tempered vitrine glass
    for mx in (-0.50, 0.50):
        b.add_box((mx, -0.35, 1.55), (0.045, 0.05, 2.10), "Metal_2a2f35")
    b.add_box((0.0, -0.35, 2.16), (2.88, 0.045, 0.045), "Metal_2a2f35")
    b.add_box((0.0, -0.35, 1.55), (2.86, 0.016, 2.08), "GlassRail_9db3ba")

    root = b.finalize_object(slug, collection, sharp_angle_deg=42.0)
    mins, maxs = measure_hierarchy_bounds(root)
    tris, verts = count_hierarchy_triangles(root)
    size_blender = maxs - mins

    return UrbanAssetResult(
        slug=slug,
        display_name="Vitrina Comercial Modular",
        package_id="comercial",
        category="comercial",
        root=root,
        pivot_type="ground_rear_center",
        pivot_description="Plano trasero de acople a fachada en Z=0.000m y base en suelo Y=0.000m; proyecta hacia +Z.",
        dimensions_gltf=(round(size_blender.x, 4), round(size_blender.z, 4), round(size_blender.y, 4)),
        triangle_count=tris,
        vertex_count=verts,
        animatable_nodes=[],
        notes="Vitrina adosable con zócalo en piedra, vidrio translúcido, fondo iluminado y exhibidores abstractos.",
    )


def build_aviso_fachada_caja_luz(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> UrbanAssetResult:
    slug = "aviso-fachada-caja-luz"
    b = UrbanMeshBuilder(materials)

    # Rear mounting brackets at Y = 0.000, bottom Z = 0.000
    for bx in (-1.12, 0.0, 1.12):
        b.add_box((bx, -0.02, 0.34), (0.08, 0.04, 0.56), "Metal_4a5259")
    # Extruded dark aluminum lightbox cabinet
    b.add_box((0.0, -0.14, 0.34), (2.80, 0.20, 0.68), "Metal_2a2f35", bevel=0.008)
    # Front backlit brand-free graphic fascia (-Y Blender -> +Z glTF)
    b.add_quad_panel(
        (-1.34, -0.242, 0.055),
        (1.34, -0.242, 0.055),
        (1.34, -0.242, 0.625),
        (-1.34, -0.242, 0.625),
        "Emissive_f5eee0",
    )

    root = b.finalize_object(slug, collection, sharp_angle_deg=42.0)
    mins, maxs = measure_hierarchy_bounds(root)
    tris, verts = count_hierarchy_triangles(root)
    size_blender = maxs - mins

    return UrbanAssetResult(
        slug=slug,
        display_name="Aviso Comercial Caja de Luz en Fachada",
        package_id="comercial",
        category="comercial",
        root=root,
        pivot_type="wall_mount_center",
        pivot_description="Plano trasero de anclaje a muro en Z=0.000m, borde inferior Y=0.000m; proyecta hacia +Z.",
        dimensions_gltf=(round(size_blender.x, 4), round(size_blender.z, 4), round(size_blender.y, 4)),
        triangle_count=tris,
        vertex_count=verts,
        animatable_nodes=[],
        notes="Caja de luz genérica sin marcas comerciales para montar sobre dinteles o fachadas.",
    )


def build_aviso_bandera_comercial(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> UrbanAssetResult:
    slug = "aviso-bandera-comercial"
    b = UrbanMeshBuilder(materials)

    # Wall mounting flange strictly flush at Y = 0.000, bottom Z = 0.000
    b.add_box((0.0, -0.015, 0.36), (0.16, 0.03, 0.72), "Metal_2a2f35")
    # Upper and lower horizontal cantilever brackets projecting toward -Y Blender (+Z glTF)
    b.add_box((0.0, -0.44, 0.68), (0.045, 0.84, 0.045), "Metal_2a2f35")
    b.add_box((0.0, -0.44, 0.06), (0.045, 0.84, 0.045), "Metal_2a2f35")
    b.add_tube((0.0, -0.03, 0.08), (0.0, -0.34, 0.66), 0.014, 0.014, 8, "Metal_4a5259")

    # Projecting double-sided sign box (y = -0.84..-0.20, z = 0.08..0.66)
    b.add_box((0.0, -0.52, 0.37), (0.11, 0.64, 0.58), "Metal_4a5259", bevel=0.006)
    y_wall, y_tip = -0.23, -0.81
    z_bot, z_top = 0.11, 0.63
    # +X face: right is +Y (wall), left is -Y (tip)
    b.add_quad_panel(
        (0.057, y_tip, z_bot),
        (0.057, y_wall, z_bot),
        (0.057, y_wall, z_top),
        (0.057, y_tip, z_top),
        "Emissive_f4ede0",
    )
    # -X face: right is -Y (tip), left is +Y (wall)
    b.add_quad_panel(
        (-0.057, y_wall, z_bot),
        (-0.057, y_tip, z_bot),
        (-0.057, y_tip, z_top),
        (-0.057, y_wall, z_top),
        "Emissive_f4ede0",
    )

    root = b.finalize_object(slug, collection, sharp_angle_deg=42.0)
    mins, maxs = measure_hierarchy_bounds(root)
    tris, verts = count_hierarchy_triangles(root)
    size_blender = maxs - mins

    return UrbanAssetResult(
        slug=slug,
        display_name="Aviso Comercial Tipo Bandera Doble Cara",
        package_id="comercial",
        category="comercial",
        root=root,
        pivot_type="wall_mount_center",
        pivot_description="Placa de anclaje a muro en Z=0.000m, borde inferior Y=0.000m; proyecta perpendicular en +Z.",
        dimensions_gltf=(round(size_blender.x, 4), round(size_blender.z, 4), round(size_blender.y, 4)),
        triangle_count=tris,
        vertex_count=verts,
        animatable_nodes=[],
        notes="Pendón metálico doble cara con pictograma comercial genérico libre de marcas.",
    )


def build_acceso_comercial_toldo(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> UrbanAssetResult:
    slug = "acceso-comercial-toldo"
    b = UrbanMeshBuilder(materials)

    # Rear mounting plane at Y = 0.000, threshold resting on ground Z = 0.000
    w = 2.40
    # Stone threshold step (z = 0.0..0.14)
    b.add_box((0.0, -0.28, 0.07), (w, 0.56, 0.14), "Stone_8f887b", bevel=0.008)
    # Side stone pilasters
    for sx in (-1.08, 1.08):
        b.add_box((sx, -0.14, 1.48), (0.24, 0.28, 2.68), "Stone_8f887b")
    # Portal header frame
    b.add_box((0.0, -0.14, 2.74), (w, 0.28, 0.22), "Metal_2a2f35")

    # Recessed aluminum double doors + central astragal + stainless handles
    b.add_box((0.0, -0.06, 1.24), (1.92, 0.06, 2.20), "Metal_4a5259")
    for leaf_x in (-0.45, 0.45):
        b.add_box((leaf_x, -0.09, 1.24), (0.80, 0.03, 2.02), "Glass_263542")
        b.add_box((leaf_x, -0.10, 0.30), (0.82, 0.04, 0.22), "Metal_2a2f35")
    # Vertical brushed steel pull handles
    for hx in (-0.11, 0.11):
        b.add_tube((hx, -0.16, 0.88), (hx, -0.16, 1.48), 0.015, 0.015, 8, "Metal_c6cdd4")
        b.add_box((hx, -0.125, 0.96), (0.02, 0.07, 0.02), "Metal_c6cdd4")
        b.add_box((hx, -0.125, 1.40), (0.02, 0.07, 0.02), "Metal_c6cdd4")

    # Lit transom window above doors
    b.add_box((0.0, -0.08, 2.48), (1.88, 0.04, 0.32), "GlassLit_f2d99b")

    # Sloped fabric awning projecting to Y = -1.30 + steel side tension rods + valance trim
    b.add_box((0.0, -0.66, 2.86), (2.42, 1.32, 0.05), "Awning_9e2b2b", rot_deg=(24.0, 0.0, 0.0))
    # End side triangular wedges / support brackets
    for ax in (-1.18, 1.18):
        b.add_box((ax, -0.58, 2.84), (0.03, 1.15, 0.12), "Metal_2a2f35", rot_deg=(24.0, 0.0, 0.0))
        b.add_tube((ax, -0.02, 3.22), (ax, -1.04, 2.70), 0.012, 0.012, 8, "Metal_4a5259")
    # Front hanging valance & cream stripe
    b.add_box((0.0, -1.27, 2.50), (2.42, 0.03, 0.22), "Awning_9e2b2b")
    b.add_box((0.0, -1.285, 2.44), (2.42, 0.015, 0.05), "Paint_f2ece0")
    # Warm under-awning entrance light bar
    b.add_box((0.0, -0.44, 2.66), (1.45, 0.12, 0.03), "Emissive_ffefc4")

    root = b.finalize_object(slug, collection, sharp_angle_deg=42.0)
    mins, maxs = measure_hierarchy_bounds(root)
    tris, verts = count_hierarchy_triangles(root)
    size_blender = maxs - mins

    return UrbanAssetResult(
        slug=slug,
        display_name="Acceso Comercial con Puerta Doble y Toldo",
        package_id="comercial",
        category="comercial",
        root=root,
        pivot_type="ground_rear_center",
        pivot_description="Plano trasero de acople a fachada en Z=0.000m y base en suelo Y=0.000m; proyecta hacia +Z.",
        dimensions_gltf=(round(size_blender.x, 4), round(size_blender.z, 4), round(size_blender.y, 4)),
        triangle_count=tris,
        vertex_count=verts,
        animatable_nodes=[],
        notes="Pórtico de acceso con peldaño pétreo, puertas acristaladas, toldo inclinado y plafón cálido.",
    )


def build_package_comercial(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> list[UrbanAssetResult]:
    return [
        build_vitrina_comercial_modular(collection, materials),
        build_aviso_fachada_caja_luz(collection, materials),
        build_aviso_bandera_comercial(collection, materials),
        build_acceso_comercial_toldo(collection, materials),
    ]
