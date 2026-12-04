"""Blender 5.2 bmesh modeling, pipe sweeps, sign plates, and foliage helpers for Pereira 2050.

Coordinate contract (Blender Z-up -> glTF Y-up with `export_yup=True`):
- Blender `-Y` -> glTF `+Z` (Front / street-facing / approaching traffic side)
- Blender `+Y` -> glTF `-Z` (Rear / wall-mount plane where applicable)
- Blender `+X` -> glTF `+X` (Right when looking from front +Z? Wait: left=-X, right=+X from viewer at +Z looking toward origin)
- Blender `-X` -> glTF `-X` (Cantilever extension side over Colombian right-hand lane)
- Blender `+Z` -> glTF `+Y` (Up; ground plane at Z = 0.000 m)
"""

from __future__ import annotations

import math
import random
from dataclasses import dataclass

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector


@dataclass
class UrbanAssetResult:
    slug: str
    display_name: str
    package_id: str
    category: str
    root: bpy.types.Object
    pivot_type: str
    pivot_description: str
    dimensions_gltf: tuple[float, float, float]
    triangle_count: int
    vertex_count: int
    animatable_nodes: list[str]
    notes: str


class UrbanMeshBuilder:
    """Accumulates clean watertight sub-meshes, preserves explicit graphic UVs, and splits creases."""

    def __init__(self, materials: dict[str, bpy.types.Material]) -> None:
        self.materials = materials
        self.bm = bmesh.new()
        self.uv_layer = self.bm.loops.layers.uv.new("UVMap")
        self.mat_index_by_name: dict[str, int] = {}
        self.mat_list: list[bpy.types.Material] = []
        self._explicit_uv_faces: set[bmesh.types.BMFace] = set()

    def _mat_index(self, mat_name: str) -> int:
        if mat_name not in self.mat_index_by_name:
            idx = len(self.mat_list)
            self.mat_index_by_name[mat_name] = idx
            self.mat_list.append(self.materials[mat_name])
        return self.mat_index_by_name[mat_name]

    def _finish_submesh(
        self,
        sub: bmesh.types.BMesh,
        mat_name: str,
        xform: Matrix | None = None,
        smooth: bool = True,
        preserve_uv: bool = False,
        recalc_normals: bool = True,
    ) -> list[bmesh.types.BMFace]:
        if xform is not None:
            bmesh.ops.transform(sub, matrix=xform, verts=sub.verts)
        if recalc_normals:
            bmesh.ops.recalc_face_normals(sub, faces=sub.faces)

        mat_idx = self._mat_index(mat_name)
        vert_map: dict[bmesh.types.BMVert, bmesh.types.BMVert] = {
            v: self.bm.verts.new(v.co) for v in sub.verts
        }

        created: list[bmesh.types.BMFace] = []
        sub_uv = sub.loops.layers.uv.active
        for f in sub.faces:
            try:
                nf = self.bm.faces.new([vert_map[v] for v in f.verts])
            except ValueError:
                continue
            nf.material_index = mat_idx
            nf.smooth = smooth
            if sub_uv is not None:
                for dst_loop, src_loop in zip(nf.loops, f.loops):
                    dst_loop[self.uv_layer].uv = src_loop[sub_uv].uv
            if preserve_uv:
                self._explicit_uv_faces.add(nf)
            created.append(nf)

        sub.free()
        return created

    def add_box(
        self,
        center: tuple[float, float, float],
        size: tuple[float, float, float],
        mat_name: str,
        bevel: float = 0.0,
        bevel_segments: int = 1,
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
        if bevel > 0.0:
            bmesh.ops.bevel(
                sub,
                geom=list(sub.edges),
                offset=bevel,
                offset_type="OFFSET",
                segments=bevel_segments,
                profile=0.5,
                affect="EDGES",
            )
        rot_m = Euler(tuple(math.radians(a) for a in rot_deg), "XYZ").to_matrix().to_4x4()
        xform = Matrix.Translation(center) @ rot_m
        self._finish_submesh(sub, mat_name, xform=xform, smooth=smooth)

    def add_tube(
        self,
        p0: tuple[float, float, float],
        p1: tuple[float, float, float],
        r0: float,
        r1: float,
        segments: int,
        mat_name: str,
        cap_ends: bool = True,
        smooth: bool = True,
    ) -> None:
        v0 = Vector(p0)
        v1 = Vector(p1)
        axis = v1 - v0
        length = axis.length
        if length < 1e-6:
            return
        sub = bmesh.new()
        bmesh.ops.create_cone(
            sub,
            cap_ends=cap_ends,
            cap_tris=False,
            segments=segments,
            radius1=r0,
            radius2=r1,
            depth=length,
        )
        rot_quat = Vector((0.0, 0.0, 1.0)).rotation_difference(axis.normalized())
        mid = (v0 + v1) * 0.5
        xform = Matrix.Translation(mid) @ rot_quat.to_matrix().to_4x4()
        self._finish_submesh(sub, mat_name, xform=xform, smooth=smooth)

    def add_curved_pipe(
        self,
        points: list[tuple[float, float, float]],
        r_start: float,
        r_end: float | None,
        segments: int,
        mat_name: str,
        cap_ends: bool = True,
        smooth: bool = True,
    ) -> None:
        """Sweep a tapered circular profile along a 3D polyline using rotation-minimizing frames."""
        if len(points) < 2:
            return
        r1 = r_start if r_end is None else r_end
        pts = [Vector(p) for p in points]
        n_pts = len(pts)

        # Compute tangents at each point
        tangents: list[Vector] = []
        for i in range(n_pts):
            if i == 0:
                t = (pts[1] - pts[0]).normalized()
            elif i == n_pts - 1:
                t = (pts[-1] - pts[-2]).normalized()
            else:
                t = ((pts[i] - pts[i - 1]).normalized() + (pts[i + 1] - pts[i]).normalized())
                if t.length < 1e-6:
                    t = (pts[i + 1] - pts[i]).normalized()
                else:
                    t.normalize()
            tangents.append(t)

        # Initial frame
        t0 = tangents[0]
        ref = Vector((1.0, 0.0, 0.0)) if abs(t0.x) < 0.85 else Vector((0.0, 1.0, 0.0))
        u_vec = t0.cross(ref).normalized()
        v_vec = t0.cross(u_vec).normalized()

        sub = bmesh.new()
        rings: list[list[bmesh.types.BMVert]] = []
        for idx, (pt, tan) in enumerate(zip(pts, tangents)):
            if idx > 0:
                rot = tangents[idx - 1].rotation_difference(tan)
                u_vec = (rot @ u_vec).normalized()
                v_vec = tan.cross(u_vec).normalized()
            frac = idx / (n_pts - 1)
            rad = r_start + (r1 - r_start) * frac
            ring = []
            for s in range(segments):
                ang = 2.0 * math.pi * s / segments
                pos = pt + (u_vec * math.cos(ang) + v_vec * math.sin(ang)) * rad
                ring.append(sub.verts.new(pos))
            rings.append(ring)

        for idx in range(n_pts - 1):
            a0 = rings[idx]
            a1 = rings[idx + 1]
            for s in range(segments):
                sn = (s + 1) % segments
                sub.faces.new([a0[s], a0[sn], a1[sn], a1[s]])

        if cap_ends:
            sub.faces.new(list(reversed(rings[0])))
            sub.faces.new(rings[-1])

        self._finish_submesh(sub, mat_name, smooth=smooth)

    def add_quad_panel(
        self,
        p00: tuple[float, float, float],
        p10: tuple[float, float, float],
        p11: tuple[float, float, float],
        p01: tuple[float, float, float],
        mat_name: str,
        uvs: tuple[tuple[float, float], tuple[float, float], tuple[float, float], tuple[float, float]] = (
            (0.0, 0.0),
            (1.0, 0.0),
            (1.0, 1.0),
            (0.0, 1.0),
        ),
        smooth: bool = False,
    ) -> None:
        """Create a single textured quad preserving exact explicit UVs and winding."""
        sub = bmesh.new()
        uv_layer = sub.loops.layers.uv.new("UVMap")
        verts = [sub.verts.new(p) for p in (p00, p10, p11, p01)]
        face = sub.faces.new(verts)
        for loop, uv in zip(face.loops, uvs):
            loop[uv_layer].uv = uv
        self._finish_submesh(sub, mat_name, smooth=smooth, preserve_uv=True, recalc_normals=False)

    def add_sign_plate(
        self,
        center: tuple[float, float, float],
        radius: float,
        thickness: float,
        shape: str,
        front_mat: str,
        back_mat: str,
        edge_mat: str,
    ) -> None:
        """Build an extruded traffic sign plate facing -Y (Blender) / +Z (glTF) with upright UVs."""
        cx, cy, cz = center
        half_t = thickness * 0.5
        if shape == "octagon":
            pts_2d = [
                (radius * math.cos(math.pi / 8.0 + k * math.pi / 4.0), radius * math.sin(math.pi / 8.0 + k * math.pi / 4.0))
                for k in range(8)
            ]
            uv_scale = 0.49
        elif shape == "diamond":
            pts_2d = [(0.0, -radius), (radius, 0.0), (0.0, radius), (-radius, 0.0)]
            uv_scale = 0.46
        elif shape == "circle":
            n = 24
            pts_2d = [
                (radius * math.cos(2.0 * math.pi * k / n), radius * math.sin(2.0 * math.pi * k / n))
                for k in range(n)
            ]
            uv_scale = 0.48
        else:
            raise ValueError(f"Unsupported sign shape: {shape}")

        # Ensure CCW order in (x, z) so front face at y = cy - half_t faces -Y!
        # Check: in (x, z) plane, going around from (-x, -z) -> (+x, -z) -> (+x, +z) -> (-x, +z)
        # gives (p1-p0)x(p2-p0) = (+X)x(+Z) = -Y! That is positive signed area in (x, z).
        area2 = sum(
            pts_2d[i][0] * pts_2d[(i + 1) % len(pts_2d)][1]
            - pts_2d[(i + 1) % len(pts_2d)][0] * pts_2d[i][1]
            for i in range(len(pts_2d))
        )
        if area2 < 0:
            pts_2d = list(reversed(pts_2d))

        # Front face (-Y) with exact upright UV
        sub_f = bmesh.new()
        uv_f = sub_f.loops.layers.uv.new("UVMap")
        f_verts = [sub_f.verts.new((cx + px, cy - half_t, cz + pz)) for px, pz in pts_2d]
        f_face = sub_f.faces.new(f_verts)
        for loop, (px, pz) in zip(f_face.loops, pts_2d):
            loop[uv_f].uv = (0.5 + uv_scale * (px / radius), 0.5 + uv_scale * (pz / radius))
        self._finish_submesh(sub_f, front_mat, smooth=False, preserve_uv=True, recalc_normals=False)

        # Back face (+Y)
        sub_b = bmesh.new()
        b_verts = [sub_b.verts.new((cx + px, cy + half_t, cz + pz)) for px, pz in reversed(pts_2d)]
        sub_b.faces.new(b_verts)
        self._finish_submesh(sub_b, back_mat, smooth=False, recalc_normals=False)

        # Rim edges
        sub_e = bmesh.new()
        n = len(pts_2d)
        ring_f = [sub_e.verts.new((cx + px, cy - half_t, cz + pz)) for px, pz in pts_2d]
        ring_b = [sub_e.verts.new((cx + px, cy + half_t, cz + pz)) for px, pz in pts_2d]
        for i in range(n):
            inext = (i + 1) % n
            sub_e.faces.new([ring_f[i], ring_b[i], ring_b[inext], ring_f[inext]])
        self._finish_submesh(sub_e, edge_mat, smooth=False, recalc_normals=True)

    def add_foliage_cluster(
        self,
        center: tuple[float, float, float],
        radii: tuple[float, float, float],
        mat_name: str,
        seed: int,
        subdiv: int = 1,
        noise_amp: float = 0.18,
        smooth: bool = False,
    ) -> None:
        """Create a lightweight organic canopy cluster with deterministic vertex variation."""
        rng = random.Random(seed)
        sub = bmesh.new()
        bmesh.ops.create_icosphere(sub, subdivisions=subdiv, radius=1.0)
        rx, ry, rz = radii
        for v in sub.verts:
            jitter = 1.0 + rng.uniform(-noise_amp, noise_amp)
            v.co.x *= rx * jitter
            v.co.y *= ry * jitter
            v.co.z *= rz * (1.0 + rng.uniform(-noise_amp * 0.7, noise_amp * 0.7))
        self._finish_submesh(sub, mat_name, xform=Matrix.Translation(center), smooth=smooth)

    def _project_metric_uvs(self) -> None:
        """Assign box-projected metre UVs to faces without explicit graphic UV mapping."""
        for face in self.bm.faces:
            if face in self._explicit_uv_faces:
                continue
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
        sharp_angle_deg: float = 42.0,
        all_smooth: bool = False,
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
                elif f0.smooth and f1.smooth:
                    if f0.normal.length > 1e-6 and f1.normal.length > 1e-6:
                        if f0.normal.angle(f1.normal) > angle_rad:
                            split_edges.append(edge)
                elif f0.smooth != f1.smooth:
                    split_edges.append(edge)
        if split_edges:
            bmesh.ops.split_edges(self.bm, edges=split_edges)

        mesh = bpy.data.meshes.new(f"{obj_name}_mesh")
        # Keep per-face smooth flags before freeing bmesh
        smooth_flags = [f.smooth for f in self.bm.faces]
        self.bm.to_mesh(mesh)
        self.bm.free()

        for mat in self.mat_list:
            mesh.materials.append(mat)
        for poly, sm in zip(mesh.polygons, smooth_flags):
            poly.use_smooth = True if all_smooth else sm

        obj = bpy.data.objects.new(obj_name, mesh)
        collection.objects.link(obj)
        return obj


def make_empty_node(
    name: str,
    collection: bpy.types.Collection,
    location: tuple[float, float, float] = (0.0, 0.0, 0.0),
    parent: bpy.types.Object | None = None,
) -> bpy.types.Object:
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_type = "PLAIN_AXES"
    obj.empty_display_size = 0.25
    obj.location = location
    collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj


def measure_hierarchy_bounds(root: bpy.types.Object) -> tuple[Vector, Vector]:
    """Compute world-space AABB across all mesh children of `root`."""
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


def count_hierarchy_triangles(root: bpy.types.Object) -> tuple[int, int]:
    """Return (total_triangles, total_vertices) across all mesh descendants of `root`."""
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
