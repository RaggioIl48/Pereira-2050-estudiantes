"""Original stylised props: vegetation, street furniture, vehicles, pedestrians, monument.

Functions take a hard-edged builder (hb) and/or a smooth-shaded builder (sb) plus a Frame.
"""
import math

from mathutils import Vector

from meshkit import Frame, Z

LEAVES = ["Leaf_3f6b2e", "Leaf_4d7d35", "Leaf_5c8c3a", "Leaf_476f2c"]
LEAF_DARK = "Leaf_2f5527"
CAR_PAINTS = ["CarPaint_c9ccd1", "CarPaint_2b2e33", "CarPaint_8f1d1d", "CarPaint_e9e9e6", "CarPaint_27436b", "CarPaint_6e6f73", "CarPaint_f2c318", "CarPaint_f2c318"]
SKIN = ["Skin_c98f6b", "Skin_a8704a", "Skin_e0b08a", "Skin_8a5a3c"]
SHIRT = ["Cloth_c0392b", "Cloth_2e6da4", "Cloth_e8e4da", "Cloth_f0c040", "Cloth_3b7d5a", "Cloth_8e5aa8", "Cloth_e07b39", "Cloth_30343a"]
PANTS = ["Cloth_2b3140", "Cloth_3a3a3a", "Cloth_4a5a78", "Cloth_6b5a45", "Cloth_1f2024"]
HAIR = ["Hair_1c1410", "Hair_2e2118", "Hair_4a3323", "Hair_0f0f10"]
IRON = "Metal_23272b"


def _blade(mesh, base, tip, half_width, ridge, material, normal):
    """Fold an opaque leaf or petal along its midrib."""
    middle = base.lerp(tip, 0.48)
    keel = middle + ridge
    for edge in (middle - half_width, middle + half_width):
        mesh.face([base, edge, keel], material, normal)
        mesh.face([keel, edge, tip], material, normal)


def _leaf_cluster(mesh, centre, direction, radius, rng):
    """A closed spray of overlapping pointed lobes. Hint each face away from its core."""
    side = Z.cross(direction)
    axis = direction * radius
    cross = side * radius * rng.uniform(0.75, 0.95)
    rim = []
    for i in range(12):
        angle = math.tau * i / 12
        length = rng.uniform(1.04, 1.18) if i % 2 == 0 else rng.uniform(0.63, 0.82)
        offset = (axis * math.cos(angle) + cross * math.sin(angle)) * length
        rim.append(centre + offset - Z * radius * (0.25 if i % 2 == 0 else 0.08))
    upper = centre - axis * 0.16 + Z * (0.45 * radius)
    lower = centre + axis * 0.07 - Z * (0.46 * radius)
    colour = rng.choice(["Leaf_415c38", "Leaf_4b6840", "Leaf_526f41", "Leaf_385839"])
    for i, edge in enumerate(rim):
        other = rim[(i + 1) % len(rim)]
        outward = (edge + other) * 0.5 - centre
        mesh.face([upper, edge, other], colour, outward + Z * radius)
        mesh.face([lower, other, edge], "Leaf_364d32", outward - Z * radius)


def shade_tree(sb, fr, rng, trunk_h=4.6, canopy_r=3.6):
    # PLAZA-0 C2/M1: broad, dark crowns on spreading limbs. Species and palette estimated.
    base = fr.p(0, 0, 0)
    fork = fr.p(rng.uniform(-0.22, 0.22), rng.uniform(-0.22, 0.22), trunk_h * 0.70)
    bark = "Bark_5a493c"
    sb.tube(base, fork, 0.30, 0.19, 8, bark, cap=False)
    phase = rng.uniform(0, math.tau)
    for k in range(5):
        angle = phase + math.tau * k / 5 + rng.uniform(-0.18, 0.18)
        out = Vector((math.cos(angle), math.sin(angle), 0))
        side = Z.cross(out)
        joint = fork + out * (canopy_r * 0.31) + Z * (trunk_h * rng.uniform(0.29, 0.41))
        sb.tube(fork, joint, 0.16, 0.10, 6, bark, cap=False)
        for flank in (-1, 1):
            reach = out * rng.uniform(0.32, 0.54) + side * (flank * rng.uniform(0.18, 0.34))
            tip = joint + reach * canopy_r + Z * rng.uniform(0.42, 1.02)
            sb.tube(joint, tip, 0.095, 0.034, 5, bark, cap=False)
            _leaf_cluster(sb, tip, reach.normalized(), canopy_r * rng.uniform(0.32, 0.43), rng)
            inner = joint.lerp(tip, 0.32) + Z * rng.uniform(0.80, 1.22)
            _leaf_cluster(sb, inner, out, canopy_r * rng.uniform(0.32, 0.42), rng)


def palm(sb, fr, rng, height=7.8):
    # PLAZA-0 C2: grey ring scars and arching, feather-like fronds. Species estimated.
    lean = Vector((rng.uniform(-0.4, 0.4), rng.uniform(-0.25, 0.25), 0))
    base = fr.p(0, 0, 0)
    ring_count = 15
    for i in range(ring_count):
        t = i / ring_count
        end = (i + 1) / ring_count
        foot = base + lean * (t * t) + Z * (height * t)
        head = base + lean * (end * end) + Z * (height * end)
        lip = foot.lerp(head, 0.88)
        radius = 0.235 - 0.085 * t
        next_radius = 0.235 - 0.085 * end
        sb.tube(foot, lip, radius, next_radius + 0.018, 7, "Bark_807c6b", cap=False)
        sb.tube(lip, head, next_radius + 0.018, next_radius, 7, "Bark_aaa38e", cap=False)
    top = base + lean + Z * height
    for k in range(11):
        angle = math.tau * k / 11 + rng.uniform(-0.13, 0.13)
        out = Vector((math.cos(angle), math.sin(angle), 0))
        side = Z.cross(out)
        length = rng.uniform(2.65, 3.65)
        lift = rng.uniform(0.85, 1.65)
        colour = rng.choice(["Frond_4b7143", "Frond_577b46"])
        previous = top
        for i in range(1, 7):
            t = i / 6
            mid = top + out * (length * t) + Z * (lift * math.sin(math.pi * t) - 1.0 * t * t)
            # Narrow midrib joins the paired, individually drooping leaflets.
            rib_width = side * (0.043 * (1.1 - t))
            sb.face([previous - rib_width, mid - rib_width, mid + rib_width, previous + rib_width], colour, Z)
            spread = 0.18 + 0.56 * math.sin(math.pi * (t - 0.08))
            for flank in (-1, 1):
                tip = mid + side * (flank * spread) + out * 0.29 - Z * (0.17 + 0.48 * spread)
                _blade(sb, previous.lerp(mid, 0.20), tip, out * (0.17 * spread), Z * 0.06, colour, Z)
            previous = mid


def lamp(hb, sb, fr, height=4.4):
    sb.cyl(fr, 0, 0, 0, 0.55, 0.17, 0.12, 8, IRON, cap_top=False)
    sb.cyl(fr, 0, 0, 0.55, height - 0.7, 0.07, 0.05, 8, IRON, cap_top=False)
    sb.cyl(fr, 0, 0, height - 0.7, height - 0.62, 0.16, 0.16, 8, IRON, cap_bot=True)
    sb.cyl(fr, 0, 0, height - 0.62, height - 0.12, 0.15, 0.22, 6, "Emissive_fff1c9", cap_top=False)
    sb.cyl(fr, 0, 0, height - 0.12, height + 0.12, 0.28, 0.04, 6, IRON, cap_bot=True)
    sb.cyl(fr, 0, 0, 1.1, 1.18, 0.1, 0.1, 8, IRON, cap_bot=True)


def plaza_lamp(hb, sb, fr, height=4.4):
    metal = "Metal_969b9e"
    sb.cyl(fr, 0, 0, 0, height - 0.55, 0.09, 0.065, 10, metal)
    for side in (-1, 1):
        sb.tube(fr.p(0, 0, height - 0.58), fr.p(side * 0.30, 0, height - 0.10),
                0.04, 0.035, 8, metal)
    sb.cyl(fr, 0, 0, height - 0.12, height, 0.34, 0.43, 16, "Emissive_fff1c9", cap_bot=True)
    sb.cyl(fr, 0, 0, height, height + 0.07, 0.45, 0.35, 16, metal)


def bench(hb, fr, width=2.1):
    wood = "Wood_7a4a2a"
    for u in (-width / 2 + 0.12, width / 2 - 0.18):
        hb.box(fr, u, u + 0.06, -0.28, 0.28, 0, 0.42, IRON)
        hb.box(fr, u, u + 0.06, -0.3, -0.24, 0.42, 0.86, IRON)
        hb.box(fr, u, u + 0.06, -0.28, 0.3, 0.58, 0.62, IRON)
    for k in range(5):
        o = -0.2 + k * 0.105
        hb.box(fr, -width / 2, width / 2, o, o + 0.085, 0.42, 0.46, wood)
    for k in range(3):
        h = 0.54 + k * 0.11
        hb.box(fr, -width / 2, width / 2, -0.3, -0.26, h, h + 0.085, wood)


def plaza_bench(hb, fr, width=2.1):
    concrete = "Concrete_c1bdb4"
    for u in (-width * 0.32, width * 0.32):
        hb.box(fr, u - 0.12, u + 0.12, -0.24, 0.24, 0, 0.34, concrete)
    hb.box(fr, -width / 2, width / 2, -0.32, 0.32, 0.34, 0.47, concrete)
    hb.box(fr, -width / 2, width / 2, -0.32, -0.19, 0.47, 0.78, concrete)


def shoeshine(hb, fr):
    """Open canopy and two working places. Dimensions are illustrative."""
    steel = "Metal_969b9e"
    for u in (-1.55, 1.55):
        for v in (-0.65, 0.65):
            hb.box(fr, u - 0.035, u + 0.035, v - 0.035, v + 0.035, 0, 2.40, steel)
    hb.box(fr, -1.8, 1.8, -0.92, 0.92, 2.40, 2.49, steel)
    for u in (-0.74, 0.74):
        hb.box(fr, u - 0.34, u + 0.34, -0.48, 0.0, 0, 0.56, "Paint_494941")
        hb.box(fr, u - 0.34, u + 0.34, -0.48, -0.40, 0.56, 0.94, "Wood_765a43")
        hb.box(fr, u - 0.22, u + 0.22, 0.15, 0.43, 0, 0.20, "Wood_765a43")


def planter(hb, sb, fr, rng, size=4.8, height=0.56):
    s = size / 2
    hb.box(fr, -s, s, -s, s, 0, height - 0.08, "Brick_a85238", skip="bt")
    for u0, u1, o0, o1 in ((-s - 0.06, s + 0.06, -s - 0.06, -s + 0.3), (-s - 0.06, s + 0.06, s - 0.3, s + 0.06), (-s - 0.06, -s + 0.3, -s + 0.3, s - 0.3), (s - 0.3, s + 0.06, -s + 0.3, s - 0.3)):
        hb.box(fr, u0, u1, o0, o1, height - 0.08, height, "Stone_d9d2c2")
    hb.face([fr.p(-s + 0.3, -s + 0.3, height - 0.06), fr.p(s - 0.3, -s + 0.3, height - 0.06), fr.p(s - 0.3, s - 0.3, height - 0.06), fr.p(-s + 0.3, s - 0.3, height - 0.06)], "Grass_4f7f38", Z)
    # Low branching masses, reddish foliage and small stylised flowers. Species estimated (C2/C7).
    phase = rng.uniform(0, math.tau)
    for i in range(8):
        angle = phase + math.tau * i / 8 + rng.uniform(-0.14, 0.14)
        out = Vector((math.cos(angle), math.sin(angle), 0))
        side = Z.cross(out)
        root = fr.p(out.x * s * 0.65, out.y * s * 0.65, height - 0.05)
        for j in range(3):
            stem = root + side * ((j - 1) * 0.20) + out * rng.uniform(-0.13, 0.13)
            bud = stem + Z * rng.uniform(0.31, 0.59)
            sb.tube(root, bud, 0.022, 0.012, 3, "Bark_5a493c", cap=False)
            for k in range(5):
                a = k * math.tau / 5 + j
                ray = Vector((math.cos(a), math.sin(a), 0))
                blade_base = stem.lerp(bud, 0.26 + 0.10 * k)
                tip = blade_base + ray * rng.uniform(0.19, 0.36) + Z * 0.10
                colour = "Leaf_79483f" if i % 3 == 0 else "Leaf_507144"
                _blade(sb, blade_base, tip, Z.cross(ray) * 0.10, Z * 0.055, colour, Z)
            if (i + j) % 3 == 0:
                for k in range(5):
                    a = k * math.tau / 5
                    ray = Vector((math.cos(a), math.sin(a), 0))
                    _blade(sb, bud, bud + ray * 0.12 + Z * 0.07, Z.cross(ray) * 0.058,
                           Z * 0.025, "Flower_c76166", Z)


def bollard(sb, fr):
    sb.cyl(fr, 0, 0, 0, 0.72, 0.11, 0.1, 8, "Metal_2f3438", cap_top=False)
    sb.dome(fr, 0, 0, 0.72, 0.1, 0.09, 8, 2, "Metal_2f3438")
    sb.cyl(fr, 0, 0, 0.52, 0.58, 0.115, 0.115, 8, "Paint_e8e2d0", cap_top=False)


def trash_bin(sb, fr):
    sb.cyl(fr, 0, 0, 0.08, 0.85, 0.24, 0.27, 10, "Metal_2e5c44", cap_top=False)
    sb.cyl(fr, 0, 0, 0.85, 0.9, 0.29, 0.29, 10, IRON, cap_bot=True)
    sb.cyl(fr, 0, 0, 0, 0.08, 0.2, 0.2, 10, IRON, cap_top=False)


def flagpole(hb, sb, fr, height=12.0):
    sb.cyl(fr, 0, 0, 0, 0.4, 0.2, 0.14, 8, "Stone_bfb6a3")
    sb.cyl(fr, 0, 0, 0.4, height, 0.06, 0.04, 8, "Metal_c9ccd0")
    w, h = 2.7, 1.8
    bands = (("Flag_fcd116", 0.0, 0.5), ("Flag_003893", 0.5, 0.75), ("Flag_ce1126", 0.75, 1.0))
    for mat, t0, t1 in bands:
        for s in range(4):
            u0, u1 = 0.06 + w * s / 4, 0.06 + w * (s + 1) / 4
            o0, o1 = 0.18 * math.sin(s * 1.3), 0.18 * math.sin((s + 1) * 1.3)
            top, bot = height - 0.2 - h * t0, height - 0.2 - h * t1
            hb.face([fr.p(u0, o0, bot), fr.p(u1, o1, bot), fr.p(u1, o1, top), fr.p(u0, o0, top)], mat, fr.ey)


def vendor_cart(hb, sb, fr, rng):
    paint = "Paint_" + rng.choice(["b33a2e", "2d6a8a", "e2b33c", "3b7d5a"])
    hb.box(fr, -0.8, 0.8, -0.45, 0.45, 0.45, 1.0, paint)
    hb.box(fr, -0.85, 0.85, -0.5, 0.5, 1.0, 1.05, "Metal_c9ccd0")
    for u in (-0.55, 0.55):
        sb.tube(fr.p(u, -0.5, 0.3), fr.p(u, -0.56, 0.3), 0.3, 0.3, 10, "Rubber_1b1b1d")
        sb.tube(fr.p(u, 0.5, 0.3), fr.p(u, 0.56, 0.3), 0.3, 0.3, 10, "Rubber_1b1b1d")
    sb.cyl(fr, 0, 0, 1.05, 2.5, 0.025, 0.025, 6, "Metal_c9ccd0")
    awn = "Awning_" + rng.choice(["a8322d", "d9a441", "1f4e79", "2e6b4f", "e8e4da"])
    sb.cyl(fr, 0, 0, 2.2, 2.65, 1.5, 0.0, 8, awn)


def _loft(sb, fr, stations, mat_rule, ring_n=16, tumble=0.0, belt=0.95):
    rings = []
    for x, hw, bot, top in stations:
        mid, hh = (bot + top) / 2, (top - bot) / 2
        ring = []
        for k in range(ring_n):
            a = 2 * math.pi * (k + 0.5) / ring_n
            c, s = math.cos(a), math.sin(a)
            y = hw * math.copysign(abs(c) ** 0.35, c)
            z = mid + hh * math.copysign(abs(s) ** 0.35, s)
            if tumble and z > belt:
                y *= 1.0 - tumble * min(1.0, (z - belt) / max(0.05, top - belt))
            ring.append((x, y, z))
        rings.append(ring)
    for i in range(len(rings) - 1):
        for k in range(ring_n):
            j = (k + 1) % ring_n
            quad = [rings[i][k], rings[i + 1][k], rings[i + 1][j], rings[i][j]]
            cz = sum(q[2] for q in quad) / 4
            cy = sum(q[1] for q in quad) / 4
            cx = sum(q[0] for q in quad) / 4
            a = 2 * math.pi * (k + 1.0) / ring_n
            flat = abs(math.sin(a)) > 0.92
            mat = mat_rule(i, cx, cy, cz, flat)
            centre = fr.p(cx, 0, (stations[i][2] + stations[i][3]) / 2)
            pts = [fr.p(*q) for q in quad]
            sb.face(pts, mat, (pts[0] + pts[2]) / 2 - centre)
    sb.face([fr.p(*q) for q in rings[0]], mat_rule(0, stations[0][0], 0, 0, True), -fr.ex)
    sb.face([fr.p(*q) for q in rings[-1]], mat_rule(len(rings) - 2, stations[-1][0], 0, 0, True), fr.ex)


def _wheels(sb, fr, xs, half, r):
    for x in xs:
        for s in (-1, 1):
            sb.tube(fr.p(x, s * (half - 0.2), r), fr.p(x, s * half, r), r, r, 12, "Rubber_1b1b1d")
            sb.tube(fr.p(x, s * half, r), fr.p(x, s * (half + 0.015), r), r * 0.58, r * 0.55, 10, "Metal_b9bcc0")


def car(sb, fr, rng):
    paint = rng.choice(CAR_PAINTS)
    glass = "Glass_1c252c"
    stations = [
        (-2.15, 0.72, 0.42, 0.78), (-2.05, 0.84, 0.3, 0.92), (-1.75, 0.88, 0.26, 0.98), (-1.35, 0.88, 0.26, 1.0),
        (-1.0, 0.88, 0.26, 1.36), (-0.24, 0.88, 0.26, 1.43), (-0.14, 0.88, 0.26, 1.43), (0.4, 0.88, 0.26, 1.4),
        (1.0, 0.88, 0.26, 0.98), (1.6, 0.88, 0.26, 0.9), (2.02, 0.84, 0.3, 0.82), (2.15, 0.7, 0.42, 0.72),
    ]

    def rule(i, cx, cy, cz, flat):
        if 3 <= i <= 7 and i != 5 and cz > 1.0 and not (flat and cz > 1.3):
            return glass
        return paint

    _loft(sb, fr, stations, rule, tumble=0.2)
    _wheels(sb, fr, (-1.35, 1.35), 0.9, 0.33)
    for s in (-1, 1):
        sb.blob(fr.p(2.12, s * 0.58, 0.64), 0.06, 0.16, 0.09, "Emissive_fff6d8", subdiv=1)
        sb.blob(fr.p(-2.12, s * 0.6, 0.72), 0.05, 0.16, 0.07, "Emissive_c8281e", subdiv=1)
    if paint.endswith("f2c318"):
        sb.blob(fr.p(-0.2, 0, 1.5), 0.2, 0.3, 0.09, "Emissive_fff1c9", subdiv=1)


def bus(sb, fr, rng):
    paint = rng.choice(["CarPaint_2f8a5b", "CarPaint_d8d4c8", "CarPaint_b9442e"])
    xs = [-5.5, -5.4]
    x = -5.0
    while x < 4.6:
        xs += [x, x + 1.25]
        x += 1.5
    xs += [5.2, 5.45, 5.5]
    stations = [(x, 1.27 if abs(x) < 5.45 else 1.15, 0.36, 3.05 if abs(x) < 5.45 else 2.9) for x in xs]

    def rule(i, cx, cy, cz, flat):
        window = i >= 2 and i % 2 == 0 and i < len(xs) - 3
        if 1.45 < cz < 2.5 and not flat and (window or cx > 5.0):
            return "Glass_1c252c"
        if cz > 2.5 and not flat:
            return "CarPaint_e9e9e6"
        return paint

    _loft(sb, fr, stations, rule, ring_n=20)
    _wheels(sb, fr, (-3.6, 3.5), 1.28, 0.5)


def person(sb, fr, rng, walking=True):
    s = rng.uniform(0.93, 1.07)
    skin, shirt, pants, hair = rng.choice(SKIN), rng.choice(SHIRT), rng.choice(PANTS), rng.choice(HAIR)
    stride = rng.uniform(0.12, 0.24) if walking else 0.0

    def P(u, o, h):
        return fr.p(u * s, o * s, h * s)

    for side, f in ((-1, stride), (1, -stride)):
        sb.tube(P(f * 0.2, side * 0.09, 0.88), P(f, side * 0.1, 0.07), 0.095 * s, 0.065 * s, 7, pants, cap=False)
        sb.blob(P(f + 0.06, side * 0.1, 0.05), 0.14 * s, 0.06 * s, 0.05 * s, "Paint_1e1e20", subdiv=1)
        sb.tube(P(0, side * 0.215, 1.38), P(-f * 0.9, side * 0.25, 0.92), 0.055 * s, 0.045 * s, 6, shirt if rng.random() < 0.5 else skin, cap=False)
        sb.blob(P(-f * 0.9, side * 0.25, 0.88), 0.05 * s, 0.045 * s, 0.06 * s, skin, subdiv=1)
    body = Frame(P(0, 0, 0), fr.ex, fr.ey)
    sb.cyl(body, 0, 0, 0.84 * s, 1.16 * s, 0.14 * s, 0.155 * s, 10, shirt, cap_top=False, sy=1.3)
    sb.cyl(body, 0, 0, 1.16 * s, 1.43 * s, 0.155 * s, 0.13 * s, 10, shirt, cap_top=True, sy=1.45)
    sb.cyl(body, 0, 0, 1.43 * s, 1.5 * s, 0.05 * s, 0.05 * s, 6, skin, cap_top=False)
    head = P(0.01, 0, 1.6)
    sb.blob(head, 0.105 * s, 0.1 * s, 0.125 * s, skin, subdiv=2)
    sb.blob(head + Z * 0.035 * s - fr.ex * 0.02 * s, 0.112 * s, 0.107 * s, 0.105 * s, hair, subdiv=2)


def monument(hb, sb, fr):
    """Abstract equestrian bronze on a stone pedestal. A stand-in, not a likeness of the real sculpture."""
    stone, dark, bronze = "Stone_c9c1af", "Stone_8f8778", "Bronze_6a5632"
    hb.cyl(fr, 0, 0, 0, 0.18, 8.0, 8.0, 32, stone)
    hb.cyl(fr, 0, 0, 0.18, 0.36, 7.0, 7.0, 32, stone)
    hb.box(fr, -3.6, 3.6, -2.0, 2.0, 0.36, 0.9, dark, skip="b")
    hb.box(fr, -3.2, 3.2, -1.6, 1.6, 0.9, 4.3, stone, skip="b")
    hb.box(fr, -3.45, 3.45, -1.85, 1.85, 4.3, 4.7, dark)
    for s in (-1, 1):
        hb.box(fr, -2.4, 2.4, s * 1.6 - (0.04 if s > 0 else 0), s * 1.6 + (0.04 if s < 0 else 0), 1.6, 3.5, "Bronze_4a3d24")
    b0 = 4.7
    body = fr.p(0, 0, b0 + 2.6)
    sb.blob(body, 2.0, 0.72, 0.9, bronze, subdiv=2)
    sb.blob(fr.p(-1.3, 0, b0 + 2.75), 1.0, 0.75, 0.95, bronze, subdiv=2)
    neck0, neck1 = fr.p(1.5, 0, b0 + 3.0), fr.p(2.7, 0, b0 + 4.4)
    sb.tube(neck0, neck1, 0.55, 0.34, 8, bronze)
    sb.blob(fr.p(3.15, 0, b0 + 4.5), 0.62, 0.26, 0.3, bronze, subdiv=2)
    for u, o, du, dz in ((1.5, 0.35, 1.5, 0.2), (1.5, -0.35, 1.0, -0.6), (-1.6, 0.4, -1.2, -1.2), (-1.6, -0.4, -0.7, -1.5)):
        knee = fr.p(u + du * 0.55, o, b0 + 1.7 + dz * 0.2)
        sb.tube(fr.p(u, o, b0 + 2.4), knee, 0.3, 0.17, 7, bronze)
        sb.tube(knee, fr.p(u + du, o, b0 + 0.75 + max(dz, -0.7)), 0.17, 0.11, 7, bronze)
    sb.tube(fr.p(-2.2, 0, b0 + 3.0), fr.p(-3.5, 0, b0 + 2.3), 0.22, 0.06, 6, bronze)
    sb.blob(fr.p(-0.1, 0, b0 + 4.1), 0.5, 0.42, 0.95, bronze, subdiv=2)
    sb.blob(fr.p(0.25, 0, b0 + 5.25), 0.27, 0.25, 0.32, bronze, subdiv=2)
    sb.tube(fr.p(0.1, 0.4, b0 + 4.6), fr.p(1.3, 0.55, b0 + 5.6), 0.16, 0.11, 6, bronze)
    sb.tube(fr.p(0.1, -0.4, b0 + 4.6), fr.p(1.0, -0.35, b0 + 3.9), 0.16, 0.11, 6, bronze)
    for s in (-1, 1):
        sb.tube(fr.p(0.0, s * 0.45, b0 + 3.4), fr.p(0.5, s * 0.75, b0 + 2.0), 0.24, 0.13, 6, bronze)
    for k in range(5):
        t = k / 4
        sb.blob(fr.p(1.3 - t * 3.4, 0.5 - t * 0.5, b0 + 5.9 + math.sin(t * 2.6) * 1.3), 0.75 - 0.1 * k, 0.16, 0.55 - 0.06 * k, bronze, subdiv=2, amp=0.25, seed=k)
