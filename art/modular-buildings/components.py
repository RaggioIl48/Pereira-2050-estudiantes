"""Reusable lightweight modular architectural components for Pereira 2050.

All builders emit outward-facing geometry with world-space metre UVs through
`experiments/unity-catedral-urp/pipeline/meshkit.py` (`Builder` / `Frame`).
"""

from __future__ import annotations

import json
import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
MESHKIT_DIR = os.path.join(ROOT, "experiments", "unity-catedral-urp", "pipeline")
if MESHKIT_DIR not in sys.path:
    sys.path.insert(0, MESHKIT_DIR)
if HERE not in sys.path:
    sys.path.insert(0, HERE)

from meshkit import Builder, Frame, WORLD, Z  # noqa: E402
from material_library import configure_gltf_material  # noqa: E402


def apply_library_materials(obj: bpy.types.Object) -> list[bpy.types.Material]:
    """Ensure every material slot on `obj` uses configured Principled BSDF settings."""
    mats: list[bpy.types.Material] = []
    for idx, mat in enumerate(obj.data.materials):
        if mat is None:
            continue
        configured = configure_gltf_material(mat.name)
        obj.data.materials[idx] = configured
        mats.append(configured)
    return mats


def _frame_boxes(
    b: Builder,
    fr: Frame,
    a0: float,
    a1: float,
    c0: float,
    c1: float,
    mat_trim: str,
    w: float = 0.11,
    proj: float = 0.06,
) -> None:
    b.box(fr, a0 - w, a0, 0.0, proj, c0 - w, c1 + w, mat_trim, "ib")
    b.box(fr, a1, a1 + w, 0.0, proj, c0 - w, c1 + w, mat_trim, "ib")
    b.box(fr, a0, a1, 0.0, proj, c1, c1 + w, mat_trim, "ilr")
    b.box(fr, a0 - w - 0.07, a1 + w + 0.07, 0.0, proj + 0.09, c0 - 0.10, c0, mat_trim, "i")


def _mullions(
    b: Builder,
    fr: Frame,
    a0: float,
    a1: float,
    c0: float,
    c1: float,
    depth: float,
    mat_frame: str,
    vertical: int = 1,
    horizontal_h: float | None = None,
) -> None:
    o1 = -depth + 0.055
    for k in range(1, vertical + 1):
        u = a0 + (a1 - a0) * k / (vertical + 1)
        b.box(fr, u - 0.032, u + 0.032, -depth, o1, c0, c1, mat_frame, "itb")
    if horizontal_h is not None:
        b.box(fr, a0, a1, -depth, o1, horizontal_h - 0.032, horizontal_h + 0.032, mat_frame, "ilr")


def window_vertical(
    b: Builder,
    fr: Frame,
    u0: float,
    u1: float,
    h0: float,
    h1: float,
    mat_wall: str,
    mat_trim: str,
    mat_frame: str,
    mat_glass: str,
    *,
    width: float = 1.25,
    sill_h: float = 0.82,
    top_margin: float = 0.45,
    depth: float = 0.26,
    mullions_v: int = 1,
    transom_ratio: float = 0.68,
    shutters_mat: str | None = None,
    o: float = 0.0,
) -> None:
    """Traditional/republican recessed vertical window with sill, trim, mullions & optional shutters."""
    bw = u1 - u0
    cu = (u0 + u1) * 0.5
    w = min(width, max(0.7, bw - 0.8))
    c0 = h0 + sill_h
    c1 = min(h1 - top_margin, c0 + 1.68)
    a0, a1 = cu - w * 0.5, cu + w * 0.5
    b.rect_wall(fr, u0, u1, h0, h1, a0, a1, c0, c1, depth, mat_wall, mat_trim, mat_glass, o=o)
    _frame_boxes(b, fr, a0, a1, c0, c1, mat_trim, w=0.10, proj=0.055)
    _mullions(b, fr, a0, a1, c0, c1, depth, mat_frame, vertical=mullions_v, horizontal_h=c0 + (c1 - c0) * transom_ratio)
    # Decorative header lintel cap
    b.box(fr, a0 - 0.18, a1 + 0.18, 0.0, 0.13, c1 + 0.10, c1 + 0.21, mat_trim, "i")
    if shutters_mat and bw > w + 1.1:
        sw = min(0.48, (bw - w) * 0.36)
        b.box(fr, a0 - 0.12 - sw, a0 - 0.12, 0.0, 0.05, c0, c1, shutters_mat, "i")
        b.box(fr, a1 + 0.12, a1 + 0.12 + sw, 0.0, 0.05, c0, c1, shutters_mat, "i")


def window_horizontal(
    b: Builder,
    fr: Frame,
    u0: float,
    u1: float,
    h0: float,
    h1: float,
    mat_wall: str,
    mat_trim: str,
    mat_frame: str,
    mat_glass: str,
    *,
    margin_u: float = 0.18,
    sill_h: float = 0.88,
    top_margin: float = 0.44,
    depth: float = 0.34,
    mullions_v: int = 2,
    fins_mat: str | None = None,
    o: float = 0.0,
) -> None:
    """Modern wide horizontal ribbon window with continuous sill and optional brise-soleil fins."""
    a0 = u0 + margin_u
    a1 = u1 - margin_u
    c0 = h0 + sill_h
    c1 = h1 - top_margin
    b.rect_wall(fr, u0, u1, h0, h1, a0, a1, c0, c1, depth, mat_wall, mat_trim, mat_glass, o=o)
    _mullions(b, fr, a0, a1, c0, c1, depth, mat_frame, vertical=mullions_v, horizontal_h=None)
    # Continuous sill ledge
    b.box(fr, a0 - 0.04, a1 + 0.04, 0.0, 0.12, c0 - 0.09, c0, mat_trim, "i")
    # Perimeter metal frame head & jamb trim
    b.box(fr, a0, a1, -depth, -depth + 0.08, c1 - 0.06, c1, mat_frame, "ilr")
    if fins_mat:
        b.box(fr, u0 - 0.08, u0 + 0.08, 0.0, 0.44, h0, h1, fins_mat, "itb")


def access_door(
    b: Builder,
    fr: Frame,
    u0: float,
    u1: float,
    h0: float,
    h1: float,
    mat_wall: str,
    mat_trim: str,
    mat_door: str,
    mat_frame: str,
    mat_glass_transom: str,
    mat_plinth: str,
    *,
    door_w: float = 1.55,
    door_h: float = 2.45,
    depth: float = 0.38,
    canopy_depth: float = 0.90,
) -> None:
    """Ground-floor entrance portal with step, recessed panelled door, transom, pilasters & canopy."""
    bw = u1 - u0
    cu = (u0 + u1) * 0.5
    dw = min(door_w, max(1.0, bw - 0.7))
    a0, a1 = cu - dw * 0.5, cu + dw * 0.5
    c0 = h0 + 0.14  # Threshold step above ground
    c1 = min(h1 - 0.35, c0 + door_h)
    transom_split = c0 + (c1 - c0) * 0.76

    b.rect_wall(fr, u0, u1, h0, h1, a0, a1, c0, c1, depth, mat_wall, mat_trim, mat_door)
    # Transom glazed panel
    b.quad(fr, a0 + 0.06, a1 - 0.06, transom_split + 0.04, c1 - 0.04, mat_glass_transom, o=-depth + 0.02)
    b.box(fr, a0, a1, -depth, -depth + 0.08, transom_split - 0.03, transom_split + 0.03, mat_frame, "ilr")

    # Door leaves raised panels
    mid = cu
    if dw >= 1.3:
        leaves = [(a0 + 0.08, mid - 0.04), (mid + 0.04, a1 - 0.08)]
        b.box(fr, mid - 0.025, mid + 0.025, -depth, -depth + 0.06, c0, transom_split, mat_frame, "ib")
    else:
        leaves = [(a0 + 0.09, a1 - 0.09)]
    for lx0, lx1 in leaves:
        b.box(fr, lx0, lx1, -depth, -depth + 0.055, c0 + 0.18, c0 + (transom_split - c0) * 0.46, mat_door, "i")
        b.box(fr, lx0, lx1, -depth, -depth + 0.055, c0 + (transom_split - c0) * 0.54, transom_split - 0.14, mat_door, "i")

    # Step & side stone plinth skirt
    b.box(fr, a0 - 0.28, a1 + 0.28, 0.0, 0.45, h0, c0, mat_plinth, "ib")
    if u0 < a0 - 0.20:
        b.box(fr, u0, a0 - 0.16, 0.0, 0.07, h0, h0 + 0.55, mat_plinth, "ib")
    if a1 + 0.20 < u1:
        b.box(fr, a1 + 0.16, u1, 0.0, 0.07, h0, h0 + 0.55, mat_plinth, "ib")

    # Outer frame pilasters & cantilevered entrance canopy
    b.box(fr, a0 - 0.16, a0, 0.0, 0.10, c0, c1 + 0.12, mat_trim, "ib")
    b.box(fr, a1, a1 + 0.16, 0.0, 0.10, c0, c1 + 0.12, mat_trim, "ib")
    if canopy_depth > 0.1:
        b.box(fr, a0 - 0.24, a1 + 0.24, 0.0, canopy_depth, c1 + 0.04, c1 + 0.20, mat_trim, "i")


def commercial_shopfront(
    b: Builder,
    fr: Frame,
    u0: float,
    u1: float,
    h0: float,
    h1: float,
    mat_wall: str,
    mat_trim: str,
    mat_frame: str,
    mat_glass: str,
    mat_plinth: str,
    mat_sign: str,
    mat_awning: str | None = None,
    *,
    depth: float = 0.38,
) -> None:
    """Ground-floor commercial vitrine with stone kickplate, signage fascia and fabric awning."""
    a0 = u0 + 0.24
    a1 = u1 - 0.24
    c0 = h0 + 0.45
    c1 = min(h1 - 1.02, h0 + 3.05)

    b.rect_wall(fr, u0, u1, h0, h1, a0, a1, c0, c1, depth, mat_wall, mat_trim, mat_glass)
    _mullions(b, fr, a0, a1, c0, c1, depth, mat_frame, vertical=2, horizontal_h=c1 - 0.52)

    # Stone kickplate plinth under shopfront window
    b.box(fr, u0, u1, 0.0, 0.09, h0, c0, mat_plinth, "ib")
    # Protruding signage fascia box above vitrine
    b.box(fr, a0 - 0.04, a1 + 0.04, 0.0, 0.14, c1 + 0.14, h1 - 0.26, mat_sign, "i")

    if mat_awning:
        reach = 1.28
        drop = 0.56
        ah = c1 + 0.12
        p_a = fr.p(a0 - 0.08, 0.06, ah)
        p_b = fr.p(a1 + 0.08, 0.06, ah)
        p_c = fr.p(a1 + 0.08, reach, ah - drop)
        p_d = fr.p(a0 - 0.08, reach, ah - drop)
        b.face([p_a, p_b, p_c, p_d], mat_awning, Z)
        # Front valance
        b.face(
            [p_d, p_c, fr.p(a1 + 0.08, reach, ah - drop - 0.24), fr.p(a0 - 0.08, reach, ah - drop - 0.24)],
            mat_awning,
            fr.ey,
        )
        # End caps
        b.face([p_a, p_d, fr.p(a0 - 0.08, 0.06, ah - drop)], mat_awning, -fr.ex)
        b.face([p_b, p_c, fr.p(a1 + 0.08, 0.06, ah - drop)], mat_awning, fr.ex)


def balcony(
    b: Builder,
    fr: Frame,
    u0: float,
    u1: float,
    h0: float,
    h1: float,
    mat_wall: str,
    mat_trim: str,
    mat_frame: str,
    mat_glass: str,
    mat_rail: str,
    *,
    projection: float = 0.95,
    glass_rail: bool = False,
    corbels: bool = True,
) -> None:
    """French balcony doorway with cantilevered slab, corbels, and iron or glass balustrade."""
    bw = u1 - u0
    cu = (u0 + u1) * 0.5
    door_w = min(1.55, max(1.0, bw - 0.75)) if not glass_rail else max(1.2, bw - 0.45)
    a0, a1 = cu - door_w * 0.5, cu + door_w * 0.5
    c0 = h0 + 0.10
    c1 = min(h1 - 0.40, h0 + 2.38)

    b.rect_wall(fr, u0, u1, h0, h1, a0, a1, c0, c1, 0.30, mat_wall, mat_trim, mat_glass)
    _mullions(b, fr, a0, a1, c0, c1, 0.30, mat_frame, vertical=1 if not glass_rail else 2, horizontal_h=c0 + (c1 - c0) * 0.72)

    s0 = max(u0 + 0.10, a0 - 0.42)
    s1 = min(u1 - 0.10, a1 + 0.42)
    slab_top = h0 + 0.10
    slab_bot = max(0.02, h0 - 0.06)
    b.box(fr, s0, s1, 0.0, projection, slab_bot, slab_top, mat_trim, "i")

    if corbels and not glass_rail and h0 >= 2.0:
        b.box(fr, s0 + 0.12, s0 + 0.28, 0.0, projection * 0.72, h0 - 0.34, slab_bot, mat_trim, "it")
        b.box(fr, s1 - 0.28, s1 - 0.12, 0.0, projection * 0.72, h0 - 0.34, slab_bot, mat_trim, "it")

    rail_top = slab_top + 0.98
    if glass_rail:
        b.face(
            [
                fr.p(s0 + 0.02, projection - 0.04, slab_top),
                fr.p(s1 - 0.02, projection - 0.04, slab_top),
                fr.p(s1 - 0.02, projection - 0.04, rail_top - 0.05),
                fr.p(s0 + 0.02, projection - 0.04, rail_top - 0.05),
            ],
            mat_rail,
            fr.ey,
        )
        # Side glass returns
        b.face(
            [
                fr.p(s0 + 0.02, 0.0, slab_top),
                fr.p(s0 + 0.02, projection - 0.04, slab_top),
                fr.p(s0 + 0.02, projection - 0.04, rail_top - 0.05),
                fr.p(s0 + 0.02, 0.0, rail_top - 0.05),
            ],
            mat_rail,
            -fr.ex,
        )
        b.face(
            [
                fr.p(s1 - 0.02, 0.0, slab_top),
                fr.p(s1 - 0.02, projection - 0.04, slab_top),
                fr.p(s1 - 0.02, projection - 0.04, rail_top - 0.05),
                fr.p(s1 - 0.02, 0.0, rail_top - 0.05),
            ],
            mat_rail,
            fr.ex,
        )
        b.box(fr, s0, s1, projection - 0.07, projection, rail_top - 0.05, rail_top, mat_frame)
        b.box(fr, s0, s0 + 0.05, 0.0, projection, rail_top - 0.05, rail_top, mat_frame)
        b.box(fr, s1 - 0.05, s1, 0.0, projection, rail_top - 0.05, rail_top, mat_frame)
    else:
        # Top handrail + side return bars + iron vertical pickets
        b.box(fr, s0, s1, projection - 0.055, projection, rail_top - 0.055, rail_top, mat_rail)
        b.box(fr, s0, s0 + 0.055, 0.0, projection, rail_top - 0.055, rail_top, mat_rail)
        b.box(fr, s1 - 0.055, s1, 0.0, projection, rail_top - 0.055, rail_top, mat_rail)
        n = max(3, int((s1 - s0) / 0.19))
        for k in range(n + 1):
            u = s0 + (s1 - s0) * k / n
            b.box(fr, u - 0.014, u + 0.014, projection - 0.04, projection - 0.015, slab_top, rail_top - 0.05, mat_rail, "tb")


def cornice_and_band(
    b: Builder,
    fr: Frame,
    length: float,
    h: float,
    mat_trim: str,
    *,
    style: str = "stepped",
    projection: float = 0.28,
) -> None:
    """Horizontal stringcourse band, stepped crown cornice, or modern slab trim."""
    if style == "band":
        b.box(fr, -0.05, length + 0.05, 0.0, projection * 0.55, h - 0.11, h + 0.11, mat_trim, "i")
    elif style == "modern":
        b.box(fr, -0.04, length + 0.04, 0.0, projection * 0.85, h - 0.20, h, mat_trim, "i")
    else:
        # Classic stepped crown cornice with small dentil blocks
        b.box(fr, -0.08, length + 0.08, 0.0, projection * 0.55, h - 0.44, h - 0.26, mat_trim, "it")
        b.box(fr, -0.14, length + 0.14, 0.0, projection, h - 0.26, h, mat_trim, "i")
        n = max(2, int(length / 0.55))
        for i in range(n):
            u = (i + 0.5) * length / n
            b.box(fr, u - 0.09, u + 0.09, projection * 0.55, projection * 0.90, h - 0.44, h - 0.26, mat_trim, "it")


def flat_roof(
    b: Builder,
    w: float,
    d: float,
    top_h: float,
    mat_wall: str,
    mat_trim: str,
    mat_roof: str,
    mat_metal: str,
    *,
    parapet_h: float = 0.72,
    penthouse: bool = True,
) -> None:
    """Flat waterproof roof slab surrounded by coped parapet walls and optional stair penthouse."""
    hw, hd = w * 0.5, d * 0.5
    pt = 0.32
    # 4 parapet walls with coping trim on top
    b.box(WORLD, -hw, hw, -hd, -hd + pt, top_h, top_h + parapet_h, mat_wall, "b", top_mat=mat_trim)
    b.box(WORLD, -hw, hw, hd - pt, hd, top_h, top_h + parapet_h, mat_wall, "b", top_mat=mat_trim)
    b.box(WORLD, -hw, -hw + pt, -hd + pt, hd - pt, top_h, top_h + parapet_h, mat_wall, "b", top_mat=mat_trim)
    b.box(WORLD, hw - pt, hw, -hd + pt, hd - pt, top_h, top_h + parapet_h, mat_wall, "b", top_mat=mat_trim)
    # Recessed roof deck
    b.face(
        [
            Vector((-hw + pt, -hd + pt, top_h + 0.04)),
            Vector((hw - pt, -hd + pt, top_h + 0.04)),
            Vector((hw - pt, hd - pt, top_h + 0.04)),
            Vector((-hw + pt, hd - pt, top_h + 0.04)),
        ],
        mat_roof,
        Z,
    )
    if penthouse and w >= 9.0 and d >= 9.0:
        pw = min(4.2, w * 0.28)
        pd = min(3.8, d * 0.26)
        ph = 2.35
        cx, cy = w * 0.14, d * 0.16
        b.box(WORLD, cx - pw * 0.5, cx + pw * 0.5, cy - pd * 0.5, cy + pd * 0.5, top_h + 0.04, top_h + 0.04 + ph, mat_wall, "b", top_mat=mat_roof)
        b.box(WORLD, cx - pw * 0.5 - 0.12, cx + pw * 0.5 + 0.12, cy - pd * 0.5 - 0.12, cy + pd * 0.5 + 0.12, top_h + ph, top_h + ph + 0.18, mat_trim)
        # Mechanical louver box beside stair bulkhead
        mx, my = -w * 0.18, d * 0.15
        b.box(WORLD, mx - 1.1, mx + 1.1, my - 0.85, my + 0.85, top_h + 0.04, top_h + 1.15, mat_metal, "b")


def pitched_roof(
    b: Builder,
    w: float,
    d: float,
    top_h: float,
    mat_roof_tile: str,
    mat_trim: str,
    *,
    eave_overhang: float = 0.52,
    rise: float = 2.0,
) -> None:
    """Overhanging hipped clay-tile roof with soffit, fascia trim, and ridge crest."""
    hw, hd = w * 0.5, d * 0.5
    ew, ed = hw + eave_overhang, hd + eave_overhang
    inset = min(hw * 0.58, hd * 0.58, 2.8)
    rw = max(0.35, hw - inset)
    rd = max(0.35, hd - inset)

    eave_pts = [(-ew, -ed), (ew, -ed), (ew, ed), (-ew, ed)]
    wall_pts = [(-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd)]
    ridge_pts = [(-rw, -rd), (rw, -rd), (rw, rd), (-rw, rd)]

    eave_z = top_h + 0.04
    ridge_z = top_h + rise

    for i in range(4):
        j = (i + 1) % 4
        ex0, ey0 = eave_pts[i]
        ex1, ey1 = eave_pts[j]
        rx0, ry0 = ridge_pts[i]
        rx1, ry1 = ridge_pts[j]
        wx0, wy0 = wall_pts[i]
        wx1, wy1 = wall_pts[j]

        # Upper clay-tile slope
        b.face(
            [Vector((ex0, ey0, eave_z)), Vector((ex1, ey1, eave_z)), Vector((rx1, ry1, ridge_z)), Vector((rx0, ry0, ridge_z))],
            mat_roof_tile,
            Z,
        )
        # Underside eave soffit
        b.face(
            [Vector((wx0, wy0, top_h)), Vector((wx1, wy1, top_h)), Vector((ex1, ey1, eave_z)), Vector((ex0, ey0, eave_z))],
            mat_trim,
            -Z,
        )
        # Thin fascia lip
        out_hint = Vector((ey1 - ey0, -(ex1 - ex0), 0.0))
        b.face(
            [Vector((ex0, ey0, eave_z)), Vector((ex1, ey1, eave_z)), Vector((ex1, ey1, eave_z + 0.14)), Vector((ex0, ey0, eave_z + 0.14))],
            mat_trim,
            out_hint,
        )

    # Top hip cap
    b.face([Vector((rx, ry, ridge_z)) for rx, ry in ridge_pts], mat_roof_tile, Z)
    # Raised clay ridge crest beam along longer roof axis
    if d >= w:
        b.box(WORLD, -0.14, 0.14, -rd, rd, ridge_z, ridge_z + 0.18, mat_roof_tile, "b")
    else:
        b.box(WORLD, -rw, rw, -0.14, 0.14, ridge_z, ridge_z + 0.18, mat_roof_tile, "b")


def _create_bay_array_geometry_nodes(default_module: bpy.types.Object | None = None) -> bpy.types.NodeTree:
    """Create a Blender 5.2 Geometry Nodes modifier group to array modular facade bays."""
    name = "GN_Pereira_BayArray"
    if name in bpy.data.node_groups:
        bpy.data.node_groups.remove(bpy.data.node_groups[name])

    tree = bpy.data.node_groups.new(name=name, type="GeometryNodeTree")
    tree.interface.new_socket(name="Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    sock_mod = tree.interface.new_socket(name="Module", in_out="INPUT", socket_type="NodeSocketObject")
    if default_module is not None:
        sock_mod.default_value = default_module
    sock_cnt = tree.interface.new_socket(name="Bay Count", in_out="INPUT", socket_type="NodeSocketInt")
    sock_cnt.default_value = 4
    sock_cnt.min_value = 1
    sock_cnt.max_value = 24
    sock_step = tree.interface.new_socket(name="Bay Width (m)", in_out="INPUT", socket_type="NodeSocketFloat")
    sock_step.default_value = 3.4
    sock_step.min_value = 1.0
    sock_step.max_value = 12.0
    sock_mod.description = "Modular facade bay component to array along +X"

    nodes = tree.nodes
    links = tree.links

    n_in = nodes.new("NodeGroupInput")
    n_in.location = (-620, 0)
    n_out = nodes.new("NodeGroupOutput")
    n_out.location = (560, 0)

    n_comb = nodes.new("ShaderNodeCombineXYZ")
    n_comb.location = (-360, -140)
    links.new(n_in.outputs["Bay Width (m)"], n_comb.inputs["X"])

    n_line = nodes.new("GeometryNodeMeshLine")
    n_line.location = (-120, -80)
    n_line.mode = "OFFSET"
    links.new(n_in.outputs["Bay Count"], n_line.inputs["Count"])
    links.new(n_comb.outputs["Vector"], n_line.inputs["Offset"])

    n_info = nodes.new("GeometryNodeObjectInfo")
    n_info.location = (-120, 180)
    links.new(n_in.outputs["Module"], n_info.inputs["Object"])

    n_inst = nodes.new("GeometryNodeInstanceOnPoints")
    n_inst.location = (140, 40)
    links.new(n_line.outputs["Mesh"], n_inst.inputs["Points"])
    links.new(n_info.outputs["Geometry"], n_inst.inputs["Instance"])

    n_real = nodes.new("GeometryNodeRealizeInstances")
    n_real.location = (350, 40)
    links.new(n_inst.outputs["Instances"], n_real.inputs["Geometry"])
    links.new(n_real.outputs["Geometry"], n_out.inputs["Geometry"])

    tree.asset_mark()
    return tree


def _build_single_component_object(
    name: str,
    build_fn,
    location: tuple[float, float, float],
    collection: bpy.types.Collection,
) -> bpy.types.Object:
    b = Builder(name)
    build_fn(b)
    obj = b.to_object(collection=collection)
    obj.location = location
    apply_library_materials(obj)
    return obj


def build_components_kit_blend_and_glb(blend_out: str, glb_out: str) -> dict[str, object]:
    """Build `pereira_modular_kit.blend` (with GN modifier demo) and export `components-kit.glb`."""
    os.makedirs(os.path.dirname(blend_out), exist_ok=True)
    os.makedirs(os.path.dirname(glb_out), exist_ok=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0

    kit_col = bpy.data.collections.new("Pereira_Modular_Components")
    scene.collection.children.link(kit_col)

    front = Frame(Vector((-1.7, 0.0, 0.0)), Vector((1.0, 0.0, 0.0)), Vector((0.0, -1.0, 0.0)))
    # Build 8 clean modular components spaced cleanly along X (each has local pivot at base Z=0)
    specs = [
        (
            "comp_window_vertical",
            lambda b: (
                b.box(WORLD, -1.7, 1.7, 0.0, 0.42, 0.0, 3.1, "Brick_b4583d", "i"),
                window_vertical(b, front, 0.0, 3.4, 0.0, 3.1, "Brick_b4583d", "Concrete_dad6cc", "Wood_6b3d26", "Glass_26333d", shutters_mat="Wood_2f5d50"),
            ),
        ),
        (
            "comp_window_horizontal",
            lambda b: (
                b.box(WORLD, -1.7, 1.7, 0.0, 0.45, 0.0, 3.1, "Concrete_c6c0b2", "i"),
                window_horizontal(b, front, 0.0, 3.4, 0.0, 3.1, "Concrete_c6c0b2", "Concrete_dad6cc", "Metal_3a3f44", "Glass_26333d", fins_mat="Concrete_b0aca4"),
            ),
        ),
        (
            "comp_access_door",
            lambda b: (
                b.box(WORLD, -1.7, 1.7, 0.0, 0.48, 0.0, 3.4, "Brick_b4583d", "i"),
                access_door(b, front, 0.0, 3.4, 0.0, 3.4, "Brick_b4583d", "Concrete_dad6cc", "Wood_6b3d26", "Metal_2a2d30", "GlassLit_ebd090", "Stone_8f887b"),
            ),
        ),
        (
            "comp_commercial_shopfront",
            lambda b: (
                b.box(WORLD, -1.7, 1.7, 0.0, 0.48, 0.0, 4.1, "Plaster_e9dfc8", "i"),
                commercial_shopfront(b, front, 0.0, 3.4, 0.0, 4.1, "Plaster_e9dfc8", "Concrete_dad6cc", "Metal_3a3f44", "GlassLit_ebd090", "Stone_8f887b", "Paint_a8322d", "Awning_a8322d"),
            ),
        ),
        (
            "comp_balcony_iron",
            lambda b: (
                b.box(WORLD, -1.7, 1.7, 0.0, 0.42, 0.0, 3.1, "Brick_b4583d", "i"),
                balcony(b, front, 0.0, 3.4, 0.0, 3.1, "Brick_b4583d", "Concrete_dad6cc", "Wood_6b3d26", "Glass_26333d", "Metal_2a2d30", glass_rail=False, corbels=True),
            ),
        ),
        (
            "comp_balcony_glass",
            lambda b: (
                b.box(WORLD, -1.7, 1.7, 0.0, 0.45, 0.0, 3.1, "Concrete_c6c0b2", "i"),
                balcony(b, front, 0.0, 3.4, 0.0, 3.1, "Concrete_c6c0b2", "Concrete_dad6cc", "Metal_3a3f44", "Glass_26333d", "GlassRail_9db3ba", glass_rail=True, corbels=False),
            ),
        ),
        (
            "comp_cornice_module",
            lambda b: (
                b.box(WORLD, -1.7, 1.7, 0.0, 0.40, 0.0, 0.85, "Brick_b4583d"),
                cornice_and_band(b, Frame(Vector((-1.7, 0.0, 0.0)), Vector((1.0, 0.0, 0.0)), Vector((0.0, -1.0, 0.0))), 3.4, 0.85, "Concrete_dad6cc", style="stepped"),
            ),
        ),
        (
            "comp_pitched_roof_cap",
            lambda b: (
                b.box(WORLD, -1.7, 1.7, -1.7, 1.7, 0.0, 0.45, "Concrete_dad6cc", "t"),
                pitched_roof(b, 3.4, 3.4, 0.45, "RoofTile_b5653c", "Concrete_dad6cc", eave_overhang=0.45, rise=1.4),
            ),
        ),
    ]

    spacing = 5.0
    start_x = -0.5 * (len(specs) - 1) * spacing
    comp_objs: list[bpy.types.Object] = []
    for idx, (cname, fn) in enumerate(specs):
        obj = _build_single_component_object(cname, fn, (start_x + idx * spacing, 0.0, 0.0), kit_col)
        obj["componentId"] = cname
        comp_objs.append(obj)

    # Export strictly the 8 component objects (no GN demo duplicate) to components-kit.glb
    bpy.ops.object.select_all(action="DESELECT")
    for obj in comp_objs:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = comp_objs[0]
    bpy.ops.export_scene.gltf(
        filepath=glb_out,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_extras=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="NONE",
        export_animations=False,
    )

    # Add Geometry Nodes authoring demo in a separate collection inside the .blend only
    gn_group = _create_bay_array_geometry_nodes(default_module=comp_objs[0])
    demo_col = bpy.data.collections.new("Pereira_GN_Demo")
    scene.collection.children.link(demo_col)
    bpy.ops.mesh.primitive_plane_add(size=0.1, location=(start_x, 6.0, 0.0))
    demo = bpy.context.active_object
    demo.name = "Demo_GN_FacadeArray"
    demo.hide_render = True
    for c in list(demo.users_collection):
        c.objects.unlink(demo)
    demo_col.objects.link(demo)
    mod = demo.modifiers.new(name="BayArray", type="NODES")
    mod.node_group = gn_group

    bpy.ops.wm.save_as_mainfile(filepath=blend_out)

    return {
        "componentCount": len(comp_objs),
        "components": [obj.name for obj in comp_objs],
        "geometryNodesGroup": gn_group.name,
        "glbBytes": os.path.getsize(glb_out),
    }
