"""Package 5: Non-duplicative public street furniture for Pereira 2050.

Distinct from `prop:bench:0/1`, `prop:bin:0`, `prop:bollard:0`, `prop:planter:0/1`,
`prop:shoeshine:0`, `prop:flagpole:0`, and `prop:cart:0..3` in `street-props.glb`:
- `punto-ecologico-reciclaje`: 3-bin Colombian Res. 2184 recycling station (White/Green/Black).
- `cicloparqueadero-modular`: 4-arch galvanized inverted-U modular bike rack.
- `jardinera-anden-compacta`: Compact precast concrete sidewalk planter with ornamental flora.
- `baranda-peatonal-avenida`: 2.0 m modular avenue pedestrian barrier with reflective bands.
- `hidrante-urbano`: Standard Colombian traffic-red urban fire hydrant.
"""

from __future__ import annotations

import math

import bpy

from geometry_utils import (
    UrbanAssetResult,
    UrbanMeshBuilder,
    count_hierarchy_triangles,
    measure_hierarchy_bounds,
)


def build_punto_ecologico_reciclaje(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> UrbanAssetResult:
    slug = "punto-ecologico-reciclaje"
    b = UrbanMeshBuilder(materials)

    # Bolted steel base skids (min.z = 0.000)
    b.add_box((0.0, 0.0, 0.02), (1.56, 0.46, 0.04), "Metal_2a2f35")
    for sx in (-0.73, 0.73):
        b.add_box((sx, 0.0, 0.68), (0.06, 0.08, 1.28), "Metal_2a2f35")
    # Rear cross-rail supporting bins
    b.add_box((0.0, 0.16, 0.56), (1.42, 0.05, 0.06), "Metal_4a5259")

    # Sloped canopy roof
    b.add_box((0.0, -0.02, 1.33), (1.60, 0.54, 0.05), "Metal_4a5259", bevel=0.008, rot_deg=(6.0, 0.0, 0.0))

    # Upper graphic classification fascia (left=White, center=Green, right=Black)
    b.add_box((0.0, -0.14, 1.18), (1.44, 0.05, 0.22), "Metal_2a2f35")
    b.add_quad_panel(
        (-0.70, -0.167, 1.09),
        (0.70, -0.167, 1.09),
        (0.70, -0.167, 1.27),
        (-0.70, -0.167, 1.27),
        "Paint_2c333b",
    )

    # Three suspended Res. 2184 bins: White (aprovechables), Green (organicos), Black (no aprovechables)
    bin_specs = [
        (-0.46, "Paint_e6e9ec"),
        (0.0, "Paint_2e7d47"),
        (0.46, "Paint_24272c"),
    ]
    for bx, mat in bin_specs:
        b.add_tube((bx, -0.02, 0.14), (bx, -0.02, 0.80), 0.155, 0.178, 14, mat)
        # Rim ring & hooded top lid
        b.add_tube((bx, -0.02, 0.78), (bx, -0.02, 0.83), 0.186, 0.186, 14, "Metal_4a5259")
        b.add_box((bx, -0.02, 0.90), (0.34, 0.34, 0.045), "Metal_2a2f35", bevel=0.006)
        b.add_box((bx - 0.15, -0.02, 0.85), (0.03, 0.30, 0.09), "Metal_2a2f35")
        b.add_box((bx + 0.15, -0.02, 0.85), (0.03, 0.30, 0.09), "Metal_2a2f35")

    root = b.finalize_object(slug, collection, sharp_angle_deg=42.0)
    mins, maxs = measure_hierarchy_bounds(root)
    tris, verts = count_hierarchy_triangles(root)
    size_blender = maxs - mins

    return UrbanAssetResult(
        slug=slug,
        display_name="Punto Ecológico de Reciclaje (3 Canecas)",
        package_id="mobiliario",
        category="mobiliario",
        root=root,
        pivot_type="ground_center",
        pivot_description="Base centrada en X/Z con apoyo Y=0.000m; frente gráfico hacia +Z.",
        dimensions_gltf=(round(size_blender.x, 4), round(size_blender.z, 4), round(size_blender.y, 4)),
        triangle_count=tris,
        vertex_count=verts,
        animatable_nodes=[],
        notes="Estación tripartita código colombiano blanco/verde/negro con cubierta metálica.",
    )


def build_cicloparqueadero_modular(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> UrbanAssetResult:
    slug = "cicloparqueadero-modular"
    b = UrbanMeshBuilder(materials)

    # Bolted twin steel base rails (2.40 m long, min.z = 0.000)
    for ry in (-0.34, 0.34):
        b.add_box((0.0, ry, 0.018), (2.36, 0.08, 0.036), "Metal_2a2f35")
    for ax in (-1.12, 1.12):
        for ay in (-0.34, 0.34):
            b.add_box((ax, ay, 0.022), (0.14, 0.14, 0.044), "Metal_4a5259")

    # Four galvanized inverted-U bike arches along X (spanning Y = -0.34..+0.34)
    arch_xs = (-0.84, -0.28, 0.28, 0.84)
    for idx, x in enumerate(arch_xs):
        pts = [
            (x, -0.34, 0.036),
            (x, -0.34, 0.62),
            (x, -0.26, 0.76),
            (x, -0.12, 0.82),
            (x, 0.12, 0.82),
            (x, 0.26, 0.76),
            (x, 0.34, 0.62),
            (x, 0.34, 0.036),
        ]
        b.add_curved_pipe(pts, 0.025, 0.025, 10, "Metal_9aa2aa", cap_ends=False)
        # Locking crossbar & high-visibility yellow bands on outer arches
        b.add_tube((x, -0.34, 0.46), (x, 0.34, 0.46), 0.018, 0.018, 8, "Metal_4a5259")
        if idx in (0, 3):
            b.add_tube((x, -0.34, 0.56), (x, -0.34, 0.64), 0.028, 0.028, 10, "Paint_f0b414")
            b.add_tube((x, 0.34, 0.56), (x, 0.34, 0.64), 0.028, 0.028, 10, "Paint_f0b414")

    root = b.finalize_object(slug, collection, sharp_angle_deg=42.0)
    mins, maxs = measure_hierarchy_bounds(root)
    tris, verts = count_hierarchy_triangles(root)
    size_blender = maxs - mins

    return UrbanAssetResult(
        slug=slug,
        display_name="Cicloparqueadero Modular (4 Arcos)",
        package_id="mobiliario",
        category="mobiliario",
        root=root,
        pivot_type="ground_center",
        pivot_description="Base centrada en X/Z con apoyo Y=0.000m; rieles longitudinales en eje X.",
        dimensions_gltf=(round(size_blender.x, 4), round(size_blender.z, 4), round(size_blender.y, 4)),
        triangle_count=tris,
        vertex_count=verts,
        animatable_nodes=[],
        notes="Cuatro arcos en U invertida galvanizados sobre rieles empernados con franjas reflectivas.",
    )


def build_jardinera_anden_compacta(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> UrbanAssetResult:
    slug = "jardinera-anden-compacta"
    b = UrbanMeshBuilder(materials)

    # Compact precast sidewalk planter (1.60 x 0.72 m footprint, distinct from 4.8m plaza planter)
    b.add_box((0.0, 0.0, 0.05), (1.44, 0.58, 0.10), "Stone_8f887b")
    b.add_box((0.0, 0.0, 0.30), (1.54, 0.66, 0.40), "Concrete_c4bfb6", bevel=0.015)
    # Coping ledge rim
    b.add_box((0.0, -0.29, 0.53), (1.62, 0.12, 0.06), "Concrete_9ea3a8")
    b.add_box((0.0, 0.29, 0.53), (1.62, 0.12, 0.06), "Concrete_9ea3a8")
    b.add_box((-0.75, 0.0, 0.53), (0.12, 0.46, 0.06), "Concrete_9ea3a8")
    b.add_box((0.75, 0.0, 0.53), (0.12, 0.46, 0.06), "Concrete_9ea3a8")
    # Planting bed
    b.add_box((0.0, 0.0, 0.48), (1.38, 0.46, 0.04), "Grass_4a7337")

    # Compact Andean foliage & orange-red heliconia accents
    shrub_specs = [
        (-0.46, 0.04, 0.60, (0.28, 0.22, 0.17), "Leaf_3c5e31", 5101),
        (-0.14, -0.05, 0.63, (0.30, 0.24, 0.20), "Leaf_4e7d40", 5102),
        (0.18, 0.04, 0.62, (0.28, 0.22, 0.19), "Leaf_2f552b", 5103),
        (0.48, -0.03, 0.59, (0.26, 0.22, 0.16), "Leaf_4e7d40", 5104),
        (0.0, 0.02, 0.72, (0.24, 0.20, 0.18), "Leaf_3c5e31", 5105),
    ]
    for sx, sy, sz, rad, mat, seed in shrub_specs:
        b.add_foliage_cluster((sx, sy, sz), rad, mat, seed=seed, subdiv=1, noise_amp=0.20, smooth=False)

    # Three upright heliconia flower spikes
    for fx, fy, fh in ((-0.32, -0.02, 0.88), (0.02, 0.04, 0.94), (0.34, 0.01, 0.86)):
        b.add_tube((fx, fy, 0.50), (fx, fy, fh), 0.016, 0.012, 5, "Leaf_2f552b")
        b.add_tube((fx, fy, fh - 0.12), (fx, fy, fh + 0.06), 0.042, 0.014, 6, "Flower_d95b38")

    root = b.finalize_object(slug, collection, sharp_angle_deg=45.0)
    mins, maxs = measure_hierarchy_bounds(root)
    tris, verts = count_hierarchy_triangles(root)
    size_blender = maxs - mins

    return UrbanAssetResult(
        slug=slug,
        display_name="Jardinera Compacta de Andén",
        package_id="mobiliario",
        category="mobiliario",
        root=root,
        pivot_type="ground_center",
        pivot_description="Base centrada en X/Z con apoyo Y=0.000m; eje largo en X.",
        dimensions_gltf=(round(size_blender.x, 4), round(size_blender.z, 4), round(size_blender.y, 4)),
        triangle_count=tris,
        vertex_count=verts,
        animatable_nodes=[],
        notes="Módulo lineal de andén (1.62×0.72 m) en concreto prefabricado con flora ornamental.",
    )


def build_baranda_peatonal_avenida(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> UrbanAssetResult:
    slug = "baranda-peatonal-avenida"
    b = UrbanMeshBuilder(materials)

    # 2.00 m modular pedestrian guardrail along X
    post_xs = (-0.94, 0.0, 0.94)
    for px in post_xs:
        b.add_box((px, 0.0, 0.015), (0.14, 0.14, 0.03), "Metal_4a5259")
        b.add_box((px, 0.0, 0.51), (0.055, 0.055, 0.96), "Metal_2a2f35")
        # Reflective yellow band near top of post
        b.add_box((px, 0.0, 0.82), (0.060, 0.060, 0.08), "Paint_f0b414")

    # Top curved-profile handrail & lower rail
    b.add_box((0.0, 0.0, 1.00), (2.00, 0.065, 0.045), "Metal_9aa2aa", bevel=0.008)
    b.add_box((0.0, 0.0, 0.18), (1.92, 0.045, 0.040), "Metal_2a2f35")
    b.add_box((0.0, 0.0, 0.88), (1.92, 0.040, 0.035), "Metal_2a2f35")

    # Vertical infill pickets
    for bay_x0, bay_x1 in ((-0.94, 0.0), (0.0, 0.94)):
        for k in range(1, 5):
            ux = bay_x0 + (bay_x1 - bay_x0) * (k / 5.0)
            b.add_box((ux, 0.0, 0.53), (0.022, 0.022, 0.68), "Metal_2a2f35")

    root = b.finalize_object(slug, collection, sharp_angle_deg=42.0)
    mins, maxs = measure_hierarchy_bounds(root)
    tris, verts = count_hierarchy_triangles(root)
    size_blender = maxs - mins

    return UrbanAssetResult(
        slug=slug,
        display_name="Baranda Peatonal Modular de Avenida",
        package_id="mobiliario",
        category="mobiliario",
        root=root,
        pivot_type="ground_center",
        pivot_description="Base centrada en X/Z con apoyo Y=0.000m; tramo modular de 2.00m en eje X.",
        dimensions_gltf=(round(size_blender.x, 4), round(size_blender.z, 4), round(size_blender.y, 4)),
        triangle_count=tris,
        vertex_count=verts,
        animatable_nodes=[],
        notes="Tramo encadenable de 2.0 m para separación calzada/andén en vías arteriales.",
    )


def build_hidrante_urbano(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> UrbanAssetResult:
    slug = "hidrante-urbano"
    b = UrbanMeshBuilder(materials)

    # Concrete & cast-iron base collar (min.z = 0.000)
    b.add_tube((0.0, 0.0, 0.0), (0.0, 0.0, 0.04), 0.21, 0.20, 8, "Concrete_9ea3a8")
    b.add_tube((0.0, 0.0, 0.04), (0.0, 0.0, 0.08), 0.165, 0.160, 12, "Metal_4a5259")
    # Main hydrant barrel & upper flange
    b.add_tube((0.0, 0.0, 0.08), (0.0, 0.0, 0.62), 0.115, 0.110, 14, "Paint_c42622")
    b.add_tube((0.0, 0.0, 0.58), (0.0, 0.0, 0.63), 0.140, 0.140, 12, "Paint_c42622")
    # Domed bonnet & pentagonal operating nut
    b.add_tube((0.0, 0.0, 0.63), (0.0, 0.0, 0.72), 0.125, 0.055, 12, "Paint_c42622")
    b.add_tube((0.0, 0.0, 0.72), (0.0, 0.0, 0.78), 0.032, 0.028, 5, "Metal_c6cdd4")

    # Twin side hose outlets (+X / -X)
    for sx in (-1.0, 1.0):
        b.add_tube((sx * 0.09, 0.0, 0.46), (sx * 0.17, 0.0, 0.46), 0.052, 0.052, 10, "Paint_c42622")
        b.add_tube((sx * 0.17, 0.0, 0.46), (sx * 0.20, 0.0, 0.46), 0.060, 0.048, 8, "Metal_c6cdd4")

    # Front pumper outlet facing -Y Blender (+Z glTF)
    b.add_tube((0.0, -0.09, 0.40), (0.0, -0.18, 0.40), 0.072, 0.072, 12, "Paint_c42622")
    b.add_tube((0.0, -0.18, 0.40), (0.0, -0.215, 0.40), 0.080, 0.065, 8, "Metal_c6cdd4")

    root = b.finalize_object(slug, collection, sharp_angle_deg=42.0)
    mins, maxs = measure_hierarchy_bounds(root)
    tris, verts = count_hierarchy_triangles(root)
    size_blender = maxs - mins

    return UrbanAssetResult(
        slug=slug,
        display_name="Hidrante Urbano Contra Incendios",
        package_id="mobiliario",
        category="mobiliario",
        root=root,
        pivot_type="ground_center",
        pivot_description="Base centrada en X/Z con apoyo Y=0.000m; boca principal orientada a +Z.",
        dimensions_gltf=(round(size_blender.x, 4), round(size_blender.z, 4), round(size_blender.y, 4)),
        triangle_count=tris,
        vertex_count=verts,
        animatable_nodes=[],
        notes="Hidrante rojo tráfico estándar colombiano con boca frontal y dos salidas laterales.",
    )


def build_package_mobiliario(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> list[UrbanAssetResult]:
    return [
        build_punto_ecologico_reciclaje(collection, materials),
        build_cicloparqueadero_modular(collection, materials),
        build_jardinera_anden_compacta(collection, materials),
        build_baranda_peatonal_avenida(collection, materials),
        build_hidrante_urbano(collection, materials),
    ]
