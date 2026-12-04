"""Small mesh-building toolkit used by build_models.py (runs inside Blender).

Geometry is authored in Blender space: X east, Y north, Z up, metres.
Every face is oriented with an explicit outward hint, and UVs are a world-space
projection in metres, so texture tiling is set per material in Unity.
"""
import math

import bmesh
import bpy
from mathutils import Vector, noise

Z = Vector((0.0, 0.0, 1.0))


def hex_rgb(code):
    code = code.lstrip("#")
    return tuple(int(code[i : i + 2], 16) / 255.0 for i in (0, 2, 4))


def get_material(name):
    """Materials are named Kind_RRGGBB; Unity rebuilds them from the name."""
    mat = bpy.data.materials.get(name)
    if mat is None:
        mat = bpy.data.materials.new(name)
        parts = name.split("_")
        try:
            r, g, b = hex_rgb(parts[-1])
        except (ValueError, IndexError):
            r, g, b = (0.8, 0.8, 0.8)
        mat.diffuse_color = (r**2.2, g**2.2, b**2.2, 1.0)
    return mat


class Frame:
    """Local frame: u along ex, o along ey (outward), h along ez."""

    def __init__(self, origin, ex, ey, ez=Z):
        self.o = Vector(origin)
        self.ex = Vector(ex).normalized()
        self.ey = Vector(ey).normalized()
        self.ez = Vector(ez).normalized()

    def p(self, u, o, h):
        return self.o + self.ex * u + self.ey * o + self.ez * h

    def moved(self, u=0.0, o=0.0, h=0.0):
        return Frame(self.p(u, o, h), self.ex, self.ey, self.ez)

    def rotated(self, angle):
        c, s = math.cos(angle), math.sin(angle)
        return Frame(self.o, self.ex * c + self.ey * s, self.ey * c - self.ex * s, self.ez)


WORLD = Frame((0, 0, 0), (1, 0, 0), (0, 1, 0))


def frame_at(x, y, angle=0.0, h=0.0):
    return Frame((x, y, h), (math.cos(angle), math.sin(angle), 0), (-math.sin(angle), math.cos(angle), 0))


class Builder:
    def __init__(self, name, smooth=False):
        self.name = name
        self.smooth = smooth
        self.verts = []
        self.faces = []
        self.face_mats = []
        self.uvs = []
        self.mat_names = []

    # -- core -----------------------------------------------------------------
    def _mat(self, name):
        try:
            return self.mat_names.index(name)
        except ValueError:
            self.mat_names.append(name)
            return len(self.mat_names) - 1

    def face(self, pts, mat, hint=None):
        pts = [Vector(p) for p in pts]
        if len(pts) < 3:
            return
        n = Vector((0.0, 0.0, 0.0))
        for i, a in enumerate(pts):
            b = pts[(i + 1) % len(pts)]
            n.x += (a.y - b.y) * (a.z + b.z)
            n.y += (a.z - b.z) * (a.x + b.x)
            n.z += (a.x - b.x) * (a.y + b.y)
        if n.length < 1e-9:
            return
        n.normalize()
        if hint is not None and n.dot(hint) < 0:
            pts.reverse()
            n = -n
        base = len(self.verts)
        self.verts.extend(pts)
        self.faces.append(list(range(base, base + len(pts))))
        self.face_mats.append(self._mat(mat))
        if abs(n.z) > 0.7:
            self.uvs.append([(p.x, p.y) for p in pts])
        else:
            t = Vector((-n.y, n.x, 0.0)).normalized()
            self.uvs.append([(p.dot(t), p.z) for p in pts])

    # -- primitives -----------------------------------------------------------
    def box(self, fr, u0, u1, o0, o1, h0, h1, mat, skip="", top_mat=None):
        """skip: any of l r i f b t (left, right, inner o0, front o1, bottom, top)."""
        if u1 - u0 < 1e-4 or o1 - o0 < 1e-4 or h1 - h0 < 1e-4:
            return
        P = fr.p
        if "l" not in skip:
            self.face([P(u0, o0, h0), P(u0, o1, h0), P(u0, o1, h1), P(u0, o0, h1)], mat, -fr.ex)
        if "r" not in skip:
            self.face([P(u1, o0, h0), P(u1, o1, h0), P(u1, o1, h1), P(u1, o0, h1)], mat, fr.ex)
        if "i" not in skip:
            self.face([P(u0, o0, h0), P(u1, o0, h0), P(u1, o0, h1), P(u0, o0, h1)], mat, -fr.ey)
        if "f" not in skip:
            self.face([P(u0, o1, h0), P(u1, o1, h0), P(u1, o1, h1), P(u0, o1, h1)], mat, fr.ey)
        if "b" not in skip:
            self.face([P(u0, o0, h0), P(u1, o0, h0), P(u1, o1, h0), P(u0, o1, h0)], mat, -fr.ez)
        if "t" not in skip:
            self.face([P(u0, o0, h1), P(u1, o0, h1), P(u1, o1, h1), P(u0, o1, h1)], top_mat or mat, fr.ez)

    def quad(self, fr, u0, u1, h0, h1, mat, o=0.0):
        if u1 - u0 < 1e-4 or h1 - h0 < 1e-4:
            return
        self.face([fr.p(u0, o, h0), fr.p(u1, o, h0), fr.p(u1, o, h1), fr.p(u0, o, h1)], mat, fr.ey)

    def cyl(self, fr, u, o, h0, h1, r0, r1, seg, mat, cap_top=True, cap_bot=False, a0=0.0, a1=None, sy=1.0, cap_mat=None):
        a1 = a0 + 2 * math.pi if a1 is None else a1
        full = abs((a1 - a0) - 2 * math.pi) < 1e-6
        n = seg if full else seg + 1
        ring0, ring1 = [], []
        for i in range(n):
            a = a0 + (a1 - a0) * i / seg
            c, s = math.cos(a), math.sin(a) * sy
            ring0.append(fr.p(u + r0 * c, o + r0 * s, h0))
            ring1.append(fr.p(u + r1 * c, o + r1 * s, h1))
        centre = fr.p(u, o, (h0 + h1) / 2)
        for i in range(seg):
            j = (i + 1) % n
            pts = [ring0[i], ring0[j], ring1[j], ring1[i]]
            if r1 < 1e-5:
                pts = [ring0[i], ring0[j], ring1[i]]
            mid = (ring0[i] + ring0[j]) / 2
            hint = mid - fr.p(u, o, h0)
            hint = hint - fr.ez * hint.dot(fr.ez) + fr.ez * 0.3 * (r0 - r1)
            self.face(pts, mat, hint)
        if full:
            if cap_top and r1 > 1e-5:
                self.face(ring1, cap_mat or mat, fr.ez)
            if cap_bot:
                self.face(ring0, cap_mat or mat, -fr.ez)
        return centre

    def tube(self, p0, p1, r0, r1, seg, mat, cap=True):
        p0, p1 = Vector(p0), Vector(p1)
        axis = p1 - p0
        length = axis.length
        if length < 1e-6:
            return
        ez = axis / length
        ref = Vector((1, 0, 0)) if abs(ez.x) < 0.9 else Vector((0, 1, 0))
        ex = ref.cross(ez).normalized()
        ey = ez.cross(ex)
        self.cyl(Frame(p0, ex, ey, ez), 0, 0, 0, length, r0, r1, seg, mat, cap_top=cap, cap_bot=cap)

    def dome(self, fr, u, o, h, r, hr, seg, rings, mat, sy=1.0):
        prev = None
        for k in range(rings + 1):
            t = (math.pi / 2) * k / rings
            rr, hh = r * math.cos(t), h + hr * math.sin(t)
            ring = [fr.p(u + rr * math.cos(2 * math.pi * i / seg), o + rr * sy * math.sin(2 * math.pi * i / seg), hh) for i in range(seg)]
            if prev is not None:
                for i in range(seg):
                    j = (i + 1) % seg
                    pts = [prev[i], prev[j], ring[j], ring[i]] if k < rings else [prev[i], prev[j], ring[i]]
                    hint = (prev[i] + prev[j]) / 2 - fr.p(u, o, h - hr * 0.2)
                    self.face(pts, mat, hint)
            prev = ring

    def blob(self, centre, rx, ry, rz, mat, subdiv=2, amp=0.0, freq=1.0, seed=0.0):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1.0)
        centre = Vector(centre)
        off = Vector((seed * 3.1, seed * 1.7, seed * 2.3))
        for v in bm.verts:
            d = v.co.normalized()
            k = 1.0 + amp * noise.noise(d * freq + off)
            v.co = Vector((d.x * rx * k, d.y * ry * k, d.z * rz * k))
        for f in bm.faces:
            pts = [centre + v.co for v in f.verts]
            self.face(pts, mat, f.calc_center_median())
        bm.free()

    def prism(self, pts2d, h0, h1, side_mat, top_mat=None, bottom=False):
        n = len(pts2d)
        area = sum(pts2d[i][0] * pts2d[(i + 1) % n][1] - pts2d[(i + 1) % n][0] * pts2d[i][1] for i in range(n))
        if area < 0:
            pts2d = list(reversed(pts2d))
        for i in range(n):
            a, b = pts2d[i], pts2d[(i + 1) % n]
            d = Vector((b[1] - a[1], -(b[0] - a[0]), 0.0))
            if d.length < 1e-6:
                continue
            self.face([(a[0], a[1], h0), (b[0], b[1], h0), (b[0], b[1], h1), (a[0], a[1], h1)], side_mat, d)
        if top_mat:
            self.face([(p[0], p[1], h1) for p in pts2d], top_mat, Z)
        if bottom:
            self.face([(p[0], p[1], h0) for p in pts2d], side_mat, -Z)

    # -- walls with openings --------------------------------------------------
    def rect_wall(self, fr, u0, u1, h0, h1, a0, a1, c0, c1, depth, wall, reveal, back, o=0.0):
        """Wall panel with a recessed rectangular opening [a0,a1]x[c0,c1]."""
        self.quad(fr, u0, a0, h0, h1, wall, o)
        self.quad(fr, a1, u1, h0, h1, wall, o)
        self.quad(fr, a0, a1, h0, c0, wall, o)
        self.quad(fr, a0, a1, c1, h1, wall, o)
        P = fr.p
        b = o - depth
        self.face([P(a0, o, c0), P(a0, b, c0), P(a0, b, c1), P(a0, o, c1)], reveal, fr.ex)
        self.face([P(a1, o, c0), P(a1, b, c0), P(a1, b, c1), P(a1, o, c1)], reveal, -fr.ex)
        self.face([P(a0, o, c0), P(a1, o, c0), P(a1, b, c0), P(a0, b, c0)], reveal, fr.ez)
        self.face([P(a0, o, c1), P(a1, o, c1), P(a1, b, c1), P(a0, b, c1)], reveal, -fr.ez)
        if back:
            self.quad(fr, a0, a1, c0, c1, back, b)

    def arch_points(self, cu, spring, r, seg=10, a0=math.pi, a1=0.0):
        return [(cu + r * math.cos(a0 + (a1 - a0) * i / seg), spring + r * math.sin(a0 + (a1 - a0) * i / seg)) for i in range(seg + 1)]

    def arch_wall(self, fr, u0, u1, h0, h1, cu, w, spring, depth, wall, reveal, back, seg=10, o=0.0, sill=None):
        """Wall panel with a recessed round-arched opening. sill: bottom of opening (default h0)."""
        r = w / 2
        sill = h0 if sill is None else sill
        arc = self.arch_points(cu, spring, r, seg)
        self.quad(fr, u0, cu - r, h0, h1, wall, o)
        self.quad(fr, cu + r, u1, h0, h1, wall, o)
        self.quad(fr, cu - r, cu + r, h0, sill, wall, o)
        P = fr.p
        for i in range(seg):
            (x0, y0), (x1, y1) = arc[i], arc[i + 1]
            self.face([P(x0, o, y0), P(x1, o, y1), P(x1, o, h1), P(x0, o, h1)], wall, fr.ey)
        outline = [(cu - r, sill)] + arc + [(cu + r, sill)]
        b = o - depth
        centre = fr.p(cu, o - depth / 2, (sill + spring) / 2)
        for i in range(len(outline) - 1):
            (x0, y0), (x1, y1) = outline[i], outline[i + 1]
            quad = [P(x0, o, y0), P(x1, o, y1), P(x1, b, y1), P(x0, b, y0)]
            self.face(quad, reveal, centre - (quad[0] + quad[1]) / 2)
        self.face([P(cu - r, o, sill), P(cu + r, o, sill), P(cu + r, b, sill), P(cu - r, b, sill)], reveal, fr.ez)
        if back:
            self.face([P(x, b, y) for x, y in outline], back, fr.ey)

    def arch_band(self, fr, cu, spring, r_in, r_out, o0, o1, mat, seg=10, a0=math.pi, a1=0.0):
        """Projecting ring (archivolt) around an arch or full circle."""
        inner = self.arch_points(cu, spring, r_in, seg, a0, a1)
        outer = self.arch_points(cu, spring, r_out, seg, a0, a1)
        P = fr.p
        for i in range(seg):
            (ax, ay), (bx, by) = inner[i], inner[i + 1]
            (cx, cy), (dx, dy) = outer[i + 1], outer[i]
            self.face([P(ax, o1, ay), P(bx, o1, by), P(cx, o1, cy), P(dx, o1, dy)], mat, fr.ey)
            mid = fr.p((dx + cx) / 2 - cu, 0, (dy + cy) / 2 - spring) - fr.o
            self.face([P(dx, o0, dy), P(cx, o0, cy), P(cx, o1, cy), P(dx, o1, dy)], mat, mid)
            self.face([P(ax, o0, ay), P(bx, o0, by), P(bx, o1, by), P(ax, o1, ay)], mat, -mid)

    def circle_wall(self, fr, u0, u1, h0, h1, cu, ch, r, depth, wall, reveal, back, seg=20, o=0.0):
        """Wall panel with a recessed circular opening."""
        P = fr.p
        self.quad(fr, u0, cu - r, h0, h1, wall, o)
        self.quad(fr, cu + r, u1, h0, h1, wall, o)
        top = self.arch_points(cu, ch, r, seg // 2)
        bot = self.arch_points(cu, ch, r, seg // 2, math.pi, 2 * math.pi)
        for arc, edge in ((top, h1), (bot, h0)):
            for i in range(len(arc) - 1):
                (x0, y0), (x1, y1) = arc[i], arc[i + 1]
                self.face([P(x0, o, y0), P(x1, o, y1), P(x1, o, edge), P(x0, o, edge)], wall, fr.ey)
        ring = top + bot[1:-1]
        b = o - depth
        centre = fr.p(cu, o - depth / 2, ch)
        for i in range(len(ring)):
            (x0, y0), (x1, y1) = ring[i], ring[(i + 1) % len(ring)]
            quad = [P(x0, o, y0), P(x1, o, y1), P(x1, b, y1), P(x0, b, y0)]
            self.face(quad, reveal, centre - (quad[0] + quad[1]) / 2)
        if back:
            self.face([P(x, b, y) for x, y in ring], back, fr.ey)

    # -- output ---------------------------------------------------------------
    def tri_count(self):
        return sum(len(f) - 2 for f in self.faces)

    def to_object(self, collection=None):
        if not self.faces:
            return None
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata([tuple(v) for v in self.verts], [], self.faces)
        for name in self.mat_names:
            mesh.materials.append(get_material(name))
        mesh.polygons.foreach_set("material_index", self.face_mats)
        uv = mesh.uv_layers.new(name="UVMap")
        flat = [c for face in self.uvs for pair in face for c in pair]
        uv.data.foreach_set("uv", flat)
        if self.smooth:
            bm = bmesh.new()
            bm.from_mesh(mesh)
            bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0015)
            bm.to_mesh(mesh)
            bm.free()
            mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
            mesh.set_sharp_from_angle(angle=math.radians(52))
        mesh.update()
        obj = bpy.data.objects.new(self.name, mesh)
        (collection or bpy.context.scene.collection).objects.link(obj)
        return obj


def reproject_uvs(obj):
    """World-space UVs in metres for meshes produced by modifiers (booleans)."""
    mesh = obj.data
    uv = mesh.uv_layers.active or mesh.uv_layers.new(name="UVMap")
    for poly in mesh.polygons:
        n = poly.normal
        if abs(n.z) > 0.7:
            for li in poly.loop_indices:
                co = mesh.vertices[mesh.loops[li].vertex_index].co
                uv.data[li].uv = (co.x, co.y)
        else:
            t = Vector((-n.y, n.x, 0.0)).normalized()
            for li in poly.loop_indices:
                co = mesh.vertices[mesh.loops[li].vertex_index].co
                uv.data[li].uv = (co.dot(t), co.z)
