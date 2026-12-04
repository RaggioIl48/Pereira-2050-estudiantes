"""Shared Blender 5.2 metric bmesh builders, terrain/road verification & Core glTF 2.0 export for La Rebeca sector.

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


def blender_xy_to_world_xz(
    bx: float,
    by: float,
    anchor_xz: tuple[float, float],
) -> tuple[float, float]:
    ax, az = anchor_xz
    return (ax + bx, az - by)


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


def _clip_halfplane_x(
    poly: list[tuple[float, float]],
    x_bound: float,
    keep_le: bool,
) -> list[tuple[float, float]]:
    if len(poly) < 3:
        return []

    def inside(p: tuple[float, float]) -> bool:
        return p[0] <= x_bound + 1e-6 if keep_le else p[0] >= x_bound - 1e-6

    def intersect(a: tuple[float, float], b: tuple[float, float]) -> tuple[float, float]:
        dx = b[0] - a[0]
        if abs(dx) < 1e-9:
            return (x_bound, a[1])
        t = max(0.0, min(1.0, (x_bound - a[0]) / dx))
        return (x_bound, a[1] + (b[1] - a[1]) * t)

    out: list[tuple[float, float]] = []
    prev = poly[-1]
    prev_in = inside(prev)
    for curr in poly:
        curr_in = inside(curr)
        if curr_in:
            if not prev_in:
                out.append(intersect(prev, curr))
            out.append(curr)
        elif prev_in:
            out.append(intersect(prev, curr))
        prev = curr
        prev_in = curr_in

    cleaned: list[tuple[float, float]] = []
    for p in out:
        if not cleaned or math.hypot(p[0] - cleaned[-1][0], p[1] - cleaned[-1][1]) > 1e-4:
            cleaned.append(p)
    if len(cleaned) >= 2 and math.hypot(cleaned[0][0] - cleaned[-1][0], cleaned[0][1] - cleaned[-1][1]) <= 1e-4:
        cleaned.pop()
    return cleaned if len(cleaned) >= 3 else []


def clip_polygon_x_band(
    poly: list[tuple[float, float]],
    x_min: float | None = None,
    x_max: float | None = None,
) -> list[tuple[float, float]]:
    """Sutherland-Hodgman clip of a 2D polygon to [x_min, x_max]."""
    pts = list(poly)
    if x_min is not None:
        pts = _clip_halfplane_x(pts, x_min, keep_le=False)
    if x_max is not None:
        pts = _clip_halfplane_x(pts, x_max, keep_le=True)
    return ensure_ccw(pts) if len(pts) >= 3 else []


def _seg_dist_2d(px: float, pz: float, ax: float, az: float, bx: float, bz: float) -> float:
    dx, dz = bx - ax, bz - az
    l2 = dx * dx + dz * dz
    if l2 <= 1e-9:
        return math.hypot(px - ax, pz - az)
    t = max(0.0, min(1.0, ((px - ax) * dx + (pz - az) * dz) / l2))
    return math.hypot(px - (ax + t * dx), pz - (az + t * dz))


def _point_in_poly_dicts(x: float, z: float, poly: list[dict]) -> bool:
    inside = False
    n = len(poly)
    j = n - 1
    for i in range(n):
        ax, az = poly[i]["x"], poly[i]["z"]
        bx, bz = poly[j]["x"], poly[j]["z"]
        if (az > z) != (bz > z) and x < ((bx - ax) * (z - az)) / (bz - az) + ax:
            inside = not inside
        j = i
    return inside


def _point_in_poly_tuples(x: float, z: float, poly: list[tuple[float, float]]) -> bool:
    inside = False
    n = len(poly)
    j = n - 1
    for i in range(n):
        ax, az = poly[i]
        bx, bz = poly[j]
        if (az > z) != (bz > z) and x < ((bx - ax) * (z - az)) / (bz - az) + ax:
            inside = not inside
        j = i
    return inside


class TerrainSampler:
    """Exact heightAt() reader matching src/domain/terrain.ts from terrain.bin."""

    def __init__(self, world: dict, terrain_bin_path: str) -> None:
        with open(terrain_bin_path, "rb") as fh:
            raw = fh.read()
        dec = struct.unpack("<" + "h" * (len(raw) // 2), raw)
        meta = world["terrain"]
        bounds = world["meta"]["bounds"]
        self.cols: int = meta["cols"]
        self.rows: int = meta["rows"]
        self.cell_size: float = float(meta["cellSize"])
        self.min_x: float = float(bounds["minX"])
        self.min_z: float = float(bounds["minZ"])
        self.heights: list[float] = [v / 10.0 for v in dec]

    def height_at(self, wx: float, wz: float) -> float:
        max_col = self.cols - 1
        max_row = self.rows - 1
        gx = max(0.0, min(max_col, (wx - self.min_x) / self.cell_size))
        gz = max(0.0, min(max_row, (wz - self.min_z) / self.cell_size))
        col = min(max_col - 1, int(gx))
        row = min(max_row - 1, int(gz))
        fx = gx - col
        fz = gz - row
        at = lambda c, r: self.heights[r * self.cols + c]
        if fx + fz <= 1.0:
            return at(col, row) * (1.0 - fx - fz) + at(col + 1, row) * fx + at(col, row + 1) * fz
        return at(col + 1, row + 1) * (fx + fz - 1.0) + at(col + 1, row) * (1.0 - fz) + at(col, row + 1) * (1.0 - fx)


class RoadClearanceChecker:
    """Checks non-pedestrian carriageway & building footprint clearances for the La Rebeca sector."""

    def __init__(self, world: dict, bbox_xz: tuple[float, float, float, float] = (1340.0, 1780.0, 520.0, 960.0)) -> None:
        x0, x1, z0, z1 = bbox_xz
        self.roads = [
            r for r in world.get("roads", [])
            if not r.get("bridge")
            and any(x0 <= n["position"]["x"] <= x1 and z0 <= n["position"]["z"] <= z1 for n in r["nodes"])
        ]
        self.non_ped_roads = [r for r in self.roads if r["type"] != "peatonal"]
        self.buildings = [
            b for b in world.get("buildings", [])
            if any(x0 <= p["x"] <= x1 and z0 <= p["z"] <= z1 for p in b["footprint"])
        ]

    def clearances(self, wx: float, wz: float) -> tuple[float, float, str]:
        veh_clear = float("inf")
        ped_clear = float("inf")
        worst_veh = ""
        for r in self.roads:
            hw = r["width"] * 0.5
            nodes = r["nodes"]
            for i in range(1, len(nodes)):
                a = nodes[i - 1]["position"]
                b = nodes[i]["position"]
                d = _seg_dist_2d(wx, wz, a["x"], a["z"], b["x"], b["z"]) - hw
                if r["type"] == "peatonal":
                    if d < ped_clear:
                        ped_clear = d
                else:
                    if d < veh_clear:
                        veh_clear = d
                        worst_veh = r["id"]
        return veh_clear, ped_clear, worst_veh

    def inside_building(self, wx: float, wz: float) -> str | None:
        for b in self.buildings:
            if _point_in_poly_dicts(wx, wz, b["footprint"]):
                return b["id"]
        return None

    def make_safe_park_polygon_world(
        self,
        raw_poly_world: list[tuple[float, float]],
        min_clearance: float = 1.05,
        step_m: float = 3.00,
    ) -> list[tuple[float, float]]:
        """Subdivide OSM park polygon and pull points radially toward centroid to clear all carriageways."""
        ccw = ensure_ccw(raw_poly_world)
        n = len(ccw)
        cx = sum(p[0] for p in ccw) / n
        cz = sum(p[1] for p in ccw) / n

        dense: list[tuple[float, float]] = []
        for i in range(n):
            a = ccw[i]
            b = ccw[(i + 1) % n]
            seg_len = math.hypot(b[0] - a[0], b[1] - a[1])
            steps = max(1, int(math.ceil(seg_len / step_m)))
            for k in range(steps):
                t = k / steps
                px = a[0] + (b[0] - a[0]) * t
                pz = a[1] + (b[1] - a[1]) * t
                c, _, _ = self.clearances(px, pz)
                if c >= min_clearance:
                    dense.append((px, pz))
                    continue
                # Pull radially toward centroid (preserves star-shaped angular order -> zero foldbacks)
                vx, vz = cx - px, cz - pz
                vl = math.hypot(vx, vz) or 1.0
                ux, uz = vx / vl, vz / vl
                for s in range(1, 300):
                    dist = s * 0.15
                    if dist >= vl * 0.95:
                        break
                    tx, tz = px + ux * dist, pz + uz * dist
                    tc, _, _ = self.clearances(tx, tz)
                    if tc >= min_clearance and _point_in_poly_tuples(tx, tz, ccw):
                        dense.append((tx, tz))
                        break

        # Remove points too close together (< 2.2 m) while preserving overall shape
        simplified: list[tuple[float, float]] = []
        for p in dense:
            if not simplified or math.hypot(p[0] - simplified[-1][0], p[1] - simplified[-1][1]) >= 2.20:
                simplified.append(p)
        if len(simplified) >= 2 and math.hypot(simplified[0][0] - simplified[-1][0], simplified[0][1] - simplified[-1][1]) < 2.20:
            simplified.pop()

        # Final chord verification: bisect any edge whose midpoint drops below min_clearance
        for _ in range(3):
            refined: list[tuple[float, float]] = []
            m = len(simplified)
            for i in range(m):
                a = simplified[i]
                b = simplified[(i + 1) % m]
                refined.append(a)
                mx, mz = (a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5
                c, _, _ = self.clearances(mx, mz)
                if c < min_clearance:
                    vx, vz = cx - mx, cz - mz
                    vl = math.hypot(vx, vz) or 1.0
                    for s in range(1, 200):
                        tx, tz = mx + (vx / vl) * (s * 0.15), mz + (vz / vl) * (s * 0.15)
                        tc, _, _ = self.clearances(tx, tz)
                        if tc >= min_clearance + 0.10:
                            refined.append((tx, tz))
                            break
            simplified = refined
        return ensure_ccw(simplified)

    def verify_object_vertices(
        self,
        root: bpy.types.Object,
        anchor_xz: tuple[float, float],
        min_clearance: float = 0.85,
        label: str = "asset",
    ) -> float:
        """Verify every mesh vertex has >= min_clearance from all non-pedestrian carriageways."""
        bpy.context.view_layer.update()
        worst = float("inf")
        worst_info = ""
        violations = 0
        stack = [root]
        while stack:
            obj = stack.pop()
            if obj.type == "MESH":
                mat = obj.matrix_world
                for v in obj.data.vertices:
                    wco = mat @ v.co
                    wx = wco.x + anchor_xz[0]
                    wz = -wco.y + anchor_xz[1]
                    c, _, rid = self.clearances(wx, wz)
                    if c < worst:
                        worst = c
                        worst_info = f"({wx:.2f}, {wz:.2f}) from {rid}"
                    if c < min_clearance:
                        violations += 1
            stack.extend(obj.children)
        if violations > 0:
            raise RuntimeError(
                f"{label}: {violations} vertices have < {min_clearance:.2f} m carriageway clearance! "
                f"worst={worst:.3f} m at {worst_info}"
            )
        return worst


def _polyline_frames_2d(pts_xy: list[tuple[float, float]]) -> list[tuple[Vector, Vector]]:
    n = len(pts_xy)
    frames: list[tuple[Vector, Vector]] = []
    for i in range(n):
        p = Vector((pts_xy[i][0], pts_xy[i][1], 0.0))
        if i == 0:
            t = Vector((pts_xy[1][0], pts_xy[1][1], 0.0)) - p
        elif i == n - 1:
            t = p - Vector((pts_xy[-2][0], pts_xy[-2][1], 0.0))
        else:
            t0 = p - Vector((pts_xy[i - 1][0], pts_xy[i - 1][1], 0.0))
            t1 = Vector((pts_xy[i + 1][0], pts_xy[i + 1][1], 0.0)) - p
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
        if 0 < i < n - 1:
            t_seg = Vector((pts_xy[i + 1][0] - pts_xy[i][0], pts_xy[i + 1][1] - pts_xy[i][1], 0.0))
            if t_seg.length > 1e-6:
                t_seg.normalize()
                n_seg = Vector((t_seg.y, -t_seg.x, 0.0))
                denom = max(0.55, side.dot(n_seg))
                side = side * (1.0 / denom)
        frames.append((t, side))
    return frames


class LaRebecaMeshBuilder:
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

    def add_sphere(
        self,
        center: tuple[float, float, float],
        radii: tuple[float, float, float],
        segments: int,
        ring_count: int,
        mat_name: str,
        smooth: bool = True,
    ) -> None:
        sub = bmesh.new()
        bmesh.ops.create_uvsphere(sub, u_segments=segments, v_segments=ring_count, radius=1.0)
        rx, ry, rz = radii
        for v in sub.verts:
            v.co.x *= rx
            v.co.y *= ry
            v.co.z *= rz
        self._commit_submesh(sub, mat_name, xform=Matrix.Translation(center), smooth=smooth)

    def add_tube(
        self,
        p0: tuple[float, float, float],
        p1: tuple[float, float, float],
        r0: float,
        r1: float,
        segments: int,
        mat_name: str,
        smooth: bool = True,
    ) -> None:
        v0, v1 = Vector(p0), Vector(p1)
        axis = v1 - v0
        length = axis.length
        if length < 1e-6:
            return
        sub = bmesh.new()
        bmesh.ops.create_cone(
            sub,
            cap_ends=True,
            cap_tris=False,
            segments=segments,
            radius1=r0,
            radius2=r1,
            depth=length,
        )
        rot_quat = Vector((0.0, 0.0, 1.0)).rotation_difference(axis.normalized())
        mid = (v0 + v1) * 0.5
        xform = Matrix.Translation(mid) @ rot_quat.to_matrix().to_4x4()
        self._commit_submesh(sub, mat_name, xform=xform, smooth=smooth)

    def add_ring(
        self,
        center_xy: tuple[float, float],
        r_in: float,
        r_out: float,
        z0: float,
        z1: float,
        segments: int,
        mat_name: str,
        smooth: bool = True,
    ) -> None:
        cx, cy = center_xy
        sub = bmesh.new()
        ob, ot, ib, it = [], [], [], []
        for i in range(segments):
            ang = 2.0 * math.pi * (i / segments)
            ca, sa = math.cos(ang), math.sin(ang)
            ob.append(sub.verts.new((cx + ca * r_out, cy + sa * r_out, z0)))
            ot.append(sub.verts.new((cx + ca * r_out, cy + sa * r_out, z1)))
            ib.append(sub.verts.new((cx + ca * r_in, cy + sa * r_in, z0)))
            it.append(sub.verts.new((cx + ca * r_in, cy + sa * r_in, z1)))
        for i in range(segments):
            j = (i + 1) % segments
            sub.faces.new([ob[i], ob[j], ot[j], ot[i]])
            sub.faces.new([ib[j], ib[i], it[i], it[j]])
            sub.faces.new([it[i], ot[i], ot[j], it[j]])
            sub.faces.new([ob[i], ib[i], ib[j], ob[j]])
        self._commit_submesh(sub, mat_name, smooth=smooth, recalc_normals=True)

    def add_loft_rings(
        self,
        rings_spec: list[tuple[float, float, float, float, float]],
        segments: int,
        mat_name: str,
        smooth: bool = True,
        cap_bottom: bool = True,
        cap_top: bool = True,
    ) -> None:
        """Loft elliptical rings: list of (cx, cy, z, rx, ry) from bottom to top."""
        if len(rings_spec) < 2:
            return
        sub = bmesh.new()
        rings: list[list[bmesh.types.BMVert]] = []
        for cx, cy, z, rx, ry in rings_spec:
            ring = []
            for i in range(segments):
                ang = 2.0 * math.pi * (i / segments)
                ring.append(sub.verts.new((cx + math.cos(ang) * rx, cy + math.sin(ang) * ry, z)))
            rings.append(ring)
        for k in range(len(rings) - 1):
            r0, r1 = rings[k], rings[k + 1]
            for i in range(segments):
                j = (i + 1) % segments
                sub.faces.new([r0[i], r0[j], r1[j], r1[i]])
        if cap_bottom:
            fb = sub.faces.new(list(reversed(rings[0])))
            bmesh.ops.triangulate(sub, faces=[fb])
        if cap_top:
            ft = sub.faces.new(rings[-1])
            bmesh.ops.triangulate(sub, faces=[ft])
        self._commit_submesh(sub, mat_name, smooth=smooth, recalc_normals=True)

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
        if n < 3 or abs(polygon_signed_area(ccw)) < 1e-4:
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
        v0, v1 = Vector(p0), Vector(p1)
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
            rings.append([
                sub.verts.new((p_l.x, p_l.y, by_z)),
                sub.verts.new((p_r.x, p_r.y, by_z)),
                sub.verts.new((p_r.x, p_r.y, ty)),
                sub.verts.new((p_l.x, p_l.y, ty)),
            ])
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
            pts_cap = [world_xyz_to_blender(wx, ty + 0.05, wz, anchor_xz) for (wx, wz), ty in zip(points_world_xz, top_ys)]
            cap_prof = [
                (-(ht + 0.05), -0.05),
                ((ht + 0.05), -0.05),
                ((ht + 0.05), 0.08),
                (-(ht + 0.05), 0.08),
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
        rail_mat: str | None = None,
        base_drop_m: float = 0.45,
        rail_offset: float = 0.06,
    ) -> None:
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
        if rail_mat:
            for sign in (-1.0, 1.0):
                lat = side * (sign * (width * 0.5 + rail_offset))
                r0 = b0 + lat + Vector((0.0, 0.0, 0.92))
                r1 = b1 + lat + Vector((0.0, 0.0, 0.92))
                self.add_beam(tuple(r0), tuple(r1), 0.05, 0.05, rail_mat)
                for k in (0, steps // 2, steps):
                    t = k / steps
                    p = b0.lerp(b1, t) + lat
                    self.add_box((p.x, p.y, p.z + 0.46), (0.05, 0.05, 0.92), rail_mat)

    def add_ramp(
        self,
        p0_world_xyz: tuple[float, float, float],
        p1_world_xyz: tuple[float, float, float],
        anchor_xz: tuple[float, float],
        width: float,
        deck_mat: str,
        rail_mat: str | None = None,
        base_wy: float | None = None,
        tactile_mat: str | None = None,
    ) -> None:
        """Solid sloped accessible ramp from p0 to p1 with optional handrails & tactile ends."""
        b0 = Vector(world_xyz_to_blender(*p0_world_xyz, anchor_xz))
        b1 = Vector(world_xyz_to_blender(*p1_world_xyz, anchor_xz))
        delta = b1 - b0
        horiz = Vector((delta.x, delta.y, 0.0))
        length = horiz.length
        if length < 0.3:
            return
        fwd = horiz.normalized()
        side = Vector((fwd.y, -fwd.x, 0.0))
        hw = width * 0.5
        bot_z = base_wy if base_wy is not None else min(b0.z, b1.z) - 0.50

        sub = bmesh.new()
        c0l = b0 - side * hw
        c0r = b0 + side * hw
        c1l = b1 - side * hw
        c1r = b1 + side * hw
        v_bl0 = sub.verts.new((c0l.x, c0l.y, bot_z))
        v_br0 = sub.verts.new((c0r.x, c0r.y, bot_z))
        v_bl1 = sub.verts.new((c1l.x, c1l.y, bot_z))
        v_br1 = sub.verts.new((c1r.x, c1r.y, bot_z))
        v_tl0 = sub.verts.new((c0l.x, c0l.y, b0.z))
        v_tr0 = sub.verts.new((c0r.x, c0r.y, b0.z))
        v_tl1 = sub.verts.new((c1l.x, c1l.y, b1.z))
        v_tr1 = sub.verts.new((c1r.x, c1r.y, b1.z))
        sub.faces.new([v_tl0, v_tr0, v_tr1, v_tl1])
        sub.faces.new([v_bl0, v_bl1, v_br1, v_br0])
        sub.faces.new([v_bl0, v_br0, v_tr0, v_tl0])
        sub.faces.new([v_br1, v_bl1, v_tl1, v_tr1])
        sub.faces.new([v_bl1, v_bl0, v_tl0, v_tl1])
        sub.faces.new([v_br0, v_br1, v_tr1, v_tr0])
        self._commit_submesh(sub, deck_mat, smooth=False, recalc_normals=True)

        if tactile_mat:
            yaw_deg = math.degrees(math.atan2(fwd.y, fwd.x))
            for pt in (b0, b1):
                self.add_box((pt.x, pt.y, pt.z + 0.015), (0.65, width * 0.94, 0.03), tactile_mat, rot_deg=(0.0, 0.0, yaw_deg))

        if rail_mat:
            for sign in (-1.0, 1.0):
                lat = side * (sign * (hw - 0.06))
                self.add_beam(tuple(b0 + lat + Vector((0, 0, 0.90))), tuple(b1 + lat + Vector((0, 0, 0.90))), 0.05, 0.05, rail_mat)
                for t in (0.0, 0.5, 1.0):
                    p = b0.lerp(b1, t) + lat
                    self.add_box((p.x, p.y, p.z + 0.45), (0.05, 0.05, 0.90), rail_mat)

    def add_curved_bench(
        self,
        center_xy: tuple[float, float],
        radius: float,
        z_base: float,
        angle_deg: float,
        arc_deg: float = 28.0,
        segments: int = 4,
    ) -> None:
        """Curved concrete plinth + teak timber seat & backrest around a circular plaza."""
        cx, cy = center_xy
        for i in range(segments):
            t0 = angle_deg - arc_deg * 0.5 + arc_deg * (i / segments)
            t1 = angle_deg - arc_deg * 0.5 + arc_deg * ((i + 1) / segments)
            tm = math.radians((t0 + t1) * 0.5)
            seg_len = max(0.35, radius * math.radians(t1 - t0)) + 0.03
            bx = cx + math.cos(tm) * radius
            by = cy + math.sin(tm) * radius
            yaw = math.degrees(tm) + 90.0
            self.add_box((bx, by, z_base + 0.21), (seg_len, 0.62, 0.42), "Concrete_d8d4cc", rot_deg=(0.0, 0.0, yaw))
            self.add_box((bx, by, z_base + 0.45), (seg_len * 0.96, 0.56, 0.06), "Wood_8b5e3c", rot_deg=(0.0, 0.0, yaw))
            # Outer backrest slat
            bx_r = cx + math.cos(tm) * (radius + 0.26)
            by_r = cy + math.sin(tm) * (radius + 0.26)
            self.add_box((bx_r, by_r, z_base + 0.72), (seg_len * 0.94, 0.07, 0.24), "Wood_8b5e3c", rot_deg=(0.0, 0.0, yaw))

    def _project_metric_uvs(self) -> None:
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
                if f0.material_index != f1.material_index or f0.smooth != f1.smooth:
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
    if stats["sizeBytes"] >= 250 * 1024:
        raise RuntimeError(f"{glb_path}: size {stats['sizeBytes']} B exceeds 250 KB limit")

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
