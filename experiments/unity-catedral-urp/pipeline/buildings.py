"""Facade kit: turns an open-data footprint + height into a building with real depth.

Three original archetype families (republican, modern, commercial) share one bay grid.
Openings are recessed, with frames, sills, balconies, awnings, cornices and roofs.
"""
import math
import random

from mathutils import Vector

from meshkit import Frame, Z

PLASTER = ["e9dfc8", "d9c7a3", "c98f5e", "b6c4c9", "e6e1d6", "d8b08c", "c9d2b8", "e2c9b9", "f0e9dc", "b9a58c", "d6a26a", "cfd6d9"]
ACCENT = ["7a3b2a", "2f5d50", "274b6d", "8a6a2f", "5b2e2e", "3d4a2c"]
CONCRETE = ["b8b4aa", "a9a69e", "c6c0b2", "9aa0a3", "d0cbc0", "bfb7a6"]
AWNING = ["a8322d", "2e6b4f", "1f4e79", "d9a441", "6b3f7a", "c4622d"]
GLASS = ["Glass_26333d", "Glass_2f4654", "Glass_3d5560", "Glass_26333d", "GlassLit_c9b27c"]

ARCHETYPE_KIND = {
    "republican_arcade": "republican",
    "heritage_stone": "republican",
    "bank_modernist": "modern",
    "office_tower": "modern",
    "civic_alcaldia": "modern",
    "institutional_loteria": "modern",
    "hotel_soratama": "tower",
    "hotel_urban": "tower",
    "highrise_carr8": "tower",
    "commercial_gallery": "commercial",
    "mall_bolivar_plaza": "commercial",
    "podium_carr8": "commercial",
    "plaza_pavilion": "pavilion",
}


def clean_polygon(points):
    """Layout (x east, z south) -> Blender XY, counter-clockwise, no duplicate or collinear points."""
    pts = [Vector((x, -z)) for x, z in points]
    out = []
    for p in pts:
        if not out or (p - out[-1]).length > 0.05:
            out.append(p)
    if len(out) > 2 and (out[0] - out[-1]).length < 0.05:
        out.pop()
    changed = True
    while changed and len(out) > 3:
        changed = False
        for i in range(len(out)):
            a, b, c = out[i - 1], out[i], out[(i + 1) % len(out)]
            if abs((b - a).normalized().cross((c - b).normalized())) < 0.02 and (b - a).dot(c - b) > 0:
                out.pop(i)
                changed = True
                break
    area = sum(out[i].x * out[(i + 1) % len(out)].y - out[(i + 1) % len(out)].x * out[i].y for i in range(len(out)))
    if area < 0:
        out.reverse()
    return out, abs(area) / 2


def point_in_poly(p, poly):
    inside = False
    j = len(poly) - 1
    for i in range(len(poly)):
        a, b = poly[i], poly[j]
        if (a.y > p.y) != (b.y > p.y) and p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x:
            inside = not inside
        j = i
    return inside


def offset_poly(pts, d):
    """Positive d moves a counter-clockwise polygon inward."""
    out = []
    n = len(pts)
    for i in range(n):
        e1 = (pts[i] - pts[i - 1]).normalized()
        e2 = (pts[(i + 1) % n] - pts[i]).normalized()
        n1 = Vector((-e1.y, e1.x))
        n2 = Vector((-e2.y, e2.x))
        bis = n1 + n2
        bis = n1 if bis.length < 1e-6 else bis.normalized()
        out.append(pts[i] + bis * d / max(0.4, bis.dot(n1)))
    return out


def make_style(kind, height, rng):
    st = {"kind": kind}
    if kind == "republican":
        st.update(
            wall="Plaster_" + rng.choice(PLASTER),
            trim="Stone_" + rng.choice(["ece6d8", "e3dccb", "f2eee4"]),
            wood="Wood_" + rng.choice(ACCENT),
            frame="Paint_" + rng.choice(["f1ece0", "3b3029", "e8e0cf"]),
            roof="RoofTile_" + rng.choice(["b5653c", "a85a36", "c0704a"]),
            bay=rng.uniform(2.7, 3.3),
            shutters=rng.random() < 0.55,
            balcony_floor=0 if rng.random() < 0.7 else -1,
            g=3.9,
            fh=3.3,
        )
    elif kind in ("modern", "tower"):
        st.update(
            wall="Concrete_" + rng.choice(CONCRETE),
            trim="Concrete_" + rng.choice(["dad6cc", "c9c4b8", "e4dfd3"]),
            frame="Metal_" + rng.choice(["3a3f44", "55595c", "2c2f33"]),
            roof="Roof_86837c",
            bay=rng.uniform(3.2, 4.2),
            fins=rng.random() < 0.6,
            balconies=kind == "tower" and rng.random() < 0.8,
            g=4.4,
            fh=3.1,
        )
    else:
        st.update(
            wall="Plaster_" + rng.choice(["e6e1d6", "d9d3c4", "cfd6d9", "e9dfc8", "c9c2b2"]),
            trim="Concrete_d6d1c5",
            frame="Metal_3a3f44",
            roof="Roof_8d8982",
            bay=rng.uniform(3.6, 4.6),
            sign="Paint_" + rng.choice(AWNING),
            g=4.2,
            fh=3.2,
        )
    g = min(st["g"], height * 0.62) if height < 7.5 else st["g"]
    nup = max(0, int(round((height - g) / st["fh"])))
    st["g"] = g if nup > 0 else height
    st["nup"] = nup
    st["fh"] = (height - g) / nup if nup else 0.0
    return st


# -- cells --------------------------------------------------------------------
def _frame_boxes(b, fr, a0, a1, c0, c1, mat, w=0.1, proj=0.05):
    b.box(fr, a0 - w, a0, 0, proj, c0 - w, c1 + w, mat, skip="ib")
    b.box(fr, a1, a1 + w, 0, proj, c0 - w, c1 + w, mat, skip="ib")
    b.box(fr, a0, a1, 0, proj, c1, c1 + w, mat, skip="ilr")
    b.box(fr, a0 - w - 0.06, a1 + w + 0.06, 0, proj + 0.1, c0 - 0.09, c0, mat, skip="i")


def _mullions(b, fr, a0, a1, c0, c1, depth, mat, vertical=1, horizontal=None):
    o1 = -depth + 0.05
    for k in range(1, vertical + 1):
        u = a0 + (a1 - a0) * k / (vertical + 1)
        b.box(fr, u - 0.03, u + 0.03, -depth, o1, c0, c1, mat, skip="itb")
    if horizontal is not None:
        b.box(fr, a0, a1, -depth, o1, horizontal - 0.03, horizontal + 0.03, mat, skip="ilr")


def _railing(b, fr, u0, u1, o1, h0, mat, bars=True):
    top = h0 + 1.0
    b.box(fr, u0, u1, o1 - 0.05, o1, top - 0.05, top, mat)
    b.box(fr, u0, u0 + 0.05, 0, o1, top - 0.05, top, mat)
    b.box(fr, u1 - 0.05, u1, 0, o1, top - 0.05, top, mat)
    if bars:
        n = max(2, int((u1 - u0) / 0.17))
        for k in range(n + 1):
            u = u0 + (u1 - u0) * k / n
            b.box(fr, u - 0.012, u + 0.012, o1 - 0.037, o1 - 0.013, h0, top - 0.05, mat, skip="tb")
        for side_u in (u0 + 0.013, u1 - 0.037):
            for k in range(1, int(o1 / 0.17)):
                b.box(fr, side_u, side_u + 0.024, k * 0.17 - 0.012, k * 0.17 + 0.012, h0, top - 0.05, mat, skip="tb")


def _awning(b, fr, u0, u1, h, mat, reach=1.25, drop=0.55):
    P = fr.p
    a, bb, c, d = P(u0, 0.05, h), P(u1, 0.05, h), P(u1, reach, h - drop), P(u0, reach, h - drop)
    b.face([a, bb, c, d], mat, Z)
    b.face([d, c, P(u1, reach, h - drop - 0.22), P(u0, reach, h - drop - 0.22)], mat, fr.ey)
    b.face([a, d, P(u0, 0.05, h - drop)], mat, -fr.ex)
    b.face([bb, c, P(u1, 0.05, h - drop)], mat, fr.ex)


def ground_cell(b, fr, u0, u1, st, detail, rng):
    kind, g, wall = st["kind"], st["g"], st["wall"]
    bw = u1 - u0
    cu = (u0 + u1) / 2
    if g < 2.6:
        b.quad(fr, u0, u1, 0, g, wall)
        return
    if kind == "republican":
        w = min(bw - 0.9, 2.3)
        spring = g - 0.75 - w / 2
        is_door = rng.random() < 0.55
        back = st["wood"] if is_door else rng.choice(GLASS[:3])
        if spring > 1.7 and w > 1.0:
            b.arch_wall(fr, u0, u1, 0, g, cu, w, spring, 0.38, wall, st["trim"], back, seg=8)
            if detail >= 2:
                b.arch_band(fr, cu, spring, w / 2, w / 2 + 0.16, 0, 0.05, st["trim"], seg=8)
                b.box(fr, cu - w / 2 - 0.16, cu - w / 2, 0, 0.05, 0, spring, st["trim"], skip="ib")
                b.box(fr, cu + w / 2, cu + w / 2 + 0.16, 0, 0.05, 0, spring, st["trim"], skip="ib")
                b.box(fr, cu - w / 2, cu + w / 2, -0.38, -0.3, spring - 0.05, spring + 0.05, st["frame"], skip="ilr")
                if is_door:
                    for s in (-1, 1):
                        x0, x1 = (cu - w / 2 + 0.12, cu - 0.06) if s < 0 else (cu + 0.06, cu + w / 2 - 0.12)
                        b.box(fr, x0, x1, -0.38, -0.33, 0.25, spring * 0.5, st["wood"], skip="i")
                        b.box(fr, x0, x1, -0.38, -0.33, spring * 0.5 + 0.12, spring - 0.2, st["wood"], skip="i")
                else:
                    _mullions(b, fr, cu - w / 2, cu + w / 2, 0, spring, 0.38, st["frame"], vertical=1)
        else:
            b.rect_wall(fr, u0, u1, 0, g, cu - 0.6, cu + 0.6, 0, min(2.5, g - 0.5), 0.3, wall, st["trim"], back)
        half = max(0.6, w / 2 + 0.16)
        b.box(fr, u0, cu - half, 0, 0.06, 0, 0.55, st["trim"], skip="ib")
        b.box(fr, cu + half, u1, 0, 0.06, 0, 0.55, st["trim"], skip="ib")
    elif kind == "commercial":
        a0, a1 = u0 + 0.28, u1 - 0.28
        c0, c1 = 0.4, min(g - 1.05, 3.1)
        b.rect_wall(fr, u0, u1, 0, g, a0, a1, c0, c1, 0.32, wall, st["trim"], rng.choice(GLASS))
        b.box(fr, a0 - 0.05, a1 + 0.05, 0, 0.12, c1 + 0.12, g - 0.3, "Paint_" + rng.choice(AWNING + ["efe9dc", "2b2f33", "e9dfc8"]), skip="i")
        if detail >= 2:
            _mullions(b, fr, a0, a1, c0, c1, 0.32, st["frame"], vertical=2, horizontal=c1 - 0.55)
            b.box(fr, a0 - 0.08, a1 + 0.08, 0, 0.1, 0, c0, "Stone_8f8a80", skip="ib")
        if rng.random() < 0.4:
            _awning(b, fr, a0 - 0.1, a1 + 0.1, c1 + 0.1, "Awning_" + rng.choice(AWNING))
    else:
        a0, a1 = u0 + 0.22, u1 - 0.22
        c0, c1 = 0.2, g - 0.95
        b.rect_wall(fr, u0, u1, 0, g, a0, a1, c0, c1, 0.45, wall, st["trim"], rng.choice(GLASS[:4]))
        if detail >= 2:
            _mullions(b, fr, a0, a1, c0, c1, 0.45, st["frame"], vertical=2, horizontal=c1 - 0.7)
        b.box(fr, u0 - 0.2, u0 + 0.2, 0, 0.18, 0, g, st["trim"], skip="ib")


def upper_cell(b, fr, u0, u1, h0, k, st, detail, rng):
    kind, fh, wall = st["kind"], st["fh"], st["wall"]
    h1 = h0 + fh
    bw = u1 - u0
    cu = (u0 + u1) / 2
    glass = rng.choice(GLASS)
    if kind == "republican":
        w = min(1.3, bw - 0.9)
        balcony = st["balcony_floor"] == k and detail >= 1 and bw > 2.2
        c0 = h0 + (0.14 if balcony else 0.75)
        c1 = min(h1 - 0.55, c0 + (2.35 if balcony else 1.75))
        a0, a1 = cu - w / 2, cu + w / 2
        b.rect_wall(fr, u0, u1, h0, h1, a0, a1, c0, c1, 0.24, wall, st["trim"], glass)
        if detail >= 2:
            _frame_boxes(b, fr, a0, a1, c0, c1, st["trim"])
            _mullions(b, fr, a0, a1, c0, c1, 0.24, st["frame"], vertical=1, horizontal=c0 + (c1 - c0) * 0.68)
            b.box(fr, a0 - 0.22, a1 + 0.22, 0, 0.14, c1 + 0.16, c1 + 0.26, st["trim"], skip="i")
            if st["shutters"] and not balcony:
                for x0, x1 in ((a0 - 0.12 - w / 2, a0 - 0.12), (a1 + 0.12, a1 + 0.12 + w / 2)):
                    b.box(fr, x0, x1, 0, 0.045, c0, c1, st["wood"], skip="i")
        if balcony:
            s0, s1 = a0 - 0.45, a1 + 0.45
            b.box(fr, s0, s1, 0, 0.85, h0 - 0.02, h0 + 0.1, st["trim"], skip="i")
            if detail >= 2:
                b.box(fr, s0 + 0.1, s0 + 0.24, 0, 0.6, h0 - 0.3, h0 - 0.02, st["trim"], skip="it")
                b.box(fr, s1 - 0.24, s1 - 0.1, 0, 0.6, h0 - 0.3, h0 - 0.02, st["trim"], skip="it")
            _railing(b, fr, s0, s1, 0.85, h0 + 0.1, "Metal_2a2d30", bars=detail >= 2)
    elif kind in ("modern", "tower"):
        a0, a1 = u0 + 0.14, u1 - 0.14
        balc = st["balconies"]
        c0 = h0 + (0.12 if balc else 0.95)
        c1 = h1 - 0.5
        b.rect_wall(fr, u0, u1, h0, h1, a0, a1, c0, c1, 0.32, wall, st["trim"], glass)
        if detail >= 2:
            _mullions(b, fr, a0, a1, c0, c1, 0.32, st["frame"], vertical=2)
        if st["fins"] and detail >= 1:
            b.box(fr, u0 - 0.08, u0 + 0.08, 0, 0.42, h0, h1, st["trim"], skip="itb")
        if balc and detail >= 1:
            b.box(fr, u0 + 0.12, u1 - 0.12, 0, 1.15, h0 - 0.14, h0, st["trim"], skip="i")
            P = fr.p
            b.face([P(u0 + 0.14, 1.12, h0), P(u1 - 0.14, 1.12, h0), P(u1 - 0.14, 1.12, h0 + 0.95), P(u0 + 0.14, 1.12, h0 + 0.95)], "GlassRail_9db3ba", fr.ey)
            b.box(fr, u0 + 0.12, u1 - 0.12, 1.08, 1.15, h0 + 0.95, h0 + 1.0, st["frame"])
        elif detail >= 2:
            b.box(fr, a0, a1, 0, 0.1, c0 - 0.08, c0, st["trim"], skip="i")
    else:
        a0, a1 = u0 + 0.4, u1 - 0.4
        c0, c1 = h0 + 0.9, h1 - 0.65
        b.rect_wall(fr, u0, u1, h0, h1, a0, a1, c0, c1, 0.22, wall, st["trim"], glass)
        if detail >= 2:
            _mullions(b, fr, a0, a1, c0, c1, 0.22, st["frame"], vertical=2)
            b.box(fr, a0 - 0.1, a1 + 0.1, 0, 0.1, c0 - 0.08, c0, st["trim"], skip="i")


def facade(b, fr, length, height, st, detail, rng):
    wall, g, nup, fh = st["wall"], st["g"], st["nup"], st["fh"]
    margin = 0.35
    nb = max(1, int((length - 2 * margin) / st["bay"]))
    bw = (length - 2 * margin) / nb
    if detail == 0:
        b.quad(fr, 0, length, 0, height, wall)
        for i in range(nb):
            u0 = margin + i * bw
            if g >= 2.6:
                b.quad(fr, u0 + 0.3, u0 + bw - 0.3, 0.3, g - 0.9, rng.choice(GLASS[:3]), 0.03)
            for k in range(nup):
                h0 = g + k * fh
                b.quad(fr, u0 + bw * 0.25, u0 + bw * 0.75, h0 + 0.8, h0 + fh - 0.6, rng.choice(GLASS[:3]), 0.03)
        return
    b.quad(fr, 0, margin, 0, height, wall)
    b.quad(fr, length - margin, length, 0, height, wall)
    for i in range(nb):
        u0 = margin + i * bw
        ground_cell(b, fr, u0, u0 + bw, st, detail, rng)
        for k in range(nup):
            upper_cell(b, fr, u0, u0 + bw, g + k * fh, k, st, detail, rng)
    kind = st["kind"]
    if nup:
        b.box(fr, 0, length, 0, 0.14, g - 0.14, g + 0.1, st["trim"], skip="i")
    if kind == "republican":
        b.box(fr, 0, length, 0, 0.32, height - 0.32, height, st["trim"], skip="i")
        b.box(fr, 0, length, 0, 0.12, height - 0.5, height - 0.32, st["trim"], skip="it")
        if detail >= 2:
            n = max(1, int(length / 0.5))
            for i in range(n):
                u = (i + 0.5) * length / n
                b.box(fr, u - 0.1, u + 0.1, 0.12, 0.27, height - 0.5, height - 0.32, st["trim"], skip="it")
        b.box(fr, 0, margin, 0, 0.07, 0, height - 0.5, st["trim"], skip="ib")
        b.box(fr, length - margin, length, 0, 0.07, 0, height - 0.5, st["trim"], skip="ib")
    elif kind == "commercial":
        b.box(fr, 0, length, 0, 0.1, height - 0.2, height, st["trim"], skip="i")
    else:
        if g >= 3.5:
            b.box(fr, 0, length, 0, 1.5, g - 0.75, g - 0.55, st["trim"], skip="i")
        b.box(fr, 0, length, 0, 0.1, height - 0.18, height, st["trim"], skip="i")


def roof(b, pts, height, st, area, rng):
    kind = st["kind"]
    n = len(pts)
    if kind == "republican":
        inset = min(2.6, 0.22 * math.sqrt(area))
        rise = inset * 0.62
        eave = offset_poly(pts, -0.5)
        ridge = offset_poly(pts, inset)
        for i in range(n):
            j = (i + 1) % n
            a, c = eave[i], eave[j]
            b.face([(a.x, a.y, height + 0.02), (c.x, c.y, height + 0.02), (ridge[j].x, ridge[j].y, height + rise), (ridge[i].x, ridge[i].y, height + rise)], st["roof"], Z)
            b.face([(pts[i].x, pts[i].y, height), (pts[j].x, pts[j].y, height), (c.x, c.y, height + 0.02), (a.x, a.y, height + 0.02)], st["trim"], -Z)
        b.face([(p.x, p.y, height + rise) for p in ridge], st["roof"], Z)
        return
    par = 0.6 if kind == "commercial" else 0.95
    for i in range(n):
        a, c = pts[i], pts[(i + 1) % n]
        d = c - a
        length = d.length
        if length < 0.05:
            continue
        ex = d / length
        fr = Frame((a.x, a.y, 0), (ex.x, ex.y, 0), (ex.y, -ex.x, 0))
        b.box(fr, 0, length, -0.25, 0, height, height + par, st["wall"], skip="b", top_mat=st["trim"])
    b.face([(p.x, p.y, height + 0.03) for p in pts], st["roof"], Z)
    if area > 120:
        cx = sum(p.x for p in pts) / n
        cy = sum(p.y for p in pts) / n
        centre = Vector((cx, cy))
        if point_in_poly(centre, pts):
            for _ in range(rng.randint(1, 3)):
                s = rng.uniform(2.0, min(5.0, math.sqrt(area) * 0.3))
                ox, oy = rng.uniform(-s, s), rng.uniform(-s, s)
                if not point_in_poly(centre + Vector((ox, oy)), pts):
                    continue
                fr = Frame((cx + ox, cy + oy, 0), (1, 0, 0), (0, 1, 0)).rotated(rng.uniform(0, 1.5))
                if rng.random() < 0.6:
                    b.box(fr, -s / 2, s / 2, -s / 2.6, s / 2.6, height, height + rng.uniform(1.8, 3.0), st["trim"], skip="b")
                else:
                    b.cyl(fr, 0, 0, height, height + 1.9, 0.9, 0.9, 12, "Paint_2e3336")


def pavilion(b, pts, height):
    cx = sum(p.x for p in pts) / len(pts)
    cy = sum(p.y for p in pts) / len(pts)
    for p in pts:
        d = Vector((cx, cy)) - p
        q = p + d.normalized() * 0.45
        fr = Frame((q.x, q.y, 0), (1, 0, 0), (0, 1, 0))
        b.box(fr, -0.2, 0.2, -0.2, 0.2, 0, height - 0.35, "Stone_d8d2c4", skip="b")
    b.prism([(p.x, p.y) for p in offset_poly(pts, -0.7)], height - 0.35, height, "Concrete_d0cbc0", "Roof_8d8982", bottom=True)


def build_building(b, entry, others, detail, forced_kind=None):
    """entry: dict with footprint/height/archetype. others: [(bbox, poly)] for party-wall tests."""
    pts, area = clean_polygon(entry["footprint"])
    if len(pts) < 3 or area < 6:
        return
    rng = random.Random(entry["id"])
    height = max(3.0, float(entry["height"]))
    kind = forced_kind or ARCHETYPE_KIND.get(entry.get("archetype") or "")
    if kind is None:
        roll = rng.random()
        if height >= 17:
            kind = "tower" if roll < 0.55 else "modern"
        elif height <= 7.5:
            kind = "commercial" if roll < 0.55 else "republican"
        else:
            kind = "republican" if roll < 0.5 else ("commercial" if roll < 0.78 else "modern")
    if kind == "pavilion":
        pavilion(b, pts, height)
        return
    st = make_style(kind, height, rng)
    if entry.get("archetype") == "heritage_stone":
        st["wall"] = "Stone_cdc6b6"
    if entry.get("wall"):
        st["wall"] = entry["wall"]
    n = len(pts)
    for i in range(n):
        a, c = pts[i], pts[(i + 1) % n]
        d = c - a
        length = d.length
        if length < 0.08:
            continue
        ex = d / length
        out = Vector((ex.y, -ex.x))
        fr = Frame((a.x, a.y, 0), (ex.x, ex.y, 0), (out.x, out.y, 0))
        hits = 0
        for t in (0.25, 0.5, 0.75):
            probe = a + d * t + out * 0.7
            for (x0, y0, x1, y1), poly in others:
                if x0 <= probe.x <= x1 and y0 <= probe.y <= y1 and point_in_poly(probe, poly):
                    hits += 1
                    break
        if hits >= 2 or length < 2.4:
            b.quad(fr, 0, length, 0, height, st["wall"])
        else:
            facade(b, fr, length, height, st, detail, rng)
    roof(b, pts, height, st, area, rng)
