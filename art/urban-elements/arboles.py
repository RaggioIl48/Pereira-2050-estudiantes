"""Package 3: Pereira urban flowering and sidewalk trees (non-duplicative).

Distinct from `prop:tree:0..3`, `prop:tree_lite:0..2`, and `prop:palm:0..2` in `street-props.glb`:
- `arbol-guayacan-amarillo`: Iconic Pereira golden-yellow flowering guayacán (Handroanthus chrysanthus).
- `arbol-guayacan-rosado`: Iconic Pereira pink flowering ocobo / guayacán rosado (Tabebuia rosea).
- `arbol-urbano-alcorque`: Compact sidewalk street tree with precast concrete curb & slotted metal tree grate.
"""

from __future__ import annotations

import math
import random

import bpy
from mathutils import Vector

from geometry_utils import (
    UrbanAssetResult,
    UrbanMeshBuilder,
    count_hierarchy_triangles,
    measure_hierarchy_bounds,
)


def _build_flowering_guayacan(
    slug: str,
    display_name: str,
    seed: int,
    trunk_h: float,
    canopy_r: float,
    bark_mat: str,
    flower_mats: tuple[str, str, str],
    leaf_mats: tuple[str, str],
    notes: str,
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> UrbanAssetResult:
    rng = random.Random(seed)
    b = UrbanMeshBuilder(materials)

    # Organic root flare and curved main trunk (pedestrian clearance >= 2.4 m under canopy)
    # Start vertically from (0, 0, 0) -> (0, 0, 0.24) so the ground ring lies flat on Z = 0.0000 m.
    p0 = (0.0, 0.0, 0.0)
    p_base = (0.0, 0.0, 0.24)
    p1 = (rng.uniform(-0.08, 0.08), rng.uniform(-0.08, 0.08), trunk_h * 0.48)
    p2 = (rng.uniform(-0.14, 0.14), rng.uniform(-0.14, 0.14), trunk_h)
    b.add_curved_pipe([p0, p_base, p1, p2], 0.28, 0.16, 7, bark_mat, cap_ends=True, smooth=True)
    # Subtle root flare collar at Z = 0.000
    b.add_tube((0.0, 0.0, 0.0), (0.0, 0.0, 0.24), 0.34, 0.26, 7, bark_mat, smooth=True)

    n_limbs = 5
    phase = rng.uniform(0.0, math.tau)
    fork_v = Vector(p2)

    # Central crown summit clusters
    b.add_foliage_cluster(
        (fork_v.x, fork_v.y, trunk_h + canopy_r * 0.96),
        (canopy_r * 0.56, canopy_r * 0.52, canopy_r * 0.34),
        flower_mats[0],
        seed=seed + 1,
        subdiv=2,
        noise_amp=0.22,
        smooth=False,
    )
    b.add_foliage_cluster(
        (fork_v.x + 0.35, fork_v.y - 0.25, trunk_h + canopy_r * 0.78),
        (canopy_r * 0.44, canopy_r * 0.42, canopy_r * 0.28),
        flower_mats[2],
        seed=seed + 2,
        subdiv=2,
        noise_amp=0.20,
        smooth=False,
    )

    # Inner green leaf accent near main fork
    for k in range(3):
        ang = phase + math.tau * k / 3.0 + 0.35
        ix = fork_v.x + math.cos(ang) * (canopy_r * 0.30)
        iy = fork_v.y + math.sin(ang) * (canopy_r * 0.30)
        iz = trunk_h + canopy_r * 0.34
        b.add_foliage_cluster(
            (ix, iy, iz),
            (canopy_r * 0.32, canopy_r * 0.30, canopy_r * 0.22),
            leaf_mats[k % len(leaf_mats)],
            seed=seed + 10 + k,
            subdiv=1,
            noise_amp=0.18,
            smooth=False,
        )

    # Spreading limbs & layered flowering clusters
    for k in range(n_limbs):
        ang = phase + math.tau * k / n_limbs + rng.uniform(-0.16, 0.16)
        out = Vector((math.cos(ang), math.sin(ang), 0.0))
        side = Vector((-out.y, out.x, 0.0))
        elbow = fork_v + out * (canopy_r * 0.44) + Vector((0.0, 0.0, canopy_r * rng.uniform(0.28, 0.44)))
        tip = elbow + out * (canopy_r * 0.34) + side * rng.uniform(-0.32, 0.32) + Vector((0.0, 0.0, canopy_r * rng.uniform(0.16, 0.30)))
        b.add_curved_pipe(
            [(fork_v.x, fork_v.y, fork_v.z), (elbow.x, elbow.y, elbow.z), (tip.x, tip.y, tip.z)],
            0.12,
            0.045,
            5,
            bark_mat,
            cap_ends=True,
            smooth=True,
        )

        # Primary outer floral puff
        b.add_foliage_cluster(
            (tip.x, tip.y, tip.z + 0.10),
            (canopy_r * rng.uniform(0.42, 0.50), canopy_r * rng.uniform(0.40, 0.48), canopy_r * rng.uniform(0.25, 0.32)),
            flower_mats[k % len(flower_mats)],
            seed=seed + 30 + k,
            subdiv=2,
            noise_amp=0.22,
            smooth=False,
        )
        # Upper-mid layered floral puff
        mid = fork_v.lerp(tip, 0.58) + side * rng.uniform(-0.26, 0.26) + Vector((0.0, 0.0, canopy_r * 0.34))
        b.add_foliage_cluster(
            (mid.x, mid.y, mid.z),
            (canopy_r * 0.36, canopy_r * 0.34, canopy_r * 0.24),
            flower_mats[(k + 1) % len(flower_mats)],
            seed=seed + 50 + k,
            subdiv=2,
            noise_amp=0.20,
            smooth=False,
        )
        # Smaller secondary floral accent tucked along outer edge
        edge = tip + side * (0.45 * canopy_r) - Vector((0.0, 0.0, 0.08))
        b.add_foliage_cluster(
            (edge.x, edge.y, edge.z),
            (canopy_r * 0.26, canopy_r * 0.25, canopy_r * 0.19),
            flower_mats[(k + 2) % len(flower_mats)],
            seed=seed + 70 + k,
            subdiv=1,
            noise_amp=0.18,
            smooth=False,
        )

    root = b.finalize_object(slug, collection, sharp_angle_deg=45.0)
    mins, maxs = measure_hierarchy_bounds(root)
    tris, verts = count_hierarchy_triangles(root)
    size_blender = maxs - mins

    return UrbanAssetResult(
        slug=slug,
        display_name=display_name,
        package_id="arboles",
        category="arboles",
        root=root,
        pivot_type="ground_center",
        pivot_description="Base del tronco centrada en X/Z con apoyo en suelo Y=0.000m y gálibo peatonal >=2.4m.",
        dimensions_gltf=(round(size_blender.x, 4), round(size_blender.z, 4), round(size_blender.y, 4)),
        triangle_count=tris,
        vertex_count=verts,
        animatable_nodes=[],
        notes=notes,
    )


def build_arbol_guayacan_amarillo(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> UrbanAssetResult:
    return _build_flowering_guayacan(
        slug="arbol-guayacan-amarillo",
        display_name="Guayacán Amarillo (Pereira)",
        seed=3101,
        trunk_h=2.75,
        canopy_r=2.55,
        bark_mat="Bark_5c4b3c",
        flower_mats=("Flower_f0bc1c", "Flower_e0a412", "Flower_fad14b"),
        leaf_mats=("Leaf_3c5e31", "Leaf_2f552b"),
        notes="Especie emblemática pereirana (Handroanthus chrysanthus) con copa floral dorada y brotes verdes.",
        collection=collection,
        materials=materials,
    )


def build_arbol_guayacan_rosado(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> UrbanAssetResult:
    return _build_flowering_guayacan(
        slug="arbol-guayacan-rosado",
        display_name="Guayacán Rosado / Ocobo (Pereira)",
        seed=3207,
        trunk_h=2.90,
        canopy_r=2.75,
        bark_mat="Bark_5c4b3c",
        flower_mats=("Flower_de7c97", "Flower_c9617f", "Flower_f0a3b8"),
        leaf_mats=("Leaf_4e7d40", "Leaf_3c5e31"),
        notes="Ocobo / Guayacán rosado (Tabebuia rosea) de porte alto para avenidas y parques de Pereira.",
        collection=collection,
        materials=materials,
    )


def build_arbol_urbano_alcorque(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> UrbanAssetResult:
    slug = "arbol-urbano-alcorque"
    rng = random.Random(3319)
    b = UrbanMeshBuilder(materials)

    # Flush sidewalk precast concrete curb frame (1.24 x 1.24 x 0.045 m, min.z = 0.000)
    curb_s = 1.24
    curb_t = 0.12
    curb_h = 0.045
    half = curb_s * 0.5
    b.add_box((0.0, -half + curb_t * 0.5, curb_h * 0.5), (curb_s, curb_t, curb_h), "Concrete_9ea3a8")
    b.add_box((0.0, half - curb_t * 0.5, curb_h * 0.5), (curb_s, curb_t, curb_h), "Concrete_9ea3a8")
    b.add_box((-half + curb_t * 0.5, 0.0, curb_h * 0.5), (curb_t, curb_s - 2 * curb_t, curb_h), "Concrete_9ea3a8")
    b.add_box((half - curb_t * 0.5, 0.0, curb_h * 0.5), (curb_t, curb_s - 2 * curb_t, curb_h), "Concrete_9ea3a8")

    # Recessed soil bed & slotted metal tree grate bars
    b.add_box((0.0, 0.0, 0.015), (curb_s - 2 * curb_t, curb_s - 2 * curb_t, 0.03), "Bark_5c4b3c")
    for gy in (-0.40, -0.26, 0.26, 0.40):
        b.add_box((0.0, gy, 0.036), (curb_s - 2 * curb_t, 0.045, 0.014), "Metal_2a2f35")
    for gx in (-0.36, 0.36):
        b.add_box((gx, 0.0, 0.036), (0.05, curb_s - 2 * curb_t, 0.014), "Metal_2a2f35")

    # Straight sidewalk trunk (clear height >= 2.45 m for pedestrians)
    b.add_curved_pipe(
        [(0.0, 0.0, 0.03), (0.02, -0.02, 1.35), (0.0, 0.0, 2.55)],
        0.16,
        0.10,
        7,
        "Bark_6e6354",
        cap_ends=True,
        smooth=True,
    )

    fork = Vector((0.0, 0.0, 2.55))
    leaf_palette = ("Leaf_3c5e31", "Leaf_4e7d40", "Leaf_2f552b")
    # Crown center
    b.add_foliage_cluster(
        (0.0, 0.0, 4.35),
        (1.02, 0.98, 0.80),
        leaf_palette[1],
        seed=3320,
        subdiv=2,
        noise_amp=0.19,
        smooth=False,
    )
    for k in range(4):
        ang = math.tau * k / 4.0 + 0.4
        out = Vector((math.cos(ang), math.sin(ang), 0.0))
        tip = fork + out * 0.88 + Vector((0.0, 0.0, 0.90 + rng.uniform(-0.1, 0.14)))
        b.add_tube((fork.x, fork.y, fork.z), (tip.x, tip.y, tip.z), 0.075, 0.035, 5, "Bark_6e6354")
        b.add_foliage_cluster(
            (tip.x, tip.y, tip.z + 0.14),
            (0.92, 0.88, 0.68),
            leaf_palette[k % len(leaf_palette)],
            seed=3330 + k,
            subdiv=2,
            noise_amp=0.20,
            smooth=False,
        )
        upper = fork.lerp(tip, 0.55) + Vector((0.0, 0.0, 1.08))
        b.add_foliage_cluster(
            (upper.x, upper.y, upper.z),
            (0.76, 0.74, 0.62),
            leaf_palette[(k + 1) % len(leaf_palette)],
            seed=3340 + k,
            subdiv=2,
            noise_amp=0.18,
            smooth=False,
        )

    root = b.finalize_object(slug, collection, sharp_angle_deg=45.0)
    mins, maxs = measure_hierarchy_bounds(root)
    tris, verts = count_hierarchy_triangles(root)
    size_blender = maxs - mins

    return UrbanAssetResult(
        slug=slug,
        display_name="Árbol Urbano de Andén con Alcorque",
        package_id="arboles",
        category="arboles",
        root=root,
        pivot_type="ground_center",
        pivot_description="Alcorque rasante centrado en X/Z con Y=0.000m y copa compacta a partir de 2.45m.",
        dimensions_gltf=(round(size_blender.x, 4), round(size_blender.z, 4), round(size_blender.y, 4)),
        triangle_count=tris,
        vertex_count=verts,
        animatable_nodes=[],
        notes="Árbol de andén estrecho con alcorque de concreto y rejilla metálica antideslizante.",
    )


def build_package_arboles(
    collection: bpy.types.Collection,
    materials: dict[str, bpy.types.Material],
) -> list[UrbanAssetResult]:
    return [
        build_arbol_guayacan_amarillo(collection, materials),
        build_arbol_guayacan_rosado(collection, materials),
        build_arbol_urbano_alcorque(collection, materials),
    ]
