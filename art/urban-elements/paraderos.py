"""Package 1: Reusable public transit stops (paraderos) for Pereira 2050.

Assets:
- `paradero-barrial-poste`: Light neighborhood bus stop totem with route map & bus plaque.
- `paradero-avenida-cubierto`: Covered avenue bus shelter with glazed windbreak, wooden bench,
  accessible bay, illuminated route totem, and warm under-canopy LED strip.
"""

from __future__ import annotations

import bpy

from geometry_utils import (
    UrbanAssetResult,
    UrbanMeshBuilder,
    count_hierarchy_triangles,
    measure_hierarchy_bounds,
)


def _add_plaque_box_with_front_and_optional_back(
    b: UrbanMeshBuilder,
    cx: float,
    cy: float,
    cz: float,
    width: float,
    thickness: float,
    height: float,
    front_mat: str,
    frame_mat: str,
    back_mat: str | None = None,
) -> None:
    """Build a thin framed plaque centered at (cx, cy, cz) with upright front (-Y) and optional back (+Y) UVs."""
    b.add_box((cx, cy, cz), (width, thickness, height), frame_mat)
    hw = width * 0.5 - 0.015
    hh = height * 0.5 - 0.015
    yf = cy - thickness * 0.5 - 0.002
    yb = cy + thickness * 0.5 + 0.002
    # Front (-Y Blender -> +Z glTF): u=0 at -X, u=1 at +X
    b.add_quad_panel(
        (cx - hw, yf, cz - hh),
        (cx + hw, yf, cz - hh),
        (cx + hw, yf, cz + hh),
        (cx - hw, yf, cz + hh),
        front_mat,
    )
    if back_mat is not None:
        # Rear (+Y Blender -> -Z glTF): viewer at +Y sees +X on left, -X on right
        b.add_quad_panel(
            (cx + hw, yb, cz - hh),
            (cx - hw, yb, cz - hh),
            (cx - hw, yb, cz + hh),
            (cx + hw, yb, cz + hh),
            back_mat,
        )


def build_paradero_barrial_poste(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> UrbanAssetResult:
    slug = "paradero-barrial-poste"
    b = UrbanMeshBuilder(materials)

    # Precast concrete sidewalk footing (min.z = 0.000)
    b.add_box((0.0, 0.0, 0.04), (0.46, 0.34, 0.08), "Concrete_9ea3a8", bevel=0.01)

    # Twin upright steel channels
    for sx in (-0.17, 0.17):
        b.add_box((sx, 0.0, 1.44), (0.05, 0.06, 2.72), "Metal_2a2f35")
        b.add_box((sx, 0.0, 0.10), (0.09, 0.10, 0.04), "Metal_4a5259")

    # Top bus sign header (double-sided so visible along both travel directions)
    _add_plaque_box_with_front_and_optional_back(
        b,
        cx=0.0,
        cy=0.0,
        cz=2.50,
        width=0.54,
        thickness=0.045,
        height=0.54,
        front_mat="Paint_1b5a9e",
        frame_mat="Metal_2a2f35",
        back_mat="Paint_1b5a9e",
    )
    # Municipal green & amber accent band below sign
    b.add_box((0.0, 0.0, 2.16), (0.56, 0.055, 0.07), "Paint_1b7f4b")
    b.add_box((0.0, 0.0, 2.10), (0.56, 0.055, 0.05), "Paint_e8a81c")

    # Lower timetable / schematic route board facing front (-Y)
    _add_plaque_box_with_front_and_optional_back(
        b,
        cx=0.0,
        cy=-0.015,
        cz=1.42,
        width=0.38,
        thickness=0.045,
        height=0.74,
        front_mat="Emissive_ebf0f5",
        frame_mat="Metal_4a5259",
        back_mat=None,
    )

    # Lower stiffening bar
    b.add_box((0.0, 0.0, 0.88), (0.40, 0.04, 0.05), "Metal_2a2f35")

    root = b.finalize_object(slug, collection, sharp_angle_deg=40.0)
    mins, maxs = measure_hierarchy_bounds(root)
    tris, verts = count_hierarchy_triangles(root)
    size_blender = maxs - mins

    return UrbanAssetResult(
        slug=slug,
        display_name="Paradero Barrial en Poste",
        package_id="paraderos",
        category="paraderos",
        root=root,
        pivot_type="ground_center",
        pivot_description="Base centrada en X/Z con apoyo en suelo Y=0.000m y frente principal en +Z.",
        dimensions_gltf=(round(size_blender.x, 4), round(size_blender.z, 4), round(size_blender.y, 4)),
        triangle_count=tris,
        vertex_count=verts,
        animatable_nodes=[],
        notes="Señalización doble cara de bus + esquema genérico de rutas sin marcas comerciales.",
    )


def build_paradero_avenida_cubierto(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> UrbanAssetResult:
    slug = "paradero-avenida-cubierto"
    b = UrbanMeshBuilder(materials)

    # Overall footprint ~ 4.20 m wide (X), 1.66 m deep (Y), 2.75 m high (Z)
    # Centered around X=0, Y=0; open passenger side faces -Y (Blender) -> +Z (glTF)
    col_y = 0.54
    col_xs = (-1.62, -0.26, 1.10)

    # Rear steel structural columns & anchor shoes resting at Z = 0.000
    for cx in col_xs:
        b.add_box((cx, col_y, 0.025), (0.20, 0.22, 0.05), "Metal_4a5259")
        b.add_box((cx, col_y, 1.24), (0.10, 0.12, 2.38), "Metal_2a2f35")
        # Cantilever roof support arm extending forward (-Y)
        b.add_box((cx, -0.06, 2.48), (0.09, 1.46, 0.11), "Metal_2a2f35", rot_deg=(7.5, 0.0, 0.0))

    # Sloped canopy roof slab + front fascia trim + Pereira green/amber accent band
    b.add_box((-0.02, -0.04, 2.57), (4.16, 1.64, 0.09), "Metal_2a2f35", bevel=0.012, rot_deg=(7.5, 0.0, 0.0))
    b.add_box((-0.02, -0.83, 2.66), (4.16, 0.06, 0.11), "Paint_1b7f4b")
    b.add_box((-0.02, -0.83, 2.58), (4.16, 0.06, 0.045), "Paint_e8a81c")
    # Under-canopy warm LED diffuser strip
    b.add_box((-0.26, -0.18, 2.49), (2.76, 0.18, 0.03), "Emissive_fff2d6")

    # Glazed tempered windbreak rear panels between columns
    bay_centers = (-0.94, 0.42)
    for bx in bay_centers:
        # Bottom and middle rails
        b.add_box((bx, col_y, 0.24), (1.26, 0.05, 0.06), "Metal_4a5259")
        b.add_box((bx, col_y, 2.26), (1.26, 0.05, 0.06), "Metal_4a5259")
        b.add_box((bx, col_y, 1.25), (1.24, 0.03, 0.035), "Metal_4a5259")
        # Translucent glass pane (GlassRail_9db3ba with alphaMode=BLEND, double-sided)
        b.add_box((bx, col_y, 1.25), (1.22, 0.016, 1.96), "GlassRail_9db3ba")

    # Integrated slatted timber/steel passenger bench along left-center bays (leaves +X bay open for wheelchair)
    bench_cx = -0.58
    bench_len = 1.92
    for lx in (-1.34, -0.58, 0.18):
        b.add_box((lx, 0.28, 0.22), (0.06, 0.38, 0.44), "Metal_2a2f35")
    for dy in (-0.12, 0.0, 0.12):
        b.add_box((bench_cx, 0.26 + dy, 0.46), (bench_len, 0.10, 0.045), "Wood_784a2b")
    b.add_box((bench_cx, 0.44, 0.72), (bench_len, 0.04, 0.16), "Wood_784a2b", rot_deg=(10.0, 0.0, 0.0))
    # Anti-slip end armrests
    for ax in (-1.51, 0.35):
        b.add_box((ax, 0.28, 0.56), (0.045, 0.36, 0.16), "Metal_4a5259")

    # Side illuminated MUPI totem (right side +X) with route schematic + bus sign crown
    totem_x = 1.68
    totem_y = 0.18
    b.add_box((totem_x, totem_y, 0.06), (0.80, 0.46, 0.12), "Concrete_9ea3a8")
    b.add_box((totem_x, totem_y, 1.24), (0.76, 0.22, 2.24), "Metal_2a2f35", bevel=0.01)
    # Illuminated route schematic on front (-Y) and rear (+Y)
    _add_plaque_box_with_front_and_optional_back(
        b,
        cx=totem_x,
        cy=totem_y,
        cz=1.18,
        width=0.64,
        thickness=0.225,
        height=1.36,
        front_mat="Emissive_ebf0f5",
        frame_mat="Metal_4a5259",
        back_mat="Emissive_ebf0f5",
    )
    # Upper bus identification plaque on totem
    _add_plaque_box_with_front_and_optional_back(
        b,
        cx=totem_x,
        cy=totem_y,
        cz=2.12,
        width=0.52,
        thickness=0.23,
        height=0.40,
        front_mat="Paint_1b5a9e",
        frame_mat="Metal_2a2f35",
        back_mat="Paint_1b5a9e",
    )

    root = b.finalize_object(slug, collection, sharp_angle_deg=42.0)
    mins, maxs = measure_hierarchy_bounds(root)
    tris, verts = count_hierarchy_triangles(root)
    size_blender = maxs - mins

    return UrbanAssetResult(
        slug=slug,
        display_name="Paradero Cubierto de Avenida",
        package_id="paraderos",
        category="paraderos",
        root=root,
        pivot_type="ground_center",
        pivot_description="Base centrada en X/Z con apoyo en suelo Y=0.000m; acceso abierto hacia +Z.",
        dimensions_gltf=(round(size_blender.x, 4), round(size_blender.z, 4), round(size_blender.y, 4)),
        triangle_count=tris,
        vertex_count=verts,
        animatable_nodes=[],
        notes="Incluye respaldo en vidrio templado translúcido, banca en madera/acero, espacio PMR y tótem iluminado.",
    )


def build_package_paraderos(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> list[UrbanAssetResult]:
    return [
        build_paradero_barrial_poste(collection, materials),
        build_paradero_avenida_cubierto(collection, materials),
    ]
