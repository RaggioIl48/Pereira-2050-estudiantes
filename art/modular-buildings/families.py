"""Five Pereira 2050 architectural families and 3 initial modular building presets.

Families covered:
  1. vivienda_ladrillo      — Vivienda de ladrillo de 2 a 4 pisos
  2. comercial_locales      — Edificio comercial con locales en planta baja
  3. concreto_moderno       — Edificio de concreto moderno
  4. residencial_altura     — Edificio residencial de mayor altura (parametric template ready)
  5. institucional_moderna  — Fachada institucional moderna (parametric template ready)

Coordinate convention (`GUIA-VISUAL-PEREIRA-2050.md` §8.3):
  - Blender units = metres, Z up, X east, Y north.
  - Street / main facade faces Blender -Y (= glTF +Z).
  - Footprint centred at X=0, Y=0; ground contact strictly at Z=0.0 (no geometry below 0).
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Callable

import bpy
from mathutils import Vector

from meshkit import Builder, Frame, WORLD, Z  # type: ignore  # noqa: E402
from components import (  # noqa: E402
    access_door,
    apply_library_materials,
    balcony,
    commercial_shopfront,
    cornice_and_band,
    flat_roof,
    pitched_roof,
    window_horizontal,
    window_vertical,
)


@dataclass(frozen=True)
class VariantDefinition:
    id: str
    name: str
    description: str
    material_overrides: dict[str, str]


@dataclass(frozen=True)
class EditableSlotDefinition:
    slot: str
    label: str
    default_material: str
    allowed_materials: tuple[str, ...]


@dataclass(frozen=True)
class FamilyDefinition:
    id: str
    name: str
    description: str
    compatible_building_types: tuple[str, ...]
    floors_range: tuple[int, int]
    height_range_m: tuple[float, float]
    typical_footprint_m: dict[str, float]
    variation_axes: tuple[str, ...]
    status: str  # "ready" | "template_ready"


@dataclass(frozen=True)
class BuildingPreset:
    id: str
    slug: str
    name: str
    family: str
    compatible_building_types: tuple[str, ...]
    floors: int
    width_m: float
    depth_m: float
    wall_height_m: float
    total_height_m: float
    description: str
    editable_slots: tuple[EditableSlotDefinition, ...]
    variants: tuple[VariantDefinition, ...]
    builder_fn: Callable[[Builder], None]


ARCHITECTURAL_FAMILIES: tuple[FamilyDefinition, ...] = (
    FamilyDefinition(
        id="vivienda_ladrillo",
        name="Vivienda de ladrillo (2–4 pisos)",
        description="Vivienda tradicional pereirana en ladrillo a la vista o pañete, zócalo de piedra, balcón metálico, carpintería de madera y cubierta inclinada en teja de barro.",
        compatible_building_types=("residencial", "otro"),
        floors_range=(2, 4),
        height_range_m=(7.0, 14.5),
        typical_footprint_m={"width": 10.0, "depth": 12.0},
        variation_axes=("material_muro", "color_carpinteria", "tono_teja", "balcon_piso"),
        status="ready",
    ),
    FamilyDefinition(
        id="comercial_locales",
        name="Edificio comercial con locales en planta baja",
        description="Edificio mixto de centro urbano con vitrinas comerciales, zócalo pétreo, banda de rótulo y toldos en primer piso, más niveles superiores modulados.",
        compatible_building_types=("comercial", "residencial"),
        floors_range=(2, 4),
        height_range_m=(8.0, 15.0),
        typical_footprint_m={"width": 14.0, "depth": 12.0},
        variation_axes=("color_toldo_rotulo", "material_fachada_alta", "vitrina_iluminada"),
        status="ready",
    ),
    FamilyDefinition(
        id="concreto_moderno",
        name="Edificio de concreto moderno",
        description="Edificación contemporánea de concreto visto, pórtico de acceso acristalado, losas proyectadas por piso, quiebrasoles verticales y balcones con vidrio templado.",
        compatible_building_types=("comercial", "institucional", "residencial"),
        floors_range=(4, 6),
        height_range_m=(14.0, 22.0),
        typical_footprint_m={"width": 16.0, "depth": 14.0},
        variation_axes=("tono_concreto", "vidrio_fachada", "quiebrasoles"),
        status="ready",
    ),
    FamilyDefinition(
        id="residencial_altura",
        name="Edificio residencial de mayor altura",
        description="Torre residencial de 7 a 12 pisos con basamento peatonal, cuerpo repetitivo con balcones apilados y remate técnico en cubierta plana.",
        compatible_building_types=("residencial",),
        floors_range=(7, 12),
        height_range_m=(22.0, 40.0),
        typical_footprint_m={"width": 18.0, "depth": 16.0},
        variation_axes=("numero_pisos", "tono_muro", "ritmo_balcones"),
        status="template_ready",
    ),
    FamilyDefinition(
        id="institucional_moderna",
        name="Fachada institucional moderna",
        description="Equipamiento cívico o educativo con basamento en piedra, pórtico de doble altura, retícula estructural continua y remate de cubierta plana.",
        compatible_building_types=("institucional",),
        floors_range=(3, 6),
        height_range_m=(11.0, 22.0),
        typical_footprint_m={"width": 20.0, "depth": 15.0},
        variation_axes=("modulo_portico", "material_piedra_concreto", "proteccion_solar"),
        status="template_ready",
    ),
)


def _wall_frames(w: float, d: float) -> list[tuple[str, Frame, float]]:
    """Four perimeter facade frames facing strictly outward, starting from Z=0."""
    hw, hd = w * 0.5, d * 0.5
    return [
        ("front", Frame(Vector((-hw, -hd, 0.0)), Vector((1.0, 0.0, 0.0)), Vector((0.0, -1.0, 0.0))), w),
        ("right", Frame(Vector((hw, -hd, 0.0)), Vector((0.0, 1.0, 0.0)), Vector((1.0, 0.0, 0.0))), d),
        ("back", Frame(Vector((hw, hd, 0.0)), Vector((-1.0, 0.0, 0.0)), Vector((0.0, 1.0, 0.0))), w),
        ("left", Frame(Vector((-hw, hd, 0.0)), Vector((0.0, -1.0, 0.0)), Vector((-1.0, 0.0, 0.0))), d),
    ]


def _cap_ground_base(b: Builder, w: float, d: float, mat_plinth: str) -> None:
    hw, hd = w * 0.5, d * 0.5
    b.face(
        [Vector((-hw, -hd, 0.0)), Vector((hw, -hd, 0.0)), Vector((hw, hd, 0.0)), Vector((-hw, hd, 0.0))],
        mat_plinth,
        -Z,
    )


def _add_plinth_strip(b: Builder, fr: Frame, length: float, h: float, mat_plinth: str, proj: float = 0.06) -> None:
    b.box(fr, -0.02, length + 0.02, 0.0, proj, 0.0, h, mat_plinth, "ib")


def _add_corner_pilasters(b: Builder, fr: Frame, length: float, margin: float, height: float, mat_trim: str, proj: float = 0.05) -> None:
    b.box(fr, 0.0, margin * 0.65, 0.0, proj, 0.0, height, mat_trim, "ib")
    b.box(fr, length - margin * 0.65, length, 0.0, proj, 0.0, height, mat_trim, "ib")


# ---------------------------------------------------------------------------
# Family 1: Vivienda de ladrillo de 2 a 4 pisos
# ---------------------------------------------------------------------------


def build_vivienda_ladrillo(
    b: Builder,
    *,
    w: float = 10.0,
    d: float = 12.0,
    floors: int = 3,
    mat_wall: str = "Brick_b4583d",
    mat_trim: str = "Concrete_dad6cc",
    mat_plinth: str = "Stone_8f887b",
    mat_wood: str = "Wood_6b3d26",
    mat_shutter: str = "Wood_2f5d50",
    mat_glass: str = "Glass_26333d",
    mat_glass_lit: str = "GlassLit_ebd090",
    mat_rail: str = "Metal_2a2d30",
    mat_roof: str = "RoofTile_b5653c",
) -> None:
    ground_h = 3.2
    upper_h = 3.0
    wall_h = ground_h + (floors - 1) * upper_h
    _cap_ground_base(b, w, d, mat_plinth)

    margin = 0.45
    for side_name, fr, length in _wall_frames(w, d):
        b.quad(fr, 0.0, margin, 0.0, wall_h, mat_wall)
        b.quad(fr, length - margin, length, 0.0, wall_h, mat_wall)
        _add_corner_pilasters(b, fr, length, margin, wall_h - 0.45, mat_trim, proj=0.05)

        bays = 3
        bw = (length - 2 * margin) / bays
        for i in range(bays):
            u0 = margin + i * bw
            u1 = u0 + bw
            # Ground floor
            if side_name == "front":
                if i == 0:
                    access_door(b, fr, u0, u1, 0.0, ground_h, mat_wall, mat_trim, mat_wood, mat_rail, mat_glass_lit, mat_plinth)
                else:
                    window_vertical(
                        b, fr, u0, u1, 0.0, ground_h, mat_wall, mat_trim, mat_wood,
                        mat_glass_lit if i == 1 else mat_glass, shutters_mat=mat_shutter
                    )
            elif side_name == "back":
                if i in (0, 2):
                    window_vertical(b, fr, u0, u1, 0.0, ground_h, mat_wall, mat_trim, mat_wood, mat_glass)
                else:
                    b.quad(fr, u0, u1, 0.0, ground_h, mat_wall)
            else:
                if i == 1:
                    window_vertical(b, fr, u0, u1, 0.0, ground_h, mat_wall, mat_trim, mat_wood, mat_glass)
                else:
                    b.quad(fr, u0, u1, 0.0, ground_h, mat_wall)

            # Upper floors
            for fl in range(1, floors):
                h0 = ground_h + (fl - 1) * upper_h
                h1 = h0 + upper_h
                if side_name == "front":
                    if i == 1:
                        balcony(
                            b, fr, u0, u1, h0, h1, mat_wall, mat_trim, mat_wood,
                            mat_glass_lit if fl == 1 else mat_glass, mat_rail, glass_rail=False, corbels=True
                        )
                    else:
                        window_vertical(b, fr, u0, u1, h0, h1, mat_wall, mat_trim, mat_wood, mat_glass, shutters_mat=mat_shutter)
                elif side_name == "back":
                    if i in (0, 2):
                        window_vertical(b, fr, u0, u1, h0, h1, mat_wall, mat_trim, mat_wood, mat_glass)
                    else:
                        b.quad(fr, u0, u1, h0, h1, mat_wall)
                else:
                    if i in (0, 2):
                        window_vertical(b, fr, u0, u1, h0, h1, mat_wall, mat_trim, mat_wood, mat_glass)
                    else:
                        b.quad(fr, u0, u1, h0, h1, mat_wall)

        # Continuous plinth on non-door bays, stringcourse above ground, crown cornice
        if side_name != "front":
            _add_plinth_strip(b, fr, length, 0.48, mat_plinth, proj=0.065)
        else:
            b.box(fr, margin + bw, length + 0.02, 0.0, 0.065, 0.0, 0.48, mat_plinth, "ib")
            b.box(fr, -0.02, margin, 0.0, 0.065, 0.0, 0.48, mat_plinth, "ib")

        cornice_and_band(b, fr, length, ground_h, mat_trim, style="band", projection=0.22)
        cornice_and_band(b, fr, length, wall_h, mat_trim, style="stepped", projection=0.28)

    pitched_roof(b, w, d, wall_h, mat_roof, mat_trim, eave_overhang=0.54, rise=2.0)


# ---------------------------------------------------------------------------
# Family 2: Edificio comercial con locales en planta baja
# ---------------------------------------------------------------------------


def build_comercial_locales(
    b: Builder,
    *,
    w: float = 14.0,
    d: float = 12.0,
    floors: int = 3,
    mat_ground_wall: str = "Concrete_c6c0b2",
    mat_upper_wall: str = "Plaster_e9dfc8",
    mat_trim: str = "Concrete_dad6cc",
    mat_plinth: str = "Stone_8f887b",
    mat_frame: str = "Metal_3a3f44",
    mat_door: str = "Wood_4a2c1d",
    mat_glass: str = "Glass_2f4654",
    mat_glass_lit: str = "GlassLit_ebd090",
    mat_sign: str = "Paint_a8322d",
    mat_awning: str = "Awning_a8322d",
    mat_rail: str = "Metal_2a2d30",
    mat_roof: str = "Roof_86837c",
) -> None:
    ground_h = 4.2
    upper_h = 3.1
    wall_h = ground_h + (floors - 1) * upper_h
    _cap_ground_base(b, w, d, mat_plinth)

    margin = 0.40
    for side_name, fr, length in _wall_frames(w, d):
        b.quad(fr, 0.0, margin, 0.0, ground_h, mat_ground_wall)
        b.quad(fr, length - margin, length, 0.0, ground_h, mat_ground_wall)
        b.quad(fr, 0.0, margin, ground_h, wall_h, mat_upper_wall)
        b.quad(fr, length - margin, length, ground_h, wall_h, mat_upper_wall)
        _add_corner_pilasters(b, fr, length, margin, wall_h, mat_trim, proj=0.06)

        bays = 4 if side_name in ("front", "back") else 3
        bw = (length - 2 * margin) / bays
        for i in range(bays):
            u0 = margin + i * bw
            u1 = u0 + bw
            if side_name == "front":
                if i < 3:
                    commercial_shopfront(
                        b, fr, u0, u1, 0.0, ground_h, mat_ground_wall, mat_trim, mat_frame,
                        mat_glass_lit if i == 1 else mat_glass, mat_plinth, mat_sign, mat_awning
                    )
                else:
                    access_door(b, fr, u0, u1, 0.0, ground_h, mat_ground_wall, mat_trim, mat_door, mat_frame, mat_glass_lit, mat_plinth, canopy_depth=0.95)
            elif side_name == "left" and i == 0:
                # Corner commercial return vitrine on side street
                commercial_shopfront(
                    b, fr, u0, u1, 0.0, ground_h, mat_ground_wall, mat_trim, mat_frame,
                    mat_glass, mat_plinth, mat_sign, None
                )
            else:
                window_horizontal(b, fr, u0, u1, 0.0, ground_h, mat_ground_wall, mat_trim, mat_frame, mat_glass, sill_h=0.95, top_margin=0.65)

            for fl in range(1, floors):
                h0 = ground_h + (fl - 1) * upper_h
                h1 = h0 + upper_h
                if side_name == "front" and fl == 1 and i in (1, 2):
                    balcony(
                        b, fr, u0, u1, h0, h1, mat_upper_wall, mat_trim, mat_frame,
                        mat_glass_lit if i == 1 else mat_glass, mat_rail, projection=0.68, glass_rail=False, corbels=False
                    )
                else:
                    window_horizontal(b, fr, u0, u1, h0, h1, mat_upper_wall, mat_trim, mat_frame, mat_glass, margin_u=0.22, sill_h=0.86, top_margin=0.46)
                if i > 0:
                    b.box(fr, u0 - 0.09, u0 + 0.09, 0.0, 0.12, ground_h, wall_h, mat_trim, "ib")

        if side_name in ("right", "back"):
            _add_plinth_strip(b, fr, length, 0.45, mat_plinth, proj=0.07)
        elif side_name == "left":
            b.box(fr, -0.02, margin, 0.0, 0.07, 0.0, 0.45, mat_plinth, "ib")
            b.box(fr, margin + bw, length + 0.02, 0.0, 0.07, 0.0, 0.45, mat_plinth, "ib")

        # Strong podium fascia separating ground commercial shops from upper levels
        cornice_and_band(b, fr, length, ground_h, mat_trim, style="modern", projection=0.34)
        cornice_and_band(b, fr, length, wall_h, mat_trim, style="modern", projection=0.26)

    flat_roof(b, w, d, wall_h, mat_upper_wall, mat_trim, mat_roof, mat_frame, parapet_h=0.68, penthouse=True)


# ---------------------------------------------------------------------------
# Family 3: Edificio de concreto moderno
# ---------------------------------------------------------------------------


def build_concreto_moderno(
    b: Builder,
    *,
    w: float = 16.0,
    d: float = 14.0,
    floors: int = 5,
    mat_wall: str = "Concrete_c6c0b2",
    mat_fins: str = "Concrete_b0aca4",
    mat_trim: str = "Concrete_dad6cc",
    mat_plinth: str = "Stone_8f887b",
    mat_frame: str = "Metal_3a3f44",
    mat_glass: str = "Glass_26333d",
    mat_glass_lit: str = "GlassLit_ebd090",
    mat_glass_rail: str = "GlassRail_9db3ba",
    mat_roof: str = "Roof_86837c",
) -> None:
    ground_h = 4.4
    upper_h = 3.15
    wall_h = ground_h + (floors - 1) * upper_h
    _cap_ground_base(b, w, d, mat_plinth)

    margin = 0.50
    for side_name, fr, length in _wall_frames(w, d):
        b.quad(fr, 0.0, margin, 0.0, wall_h, mat_wall)
        b.quad(fr, length - margin, length, 0.0, wall_h, mat_wall)
        _add_corner_pilasters(b, fr, length, margin, wall_h, mat_fins, proj=0.14)

        bays = 4
        bw = (length - 2 * margin) / bays
        for i in range(bays):
            u0 = margin + i * bw
            u1 = u0 + bw
            if side_name == "front":
                if i in (1, 2):
                    # Central glazed lobby portico with recessed double portal
                    access_door(
                        b, fr, u0, u1, 0.0, ground_h, mat_wall, mat_trim, mat_glass_lit,
                        mat_frame, mat_glass_lit, mat_plinth, door_w=bw - 0.65, door_h=3.2, depth=0.55, canopy_depth=0.0
                    )
                else:
                    window_horizontal(
                        b, fr, u0, u1, 0.0, ground_h, mat_wall, mat_trim, mat_frame,
                        mat_glass, margin_u=0.16, sill_h=0.28, top_margin=0.55, depth=0.52
                    )
                # Structural portico pier on bay joints
                b.box(fr, u0 - 0.20, u0 + 0.20, 0.0, 0.36, 0.0, ground_h, mat_fins, "ib")
                if i == bays - 1:
                    b.box(fr, u1 - 0.20, u1 + 0.20, 0.0, 0.36, 0.0, ground_h, mat_fins, "ib")
            else:
                window_horizontal(
                    b, fr, u0, u1, 0.0, ground_h, mat_wall, mat_trim, mat_frame,
                    mat_glass, margin_u=0.24, sill_h=0.95, top_margin=0.60, depth=0.36
                )

            for fl in range(1, floors):
                h0 = ground_h + (fl - 1) * upper_h
                h1 = h0 + upper_h
                if side_name == "front":
                    if i in (0, 3) and fl in (1, 3):
                        balcony(
                            b, fr, u0, u1, h0, h1, mat_wall, mat_trim, mat_frame,
                            mat_glass_lit if (fl == 1 and i == 3) else mat_glass,
                            mat_glass_rail, projection=1.10, glass_rail=True, corbels=False
                        )
                    else:
                        window_horizontal(
                            b, fr, u0, u1, h0, h1, mat_wall, mat_trim, mat_frame,
                            mat_glass_lit if (fl == 2 and i == 1) else mat_glass,
                            margin_u=0.14, sill_h=0.86, top_margin=0.38, depth=0.36,
                            fins_mat=mat_fins if i in (1, 2) else None,
                        )
                else:
                    window_horizontal(
                        b, fr, u0, u1, h0, h1, mat_wall, mat_trim, mat_frame,
                        mat_glass, margin_u=0.20, sill_h=0.90, top_margin=0.42, depth=0.34,
                        fins_mat=mat_fins if (side_name != "back" and i in (1, 2)) else None,
                    )

        # Exposed structural slab edges at every level
        for fl in range(floors):
            slab_h = ground_h + fl * upper_h
            cornice_and_band(b, fr, length, slab_h, mat_trim, style="modern", projection=0.32)

        if side_name == "front":
            # Cantilevered architectural entrance canopy across central portico bays
            c_u0 = margin + bw - 0.30
            c_u1 = margin + 3 * bw + 0.30
            b.box(fr, c_u0, c_u1, 0.0, 2.15, ground_h - 0.52, ground_h - 0.24, mat_frame, "i", top_mat=mat_trim)
        else:
            _add_plinth_strip(b, fr, length, 0.35, mat_plinth, proj=0.06)

    flat_roof(b, w, d, wall_h, mat_wall, mat_trim, mat_roof, mat_frame, parapet_h=0.90, penthouse=True)


# ---------------------------------------------------------------------------
# Family 4 & 5 Parametric Templates (ready for expansion batch)
# ---------------------------------------------------------------------------


def build_residencial_altura(b: Builder, *, w: float = 18.0, d: float = 16.0, floors: int = 8) -> None:
    """Template builder for high-rise residential towers (7–12 floors)."""
    build_concreto_moderno(
        b, w=w, d=d, floors=floors,
        mat_wall="Plaster_e9dfc8", mat_fins="Concrete_dad6cc", mat_trim="Concrete_dad6cc",
    )


def build_institucional_moderna(b: Builder, *, w: float = 20.0, d: float = 15.0, floors: int = 4) -> None:
    """Template builder for civic/institutional buildings with stone plinth and sun louvers."""
    build_concreto_moderno(
        b, w=w, d=d, floors=floors,
        mat_wall="Concrete_dad6cc", mat_fins="Stone_d6cfc0", mat_trim="Stone_d6cfc0",
    )


# ---------------------------------------------------------------------------
# Three initial building presets for Step 2/5 catalog & examples
# ---------------------------------------------------------------------------


EXAMPLE_BUILDINGS: tuple[BuildingPreset, ...] = (
    BuildingPreset(
        id="mod_vivienda_ladrillo_3p",
        slug="vivienda-ladrillo-3p",
        name="Vivienda en Ladrillo 3 Pisos",
        family="vivienda_ladrillo",
        compatible_building_types=("residencial", "otro"),
        floors=3,
        width_m=10.0,
        depth_m=12.0,
        wall_height_m=9.2,
        total_height_m=11.38,
        description="Casa multifamiliar pereirana de 3 niveles con fachada de ladrillo, zócalo de piedra, puerta de madera con marquesina, ventanas verticales con postigos, balcones en hierro forjado y cubierta inclinada en teja de barro.",
        editable_slots=(
            EditableSlotDefinition("wall", "Muro principal", "Brick_b4583d", ("Brick_b4583d", "Brick_9e4934", "Brick_c46c4b", "Plaster_d9c7a3", "Plaster_e9dfc8")),
            EditableSlotDefinition("roof", "Cubierta inclinada", "RoofTile_b5653c", ("RoofTile_b5653c", "RoofTile_a45330")),
            EditableSlotDefinition("trim", "Cornisas y losas", "Concrete_dad6cc", ("Concrete_dad6cc", "Stone_d6cfc0", "Concrete_c6c0b2")),
            EditableSlotDefinition("shutter", "Postigos y acento", "Wood_2f5d50", ("Wood_2f5d50", "Wood_6b3d26", "Paint_1f4e79", "Paint_a8322d")),
            EditableSlotDefinition("wood", "Carpintería de madera", "Wood_6b3d26", ("Wood_6b3d26", "Wood_4a2c1d")),
            EditableSlotDefinition("plinth", "Zócalo basal", "Stone_8f887b", ("Stone_8f887b", "Stone_d6cfc0", "Stone_b5b7bb")),
        ),
        variants=(
            VariantDefinition("terracota_clasica", "Terracota clásica", "Ladrillo terracota pereirano con postigos verde café y teja tradicional.", {}),
            VariantDefinition(
                "ladrillo_tostado",
                "Ladrillo tostado",
                "Variante oscura en ladrillo tostado, piedra bogotana y teja envejecida.",
                {
                    "Brick_b4583d": "Brick_9e4934",
                    "Wood_2f5d50": "Wood_4a2c1d",
                    "RoofTile_b5653c": "RoofTile_a45330",
                    "Concrete_dad6cc": "Stone_d6cfc0",
                },
            ),
            VariantDefinition(
                "panete_republicano",
                "Pañete republicano",
                "Acabado tradicional en pañete arena, carpintería azul cívico y piedra clara.",
                {
                    "Brick_b4583d": "Plaster_d9c7a3",
                    "Wood_2f5d50": "Paint_1f4e79",
                    "Stone_8f887b": "Stone_d6cfc0",
                },
            ),
        ),
        builder_fn=lambda b: build_vivienda_ladrillo(b),
    ),
    BuildingPreset(
        id="mod_comercial_locales_3p",
        slug="comercial-locales-3p",
        name="Edificio Comercial con Locales 3 Pisos",
        family="comercial_locales",
        compatible_building_types=("comercial", "residencial"),
        floors=3,
        width_m=14.0,
        depth_m=12.0,
        wall_height_m=10.4,
        total_height_m=12.97,
        description="Edificio comercial de corredor céntrico con tres locales en planta baja, vitrinas rehundidas, bandas de rótulo, toldos inclinados, acceso independiente a pisos altos en pañete y azotea técnica.",
        editable_slots=(
            EditableSlotDefinition("upper_wall", "Fachada niveles altos", "Plaster_e9dfc8", ("Plaster_e9dfc8", "Plaster_cfd6d9", "Plaster_d9c7a3", "Brick_c46c4b")),
            EditableSlotDefinition("ground_wall", "Basamento comercial", "Concrete_c6c0b2", ("Concrete_c6c0b2", "Concrete_b0aca4", "Stone_8f887b")),
            EditableSlotDefinition("awning", "Toldos de locales", "Awning_a8322d", ("Awning_a8322d", "Awning_1f4e79", "Awning_2e6b4f")),
            EditableSlotDefinition("sign", "Banda de rótulo", "Paint_a8322d", ("Paint_a8322d", "Paint_1f4e79", "Paint_2e6b4f")),
            EditableSlotDefinition("glass", "Vidrio vitrinas", "Glass_2f4654", ("Glass_2f4654", "Glass_26333d")),
        ),
        variants=(
            VariantDefinition("centro_vino", "Corredor comercial vino", "Toldos y rótulos en rojo vino con fachada superior marfil cálido.", {}),
            VariantDefinition(
                "carrera7_azul",
                "Galería Carrera 7 azul",
                "Pañete gris azulado, toldos y rótulos azul cívico con zócalo gris frío.",
                {
                    "Plaster_e9dfc8": "Plaster_cfd6d9",
                    "Concrete_c6c0b2": "Concrete_9aa0a3",
                    "Awning_a8322d": "Awning_1f4e79",
                    "Paint_a8322d": "Paint_1f4e79",
                },
            ),
            VariantDefinition(
                "galeria_verde",
                "Pasaje ladrillo y verde",
                "Niveles superiores en ladrillo ocre claro y locales con toldos verde galería.",
                {
                    "Plaster_e9dfc8": "Brick_c46c4b",
                    "Awning_a8322d": "Awning_2e6b4f",
                    "Paint_a8322d": "Paint_2e6b4f",
                },
            ),
        ),
        builder_fn=lambda b: build_comercial_locales(b),
    ),
    BuildingPreset(
        id="mod_concreto_moderno_5p",
        slug="concreto-moderno-5p",
        name="Edificio de Concreto Moderno 5 Pisos",
        family="concreto_moderno",
        compatible_building_types=("comercial", "institucional", "residencial"),
        floors=5,
        width_m=16.0,
        depth_m=14.0,
        wall_height_m=17.0,
        total_height_m=19.57,
        description="Edificación contemporánea de 5 niveles con pórtico de columnas estructurales, marquesina de acceso, bandas de losa expuestas, ventanería corrida, quiebrasoles verticales y balcones con vidrio templado.",
        editable_slots=(
            EditableSlotDefinition("wall", "Muro concreto", "Concrete_c6c0b2", ("Concrete_c6c0b2", "Concrete_9aa0a3", "Concrete_dad6cc", "Brick_9e4934")),
            EditableSlotDefinition("fins", "Columnas y quiebrasoles", "Concrete_b0aca4", ("Concrete_b0aca4", "Stone_d6cfc0", "Metal_3a3f44")),
            EditableSlotDefinition("trim", "Losas y remates", "Concrete_dad6cc", ("Concrete_dad6cc", "Stone_b5b7bb", "Concrete_c6c0b2")),
            EditableSlotDefinition("glass", "Vidrio fachada", "Glass_26333d", ("Glass_26333d", "Glass_2f4654")),
            EditableSlotDefinition("frame", "Perfilería metálica", "Metal_3a3f44", ("Metal_3a3f44", "Metal_7d858c", "Metal_2a2d30")),
        ),
        variants=(
            VariantDefinition("concreto_calido", "Concreto visto cálido", "Concreto cálido con losas claras y carpintería grafito.", {}),
            VariantDefinition(
                "corporativo_gris",
                "Corporativo gris y acero",
                "Concreto gris frío, vidrio azulado y perfilería metálica clara.",
                {
                    "Concrete_c6c0b2": "Concrete_9aa0a3",
                    "Concrete_b0aca4": "Stone_b5b7bb",
                    "Glass_26333d": "Glass_2f4654",
                    "Metal_3a3f44": "Metal_7d858c",
                },
            ),
            VariantDefinition(
                "moderno_ladrillo",
                "Híbrido ladrillo y concreto",
                "Cuerpo en ladrillo tostado conservando estructura de losas y quiebrasoles en concreto.",
                {
                    "Concrete_c6c0b2": "Brick_9e4934",
                    "Concrete_b0aca4": "Concrete_c6c0b2",
                },
            ),
        ),
        builder_fn=lambda b: build_concreto_moderno(b),
    ),
)


def build_preset_object(preset: BuildingPreset, collection: bpy.types.Collection | None = None) -> tuple[bpy.types.Object, int]:
    """Build a clean single-mesh Blender object for `preset` and apply library materials."""
    b = Builder(preset.id)
    preset.builder_fn(b)
    obj = b.to_object(collection=collection)
    obj["assetId"] = preset.id
    obj["family"] = preset.family
    obj["pereiraModularVersion"] = "1.0"
    apply_library_materials(obj)
    return obj, b.tri_count()


def apply_variant_to_object(obj: bpy.types.Object, overrides: dict[str, str]) -> list[bpy.types.Material]:
    """Swap materials on an existing object without mutating shared datablock metadata."""
    from material_library import configure_gltf_material  # noqa: E402

    if "baseMaterials" not in obj:
        obj["baseMaterials"] = [m.name if m is not None else "" for m in obj.data.materials]
    base_names = list(obj["baseMaterials"])
    used: list[bpy.types.Material] = []
    for idx, base_name in enumerate(base_names):
        if not base_name:
            continue
        target_name = overrides.get(base_name, base_name)
        new_mat = configure_gltf_material(target_name)
        obj.data.materials[idx] = new_mat
        used.append(new_mat)
    return used
