"""Package 2: Traffic signals (with animatable light nodes) and Colombian road signs.

Assets:
- `semaforo-vehicular-poste`: Post-mounted 3-aspect vehicular signal with separate light nodes.
- `semaforo-avenida-mensula`: Cantilever avenue signal pole (arm along -X over right-hand lane).
- `semaforo-peatonal-cruce`: Pedestrian crossing signal with Stop/Walk icons & push-button box.
- `senal-pare-octagonal`: Octagonal Colombian STOP sign (`PARE`).
- `senal-preventiva-cruce`: Yellow diamond pedestrian crossing warning sign.
- `senal-reglamentaria-velocidad`: Circular regulatory `30` km/h speed limit sign.
"""

from __future__ import annotations

import math

import bpy

from geometry_utils import (
    UrbanAssetResult,
    UrbanMeshBuilder,
    count_hierarchy_triangles,
    make_empty_node,
    measure_hierarchy_bounds,
)


def _add_signal_head_structure(
    b: UrbanMeshBuilder,
    cx: float,
    cy: float,
    cz: float,
    backing_w: float = 0.42,
    backing_h: float = 1.06,
    box_w: float = 0.30,
    box_h: float = 0.94,
    box_d: float = 0.22,
) -> tuple[float, tuple[float, float, float]]:
    """Add 3-aspect traffic signal housing, yellow/dark contrast plate, and sun visors."""
    # Contrast backing border
    b.add_box((cx, cy + 0.04, cz), (backing_w, 0.025, backing_h), "Paint_f0b414", bevel=0.008)
    # Main dark polycarbonate/aluminum housing
    b.add_box((cx, cy - box_d * 0.5 + 0.02, cz), (box_w, box_d, box_h), "Paint_24272c", bevel=0.01)

    lens_y = cy - box_d + 0.015
    lens_zs = (cz + 0.29, cz, cz - 0.29)
    # Hood visors above each lens (upper half-collar box/arch)
    for lz in lens_zs:
        b.add_box((cx, lens_y - 0.075, lz + 0.095), (0.20, 0.16, 0.022), "Paint_24272c")
        b.add_box((cx - 0.095, lens_y - 0.055, lz + 0.025), (0.022, 0.12, 0.14), "Paint_24272c")
        b.add_box((cx + 0.095, lens_y - 0.055, lz + 0.025), (0.022, 0.12, 0.14), "Paint_24272c")
    return lens_y, lens_zs


def _add_lens_disc(
    b: UrbanMeshBuilder,
    cx: float,
    ly: float,
    lz: float,
    mat_name: str,
    radius: float = 0.088,
) -> None:
    b.add_tube((cx, ly + 0.015, lz), (cx, ly - 0.012, lz), radius, radius * 0.92, 12, mat_name)


def build_semaforo_vehicular_poste(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> UrbanAssetResult:
    slug = "semaforo-vehicular-poste"
    root = make_empty_node(slug, collection, (0.0, 0.0, 0.0))
    anim_nodes = ["light_red", "light_amber", "light_green"]

    # Pole & housing node
    b_pole = UrbanMeshBuilder(materials)
    b_pole.add_box((0.0, 0.0, 0.05), (0.38, 0.38, 0.10), "Concrete_9ea3a8", bevel=0.01)
    b_pole.add_tube((0.0, 0.0, 0.10), (0.0, 0.0, 1.05), 0.080, 0.070, 12, "Metal_2a2f35")
    b_pole.add_tube((0.0, 0.0, 1.05), (0.0, 0.0, 3.72), 0.058, 0.050, 12, "Metal_9aa2aa")
    # Collar cap + controller cabinet
    b_pole.add_tube((0.0, 0.0, 3.72), (0.0, 0.0, 3.78), 0.068, 0.045, 12, "Metal_2a2f35")
    b_pole.add_box((0.12, 0.0, 1.42), (0.14, 0.20, 0.44), "Metal_4a5259", bevel=0.008)
    # Mounting brackets
    for bz in (2.80, 3.50):
        b_pole.add_box((0.0, -0.07, bz), (0.10, 0.14, 0.05), "Metal_2a2f35")
    lens_y, (zr, za, zg) = _add_signal_head_structure(b_pole, 0.0, -0.14, 3.15)
    pole_obj = b_pole.finalize_object("pole_structure", collection, sharp_angle_deg=42.0)
    pole_obj.parent = root

    for node_name, lz, mat in (
        ("light_red", zr, "Emissive_e62424"),
        ("light_amber", za, "Emissive_f5a618"),
        ("light_green", zg, "Emissive_1fd15a"),
    ):
        bl = UrbanMeshBuilder(materials)
        _add_lens_disc(bl, 0.0, lens_y, lz, mat)
        l_obj = bl.finalize_object(node_name, collection, sharp_angle_deg=42.0)
        l_obj.parent = root

    mins, maxs = measure_hierarchy_bounds(root)
    tris, verts = count_hierarchy_triangles(root)
    size_blender = maxs - mins

    return UrbanAssetResult(
        slug=slug,
        display_name="Semáforo Vehicular en Poste",
        package_id="semaforos",
        category="semaforos",
        root=root,
        pivot_type="ground_center",
        pivot_description="Base centrada en X/Z con apoyo Y=0.000m; ópticas mirando hacia +Z.",
        dimensions_gltf=(round(size_blender.x, 4), round(size_blender.z, 4), round(size_blender.y, 4)),
        triangle_count=tris,
        vertex_count=verts,
        animatable_nodes=anim_nodes,
        notes="Nodos independientes light_red, light_amber y light_green para control de fases.",
    )


def build_semaforo_avenida_mensula(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> UrbanAssetResult:
    slug = "semaforo-avenida-mensula"
    root = make_empty_node(slug, collection, (0.0, 0.0, 0.0))
    anim_nodes = ["light_red", "light_amber", "light_green"]

    b_pole = UrbanMeshBuilder(materials)
    # Bolted base flange centered at (0, 0, 0) for sidewalk placement
    b_pole.add_tube((0.0, 0.0, 0.0), (0.0, 0.0, 0.06), 0.24, 0.23, 14, "Metal_4a5259")
    b_pole.add_tube((0.0, 0.0, 0.06), (0.0, 0.0, 1.35), 0.145, 0.125, 14, "Metal_2a2f35")
    b_pole.add_tube((0.0, 0.0, 1.35), (0.0, 0.0, 6.08), 0.115, 0.082, 14, "Metal_9aa2aa")
    b_pole.add_tube((0.0, 0.0, 6.08), (0.0, 0.0, 6.15), 0.092, 0.055, 12, "Metal_2a2f35")
    # Control box on sidewalk side (+X)
    b_pole.add_box((0.20, 0.0, 1.50), (0.18, 0.26, 0.54), "Metal_4a5259", bevel=0.01)

    # Curved cantilever arm extending toward -X (over Colombian right-hand roadway)
    arm_pts = [
        (0.0, 0.0, 5.15),
        (-0.35, 0.0, 5.48),
        (-0.95, 0.0, 5.74),
        (-2.10, 0.0, 5.82),
        (-3.40, 0.0, 5.84),
        (-4.58, 0.0, 5.84),
    ]
    b_pole.add_curved_pipe(arm_pts, 0.072, 0.048, 12, "Metal_9aa2aa")
    # Gusset collar at pole-arm joint
    b_pole.add_box((-0.14, 0.0, 5.18), (0.28, 0.18, 0.22), "Metal_2a2f35")

    # Overhead heads (suspended over lanes) + secondary vertical mast head
    head_positions = [
        (-4.22, -0.14, 5.18, 5.84),
        (-2.24, -0.14, 5.16, 5.82),
        (0.0, -0.22, 3.05, None),
    ]
    red_pts: list[tuple[float, float, float]] = []
    amber_pts: list[tuple[float, float, float]] = []
    green_pts: list[tuple[float, float, float]] = []

    for hx, hy, hz, arm_z in head_positions:
        if arm_z is not None:
            b_pole.add_tube((hx, 0.0, arm_z), (hx, 0.0, hz + 0.45), 0.025, 0.025, 8, "Metal_2a2f35")
            b_pole.add_box((hx, -0.05, hz + 0.35), (0.09, 0.16, 0.06), "Metal_2a2f35")
        else:
            b_pole.add_box((hx, -0.11, hz), (0.10, 0.18, 0.08), "Metal_2a2f35")
        ly, (zr, za, zg) = _add_signal_head_structure(b_pole, hx, hy, hz)
        red_pts.append((hx, ly, zr))
        amber_pts.append((hx, ly, za))
        green_pts.append((hx, ly, zg))

    pole_obj = b_pole.finalize_object("pole_structure", collection, sharp_angle_deg=42.0)
    pole_obj.parent = root

    for node_name, pts, mat in (
        ("light_red", red_pts, "Emissive_e62424"),
        ("light_amber", amber_pts, "Emissive_f5a618"),
        ("light_green", green_pts, "Emissive_1fd15a"),
    ):
        bl = UrbanMeshBuilder(materials)
        for px, py, pz in pts:
            _add_lens_disc(bl, px, py, pz, mat)
        l_obj = bl.finalize_object(node_name, collection, sharp_angle_deg=42.0)
        l_obj.parent = root

    mins, maxs = measure_hierarchy_bounds(root)
    tris, verts = count_hierarchy_triangles(root)
    size_blender = maxs - mins

    return UrbanAssetResult(
        slug=slug,
        display_name="Semáforo de Avenida en Ménsula",
        package_id="semaforos",
        category="semaforos",
        root=root,
        pivot_type="ground_pole_base",
        pivot_description="Base del poste centrada en (0, 0, 0) con Y=0.000m; brazo volado hacia -X sobre la calzada y ópticas mirando hacia +Z.",
        dimensions_gltf=(round(size_blender.x, 4), round(size_blender.z, 4), round(size_blender.y, 4)),
        triangle_count=tris,
        vertex_count=verts,
        animatable_nodes=anim_nodes,
        notes="Poste en andén derecho, brazo libre >5.0 m sobre calzada y nodos independientes light_red/light_amber/light_green.",
    )


def build_semaforo_peatonal_cruce(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> UrbanAssetResult:
    slug = "semaforo-peatonal-cruce"
    root = make_empty_node(slug, collection, (0.0, 0.0, 0.0))
    anim_nodes = ["light_ped_stop", "light_ped_walk"]

    b_pole = UrbanMeshBuilder(materials)
    b_pole.add_box((0.0, 0.0, 0.025), (0.28, 0.28, 0.05), "Concrete_9ea3a8", bevel=0.008)
    b_pole.add_tube((0.0, 0.0, 0.05), (0.0, 0.0, 2.90), 0.050, 0.045, 12, "Metal_2a2f35")
    b_pole.add_tube((0.0, 0.0, 2.90), (0.0, 0.0, 2.95), 0.058, 0.038, 10, "Metal_4a5259")

    # Accessible push-button box at 1.15m
    b_pole.add_box((0.0, -0.09, 1.15), (0.12, 0.10, 0.22), "Paint_e8a81c", bevel=0.008)
    b_pole.add_tube((0.0, -0.14, 1.12), (0.0, -0.16, 1.12), 0.026, 0.026, 10, "Metal_c6cdd4")

    # Pedestrian 2-aspect housing (center z = 2.54)
    b_pole.add_box((0.0, -0.15, 2.54), (0.28, 0.20, 0.56), "Paint_24272c", bevel=0.01)
    b_pole.add_box((0.0, -0.04, 2.54), (0.10, 0.08, 0.24), "Metal_2a2f35")
    # Visor hoods over stop & walk panes
    for vz in (2.67, 2.41):
        b_pole.add_box((0.0, -0.31, vz + 0.105), (0.22, 0.13, 0.018), "Paint_24272c")
        b_pole.add_box((-0.105, -0.29, vz + 0.04), (0.018, 0.09, 0.12), "Paint_24272c")
        b_pole.add_box((0.105, -0.29, vz + 0.04), (0.018, 0.09, 0.12), "Paint_24272c")

    pole_obj = b_pole.finalize_object("pole_structure", collection, sharp_angle_deg=42.0)
    pole_obj.parent = root

    yf = -0.252
    for node_name, cz, mat in (
        ("light_ped_stop", 2.67, "Emissive_ff362e"),
        ("light_ped_walk", 2.41, "Emissive_26e062"),
    ):
        bl = UrbanMeshBuilder(materials)
        h = 0.095
        bl.add_quad_panel(
            (-h, yf, cz - h),
            (h, yf, cz - h),
            (h, yf, cz + h),
            (-h, yf, cz + h),
            mat,
        )
        l_obj = bl.finalize_object(node_name, collection, sharp_angle_deg=42.0)
        l_obj.parent = root

    mins, maxs = measure_hierarchy_bounds(root)
    tris, verts = count_hierarchy_triangles(root)
    size_blender = maxs - mins

    return UrbanAssetResult(
        slug=slug,
        display_name="Semáforo Peatonal de Cruce",
        package_id="semaforos",
        category="semaforos",
        root=root,
        pivot_type="ground_center",
        pivot_description="Base centrada en X/Z con apoyo Y=0.000m; aspectos peatonales hacia +Z.",
        dimensions_gltf=(round(size_blender.x, 4), round(size_blender.z, 4), round(size_blender.y, 4)),
        triangle_count=tris,
        vertex_count=verts,
        animatable_nodes=anim_nodes,
        notes="Incluye pulsador accesible a 1.15m y nodos light_ped_stop / light_ped_walk.",
    )


def _build_road_sign(
    slug: str,
    display_name: str,
    shape: str,
    radius: float,
    plate_z: float,
    pole_h: float,
    front_mat: str,
    notes: str,
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> UrbanAssetResult:
    b = UrbanMeshBuilder(materials)
    b.add_box((0.0, 0.0, 0.025), (0.20, 0.20, 0.05), "Concrete_9ea3a8", bevel=0.006)
    b.add_tube((0.0, 0.0, 0.05), (0.0, 0.0, pole_h), 0.032, 0.032, 10, "Metal_9aa2aa")
    b.add_tube((0.0, 0.0, pole_h), (0.0, 0.0, pole_h + 0.02), 0.036, 0.020, 10, "Metal_4a5259")
    # Mounting clamps behind plate
    for dz in (-0.15, 0.15):
        b.add_box((0.0, -0.028, plate_z + dz), (0.14, 0.04, 0.035), "Metal_4a5259")
    b.add_sign_plate(
        center=(0.0, -0.052, plate_z),
        radius=radius,
        thickness=0.018,
        shape=shape,
        front_mat=front_mat,
        back_mat="Metal_9aa2aa",
        edge_mat="Metal_9aa2aa",
    )
    root = b.finalize_object(slug, collection, sharp_angle_deg=40.0)
    mins, maxs = measure_hierarchy_bounds(root)
    tris, verts = count_hierarchy_triangles(root)
    size_blender = maxs - mins

    return UrbanAssetResult(
        slug=slug,
        display_name=display_name,
        package_id="semaforos",
        category="senales",
        root=root,
        pivot_type="ground_center",
        pivot_description="Base centrada en X/Z con apoyo Y=0.000m; cara gráfica orientada a +Z.",
        dimensions_gltf=(round(size_blender.x, 4), round(size_blender.z, 4), round(size_blender.y, 4)),
        triangle_count=tris,
        vertex_count=verts,
        animatable_nodes=[],
        notes=notes,
    )


def build_senal_pare_octagonal(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> UrbanAssetResult:
    return _build_road_sign(
        slug="senal-pare-octagonal",
        display_name="Señal Reglamentaria PARE",
        shape="octagon",
        radius=0.38 / math.cos(math.pi / 8.0),
        plate_z=2.28,
        pole_h=2.55,
        front_mat="Paint_c41e22",
        notes="Señal SR-01 octagonal 0.76 m con texto PARE sin espejado y gálibo peatonal ~1.90 m.",
        collection=collection,
        materials=materials,
    )


def build_senal_preventiva_cruce(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> UrbanAssetResult:
    return _build_road_sign(
        slug="senal-preventiva-cruce",
        display_name="Señal Preventiva Cruce Peatonal",
        shape="diamond",
        radius=0.42,
        plate_z=2.32,
        pole_h=2.62,
        front_mat="Paint_f0b415",
        notes="Señal preventiva romboidal amarilla con pictograma peatonal sobre cebra.",
        collection=collection,
        materials=materials,
    )


def build_senal_reglamentaria_velocidad(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> UrbanAssetResult:
    return _build_road_sign(
        slug="senal-reglamentaria-velocidad",
        display_name="Señal Reglamentaria Límite 30",
        shape="circle",
        radius=0.35,
        plate_z=2.25,
        pole_h=2.52,
        front_mat="Paint_f4f6f8",
        notes="Señal circular reglamentaria de velocidad máxima 30 km/h.",
        collection=collection,
        materials=materials,
    )


def build_package_semaforos_senales(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> list[UrbanAssetResult]:
    return [
        build_semaforo_vehicular_poste(collection, materials),
        build_semaforo_avenida_mensula(collection, materials),
        build_semaforo_peatonal_cruce(collection, materials),
        build_senal_pare_octagonal(collection, materials),
        build_senal_preventiva_cruce(collection, materials),
        build_senal_reglamentaria_velocidad(collection, materials),
    ]
