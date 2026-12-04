"""Modular Core glTF 2.0 street elements for Pereira 2050 (12 assets, 1 unit = 1 m).

Standard conventions:
- Scale: 1.0 unit = 1.0 m, +Y up (Blender +Z -> glTF +Y via export_yup=True).
- Street-facing / forward axis: glTF +Z (Blender -Y).
- All curb and pedestrian ramp heights match `DEFAULT_KERB_M = 0.150 m` in `streetGrades.ts`.
"""

from __future__ import annotations

import math

import bpy

from geometry_utils import (
    StreetAssetResult,
    StreetMeshBuilder,
    count_hierarchy_triangles,
    measure_hierarchy_bounds,
)


def _finalize_result(
    slug: str,
    display_name: str,
    category: str,
    builder: StreetMeshBuilder,
    collection: bpy.types.Collection,
    pivot_type: str,
    pivot_description: str,
    notes: str,
) -> StreetAssetResult:
    obj = builder.finalize_object(slug, collection, sharp_angle_deg=40.0)
    mins, maxs = measure_hierarchy_bounds(obj)
    # In Blender Z-up -> glTF Y-up: glTF X = X, glTF Y = Z, glTF Z = -Y
    dim_gltf = (
        round(maxs.x - mins.x, 4),
        round(maxs.z - mins.z, 4),
        round(maxs.y - mins.y, 4),
    )
    tris, verts = count_hierarchy_triangles(obj)
    return StreetAssetResult(
        slug=slug,
        display_name=display_name,
        category=category,
        root=obj,
        pivot_type=pivot_type,
        pivot_description=pivot_description,
        dimensions_gltf=dim_gltf,
        triangle_count=tris,
        vertex_count=verts,
        notes=notes,
    )


def _curb_and_gutter_sections(
    top_h: float = 0.150,
    lip_h: float = 0.016,
) -> tuple[list[tuple[float, float]], list[tuple[float, float]]]:
    """Return closed Blender (y, z) profiles for curb stone (+Y) and gutter apron (-Y)."""
    # Curb body: back at y=+0.18, chamfered street face at y=0.00..+0.03
    batter_y = 0.015 * (top_h / 0.150)
    chamfer_y = 0.032 * (top_h / 0.150)
    chamfer_z = max(lip_h + 0.002, top_h - 0.014 * (top_h / 0.150))
    curb_yz = [
        (0.180, 0.000),
        (0.180, top_h),
        (chamfer_y, top_h),
        (batter_y, chamfer_z),
        (0.000, 0.000),
    ]
    # Gutter apron: y in [-0.37, 0.00], slopes gently down toward carriageway (-Y / glTF +Z)
    gutter_yz = [
        (0.000, 0.000),
        (0.000, lip_h),
        (-0.370, 0.004),
        (-0.370, 0.000),
    ]
    return curb_yz, gutter_yz


def _build_straight_curb(
    slug: str,
    display_name: str,
    curb_mat: str,
    notes: str,
    col: bpy.types.Collection,
    mats: dict[str, bpy.types.Material],
) -> StreetAssetResult:
    b = StreetMeshBuilder(mats)
    curb_yz, gutter_yz = _curb_and_gutter_sections(0.150, 0.016)
    # Two 1.0 m precast modules joined by a subtle 4 mm chamfer notch at x=0 for crisp rhythm
    inset_curb_yz = [
        (0.177, 0.000),
        (0.177, 0.145),
        (0.034, 0.145),
        (0.017, 0.132),
        (0.003, 0.000),
    ]
    b.add_profile_extrusion_x(
        [
            (-1.000, inset_curb_yz),
            (-0.994, curb_yz),
            (-0.006, curb_yz),
            (0.000, inset_curb_yz),
            (0.006, curb_yz),
            (0.994, curb_yz),
            (1.000, inset_curb_yz),
        ],
        curb_mat,
        cap_ends=True,
    )
    b.add_profile_extrusion_x([(-1.000, gutter_yz), (1.000, gutter_yz)], "Concrete_8e8b84", cap_ends=True)

    return _finalize_result(
        slug,
        display_name,
        "bordillos",
        b,
        col,
        "curb_face_center",
        "Centrado en X [-1, +1]; cara del sardinel en Z=0.000 m, cuneta hacia +Z (+0.37 m) y sardinel hacia -Z (-0.18 m); min.y=0.000 m.",
        notes,
    )


def build_bordillo_recto_2m(col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> StreetAssetResult:
    return _build_straight_curb(
        "bordillo-recto-2m",
        "Bordillo Recto con Cuneta (2.0 m)",
        "Curb_c4c0b6",
        "Sardinel prefabricado de concreto con bisel superior, junta constructiva cada 1.0 m y cuneta integrada.",
        col,
        mats,
    )


def build_bordillo_recto_amarillo_2m(col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> StreetAssetResult:
    return _build_straight_curb(
        "bordillo-recto-amarillo-2m",
        "Bordillo Recto Amarillo Prohibido Parquear (2.0 m)",
        "Paint_e6a817",
        "Sardinel de 0.15 m pintado en amarillo tráfico colombiano para zonas de prohibición de estacionamiento.",
        col,
        mats,
    )


def build_bordillo_curvo_r4_45deg(col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> StreetAssetResult:
    b = StreetMeshBuilder(mats)
    radius = 4.0
    segs = 8
    arc_pts: list[tuple[float, float, float]] = []
    arc_nrms: list[tuple[float, float]] = []
    # Curve turns toward sidewalk (+Y in Blender, -Z in glTF) around center (0, R)
    for k in range(segs + 1):
        theta = (math.pi * 0.25) * (k / segs)
        ax = radius * math.sin(theta)
        ay = radius * (1.0 - math.cos(theta))
        # Inward normal toward sidewalk center is (-sin(theta), +cos(theta)) -> matches +Y at theta=0!
        nx = -math.sin(theta)
        ny = math.cos(theta)
        arc_pts.append((ax, ay, 0.0))
        arc_nrms.append((nx, ny))

    curb_yz, gutter_yz = _curb_and_gutter_sections(0.150, 0.016)
    b.add_curved_profile_sweep(arc_pts, arc_nrms, curb_yz, "Curb_c4c0b6", cap_ends=True, smooth=True)
    b.add_curved_profile_sweep(arc_pts, arc_nrms, gutter_yz, "Concrete_8e8b84", cap_ends=True, smooth=True)

    return _finalize_result(
        "bordillo-curvo-r4-45deg",
        "Bordillo Curvo de Esquina R=4.0 m (45°)",
        "bordillos",
        b,
        col,
        "arc_start_curb_face",
        "Inicio del arco en cara del sardinel (0, 0, 0) tangente a +X girando 45° hacia -Z (andén); dos piezas encajan a 90°.",
        "Arco de 45° con radio de cara R=4.0 m, altura 0.15 m y cuneta integrada de 0.37 m.",
    )


def build_bordillo_transicion_rebaje_1m(col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> StreetAssetResult:
    b = StreetMeshBuilder(mats)
    curb_high, gutter_yz = _curb_and_gutter_sections(0.150, 0.016)
    curb_low, _ = _curb_and_gutter_sections(0.022, 0.016)
    b.add_profile_extrusion_x([(-0.500, curb_high), (0.500, curb_low)], "Curb_c4c0b6", cap_ends=True)
    b.add_profile_extrusion_x([(-0.500, gutter_yz), (0.500, gutter_yz)], "Concrete_8e8b84", cap_ends=True)

    return _finalize_result(
        "bordillo-transicion-rebaje-1m",
        "Bordillo Transición Rebaje (1.0 m)",
        "bordillos",
        b,
        col,
        "curb_face_center",
        "Centrado en X [-0.5, +0.5]; desciende linealmente de 0.150 m (en X=-0.5) a 0.022 m (en X=+0.5); min.y=0.000 m.",
        "Pieza de transición suave entre sardinel estándar y vado o rampa peatonal.",
    )


def build_rampa_peatonal_cruce(col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> StreetAssetResult:
    b = StreetMeshBuilder(mats)
    # Total footprint: X in [-1.10, +1.10] (2.20 m), Blender Y in [0.00, +1.50] (glTF Z in [-1.50, 0.00])
    # Central sloped chute: X in [-0.70, +0.70]
    # Rises from z=0.015 m at road lip (y=0.00) to z=0.150 m at y=1.05 m, flat landing y=1.05..1.50 m
    chute_profiles = [
        (-0.700, [(0.000, 0.000), (0.000, 0.015), (1.050, 0.150), (1.500, 0.150), (1.500, 0.000)]),
        (0.700, [(0.000, 0.000), (0.000, 0.015), (1.050, 0.150), (1.500, 0.150), (1.500, 0.000)]),
    ]
    b.add_profile_extrusion_x(chute_profiles, "Concrete_a8a49c", cap_ends=True)

    # Flared side wings connecting outer sidewalk height (0.150 m) down to sloped chute
    left_wing = [
        (-1.100, [(0.000, 0.000), (0.000, 0.150), (1.050, 0.150), (1.500, 0.150), (1.500, 0.000)]),
        (-0.700, [(0.000, 0.000), (0.000, 0.015), (1.050, 0.150), (1.500, 0.150), (1.500, 0.000)]),
    ]
    right_wing = [
        (0.700, [(0.000, 0.000), (0.000, 0.015), (1.050, 0.150), (1.500, 0.150), (1.500, 0.000)]),
        (1.100, [(0.000, 0.000), (0.000, 0.150), (1.050, 0.150), (1.500, 0.150), (1.500, 0.000)]),
    ]
    b.add_profile_extrusion_x(left_wing, "Curb_c4c0b6", cap_ends=True)
    b.add_profile_extrusion_x(right_wing, "Curb_c4c0b6", cap_ends=True)

    # Colombian yellow tactile alert strip along top landing (y in [1.06, 1.46], 1.40 x 0.40 m, +3mm proud to prevent Z-fighting)
    b.add_box(
        center=(0.0, 1.260, 0.149),
        size=(1.400, 0.400, 0.008),
        mat_name="Paint_eab01e",
        preserve_uv=True,
    )

    return _finalize_result(
        "rampa-peatonal-cruce",
        "Rampa Peatonal de Cruce con Franja Podotáctil",
        "rampas",
        b,
        col,
        "ground_front_center",
        "Centrada en X; borde inferior en Z=0.000 m mirando a la calzada (+Z), proyecta 1.50 m hacia -Z (andén); min.y=0.000 m.",
        "Vado accesible con alas laterales en concreto, pendiente central antideslizante y banda podotáctil amarilla.",
    )


def build_rampa_peatonal_esquina(col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> StreetAssetResult:
    b = StreetMeshBuilder(mats)
    # 2.60 x 2.60 m square corner block centered in X/Y: [-1.30, +1.30]
    # In Blender: -X and -Y are the two perpendicular streets (glTF -X and +Z), +X and +Y meet the interior sidewalk corner!
    # Wait: corner apex of the street edge is at (-1.30, -1.30), sidewalk interior is (+1.30, +1.30).
    # Build curved radial fan ramp from outer radius R_in=0.75 (from (-1.3, -1.3)? No, let's center corner circle at (+1.30, +1.30)!)
    cx, cy = 1.30, 1.30
    r_lip = 2.60
    r_top = 1.45
    r_tac_in = 1.02
    r_tac_out = 1.42
    segs = 8

    # Construct diagonal fan segments between theta = pi (pointing -X) and theta = 1.5*pi (pointing -Y)
    import bmesh
    from mathutils import Vector

    def arc_xy(r: float, k: int) -> tuple[float, float]:
        ang = math.pi + (math.pi * 0.5) * (k / segs)
        x = cx + r * math.cos(ang)
        y = cy + r * math.sin(ang)
        # Clamp strictly within [-1.30, +1.30]
        return max(-1.30, min(1.30, x)), max(-1.30, min(1.30, y))

    # Build sidewalk corner slab + sloped fan + tactile arc via clean watertight prisms
    for k in range(segs):
        lx0, ly0 = arc_xy(r_lip, k)
        lx1, ly1 = arc_xy(r_lip, k + 1)
        tx0, ty0 = arc_xy(r_top, k)
        tx1, ty1 = arc_xy(r_top, k + 1)
        ax0, ay0 = arc_xy(r_tac_in, k)
        ax1, ay1 = arc_xy(r_tac_in, k + 1)

        # Sloped fan wedge (0.015 m at outer curb lip -> 0.150 m at r_top)
        sub = bmesh.new()
        pts_bot = [(lx0, ly0, 0.0), (lx1, ly1, 0.0), (tx1, ty1, 0.0), (tx0, ty0, 0.0)]
        pts_top = [(lx0, ly0, 0.015), (lx1, ly1, 0.015), (tx1, ty1, 0.150), (tx0, ty0, 0.150)]
        bv = [sub.verts.new(p) for p in pts_bot]
        tv = [sub.verts.new(p) for p in pts_top]
        sub.faces.new(list(reversed(bv)))
        sub.faces.new(tv)
        for i in range(4):
            inext = (i + 1) % 4
            sub.faces.new([bv[i], bv[inext], tv[inext], tv[i]])
        b._finish_submesh(sub, "Concrete_a8a49c", smooth=False)

        # Tactile alert arc (r_tac_in -> r_top, z=0.153 proud +3mm to prevent Z-fighting)
        sub_t = bmesh.new()
        uv_t = sub_t.loops.layers.uv.new("UVMap")
        tbv = [sub_t.verts.new((p[0], p[1], 0.145)) for p in [(tx0, ty0), (tx1, ty1), (ax1, ay1), (ax0, ay0)]]
        ttv = [sub_t.verts.new((p[0], p[1], 0.153)) for p in [(tx0, ty0), (tx1, ty1), (ax1, ay1), (ax0, ay0)]]
        sub_t.faces.new(list(reversed(tbv)))
        f_top = sub_t.faces.new(ttv)
        u0, u1 = k / segs * 4.0, (k + 1) / segs * 4.0
        for loop, uv in zip(f_top.loops, [(u0, 0.0), (u1, 0.0), (u1, 1.0), (u0, 1.0)]):
            loop[uv_t].uv = uv
        for i in range(4):
            inext = (i + 1) % 4
            sub_t.faces.new([tbv[i], tbv[inext], ttv[inext], ttv[i]])
        b._finish_submesh(sub_t, "Paint_eab01e", smooth=False, preserve_uv=True)

        # Inner corner sidewalk deck triangle meeting (+1.30, +1.30)
        sub_s = bmesh.new()
        sbv = [sub_s.verts.new(p) for p in [(ax0, ay0, 0.0), (ax1, ay1, 0.0), (cx, cy, 0.0)]]
        stv = [sub_s.verts.new(p) for p in [(ax0, ay0, 0.150), (ax1, ay1, 0.150), (cx, cy, 0.150)]]
        sub_s.faces.new(list(reversed(sbv)))
        sub_s.faces.new(stv)
        for i in range(3):
            inext = (i + 1) % 3
            sub_s.faces.new([sbv[i], sbv[inext], stv[inext], stv[i]])
        b._finish_submesh(sub_s, "Sidewalk_c2bdb4", smooth=False)

    return _finalize_result(
        "rampa-peatonal-esquina",
        "Rampa Peatonal en Abanico de Esquina (90°)",
        "rampas",
        b,
        col,
        "ground_center",
        "Módulo cuadrado de 2.60 x 2.60 m centrado en X/Z; abanico orientado hacia esquina +Z/-X; min.y=0.000 m, max.y=0.150 m.",
        "Vado peatonal diagonal de esquina con arco podotáctil amarillo y remate de andén a 0.150 m.",
    )


def build_paso_cebra_modulo_3m(col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> StreetAssetResult:
    b = StreetMeshBuilder(mats)
    # 4 stripes: width 0.45 m, 3 interior gaps 0.425 m, 2 half outer gaps 0.2125 m => 3.50 m span
    for k in range(4):
        cx = -1.75 + 0.2125 + 0.225 + k * (0.45 + 0.425)
        b.add_box(
            center=(cx, 0.0, 0.003),
            size=(0.450, 3.000, 0.006),
            mat_name="Marking_eef0f2",
            preserve_uv=True,
        )

    return _finalize_result(
        "paso-cebra-modulo-3m",
        "Paso Peatonal Tipo Cebra (Módulo 3.50 x 3.00 m)",
        "senalizacion",
        b,
        col,
        "ground_center",
        "Centrado en X/Z; franjas paralelas al flujo vehicular (eje Z) repetibles lateralmente cada 3.50 m; min.y=0.000 m.",
        "4 franjas termoplásticas blancas de 0.45 m x 3.00 m con espesor de 6 mm según Manual de Señalización Vial.",
    )


def build_linea_pare_modulo_3m(col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> StreetAssetResult:
    b = StreetMeshBuilder(mats)
    b.add_box(
        center=(0.0, 0.0, 0.003),
        size=(3.500, 0.450, 0.006),
        mat_name="Marking_eef0f2",
        preserve_uv=True,
    )
    return _finalize_result(
        "linea-pare-modulo-3m",
        "Línea Transversal de Pare (3.50 x 0.45 m)",
        "senalizacion",
        b,
        col,
        "ground_center",
        "Centrada en X/Z; banda transversal de 0.45 m perpendicular al carril; min.y=0.000 m.",
        "Línea de detención termoplástica blanca de 0.45 m compatible en ancho con paso-cebra-modulo-3m.",
    )


def build_flecha_carril_recta(col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> StreetAssetResult:
    b = StreetMeshBuilder(mats)
    # Arrow pointing along glTF +Z (Blender -Y), centered in X [-0.60, +0.60] and Y [-2.00, +2.00]
    pts_xy = [
        (-0.14, 2.00),
        (0.14, 2.00),
        (0.14, -0.55),
        (0.60, -0.55),
        (0.00, -2.00),
        (-0.60, -0.55),
        (-0.14, -0.55),
    ]
    b.add_extruded_polygon_2d(
        pts_xy,
        z_bottom=0.000,
        z_top=0.006,
        mat_name="Marking_eef0f2",
        uv_bounds=(-0.60, 0.60, -2.00, 2.00),
    )
    return _finalize_result(
        "flecha-carril-recta",
        "Flecha Direccional Recta de Carril (1.20 x 4.00 m)",
        "senalizacion",
        b,
        col,
        "ground_center",
        "Centrada en X/Z; punta orientada hacia +Z (sentido de marcha); min.y=0.000 m.",
        "Polígono limpio de 6 mm de espesor sin sangrado alfa para señalización de flujo recto.",
    )


def build_flecha_carril_giro(col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> StreetAssetResult:
    b = StreetMeshBuilder(mats)
    # Straight + right-turn arrow facing glTF +Z (Blender -Y). Right from driver's +Z forward is -X.
    # Built from clean convex sub-shapes to guarantee crisp triangulation without bowties.
    ox = 0.36
    stem_pts = [
        (-0.13 + ox, 2.10),
        (0.13 + ox, 2.10),
        (0.13 + ox, -0.58),
        (-0.13 + ox, -0.58),
    ]
    front_head_pts = [
        (0.56 + ox, -0.58),
        (0.00 + ox, -2.10),
        (-0.56 + ox, -0.58),
    ]
    branch_pts = [
        (-0.08 + ox, 0.72),
        (-0.74 + ox, 0.14),
        (-0.74 + ox, -0.18),
        (-0.08 + ox, 0.34),
    ]
    right_head_pts = [
        (-0.68 + ox, 0.44),
        (-1.28 + ox, -0.02),
        (-0.68 + ox, -0.48),
    ]
    for pts in (stem_pts, front_head_pts, branch_pts, right_head_pts):
        b.add_extruded_polygon_2d(
            pts,
            z_bottom=0.000,
            z_top=0.006,
            mat_name="Marking_eef0f2",
            uv_bounds=(-0.925, 0.925, -2.10, 2.10),
        )
    return _finalize_result(
        "flecha-carril-giro",
        "Flecha Direccional Recta y Giro Derecho (1.85 x 4.20 m)",
        "senalizacion",
        b,
        col,
        "ground_center",
        "Centrada en X/Z; flujo principal hacia +Z y desvío derecho hacia -X (espejable en X=-1 para giro izquierdo); min.y=0.000 m.",
        "Señalización horizontal combinada recto/giro de 6 mm de espesor con desgaste termoplástico sutil.",
    )


def build_tapa_alcantarilla_circular(col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> StreetAssetResult:
    b = StreetMeshBuilder(mats)
    # Beveled precast concrete collar (0.84 m OD, 0.020 m height)
    b.add_cylinder(
        center=(0.0, 0.0, 0.010),
        r_bottom=0.420,
        r_top=0.395,
        depth=0.020,
        segments=24,
        mat_name="Concrete_96948d",
        smooth=True,
    )
    # Cast iron municipal cover lid (0.64 m D, 0.026 m total height) with planar embossed relief texture
    b.add_cylinder(
        center=(0.0, 0.0, 0.013),
        r_bottom=0.320,
        r_top=0.316,
        depth=0.026,
        segments=24,
        mat_name="Metal_34383e",
        smooth=True,
        planar_top_uv_radius=0.320,
    )
    return _finalize_result(
        "tapa-alcantarilla-circular",
        "Tapa de Alcantarilla Circular con Brocal",
        "drenaje",
        b,
        col,
        "ground_center",
        "Centrada en X/Z a nivel de calzada; min.y=0.000 m, perfil total 0.026 m.",
        "Tapa de hierro fundido antideslizante genérica (sin logos) rodeada por brocal biselado de concreto.",
    )


def build_sumidero_rejilla_cuneta(col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> StreetAssetResult:
    b = StreetMeshBuilder(mats)
    # Precast concrete frame: 0.80 m (along curb X) x 0.50 m (gutter depth Z) x 0.028 m
    frame_h = 0.028
    # Top/bottom rails along X
    b.add_box(center=(0.0, 0.215, frame_h * 0.5), size=(0.800, 0.070, frame_h), mat_name="Concrete_96948d")
    b.add_box(center=(0.0, -0.215, frame_h * 0.5), size=(0.800, 0.070, frame_h), mat_name="Concrete_96948d")
    # Left/right side cheeks
    b.add_box(center=(-0.365, 0.0, frame_h * 0.5), size=(0.070, 0.360, frame_h), mat_name="Concrete_96948d")
    b.add_box(center=(0.365, 0.0, frame_h * 0.5), size=(0.070, 0.360, frame_h), mat_name="Concrete_96948d")
    # Dark interior sump base
    b.add_box(center=(0.0, 0.0, 0.004), size=(0.660, 0.360, 0.008), mat_name="Asphalt_1c1e21")
    # Steel grate frame + 9 heavy longitudinal bars perpendicular to flow
    b.add_box(center=(0.0, 0.165, 0.020), size=(0.660, 0.028, 0.022), mat_name="Metal_5a626b")
    b.add_box(center=(0.0, -0.165, 0.020), size=(0.660, 0.028, 0.022), mat_name="Metal_5a626b")
    for idx in range(9):
        bx = -0.28 + idx * 0.070
        b.add_box(center=(bx, 0.0, 0.022), size=(0.030, 0.340, 0.020), mat_name="Metal_5a626b")

    return _finalize_result(
        "sumidero-rejilla-cuneta",
        "Sumidero de Rejilla para Cuneta (0.80 x 0.50 m)",
        "drenaje",
        b,
        col,
        "ground_center",
        "Centrado en X/Z para asentarse en cuneta junto al sardinel; min.y=0.000 m, altura 0.032 m.",
        "Rejilla pluvial de hierro dúctil con 9 barrotes, garganta oscura y marco de concreto prefabricado.",
    )


ALL_ELEMENT_BUILDERS = [
    build_bordillo_recto_2m,
    build_bordillo_recto_amarillo_2m,
    build_bordillo_curvo_r4_45deg,
    build_bordillo_transicion_rebaje_1m,
    build_rampa_peatonal_cruce,
    build_rampa_peatonal_esquina,
    build_paso_cebra_modulo_3m,
    build_linea_pare_modulo_3m,
    build_flecha_carril_recta,
    build_flecha_carril_giro,
    build_tapa_alcantarilla_circular,
    build_sumidero_rejilla_cuneta,
]
