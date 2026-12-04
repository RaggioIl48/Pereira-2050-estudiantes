"""Shared Blender 5.2 metric bmesh builders and Core glTF 2.0 export helpers for the Parque El Lago sector.

Coordinate contract (Blender Z-up -> glTF Y-up with `export_yup=True`):
- Blender +X -> glTF +X (world East)
- Blender -Y -> glTF +Z (world South)
- Blender +Y -> glTF -Z (world North)
- Blender +Z -> glTF +Y (world Up)
"""

from __future__ import annotations

import hashlib
import json
import math
import os
import struct

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

from materials import apply_cc0_preview_textures, configure_gltf_material


def reset_metric_scene() -> bpy.types.Collection:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    return scene.collection


def world_xz_to_blender_xy(
    pts_world: list[tuple[float, float]],
    anchor_world: tuple[float, float],
) -> list[tuple[float, float]]:
    """Convert world (x, z) coordinates around an anchor into Blender (x, y) where -Y = +Z."""
    ax, az = anchor_world
    return [(wx - ax, -(wz - az)) for wx, wz in pts_world]


def world_xyz_to_blender(
    wx: float,
    wy: float,
    wz: float,
    anchor_xz: tuple[float, float],
) -> tuple[float, float, float]:
    """Convert world (x, y_up, z_south) around anchor (ax, 0, az) to Blender (x, y_north, z_up)."""
    ax, az = anchor_xz
    return (wx - ax, -(wz - az), wy)


def polygon_signed_area(pts: list[tuple[float, float]]) -> float:
    n = len(pts)
    area = 0.0
    for i in range(n):
        j = (i + 1) % n
        area += pts[i][0] * pts[j][1] - pts[j][0] * pts[i][1]
    return area * 0.5


def ensure_ccw(pts: list[tuple[float, float]]) -> list[tuple[float, float]]:
    return list(pts) if polygon_signed_area(pts) >= 0.0 else list(reversed(pts))


def inset_polygon(pts: list[tuple[float, float]], inset_m: float) -> list[tuple[float, float]]:
    """Inward mitered offset of a 2D CCW polygon in meters."""
    if abs(inset_m) < 1e-6:
        return list(pts)
    ccw = ensure_ccw(pts)
    n = len(ccw)
    out: list[tuple[float, float]] = []
    for i in range(n):
        p_prev = Vector(ccw[(i - 1) % n])
        p_curr = Vector(ccw[i])
        p_next = Vector(ccw[(i + 1) % n])
        e1 = p_curr - p_prev
        e2 = p_next - p_curr
        if e1.length < 1e-6 or e2.length < 1e-6:
            out.append((p_curr.x, p_curr.y))
            continue
        e1.normalize()
        e2.normalize()
        n1 = Vector((-e1.y, e1.x))
        n2 = Vector((-e2.y, e2.x))
        bis = n1 + n2
        if bis.length < 1e-4:
            miter = n1 * inset_m
        else:
            bis.normalize()
            denom = max(0.35, bis.dot(n1))
            miter = bis * (inset_m / denom)
            if miter.length > abs(inset_m) * 2.5:
                miter = miter.normalized() * (abs(inset_m) * 2.5)
        p_new = p_curr + miter
        out.append((p_new.x, p_new.y))
    return out


def _polyline_frames_2d(pts_xy: list[tuple[float, float]]) -> list[tuple[Vector, Vector]]:
    """Return horizontal (tangent_2d, lateral_right_2d) at each polyline vertex."""
    n = len(pts_xy)
    frames: list[tuple[Vector, Vector]] = []
    for i in range(n):
        p = Vector((pts_xy[i][0], pts_xy[i][1], 0.0))
        if i == 0:
            t = Vector((pts_xy[1][0], pts_xy[1][1], 0.0)) - p
        elif i == n - 1:
            t = p - Vector((pts_xy[-2][0], pts_xy[-2][1], 0.0))
        else:
            t0 = (p - Vector((pts_xy[i - 1][0], pts_xy[i - 1][1], 0.0)))
            t1 = (Vector((pts_xy[i + 1][0], pts_xy[i + 1][1], 0.0)) - p)
            if t0.length > 1e-6:
                t0.normalize()
            if t1.length > 1e-6:
                t1.normalize()
            t = t0 + t1
            if t.length < 1e-4:
                t = t1 if t1.length > 1e-6 else Vector((1.0, 0.0, 0.0))
        if t.length < 1e-6:
            t = Vector((1.0, 0.0, 0.0))
        t.normalize()
        side = Vector((t.y, -t.x, 0.0))
        if i > 0 and i < n - 1:
            t_seg = Vector((pts_xy[i + 1][0] - pts_xy[i][0], pts_xy[i + 1][1] - pts_xy[i][1], 0.0))
            if t_seg.length > 1e-6:
                t_seg.normalize()
                n_seg = Vector((t_seg.y, -t_seg.x, 0.0))
                denom = max(0.55, side.dot(n_seg))
                side = side * (1.0 / denom)
        frames.append((t, side))
    return frames


class ParkMeshBuilder:
    """Metric bmesh accumulator with UV projection and Core glTF compliance."""

    def __init__(self) -> None:
        self.bm = bmesh.new()
        self.uv_layer = self.bm.loops.layers.uv.new("UVMap")
        self.mat_index_by_name: dict[str, int] = {}
        self.mat_list: list[bpy.types.Material] = []

    def _mat_index(self, mat_name: str) -> int:
        if mat_name not in self.mat_index_by_name:
            idx = len(self.mat_list)
            self.mat_index_by_name[mat_name] = idx
            self.mat_list.append(configure_gltf_material(mat_name))
        return self.mat_index_by_name[mat_name]

    def _commit_submesh(
        self,
        sub: bmesh.types.BMesh,
        mat_name: str,
        xform: Matrix | None = None,
        smooth: bool = False,
        recalc_normals: bool = True,
    ) -> None:
        if xform is not None:
            bmesh.ops.transform(sub, matrix=xform, verts=sub.verts)
        if recalc_normals and len(sub.faces) > 0:
            bmesh.ops.recalc_face_normals(sub, faces=sub.faces)
        mat_idx = self._mat_index(mat_name)
        vmap = {v: self.bm.verts.new(v.co) for v in sub.verts}
        for f in sub.faces:
            try:
                nf = self.bm.faces.new([vmap[v] for v in f.verts])
            except ValueError:
                continue
            nf.material_index = mat_idx
            nf.smooth = smooth
        sub.free()

    def add_box(
        self,
        center: tuple[float, float, float],
        size: tuple[float, float, float],
        mat_name: str,
        rot_deg: tuple[float, float, float] = (0.0, 0.0, 0.0),
        smooth: bool = False,
    ) -> None:
        sub = bmesh.new()
        bmesh.ops.create_cube(sub, size=1.0)
        sx, sy, sz = size
        for v in sub.verts:
            v.co.x *= sx
            v.co.y *= sy
            v.co.z *= sz
        rot_m = Euler(tuple(math.radians(a) for a in rot_deg), "XYZ").to_matrix().to_4x4()
        xform = Matrix.Translation(center) @ rot_m
        self._commit_submesh(sub, mat_name, xform=xform, smooth=smooth)

    def add_bounds(
        self,
        x0: float,
        x1: float,
        y0: float,
        y1: float,
        z0: float,
        z1: float,
        mat_name: str,
        rot_deg: tuple[float, float, float] = (0.0, 0.0, 0.0),
    ) -> None:
        self.add_box(
            ((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5),
            (abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)),
            mat_name,
            rot_deg=rot_deg,
        )

    def add_cylinder(
        self,
        center: tuple[float, float, float],
        radius_bottom: float,
        radius_top: float,
        height: float,
        segments: int,
        mat_name: str,
        smooth: bool = True,
        rot_deg: tuple[float, float, float] = (0.0, 0.0, 0.0),
    ) -> None:
        sub = bmesh.new()
        bmesh.ops.create_cone(
            sub,
            cap_ends=True,
            cap_tris=False,
            segments=segments,
            radius1=radius_bottom,
            radius2=radius_top,
            depth=height,
        )
        rot_m = Euler(tuple(math.radians(a) for a in rot_deg), "XYZ").to_matrix().to_4x4()
        xform = Matrix.Translation(center) @ rot_m
        self._commit_submesh(sub, mat_name, xform=xform, smooth=smooth)

    def add_polygon_prism(
        self,
        pts_xy: list[tuple[float, float]],
        z0: float,
        z1: float,
        mat_name: str,
        rot_deg: float = 0.0,
    ) -> None:
        ccw = ensure_ccw(pts_xy)
        n = len(ccw)
        if n < 3:
            return
        sub = bmesh.new()
        bot = [sub.verts.new((x, y, z0)) for x, y in ccw]
        top = [sub.verts.new((x, y, z1)) for x, y in ccw]
        f_bot = sub.faces.new(list(reversed(bot)))
        f_top = sub.faces.new(top)
        for i in range(n):
            j = (i + 1) % n
            sub.faces.new([bot[i], bot[j], top[j], top[i]])
        bmesh.ops.triangulate(sub, faces=[f_bot, f_top])
        xform = Matrix.Rotation(math.radians(rot_deg), 4, "Z") if abs(rot_deg) > 1e-6 else None
        self._commit_submesh(sub, mat_name, xform=xform, smooth=False, recalc_normals=True)

    def add_polygon_ring(
        self,
        outer_xy: list[tuple[float, float]],
        wall_thickness: float,
        z0: float,
        z1: float,
        mat_name: str,
    ) -> None:
        outer = ensure_ccw(outer_xy)
        inner = inset_polygon(outer, wall_thickness)
        n = len(outer)
        if n < 3 or len(inner) != n:
            return
        sub = bmesh.new()
        ob = [sub.verts.new((x, y, z0)) for x, y in outer]
        ot = [sub.verts.new((x, y, z1)) for x, y in outer]
        ib = [sub.verts.new((x, y, z0)) for x, y in inner]
        it = [sub.verts.new((x, y, z1)) for x, y in inner]
        for i in range(n):
            j = (i + 1) % n
            sub.faces.new([ob[i], ob[j], ot[j], ot[i]])
            sub.faces.new([ib[j], ib[i], it[i], it[j]])
            sub.faces.new([it[i], ot[i], ot[j], it[j]])
            sub.faces.new([ob[i], ib[i], ib[j], ob[j]])
        self._commit_submesh(sub, mat_name, smooth=False, recalc_normals=True)

    def add_beam(
        self,
        p0: tuple[float, float, float],
        p1: tuple[float, float, float],
        width: float,
        depth: float,
        mat_name: str,
    ) -> None:
        v0 = Vector(p0)
        v1 = Vector(p1)
        axis = v1 - v0
        length = axis.length
        if length < 1e-6:
            return
        sub = bmesh.new()
        bmesh.ops.create_cube(sub, size=1.0)
        for v in sub.verts:
            v.co.x *= width
            v.co.y *= depth
            v.co.z *= length
        rot_quat = Vector((0.0, 0.0, 1.0)).rotation_difference(axis.normalized())
        mid = (v0 + v1) * 0.5
        xform = Matrix.Translation(mid) @ rot_quat.to_matrix().to_4x4()
        self._commit_submesh(sub, mat_name, xform=xform, smooth=False)

    def _sweep_profile_along_3d(
        self,
        pts_blender: list[tuple[float, float, float]],
        profile_lat_dz: list[tuple[float, float]],
        mat_name: str,
    ) -> None:
        """Sweep a closed 2D cross-section (lateral_offset, dz) along a 3D Blender polyline."""
        if len(pts_blender) < 2 or len(profile_lat_dz) < 3:
            return
        frames = _polyline_frames_2d([(p[0], p[1]) for p in pts_blender])
        sub = bmesh.new()
        rings: list[list[bmesh.types.BMVert]] = []
        for idx, (bx, by, bz) in enumerate(pts_blender):
            _, side = frames[idx]
            center = Vector((bx, by, bz))
            ring = []
            for lat, dz in profile_lat_dz:
                co = center + side * lat + Vector((0.0, 0.0, dz))
                ring.append(sub.verts.new(co))
            rings.append(ring)

        m = len(profile_lat_dz)
        f0 = sub.faces.new(list(reversed(rings[0])))
        f1 = sub.faces.new(rings[-1])
        bmesh.ops.triangulate(sub, faces=[f0, f1])
        for i in range(len(rings) - 1):
            r0, r1 = rings[i], rings[i + 1]
            for k in range(m):
                kn = (k + 1) % m
                sub.faces.new([r0[k], r0[kn], r1[kn], r1[k]])
        self._commit_submesh(sub, mat_name, smooth=False, recalc_normals=True)

    def add_bridge_box_girder(
        self,
        points_world_xyz: list[tuple[float, float, float]],
        anchor_xz: tuple[float, float],
        deck_width: float,
        box_depth: float,
        girder_mat: str,
        slab_mat: str,
        parapet_mat: str | None = None,
        rail_mat: str | None = None,
        top_drop: float = 0.18,
        parapet_offset: float = 0.22,
        parapet_trim_start_m: float = 0.0,
        parapet_trim_end_m: float = 0.0,
        rail_sides: tuple[float, ...] = (-1.0, 1.0),
        tight_slab: bool = False,
    ) -> None:
        """Build structural box girder + wing slab strictly below `deckY - top_drop` and exterior parapets.

        Contract guarantee:
        - Inside `|lat| <= deck_width/2 + 0.14`, top surface is strictly at `deckY - 0.18 m` (ZERO duplicated pavement).
        - Exterior parapets & railings sit at `|lat| >= deck_width/2 + 0.18 m` (strictly outside `±(width/2 + 0.15 m)`).
        """
        pts_bl = [world_xyz_to_blender(wx, wy, wz, anchor_xz) for wx, wy, wz in points_world_xyz]
        hw = deck_width * 0.5
        slab_hw = hw if tight_slab else hw + parapet_offset + 0.20
        slab_bot = -(top_drop + 0.24)
        box_top_hw = max(1.6, hw - 0.65)
        box_bot_hw = max(1.2, hw - 1.35)
        box_bot = -(top_drop + box_depth)

        # Cantilevered deck wing slab (top at -0.18 m)
        slab_prof = [
            (-slab_hw, -top_drop),
            (slab_hw, -top_drop),
            (slab_hw, slab_bot),
            (-slab_hw, slab_bot),
        ]
        self._sweep_profile_along_3d(pts_bl, slab_prof, slab_mat)

        # Trapezoidal structural box girder underneath slab
        girder_prof = [
            (-box_top_hw, slab_bot),
            (box_top_hw, slab_bot),
            (box_bot_hw, box_bot),
            (-box_bot_hw, box_bot),
        ]
        self._sweep_profile_along_3d(pts_bl, girder_prof, girder_mat)

        # Exterior parapets and top rails strictly outside +-(width/2 + 0.18 m)
        # Optionally trim ends where branches merge at a Y-junction so parapets never cross a deck.
        pts_para = list(pts_bl)
        if parapet_trim_start_m > 0.1 and len(pts_para) >= 2:
            p0 = Vector(pts_para[0])
            p1 = Vector(pts_para[1])
            d = (p1 - p0).length
            if d > parapet_trim_start_m + 0.5:
                pts_para[0] = tuple(p0.lerp(p1, parapet_trim_start_m / d))
        if parapet_trim_end_m > 0.1 and len(pts_para) >= 2:
            p0 = Vector(pts_para[-2])
            p1 = Vector(pts_para[-1])
            d = (p1 - p0).length
            if d > parapet_trim_end_m + 0.5:
                pts_para[-1] = tuple(p1.lerp(p0, parapet_trim_end_m / d))

        p_in = hw + parapet_offset - 0.02  # >= hw + 0.20 m
        p_out = p_in + 0.22
        if parapet_mat:
            for sign in rail_sides:
                lo, hi = sorted((sign * p_in, sign * p_out))
                para_prof = [
                    (lo, -top_drop),
                    (hi, -top_drop),
                    (hi, 0.58),
                    (lo, 0.58),
                ]
                self._sweep_profile_along_3d(pts_para, para_prof, parapet_mat)

        if rail_mat:
            r_mid = (p_in + p_out) * 0.5
            for sign in rail_sides:
                rc = sign * r_mid
                rail_prof = [
                    (rc - 0.04, 0.94),
                    (rc + 0.04, 0.94),
                    (rc + 0.04, 1.04),
                    (rc - 0.04, 1.04),
                ]
                self._sweep_profile_along_3d(pts_para, rail_prof, rail_mat)

                # Vertical parapet posts every ~4.5 m
                frames = _polyline_frames_2d([(p[0], p[1]) for p in pts_para])
                for seg_i in range(len(pts_para) - 1):
                    p0 = Vector(pts_para[seg_i])
                    p1 = Vector(pts_para[seg_i + 1])
                    seg_len = (p1 - p0).length
                    n_posts = max(1, int(round(seg_len / 4.5)))
                    _, side = frames[seg_i]
                    for k in range(n_posts + 1):
                        if seg_i > 0 and k == 0:
                            continue
                        t = k / n_posts
                        pos = p0.lerp(p1, t) + side * rc
                        self.add_box((pos.x, pos.y, pos.z + 0.76), (0.06, 0.06, 0.38), rail_mat)

    def add_pedestrian_truss_span(
        self,
        p0_world_xyz: tuple[float, float, float],
        p1_world_xyz: tuple[float, float, float],
        anchor_xz: tuple[float, float],
        deck_width: float,
        under_mat: str,
        truss_mat: str,
        top_drop: float = 0.18,
        truss_offset: float = 0.22,
        truss_height: float = 1.25,
        bay_length: float = 3.2,
    ) -> None:
        """Build structural floor beams (`top <= deckY - 0.18 m`) + side steel Warren trusses."""
        b0 = Vector(world_xyz_to_blender(*p0_world_xyz, anchor_xz))
        b1 = Vector(world_xyz_to_blender(*p1_world_xyz, anchor_xz))
        span_vec = b1 - b0
        horiz = Vector((span_vec.x, span_vec.y, 0.0))
        horiz_len = horiz.length
        if horiz_len < 0.2:
            return
        fwd = horiz.normalized()
        side = Vector((fwd.y, -fwd.x, 0.0))
        hw = deck_width * 0.5
        s_off = hw + truss_offset  # strictly outside +-(width/2 + 0.15 m)

        # Two longitudinal under-deck stringers strictly below deckY - 0.22 m
        for sign in (-1.0, 1.0):
            lat = side * (sign * (hw - 0.35))
            sp0 = b0 + lat + Vector((0.0, 0.0, -(top_drop + 0.26)))
            sp1 = b1 + lat + Vector((0.0, 0.0, -(top_drop + 0.26)))
            self.add_beam(tuple(sp0), tuple(sp1), 0.24, 0.28, under_mat)

        # Transverse floor beams & diagonal Warren trusses along both sides
        n_bays = max(2, int(round(horiz_len / bay_length)))
        for sign in (-1.0, 1.0):
            lat = side * (sign * s_off)
            bot0 = b0 + lat + Vector((0.0, 0.0, -(top_drop + 0.22)))
            bot1 = b1 + lat + Vector((0.0, 0.0, -(top_drop + 0.22)))
            top0 = b0 + lat + Vector((0.0, 0.0, truss_height))
            top1 = b1 + lat + Vector((0.0, 0.0, truss_height))
            self.add_beam(tuple(bot0), tuple(bot1), 0.14, 0.14, truss_mat)
            self.add_beam(tuple(top0), tuple(top1), 0.14, 0.14, truss_mat)
            for k in range(n_bays + 1):
                t = k / n_bays
                pb = bot0.lerp(bot1, t)
                pt = top0.lerp(top1, t)
                self.add_beam(tuple(pb), tuple(pt), 0.10, 0.10, truss_mat)
                if k < n_bays:
                    t_next = (k + 1) / n_bays
                    pb_n = bot0.lerp(bot1, t_next)
                    pt_n = top0.lerp(top1, t_next)
                    if k % 2 == 0:
                        self.add_beam(tuple(pb), tuple(pt_n), 0.08, 0.08, truss_mat)
                    else:
                        self.add_beam(tuple(pt), tuple(pb_n), 0.08, 0.08, truss_mat)

        for k in range(n_bays + 1):
            t = k / n_bays
            c = b0.lerp(b1, t)
            c0 = c - side * (hw + 0.18) + Vector((0.0, 0.0, -(top_drop + 0.22)))
            c1 = c + side * (hw + 0.18) + Vector((0.0, 0.0, -(top_drop + 0.22)))
            self.add_beam(tuple(c0), tuple(c1), 0.16, 0.16, under_mat)

    def add_pier(
        self,
        wx: float,
        wz: float,
        top_y: float,
        bottom_y: float,
        anchor_xz: tuple[float, float],
        col_w: float,
        col_d: float,
        rot_deg: float,
        col_mat: str,
        footing_mat: str,
    ) -> None:
        """Rectangular structural pier with flared capitel and buried footing pad."""
        bx, by, bz_top = world_xyz_to_blender(wx, top_y, wz, anchor_xz)
        _, _, bz_bot = world_xyz_to_blender(wx, bottom_y, wz, anchor_xz)
        total_h = bz_top - bz_bot
        if total_h < 0.8:
            return
        cap_h = min(0.55, total_h * 0.25)
        foot_h = 0.65
        shaft_bot = bz_bot
        shaft_top = bz_top - cap_h
        # Footing extending 0.55 m into ground
        self.add_box(
            (bx, by, shaft_bot - 0.15),
            (col_w + 0.70, col_d + 0.70, foot_h),
            footing_mat,
            rot_deg=(0.0, 0.0, rot_deg),
        )
        # Main column shaft
        if shaft_top > shaft_bot + 0.1:
            self.add_box(
                (bx, by, (shaft_bot + shaft_top) * 0.5),
                (col_w, col_d, shaft_top - shaft_bot),
                col_mat,
                rot_deg=(0.0, 0.0, rot_deg),
            )
        # Flared pier capitel
        self.add_box(
            (bx, by, bz_top - cap_h * 0.5),
            (col_w + 0.60, col_d + 0.45, cap_h),
            col_mat,
            rot_deg=(0.0, 0.0, rot_deg),
        )

    def add_retaining_wall(
        self,
        points_world_xz: list[tuple[float, float]],
        top_ys: list[float],
        bottom_ys: list[float],
        anchor_xz: tuple[float, float],
        thickness: float,
        wall_mat: str,
        cap_mat: str | None = None,
    ) -> None:
        """Extrude a vertical concrete retaining wall with optional coping cap along world (x, z)."""
        if len(points_world_xz) < 2:
            return
        pts_bl = world_xz_to_blender_xy(points_world_xz, anchor_xz)
        frames = _polyline_frames_2d(pts_bl)
        ht = thickness * 0.5
        sub = bmesh.new()
        rings: list[list[bmesh.types.BMVert]] = []
        for idx, (bx, by) in enumerate(pts_bl):
            _, side = frames[idx]
            ty = top_ys[idx]
            by_z = bottom_ys[idx]
            c_xy = Vector((bx, by, 0.0))
            p_l = c_xy - side * ht
            p_r = c_xy + side * ht
            ring = [
                sub.verts.new((p_l.x, p_l.y, by_z)),
                sub.verts.new((p_r.x, p_r.y, by_z)),
                sub.verts.new((p_r.x, p_r.y, ty)),
                sub.verts.new((p_l.x, p_l.y, ty)),
            ]
            rings.append(ring)
        f0 = sub.faces.new(list(reversed(rings[0])))
        f1 = sub.faces.new(rings[-1])
        bmesh.ops.triangulate(sub, faces=[f0, f1])
        for i in range(len(rings) - 1):
            r0, r1 = rings[i], rings[i + 1]
            for k in range(4):
                kn = (k + 1) % 4
                sub.faces.new([r0[k], r0[kn], r1[kn], r1[k]])
        self._commit_submesh(sub, wall_mat, smooth=False, recalc_normals=True)

        if cap_mat:
            pts_cap = [world_xyz_to_blender(wx, ty + 0.06, wz, anchor_xz) for (wx, wz), ty in zip(points_world_xz, top_ys)]
            cap_prof = [
                (-(ht + 0.06), -0.06),
                ((ht + 0.06), -0.06),
                ((ht + 0.06), 0.08),
                (-(ht + 0.06), 0.08),
            ]
            self._sweep_profile_along_3d(pts_cap, cap_prof, cap_mat)

    def add_stair_flight(
        self,
        p0_world_xyz: tuple[float, float, float],
        p1_world_xyz: tuple[float, float, float],
        anchor_xz: tuple[float, float],
        width: float,
        steps: int,
        step_mat: str,
        rail_mat: str,
        base_drop_m: float = 0.40,
        rail_offset: float = 0.06,
    ) -> None:
        """Stepped concrete staircase + side stringers + handrails from p0 (start) to p1 (end)."""
        b0 = Vector(world_xyz_to_blender(*p0_world_xyz, anchor_xz))
        b1 = Vector(world_xyz_to_blender(*p1_world_xyz, anchor_xz))
        delta = b1 - b0
        horiz = Vector((delta.x, delta.y, 0.0))
        length = horiz.length
        if length < 0.2 or steps < 2:
            return
        fwd = horiz.normalized()
        side = Vector((fwd.y, -fwd.x, 0.0))
        yaw_deg = math.degrees(math.atan2(fwd.y, fwd.x))
        step_len = length / steps
        min_z = min(b0.z, b1.z) - base_drop_m
        for i in range(steps):
            t0 = i / steps
            t1 = (i + 1) / steps
            mid = b0.lerp(b1, (t0 + t1) * 0.5)
            step_top = b0.z + (b1.z - b0.z) * t1
            h = max(0.20, step_top - min_z)
            self.add_box(
                (mid.x, mid.y, min_z + h * 0.5),
                (step_len + 0.04, width, h),
                step_mat,
                rot_deg=(0.0, 0.0, yaw_deg),
            )
        # Side handrails
        for sign in (-1.0, 1.0):
            lat = side * (sign * (width * 0.5 + rail_offset))
            r0 = b0 + lat + Vector((0.0, 0.0, 0.95))
            r1 = b1 + lat + Vector((0.0, 0.0, 0.95))
            self.add_beam(tuple(r0), tuple(r1), 0.06, 0.06, rail_mat)
            for k in (0, steps // 2, steps):
                t = k / steps
                p = b0.lerp(b1, t) + lat
                self.add_box((p.x, p.y, p.z + 0.48), (0.06, 0.06, 0.96), rail_mat)

    def _project_metric_uvs(self) -> None:
        """Box-projected 1 UV = 1 m coordinates matching surfaceMaterials.ts tiling."""
        for face in self.bm.faces:
            n = face.normal
            ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
            for loop in face.loops:
                co = loop.vert.co
                if az >= ax and az >= ay:
                    u, v = co.x, co.y
                elif ax >= ay:
                    u, v = co.y, co.z
                else:
                    u, v = co.x, co.z
                loop[self.uv_layer].uv = (u, v)

    def finalize_object(
        self,
        obj_name: str,
        collection: bpy.types.Collection,
        parent: bpy.types.Object | None = None,
        sharp_angle_deg: float = 40.0,
    ) -> bpy.types.Object:
        self.bm.normal_update()
        self._project_metric_uvs()

        angle_rad = math.radians(sharp_angle_deg)
        split_edges: list[bmesh.types.BMEdge] = []
        for edge in self.bm.edges:
            if len(edge.link_faces) == 2:
                f0, f1 = edge.link_faces
                if f0.material_index != f1.material_index:
                    split_edges.append(edge)
                elif f0.smooth != f1.smooth:
                    split_edges.append(edge)
                elif f0.smooth and f1.smooth and f0.normal.length > 1e-6 and f1.normal.length > 1e-6:
                    if f0.normal.angle(f1.normal) > angle_rad:
                        split_edges.append(edge)
        if split_edges:
            bmesh.ops.split_edges(self.bm, edges=split_edges)

        mesh = bpy.data.meshes.new(f"{obj_name}_mesh")
        smooth_flags = [f.smooth for f in self.bm.faces]
        self.bm.to_mesh(mesh)
        self.bm.free()

        for mat in self.mat_list:
            mesh.materials.append(mat)
        for poly, sm in zip(mesh.polygons, smooth_flags):
            poly.use_smooth = sm

        obj = bpy.data.objects.new(obj_name, mesh)
        collection.objects.link(obj)
        if parent is not None:
            obj.parent = parent
        return obj


def measure_hierarchy_bounds(root: bpy.types.Object) -> tuple[Vector, Vector]:
    bpy.context.view_layer.update()
    mins = Vector((float("inf"), float("inf"), float("inf")))
    maxs = Vector((float("-inf"), float("-inf"), float("-inf")))
    stack = [root]
    while stack:
        obj = stack.pop()
        if obj.type == "MESH":
            mat = obj.matrix_world
            for v in obj.data.vertices:
                wco = mat @ v.co
                mins.x = min(mins.x, wco.x)
                mins.y = min(mins.y, wco.y)
                mins.z = min(mins.z, wco.z)
                maxs.x = max(maxs.x, wco.x)
                maxs.y = max(maxs.y, wco.y)
                maxs.z = max(maxs.z, wco.z)
        stack.extend(obj.children)
    return mins, maxs


def normalize_hierarchy_pivot(root: bpy.types.Object) -> tuple[float, float, float]:
    """Shift mesh vertices so combined bounds are centered in X/Y around 0.000 and min.Z == 0.000."""
    mins, maxs = measure_hierarchy_bounds(root)
    cx = (mins.x + maxs.x) * 0.5
    cy = (mins.y + maxs.y) * 0.5
    z0 = mins.z
    offset = Vector((-cx, -cy, -z0))
    stack = [root]
    while stack:
        obj = stack.pop()
        if obj.type == "MESH":
            for v in obj.data.vertices:
                v.co += offset
            obj.data.update()
        stack.extend(obj.children)
    mins2, maxs2 = measure_hierarchy_bounds(root)
    return (
        round(maxs2.x - mins2.x, 3),
        round(maxs2.z - mins2.z, 3),
        round(maxs2.y - mins2.y, 3),
    )


def count_hierarchy_triangles(root: bpy.types.Object) -> tuple[int, int]:
    tris = 0
    verts = 0
    stack = [root]
    while stack:
        obj = stack.pop()
        if obj.type == "MESH":
            verts += len(obj.data.vertices)
            for poly in obj.data.polygons:
                tris += max(0, len(poly.vertices) - 2)
        stack.extend(obj.children)
    return tris, verts


def _select_hierarchy(root: bpy.types.Object) -> None:
    bpy.ops.object.select_all(action="DESELECT")
    stack = [root]
    while stack:
        obj = stack.pop()
        obj.select_set(True)
        stack.extend(obj.children)
    bpy.context.view_layer.objects.active = root


def _read_glb_stats(glb_path: str) -> dict:
    with open(glb_path, "rb") as f:
        data = f.read()
    sha256 = hashlib.sha256(data).hexdigest()
    json_len = struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20 : 20 + json_len].decode("utf-8"))
    nodes = [n.get("name", "") for n in doc.get("nodes", [])]
    materials = [m.get("name", "") for m in doc.get("materials", [])]
    extensions_used = doc.get("extensionsUsed", [])
    extensions_required = doc.get("extensionsRequired", [])
    return {
        "sha256": sha256,
        "sizeBytes": len(data),
        "nodes": nodes,
        "nodeCount": len(nodes),
        "materials": materials,
        "embeddedImages": len(doc.get("images", [])),
        "extensionsUsed": extensions_used,
        "extensionsRequired": extensions_required,
    }


def export_glb_and_blend(
    root: bpy.types.Object,
    glb_path: str,
    blend_path: str,
    textures_root: str,
    normalize_pivot: bool = True,
) -> dict:
    """Export strict imageless Core GLB 2.0 first, then wire CC0 preview textures and save .blend."""
    if normalize_pivot:
        dims_gltf = normalize_hierarchy_pivot(root)
    else:
        mins, maxs = measure_hierarchy_bounds(root)
        dims_gltf = (
            round(maxs.x - mins.x, 3),
            round(maxs.z - mins.z, 3),
            round(maxs.y - mins.y, 3),
        )
    tris, verts = count_hierarchy_triangles(root)

    os.makedirs(os.path.dirname(glb_path), exist_ok=True)
    _select_hierarchy(root)
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_texcoords=True,
        export_normals=True,
        export_tangents=False,
        export_materials="EXPORT",
        export_image_format="NONE",
        export_extras=True,
        export_animations=False,
        export_draco_mesh_compression_enable=False,
    )

    stats = _read_glb_stats(glb_path)
    if stats["extensionsUsed"] or stats["extensionsRequired"]:
        raise RuntimeError(
            f"{glb_path}: non-core glTF extensions emitted: "
            f"used={stats['extensionsUsed']} req={stats['extensionsRequired']}"
        )
    if stats["embeddedImages"] > 0:
        raise RuntimeError(f"{glb_path}: expected imageless GLB, found {stats['embeddedImages']} images")

    all_mats: list[bpy.types.Material] = []
    seen = set()
    stack = [root]
    while stack:
        obj = stack.pop()
        if obj.type == "MESH":
            for m in obj.data.materials:
                if m and m.name not in seen:
                    seen.add(m.name)
                    all_mats.append(m)
        stack.extend(obj.children)
    apply_cc0_preview_textures(all_mats, textures_root)
    try:
        bpy.ops.file.pack_all()
    except Exception:
        pass

    os.makedirs(os.path.dirname(blend_path), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)

    return {
        "dimensionsGltf": {
            "width": dims_gltf[0],
            "height": dims_gltf[1],
            "depth": dims_gltf[2],
        },
        "triangleCount": tris,
        "vertexCount": verts,
        **stats,
    }
