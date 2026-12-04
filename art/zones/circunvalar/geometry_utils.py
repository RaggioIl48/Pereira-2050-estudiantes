"""Shared Blender 5.2 metric bmesh builders and Core glTF 2.0 export helpers for Avenida Circunvalar.

Coordinate contract (Blender Z-up -> glTF Y-up with `export_yup=True`):
- Blender +X -> glTF +X (world East)
- Blender -Y -> glTF +Z (world South)
- Blender +Y -> glTF -Z (world North)
- Blender +Z -> glTF +Y (world Up, ground plane min.Z == 0.000 m)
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
        e1 = (p_curr - p_prev)
        e2 = (p_next - p_curr)
        if e1.length < 1e-6 or e2.length < 1e-6:
            out.append((p_curr.x, p_curr.y))
            continue
        e1.normalize()
        e2.normalize()
        # Inward normals for CCW polygon: (-ey, ex)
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


class CircunvalarMeshBuilder:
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

    def add_ring(
        self,
        center_xy: tuple[float, float],
        inner_r: float,
        outer_r: float,
        z0: float,
        z1: float,
        segments: int,
        mat_name: str,
        smooth: bool = True,
    ) -> None:
        cx, cy = center_xy
        sub = bmesh.new()
        in_bot, in_top, out_bot, out_top = [], [], [], []
        for i in range(segments):
            ang = 2.0 * math.pi * i / segments
            ca, sa = math.cos(ang), math.sin(ang)
            in_bot.append(sub.verts.new((cx + ca * inner_r, cy + sa * inner_r, z0)))
            in_top.append(sub.verts.new((cx + ca * inner_r, cy + sa * inner_r, z1)))
            out_bot.append(sub.verts.new((cx + ca * outer_r, cy + sa * outer_r, z0)))
            out_top.append(sub.verts.new((cx + ca * outer_r, cy + sa * outer_r, z1)))
        for i in range(segments):
            j = (i + 1) % segments
            sub.faces.new([out_bot[i], out_bot[j], out_top[j], out_top[i]])
            sub.faces.new([in_bot[j], in_bot[i], in_top[i], in_top[j]])
            sub.faces.new([in_top[i], out_top[i], out_top[j], in_top[j]])
            sub.faces.new([out_bot[i], in_bot[i], in_bot[j], out_bot[j]])
        self._commit_submesh(sub, mat_name, smooth=smooth, recalc_normals=True)

    def add_polygon_prism(
        self,
        pts_xy: list[tuple[float, float]],
        z0: float,
        z1: float,
        mat_name: str,
        rot_deg: float = 0.0,
    ) -> None:
        """Extrude an arbitrary simple 2D polygon from z0 to z1 with clean triangulated caps."""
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
        """Create a closed perimeter curb / wall ring around an arbitrary CCW polygon."""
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
        rot_deg: float = 0.0,
    ) -> None:
        dy = (y_high - y_low) / steps
        dz = (z_high - z_low) / steps
        base_z = z_low if solid_base_z is None else solid_base_z
        for i in range(steps):
            sy0 = y_low + i * dy
            sy1 = y_low + (i + 1) * dy + (0.02 if y_high > y_low else -0.02)
            sz1 = z_low + (i + 1) * dz
            self.add_bounds(x0, x1, min(sy0, sy1), max(sy0, sy1), base_z, sz1, mat_name, rot_deg=(0.0, 0.0, rot_deg))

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

    def add_beam(
        self,
        p0: tuple[float, float, float],
        p1: tuple[float, float, float],
        width: float,
        depth: float,
        mat_name: str,
        roll_deg: float = 0.0,
    ) -> None:
        """Rectangular structural bar oriented cleanly along p0 -> p1 (ideal for sculptural steel plates)."""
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
        roll_m = Matrix.Rotation(math.radians(roll_deg), 4, "Z")
        mid = (v0 + v1) * 0.5
        xform = Matrix.Translation(mid) @ rot_quat.to_matrix().to_4x4() @ roll_m
        self._commit_submesh(sub, mat_name, xform=xform, smooth=False)

    def add_swept_ribbon(
        self,
        spine: list[tuple[float, float, float]],
        half_widths: list[float],
        half_thicknesses: list[float],
        mat_name: str,
        smooth: bool = True,
    ) -> None:
        """Sweep a rectangular-beveled rib along a 3D spine (for concrete sculptural arcs/wings)."""
        if len(spine) < 2:
            return
        sub = bmesh.new()
        rings: list[list[bmesh.types.BMVert]] = []
        up_ref = Vector((0.0, 1.0, 0.0))
        for idx, pt in enumerate(spine):
            p = Vector(pt)
            if idx == 0:
                tang = (Vector(spine[1]) - p).normalized()
            elif idx == len(spine) - 1:
                tang = (p - Vector(spine[-2])).normalized()
            else:
                tang = (Vector(spine[idx + 1]) - Vector(spine[idx - 1])).normalized()
            side = tang.cross(up_ref)
            if side.length < 1e-4:
                side = tang.cross(Vector((1.0, 0.0, 0.0)))
            side.normalize()
            norm = side.cross(tang).normalized()
            hw = half_widths[idx]
            ht = half_thicknesses[idx]
            corners = [
                p - side * hw - norm * ht,
                p + side * hw - norm * ht,
                p + side * hw + norm * ht,
                p - side * hw + norm * ht,
            ]
            rings.append([sub.verts.new(c) for c in corners])
        sub.faces.new(list(reversed(rings[0])))
        sub.faces.new(rings[-1])
        for i in range(len(rings) - 1):
            r0, r1 = rings[i], rings[i + 1]
            for k in range(4):
                kn = (k + 1) % 4
                sub.faces.new([r0[k], r0[kn], r1[kn], r1[k]])
        self._commit_submesh(sub, mat_name, smooth=smooth, recalc_normals=True)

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
