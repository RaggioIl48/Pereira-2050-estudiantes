"""Package 4: Residential street and avenue LED luminaires (non-duplicative).

Distinct from the heritage/plaza colonial lamps (`prop:lamp:0/1`, `prop:street_lamp:0`) in
`street-props.glb`:
- `luminaria-residencial-brazo`: 7.5 m residential street pole with curved arm & warm LED head.
- `luminaria-avenida-simple`: 9.5 m avenue single-arm pole with structural brace & neutral LED.
- `luminaria-avenida-doble`: 10.5 m median twin-arm avenue pole with dual neutral LED heads.
"""

from __future__ import annotations

import bpy

from geometry_utils import (
    UrbanAssetResult,
    UrbanMeshBuilder,
    count_hierarchy_triangles,
    measure_hierarchy_bounds,
)


def _add_led_head(
    b: UrbanMeshBuilder,
    cx: float,
    cy: float,
    cz: float,
    width: float,
    length: float,
    height: float,
    rot_x_deg: float,
    body_mat: str,
    emissive_mat: str,
    forward_sign: float = -1.0,
) -> None:
    """Build a sleek modern LED luminaire shoebox head with recessed glowing optical panel."""
    # Main aluminum housing
    b.add_box(
        (cx, cy, cz),
        (width, length, height),
        body_mat,
        bevel=0.015,
        rot_deg=(rot_x_deg, 0.0, 0.0),
    )
    # Upper cooling rib crest
    b.add_box(
        (cx, cy - forward_sign * (length * 0.08), cz + height * 0.45),
        (width * 0.72, length * 0.64, height * 0.30),
        "Metal_2a2f35",
        rot_deg=(rot_x_deg, 0.0, 0.0),
    )
    # Underside LED optical diffuser plate
    b.add_box(
        (cx, cy + forward_sign * (length * 0.06), cz - height * 0.44),
        (width * 0.76, length * 0.62, 0.025),
        emissive_mat,
        rot_deg=(rot_x_deg, 0.0, 0.0),
    )


def build_luminaria_residencial_brazo(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> UrbanAssetResult:
    slug = "luminaria-residencial-brazo"
    b = UrbanMeshBuilder(materials)

    # Pole centered on (0, 0, 0) at Z = 0.000
    b.add_tube((0.0, 0.0, 0.0), (0.0, 0.0, 0.08), 0.16, 0.15, 12, "Concrete_9ea3a8")
    b.add_tube((0.0, 0.0, 0.08), (0.0, 0.0, 0.13), 0.12, 0.11, 12, "Metal_4a5259")
    b.add_tube((0.0, 0.0, 0.13), (0.0, 0.0, 1.35), 0.082, 0.072, 12, "Metal_2a2f35")
    # Inspection hatch door
    b.add_box((0.068, 0.0, 0.72), (0.03, 0.09, 0.34), "Metal_4a5259")
    b.add_tube((0.0, 0.0, 1.35), (0.0, 0.0, 6.82), 0.068, 0.048, 12, "Metal_9aa2aa")
    b.add_tube((0.0, 0.0, 6.82), (0.0, 0.0, 6.88), 0.056, 0.032, 10, "Metal_2a2f35")

    # Curved arm extending toward -Y Blender (+Z glTF)
    arm_pts = [
        (0.0, 0.0, 6.45),
        (0.0, -0.25, 6.82),
        (0.0, -0.68, 7.15),
        (0.0, -1.16, 7.33),
        (0.0, -1.46, 7.38),
    ]
    b.add_curved_pipe(arm_pts, 0.042, 0.032, 10, "Metal_9aa2aa")
    b.add_box((0.0, -0.08, 6.46), (0.10, 0.14, 0.14), "Metal_2a2f35")

    _add_led_head(
        b,
        cx=0.0,
        cy=-1.58,
        cz=7.39,
        width=0.26,
        length=0.54,
        height=0.095,
        rot_x_deg=-6.0,
        body_mat="Metal_4a5259",
        emissive_mat="Emissive_fff2d6",
        forward_sign=-1.0,
    )

    root = b.finalize_object(slug, collection, sharp_angle_deg=42.0)
    mins, maxs = measure_hierarchy_bounds(root)
    tris, verts = count_hierarchy_triangles(root)
    size_blender = maxs - mins

    return UrbanAssetResult(
        slug=slug,
        display_name="Luminaria Residencial de Brazo LED",
        package_id="luminarias",
        category="luminarias",
        root=root,
        pivot_type="ground_pole_base",
        pivot_description="Fuste centrado en (0, 0, 0) con Y=0.000m; brazo curvo proyectado hacia +Z.",
        dimensions_gltf=(round(size_blender.x, 4), round(size_blender.z, 4), round(size_blender.y, 4)),
        triangle_count=tris,
        vertex_count=verts,
        animatable_nodes=[],
        notes="Poste de 7.5 m con brazo curvo y cabezal LED cálido para calles residenciales.",
    )


def build_luminaria_avenida_simple(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> UrbanAssetResult:
    slug = "luminaria-avenida-simple"
    b = UrbanMeshBuilder(materials)

    # Bolted steel flange with gusset ribs at (0, 0, 0)
    b.add_box((0.0, 0.0, 0.025), (0.40, 0.40, 0.05), "Metal_4a5259", bevel=0.008)
    for gx, gy in ((-0.12, 0.0), (0.12, 0.0), (0.0, -0.12), (0.0, 0.12)):
        b.add_box((gx, gy, 0.11), (0.03, 0.09, 0.14) if gx == 0 else (0.09, 0.03, 0.14), "Metal_2a2f35")
    b.add_tube((0.0, 0.0, 0.05), (0.0, 0.0, 1.75), 0.112, 0.096, 12, "Metal_2a2f35")
    b.add_box((0.095, 0.0, 0.90), (0.03, 0.11, 0.40), "Metal_4a5259")
    b.add_tube((0.0, 0.0, 1.75), (0.0, 0.0, 9.15), 0.092, 0.062, 12, "Metal_9aa2aa")
    b.add_tube((0.0, 0.0, 9.15), (0.0, 0.0, 9.25), 0.072, 0.038, 10, "Metal_2a2f35")

    # Curved avenue cantilever arm toward -Y Blender (+Z glTF) + tie brace
    arm_pts = [
        (0.0, 0.0, 8.20),
        (0.0, -0.38, 8.68),
        (0.0, -1.02, 9.10),
        (0.0, -1.68, 9.32),
        (0.0, -2.08, 9.38),
    ]
    b.add_curved_pipe(arm_pts, 0.052, 0.038, 10, "Metal_9aa2aa")
    b.add_tube((0.0, 0.0, 8.88), (0.0, -1.02, 9.08), 0.020, 0.020, 8, "Metal_4a5259")
    b.add_box((0.0, -0.09, 8.22), (0.12, 0.16, 0.18), "Metal_2a2f35")

    _add_led_head(
        b,
        cx=0.0,
        cy=-2.22,
        cz=9.40,
        width=0.34,
        length=0.70,
        height=0.11,
        rot_x_deg=-5.0,
        body_mat="Metal_2a2f35",
        emissive_mat="Emissive_f5f7fa",
        forward_sign=-1.0,
    )

    root = b.finalize_object(slug, collection, sharp_angle_deg=42.0)
    mins, maxs = measure_hierarchy_bounds(root)
    tris, verts = count_hierarchy_triangles(root)
    size_blender = maxs - mins

    return UrbanAssetResult(
        slug=slug,
        display_name="Luminaria de Avenida Brazo Simple",
        package_id="luminarias",
        category="luminarias",
        root=root,
        pivot_type="ground_pole_base",
        pivot_description="Fuste centrado en (0, 0, 0) con Y=0.000m; brazo y cabezal LED proyectados hacia +Z.",
        dimensions_gltf=(round(size_blender.x, 4), round(size_blender.z, 4), round(size_blender.y, 4)),
        triangle_count=tris,
        vertex_count=verts,
        animatable_nodes=[],
        notes="Poste de avenida de 9.5 m con tirante estructural y óptica LED blanca neutra.",
    )


def build_luminaria_avenida_doble(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> UrbanAssetResult:
    slug = "luminaria-avenida-doble"
    b = UrbanMeshBuilder(materials)

    # Heavy central divider pedestal at (0, 0, 0)
    b.add_box((0.0, 0.0, 0.06), (0.46, 0.46, 0.12), "Concrete_9ea3a8", bevel=0.01)
    b.add_box((0.0, 0.0, 0.14), (0.38, 0.38, 0.04), "Metal_4a5259")
    b.add_tube((0.0, 0.0, 0.16), (0.0, 0.0, 1.90), 0.124, 0.106, 12, "Metal_2a2f35")
    b.add_tube((0.0, 0.0, 1.90), (0.0, 0.0, 10.12), 0.102, 0.068, 12, "Metal_9aa2aa")
    b.add_tube((0.0, 0.0, 10.12), (0.0, 0.0, 10.26), 0.078, 0.040, 10, "Metal_2a2f35")
    b.add_box((0.0, 0.0, 9.08), (0.14, 0.28, 0.22), "Metal_2a2f35")

    # Twin symmetric arms along -Y and +Y Blender (+Z and -Z glTF)
    for sign in (-1.0, 1.0):
        arm_pts = [
            (0.0, 0.0, 9.05),
            (0.0, sign * 0.35, 9.56),
            (0.0, sign * 0.90, 9.98),
            (0.0, sign * 1.48, 10.24),
            (0.0, sign * 1.82, 10.30),
        ]
        b.add_curved_pipe(arm_pts, 0.048, 0.036, 10, "Metal_9aa2aa")
        b.add_tube((0.0, 0.0, 9.75), (0.0, sign * 0.90, 9.96), 0.020, 0.020, 8, "Metal_4a5259")
        _add_led_head(
            b,
            cx=0.0,
            cy=sign * 1.95,
            cz=10.32,
            width=0.34,
            length=0.68,
            height=0.11,
            rot_x_deg=sign * 5.0,
            body_mat="Metal_2a2f35",
            emissive_mat="Emissive_f5f7fa",
            forward_sign=sign,
        )

    root = b.finalize_object(slug, collection, sharp_angle_deg=42.0)
    mins, maxs = measure_hierarchy_bounds(root)
    tris, verts = count_hierarchy_triangles(root)
    size_blender = maxs - mins

    return UrbanAssetResult(
        slug=slug,
        display_name="Luminaria de Avenida Doble Separador",
        package_id="luminarias",
        category="luminarias",
        root=root,
        pivot_type="ground_pole_base",
        pivot_description="Fuste centrado en (0, 0, 0) con Y=0.000m; doble brazo simétrico en +Z y -Z.",
        dimensions_gltf=(round(size_blender.x, 4), round(size_blender.z, 4), round(size_blender.y, 4)),
        triangle_count=tris,
        vertex_count=verts,
        animatable_nodes=[],
        notes="Poste de separador central de 10.5 m con doble brazo curvo para iluminación bidireccional.",
    )


def build_package_luminarias(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> list[UrbanAssetResult]:
    return [
        build_luminaria_residencial_brazo(collection, materials),
        build_luminaria_avenida_simple(collection, materials),
        build_luminaria_avenida_doble(collection, materials),
    ]
