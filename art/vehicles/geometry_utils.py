"""Blender 5.2 bmesh modeling, UV projection, and wheel builders for Pereira 2050 vehicles.

Coordinate contract (Blender Z-up -> glTF Y-up with `export_yup=True`):
- Blender `-Y` -> glTF `+Z` (Vehicle forward / headlights)
- Blender `+Y` -> glTF `-Z` (Vehicle rear / taillights)
- Blender `+X` -> glTF `+X` (Driver left side in Colombia)
- Blender `-X` -> glTF `-X` (Sidewalk right side in Colombia: buseta doors, moto exhaust)
- Blender `+Z` -> glTF `+Y` (Up; tire contact plane at Z = 0.000 m)
"""

from __future__ import annotations

import math
from typing import Iterable

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector


class VehicleMeshBuilder:
    """Accumulates clean watertight sub-meshes, assigns materials, UVs, and sharp splits."""

    def __init__(self, materials: dict[str, bpy.types.Material]) -> None:
        self.materials = materials
        self.bm = bmesh.new()
        self.uv_layer = self.bm.loops.layers.uv.new("UVMap")
        self.mat_index_by_name: dict[str, int] = {}
        self.mat_list: list[bpy.types.Material] = []
        self._tire_faces: set[bmesh.types.BMFace] = set()
        self._tread_faces: set[bmesh.types.BMFace] = set()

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
        tire_tread: bool = False,
        tire_side: bool = False,
    ) -> list[bmesh.types.BMFace]:
        if xform is not None:
            bmesh.ops.transform(sub, matrix=xform, verts=sub.verts)
        bmesh.ops.recalc_face_normals(sub, faces=sub.faces)

        mat_idx = self._mat_index(mat_name)
        vert_map: dict[bmesh.types.BMVert, bmesh.types.BMVert] = {}
        for v in sub.verts:
            vert_map[v] = self.bm.verts.new(v.co)

        created_faces: list[bmesh.types.BMFace] = []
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
            created_faces.append(nf)
            if tire_tread:
                self._tread_faces.add(nf)
            elif tire_side:
                self._tire_faces.add(nf)

        sub.free()
        return created_faces

    def add_box(
        self,
        center: tuple[float, float, float],
        size: tuple[float, float, float],
        mat_name: str,
        bevel: float = 0.0,
        bevel_segments: int = 1,
        rot_deg: tuple[float, float, float] = (0.0, 0.0, 0.0),
        smooth: bool = True,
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
        z_dir = axis.normalized()
        rot_quat = Vector((0.0, 0.0, 1.0)).rotation_difference(z_dir)
        mid = (v0 + v1) * 0.5
        xform = Matrix.Translation(mid) @ rot_quat.to_matrix().to_4x4()
        self._finish_submesh(sub, mat_name, xform=xform, smooth=smooth)

    def add_sphere(
        self,
        center: tuple[float, float, float],
        radii: tuple[float, float, float],
        segments: int,
        rings: int,
        mat_name: str,
    ) -> None:
        sub = bmesh.new()
        bmesh.ops.create_uvsphere(sub, u_segments=segments, v_segments=rings, radius=1.0)
        rx, ry, rz = radii
        for v in sub.verts:
            v.co.x *= rx
            v.co.y *= ry
            v.co.z *= rz
        self._finish_submesh(sub, mat_name, xform=Matrix.Translation(center), smooth=True)

    def add_lofted_profiles(
        self,
        profiles: list[list[tuple[float, float, float]]],
        mat_name: str,
        cap_front: bool = True,
        cap_rear: bool = True,
        smooth: bool = True,
    ) -> None:
        """Loft a series of closed polygon cross-sections along Y into a watertight solid."""
        if len(profiles) < 2:
            return
        n_pts = len(profiles[0])
        sub = bmesh.new()
        rings: list[list[bmesh.types.BMVert]] = []
        for prof in profiles:
            assert len(prof) == n_pts
            rings.append([sub.verts.new(p) for p in prof])

        for i in range(len(rings) - 1):
            r0 = rings[i]
            r1 = rings[i + 1]
            for j in range(n_pts):
                jn = (j + 1) % n_pts
                sub.faces.new([r0[j], r0[jn], r1[jn], r1[j]])

        if cap_front:
            sub.faces.new(list(reversed(rings[0])))
        if cap_rear:
            sub.faces.new(rings[-1])

        self._finish_submesh(sub, mat_name, smooth=smooth)

    def add_symmetric_loft(
        self,
        stations: list[tuple[float, list[tuple[float, float]]]],
        mat_name: str,
        smooth: bool = True,
    ) -> None:
        """Build a left/right symmetric lofted body from (y, [(x_half, z), ...]) stations.

        Each station defines half-section points from bottom-center outward & up to roof-center.
        Points with `x_half == 0` are included once; positive `x_half` points mirror to `-x_half`.
        All stations must produce the same closed loop vertex count.
        """
        profiles: list[list[tuple[float, float, float]]] = []
        for y, half_pts in stations:
            loop: list[tuple[float, float, float]] = []
            # Right side (-X) ascending from bottom to top, then left side (+X) descending
            # Actually let's go +X ascending then -X descending for consistent ordering
            for xh, z in half_pts:
                loop.append((xh, y, z))
            for xh, z in reversed(half_pts):
                if abs(xh) > 1e-5:
                    loop.append((-xh, y, z))
            profiles.append(loop)
        self.add_lofted_profiles(profiles, mat_name, smooth=smooth)

    def add_tire_ring(
        self,
        x_center: float,
        radius: float,
        width: float,
        rim_radius: float,
        segments: int,
        mat_name: str,
    ) -> None:
        """Build a realistic beveled tire ring around local X axis at (x_center, 0, 0)."""
        sub = bmesh.new()
        uv_layer = sub.loops.layers.uv.new("UVMap")
        hw = width * 0.5
        bevel_w = width * 0.14
        r_outer = radius
        r_shoulder = radius * 0.965
        r_bead = rim_radius * 1.01

        # Cross-section loop around tire tube in (x, r) space
        cross = [
            (-hw + bevel_w, r_bead, False),
            (-hw, r_bead + (r_shoulder - r_bead) * 0.55, False),
            (-hw, r_shoulder, False),
            (-hw + bevel_w, r_outer, True),
            (hw - bevel_w, r_outer, True),
            (hw, r_shoulder, False),
            (hw, r_bead + (r_shoulder - r_bead) * 0.55, False),
            (hw - bevel_w, r_bead, False),
        ]
        m = len(cross)
        rings: list[list[bmesh.types.BMVert]] = []
        for seg in range(segments):
            theta = 2.0 * math.pi * seg / segments
            cy = math.cos(theta)
            cz = math.sin(theta)
            ring = [sub.verts.new((x_center + cx, cr * cy, cr * cz)) for cx, cr, _ in cross]
            rings.append(ring)

        for seg in range(segments):
            nseg = (seg + 1) % segments
            u0 = (seg / segments) * 4.0
            u1 = ((seg + 1) / segments) * 4.0
            r0 = rings[seg]
            r1 = rings[nseg]
            for j in range(m):
                jn = (j + 1) % m
                face = sub.faces.new([r0[j], r1[j], r1[jn], r0[jn]])
                is_tread = cross[j][2] and cross[jn][2]
                if is_tread:
                    # Map tread band cleanly into v in [0.04, 0.48]
                    v_a = 0.04 if cross[j][0] < 0 else 0.48
                    v_b = 0.04 if cross[jn][0] < 0 else 0.48
                    uvs = [(u0, v_a), (u1, v_a), (u1, v_b), (u0, v_b)]
                else:
                    # Map sidewall into v in [0.60, 0.94]
                    v_a = 0.62 + 0.30 * (cross[j][1] - r_bead) / max(1e-4, r_outer - r_bead)
                    v_b = 0.62 + 0.30 * (cross[jn][1] - r_bead) / max(1e-4, r_outer - r_bead)
                    uvs = [(u0 * 0.25, v_a), (u1 * 0.25, v_a), (u1 * 0.25, v_b), (u0 * 0.25, v_b)]
                for loop, uv in zip(face.loops, uvs):
                    loop[uv_layer].uv = uv

        self._finish_submesh(sub, mat_name, smooth=True, tire_tread=True)

    def add_wheel_rim_assembly(
        self,
        radius: float,
        width: float,
        segments: int = 16,
        spokes: int = 5,
        dually: bool = False,
        brake_disc: bool = False,
        rim_mat: str = "Metal_b8bfc7",
        hub_mat: str = "Metal_5d646d",
        tire_mat: str = "Rubber_1c1e22",
    ) -> None:
        """Construct a complete centered wheel (tire + recessed hub + proud spokes) around (0,0,0)."""
        rim_r = radius * 0.62
        if dually:
            # Authentic twin rear tires for urban buseta (compact & clearly articulated)
            dually_segs = min(segments, 14)
            single_w = width * 0.44
            gap = width * 0.12
            offset = (single_w + gap) * 0.5
            self.add_tire_ring(-offset, radius, single_w, rim_r, dually_segs, tire_mat)
            self.add_tire_ring(+offset, radius, single_w, rim_r, dually_segs, tire_mat)
            # Deep recessed dark steel dish drum + pass-through central axle hub
            self.add_tube((-width * 0.30, 0, 0), (width * 0.30, 0, 0), rim_r * 0.96, rim_r * 0.96, dually_segs, hub_mat)
            self.add_tube((-width * 0.44, 0, 0), (width * 0.44, 0, 0), rim_r * 0.34, rim_r * 0.34, 10, rim_mat)
            # 6 pass-through commercial wheel spoke ribs revealing dark dish cavities
            for k in range(6):
                ang = 2.0 * math.pi * k / 6.0
                cy = math.cos(ang)
                cz = math.sin(ang)
                self.add_box(
                    (0.0, cy * rim_r * 0.56, cz * rim_r * 0.56),
                    (width * 0.84, rim_r * 0.68, rim_r * 0.14),
                    rim_mat,
                    rot_deg=(math.degrees(ang), 0.0, 0.0),
                    smooth=False,
                )
            return

        # Single tire
        self.add_tire_ring(0.0, radius, width, rim_r, segments, tire_mat)

        # Recessed dark brake backing inside wheel (leaves outer spoke cavities visibly recessed!)
        hw = width * 0.46
        self.add_tube((-hw * 0.42, 0, 0), (hw * 0.42, 0, 0), rim_r * 0.97, rim_r * 0.97, segments, hub_mat)
        # Proud center hub cap + pass-through alloy spoke bars (12 tris per spoke)
        self.add_tube((-hw * 0.94, 0, 0), (hw * 0.94, 0, 0), rim_r * 0.30, rim_r * 0.30, 10, rim_mat)
        for k in range(spokes):
            ang = 2.0 * math.pi * k / spokes
            cy = math.cos(ang)
            cz = math.sin(ang)
            self.add_box(
                (0.0, cy * rim_r * 0.56, cz * rim_r * 0.56),
                (hw * 1.80, rim_r * 0.72, rim_r * 0.16),
                rim_mat,
                rot_deg=(math.degrees(ang), 0.0, 0.0),
                smooth=False,
            )

        if brake_disc:
            self.add_tube(
                (-width * 0.56, 0, 0),
                (-width * 0.44, 0, 0),
                radius * 0.42,
                radius * 0.42,
                14,
                "Metal_8e959e",
            )

    def _project_body_uvs(self, body_len: float, body_h: float) -> None:
        """Project clean livery UVs onto non-tire faces without Texture Transform extensions."""
        inv_l = 1.0 / max(body_len, 0.2)
        inv_h = 1.0 / max(body_h, 0.2)
        half_l = body_len * 0.5

        for face in self.bm.faces:
            if face in self._tread_faces or face in self._tire_faces:
                continue
            n = face.normal
            is_side = abs(n.x) > 0.52 and abs(n.z) < 0.72
            for loop in face.loops:
                co = loop.vert.co
                if is_side:
                    # Front (-Y) -> u=0.04, Rear (+Y) -> u=0.96
                    u = max(0.02, min(0.98, 0.04 + 0.92 * ((co.y + half_l) * inv_l)))
                    v = max(0.02, min(0.60, 0.02 + 0.56 * (co.z * inv_h)))
                else:
                    # Solid paint region (top third of texture) so stripes don't bleed onto roof/hood
                    u = 0.50 + max(-0.25, min(0.25, co.x * 0.12))
                    v = 0.84 + max(-0.08, min(0.08, co.y * 0.02))
                loop[self.uv_layer].uv = (u, v)

    def finalize_object(
        self,
        obj_name: str,
        collection: bpy.types.Collection,
        body_len: float,
        body_h: float,
        sharp_angle_deg: float = 38.0,
        project_uvs: bool = True,
    ) -> bpy.types.Object:
        self.bm.normal_update()
        if project_uvs:
            self._project_body_uvs(body_len, body_h)

        # Blender 5.2 sharp shading: split edges across sharp creases or material transitions
        angle_rad = math.radians(sharp_angle_deg)
        split_edges: list[bmesh.types.BMEdge] = []
        for edge in self.bm.edges:
            if len(edge.link_faces) == 2:
                f0, f1 = edge.link_faces
                if f0.material_index != f1.material_index:
                    split_edges.append(edge)
                elif f0.normal.length > 1e-6 and f1.normal.length > 1e-6:
                    if f0.normal.angle(f1.normal) > angle_rad:
                        split_edges.append(edge)
        if split_edges:
            bmesh.ops.split_edges(self.bm, edges=split_edges)

        mesh = bpy.data.meshes.new(f"{obj_name}_mesh")
        self.bm.to_mesh(mesh)
        self.bm.free()

        for mat in self.mat_list:
            mesh.materials.append(mat)
        for poly in mesh.polygons:
            poly.use_smooth = True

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
    """Compute exact world-space AABB across all mesh children of `root`."""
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
