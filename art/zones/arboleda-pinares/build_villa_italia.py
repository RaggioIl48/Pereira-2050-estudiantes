"""Villa Italia street exterior, based on the operator's front photograph (Blender 5.2)."""

from math import cos, pi, sin
from pathlib import Path
import sys

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE.parent / "parque-arboleda"))

from geometry_utils import ArboledaMeshBuilder, export_glb_and_blend, reset_metric_scene

WHITE = "Plaster_f0ece4"
STONE = "Plaster_e2d7c5"
DARK = "Metal_24282c"
PAVING = "Concrete_d8d4cc"
GLASS = "Glass_20343f"
TILE = "Brick_9e4f36"

collection = reset_metric_scene()
builder = ArboledaMeshBuilder()
box = builder.add_bounds

# Local front is -Y in Blender, +Z in glTF. Site extents stay inside OSM way 949082601.
box(-10.75, 10.75, -6.85, 6.85, 0, 0.24, PAVING)
box(-10.4, 10.4, -1.5, 6.65, 0.24, 3.8, WHITE)
box(-10.35, 10.35, -4.25, -1.23, 3.04, 3.23, DARK)
for x in (-10.02, -6.63, -2.7, 2.7, 6.63, 10.02):
    builder.add_box((x, -4.08, 1.64), (0.12, 0.12, 2.8), DARK)
for lo, hi in ((-10.08, -2.45), (2.45, 10.08)):
    box(lo, hi, -1.62, -1.48, 0.45, 2.92, GLASS)

# Two gables rise above the dark terrace roof.
for left, peak, right in ((-9.9, -6.35, -2.82), (1.9, 5.4, 8.9)):
    eave, ridge = 3.74, 5.35
    for y in (-1.45, 6.55):
        for i in range(15):
            x0 = left + (right - left) * i / 15
            x1 = left + (right - left) * (i + 1) / 15
            fraction = 1 - abs(((x0 + x1) / 2 - peak) / ((right - left) / 2))
            box(x0, x1, y - 0.1, y + 0.1, eave - 0.08, eave + (ridge - eave) * fraction, WHITE)
    for edge in (left, right):
        slope = ((edge - peak) ** 2 + (ridge - eave) ** 2) ** 0.5
        pitch = -24.5 if edge < peak else 24.5
        builder.add_box(((edge + peak) / 2, 2.62, (eave + ridge) / 2 + 0.04),
                        (slope + 0.12, 8.4, 0.12), TILE, rot_deg=(0, pitch, 0))

# Centered recessed arch. Narrow masonry segments preserve the silhouette at street distance.
portal_front, portal_back, portal_top = -4.44, -4.14, 4.44
radius, spring = 1.24, 1.83
for lo, hi in ((-2.35, -radius), (radius, 2.35)):
    box(lo, hi, portal_front, portal_back, 0.24, portal_top, STONE)
arc = [(radius * cos(pi * i / 18), spring + radius * sin(pi * i / 18)) for i in range(19)]
for (ax, az), (bx, bz) in zip(arc, arc[1:]):
    box(min(ax, bx), max(ax, bx), portal_front, portal_back, (az + bz) / 2, portal_top, STONE)
    builder.add_beam((ax, portal_front - 0.025, az), (bx, portal_front - 0.025, bz), 0.11, 0.14, DARK)
for x in (-radius, radius):
    builder.add_box((x, portal_front - 0.025, 1.03), (0.13, 0.12, 1.58), DARK)
box(-1.08, 1.08, -1.65, -1.48, 0.25, 2.95, GLASS)

# The gap opposite the arch remains clear. Pots are batched with the model's shared materials.
for x in (-8.9, -7.1, -5.3, -3.55, -1.88, 1.88, 3.55, 5.3, 7.1, 8.9):
    builder.add_cylinder((x, -5.65, 0.43), 0.37, 0.45, 0.38, 8, PAVING)
    builder.add_cylinder((x, -5.65, 0.99), 0.38, 0.17, 0.81, 8, "Leaf_3b6e3a")

# Retain a level terrace above the simulated cross-slope. The editable foundation covers the
# lower part of the site below the model's datum.
terrace_rise = 1.02
for vertex in builder.bm.verts:
    vertex.co.z += terrace_rise
box(-10.75, 10.75, -6.85, 6.85, 0, terrace_rise, PAVING)

exterior = builder.finalize_object("Villa Italia | exterior", collection)
stats = export_glb_and_blend(
    exterior,
    str(ROOT / "public/models/zones/arboleda-pinares/villa-italia.glb"),
    str(HERE / "blend/villa-italia.blend"),
    str(ROOT / "public/textures"),
)
print(stats)
