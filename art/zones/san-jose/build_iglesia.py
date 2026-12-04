"""Iglesia San José (Nuestra Señora del Carmen), exterior only — OSM way 806202994.

Neogothic basilica: grey-taupe ribbed walls with white capitals, front facing EAST with two octagonal
corner towers, central gable with rose window, three pointed portals, aisles with buttresses and
lancets, a transept gable, and the apse to the west. Published length 51.5 m and height 20 m
(pereiraysustemploshistoricos.blogspot.com, 2009); other dimensions are estimated from photos.
"""

from __future__ import annotations

from common import Face, Frame, Model, Site, bbox

BUILDING_ID = "bld_osm_w806202994"
WALL = "Paint_a39c90"
RIB = "Paint_8f887d"
TRIM = "Paint_e6e1d6"
ROOF = "RoofTile_8f4a36"
DOOR = "Wood_5a231b"
GLASS = "Glass_33425e"
PLINTH = "Concrete_b5b0a6"

# Nave axis and extents measured on the OSM outline (frame origin 320, 545; axis 16.4° south of east).
FRAME = Frame((320.0, 545.0), 16.4)
FRONT_U = 28.6
WEST_U = -18.5
AXIS_V = -0.2
AISLE_HALF = 10.3
NAVE_HALF = 5.4
FLOOR = -5.3
BOTTOM = -10.0


def _pinnacle(m: Model, u: float, v: float, z0: float, height: float, size: float = 0.55) -> None:
    centre = FRAME.at(u, v)
    m.cone(centre, z0, z0 + height * 0.45, size * 0.55, size * 0.55, TRIM, 4)
    m.cone(centre, z0 + height * 0.45, z0 + height, size * 0.62, 0.03, WALL, 4)


def _gable_roof(m: Model, u0: float, u1: float, v0: float, v1: float, eave: float, ridge: float, mat: str) -> None:
    mid = (v0 + v1) * 0.5
    m.solid(
        [
            [(*FRAME.at(u0, v0), eave), (*FRAME.at(u0, mid), ridge), (*FRAME.at(u0, v1), eave)],
            [(*FRAME.at(u1, v0), eave), (*FRAME.at(u1, mid), ridge), (*FRAME.at(u1, v1), eave)],
        ],
        mat,
    )


def _portal(face: Face, sc: float, width: float, spring: float, apex: float, gable_top: float) -> None:
    f = FLOOR
    # Archivolts: three nested pointed frames stepping into the doorway.
    for step, (grow, depth, mat) in enumerate(((1.1, 0.30, RIB), (0.7, 0.42, WALL), (0.32, 0.54, TRIM))):
        face.arch(sc, f, width + grow * 2, f + spring, f + apex + grow, 0.0 + step * 0.01, depth - step * 0.2, mat)
    face.arch(sc, f, width, f + spring, f + apex, 0.1, 0.34, DOOR)
    # Coffered leaves.
    for k in range(1, 4):
        s = sc - width * 0.5 + width * k / 4
        face.box(s - 0.05, s + 0.05, f, f + spring, 0.34, 0.40, RIB if k == 2 else DOOR)
    for row in range(1, int(spring / 0.7) + 1):
        face.box(sc - width * 0.48, sc + width * 0.48, f + row * 0.7 - 0.04, f + row * 0.7 + 0.04, 0.34, 0.39, DOOR)
    # White capitals at the springing of the arch.
    for sign in (-1.0, 1.0):
        for k in range(3):
            s = sc + sign * (width * 0.5 + 0.18 + k * 0.36)
            face.box(s - 0.13, s + 0.13, f + spring - 0.28, f + spring + 0.14, 0.0, 0.64 - k * 0.14, TRIM)
    # Gablet with finial above the archivolts.
    half = width * 0.5 + 1.25
    base = f + spring + 0.7
    face.bar(sc - half, base, sc, f + gable_top, 0.28, 0.2, 0.62, TRIM)
    face.bar(sc + half, base, sc, f + gable_top, 0.28, 0.2, 0.62, TRIM)
    face.box(sc - 0.12, sc + 0.12, f + gable_top - 0.1, f + gable_top + 1.0, 0.3, 0.52, TRIM)
    face.box(sc - 0.32, sc + 0.32, f + gable_top + 0.45, f + gable_top + 0.65, 0.34, 0.48, TRIM)


def _tower(m: Model, u: float, v: float) -> None:
    centre = FRAME.at(u, v)
    f = FLOOR
    m.cone(centre, f, f + 17.0, 2.45, 2.35, WALL, 8)
    for z, r in ((6.4, 2.7), (11.6, 2.62), (16.8, 2.75)):
        m.cone(centre, f + z, f + z + 0.45, r, r, TRIM, 8)
    m.cone(centre, f + 17.25, f + 21.2, 1.75, 1.65, WALL, 8)
    m.cone(centre, f + 21.2, f + 21.55, 2.0, 2.0, TRIM, 8)
    # Crown of pinnacles and short spire.
    for du, dv in ((1.9, 0), (-1.9, 0), (0, 1.9), (0, -1.9), (1.35, 1.35), (-1.35, 1.35), (1.35, -1.35), (-1.35, -1.35)):
        _pinnacle(m, u + du, v + dv, f + 17.2, 3.0, 0.42)
    m.cone(centre, f + 21.55, f + 25.2, 1.35, 0.08, WALL, 8)
    m.beam((*centre, f + 25.0), (*centre, f + 26.2), 0.14, TRIM)
    # Lancets on the faces that look out (east, north and south).
    for du, dv in ((1.0, 0.0), (0.0, 1.0), (0.0, -1.0)):
        radius = 2.28
        a = FRAME.at(u + du * radius - dv * 0.9, v + dv * radius + du * 0.9)
        b = FRAME.at(u + du * radius + dv * 0.9, v + dv * radius - du * 0.9)
        outward = (FRAME.u[0] * du + FRAME.v[0] * dv, FRAME.u[1] * du + FRAME.v[1] * dv)
        face = Face(m, a, b, outward)
        mid = face.length * 0.5
        for z0, spring, apex in ((7.4, 9.8, 10.9), (12.5, 14.9, 16.0)):
            face.arch(mid, f + z0 - 0.15, 1.05, f + spring, f + apex + 0.2, -0.05, 0.14, TRIM)
            face.arch(mid, f + z0, 0.66, f + spring, f + apex, 0.1, 0.18, GLASS)
        face.arch(mid, f + 17.9, 0.7, f + 19.6, f + 20.4, -0.55, -0.42, GLASS)


def build(site: Site, collection):
    footprint = site.footprint(BUILDING_ID)
    min_x, max_x, min_z, max_z = bbox(footprint)
    m = Model(((min_x + max_x) * 0.5, (min_z + max_z) * 0.5), BOTTOM)
    f = FLOOR
    v0, v1 = AXIS_V - AISLE_HALF, AXIS_V + AISLE_HALF
    n0, n1 = AXIS_V - NAVE_HALF, AXIS_V + NAVE_HALF

    # Base following the slope.
    m.prism(footprint, BOTTOM, f, PLINTH)

    # Aisles with lean-to roofs, nave with clerestory and gable roof.
    m.prism(FRAME.rect(WEST_U, FRONT_U - 0.6, v0, n0), f, f + 8.6, WALL)
    m.prism(FRAME.rect(WEST_U, FRONT_U - 0.6, n1, v1), f, f + 8.6, WALL)
    m.prism(FRAME.rect(WEST_U, FRONT_U - 0.6, n0, n1), f, f + 14.6, WALL)
    for edge, inner in ((v0, n0), (v1, n1)):
        m.solid(
            [
                [(*FRAME.at(WEST_U, edge), f + 8.6), (*FRAME.at(WEST_U, inner), f + 8.6), (*FRAME.at(WEST_U, inner), f + 10.8)],
                [(*FRAME.at(FRONT_U - 1.0, edge), f + 8.6), (*FRAME.at(FRONT_U - 1.0, inner), f + 8.6), (*FRAME.at(FRONT_U - 1.0, inner), f + 10.8)],
            ],
            ROOF,
        )
    _gable_roof(m, WEST_U - 0.2, FRONT_U - 0.8, n0 - 0.3, n1 + 0.3, f + 14.6, f + 18.6, ROOF)

    # Apse (west) and the low annex on the north side of the outline.
    apse = [FRAME.at(u, v) for u, v in ((-18.5, -5.2), (-21.5, -5.2), (-24.4, -2.5), (-24.4, 1.9), (-21.5, 4.8), (-18.5, 4.8))]
    m.prism(apse, f, f + 11.5, WALL)
    m.solid(
        [[(x, z, f + 11.5) for x, z in apse], [(*FRAME.at(-18.6, AXIS_V + (k - 2.5) * 0.12), f + 15.0) for k in range(6)]],
        ROOF,
    )
    m.prism(FRAME.rect(WEST_U, 20.0, -14.1, v0), f, f + 5.2, WALL)
    m.prism(FRAME.rect(WEST_U - 0.1, 20.1, -14.2, v0), f + 5.2, f + 5.55, ROOF)

    # Transept gable about a third of the way back from the front.
    for sign, edge in ((-1.0, v0), (1.0, v1)):
        t0, t1 = 7.5, 16.5
        inner = AXIS_V + sign * (NAVE_HALF - 0.2)
        m.prism(FRAME.rect(t0, t1, min(inner, edge), max(inner, edge)), f + 8.0, f + 13.4, WALL)
        face = Face(m, FRAME.at(t0, edge), FRAME.at(t1, edge), (FRAME.v[0] * sign, FRAME.v[1] * sign))
        mid = face.length * 0.5
        face.poly([(0.0, f + 13.4), (face.length, f + 13.4), (mid, f + 17.8)], -1.0, 0.0, WALL)
        face.bar(0.0, f + 13.4, mid, f + 17.9, 0.34, 0.0, 0.2, TRIM)
        face.bar(face.length, f + 13.4, mid, f + 17.9, 0.34, 0.0, 0.2, TRIM)
        face.ring(mid, f + 12.2, 1.55, 1.95, 0.0, 0.22, TRIM)
        face.disc(mid, f + 12.2, 1.55, 0.0, 0.1, GLASS)
        face.bar(mid - 1.5, f + 12.2, mid + 1.5, f + 12.2, 0.1, 0.1, 0.16, TRIM)
        face.bar(mid, f + 10.7, mid, f + 13.7, 0.1, 0.1, 0.16, TRIM)
        _portal(face, mid, 2.2, 3.4, 5.0, 7.6)
        for s in (0.15, face.length - 0.15):
            u, v = FRAME.local(face.at(s, 0.1))
            _pinnacle(m, u, v, f + 13.4, 3.4)
        # Ridge of the transept roof meets the nave roof.
        m.solid(
            [
                [(*FRAME.at(t0, edge - sign * 0.9), f + 13.3), (*FRAME.at((t0 + t1) / 2, edge - sign * 0.9), f + 17.5), (*FRAME.at(t1, edge - sign * 0.9), f + 13.3)],
                [(*FRAME.at(t0, AXIS_V), f + 13.3), (*FRAME.at((t0 + t1) / 2, AXIS_V), f + 17.5), (*FRAME.at(t1, AXIS_V), f + 13.3)],
            ],
            ROOF,
        )

    # Side walls: lancets, rosettes, buttresses with pinnacles, clerestory.
    bays = [-14.5, -10.1, -5.7, -1.3, 3.1, 20.7, 25.1]
    for sign, edge, nave in ((-1.0, v0, n0), (1.0, v1, n1)):
        outward = (FRAME.v[0] * sign, FRAME.v[1] * sign)
        side = Face(m, FRAME.at(WEST_U, edge), FRAME.at(FRONT_U, edge), outward)
        upper = Face(m, FRAME.at(WEST_U, nave), FRAME.at(FRONT_U, nave), outward)
        # On the north side the annex hides the lower storey.
        low = sign > 0
        for u in bays:
            s = u - WEST_U
            if low:
                side.arch(s, f + 1.0, 1.75, f + 4.2, f + 5.75, 0.0, 0.12, TRIM)
                side.arch(s, f + 1.25, 1.2, f + 4.2, f + 5.4, 0.08, 0.18, GLASS)
                side.box(s - 0.05, s + 0.05, f + 1.25, f + 5.1, 0.18, 0.22, TRIM)
            side.ring(s, f + 7.2, 0.55, 0.8, 0.0, 0.14, TRIM, 10)
            side.disc(s, f + 7.2, 0.55, 0.0, 0.08, GLASS, 10)
            upper.arch(s, f + 10.9, 1.45, f + 12.8, f + 14.15, 0.0, 0.12, TRIM)
            upper.arch(s, f + 11.1, 1.0, f + 12.8, f + 13.85, 0.08, 0.18, GLASS)
        side.box(0.0, side.length - 1.0, f + 8.35, f + 8.7, 0.0, 0.28, TRIM)
        upper.box(0.0, upper.length - 1.0, f + 14.35, f + 14.75, 0.0, 0.3, TRIM)
        for u in (-16.7, -12.3, -7.9, -3.5, 0.9, 5.3, 18.5, 22.9):
            s = u - WEST_U
            side.box(s - 0.38, s + 0.38, f - 0.2, f + 8.9, 0.0, 0.75 if low else 0.25, RIB)
            pu, pv = FRAME.local(side.at(s, 0.35 if low else 0.05))
            _pinnacle(m, pu, pv, f + 8.9, 2.5, 0.5)
    # South transept door steps and side door of the apse side are on the street.

    # East front: central gable with rose window between the towers.
    front = Face(m, FRAME.at(FRONT_U, v0), FRAME.at(FRONT_U, v1), FRAME.u)
    mid = AISLE_HALF
    m.prism(FRAME.rect(FRONT_U - 1.2, FRONT_U, v0, v1), f, f + 8.8, WALL)
    m.prism(FRAME.rect(FRONT_U - 1.2, FRONT_U, n0 - 0.4, n1 + 0.4), f + 8.8, f + 14.6, WALL)
    front.poly([(mid - 5.9, f + 14.6), (mid + 5.9, f + 14.6), (mid, f + 20.6)], -1.2, 0.0, WALL)
    for sign in (-1.0, 1.0):
        front.bar(mid + sign * 6.1, f + 14.5, mid, f + 20.8, 0.42, 0.0, 0.32, TRIM)
        for k in (0.25, 0.5, 0.75):
            u, v = FRAME.local(front.at(mid + sign * 6.0 * (1 - k), -0.1))
            _pinnacle(m, u, v, f + 14.5 + 6.2 * k, 1.35, 0.3)
    front.box(mid - 0.14, mid + 0.14, f + 20.5, f + 22.6, -0.1, 0.18, TRIM)
    front.box(mid - 0.65, mid + 0.65, f + 21.5, f + 21.8, -0.1, 0.18, TRIM)
    # Ribbed mouldings of the facade.
    s = mid - NAVE_HALF
    while s <= mid + NAVE_HALF:
        front.box(s - 0.09, s + 0.09, f + 8.8, f + 14.4, 0.0, 0.16, RIB)
        s += 0.9
    s = 0.4
    while s <= AISLE_HALF * 2 - 0.4:
        front.box(s - 0.1, s + 0.1, f, f + 8.2, 0.0, 0.14, RIB)
        s += 0.75
    front.box(0.0, AISLE_HALF * 2, f + 8.4, f + 8.9, 0.0, 0.34, TRIM)
    front.box(mid - 5.7, mid + 5.7, f + 14.35, f + 14.8, 0.0, 0.36, TRIM)
    # Rose window.
    zc = f + 12.4
    front.ring(mid, zc, 2.45, 3.0, 0.0, 0.34, TRIM, 24)
    front.disc(mid, zc, 2.45, 0.0, 0.2, GLASS, 24)
    front.ring(mid, zc, 0.55, 0.8, 0.2, 0.3, TRIM, 12)
    for dx, dz in ((1, 0), (0.707, 0.707), (0, 1), (-0.707, 0.707), (-1, 0), (-0.707, -0.707), (0, -1), (0.707, -0.707)):
        front.bar(mid + dx * 0.75, zc + dz * 0.75, mid + dx * 2.45, zc + dz * 2.45, 0.14, 0.2, 0.3, TRIM)
    front.arch(mid, f + 17.0, 0.9, f + 18.0, f + 18.8, 0.0, 0.1, GLASS)
    # Three portals.
    _portal(front, mid, 3.0, 4.6, 6.9, 9.9)
    for sign in (-1.0, 1.0):
        _portal(front, mid + sign * 6.4, 1.9, 3.5, 5.2, 7.7)

    _tower(m, FRONT_U - 1.7, v0 + 2.0)
    _tower(m, FRONT_U - 1.7, v1 - 2.0)

    # Steps down to the sidewalk.
    for k in range(5):
        top = f - k * 0.22
        m.prism(FRAME.rect(FRONT_U + k * 0.34, FRONT_U + (k + 1) * 0.34, v0 + 0.6, v1 - 0.6), BOTTOM + 1.0, top - 0.02, PLINTH)

    return m.finish("IglesiaSanJose", collection), m
