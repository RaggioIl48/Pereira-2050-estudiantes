"""Parametric 3D vehicle builders for Pereira 2050 urban mobility library.

Builds four realistic, metric-scale, animation-ready Colombian urban vehicles:
1. `taxi-urbano` (Colombian yellow compact urban taxi)
2. `buseta-urbana` (Pereira-inspired public transit buseta with dually rear wheels & -X doors)
3. `compacto-urbano` (Private 5-door urban hatchback)
4. `motocicleta-urbana` (125-150cc commuter motorcycle with steerable front fork assembly)

All models use Blender Z-up coordinates aligned for `export_yup=True`:
- Blender `-Y` = glTF `+Z` (front)
- Blender `+Y` = glTF `-Z` (rear)
- Blender `+X` = glTF `+X` (driver left side in Colombia)
- Blender `-X` = glTF `-X` (sidewalk right side in Colombia)
- Tire contact plane = `Z = 0.0000 m` (`min.y = 0.0000 m` in glTF)
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Any

import bpy

from geometry_utils import (
    VehicleMeshBuilder,
    count_hierarchy_triangles,
    make_empty_node,
    measure_hierarchy_bounds,
)


@dataclass(frozen=True)
class VehicleBuildResult:
    slug: str
    display_name: str
    category: str
    root: bpy.types.Object
    wheel_radius_front: float
    wheel_radius_rear: float
    dimensions_blender: tuple[float, float, float]
    dimensions_gltf: tuple[float, float, float]
    triangle_count: int
    vertex_count: int
    animation_hierarchy: dict[str, Any]
    notes: str


def _ground_root_to_zero(root: bpy.types.Object) -> tuple[float, float, float]:
    """Shift direct children if needed so global min Z == 0.0000 while keeping root at origin."""
    mins, maxs = measure_hierarchy_bounds(root)
    if abs(mins.z) > 1e-4:
        dz = -mins.z
        for child in root.children:
            child.location.z += dz
        mins, maxs = measure_hierarchy_bounds(root)
    return (
        round(maxs.x - mins.x, 4),
        round(maxs.y - mins.y, 4),
        round(maxs.z - mins.z, 4),
    )


def _create_wheel(
    name: str,
    location: tuple[float, float, float],
    radius: float,
    width: float,
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
    parent: bpy.types.Object,
    segments: int = 16,
    spokes: int = 5,
    dually: bool = False,
    brake_disc: bool = False,
) -> bpy.types.Object:
    wb = VehicleMeshBuilder(materials)
    wb.add_wheel_rim_assembly(
        radius=radius,
        width=width,
        segments=segments,
        spokes=spokes,
        dually=dually,
        brake_disc=brake_disc,
    )
    obj = wb.finalize_object(
        name,
        collection,
        body_len=radius * 2.0,
        body_h=radius * 2.0,
        sharp_angle_deg=38.0,
        project_uvs=False,
    )
    obj.location = location
    obj.parent = parent
    return obj


def _add_wheel_arch_liners(
    b: VehicleMeshBuilder,
    half_track: float,
    axle_y: float,
    wheel_r: float,
    wheel_w: float,
) -> None:
    """Place recessed dark wheelhouse pockets inside each arch without poking past upper fenders."""
    arch_r = wheel_r + 0.045
    inner_x = half_track - wheel_w * 0.56
    for side in (-1.0, 1.0):
        b.add_box(
            (side * (inner_x - 0.05), axle_y, wheel_r + 0.04),
            (0.08, arch_r * 1.42, arch_r * 1.15),
            "Paint_22262b",
        )


def build_taxi_urbano(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> VehicleBuildResult:
    """Colombian yellow compact urban taxi (3-box sedan, ~3.96m x 1.68m body / ~1.84m mirrors x 1.58m)."""
    slug = "taxi-urbano"
    root = make_empty_node("taxi_urbano_root", collection)
    root["vehicleId"] = slug
    root["forwardAxis"] = "+Z"
    root["pivot"] = "ground_center"

    b = VehicleMeshBuilder(materials)
    body_mat = "CarPaint_f2b705"
    glass_mat = "Glass_1d2833"
    trim_mat = "Rubber_23252a"

    length = 3.96
    wheel_r = 0.29
    wheel_w = 0.19
    half_track = 0.745
    front_y = -1.22
    rear_y = 1.24
    in_x = 0.65

    # 1. Sculpted 3-box sedan lower chassis with continuous beltline & semicircular wheel arches
    stations = [
        # (y, [(x_half, sill_or_arch_z), (belt_x, belt_z), (shoulder_x, top_z), (0, crown_z)])
        (-1.96, [(0.0, 0.26), (0.63, 0.28), (0.69, 0.48), (0.66, 0.64), (0.0, 0.67)]),
        (-1.84, [(0.0, 0.22), (0.73, 0.24), (0.80, 0.54), (0.76, 0.72), (0.0, 0.75)]),
        (-1.60, [(0.0, 0.21), (0.77, 0.23), (0.84, 0.62), (0.79, 0.79), (0.0, 0.82)]),
        # Front semicircular wheel arch (beltline x=0.83 remains unbroken above wheel!)
        (-1.54, [(0.0, 0.21), (in_x, 0.22), (0.83, 0.64), (0.80, 0.81), (0.0, 0.84)]),
        (-1.45, [(0.0, 0.21), (in_x, 0.52), (0.83, 0.67), (0.81, 0.83), (0.0, 0.86)]),
        (-1.22, [(0.0, 0.21), (in_x, 0.62), (0.83, 0.68), (0.81, 0.86), (0.0, 0.89)]),
        (-0.99, [(0.0, 0.21), (in_x, 0.52), (0.83, 0.69), (0.81, 0.88), (0.0, 0.90)]),
        (-0.90, [(0.0, 0.21), (in_x, 0.22), (0.83, 0.69), (0.81, 0.89), (0.0, 0.91)]),
        # Mid cabin doors
        (-0.78, [(0.0, 0.20), (0.79, 0.21), (0.84, 0.69), (0.81, 0.90), (0.0, 0.92)]),
        (0.00,  [(0.0, 0.20), (0.79, 0.21), (0.84, 0.69), (0.81, 0.91), (0.0, 0.92)]),
        (0.80,  [(0.0, 0.20), (0.79, 0.21), (0.84, 0.69), (0.80, 0.92), (0.0, 0.93)]),
        # Rear semicircular wheel arch
        (0.92,  [(0.0, 0.21), (in_x, 0.22), (0.83, 0.69), (0.80, 0.92), (0.0, 0.93)]),
        (1.01,  [(0.0, 0.21), (in_x, 0.52), (0.83, 0.69), (0.80, 0.92), (0.0, 0.93)]),
        (1.24,  [(0.0, 0.21), (in_x, 0.62), (0.83, 0.69), (0.80, 0.92), (0.0, 0.93)]),
        (1.47,  [(0.0, 0.21), (in_x, 0.52), (0.83, 0.68), (0.80, 0.92), (0.0, 0.93)]),
        (1.56,  [(0.0, 0.21), (in_x, 0.22), (0.82, 0.67), (0.79, 0.91), (0.0, 0.92)]),
        # Short urban sedan trunk deck
        (1.66,  [(0.0, 0.22), (0.75, 0.23), (0.82, 0.64), (0.78, 0.91), (0.0, 0.92)]),
        (1.88,  [(0.0, 0.24), (0.71, 0.26), (0.77, 0.58), (0.72, 0.88), (0.0, 0.89)]),
        (1.96,  [(0.0, 0.28), (0.62, 0.30), (0.69, 0.54), (0.65, 0.83), (0.0, 0.84)]),
    ]
    b.add_symmetric_loft(stations, body_mat)

    # 2. Inner wheelhouse dark pockets
    _add_wheel_arch_liners(b, half_track, front_y, wheel_r, wheel_w)
    _add_wheel_arch_liners(b, half_track, rear_y, wheel_r, wheel_w)

    # 3. Sloped sedan greenhouse core (zero vertical front/rear glass walls!)
    glass_stations = [
        (-0.90, [(0.0, 0.88), (0.76, 0.88), (0.75, 0.91), (0.0, 0.92)]),
        (-0.44, [(0.0, 0.88), (0.75, 0.88), (0.64, 1.43), (0.0, 1.45)]),
        (0.70,  [(0.0, 0.89), (0.74, 0.89), (0.64, 1.42), (0.0, 1.44)]),
        (1.32,  [(0.0, 0.88), (0.72, 0.88), (0.70, 0.92), (0.0, 0.93)]),
    ]
    b.add_symmetric_loft(glass_stations, glass_mat)

    # 4. Sculpted yellow roof cap + matching sloped A/B/C pillars
    roof_stations = [
        (-0.46, [(0.0, 1.41), (0.65, 1.41), (0.62, 1.46), (0.0, 1.48)]),
        (0.14,  [(0.0, 1.42), (0.65, 1.42), (0.62, 1.47), (0.0, 1.49)]),
        (0.72,  [(0.0, 1.40), (0.64, 1.40), (0.61, 1.45), (0.0, 1.47)]),
    ]
    b.add_symmetric_loft(roof_stations, body_mat)

    for side in (-1.0, 1.0):
        # Sloped A-pillar matching windshield slope
        b.add_tube((side * 0.755, -0.89, 0.89), (side * 0.645, -0.44, 1.43), 0.036, 0.032, 6, trim_mat)
        # B-pillar
        b.add_box((side * 0.735, 0.12, 1.16), (0.04, 0.09, 0.54), trim_mat, rot_deg=(0.0, side * 12.0, 0.0))
        # Sloped C-pillar painted yellow matching rear window slope
        b.add_tube((side * 0.725, 1.30, 0.91), (side * 0.645, 0.70, 1.42), 0.052, 0.044, 6, body_mat)
        # Side mirrors
        b.add_box((side * 0.82, -0.76, 0.96), (0.06, 0.05, 0.04), trim_mat)
        b.add_box((side * 0.87, -0.74, 0.98), (0.10, 0.11, 0.085), body_mat, bevel=0.015)

    # 5. Taxi Roof Sign (cabezote iluminado TAXI)
    b.add_box((0.0, -0.10, 1.485), (0.34, 0.13, 0.025), trim_mat, bevel=0.005)
    b.add_box((0.0, -0.10, 1.535), (0.29, 0.11, 0.085), "Emissive_fff2c2", bevel=0.018)

    # 6. Proud Front Bumper, Grille, Headlights & Turn Signals (-Y = glTF +Z)
    b.add_box((0.0, -1.96, 0.30), (1.36, 0.10, 0.13), trim_mat, bevel=0.015)
    b.add_box((0.0, -1.965, 0.51), (0.76, 0.06, 0.14), trim_mat, bevel=0.012)
    b.add_box((0.0, -1.985, 0.56), (0.72, 0.03, 0.025), "Metal_b8bfc7")
    for side in (-1.0, 1.0):
        b.add_box((side * 0.54, -1.935, 0.57), (0.25, 0.09, 0.10), "Emissive_fff2c8", bevel=0.015, rot_deg=(0, 0, -side * 12.0))
        b.add_box((side * 0.68, -1.89, 0.56), (0.07, 0.09, 0.07), "Emissive_f59e0b", bevel=0.01, rot_deg=(0, 0, -side * 18.0))

    # 7. Proud Rear Bumper, Taillights & Generic Colombian Public Plate (+Y = glTF -Z)
    b.add_box((0.0, 1.96, 0.33), (1.38, 0.09, 0.14), trim_mat, bevel=0.015)
    for side in (-1.0, 1.0):
        b.add_box((side * 0.55, 1.935, 0.72), (0.24, 0.09, 0.11), "Emissive_d92626", bevel=0.014, rot_deg=(0, 0, side * 10.0))
        b.add_box((side * 0.62, 1.925, 0.79), (0.09, 0.08, 0.045), "Emissive_f59e0b", bevel=0.008)
    # Generic yellow plates (front & rear, zero real text)
    b.add_box((0.0, -1.995, 0.40), (0.32, 0.02, 0.11), "Paint_eab308", bevel=0.004)
    b.add_box((0.0, 1.975, 0.56), (0.32, 0.02, 0.11), "Paint_eab308", bevel=0.004)

    chassis = b.finalize_object("chassis_body", collection, length, 1.58, sharp_angle_deg=36.0)
    chassis.parent = root

    # 8. Separated Steer & Wheel Nodes (local wheel origin = center of rotation around +X)
    steer_fl = make_empty_node("steer_fl", collection, (half_track, front_y, wheel_r), parent=root)
    steer_fr = make_empty_node("steer_fr", collection, (-half_track, front_y, wheel_r), parent=root)
    _create_wheel("wheel_fl", (0.0, 0.0, 0.0), wheel_r, wheel_w, collection, materials, parent=steer_fl, spokes=5)
    _create_wheel("wheel_fr", (0.0, 0.0, 0.0), wheel_r, wheel_w, collection, materials, parent=steer_fr, spokes=5)
    _create_wheel("wheel_rl", (half_track, rear_y, wheel_r), wheel_r, wheel_w, collection, materials, parent=root, spokes=5)
    _create_wheel("wheel_rr", (-half_track, rear_y, wheel_r), wheel_r, wheel_w, collection, materials, parent=root, spokes=5)

    dims_bl = _ground_root_to_zero(root)
    tris, verts = count_hierarchy_triangles(root)
    return VehicleBuildResult(
        slug=slug,
        display_name="Taxi amarillo urbano",
        category="public_taxi",
        root=root,
        wheel_radius_front=wheel_r,
        wheel_radius_rear=wheel_r,
        dimensions_blender=dims_bl,
        dimensions_gltf=(dims_bl[0], dims_bl[2], dims_bl[1]),
        triangle_count=tris,
        vertex_count=verts,
        animation_hierarchy={
            "root": "taxi_urbano_root",
            "chassis": "chassis_body",
            "steeringNodes": ["steer_fl", "steer_fr"],
            "wheelNodes": ["wheel_fl", "wheel_fr", "wheel_rl", "wheel_rr"],
            "wheelSpinAxis": "+X",
            "steeringAxis": "+Y",
        },
        notes="Referente proporcional sedán compacto colombiano (~3.96m), aviso TAXI y franja ajedrezada sutil.",
    )


def build_buseta_urbana(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> VehicleBuildResult:
    """Colombian urban public buseta (~7.40m x 2.32m body x 2.94m), NPR/NQR class, -X doors & dually rear."""
    slug = "buseta-urbana"
    root = make_empty_node("buseta_urbana_root", collection)
    root["vehicleId"] = slug
    root["forwardAxis"] = "+Z"
    root["pivot"] = "ground_center"

    b = VehicleMeshBuilder(materials)
    body_mat = "CarPaint_f0f3f6"
    glass_mat = "Glass_1d2833"
    trim_mat = "Rubber_23252a"
    pod_mat = "Paint_dce1e6"

    length = 7.40
    half_w = 1.16
    wheel_r = 0.44
    front_w = 0.25
    rear_w = 0.42
    front_track = 0.98
    rear_track = 0.91
    front_y = -2.05
    rear_y = 1.95
    in_x = 0.72
    arch_z = 0.96

    # 1. Lower buseta body shell (ground skirt -> window sill z=1.32) with semicircular wheel arches
    lower_stations = [
        (-3.70, [(0.0, 0.34), (1.02, 0.36), (1.12, 0.96), (1.13, 1.24), (0.0, 1.26)]),
        (-3.50, [(0.0, 0.30), (1.12, 0.32), (1.16, 1.00), (1.16, 1.30), (0.0, 1.32)]),
        (-2.64, [(0.0, 0.28), (1.13, 0.30), (1.16, 1.02), (1.16, 1.32), (0.0, 1.32)]),
        # Front wheel arch (beltline x=1.16 at z=1.02..1.32 remains unbroken above tire!)
        (-2.54, [(0.0, 0.28), (in_x, 0.30), (1.16, 1.02), (1.16, 1.32), (0.0, 1.32)]),
        (-2.40, [(0.0, 0.28), (in_x, 0.62), (1.16, 1.02), (1.16, 1.32), (0.0, 1.32)]),
        (-2.05, [(0.0, 0.28), (in_x, 0.93), (1.16, 1.02), (1.16, 1.32), (0.0, 1.32)]),
        (-1.70, [(0.0, 0.28), (in_x, 0.62), (1.16, 1.02), (1.16, 1.32), (0.0, 1.32)]),
        (-1.56, [(0.0, 0.28), (in_x, 0.30), (1.16, 1.02), (1.16, 1.32), (0.0, 1.32)]),
        # Mid passenger bay
        (-1.44, [(0.0, 0.28), (1.13, 0.30), (1.16, 1.02), (1.16, 1.32), (0.0, 1.32)]),
        (1.34,  [(0.0, 0.28), (1.13, 0.30), (1.16, 1.02), (1.16, 1.32), (0.0, 1.32)]),
        # Rear wheel arch (dually clearance, upper body unbroken at x=1.16!)
        (1.46,  [(0.0, 0.28), (0.62, 0.30), (1.16, 1.02), (1.16, 1.32), (0.0, 1.32)]),
        (1.60,  [(0.0, 0.28), (0.62, 0.62), (1.16, 1.02), (1.16, 1.32), (0.0, 1.32)]),
        (1.95,  [(0.0, 0.28), (0.62, 0.93), (1.16, 1.02), (1.16, 1.32), (0.0, 1.32)]),
        (2.30,  [(0.0, 0.28), (0.62, 0.62), (1.16, 1.02), (1.16, 1.32), (0.0, 1.32)]),
        (2.44,  [(0.0, 0.28), (0.62, 0.30), (1.16, 1.02), (1.16, 1.32), (0.0, 1.32)]),
        # Rear overhang
        (2.56,  [(0.0, 0.30), (1.13, 0.32), (1.16, 1.02), (1.16, 1.34), (0.0, 1.34)]),
        (3.52,  [(0.0, 0.34), (1.10, 0.36), (1.15, 1.02), (1.15, 1.36), (0.0, 1.36)]),
        (3.70,  [(0.0, 0.38), (1.02, 0.40), (1.09, 1.02), (1.09, 1.36), (0.0, 1.36)]),
    ]
    b.add_symmetric_loft(lower_stations, body_mat)

    _add_wheel_arch_liners(b, front_track, front_y, wheel_r, front_w)
    _add_wheel_arch_liners(b, rear_track, rear_y, wheel_r, rear_w)

    # 2. Recessed continuous window glazing core (z=1.30..2.42)
    win_stations = [
        (-3.52, [(0.0, 1.24), (1.09, 1.24), (1.03, 2.38), (0.0, 2.40)]),
        (-3.20, [(0.0, 1.30), (1.12, 1.30), (1.08, 2.40), (0.0, 2.42)]),
        (3.40,  [(0.0, 1.32), (1.12, 1.32), (1.08, 2.40), (0.0, 2.42)]),
        (3.64,  [(0.0, 1.32), (1.07, 1.32), (1.04, 2.38), (0.0, 2.40)]),
    ]
    b.add_symmetric_loft(win_stations, glass_mat)

    # 3. Roof crown & upper fiberglass header (z=2.40..2.76)
    roof_stations = [
        (-3.60, [(0.0, 2.38), (1.06, 2.38), (1.00, 2.66), (0.0, 2.71)]),
        (-3.20, [(0.0, 2.40), (1.14, 2.40), (1.08, 2.70), (0.0, 2.76)]),
        (3.35,  [(0.0, 2.40), (1.14, 2.40), (1.08, 2.70), (0.0, 2.76)]),
        (3.68,  [(0.0, 2.38), (1.06, 2.38), (1.00, 2.66), (0.0, 2.70)]),
    ]
    b.add_symmetric_loft(roof_stations, body_mat)

    # 4. Corner A-pillars, rear corner pillars & window mullions (prouder than glass core)
    for side in (-1.0, 1.0):
        # Front A-pillar
        b.add_tube((side * 1.13, -3.50, 1.25), (side * 1.08, -3.22, 2.44), 0.055, 0.05, 6, trim_mat)
        # Rear corner pillar (painted)
        b.add_box((side * 1.09, 3.55, 1.88), (0.14, 0.24, 1.12), body_mat)
        # Upper window slider bar & lower rubber sill trim along sides
        b.add_box((side * 1.135, 0.15, 2.12), (0.03, 6.20, 0.045), trim_mat)
        b.add_box((side * 1.14, 0.15, 1.31), (0.03, 6.40, 0.045), trim_mat)

    # Left side (+X): 5 evenly spaced passenger bay mullions
    for my in (-2.25, -1.05, 0.15, 1.35, 2.55):
        b.add_box((1.135, my, 1.86), (0.04, 0.075, 1.12), trim_mat)

    # Right side (-X sidewalk side): boarding doors + passenger windows
    # Front boarding bi-fold door ahead of front axle (y in [-3.30, -2.52], z=0.38..2.38)
    b.add_box((-1.155, -2.91, 1.38), (0.04, 0.80, 2.00), trim_mat)
    for dy_off in (-0.19, 0.19):
        b.add_box((-1.168, -2.91 + dy_off, 1.38), (0.025, 0.34, 1.88), pod_mat)
        b.add_box((-1.174, -2.91 + dy_off, 1.68), (0.025, 0.26, 1.06), glass_mat)
        b.add_box((-1.174, -2.91 + dy_off, 0.80), (0.025, 0.26, 0.42), glass_mat)

    # Rear exit door behind rear axle (y in [2.46, 3.22], z=0.44..2.38)
    b.add_box((-1.155, 2.84, 1.41), (0.04, 0.76, 1.94), trim_mat)
    for dy_off in (-0.18, 0.18):
        b.add_box((-1.168, 2.84 + dy_off, 1.41), (0.025, 0.32, 1.82), pod_mat)
        b.add_box((-1.174, 2.84 + dy_off, 1.68), (0.025, 0.24, 1.04), glass_mat)

    # Passenger window mullions on -X between front and rear doors
    for my in (-1.45, -0.30, 0.85, 2.00):
        b.add_box((-1.135, my, 1.86), (0.04, 0.075, 1.12), trim_mat)

    # 5. Roof Hatches, Compact AC Unit & Clearance Marker Lights
    b.add_box((0.0, -1.75, 2.79), (0.76, 0.72, 0.08), pod_mat, bevel=0.015)
    b.add_box((0.0, 1.95, 2.79), (0.76, 0.72, 0.08), pod_mat, bevel=0.015)
    # Compact central rooftop climate pod (raises total height to ~2.94m)
    b.add_box((0.0, 0.10, 2.84), (1.34, 1.88, 0.20), pod_mat, bevel=0.04)
    b.add_box((0.0, 0.10, 2.84), (1.36, 1.10, 0.10), "Metal_5d646d")

    # 6. Front Face: Windshield Visor, Amber LED Route Display, Bumper, Grille, Headlights, Tall Bus Mirrors
    # Dark LED destination housing + glowing amber LED bar (brand-free)
    b.add_box((0.0, -3.57, 2.53), (1.28, 0.10, 0.22), trim_mat)
    b.add_box((0.0, -3.61, 2.53), (1.10, 0.03, 0.14), "Emissive_ffae1a")
    # Windshield center divider & wipers
    b.add_box((0.0, -3.45, 1.84), (0.045, 0.12, 1.10), trim_mat, rot_deg=(-11.0, 0, 0))
    for wx in (-0.42, 0.42):
        b.add_box((wx, -3.55, 1.38), (0.48, 0.03, 0.025), "Metal_262a30", rot_deg=(0, 16.0, 0))
    # Front bumper & grille slats
    b.add_box((0.0, -3.68, 0.44), (2.22, 0.14, 0.24), trim_mat, bevel=0.025)
    b.add_box((0.0, -3.685, 0.88), (1.36, 0.06, 0.22), trim_mat)
    # Headlights, amber turn signals & roof clearance lights
    for side in (-1.0, 1.0):
        b.add_box((side * 0.86, -3.705, 0.82), (0.28, 0.08, 0.15), "Emissive_fff2c8")
        b.add_box((side * 1.02, -3.685, 0.82), (0.09, 0.08, 0.15), "Emissive_f59e0b")
        b.add_box((side * 0.94, -3.56, 2.66), (0.10, 0.05, 0.05), "Emissive_f59e0b")
        # High bus mirrors on tubular brackets
        b.add_tube((side * 1.10, -3.38, 2.08), (side * 1.22, -3.64, 2.06), 0.018, 0.018, 6, "Metal_262a30")
        b.add_tube((side * 1.12, -3.38, 1.78), (side * 1.22, -3.64, 1.82), 0.018, 0.018, 6, "Metal_262a30")
        b.add_box((side * 1.21, -3.65, 1.94), (0.06, 0.11, 0.30), trim_mat, bevel=0.012)
        b.add_box((side * 1.21, -3.60, 1.94), (0.05, 0.02, 0.26), "Glass_293542")

    # 7. Rear Face: Bumper, Louvers, Taillights, Rear Window Frame, Plate (+Y = glTF -Z)
    b.add_box((0.0, 3.68, 0.48), (2.22, 0.14, 0.24), trim_mat, bevel=0.025)
    b.add_box((0.0, 3.69, 0.94), (1.30, 0.04, 0.30), "Metal_262a30")
    b.add_box((0.0, 3.68, 1.88), (1.56, 0.08, 0.72), glass_mat)
    b.add_box((0.0, 3.70, 0.68), (0.36, 0.02, 0.14), "Paint_eab308")
    b.add_box((0.0, -3.72, 0.44), (0.36, 0.02, 0.14), "Paint_eab308")
    for side in (-1.0, 1.0):
        b.add_box((side * 0.96, 3.67, 0.94), (0.14, 0.07, 0.28), "Emissive_d92626")
        b.add_box((side * 0.96, 3.67, 1.14), (0.14, 0.07, 0.10), "Emissive_f59e0b")
        b.add_box((side * 0.94, 3.62, 2.66), (0.10, 0.05, 0.05), "Emissive_d92626")

    chassis = b.finalize_object("chassis_body", root.users_collection[0], length, 2.94, sharp_angle_deg=36.0)
    chassis.parent = root

    # 8. Steerable single front wheels + dually rear wheels
    steer_fl = make_empty_node("steer_fl", collection, (front_track, front_y, wheel_r), parent=root)
    steer_fr = make_empty_node("steer_fr", collection, (-front_track, front_y, wheel_r), parent=root)
    _create_wheel("wheel_fl", (0.0, 0.0, 0.0), wheel_r, front_w, collection, materials, parent=steer_fl, dually=False)
    _create_wheel("wheel_fr", (0.0, 0.0, 0.0), wheel_r, front_w, collection, materials, parent=steer_fr, dually=False)
    _create_wheel("wheel_rl", (rear_track, rear_y, wheel_r), wheel_r, rear_w, collection, materials, parent=root, dually=True)
    _create_wheel("wheel_rr", (-rear_track, rear_y, wheel_r), wheel_r, rear_w, collection, materials, parent=root, dually=True)

    dims_bl = _ground_root_to_zero(root)
    tris, verts = count_hierarchy_triangles(root)
    return VehicleBuildResult(
        slug=slug,
        display_name="Buseta de transporte público",
        category="public_buseta",
        root=root,
        wheel_radius_front=wheel_r,
        wheel_radius_rear=wheel_r,
        dimensions_blender=dims_bl,
        dimensions_gltf=(dims_bl[0], dims_bl[2], dims_bl[1]),
        triangle_count=tris,
        vertex_count=verts,
        animation_hierarchy={
            "root": "buseta_urbana_root",
            "chassis": "chassis_body",
            "steeringNodes": ["steer_fl", "steer_fr"],
            "wheelNodes": ["wheel_fl", "wheel_fr", "wheel_rl", "wheel_rr"],
            "wheelSpinAxis": "+X",
            "steeringAxis": "+Y",
        },
        notes="Referente proporcional chasis NPR/NQR carrozado (~7.40m), puertas costado derecho (-X), rueda trasera doble y rutero LED ámbar.",
    )


def build_compacto_urbano(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> VehicleBuildResult:
    """Private 5-door urban hatchback (~4.08m x 1.74m body x 1.50m)."""
    slug = "compacto-urbano"
    root = make_empty_node("compacto_urbano_root", collection)
    root["vehicleId"] = slug
    root["forwardAxis"] = "+Z"
    root["pivot"] = "ground_center"

    b = VehicleMeshBuilder(materials)
    body_mat = "CarPaint_315b80"
    glass_mat = "Glass_1d2833"
    trim_mat = "Rubber_23252a"

    length = 4.08
    wheel_r = 0.31
    wheel_w = 0.20
    half_track = 0.77
    front_y = -1.26
    rear_y = 1.28
    in_x = 0.67

    # 1. Modern 5-door hatchback lower chassis with continuous beltline & semicircular wheel arches
    stations = [
        (-2.02, [(0.0, 0.24), (0.64, 0.26), (0.71, 0.46), (0.68, 0.65), (0.0, 0.68)]),
        (-1.88, [(0.0, 0.21), (0.74, 0.22), (0.81, 0.54), (0.78, 0.74), (0.0, 0.77)]),
        (-1.66, [(0.0, 0.20), (0.79, 0.22), (0.86, 0.64), (0.83, 0.81), (0.0, 0.84)]),
        # Front semicircular wheel arch (beltline x=0.86 remains unbroken!)
        (-1.60, [(0.0, 0.20), (in_x, 0.21), (0.86, 0.66), (0.84, 0.83), (0.0, 0.86)]),
        (-1.50, [(0.0, 0.20), (in_x, 0.56), (0.86, 0.68), (0.84, 0.85), (0.0, 0.88)]),
        (-1.26, [(0.0, 0.20), (in_x, 0.66), (0.86, 0.70), (0.84, 0.87), (0.0, 0.89)]),
        (-1.02, [(0.0, 0.20), (in_x, 0.56), (0.86, 0.71), (0.84, 0.89), (0.0, 0.91)]),
        (-0.92, [(0.0, 0.20), (in_x, 0.21), (0.86, 0.71), (0.84, 0.90), (0.0, 0.92)]),
        # Side doors
        (-0.80, [(0.0, 0.19), (0.82, 0.21), (0.87, 0.71), (0.84, 0.91), (0.0, 0.93)]),
        (0.05,  [(0.0, 0.19), (0.82, 0.21), (0.87, 0.72), (0.84, 0.92), (0.0, 0.94)]),
        (0.84,  [(0.0, 0.19), (0.82, 0.21), (0.87, 0.73), (0.83, 0.94), (0.0, 0.95)]),
        # Rear semicircular wheel arch
        (0.94,  [(0.0, 0.20), (in_x, 0.21), (0.86, 0.73), (0.83, 0.94), (0.0, 0.95)]),
        (1.04,  [(0.0, 0.20), (in_x, 0.56), (0.86, 0.73), (0.83, 0.95), (0.0, 0.96)]),
        (1.28,  [(0.0, 0.20), (in_x, 0.66), (0.86, 0.73), (0.83, 0.95), (0.0, 0.96)]),
        (1.52,  [(0.0, 0.20), (in_x, 0.56), (0.85, 0.73), (0.83, 0.95), (0.0, 0.96)]),
        (1.62,  [(0.0, 0.20), (in_x, 0.21), (0.84, 0.72), (0.82, 0.95), (0.0, 0.96)]),
        # Short hatchback rear hatch apron
        (1.72,  [(0.0, 0.21), (0.78, 0.23), (0.83, 0.68), (0.80, 0.95), (0.0, 0.96)]),
        (1.94,  [(0.0, 0.24), (0.71, 0.26), (0.77, 0.60), (0.73, 0.92), (0.0, 0.93)]),
        (2.02,  [(0.0, 0.28), (0.63, 0.30), (0.69, 0.56), (0.66, 0.88), (0.0, 0.89)]),
    ]
    b.add_symmetric_loft(stations, body_mat)

    _add_wheel_arch_liners(b, half_track, front_y, wheel_r, wheel_w)
    _add_wheel_arch_liners(b, half_track, rear_y, wheel_r, wheel_w)

    # 2. Sloped hatchback greenhouse glass core (zero vertical windshield/rear wall!)
    glass_stations = [
        (-0.92, [(0.0, 0.89), (0.78, 0.89), (0.77, 0.92), (0.0, 0.93)]),
        (-0.42, [(0.0, 0.89), (0.77, 0.89), (0.66, 1.44), (0.0, 1.46)]),
        (1.36,  [(0.0, 0.92), (0.75, 0.92), (0.64, 1.41), (0.0, 1.43)]),
        (1.90,  [(0.0, 0.90), (0.71, 0.90), (0.69, 0.95), (0.0, 0.96)]),
    ]
    b.add_symmetric_loft(glass_stations, glass_mat)

    # 3. Continuous hatchback roof cap + subtle rear hatch spoiler
    roof_stations = [
        (-0.44, [(0.0, 1.42), (0.67, 1.42), (0.64, 1.47), (0.0, 1.49)]),
        (0.45,  [(0.0, 1.43), (0.67, 1.43), (0.64, 1.48), (0.0, 1.50)]),
        (1.38,  [(0.0, 1.40), (0.65, 1.40), (0.62, 1.45), (0.0, 1.47)]),
        (1.56,  [(0.0, 1.35), (0.63, 1.35), (0.60, 1.40), (0.0, 1.42)]),
    ]
    b.add_symmetric_loft(roof_stations, body_mat)

    # Rear hatch spoiler & shark-fin antenna
    b.add_box((0.0, 1.68, 1.41), (1.16, 0.24, 0.055), body_mat, bevel=0.012, rot_deg=(8.0, 0, 0))
    b.add_box((0.0, 1.18, 1.50), (0.045, 0.14, 0.055), trim_mat, bevel=0.01, rot_deg=(12.0, 0, 0))

    # Pillars & body-colored mirrors matching exact sloped glass
    for side in (-1.0, 1.0):
        b.add_tube((side * 0.775, -0.91, 0.90), (side * 0.665, -0.42, 1.44), 0.036, 0.032, 6, trim_mat)
        b.add_box((side * 0.76, 0.14, 1.18), (0.04, 0.09, 0.54), trim_mat, rot_deg=(0.0, side * 11.0, 0.0))
        b.add_tube((side * 0.715, 1.88, 0.93), (side * 0.645, 1.36, 1.42), 0.062, 0.048, 6, body_mat)
        # Mirrors
        b.add_box((side * 0.85, -0.76, 0.98), (0.06, 0.05, 0.04), trim_mat)
        b.add_box((side * 0.90, -0.74, 1.00), (0.10, 0.11, 0.085), body_mat, bevel=0.015)

    # 4. Proud Front Grille, Metallic Accent Bar, Fog Recesses & Modern LED Headlights
    b.add_box((0.0, -2.02, 0.29), (1.36, 0.10, 0.12), trim_mat, bevel=0.015)
    b.add_box((0.0, -2.025, 0.51), (0.74, 0.06, 0.16), trim_mat, bevel=0.015)
    b.add_box((0.0, -2.045, 0.56), (0.70, 0.03, 0.025), "Metal_b8bfc7")
    for side in (-1.0, 1.0):
        b.add_box((side * 0.56, -1.995, 0.58), (0.28, 0.09, 0.085), "Emissive_f8fafc", bevel=0.015, rot_deg=(0, 0, -side * 14.0))
        b.add_box((side * 0.60, -1.99, 0.35), (0.14, 0.06, 0.08), trim_mat, bevel=0.01)

    # 5. Proud Rear Hatch Taillights, Wiper, Diffuser & White Private Plate
    b.add_box((0.0, 2.02, 0.30), (1.36, 0.10, 0.13), trim_mat, bevel=0.015)
    b.add_box((0.0, 1.88, 1.04), (0.26, 0.02, 0.02), trim_mat, rot_deg=(0, 12.0, 0))
    for side in (-1.0, 1.0):
        b.add_box((side * 0.54, 1.995, 0.80), (0.28, 0.09, 0.095), "Emissive_d92626", bevel=0.014, rot_deg=(0, 0, side * 12.0))
    b.add_box((0.0, -2.055, 0.39), (0.32, 0.02, 0.11), "Paint_e8ecf0", bevel=0.004)
    b.add_box((0.0, 2.04, 0.53), (0.32, 0.02, 0.11), "Paint_e8ecf0", bevel=0.004)

    chassis = b.finalize_object("chassis_body", root.users_collection[0], length, 1.50, sharp_angle_deg=36.0)
    chassis.parent = root

    steer_fl = make_empty_node("steer_fl", collection, (half_track, front_y, wheel_r), parent=root)
    steer_fr = make_empty_node("steer_fr", collection, (-half_track, front_y, wheel_r), parent=root)
    _create_wheel("wheel_fl", (0.0, 0.0, 0.0), wheel_r, wheel_w, collection, materials, parent=steer_fl, spokes=6)
    _create_wheel("wheel_fr", (0.0, 0.0, 0.0), wheel_r, wheel_w, collection, materials, parent=steer_fr, spokes=6)
    _create_wheel("wheel_rl", (half_track, rear_y, wheel_r), wheel_r, wheel_w, collection, materials, parent=root, spokes=6)
    _create_wheel("wheel_rr", (-half_track, rear_y, wheel_r), wheel_r, wheel_w, collection, materials, parent=root, spokes=6)

    dims_bl = _ground_root_to_zero(root)
    tris, verts = count_hierarchy_triangles(root)
    return VehicleBuildResult(
        slug=slug,
        display_name="Automóvil compacto particular",
        category="private_compact",
        root=root,
        wheel_radius_front=wheel_r,
        wheel_radius_rear=wheel_r,
        dimensions_blender=dims_bl,
        dimensions_gltf=(dims_bl[0], dims_bl[2], dims_bl[1]),
        triangle_count=tris,
        vertex_count=verts,
        animation_hierarchy={
            "root": "compacto_urbano_root",
            "chassis": "chassis_body",
            "steeringNodes": ["steer_fl", "steer_fr"],
            "wheelNodes": ["wheel_fl", "wheel_fr", "wheel_rl", "wheel_rr"],
            "wheelSpinAxis": "+X",
            "steeringAxis": "+Y",
        },
        notes="Referente proporcional hatchback 5 puertas segmento B (~4.08m), alerón trasero y pintura azul acero metálica.",
    )


def build_motocicleta_urbana(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> VehicleBuildResult:
    """Colombian 125-150cc street commuter motorcycle (~1.98m x 0.78m x 1.10m)."""
    slug = "motocicleta-urbana"
    root = make_empty_node("motocicleta_urbana_root", collection)
    root["vehicleId"] = slug
    root["forwardAxis"] = "+Z"
    root["pivot"] = "ground_center"

    wheel_r = 0.30
    front_y = -0.66
    rear_y = 0.64
    steer_y = -0.44
    steer_z = 0.84

    # 1. Chassis body (frame, tank, engine, seat, rear rack, -X chrome exhaust, rear fender/tail)
    b = VehicleMeshBuilder(materials)
    tank_mat = "CarPaint_b82323"
    frame_mat = "Metal_262a30"
    engine_mat = "Metal_5d646d"
    alu_mat = "Metal_8e959e"
    chrome_mat = "Metal_cfd6de"
    seat_mat = "Rubber_23252a"

    # Tubular cradle frame & steering head tube
    b.add_tube((0.0, -0.45, 0.78), (0.0, -0.42, 0.88), 0.036, 0.036, 10, frame_mat)
    b.add_tube((0.0, -0.42, 0.82), (0.0, 0.10, 0.72), 0.026, 0.024, 8, frame_mat)
    b.add_tube((0.0, -0.44, 0.78), (0.0, -0.26, 0.38), 0.024, 0.024, 8, frame_mat)
    b.add_tube((0.0, -0.26, 0.38), (0.0, 0.14, 0.35), 0.024, 0.024, 8, frame_mat)
    for side in (-1.0, 1.0):
        b.add_tube((side * 0.05, 0.10, 0.70), (side * 0.08, 0.64, 0.73), 0.018, 0.016, 6, frame_mat)
        b.add_tube((side * 0.07, 0.14, 0.35), (side * 0.09, 0.64, 0.30), 0.020, 0.018, 6, frame_mat)
        # Rear coil-over shock absorbers
        b.add_tube((side * 0.105, 0.42, 0.69), (side * 0.105, 0.61, 0.34), 0.024, 0.022, 8, chrome_mat)
        b.add_tube((side * 0.105, 0.44, 0.66), (side * 0.105, 0.56, 0.44), 0.030, 0.030, 8, frame_mat)
        # Rider & passenger footpegs
        b.add_tube((side * 0.09, 0.02, 0.31), (side * 0.21, 0.02, 0.31), 0.016, 0.016, 6, seat_mat)
        b.add_tube((side * 0.10, 0.38, 0.38), (side * 0.19, 0.38, 0.38), 0.015, 0.015, 6, seat_mat)

    # Air-cooled single-cylinder engine block & crankcase
    b.add_box((0.0, -0.04, 0.41), (0.23, 0.26, 0.17), alu_mat, bevel=0.02)
    b.add_box((0.0, -0.10, 0.56), (0.16, 0.16, 0.18), engine_mat, bevel=0.015, rot_deg=(-12.0, 0, 0))
    for fz in (0.50, 0.535, 0.57, 0.605, 0.64):
        b.add_box((0.0, -0.10, fz), (0.185, 0.185, 0.012), engine_mat)

    # Sculpted crimson fuel tank (with side UV stripe!)
    tank_stations = [
        (-0.41, [(0.0, 0.74), (0.09, 0.74), (0.10, 0.84), (0.0, 0.87)]),
        (-0.28, [(0.0, 0.72), (0.16, 0.74), (0.15, 0.90), (0.0, 0.94)]),
        (-0.12, [(0.0, 0.72), (0.17, 0.75), (0.15, 0.91), (0.0, 0.94)]),
        (0.06,  [(0.0, 0.72), (0.12, 0.74), (0.11, 0.83), (0.0, 0.85)]),
    ]
    b.add_symmetric_loft(tank_stations, tank_mat)
    # Metallic fuel cap
    b.add_tube((0.0, -0.22, 0.935), (0.0, -0.22, 0.955), 0.036, 0.034, 10, chrome_mat)

    # Side battery/airbox covers
    for side in (-1.0, 1.0):
        b.add_box((side * 0.12, 0.22, 0.64), (0.045, 0.22, 0.15), tank_mat, bevel=0.015)

    # Stepped 2-up black commuter seat
    seat_stations = [
        (0.04, [(0.0, 0.73), (0.11, 0.73), (0.10, 0.79), (0.0, 0.81)]),
        (0.24, [(0.0, 0.70), (0.13, 0.70), (0.12, 0.77), (0.0, 0.79)]),
        (0.42, [(0.0, 0.72), (0.12, 0.72), (0.11, 0.80), (0.0, 0.82)]),
        (0.68, [(0.0, 0.74), (0.10, 0.74), (0.09, 0.81), (0.0, 0.83)]),
    ]
    b.add_symmetric_loft(seat_stations, seat_mat)

    # Iconic Colombian commuter rear tubular cargo rack ("parrilla")
    b.add_tube((-0.11, 0.64, 0.79), (-0.11, 0.96, 0.81), 0.014, 0.014, 6, frame_mat)
    b.add_tube((0.11, 0.64, 0.79), (0.11, 0.96, 0.81), 0.014, 0.014, 6, frame_mat)
    b.add_tube((-0.11, 0.96, 0.81), (0.11, 0.96, 0.81), 0.014, 0.014, 6, frame_mat)
    b.add_tube((-0.11, 0.82, 0.80), (0.11, 0.82, 0.80), 0.012, 0.012, 6, frame_mat)
    for side in (-1.0, 1.0):
        b.add_tube((side * 0.11, 0.66, 0.70), (side * 0.11, 0.88, 0.80), 0.012, 0.012, 6, frame_mat)

    # Right-side (-X) chrome exhaust pipe & upswept muffler
    b.add_tube((-0.07, -0.22, 0.50), (-0.14, -0.20, 0.25), 0.022, 0.022, 8, chrome_mat)
    b.add_tube((-0.14, -0.20, 0.25), (-0.15, 0.24, 0.26), 0.022, 0.024, 8, chrome_mat)
    b.add_tube((-0.15, 0.24, 0.26), (-0.16, 0.78, 0.37), 0.044, 0.048, 10, chrome_mat)
    b.add_box((-0.208, 0.50, 0.315), (0.014, 0.24, 0.036), frame_mat, bevel=0.004, rot_deg=(11.0, 0, 0))

    # Rear fender, stop light, turn signals & generic white motorcycle plate
    b.add_box((0.0, 0.84, 0.66), (0.16, 0.34, 0.05), seat_mat, bevel=0.012, rot_deg=(-28.0, 0, 0))
    b.add_box((0.0, 0.95, 0.71), (0.11, 0.06, 0.065), "Emissive_d92626", bevel=0.01)
    b.add_box((0.0, 0.98, 0.56), (0.16, 0.015, 0.09), "Paint_e8ecf0", bevel=0.003, rot_deg=(-18.0, 0, 0))
    for side in (-1.0, 1.0):
        b.add_box((side * 0.12, 0.92, 0.68), (0.045, 0.045, 0.04), "Emissive_f59e0b", bevel=0.008)

    chassis = b.finalize_object("chassis_body", root.users_collection[0], 1.98, 1.10, sharp_angle_deg=38.0)
    chassis.parent = root

    # 2. Steerable front assembly (`steer_front` vertical Y axis in glTF / Z axis in Blender)
    steer_front = make_empty_node("steer_front", collection, (0.0, steer_y, steer_z), parent=root)

    fb = VehicleMeshBuilder(materials)
    # Relative coordinates from steer_front (0, -0.44, 0.84) to front axle (0, -0.66, 0.30):
    rel_axle_y = front_y - steer_y  # -0.22
    rel_axle_z = wheel_r - steer_z  # -0.54

    # Upper & lower triple clamps
    fb.add_box((0.0, -0.02, 0.03), (0.21, 0.08, 0.03), frame_mat, bevel=0.008)
    fb.add_box((0.0, -0.05, -0.11), (0.21, 0.08, 0.03), frame_mat, bevel=0.008)

    # Twin telescopic fork tubes & lower black sliders descending diagonally to front axle
    for side in (-1.0, 1.0):
        fx = side * 0.085
        fb.add_tube((fx, -0.01, 0.05), (fx, rel_axle_y * 0.62, rel_axle_z * 0.55), 0.019, 0.019, 8, chrome_mat)
        fb.add_tube((fx, rel_axle_y * 0.58, rel_axle_z * 0.50), (fx, rel_axle_y, rel_axle_z), 0.026, 0.024, 8, frame_mat)

    # Crimson front fender hugging front tire
    fb.add_box((0.0, rel_axle_y - 0.03, rel_axle_z + wheel_r + 0.04), (0.125, 0.34, 0.04), tank_mat, bevel=0.012, rot_deg=(12.0, 0, 0))

    # Front headlamp & twin dial instruments
    fb.add_box((0.0, -0.14, -0.03), (0.16, 0.14, 0.15), frame_mat, bevel=0.035)
    fb.add_box((0.0, -0.20, -0.03), (0.13, 0.04, 0.11), "Emissive_fff2c8", bevel=0.02)
    fb.add_box((0.0, -0.10, 0.09), (0.13, 0.08, 0.06), frame_mat, bevel=0.015, rot_deg=(-25.0, 0, 0))
    for side in (-1.0, 1.0):
        fb.add_box((side * 0.13, -0.13, -0.03), (0.045, 0.045, 0.04), "Emissive_f59e0b", bevel=0.008)

    # Raised commuter handlebar, grips, levers & twin mirrors (total width 0.78m = +/-0.39m)
    fb.add_tube((-0.14, -0.01, 0.09), (0.14, -0.01, 0.09), 0.014, 0.014, 8, "Metal_b8bfc7")
    for side in (-1.0, 1.0):
        fb.add_tube((side * 0.14, -0.01, 0.09), (side * 0.34, 0.04, 0.13), 0.014, 0.013, 8, "Metal_b8bfc7")
        fb.add_tube((side * 0.24, 0.015, 0.11), (side * 0.35, 0.045, 0.132), 0.018, 0.018, 8, seat_mat)
        # Mirror stalks & mirror heads reaching +/-0.39m and Z = +1.10m world (rel +0.26m)
        fb.add_tube((side * 0.23, 0.01, 0.11), (side * 0.33, 0.02, 0.22), 0.008, 0.008, 6, frame_mat)
        fb.add_box((side * 0.345, 0.02, 0.235), (0.09, 0.03, 0.055), frame_mat, bevel=0.01)
        fb.add_box((side * 0.345, 0.032, 0.235), (0.078, 0.015, 0.044), "Glass_293542")

    fork_obj = fb.finalize_object("fork_handlebar", collection, 0.70, 0.90, sharp_angle_deg=38.0, project_uvs=False)
    fork_obj.parent = steer_front

    # Front wheel (child of steer_front, exact center at front axle)
    _create_wheel(
        "wheel_front",
        (0.0, rel_axle_y, rel_axle_z),
        wheel_r,
        0.10,
        collection,
        materials,
        parent=steer_front,
        segments=16,
        spokes=5,
        brake_disc=True,
    )

    # Rear wheel (child of root, exact center at rear axle)
    _create_wheel(
        "wheel_rear",
        (0.0, rear_y, wheel_r),
        wheel_r,
        0.12,
        collection,
        materials,
        parent=root,
        segments=16,
        spokes=5,
        brake_disc=False,
    )

    dims_bl = _ground_root_to_zero(root)
    tris, verts = count_hierarchy_triangles(root)
    return VehicleBuildResult(
        slug=slug,
        display_name="Motocicleta urbana",
        category="urban_motorcycle",
        root=root,
        wheel_radius_front=wheel_r,
        wheel_radius_rear=wheel_r,
        dimensions_blender=dims_bl,
        dimensions_gltf=(dims_bl[0], dims_bl[2], dims_bl[1]),
        triangle_count=tris,
        vertex_count=verts,
        animation_hierarchy={
            "root": "motocicleta_urbana_root",
            "chassis": "chassis_body",
            "steeringNodes": ["steer_front"],
            "forkNode": "fork_handlebar",
            "wheelNodes": ["wheel_front", "wheel_rear"],
            "wheelSpinAxis": "+X",
            "steeringAxis": "+Y",
        },
        notes="Referente proporcional motocicleta urbana 125-150cc (~1.98m), parrilla trasera, exosto en costado derecho (-X) y horquilla direccionable en steer_front.",
    )
