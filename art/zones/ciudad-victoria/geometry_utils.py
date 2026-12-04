"""Shared Blender 5.2 metric bmesh builders and Core glTF 2.0 export helpers for Ciudad Victoria.

Coordinate contract (Blender Z-up -> glTF Y-up with `export_yup=True`):
- Blender +X -> glTF +X
- Blender -Y -> glTF +Z (principal front / facade facing plaza or street)
- Blender +Y -> glTF -Z
- Blender +Z -> glTF +Y (up, ground plane min.Z == 0.000 m)
"""

from __future__ import annotations

import hashlib
import json
import math
import os
import struct
from typing import Iterable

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


class VictoriaMeshBuilder:
    """Metric bmesh accumulator with UV projection, sharp crease splitting, and Core glTF compliance."""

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
        bevel: float = 0.0,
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
                segments=1,
                profile=0.5,
                affect="EDGES",
            )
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
        bevel: float = 0.0,
        rot_deg: tuple[float, float, float] = (0.0, 0.0, 0.0),
    ) -> None:
        self.add_box(
            ((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5),
            (abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)),
            mat_name,
            bevel=bevel,
            rot_deg=rot_deg,
        )

    def add_extruded_polygon(
        self,
        pts_xy: Iterable[tuple[float, float]],
        z0: float,
        z1: float,
        mat_name: str,
    ) -> None:
        pts = list(pts_xy)
        n = len(pts)
        if n < 3:
            return
        sub = bmesh.new()
        bot = [sub.verts.new((px, py, z0)) for px, py in pts]
        top = [sub.verts.new((px, py, z1)) for px, py in pts]
        sub.faces.new(list(reversed(bot)))
        sub.faces.new(top)
        for i in range(n):
            j = (i + 1) % n
            sub.faces.new([bot[i], bot[j], top[j], top[i]])
        self._commit_submesh(sub, mat_name, smooth=False, recalc_normals=True)

    def add_sloped_extrusion_y(
        self,
        profile_xz: Iterable[tuple[float, float]],
        y0: float,
        y1: float,
        mat_name: str,
    ) -> None:
        """Extrude a 2D (x, z) profile along Blender Y from y0 to y1."""
        pts = list(profile_xz)
        n = len(pts)
        if n < 3:
            return
        sub = bmesh.new()
        front = [sub.verts.new((px, y0, pz)) for px, pz in pts]
        back = [sub.verts.new((px, y1, pz)) for px, pz in pts]
        sub.faces.new(front)
        sub.faces.new(list(reversed(back)))
        for i in range(n):
            j = (i + 1) % n
            sub.faces.new([front[i], back[i], back[j], front[j]])
        self._commit_submesh(sub, mat_name, smooth=False, recalc_normals=True)

    def add_sloped_extrusion_x(
        self,
        profile_yz: Iterable[tuple[float, float]],
        x0: float,
        x1: float,
        mat_name: str,
    ) -> None:
        """Extrude a 2D (y, z) profile along Blender X from x0 to x1 (great for sloped cantilevers/glass)."""
        pts = list(profile_yz)
        n = len(pts)
        if n < 3:
            return
        sub = bmesh.new()
        left = [sub.verts.new((x0, py, pz)) for py, pz in pts]
        right = [sub.verts.new((x1, py, pz)) for py, pz in pts]
        sub.faces.new(list(reversed(left)))
        sub.faces.new(right)
        for i in range(n):
            j = (i + 1) % n
            sub.faces.new([left[i], left[j], right[j], right[i]])
        self._commit_submesh(sub, mat_name, smooth=False, recalc_normals=True)

    def add_barrel_vault(
        self,
        center_xy: tuple[float, float],
        span_across: float,
        length_along: float,
        z_spring: float,
        rise_z: float,
        thickness: float,
        segments: int,
        mat_name: str,
        along_axis: str = "Y",
        smooth: bool = True,
    ) -> None:
        """Create a closed arched barrel-vault shell extruded along X or Y."""
        cx, cy = center_xy
        half_w = span_across * 0.5
        half_l = length_along * 0.5
        outer_pts: list[tuple[float, float]] = []
        inner_pts: list[tuple[float, float]] = []
        for i in range(segments + 1):
            t = i / segments
            ang = math.pi * (1.0 - t)
            u = math.cos(ang) * half_w
            w = math.sin(ang) * rise_z
            outer_pts.append((u, z_spring + w + thickness))
            inner_pts.append((u, z_spring + w))
        profile = outer_pts + list(reversed(inner_pts))
        if along_axis == "Y":
            pts_xz = [(cx + u, z) for u, z in profile]
            self._commit_arch_y(pts_xz, cy - half_l, cy + half_l, mat_name, smooth=smooth)
        else:
            pts_yz = [(cy + u, z) for u, z in profile]
            self._commit_arch_x(pts_yz, cx - half_l, cx + half_l, mat_name, smooth=smooth)

    def _commit_arch_y(
        self, pts_xz: list[tuple[float, float]], y0: float, y1: float, mat_name: str, smooth: bool
    ) -> None:
        n = len(pts_xz)
        sub = bmesh.new()
        front = [sub.verts.new((px, y0, pz)) for px, pz in pts_xz]
        back = [sub.verts.new((px, y1, pz)) for px, pz in pts_xz]
        sub.faces.new(front)
        sub.faces.new(list(reversed(back)))
        for i in range(n):
            j = (i + 1) % n
            sub.faces.new([front[i], back[i], back[j], front[j]])
        self._commit_submesh(sub, mat_name, smooth=smooth, recalc_normals=True)

    def _commit_arch_x(
        self, pts_yz: list[tuple[float, float]], x0: float, x1: float, mat_name: str, smooth: bool
    ) -> None:
        n = len(pts_yz)
        sub = bmesh.new()
        left = [sub.verts.new((x0, py, pz)) for py, pz in pts_yz]
        right = [sub.verts.new((x1, py, pz)) for py, pz in pts_yz]
        sub.faces.new(list(reversed(left)))
        sub.faces.new(right)
        for i in range(n):
            j = (i + 1) % n
            sub.faces.new([left[i], left[j], right[j], right[i]])
        self._commit_submesh(sub, mat_name, smooth=smooth, recalc_normals=True)

    def add_staircase_y(
        self,
        x0: float,
        x1: float,
        y_low: float,
        y_high: float,
        z_low: float,
        z_high: float,
        steps: int,
        mat_name: str,
        solid_base_z: float | None = None,
    ) -> None:
        """Create solid stepped staircase rising along Blender Y from (y_low, z_low) to (y_high, z_high)."""
        dy = (y_high - y_low) / steps
        dz = (z_high - z_low) / steps
        base_z = z_low if solid_base_z is None else solid_base_z
        for i in range(steps):
            sy0 = y_low + i * dy
            sy1 = y_low + (i + 1) * dy + 0.02
            sz1 = z_low + (i + 1) * dz
            self.add_bounds(x0, x1, sy0, sy1, base_z, sz1, mat_name)

    def add_staircase_x(
        self,
        y0: float,
        y1: float,
        x_low: float,
        x_high: float,
        z_low: float,
        z_high: float,
        steps: int,
        mat_name: str,
        solid_base_z: float | None = None,
    ) -> None:
        """Create solid stepped staircase rising along Blender X."""
        dx = (x_high - x_low) / steps
        dz = (z_high - z_low) / steps
        base_z = z_low if solid_base_z is None else solid_base_z
        for i in range(steps):
            sx0 = x_low + i * dx
            sx1 = x_low + (i + 1) * dx + (0.02 if x_high > x_low else -0.02)
            sz1 = z_low + (i + 1) * dz
            self.add_bounds(min(sx0, sx1), max(sx0, sx1), y0, y1, base_z, sz1, mat_name)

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
        self._commit_submesh(sub, mat_name, xform=xform, smooth=smooth)

    def add_quad(
        self,
        pts: list[tuple[float, float, float]],
        mat_name: str,
        smooth: bool = False,
    ) -> None:
        sub = bmesh.new()
        verts = [sub.verts.new(p) for p in pts]
        sub.faces.new(verts)
        self._commit_submesh(sub, mat_name, smooth=smooth, recalc_normals=False)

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


def make_empty_node(
    name: str,
    collection: bpy.types.Collection,
    location: tuple[float, float, float] = (0.0, 0.0, 0.0),
) -> bpy.types.Object:
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_type = "PLAIN_AXES"
    obj.empty_display_size = 0.5
    obj.location = location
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
    # Return glTF Y-up dimensions: (width_X, height_Y, depth_Z)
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
) -> dict:
    """Export strict imageless Core GLB 2.0 first, then wire CC0 preview textures and save .blend."""
    dims_gltf = normalize_hierarchy_pivot(root)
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

    # Wire Poly Haven CC0 preview textures into .blend only (after GLB export)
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
