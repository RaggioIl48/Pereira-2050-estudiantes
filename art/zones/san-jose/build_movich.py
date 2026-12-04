"""Hotel Movich Pereira (former Hotel de Pereira), exterior only — OSM way 128799666.

A two-storey podium over the outline, a white slab of about ten floors on its northern (Carrera 13)
half with dark window bays and balconies, and a pool terrace with palms on the southern half.
Ten levels come from OSM; the plan of tower and terrace is estimated from public photos.
"""

from __future__ import annotations

import math

from common import Face, Frame, Model, Site, bbox, footprint_faces

BUILDING_ID = "bld_osm_w128799666"
WHITE = "Paint_ecebe5"
GLASS = "Glass_2c3a4a"
FRAME_MAT = "Metal_30343a"
BASE = "Concrete_b5b0a6"
DECK = "Wood_8b5e3c"
WATER = "Glass_3fb0cf"
FROND = "Frond_3f6b35"
TRUNK = "Bark_6b5138"

FRAME = Frame((304.5, 616.2), 4.8)
FLOOR = -5.6
BOTTOM = -12.0
PODIUM = 7.4
STOREY = 3.05
TOWER_FLOORS = 8
TOWER_U = (-21.0, 30.0)
TOWER_V = (-17.0, 0.5)


def _palm(m: Model, u: float, v: float, base: float) -> None:
    x, z = FRAME.at(u, v)
    m.cone((x, z), base, base + 4.2, 0.2, 0.14, TRUNK, 6)
    for k in range(7):
        a = 2 * math.pi * k / 7
        tip = (x + 2.0 * math.cos(a), z + 2.0 * math.sin(a), base + 3.5)
        mid = (x + 1.0 * math.cos(a), z + 1.0 * math.sin(a), base + 4.7)
        m.beam((x, z, base + 4.2), mid, 0.28, FROND)
        m.beam(mid, tip, 0.2, FROND)


def _tower_face(face: Face, base: float, balcony_bays: set[int], bay: float) -> None:
    height = TOWER_FLOORS * STOREY
    count = max(1, round(face.length / bay))
    step = face.length / count
    face.box(0.1, face.length - 0.1, base, base + height, 0.0, 0.05, GLASS)
    for floor in range(TOWER_FLOORS + 1):
        z = base + floor * STOREY
        face.box(0.0, face.length, z - 0.3, z + 0.35, 0.0, 0.24, WHITE)
    for i in range(count + 1):
        s = min(face.length - 0.28, max(0.28, i * step))
        face.box(s - 0.28, s + 0.28, base, base + height + 0.35, 0.0, 0.42, WHITE)
    for i in range(count):
        mid = (i + 0.5) * step
        face.box(mid - 0.04, mid + 0.04, base, base + height, 0.05, 0.1, FRAME_MAT)
        if i not in balcony_bays:
            continue
        for floor in range(TOWER_FLOORS):
            z = base + floor * STOREY
            face.box(mid - step * 0.42, mid + step * 0.42, z + 0.2, z + 0.36, 0.0, 1.15, WHITE)
            face.box(mid - step * 0.42, mid + step * 0.42, z + 1.3, z + 1.38, 1.07, 1.15, FRAME_MAT)
            face.box(mid - step * 0.42, mid + step * 0.42, z + 0.36, z + 0.95, 1.1, 1.13, GLASS)


def build(site: Site, collection):
    footprint = site.footprint(BUILDING_ID)
    min_x, max_x, min_z, max_z = bbox(footprint)
    m = Model(((min_x + max_x) * 0.5, (min_z + max_z) * 0.5), BOTTOM)
    deck = FLOOR + PODIUM

    # Podium: base following the slope, shop level, upper level with ribbon windows.
    m.prism(footprint, BOTTOM, FLOOR, BASE)
    m.prism(footprint, FLOOR, deck, WHITE)
    for face in footprint_faces(m, footprint):
        if face.length < 4.0:
            continue
        face.box(0.5, face.length - 0.5, FLOOR + 0.2, FLOOR + 3.3, 0.0, 0.08, GLASS)
        face.box(0.5, face.length - 0.5, FLOOR + 4.7, FLOOR + 6.4, 0.0, 0.08, GLASS)
        face.box(0.0, face.length, FLOOR + 3.5, FLOOR + 4.0, 0.0, 0.6, WHITE)
        face.box(0.0, face.length, deck - 0.15, deck + 0.25, -0.1, 0.18, BASE)
        count = max(1, round(face.length / 4.2))
        for i in range(count + 1):
            s = min(face.length - 0.25, max(0.25, i * face.length / count))
            face.box(s - 0.25, s + 0.25, FLOOR, deck, 0.0, 0.22, WHITE)
        # Lower openings where the street drops below the shop level.
        for i in range(count):
            mid = (i + 0.5) * face.length / count
            ground = site.height(*face.at(mid, 0.5))
            if FLOOR - ground > 2.6:
                face.box(mid - 1.4, mid + 1.4, ground + 0.5, ground + 2.4, 0.0, 0.08, FRAME_MAT)
            if FLOOR - ground > 5.4:
                face.box(mid - 1.4, mid + 1.4, ground + 3.3, ground + 4.8, 0.0, 0.08, GLASS)

    # Entrance canopy towards Carrera 13 and the church.
    north = Face(m, FRAME.at(-8.0, -17.3), FRAME.at(8.0, -17.3), (-FRAME.v[0], -FRAME.v[1]))
    north.box(2.0, 14.0, FLOOR + 3.9, FLOOR + 4.5, 0.0, 3.2, WHITE)
    north.box(2.2, 13.8, FLOOR + 4.0, FLOOR + 4.4, 3.2, 3.25, FRAME_MAT)
    north.text("MOVICH", 8.0, FLOOR + 4.02, 0.55, 3.31, WHITE)

    # The slab.
    u0, u1 = TOWER_U
    v0, v1 = TOWER_V
    top = deck + TOWER_FLOORS * STOREY
    m.prism(FRAME.rect(u0, u1, v0, v1), deck, top, WHITE)
    south = Face(m, FRAME.at(u0, v1), FRAME.at(u1, v1), FRAME.v)
    north_tower = Face(m, FRAME.at(u0, v0), FRAME.at(u1, v0), (-FRAME.v[0], -FRAME.v[1]))
    east = Face(m, FRAME.at(u1, v0), FRAME.at(u1, v1), FRAME.u)
    west = Face(m, FRAME.at(u0, v0), FRAME.at(u0, v1), (-FRAME.u[0], -FRAME.u[1]))
    _tower_face(south, deck, set(range(1, 16, 2)), 3.2)
    _tower_face(north_tower, deck, set(range(2, 16, 3)), 3.2)
    _tower_face(east, deck, {1, 2}, 4.4)
    _tower_face(west, deck, set(), 4.4)

    # Parapet, rooftop volume and lettering.
    m.prism(FRAME.rect(u0 - 0.3, u1 + 0.3, v0 - 0.3, v1 + 0.3), top + 0.35, top + 1.5, WHITE)
    m.prism(FRAME.rect(u0 + 8.0, u0 + 24.0, v0 + 3.0, v1 - 3.0), top + 1.5, top + 4.0, WHITE)
    for face, centre, outward_offset in ((east, east.length * 0.5, 0.34), (north_tower, north_tower.length * 0.72, 0.34)):
        face.box(centre - 4.6, centre + 4.6, top + 0.2, top + 2.4, outward_offset - 0.1, outward_offset + 0.1, FRAME_MAT)
        face.text("MOVICH", centre, top + 0.7, 1.7, outward_offset + 0.12, WHITE, 8.4)

    # Pool terrace on the southern half of the podium.
    m.prism(FRAME.rect(-26.0, 27.0, 2.5, 15.5), deck, deck + 0.18, DECK)
    m.prism(FRAME.rect(-7.0, 13.0, 5.5, 12.5), deck + 0.18, deck + 0.42, WHITE)
    m.prism(FRAME.rect(-6.4, 12.4, 6.1, 11.9), deck + 0.42, deck + 0.46, WATER)
    for u, v in ((-23.0, 5.0), (-16.0, 13.5), (-11.0, 5.0), (17.0, 13.0), (23.0, 5.5), (25.5, 13.5)):
        _palm(m, u, v, deck + 0.18)
    for u in (-3.0, 1.0, 5.0, 9.0):
        m.prism(FRAME.rect(u, u + 0.8, 13.4, 15.0), deck + 0.18, deck + 0.55, WHITE)

    return m.finish("HotelMovich", collection), m
