"""Blender 5.2 bmesh modeling helpers for Pereira 2050 Street Visual Kit.

Coordinate contract (Blender Z-up -> glTF Y-up via export_yup=True):
- Blender +X -> glTF +X (along curb / road tangent or width)
- Blender -Y -> glTF +Z (street-facing / forward direction)
- Blender +Y -> glTF -Z (into sidewalk / rear direction)
- Blender +Z -> glTF +Y (Up; ground/road datum at Z = 0.000 m)
- Scale: 1.0 Blender unit = 1.0 m
"""

from __future__ import annotations

import math
from dataclasses import dataclass

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector


@dataclass
class StreetAssetResult:
    slug: str
    display_name: str
    category: str
    root: bpy.types.Object
    pivot_type: str
    pivot_description: str
    dimensions_gltf: tuple[float, float, float]
    triangle_count: int
    vertex_count: int
    notes: str


class StreetMeshBuilder:
    """Watertight bmesh builder with explicit UVs, metric box UVs, and sharp-edge splitting."""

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
        smooth: bool = False,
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
        preserve_uv: bool = False,
    ) -> list[bmesh.types.BMFace]:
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
        faces = self._finish_submesh(sub, mat_name, xform=xform, smooth=smooth, preserve_uv=preserve_uv)
        if preserve_uv:
            # Map top face cleanly [0..1] when planar decal or marking box
            min_x = center[0] - sx * 0.5
            min_y = center[1] - sy * 0.5
            for f in faces:
                for loop in f.loops:
                    co = loop.vert.co
                    loop[self.uv_layer].uv = (
                        (co.x - min_x) / max(sx, 1e-6),
                        (co.y - min_y) / max(sy, 1e-6),
                    )
        return faces

    def add_cylinder(
        self,
        center: tuple[float, float, float],
        r_bottom: float,
        r_top: float,
        depth: float,
        segments: int,
        mat_name: str,
        smooth: bool = True,
        planar_top_uv_radius: float | None = None,
    ) -> list[bmesh.types.BMFace]:
        sub = bmesh.new()
        bmesh.ops.create_cone(
            sub,
            cap_ends=True,
            cap_tris=False,
            segments=segments,
            radius1=r_bottom,
            radius2=r_top,
            depth=depth,
        )
        faces = self._finish_submesh(
            sub,
            mat_name,
            xform=Matrix.Translation(center),
            smooth=smooth,
            preserve_uv=planar_top_uv_radius is not None,
        )
        if planar_top_uv_radius is not None:
            r = max(planar_top_uv_radius, 1e-6)
            for f in faces:
                for loop in f.loops:
                    co = loop.vert.co
                    loop[self.uv_layer].uv = (
                        0.5 + (co.x - center[0]) / (2.0 * r),
                        0.5 + (co.y - center[1]) / (2.0 * r),
                    )
        return faces

    def add_extruded_polygon_2d(
        self,
        pts_xy: list[tuple[float, float]],
        z_bottom: float,
        z_top: float,
        mat_name: str,
        uv_bounds: tuple[float, float, float, float] | None = None,
    ) -> None:
        """Extrude a 2D CCW polygon in Blender XY cleanly from z_bottom to z_top."""
        area2 = sum(
            pts_xy[i][0] * pts_xy[(i + 1) % len(pts_xy)][1]
            - pts_xy[(i + 1) % len(pts_xy)][0] * pts_xy[i][1]
            for i in range(len(pts_xy))
        )
        if area2 < 0:
            pts_xy = list(reversed(pts_xy))

        sub = bmesh.new()
        uv_l = sub.loops.layers.uv.new("UVMap")
        bot_v = [sub.verts.new((x, y, z_bottom)) for x, y in pts_xy]
        top_v = [sub.verts.new((x, y, z_top)) for x, y in pts_xy]
        sub.faces.new(list(reversed(bot_v)))
        sub.faces.new(top_v)
        n = len(pts_xy)
        for i in range(n):
            inext = (i + 1) % n
            sub.faces.new([bot_v[i], bot_v[inext], top_v[inext], top_v[i]])

        bmesh.ops.triangulate(sub, faces=sub.faces[:])
        if uv_bounds is not None:
            min_x, max_x, min_y, max_y = uv_bounds
            dx = max(max_x - min_x, 1e-6)
            dy = max(max_y - min_y, 1e-6)
            for f in sub.faces:
                for loop in f.loops:
                    co = loop.vert.co
                    loop[uv_l].uv = ((co.x - min_x) / dx, (co.y - min_y) / dy)

        self._finish_submesh(
            sub,
            mat_name,
            smooth=False,
            preserve_uv=uv_bounds is not None,
            recalc_normals=True,
        )

    def add_profile_extrusion_x(
        self,
        profiles: list[tuple[float, list[tuple[float, float]]]],
        mat_name: str,
        cap_ends: bool = True,
        smooth_indices: set[int] | None = None,
    ) -> None:
        """Loft a closed 2D (y, z) cross-section across ordered X stations.

        Each station is `(x, [(y0, z0), (y1, z1), ...])` with identical point counts.
        """
        assert len(profiles) >= 2
        n_pts = len(profiles[0][1])
        sub = bmesh.new()
        rings: list[list[bmesh.types.BMVert]] = []
        for x, yz_list in profiles:
            assert len(yz_list) == n_pts
            rings.append([sub.verts.new((x, y, z)) for y, z in yz_list])

        for s_idx in range(len(rings) - 1):
            r0 = rings[s_idx]
            r1 = rings[s_idx + 1]
            for i in range(n_pts):
                inext = (i + 1) % n_pts
                sub.faces.new([r0[i], r1[i], r1[inext], r0[inext]])

        if cap_ends:
            sub.faces.new(list(reversed(rings[0])))
            sub.faces.new(rings[-1])

        self._finish_submesh(sub, mat_name, smooth=bool(smooth_indices))

    def add_curved_profile_sweep(
        self,
        arc_points: list[tuple[float, float, float]],
        arc_normals_xy: list[tuple[float, float]],
        yz_section: list[tuple[float, float]],
        mat_name: str,
        cap_ends: bool = True,
        smooth: bool = True,
    ) -> None:
        """Sweep a closed (lateral, up) section along a horizontal arc.

        `lateral` runs along `arc_normals_xy` (+outward/street-facing), `up` along Blender +Z.
        """
        n_pts = len(yz_section)
        sub = bmesh.new()
        rings: list[list[bmesh.types.BMVert]] = []
        for (ax, ay, az), (nx, ny) in zip(arc_points, arc_normals_xy):
            rings.append([sub.verts.new((ax + nx * lat, ay + ny * lat, az + up)) for lat, up in yz_section])

        for idx in range(len(rings) - 1):
            r0 = rings[idx]
            r1 = rings[idx + 1]
            for i in range(n_pts):
                inext = (i + 1) % n_pts
                sub.faces.new([r0[i], r1[i], r1[inext], r0[inext]])

        if cap_ends:
            sub.faces.new(list(reversed(rings[0])))
            sub.faces.new(rings[-1])

        self._finish_submesh(sub, mat_name, smooth=smooth)

    def _project_metric_uvs(self) -> None:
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
                elif f0.smooth and f1.smooth:
                    if f0.normal.length > 1e-6 and f1.normal.length > 1e-6:
                        if f0.normal.angle(f1.normal) > angle_rad:
                            split_edges.append(edge)
                elif f0.smooth != f1.smooth:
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
