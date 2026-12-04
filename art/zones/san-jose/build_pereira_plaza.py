"""Centro Comercial Pereira Plaza, exterior only — OSM way 128799665 (Carrera 13 #15-35).

Seen from the street: dark grey panel fronts over ochre shop levels, a glazed entrance tower with the
name and a curved metal canopy, a white upper volume and curved terrace towards Calle 15, a gold
rounded corner with white columns, and parking levels where the block drops towards Calle 16.
Which front holds each element, and every dimension above the outline, is estimated from photos.
"""

from __future__ import annotations

import math

from common import Face, Model, Site, bbox, footprint_faces

BUILDING_ID = "bld_osm_w128799665"
DARK = "Paint_4b5057"
OCHRE = "Paint_c8913f"
WHITE = "Paint_eeece5"
BASE = "Paint_8b939c"
GLASS = "Glass_2d4256"
METAL = "Metal_b9bec4"
RED = "Paint_b52a2f"
ORANGE = "Paint_f29a1f"
GOLD = "Paint_d8ab45"

FLOOR = -6.5
BOTTOM = -20.4
ROOF = FLOOR + 13.6


def _shops(face: Face, site: Site, s0: float, s1: float) -> None:
    count = max(1, round((s1 - s0) / 4.6))
    step = (s1 - s0) / count
    for i in range(count):
        mid = s0 + (i + 0.5) * step
        face.box(mid - step * 0.38, mid + step * 0.38, FLOOR + 0.15, FLOOR + 3.5, 0.0, 0.1, GLASS)
        face.box(mid - 0.05, mid + 0.05, FLOOR + 0.15, FLOOR + 3.5, 0.1, 0.16, METAL)
    for i in range(count + 1):
        s = min(face.length - 0.3, max(0.3, s0 + i * step))
        face.box(s - 0.3, s + 0.3, FLOOR, FLOOR + 4.4, 0.0, 0.3, OCHRE)


def _parking(face: Face, site: Site) -> None:
    """Open parking slots in the base, one row per level that clears the ground."""
    count = max(1, round(face.length / 5.0))
    step = face.length / count
    for i in range(count):
        mid = (i + 0.5) * step
        ground = site.height(*face.at(mid, 0.6))
        level = FLOOR - 3.2
        while level > ground - 0.4:
            if level + 2.3 > ground + 0.4:
                face.box(mid - step * 0.4, mid + step * 0.4, max(level + 0.9, ground + 0.2), level + 2.3, 0.0, 0.08, DARK)
            face.box(mid - step * 0.5, mid + step * 0.5, level + 2.9, level + 3.15, 0.0, 0.18, WHITE)
            level -= 3.2


def _bands(face: Face, heights: tuple[float, ...], mat: str = BASE, depth: float = 0.35) -> None:
    for z in heights:
        face.box(0.0, face.length, FLOOR + z, FLOOR + z + 0.42, 0.0, depth, mat)


def _star(face: Face, sc: float, zc: float, radius: float, o: float) -> None:
    for k in range(5):
        a = math.pi / 2 + 2 * math.pi * k / 5
        face.poly(
            [
                (sc + radius * math.cos(a), zc + radius * math.sin(a)),
                (sc + radius * 0.42 * math.cos(a + math.pi / 5), zc + radius * 0.42 * math.sin(a + math.pi / 5)),
                (sc, zc),
                (sc + radius * 0.42 * math.cos(a - math.pi / 5), zc + radius * 0.42 * math.sin(a - math.pi / 5)),
            ],
            o,
            o + 0.12,
            (ORANGE, RED, GOLD, ORANGE, RED)[k],
        )


def build(site: Site, collection):
    footprint = site.footprint(BUILDING_ID)
    min_x, max_x, min_z, max_z = bbox(footprint)
    m = Model(((min_x + max_x) * 0.5, (min_z + max_z) * 0.5), BOTTOM)

    m.prism(footprint, BOTTOM, FLOOR, BASE)
    m.prism(footprint, FLOOR, ROOF, DARK)
    m.prism(footprint, ROOF, ROOF + 0.25, BASE)
    # Roof plant and skylight.
    m.prism([(285, 680), (318, 684), (316, 706), (283, 702)], ROOF + 0.25, ROOF + 1.9, BASE)
    m.prism([(290, 715), (322, 718), (321, 728), (289, 725)], ROOF + 0.25, ROOF + 1.2, GLASS)

    for face in footprint_faces(m, footprint):
        nx, nz = face.n
        face.box(0.0, face.length, ROOF, ROOF + 1.1, -0.25, 0.08, WHITE if nx > 0.7 else DARK)
        rotunda = nx > 0.25 and nz > 0.25 and face.at(face.length * 0.5, 0)[1] > 730
        if rotunda:
            # Gold rounded corner on white columns.
            face.box(0.0, face.length, FLOOR + 4.4, ROOF + 0.8, 0.0, 0.18, GOLD)
            face.box(0.0, face.length, FLOOR + 0.2, FLOOR + 3.9, 0.0, 0.1, GLASS)
            face.box(0.0, face.length, FLOOR + 4.1, FLOOR + 4.7, 0.0, 1.5, WHITE)
            face.box(0.0, face.length, FLOOR + 8.8, FLOOR + 9.2, 0.0, 0.5, WHITE)
            for s in (0.25, face.length - 0.25):
                x, z = face.at(s, 1.15)
                m.cone((x, z), min(site.height(x, z), FLOOR) - 0.2, FLOOR + 4.1, 0.28, 0.28, WHITE, 10)
            continue
        if face.length < 3.0:
            continue
        _parking(face, site)
        if nx > 0.7 and face.length > 30.0:
            # Calle 15: shops, curved grey terrace with railing and the white upper volume.
            _shops(face, site, 0.4, face.length - 0.4)
            face.box(0.0, face.length, FLOOR + 8.2, ROOF + 0.9, 0.0, 0.5, WHITE)
            segments = 12
            for i in range(segments):
                a, b = face.length * i / segments, face.length * (i + 1) / segments
                reach = 0.9 + 1.1 * math.sin(math.pi * (i + 0.5) / segments)
                face.box(a, b, FLOOR + 4.4, FLOOR + 5.5, 0.0, reach, BASE)
                face.box(a, b, FLOOR + 6.4, FLOOR + 6.5, reach - 0.1, reach, METAL)
                face.box(a, a + 0.08, FLOOR + 5.5, FLOOR + 6.4, reach - 0.1, reach, METAL)
            face.box(0.3, face.length - 0.3, FLOOR + 5.5, FLOOR + 8.1, 0.0, 0.08, GLASS)
            # Glazed entrance tower with the name, near the northern end.
            at_start = face.at(0, 0)[1] < face.at(face.length, 0)[1]
            sc = 12.0 if at_start else face.length - 12.0
            face.box(sc - 5.0, sc + 5.0, FLOOR, ROOF + 2.6, 0.0, 2.4, GLASS)
            for ds in (-5.0, -2.5, 0.0, 2.5, 5.0):
                face.box(sc + ds - 0.1, sc + ds + 0.1, FLOOR, ROOF + 2.6, 2.4, 2.5, METAL)
            for z in (4.2, 8.4):
                face.box(sc - 5.0, sc + 5.0, FLOOR + z, FLOOR + z + 0.2, 2.4, 2.48, METAL)
            face.box(sc - 5.3, sc + 5.3, ROOF + 2.6, ROOF + 3.0, -0.2, 2.7, METAL)
            face.box(sc - 4.8, sc + 4.8, FLOOR + 10.6, FLOOR + 13.0, 2.5, 2.62, DARK)
            face.text("PEREIRA PLAZA", sc, FLOOR + 11.35, 1.35, 2.66, WHITE, 9.2)
            for i in range(10):
                a, b = sc - 7.0 + 1.4 * i, sc - 7.0 + 1.4 * (i + 1)
                reach = 3.0 + 2.2 * math.sin(math.pi * (i + 0.5) / 10)
                face.box(a, b, FLOOR + 3.7, FLOOR + 4.15, 2.4, reach + 0.4, METAL)
            # Red vertical totem on the sidewalk.
            totem = sc + (9.0 if at_start else -9.0)
            ground = site.height(*face.at(totem, 3.2))
            face.box(totem - 0.55, totem + 0.55, ground - 0.2, ground + 7.5, 2.8, 3.25, RED)
            face.text("PLAZA", totem, ground + 6.2, 0.34, 3.28, WHITE, 0.95)
        elif nz > 0.7 and face.length > 30.0:
            # Carrera 15: ochre shop level, grey cornices, dark panels with the logo and the name.
            _shops(face, site, 0.4, face.length - 0.4)
            face.box(0.0, face.length, FLOOR + 4.8, FLOOR + 6.2, 0.0, 0.22, OCHRE)
            _bands(face, (4.4, 8.9, 13.2))
            for i in range(round(face.length / 6.5)):
                s = 3.2 + i * 6.5
                face.box(s - 1.6, s + 1.6, FLOOR + 6.7, FLOOR + 8.4, 0.0, 0.1, GLASS)
            logo = face.length * 0.5
            face.box(logo - 11.0, logo + 11.0, FLOOR + 9.5, FLOOR + 13.0, 0.0, 0.3, DARK)
            _star(face, logo - 8.8, FLOOR + 11.25, 1.55, 0.3)
            face.text("PEREIRA PLAZA", logo + 1.6, FLOOR + 10.6, 1.65, 0.34, WHITE, 16.0)
        elif nx > 0.5:
            # Short returns by the rounded corner and the notch towards Calle 15.
            _shops(face, site, 0.3, face.length - 0.3)
            face.box(0.0, face.length, FLOOR + 4.8, ROOF, 0.0, 0.2, OCHRE)
            _bands(face, (4.4, 8.9))
        else:
            # North and west backs: ochre upper wall with sparse windows.
            face.box(0.0, face.length, FLOOR + 8.9, ROOF, 0.0, 0.15, OCHRE)
            _bands(face, (4.4, 8.9), depth=0.25)
            count = int(face.length // 5.5)
            for i in range(count):
                s = (i + 0.5) * face.length / count
                for z in (1.2, 5.8):
                    face.box(s - 1.3, s + 1.3, FLOOR + z, FLOOR + z + 1.9, 0.0, 0.1, GLASS)

    return m.finish("PereiraPlaza", collection), m
