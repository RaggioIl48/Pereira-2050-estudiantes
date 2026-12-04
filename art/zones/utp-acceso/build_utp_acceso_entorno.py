"""Blender 5.2 builder for UTP Main Entrance & Plazoleta de Banderas environment kit.

Anchored in world space on terrain.bin, strictly outside Jardin Botanico (area_osm_r6794265)
and maintaining >= 0.85 m clearance from all vehicle carriageways.

Usage:
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python art/zones/utp-acceso/build_utp_acceso_entorno.py
"""

from __future__ import annotations

import json
import os
import sys

sys.dont_write_bytecode = True

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "..", ".."))
ARBOLEDA_ART_DIR = os.path.join(REPO_ROOT, "art", "zones", "parque-arboleda")
if ARBOLEDA_ART_DIR not in sys.path:
    sys.path.insert(0, ARBOLEDA_ART_DIR)

from geometry_utils import (  # noqa: E402
    ArboledaMeshBuilder,
    TerrainSampler,
    ensure_ccw,
    export_glb_and_blend,
    reset_metric_scene,
    world_xz_to_blender_xy,
)
from materials import ParqueArboledaMaterialSpec, SPEC_BY_NAME  # noqa: E402

for _spec in (
    ParqueArboledaMaterialSpec(
        "Paint_1f6e43", "Paint", "pintura",
        "Verde institucional UTP señalética y pórtico",
        "1f6e43", 0.56, 0.0,
    ),
    ParqueArboledaMaterialSpec(
        "Paint_1a3a6c", "Paint", "pintura",
        "Azul institucional UTP señalética de acceso",
        "1a3a6c", 0.56, 0.0,
    ),
    ParqueArboledaMaterialSpec(
        "Flag_f4c430", "Flag", "bandera",
        "Bandera amarilla Plazoleta de Banderas",
        "f4c430", 0.90, 0.0, double_sided=True,
    ),
    ParqueArboledaMaterialSpec(
        "Flag_d62828", "Flag", "bandera",
        "Bandera roja Plazoleta de Banderas",
        "d62828", 0.90, 0.0, double_sided=True,
    ),
    ParqueArboledaMaterialSpec(
        "Flag_1f6e43", "Flag", "bandera",
        "Bandera verde UTP Plazoleta de Banderas",
        "1f6e43", 0.90, 0.0, double_sided=True,
    ),
    ParqueArboledaMaterialSpec(
        "Leaf_3b6e3a", "Leaf", "vegetacion",
        "Cobertura vegetal jardineras Plazoleta de Banderas",
        "3b6e3a", 0.88, 0.0,
    ),
    ParqueArboledaMaterialSpec(
        "Concrete_e8e4dc", "Concrete", "concreto",
        "Concreto visto claro elementos de acceso UTP",
        "e8e4dc", 0.76, 0.0, "concrete_wall_008", 3.2, 1.0, 0.45,
    ),
):
    SPEC_BY_NAME.setdefault(_spec.name, _spec)

WORLD_PATH = os.path.join(REPO_ROOT, "public", "data", "pereira-ampliada", "world.json")
TERRAIN_PATH = os.path.join(REPO_ROOT, "public", "data", "pereira-ampliada", "terrain.bin")
OUT_GLB = os.path.join(REPO_ROOT, "public", "models", "zones", "utp-acceso", "utp-acceso-entorno.glb")
OUT_BLEND = os.path.join(SCRIPT_DIR, "blend", "utp-acceso-entorno.blend")
TEXTURES_ROOT = os.path.join(REPO_ROOT, "public", "textures")

# Anchor centered on Plazoleta de Banderas ground elevation
ANCHOR_XZ: tuple[float, float] = (730.4, 2101.9)


def main() -> None:
    with open(WORLD_PATH, "r", encoding="utf-8") as fh:
        world = json.load(fh)
    terrain = TerrainSampler(world, TERRAIN_PATH)
    anchor_y = terrain.height_at(*ANCHOR_XZ)

    def to_local(wx: float, wz: float, dy: float = 0.0) -> tuple[float, float, float]:
        wy = terrain.height_at(wx, wz) + dy - anchor_y
        bx, by = world_xz_to_blender_xy([(wx, wz)], ANCHOR_XZ)[0]
        return (bx, by, wy)

    collection = reset_metric_scene()
    b = ArboledaMeshBuilder()

    # 1. Plazoleta de Banderas paved terrace (centered around ANCHOR_XZ, 24 x 24 m diamond/square)
    plaza_world = [
        (716.0, 2101.9),
        (730.4, 2116.5),
        (744.8, 2101.9),
        (730.4, 2087.3),
    ]
    plaza_bl = ensure_ccw(world_xz_to_blender_xy(plaza_world, ANCHOR_XZ))
    plaza_min_y = min(terrain.height_at(x, z) for x, z in plaza_world) - anchor_y - 0.35
    b.add_polygon_prism(plaza_bl, plaza_min_y, 0.14, "Paving_a8a39a")

    # Central stepped podium & 3 flagpoles (Colombia, Pereira, UTP) at Plazoleta de Banderas
    b.add_box((0.0, 0.0, 0.34), (7.6, 7.6, 0.40), "Concrete_d8d4cc")
    b.add_box((0.0, 0.0, 0.62), (5.2, 5.2, 0.22), "Stone_4b4f54")
    for idx, (dx, dy, flag_mat) in enumerate([
        (-1.7, 0.0, "Flag_f4c430"),
        (0.0, 0.0, "Flag_1f6e43"),
        (1.7, 0.0, "Flag_d62828"),
    ]):
        h_pole = 9.2 if idx == 1 else 8.2
        b.add_cylinder((dx, dy, 0.72 + h_pole * 0.5), 0.07, 0.045, h_pole, 8, "Metal_24282c")
        b.add_box((dx + 0.95, dy, 0.72 + h_pole - 0.65), (1.8, 0.05, 1.05), flag_mat)

    # Low concrete benches / planters framing Plazoleta de Banderas
    for bx, by in ((-6.8, -4.5), (-6.8, 4.5), (6.8, -4.5), (6.8, 4.5)):
        b.add_box((bx, by, 0.38), (1.2, 3.6, 0.52), "Concrete_e8e4dc")
        b.add_box((bx, by, 0.72), (0.8, 3.0, 0.24), "Leaf_3b6e3a")

    # 2. Pedestrian spine walkway connecting Plazoleta de Banderas -> Edificio 1A -> Portería
    walkway_segments = [
        ((716.0, 2101.9), (682.0, 2096.0), 5.2),
        ((682.0, 2096.0), (664.0, 2070.0), 4.8),
        ((724.0, 2112.0), (708.0, 2138.0), 4.6),
    ]
    for p0, p1, w in walkway_segments:
        y0 = terrain.height_at(*p0) + 0.08 - anchor_y
        y1 = terrain.height_at(*p1) + 0.08 - anchor_y
        base_y = min(y0, y1) - 0.45
        b.add_ramp((p0[0], y0, p0[1]), (p1[0], y1, p1[1]), ANCHOR_XZ, w, "Sidewalk_c8c3b8", base_wy=base_y)

    # 3. Main Pedestrian Entrance Portico & Institutional "UTP" Signage Totem beside Portería (658..669, 2069..2076)
    portico_center = (660.5, 2070.5)
    px, py, pz = to_local(*portico_center, 0.0)
    # Modern steel & concrete canopy portal over the pedestrian approach beside Portería
    b.add_box((px, py - 3.6, pz + 2.4), (0.55, 0.55, 4.8), "Concrete_e8e4dc")
    b.add_box((px, py + 3.6, pz + 2.4), (0.55, 0.55, 4.8), "Concrete_e8e4dc")
    b.add_box((px, py, pz + 4.85), (3.4, 8.8, 0.55), "Metal_24282c", rot_deg=(0.0, 0.0, -24.0))
    # Institutional UTP green/navy fascia stripe on the entrance canopy
    b.add_box((px - 1.55, py, pz + 4.88), (0.28, 8.4, 0.48), "Paint_1f6e43", rot_deg=(0.0, 0.0, -24.0))
    b.add_box((px - 1.62, py, pz + 4.62), (0.22, 8.4, 0.16), "Paint_1a3a6c", rot_deg=(0.0, 0.0, -24.0))

    # Recognizable UTP Signage Totem at Carrera 27 entrance edge (654.0, 2076.5)
    tx, ty, tz = to_local(654.0, 2076.5, 0.0)
    b.add_box((tx, ty, tz + 0.30), (2.4, 1.4, 0.60), "Concrete_5f5c57", rot_deg=(0.0, 0.0, -24.0))
    b.add_box((tx, ty, tz + 2.25), (1.8, 0.65, 3.4), "Concrete_f0ece4", rot_deg=(0.0, 0.0, -24.0))
    b.add_box((tx - 0.12, ty + 0.18, tz + 2.55), (1.4, 0.36, 1.8), "Paint_1f6e43", rot_deg=(0.0, 0.0, -24.0))
    b.add_box((tx - 0.12, ty + 0.18, tz + 1.40), (1.4, 0.36, 0.45), "Paint_1a3a6c", rot_deg=(0.0, 0.0, -24.0))

    # 4. Low campus perimeter plinth & metal fence along Carrera 27 frontage (south of entrance)
    fence_posts = [(644.5, 2088.0), (639.0, 2098.0), (634.0, 2108.0)]
    for i in range(len(fence_posts) - 1):
        a, c = fence_posts[i], fence_posts[i + 1]
        pa = to_local(*a, 0.0)
        pc = to_local(*c, 0.0)
        mid = ((pa[0] + pc[0]) * 0.5, (pa[1] + pc[1]) * 0.5, (pa[2] + pc[2]) * 0.5)
        b.add_beam((pa[0], pa[1], pa[2] + 0.35), (pc[0], pc[1], pc[2] + 0.35), 0.32, 0.70, "Concrete_d8d4cc")
        b.add_beam((pa[0], pa[1], pa[2] + 1.55), (pc[0], pc[1], pc[2] + 1.55), 0.08, 0.08, "Metal_24282c")
        b.add_box((mid[0], mid[1], mid[2] + 1.15), (0.14, 0.14, 1.40), "Metal_24282c")

    obj = b.finalize_object("UTP Acceso Entorno | exterior", collection)
    stats = export_glb_and_blend(obj, OUT_GLB, OUT_BLEND, TEXTURES_ROOT, normalize_pivot=False)
    print(json.dumps({**stats, "anchorWorld": {"x": ANCHOR_XZ[0], "y": round(anchor_y, 3), "z": ANCHOR_XZ[1]}}, indent=2))


if __name__ == "__main__":
    main()
