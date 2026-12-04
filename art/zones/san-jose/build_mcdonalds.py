"""McDonald's corner on Avenida Circunvalar and Calle 14 (#15-20) — OSM way 652498901.

From street photos of January 2022: red brick shop level, red panel with the golden M, the name on a
dark band, a red vertical totem, and upper floors in light grey with ribbon windows and the gym sign.
Heights and the position of each sign are estimated.
"""

from __future__ import annotations

from common import Face, Model, Site, bbox, footprint_faces

BUILDING_ID = "bld_osm_w652498901"
BRICK = "Brick_9e4f36"
RED = "Paint_c1272d"
YELLOW = "Paint_f7bf14"
DARK = "Paint_2b2d30"
LIGHT = "Paint_dedcd6"
GLASS = "Glass_30455a"
WHITE = "Paint_f6f5f0"
FROND = "Frond_3f6b35"
TRUNK = "Bark_6b5138"

FLOOR = -7.0
BOTTOM = -8.6
SHOP = FLOOR + 4.6
TOP = FLOOR + 14.6


def _golden_m(face: Face, sc: float, z0: float, height: float, o: float) -> None:
    """Two arches drawn as one stroke."""
    half = height * 0.52
    points = [
        (-half, 0.0), (-half * 0.88, 0.62), (-half * 0.62, 0.98), (-half * 0.42, 1.0), (-half * 0.2, 0.74),
        (0.0, 0.34), (half * 0.2, 0.74), (half * 0.42, 1.0), (half * 0.62, 0.98), (half * 0.88, 0.62), (half, 0.0),
    ]
    thickness = height * 0.13
    for (s0, e0), (s1, e1) in zip(points, points[1:]):
        face.bar(sc + s0, z0 + e0 * height, sc + s1, z0 + e1 * height, thickness, o, o + 0.14, YELLOW)


def _palm(m: Model, x: float, z: float, base: float) -> None:
    m.cone((x, z), base, base + 5.0, 0.2, 0.13, TRUNK, 6)
    for dx, dz in ((1, 0), (0.5, 0.87), (-0.5, 0.87), (-1, 0), (-0.5, -0.87), (0.5, -0.87)):
        mid = (x + dx * 1.1, z + dz * 1.1, base + 5.5)
        m.beam((x, z, base + 5.0), mid, 0.26, FROND)
        m.beam(mid, (x + dx * 2.1, z + dz * 2.1, base + 4.4), 0.18, FROND)


def build(site: Site, collection):
    footprint = site.footprint(BUILDING_ID)
    min_x, max_x, min_z, max_z = bbox(footprint)
    m = Model(((min_x + max_x) * 0.5, (min_z + max_z) * 0.5), BOTTOM)

    m.prism(footprint, BOTTOM, SHOP, BRICK)
    m.prism(footprint, SHOP, TOP, LIGHT)
    m.prism(footprint, TOP, TOP + 0.3, DARK)

    south = west = None
    for face in footprint_faces(m, footprint):
        if face.length < 6.0:
            continue
        nx, nz = face.n
        face.box(0.0, face.length, TOP - 0.1, TOP + 0.8, -0.2, 0.1, LIGHT)
        # Upper floors: ribbon windows.
        for z in (6.4, 9.7, 12.4):
            face.box(0.6, face.length - 0.6, FLOOR + z, FLOOR + z + 1.5, 0.0, 0.08, GLASS)
            face.box(0.4, face.length - 0.4, FLOOR + z - 0.18, FLOOR + z, 0.0, 0.22, WHITE)
        if nz > 0.7 and (south is None or face.length > south.length):
            south = face
        if nx < -0.7 and (west is None or face.length > west.length):
            west = face
        # Shop level: glazing between brick piers.
        count = max(1, round(face.length / 4.4))
        step = face.length / count
        for i in range(count):
            mid = (i + 0.5) * step
            face.box(mid - step * 0.36, mid + step * 0.36, FLOOR + 0.15, FLOOR + 3.1, 0.0, 0.1, GLASS)
            face.box(mid - 0.05, mid + 0.05, FLOOR + 0.15, FLOOR + 3.1, 0.1, 0.16, DARK)
        face.box(0.0, face.length, FLOOR + 3.3, FLOOR + 4.5, 0.0, 0.3, DARK)

    for face, with_name in ((south, True), (west, False)):
        centre = face.length * 0.5
        face.box(0.0, face.length, FLOOR + 3.15, FLOOR + 3.35, 0.0, 1.4, RED)
        face.box(centre - 3.4, centre + 3.4, SHOP - 0.1, SHOP + 4.0, 0.0, 0.34, RED)
        _golden_m(face, centre, SHOP + 0.45, 3.0, 0.36)
        label = min(face.length * 0.25, 4.6)
        face.text("McDonald's", label if with_name else centre, FLOOR + 3.55, 0.78, 0.36, WHITE, 6.0)
    face = south
    face.box(face.length * 0.5 - 5.0, face.length * 0.5 + 5.0, TOP - 1.9, TOP - 0.35, 0.0, 0.3, DARK)
    face.text("BODYTECH", face.length * 0.5, TOP - 1.55, 1.0, 0.33, WHITE, 8.5)

    # Red vertical totem and pole sign on the sidewalk, at the Calle 14 corner.
    for s, o, kind in ((1.2, 3.4, "totem"), (face.length - 1.5, 4.2, "pole")):
        x, z = face.at(s, o)
        ground = site.height(x, z)
        if kind == "totem":
            panel = Face(m, face.at(s - 0.6, o), face.at(s + 0.6, o), face.n)
            panel.box(0.0, 1.2, ground - 0.3, ground + 8.2, -0.2, 0.2, RED)
            _golden_m(panel, 0.6, ground + 6.7, 0.85, 0.22)
        else:
            m.cone((x, z), ground - 0.3, ground + 6.0, 0.18, 0.18, DARK, 8)
            panel = Face(m, face.at(s - 1.1, o), face.at(s + 1.1, o), face.n)
            panel.box(0.0, 2.2, ground + 5.8, ground + 8.0, -0.18, 0.18, RED)
            _golden_m(panel, 1.1, ground + 6.15, 1.5, 0.2)
    for s, o in ((4.5, 5.2), (face.length - 5.0, 5.2)):
        x, z = face.at(s, o)
        _palm(m, x, z, site.height(x, z) - 0.2)

    return m.finish("EsquinaMcDonalds", collection), m
