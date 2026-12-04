"""Stylised exterior of the Catedral de Nuestra Señora de la Pobreza (Pereira).

Original geometry. Proportions are approximate: the open-data footprint gives the
position, orientation, width (~24.6 m) and length (~72 m); elevations are estimated
from the public reference photos already cited in art/plaza-bolivar/README.md.
"""
import math

from mathutils import Vector

from meshkit import Frame, Z

BRICK = "Brick_b5553c"
BRICK_DARK = "Brick_9c4733"
STONE = "Stone_e4dccb"
STONE_DARK = "Stone_bfb6a3"
WOOD = "Wood_4a2c1c"
WOOD_LIGHT = "Wood_6a4026"
TILE = "RoofTile_a9583a"
SILVER = "Metal_bfc5c9"
PLASTER = "Plaster_d6d4cd"
GLASS = "GlassStained_2c4a66"
DARK = "Paint_14161a"
IRON = "Metal_22252a"

W = 12.3  # half width of the body
NAVE = 6.2  # half width of the central nave
DEPTH = 72.0
BASE = 0.6  # floor level at the portals


def _portal(b, C, u0, u1, cu, w, spring, top):
    r = w / 2
    b.arch_wall(C, u0, u1, 0, top, cu, w, spring, 1.15, BRICK, STONE, WOOD, seg=14, sill=BASE)
    b.arch_band(C, cu, spring, r, r + 0.5, 0, 0.14, STONE, seg=14)
    b.arch_band(C, cu, spring, r + 0.5, r + 0.68, 0, 0.22, STONE_DARK, seg=14)
    # keystone
    b.box(C, cu - 0.28, cu + 0.28, 0, 0.3, spring + r - 0.05, spring + r + 0.85, STONE, skip="i")
    for s in (-1, 1):
        x = cu + s * (r + 0.25)
        b.box(C, x - 0.25, x + 0.25, 0, 0.14, BASE, spring, STONE, skip="ib")
        b.box(C, x - 0.34, x + 0.34, 0, 0.24, spring - 0.18, spring + 0.14, STONE, skip="i")
        b.box(C, x - 0.34, x + 0.34, 0, 0.22, BASE, BASE + 0.5, STONE, skip="i")
    back = -1.15
    # transom and fanlight
    b.box(C, cu - r, cu + r, back, back + 0.16, spring - 0.14, spring + 0.14, WOOD_LIGHT, skip="ilr")
    fan = b.arch_points(cu, spring + 0.14, r - 0.22, 12)
    b.face([C.p(x, back + 0.05, y) for x, y in fan], GLASS, C.ey)
    for i in range(1, 6):
        a = math.pi * i / 6
        p0 = C.p(cu, back + 0.1, spring + 0.14)
        p1 = C.p(cu + (r - 0.1) * math.cos(a), back + 0.1, spring + 0.14 + (r - 0.1) * math.sin(a))
        b.tube(p0, p1, 0.045, 0.045, 5, WOOD_LIGHT, cap=False)
    # door leaves with raised panels
    for s in (-1, 1):
        x0, x1 = (cu - r + 0.08, cu - 0.04) if s < 0 else (cu + 0.04, cu + r - 0.08)
        b.box(C, x0, x1, back, back + 0.08, BASE, spring - 0.14, WOOD_LIGHT, skip="i")
        rows = 3
        ph = (spring - 0.14 - BASE - 0.3) / rows
        for k in range(rows):
            y0 = BASE + 0.2 + k * ph
            b.box(C, x0 + 0.18, x1 - 0.18, back + 0.08, back + 0.13, y0, y0 + ph - 0.2, WOOD, skip="i")
        hx = x1 - 0.12 if s < 0 else x0 + 0.12
        b.cyl(Frame(C.p(hx, back + 0.13, BASE + 1.15), C.ex, C.ez, C.ey), 0, 0, 0, 0.08, 0.07, 0.07, 8, IRON)


def _pilaster(b, C, u, h0, h1, w=0.9, proj=0.35):
    b.box(C, u - w / 2, u + w / 2, 0, proj, h0 + 0.5, h1 - 0.55, STONE, skip="ib")
    b.box(C, u - w / 2 - 0.12, u + w / 2 + 0.12, 0, proj + 0.1, h0, h0 + 0.5, STONE, skip="i")
    b.box(C, u - w / 2 - 0.08, u + w / 2 + 0.08, 0, proj + 0.07, h1 - 0.55, h1 - 0.35, STONE, skip="i")
    b.box(C, u - w / 2 - 0.16, u + w / 2 + 0.16, 0, proj + 0.14, h1 - 0.35, h1, STONE, skip="i")
    for k in range(3):
        x = u - w / 2 + w * (k + 0.5) / 3
        b.box(C, x - 0.05, x + 0.05, proj, proj + 0.03, h0 + 0.8, h1 - 0.8, STONE_DARK, skip="i")


def _entablature(b, fr, u0, u1, h, dentils=True, scale=1.0):
    s = scale
    b.box(fr, u0, u1, 0, 0.3 * s, h, h + 0.45 * s, STONE, skip="i")
    b.box(fr, u0, u1, 0, 0.22 * s, h + 0.45 * s, h + 0.85 * s, BRICK_DARK, skip="itb")
    b.box(fr, u0 - 0.1, u1 + 0.1, 0, 0.75 * s, h + 0.85 * s, h + 1.2 * s, STONE, skip="i")
    b.box(fr, u0 - 0.05, u1 + 0.05, 0, 0.5 * s, h + 0.72 * s, h + 0.85 * s, STONE, skip="it")
    if dentils:
        n = max(1, int((u1 - u0) / 0.48))
        for i in range(n):
            u = u0 + (i + 0.5) * (u1 - u0) / n
            b.box(fr, u - 0.11, u + 0.11, 0.22 * s, 0.46 * s, h + 0.52 * s, h + 0.72 * s, STONE, skip="it")
    return h + 1.2 * s


def _balustrade(b, fr, u0, u1, h, o0=0.0):
    b.box(fr, u0, u1, o0 - 0.3, o0 + 0.05, h, h + 0.18, STONE)
    b.box(fr, u0, u1, o0 - 0.3, o0 + 0.05, h + 0.85, h + 1.0, STONE)
    n = max(2, int((u1 - u0) / 0.42))
    for i in range(n):
        u = u0 + (i + 0.5) * (u1 - u0) / n
        b.cyl(fr, u, o0 - 0.125, h + 0.18, h + 0.85, 0.1, 0.07, 6, STONE, cap_top=False)
    for u in (u0, u1):
        b.box(fr, u - 0.25, u + 0.25, o0 - 0.4, o0 + 0.12, h, h + 1.25, STONE)
        b.dome(fr, u, o0 - 0.14, h + 1.25, 0.22, 0.3, 8, 3, STONE)


def _clock(b, fr, u, o, h, r=1.25):
    b.arch_band(fr, u, h, r, r + 0.3, o, o + 0.2, STONE, seg=24, a0=0, a1=2 * math.pi)
    disc = [(u + r * math.cos(2 * math.pi * i / 24), h + r * math.sin(2 * math.pi * i / 24)) for i in range(24)]
    b.face([fr.p(x, o + 0.05, y) for x, y in disc], "Paint_efe9da", fr.ey)
    for i in range(12):
        a = 2 * math.pi * i / 12
        p0 = fr.p(u + (r - 0.28) * math.cos(a), o + 0.08, h + (r - 0.28) * math.sin(a))
        p1 = fr.p(u + (r - 0.08) * math.cos(a), o + 0.08, h + (r - 0.08) * math.sin(a))
        b.tube(p0, p1, 0.035, 0.035, 4, DARK)
    b.tube(fr.p(u, o + 0.1, h), fr.p(u + 0.1, o + 0.1, h + r * 0.78), 0.04, 0.03, 4, DARK)
    b.tube(fr.p(u, o + 0.1, h), fr.p(u + r * 0.5, o + 0.1, h - 0.18), 0.05, 0.04, 4, DARK)


def _rose(b, fr, u, o, h, r):
    b.arch_band(fr, u, h, r, r + 0.38, o, o + 0.18, STONE, seg=24, a0=0, a1=2 * math.pi)
    b.arch_band(fr, u, h, r * 0.3, r * 0.3 + 0.1, o - 0.42, o - 0.3, STONE, seg=12, a0=0, a1=2 * math.pi)
    for i in range(8):
        a = 2 * math.pi * i / 8
        p0 = fr.p(u + r * 0.34 * math.cos(a), o - 0.34, h + r * 0.34 * math.sin(a))
        p1 = fr.p(u + r * math.cos(a), o - 0.34, h + r * math.sin(a))
        b.tube(p0, p1, 0.06, 0.06, 5, STONE, cap=False)


def _side_wall(b, fr, length, h, bay, win_w, sill, spring, buttress_h):
    """Aisle or clerestory wall: arched windows between buttresses."""
    n = max(1, int(length / bay))
    bw = length / n
    for i in range(n):
        u0 = i * bw
        cu = u0 + bw / 2
        b.arch_wall(fr, u0, u0 + bw, 0, h, cu, win_w, spring, 0.4, BRICK, STONE, GLASS, seg=8, sill=sill)
        b.arch_band(fr, cu, spring, win_w / 2, win_w / 2 + 0.2, 0, 0.07, STONE, seg=8)
        b.box(fr, cu - win_w / 2 - 0.2, cu + win_w / 2 + 0.2, 0, 0.16, sill - 0.14, sill, STONE, skip="i")
        b.box(fr, cu - 0.04, cu + 0.04, -0.4, -0.3, sill, spring + win_w / 2 - 0.1, STONE_DARK, skip="itb")
        if buttress_h:
            b.box(fr, u0 - 0.5, u0 + 0.5, 0, 0.8, 0, buttress_h, BRICK, skip="ib")
            b.box(fr, u0 - 0.58, u0 + 0.58, 0, 0.9, buttress_h, buttress_h + 0.22, STONE, skip="i")
            b.box(fr, u0 - 0.5, u0 + 0.5, 0, 0.45, buttress_h + 0.22, buttress_h + 1.6, BRICK, skip="ib")
            b.box(fr, u0 - 0.58, u0 + 0.58, 0, 0.55, buttress_h + 1.6, buttress_h + 1.8, STONE, skip="i")
    if buttress_h:
        b.box(fr, length - 0.5, length + 0.5, 0, 0.8, 0, buttress_h, BRICK, skip="ib")
    b.box(fr, 0, length, 0, 0.18, 0, 0.9, STONE_DARK, skip="ib")
    b.box(fr, 0, length, 0, 0.4, h - 0.35, h, STONE, skip="i")


def build_cathedral(b, origin, front):
    """origin: facade centre on the ground (Blender XY). front: unit vector toward the plaza."""
    ey = Vector((front[0], front[1], 0.0)).normalized()
    ex = Vector((-ey.y, ey.x, 0.0))
    C = Frame((origin[0], origin[1], 0.0), ex, ey)

    # steps and plinth
    for i in range(3):
        b.box(C, -10.2 - (2 - i) * 0.0, 10.2, 0, 1.65 - 0.5 * i, 0.15 * i, 0.15 * (i + 1) + (0.15 if i == 2 else 0), STONE_DARK, skip="ib")
    b.box(C, -W - 0.2, W + 0.2, 0, 0.16, 0, 0.95, STONE_DARK, skip="ib")

    # lower register with three portals
    reg1 = 10.0
    b.quad(C, -W, -8.7, 0, reg1, BRICK)
    b.quad(C, 8.7, W, 0, reg1, BRICK)
    _portal(b, C, -8.7, -3.2, -5.95, 3.4, BASE + 4.5, reg1)
    _portal(b, C, -3.2, 3.2, 0.0, 4.4, BASE + 5.3, reg1)
    _portal(b, C, 3.2, 8.7, 5.95, 3.4, BASE + 4.5, reg1)
    for u in (-8.7, -3.2, 3.2, 8.7):
        _pilaster(b, C, u, 0.95, reg1)
    top1 = _entablature(b, C, -W - 0.3, W + 0.3, reg1)

    # Recessed loggia above the three portals, with a broad plaster pediment.
    loggia_top = 15.0
    b.box(C, -W, W, -2.3, -1.65, top1, loggia_top, BRICK)
    for i in range(8):
        u = -W + 1 + i * (2 * W - 2) / 7
        b.cyl(C, u, 0, top1, loggia_top, 0.37, 0.31, 12, STONE)
        b.box(C, u - 0.46, u + 0.46, -0.46, 0.46, loggia_top - 0.25, loggia_top, STONE)
    cornice = _entablature(b, C, -W, W, loggia_top)
    peak = cornice + 6.0
    b.circle_wall(C, -W, W, cornice, cornice + 3.0, 0, cornice + 1.5,
                  1.15, 0.24, PLASTER, STONE, GLASS, seg=24)
    _rose(b, C, 0, 0, cornice + 1.5, 1.15)
    b.face([C.p(-W, 0, cornice + 3), C.p(W, 0, cornice + 3), C.p(0, 0, peak)], PLASTER, C.ey)
    for side in (-1, 1):
        b.tube(C.p(side * W, 0, cornice + 3), C.p(0, 0, peak), 0.17, 0.17, 8, STONE)

    # Faceted drums with arched belfry openings and metal caps. Photo-derived ratios.
    for u, depth, radius, base, cap, rise in [
        (0, -6.3, 5.35, 16.8, 29.1, 4.9),
        (-10.9, -2.5, 2.55, 15.0, 23.1, 2.75),
        (10.9, -2.5, 2.55, 15.0, 23.1, 2.75),
    ]:
        centre = Frame(C.p(u, depth, 0), C.ex, C.ey)
        side_width = 2 * radius * math.sin(math.pi / 8)
        for k in range(8):
            angle = k * math.pi / 4
            normal = C.ex * math.sin(angle) + C.ey * math.cos(angle)
            along = C.ex * math.cos(angle) - C.ey * math.sin(angle)
            face = Frame(centre.p(0, 0, 0) + normal * (radius * math.cos(math.pi / 8)), along, normal)
            b.arch_wall(face, -side_width / 2, side_width / 2, base, cap,
                        0, side_width * 0.49, cap - radius * 0.55, 0.28,
                        PLASTER, STONE, DARK, sill=cap - radius * 1.20)
        b.cyl(centre, 0, 0, cap, cap + 0.32, radius + 0.17, radius + 0.17, 8,
              STONE, cap_bot=True, a0=math.pi / 8)
        b.dome(centre, 0, 0, cap + 0.32, radius, rise, 24, 8, SILVER)
        crown = cap + 0.32 + rise
        b.cyl(centre, 0, 0, crown - 0.10, crown + 0.45, 0.20, 0.10, 8, STONE)
        b.box(centre, -0.06, 0.06, -0.06, 0.06, crown + 0.45, crown + 1.58, IRON)
        b.box(centre, -0.32, 0.32, -0.06, 0.06, crown + 1.10, crown + 1.21, IRON)

    # nave, aisles and roofs
    aisle_h, nave_h, ridge = 10.4, 17.0, 20.8
    right = Frame(C.p(W, -3.2, 0), -C.ey, C.ex)
    left = Frame(C.p(-W, -DEPTH, 0), C.ey, -C.ex)
    for fr in (right, left):
        _side_wall(b, fr, DEPTH - 3.2, aisle_h, 6.25, 1.7, 3.2, 6.2, 8.2)
    for s, fr in ((1, Frame(C.p(NAVE, -7.2, 0), -C.ey, C.ex)), (-1, Frame(C.p(-NAVE, -DEPTH, 0), C.ey, -C.ex))):
        up = fr.moved(h=12.9)
        _side_wall(b, up, DEPTH - 7.2, nave_h - 12.9, 6.25, 1.2, 0.9, 2.3, 0)
    for s in (-1, 1):
        # lean-to aisle roof
        b.face([C.p(s * (W + 0.5), -2.0, aisle_h + 0.02), C.p(s * (W + 0.5), -DEPTH, aisle_h + 0.02), C.p(s * NAVE, -DEPTH, 12.9), C.p(s * NAVE, -2.0, 12.9)], TILE, Z)
        b.face([C.p(s * W, -2.0, aisle_h), C.p(s * NAVE, -2.0, aisle_h), C.p(s * NAVE, -2.0, 12.9)], BRICK, C.ey)
        # main gable roof
        b.face([C.p(s * (NAVE + 0.5), -7.0, nave_h - 0.1), C.p(s * (NAVE + 0.5), -DEPTH - 0.3, nave_h - 0.1), C.p(0, -DEPTH - 0.3, ridge), C.p(0, -7.0, ridge)], TILE, Z)
    b.face([C.p(-NAVE, -DEPTH, nave_h), C.p(NAVE, -DEPTH, nave_h), C.p(0, -DEPTH, ridge)], BRICK, -C.ey)
    b.face([C.p(-NAVE, -7.2, nave_h), C.p(NAVE, -7.2, nave_h), C.p(0, -7.2, ridge)], BRICK, C.ey)
    b.face([C.p(-NAVE, -DEPTH, 12.9), C.p(NAVE, -DEPTH, 12.9), C.p(NAVE, -DEPTH, nave_h), C.p(-NAVE, -DEPTH, nave_h)], BRICK, -C.ey)
    b.box(C, -0.25, 0.25, -DEPTH - 0.3, -7.0, ridge - 0.05, ridge + 0.2, TILE)

    # apse
    back = Frame(C.p(0, -DEPTH, 0), C.ex, C.ey)
    b.cyl(back, 0, 0, 0, aisle_h, W, W, 20, BRICK, cap_top=False, a0=math.pi, a1=2 * math.pi)
    b.cyl(back, 0, 0, aisle_h, aisle_h + 0.35, W + 0.35, W + 0.35, 20, STONE, cap_top=False, a0=math.pi, a1=2 * math.pi)
    b.cyl(back, 0, 0, aisle_h + 0.3, 13.2, W + 0.5, NAVE, 20, TILE, cap_top=False, a0=math.pi, a1=2 * math.pi)
    b.cyl(back, 0, 0, 12.9, nave_h, NAVE, NAVE, 14, BRICK, cap_top=False, a0=math.pi, a1=2 * math.pi)
    b.cyl(back, 0, 0, nave_h - 0.1, ridge, NAVE + 0.5, 0.0, 14, TILE, a0=math.pi, a1=2 * math.pi)
    for k in range(7):
        a = math.pi + math.pi * (k + 0.5) / 7
        fr = Frame(back.p(W * math.cos(a), W * math.sin(a), 0), back.ex * -math.sin(a) + back.ey * math.cos(a), back.ex * math.cos(a) + back.ey * math.sin(a))
        b.box(fr, -0.65, 0.65, -0.02, 0.06, 3.4, 7.2, GLASS, skip="i")
        b.arch_band(fr, 0, 7.2, 0.65, 0.85, 0, 0.1, STONE, seg=8)
        b.box(fr, -0.85, 0.85, 0, 0.16, 3.26, 3.4, STONE, skip="i")
    return C
