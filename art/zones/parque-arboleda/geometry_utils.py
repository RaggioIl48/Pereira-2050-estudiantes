"""Shared Blender 5.2 metric bmesh builders, terrain/road verification & Core glTF 2.0 export for Parque Arboleda sector."""

from __future__ import annotations

import hashlib
import json
import math
import os
import struct

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector
from mathutils.geometry import tessellate_polygon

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
    ax, az = anchor_world
    return [(wx - ax, -(wz - az)) for wx, wz in pts_world]


def world_xyz_to_blender(
    wx: float,
    wy: float,
    wz: float,
    anchor_xz: tuple[float, float],
) -> tuple[float, float, float]:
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
            if miter.length > abs(inset_m) * 2.2:
                miter = miter.normalized() * (abs(inset_m) * 2.2)
        p_new = p_curr + miter
        out.append((p_new.x, p_new.y))
    return out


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
    """Checks non-pedestrian carriageway & building footprint clearances for the Parque Arboleda sector."""

    def __init__(self, world: dict, bbox_xz: tuple[float, float, float, float] = (1020.0, 1380.0, 600.0, 960.0)) -> None:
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


class ArboledaMeshBuilder:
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

    def add_beam(
        self,
        p0: tuple[float, float, float],
        p1: tuple[float, float, float],
        w: float,
        h: float,
        mat_name: str,
    ) -> None:
        v0, v1 = Vector(p0), Vector(p1)
        delta = v1 - v0
        length = delta.length
        if length < 1e-6:
            return
        mid = (v0 + v1) * 0.5
        quat = Vector((1.0, 0.0, 0.0)).rotation_difference(delta.normalized())
        xform = Matrix.Translation(mid) @ quat.to_matrix().to_4x4()
        sub = bmesh.new()
        bmesh.ops.create_cube(sub, size=1.0)
        for v in sub.verts:
            v.co.x *= length
            v.co.y *= w
            v.co.z *= h
        self._commit_submesh(sub, mat_name, xform=xform, smooth=False)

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
        clip_concave: bool = False,
    ) -> None:
        ccw = ensure_ccw(pts_xy)
        n = len(ccw)
        if n < 3 or z1 <= z0 + 1e-5:
            return
        sub = bmesh.new()
        bot = [sub.verts.new((x, y, z0)) for x, y in ccw]
        top = [sub.verts.new((x, y, z1)) for x, y in ccw]
        if clip_concave:
            tris = tessellate_polygon([[Vector((x, y, 0.0)) for x, y in ccw]])
            for i0, i1, i2 in tris:
                sub.faces.new([top[i0], top[i1], top[i2]])
                sub.faces.new([bot[i2], bot[i1], bot[i0]])
        else:
            f_bot = sub.faces.new(list(reversed(bot)))
            f_top = sub.faces.new(top)
            bmesh.ops.triangulate(sub, faces=[f_bot, f_top])
        for i in range(n):
            j = (i + 1) % n
            sub.faces.new([bot[i], bot[j], top[j], top[i]])
        self._commit_submesh(sub, mat_name, smooth=False, recalc_normals=True)

    def add_polygon_ring(
        self,
        outer_xy: list[tuple[float, float]],
        thickness_m: float,
        z0: float,
        z1: float,
        mat_name: str,
    ) -> None:
        ccw_out = ensure_ccw(outer_xy)
        ccw_in = inset_polygon(ccw_out, thickness_m)
        n = len(ccw_out)
        if n < 3 or z1 <= z0 + 1e-5:
            return
        sub = bmesh.new()
        bo = [sub.verts.new((x, y, z0)) for x, y in ccw_out]
        to = [sub.verts.new((x, y, z1)) for x, y in ccw_out]
        bi = [sub.verts.new((x, y, z0)) for x, y in ccw_in]
        ti = [sub.verts.new((x, y, z1)) for x, y in ccw_in]
        for i in range(n):
            j = (i + 1) % n
            sub.faces.new([bo[i], bo[j], to[j], to[i]])
            sub.faces.new([bi[j], bi[i], ti[i], ti[j]])
            sub.faces.new([to[i], to[j], ti[j], ti[i]])
            sub.faces.new([bo[j], bo[i], bi[i], bi[j]])
        self._commit_submesh(sub, mat_name, smooth=False, recalc_normals=True)

    def add_stair_flight(
        self,
        p0_world_xyz: tuple[float, float, float],
        p1_world_xyz: tuple[float, float, float],
        anchor_xz: tuple[float, float],
        width: float,
        steps: int,
        step_mat: str,
        rail_mat: str | None = None,
        base_drop_m: float = 0.50,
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
                lat = side * (sign * (width * 0.5 + 0.05))
                self.add_beam(tuple(b0 + lat + Vector((0, 0, 0.90))), tuple(b1 + lat + Vector((0, 0, 0.90))), 0.05, 0.05, rail_mat)
                for k in (0, steps // 2, steps):
                    p = b0.lerp(b1, k / steps) + lat
                    self.add_box((p.x, p.y, p.z + 0.45), (0.05, 0.05, 0.90), rail_mat)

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
        c0l, c0r = b0 - side * hw, b0 + side * hw
        c1l, c1r = b1 - side * hw, b1 + side * hw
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
                self.add_box((pt.x, pt.y, pt.z + 0.015), (0.60, width * 0.94, 0.03), tactile_mat, rot_deg=(0.0, 0.0, yaw_deg))

        if rail_mat:
            for sign in (-1.0, 1.0):
                lat = side * (sign * (hw - 0.06))
                self.add_beam(tuple(b0 + lat + Vector((0, 0, 0.90))), tuple(b1 + lat + Vector((0, 0, 0.90))), 0.05, 0.05, rail_mat)
                for t in (0.0, 0.5, 1.0):
                    p = b0.lerp(b1, t) + lat
                    self.add_box((p.x, p.y, p.z + 0.45), (0.05, 0.05, 0.90), rail_mat)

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
    return {
        "sha256": sha256,
        "sizeBytes": len(data),
        "nodes": nodes,
        "nodeCount": len(nodes),
        "materials": materials,
        "embeddedImages": len(doc.get("images", [])),
        "extensionsUsed": doc.get("extensionsUsed", []),
        "extensionsRequired": doc.get("extensionsRequired", []),
    }


def export_glb_and_blend(
    root: bpy.types.Object,
    glb_path: str,
    blend_path: str,
    textures_root: str,
    normalize_pivot: bool = True,
) -> dict:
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
        export_materials="EXPORT",
        export_image_format="NONE",
        export_draco_mesh_compression_enable=False,
    )

    stats = _read_glb_stats(glb_path)
    if stats["embeddedImages"] != 0:
        raise RuntimeError(f"{glb_path}: expected 0 embedded images, found {stats['embeddedImages']}")
    if stats["extensionsUsed"] or stats["extensionsRequired"]:
        raise RuntimeError(
            f"{glb_path}: disallowed glTF extensions: used={stats['extensionsUsed']} req={stats['extensionsRequired']}"
        )

    all_mats: list[bpy.types.Material] = []
    seen_mats = set()
    stack = [root]
    while stack:
        obj = stack.pop()
        if obj.type == "MESH":
            for mat in obj.data.materials:
                if mat and mat.name not in seen_mats:
                    seen_mats.add(mat.name)
                    all_mats.append(mat)
        stack.extend(obj.children)
    apply_cc0_preview_textures(all_mats, textures_root)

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
