"""Deterministic procedural PNG texture generator for Pereira 2050 urban elements.

Generates brand-free, crisp PNG textures in `art/urban-elements/textures/` using pure
`numpy + zlib + struct` (zero external dependencies like Pillow).

Coordinate / UV convention (origin top-left in PNG, UV v=0 bottom / v=1 top):
- Row 0 in PNG corresponds to UV v = 1.0 (top).
- Col 0 in PNG corresponds to UV u = 0.0 (left).
When mapped onto a front-facing quad (-Y in Blender -> +Z in glTF) with u=0 at -X and u=1 at +X,
all signs (`PARE`, `30`, pedestrian icons, bus icon) read upright and un-mirrored in both Blender
EEVEE and Three.js r160.
"""

from __future__ import annotations

import math
import os
import struct
import zlib

import numpy as np


def _write_png_rgba(path: str, rgba: np.ndarray) -> None:
    """Write an (H, W, 4) uint8 array to a valid PNG file."""
    height, width, channels = rgba.shape
    assert channels == 4
    os.makedirs(os.path.dirname(path), exist_ok=True)

    raw = np.zeros((height, width * 4 + 1), dtype=np.uint8)
    raw[:, 1:] = rgba.reshape(height, width * 4)
    compressed = zlib.compress(raw.tobytes(), level=6)

    def chunk(tag: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", compressed) + chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)


def _new_canvas(w: int, h: int, rgb: tuple[int, int, int]) -> np.ndarray:
    arr = np.zeros((h, w, 4), dtype=np.uint8)
    arr[:, :, 0] = rgb[0]
    arr[:, :, 1] = rgb[1]
    arr[:, :, 2] = rgb[2]
    arr[:, :, 3] = 255
    return arr


def _grid_norm(w: int, h: int) -> tuple[np.ndarray, np.ndarray]:
    """Return normalized (x, y) coordinates in [0, 1] with (0, 0) top-left, (1, 1) bottom-right."""
    xs = (np.arange(w, dtype=np.float32) + 0.5) / w
    ys = (np.arange(h, dtype=np.float32) + 0.5) / h
    return np.meshgrid(xs, ys)


def _paint_mask(arr: np.ndarray, mask: np.ndarray, rgb: tuple[int, int, int]) -> None:
    for c in range(3):
        arr[:, :, c] = np.where(mask, rgb[c], arr[:, :, c])


def _rect_mask(
    xx: np.ndarray, yy: np.ndarray, x0: float, y0: float, x1: float, y1: float
) -> np.ndarray:
    return (xx >= min(x0, x1)) & (xx <= max(x0, x1)) & (yy >= min(y0, y1)) & (yy <= max(y0, y1))


def _circle_mask(
    xx: np.ndarray, yy: np.ndarray, cx: float, cy: float, r: float
) -> np.ndarray:
    return ((xx - cx) ** 2 + (yy - cy) ** 2) <= (r * r)


def _capsule_mask(
    xx: np.ndarray,
    yy: np.ndarray,
    x0: float,
    y0: float,
    x1: float,
    y1: float,
    radius: float,
) -> np.ndarray:
    dx = x1 - x0
    dy = y1 - y0
    len2 = dx * dx + dy * dy
    if len2 < 1e-8:
        return _circle_mask(xx, yy, x0, y0, radius)
    t = np.clip(((xx - x0) * dx + (yy - y0) * dy) / len2, 0.0, 1.0)
    px = x0 + dx * t
    py = y0 + dy * t
    return ((xx - px) ** 2 + (yy - py) ** 2) <= (radius * radius)


def _poly_mask(xx: np.ndarray, yy: np.ndarray, pts: list[tuple[float, float]]) -> np.ndarray:
    """Vectorized point-in-polygon mask for normalized 2D coordinates."""
    inside = np.zeros_like(xx, dtype=bool)
    n = len(pts)
    for i in range(n):
        x0, y0 = pts[i]
        x1, y1 = pts[(i + 1) % n]
        cond = (y0 > yy) != (y1 > yy)
        x_int = (x1 - x0) * (yy - y0) / ((y1 - y0) if abs(y1 - y0) > 1e-7 else 1e-7) + x0
        inside ^= cond & (xx < x_int)
    return inside


def _stroke_glyphs(
    xx: np.ndarray,
    yy: np.ndarray,
    text: str,
    cx: float,
    cy: float,
    char_w: float,
    char_h: float,
    gap: float,
    stroke: float,
) -> np.ndarray:
    """Render clean, bold uppercase/numeric vector glyphs centered at (cx, cy)."""
    # Normalized strokes in [0, 1] x [0, 1] per glyph (x left->right, y top->bottom)
    glyphs: dict[str, list[tuple[float, float, float, float]]] = {
        "P": [
            (0.15, 0.08, 0.15, 0.92),
            (0.15, 0.08, 0.72, 0.08),
            (0.72, 0.08, 0.88, 0.22),
            (0.88, 0.22, 0.88, 0.40),
            (0.88, 0.40, 0.72, 0.52),
            (0.72, 0.52, 0.15, 0.52),
        ],
        "A": [
            (0.10, 0.92, 0.50, 0.08),
            (0.50, 0.08, 0.90, 0.92),
            (0.24, 0.64, 0.76, 0.64),
        ],
        "R": [
            (0.15, 0.08, 0.15, 0.92),
            (0.15, 0.08, 0.72, 0.08),
            (0.72, 0.08, 0.88, 0.22),
            (0.88, 0.22, 0.88, 0.40),
            (0.88, 0.40, 0.72, 0.52),
            (0.72, 0.52, 0.15, 0.52),
            (0.52, 0.52, 0.88, 0.92),
        ],
        "E": [
            (0.16, 0.08, 0.16, 0.92),
            (0.16, 0.08, 0.86, 0.08),
            (0.16, 0.50, 0.74, 0.50),
            (0.16, 0.92, 0.86, 0.92),
        ],
        "3": [
            (0.18, 0.14, 0.48, 0.08),
            (0.48, 0.08, 0.76, 0.14),
            (0.76, 0.14, 0.86, 0.28),
            (0.86, 0.28, 0.74, 0.46),
            (0.74, 0.46, 0.40, 0.49),
            (0.74, 0.50, 0.88, 0.66),
            (0.88, 0.66, 0.88, 0.78),
            (0.88, 0.78, 0.72, 0.92),
            (0.72, 0.92, 0.36, 0.92),
            (0.36, 0.92, 0.16, 0.82),
        ],
        "0": [
            (0.36, 0.08, 0.64, 0.08),
            (0.64, 0.08, 0.84, 0.24),
            (0.84, 0.24, 0.84, 0.76),
            (0.84, 0.76, 0.64, 0.92),
            (0.64, 0.92, 0.36, 0.92),
            (0.36, 0.92, 0.16, 0.76),
            (0.16, 0.76, 0.16, 0.24),
            (0.16, 0.24, 0.36, 0.08),
        ],
    }

    total_w = len(text) * char_w + max(0, len(text) - 1) * gap
    x_start = cx - total_w * 0.5
    y_start = cy - char_h * 0.5

    mask = np.zeros_like(xx, dtype=bool)
    for idx, ch in enumerate(text):
        segs = glyphs.get(ch, [])
        gx = x_start + idx * (char_w + gap)
        for sx0, sy0, sx1, sy1 in segs:
            mask |= _capsule_mask(
                xx,
                yy,
                gx + sx0 * char_w,
                y_start + sy0 * char_h,
                gx + sx1 * char_w,
                y_start + sy1 * char_h,
                stroke,
            )
    return mask


def _draw_bus_icon(
    arr: np.ndarray,
    xx: np.ndarray,
    yy: np.ndarray,
    cx: float,
    cy: float,
    scale: float,
    fg: tuple[int, int, int],
    bg: tuple[int, int, int],
) -> None:
    """Draw a clean front-view municipal bus icon."""
    bw = 0.48 * scale
    bh = 0.54 * scale
    x0, x1 = cx - bw * 0.5, cx + bw * 0.5
    y0, y1 = cy - bh * 0.5, cy + bh * 0.5

    # Body + roof cap
    body = _rect_mask(xx, yy, x0, y0 + 0.04 * scale, x1, y1 - 0.08 * scale)
    body |= _capsule_mask(xx, yy, x0 + 0.07 * scale, y0 + 0.07 * scale, x1 - 0.07 * scale, y0 + 0.07 * scale, 0.07 * scale)
    # Side mirrors
    body |= _rect_mask(xx, yy, x0 - 0.05 * scale, y0 + 0.14 * scale, x0, y0 + 0.28 * scale)
    body |= _rect_mask(xx, yy, x1, y0 + 0.14 * scale, x1 + 0.05 * scale, y0 + 0.28 * scale)
    # Twin wheels below chassis
    body |= _rect_mask(xx, yy, x0 + 0.04 * scale, y1 - 0.08 * scale, x0 + 0.14 * scale, y1 + 0.04 * scale)
    body |= _rect_mask(xx, yy, x1 - 0.14 * scale, y1 - 0.08 * scale, x1 - 0.04 * scale, y1 + 0.04 * scale)
    _paint_mask(arr, body, fg)

    # Windshield + header slot + headlights cut out in background color
    cut = _rect_mask(xx, yy, x0 + 0.05 * scale, y0 + 0.14 * scale, x1 - 0.05 * scale, y0 + 0.32 * scale)
    cut |= _rect_mask(xx, yy, x0 + 0.12 * scale, y0 + 0.04 * scale, x1 - 0.12 * scale, y0 + 0.09 * scale)
    cut |= _circle_mask(xx, yy, x0 + 0.09 * scale, y1 - 0.15 * scale, 0.036 * scale)
    cut |= _circle_mask(xx, yy, x1 - 0.09 * scale, y1 - 0.15 * scale, 0.036 * scale)
    _paint_mask(arr, cut, bg)


def _draw_pedestrian_icon(
    arr: np.ndarray,
    xx: np.ndarray,
    yy: np.ndarray,
    cx: float,
    cy: float,
    scale: float,
    fg: tuple[int, int, int],
    walking: bool = True,
) -> None:
    """Draw a clean standing or striding pedestrian silhouette."""
    m = _circle_mask(xx, yy, cx + (0.01 if walking else 0.0) * scale, cy - 0.27 * scale, 0.068 * scale)
    # Torso
    m |= _capsule_mask(xx, yy, cx, cy - 0.17 * scale, cx, cy + 0.06 * scale, 0.052 * scale)
    if walking:
        # Striding legs & arms
        m |= _capsule_mask(xx, yy, cx - 0.01 * scale, cy + 0.05 * scale, cx - 0.14 * scale, cy + 0.29 * scale, 0.038 * scale)
        m |= _capsule_mask(xx, yy, cx + 0.01 * scale, cy + 0.05 * scale, cx + 0.14 * scale, cy + 0.29 * scale, 0.038 * scale)
        m |= _capsule_mask(xx, yy, cx - 0.02 * scale, cy - 0.14 * scale, cx - 0.15 * scale, cy + 0.02 * scale, 0.030 * scale)
        m |= _capsule_mask(xx, yy, cx + 0.02 * scale, cy - 0.14 * scale, cx + 0.15 * scale, cy - 0.01 * scale, 0.030 * scale)
    else:
        # Upright STOP posture
        m |= _capsule_mask(xx, yy, cx - 0.045 * scale, cy + 0.05 * scale, cx - 0.045 * scale, cy + 0.29 * scale, 0.036 * scale)
        m |= _capsule_mask(xx, yy, cx + 0.045 * scale, cy + 0.05 * scale, cx + 0.045 * scale, cy + 0.29 * scale, 0.036 * scale)
        m |= _capsule_mask(xx, yy, cx - 0.08 * scale, cy - 0.14 * scale, cx - 0.10 * scale, cy + 0.06 * scale, 0.028 * scale)
        m |= _capsule_mask(xx, yy, cx + 0.08 * scale, cy - 0.14 * scale, cx + 0.10 * scale, cy + 0.06 * scale, 0.028 * scale)
    _paint_mask(arr, m, fg)


def _generate_paradero_textures(out_dir: str) -> dict[str, str]:
    paths: dict[str, str] = {}

    # 1. paradero_bus_sign.png (256x256): Colombian transit blue plaque + crisp bus pictogram
    w, h = 256, 256
    xx, yy = _grid_norm(w, h)
    blue = (20, 82, 148)
    white = (244, 246, 248)
    emerald = (27, 127, 75)
    amber = (232, 168, 28)
    arr = _new_canvas(w, h, blue)
    border = _rect_mask(xx, yy, 0.04, 0.04, 0.96, 0.96) & ~_rect_mask(xx, yy, 0.08, 0.08, 0.92, 0.92)
    _paint_mask(arr, border, white)
    # Municipal green & gold bottom transit strip
    _paint_mask(arr, _rect_mask(xx, yy, 0.08, 0.78, 0.92, 0.85), emerald)
    _paint_mask(arr, _rect_mask(xx, yy, 0.08, 0.85, 0.92, 0.92), amber)
    _draw_bus_icon(arr, xx, yy, 0.50, 0.43, 0.96, white, blue)
    p = os.path.join(out_dir, "paradero_bus_sign.png")
    _write_png_rgba(p, arr)
    paths["paradero_bus_sign"] = p

    # 2. paradero_mapa_ruta.png (256x512): Brand-free transit network schematic & schedule bars
    w, h = 256, 512
    xx, yy = _grid_norm(w, h)
    bg = (242, 245, 247)
    slate = (31, 46, 61)
    arr = _new_canvas(w, h, bg)
    _paint_mask(arr, _rect_mask(xx, yy, 0.0, 0.0, 1.0, 0.15), slate)
    _paint_mask(arr, _rect_mask(xx, yy, 0.0, 0.15, 0.5, 0.175), emerald)
    _paint_mask(arr, _rect_mask(xx, yy, 0.5, 0.15, 1.0, 0.175), amber)
    _draw_bus_icon(arr, xx, yy, 0.22, 0.075, 0.19, white, slate)
    _paint_mask(arr, _rect_mask(xx, yy, 0.38, 0.055, 0.86, 0.075), white)
    _paint_mask(arr, _rect_mask(xx, yy, 0.38, 0.092, 0.72, 0.108), (186, 200, 214))

    # Schematic transit map lines (central corridor + branches)
    map_frame = _rect_mask(xx, yy, 0.08, 0.21, 0.92, 0.64)
    _paint_mask(arr, map_frame, (252, 253, 254))
    line1 = _capsule_mask(xx, yy, 0.16, 0.56, 0.84, 0.28, 0.016)
    line2 = _capsule_mask(xx, yy, 0.16, 0.30, 0.84, 0.52, 0.016)
    line3 = _capsule_mask(xx, yy, 0.50, 0.24, 0.50, 0.60, 0.016)
    _paint_mask(arr, line1, emerald)
    _paint_mask(arr, line2, blue)
    _paint_mask(arr, line3, amber)
    for sx, sy in [(0.16, 0.56), (0.34, 0.48), (0.68, 0.34), (0.84, 0.28), (0.16, 0.30), (0.84, 0.52), (0.50, 0.24), (0.50, 0.60)]:
        _paint_mask(arr, _circle_mask(xx, yy, sx, sy, 0.025), slate)
        _paint_mask(arr, _circle_mask(xx, yy, sx, sy, 0.013), white)
    # Central transfer hub ring
    _paint_mask(arr, _circle_mask(xx, yy, 0.50, 0.42, 0.044), (196, 30, 34))
    _paint_mask(arr, _circle_mask(xx, yy, 0.50, 0.42, 0.024), white)

    # Clean schematic timetable rows at bottom
    for row_i in range(6):
        ry = 0.69 + row_i * 0.044
        swatch = emerald if row_i % 3 == 0 else (blue if row_i % 3 == 1 else amber)
        _paint_mask(arr, _rect_mask(xx, yy, 0.09, ry, 0.18, ry + 0.026), swatch)
        _paint_mask(arr, _rect_mask(xx, yy, 0.22, ry + 0.005, 0.64 - (row_i % 2) * 0.10, ry + 0.020), (88, 102, 118))
        _paint_mask(arr, _rect_mask(xx, yy, 0.72, ry + 0.005, 0.90, ry + 0.020), (146, 158, 170))

    p = os.path.join(out_dir, "paradero_mapa_ruta.png")
    _write_png_rgba(p, arr)
    paths["paradero_mapa_ruta"] = p
    return paths


def _generate_traffic_sign_textures(out_dir: str) -> dict[str, str]:
    paths: dict[str, str] = {}
    red = (196, 30, 34)
    white = (244, 246, 248)
    yellow = (240, 180, 20)
    black = (24, 26, 30)

    # 1. senal_pare.png (256x256): Octagonal STOP sign with centered PARE
    w, h = 256, 256
    xx, yy = _grid_norm(w, h)
    arr = _new_canvas(w, h, red)
    # Draw crisp octagonal white border ring
    def octagon(r: float) -> list[tuple[float, float]]:
        return [
            (0.5 + r * math.cos(math.pi / 8 + k * math.pi / 4), 0.5 + r * math.sin(math.pi / 8 + k * math.pi / 4))
            for k in range(8)
        ]
    outer_oct = _poly_mask(xx, yy, octagon(0.49))
    inner_oct = _poly_mask(xx, yy, octagon(0.44))
    _paint_mask(arr, outer_oct & ~inner_oct, white)
    pare_text = _stroke_glyphs(xx, yy, "PARE", 0.50, 0.50, 0.155, 0.265, 0.032, 0.024)
    _paint_mask(arr, pare_text, white)
    p = os.path.join(out_dir, "senal_pare.png")
    _write_png_rgba(p, arr)
    paths["senal_pare"] = p

    # 2. senal_preventiva_cruce.png (256x256): Yellow warning diamond with pedestrian & zebra
    arr = _new_canvas(w, h, yellow)
    diamond_outer = (np.abs(xx - 0.5) + np.abs(yy - 0.5)) <= 0.46
    diamond_inner = (np.abs(xx - 0.5) + np.abs(yy - 0.5)) <= 0.42
    _paint_mask(arr, diamond_outer & ~diamond_inner, black)
    _draw_pedestrian_icon(arr, xx, yy, 0.50, 0.47, 0.72, black, walking=True)
    # Zebra crossing bars beneath feet
    for bx in (0.31, 0.42, 0.54, 0.65):
        _paint_mask(arr, _rect_mask(xx, yy, bx, 0.68, bx + 0.055, 0.73), black)
    p = os.path.join(out_dir, "senal_preventiva_cruce.png")
    _write_png_rgba(p, arr)
    paths["senal_preventiva_cruce"] = p

    # 3. senal_velocidad_30.png (256x256): Regulatory white circle with red ring and "30"
    arr = _new_canvas(w, h, white)
    r2 = (xx - 0.5) ** 2 + (yy - 0.5) ** 2
    _paint_mask(arr, (r2 <= 0.48 ** 2) & (r2 >= 0.36 ** 2), red)
    vel_text = _stroke_glyphs(xx, yy, "30", 0.50, 0.50, 0.21, 0.34, 0.055, 0.030)
    _paint_mask(arr, vel_text, black)
    p = os.path.join(out_dir, "senal_velocidad_30.png")
    _write_png_rgba(p, arr)
    paths["senal_velocidad_30"] = p

    # 4. semaforo_peaton_stop.png / walk.png (128x128)
    w_p, h_p = 128, 128
    pxx, pyy = _grid_norm(w_p, h_p)
    housing = (18, 20, 23)
    arr_stop = _new_canvas(w_p, h_p, housing)
    _draw_pedestrian_icon(arr_stop, pxx, pyy, 0.50, 0.50, 1.10, (242, 42, 34), walking=False)
    p_stop = os.path.join(out_dir, "semaforo_peaton_stop.png")
    _write_png_rgba(p_stop, arr_stop)
    paths["semaforo_peaton_stop"] = p_stop

    arr_walk = _new_canvas(w_p, h_p, housing)
    _draw_pedestrian_icon(arr_walk, pxx, pyy, 0.50, 0.50, 1.10, (32, 224, 96), walking=True)
    p_walk = os.path.join(out_dir, "semaforo_peaton_walk.png")
    _write_png_rgba(p_walk, arr_walk)
    paths["semaforo_peaton_walk"] = p_walk

    return paths


def _generate_furniture_and_commercial_textures(out_dir: str) -> dict[str, str]:
    paths: dict[str, str] = {}

    # 1. reciclaje_header.png (512x128): Colombian 3-bin recycling header (White / Green / Black)
    w, h = 512, 128
    xx, yy = _grid_norm(w, h)
    arr = _new_canvas(w, h, (42, 48, 56))
    # 3 color panels corresponding to White (aprovechable), Green (organico), Black (no aprovechable)
    _paint_mask(arr, _rect_mask(xx, yy, 0.03, 0.12, 0.31, 0.88), (236, 240, 244))
    _paint_mask(arr, _rect_mask(xx, yy, 0.36, 0.12, 0.64, 0.88), (42, 128, 72))
    _paint_mask(arr, _rect_mask(xx, yy, 0.69, 0.12, 0.97, 0.88), (34, 37, 42))
    # Minimalist geometric icons inside each panel
    # Left (White): recycling triangle loop
    tri_pts = [(0.17, 0.25), (0.24, 0.72), (0.10, 0.72)]
    tri_in = [(0.17, 0.39), (0.205, 0.63), (0.135, 0.63)]
    _paint_mask(arr, _poly_mask(xx, yy, tri_pts) & ~_poly_mask(xx, yy, tri_in), (38, 118, 178))
    # Middle (Green): stylized leaf
    leaf = _circle_mask(xx, yy, 0.50, 0.50, 0.065)
    leaf &= ((xx - 0.50) * 1.4 + (yy - 0.50) * 0.6) > -0.09
    _paint_mask(arr, leaf, (236, 244, 236))
    _paint_mask(arr, _capsule_mask(xx, yy, 0.46, 0.66, 0.54, 0.34, 0.010), (42, 128, 72))
    # Right (Black): simple diagonal X icon in light gray
    x_m = _capsule_mask(xx, yy, 0.78, 0.30, 0.88, 0.70, 0.015) | _capsule_mask(xx, yy, 0.88, 0.30, 0.78, 0.70, 0.015)
    _paint_mask(arr, x_m, (214, 218, 224))

    p = os.path.join(out_dir, "reciclaje_header.png")
    _write_png_rgba(p, arr)
    paths["reciclaje_header"] = p

    # 2. aviso_fachada_generico.png (512x128): Clean generic brand-free storefront lightbox graphic
    arr = _new_canvas(w, h, (245, 238, 224))
    _paint_mask(arr, _rect_mask(xx, yy, 0.0, 0.0, 1.0, 0.10), (128, 38, 42))
    _paint_mask(arr, _rect_mask(xx, yy, 0.0, 0.90, 1.0, 1.0), (128, 38, 42))
    _paint_mask(arr, _rect_mask(xx, yy, 0.04, 0.18, 0.22, 0.82), (44, 52, 62))
    # Abstract geometric emblem (aspect-compensated diamond + dot for 512x128 -> ~4.7:1 sign)
    emb = (np.abs(xx - 0.13) * 4.2 + np.abs(yy - 0.50)) <= 0.28
    emb_in = (np.abs(xx - 0.13) * 4.2 + np.abs(yy - 0.50)) <= 0.16
    _paint_mask(arr, emb & ~emb_in, (236, 186, 68))
    _paint_mask(arr, (((xx - 0.13) * 4.2) ** 2 + (yy - 0.50) ** 2) <= (0.065 ** 2), (245, 238, 224))
    # Clean graphic storefront bars (suggest signage rhythm without trademark/brand text)
    _paint_mask(arr, _rect_mask(xx, yy, 0.28, 0.26, 0.86, 0.52), (44, 52, 62))
    _paint_mask(arr, _rect_mask(xx, yy, 0.28, 0.60, 0.68, 0.74), (156, 52, 48))
    _paint_mask(arr, _rect_mask(xx, yy, 0.72, 0.60, 0.92, 0.74), (206, 152, 52))
    p = os.path.join(out_dir, "aviso_fachada_generico.png")
    _write_png_rgba(p, arr)
    paths["aviso_fachada_generico"] = p

    # 3. aviso_bandera_generico.png (256x256): Generic double-sided projecting sign emblem
    w2, h2 = 256, 256
    xx2, yy2 = _grid_norm(w2, h2)
    arr2 = _new_canvas(w2, h2, (244, 238, 225))
    frame_ring = _rect_mask(xx2, yy2, 0.05, 0.05, 0.95, 0.95) & ~_rect_mask(xx2, yy2, 0.11, 0.11, 0.89, 0.89)
    _paint_mask(arr2, frame_ring, (124, 44, 38))
    # Minimalist cafe/local shop awning & window emblem
    emb_bg = _circle_mask(xx2, yy2, 0.50, 0.50, 0.30)
    _paint_mask(arr2, emb_bg, (42, 52, 62))
    _paint_mask(arr2, _rect_mask(xx2, yy2, 0.32, 0.44, 0.68, 0.68), (244, 238, 225))
    _paint_mask(arr2, _rect_mask(xx2, yy2, 0.36, 0.48, 0.52, 0.62), (218, 162, 58))
    _paint_mask(arr2, _rect_mask(xx2, yy2, 0.56, 0.48, 0.64, 0.68), (124, 44, 38))
    awning_pts = [(0.28, 0.44), (0.72, 0.44), (0.66, 0.31), (0.34, 0.31)]
    _paint_mask(arr2, _poly_mask(xx2, yy2, awning_pts), (196, 62, 50))
    p = os.path.join(out_dir, "aviso_bandera_generico.png")
    _write_png_rgba(p, arr2)
    paths["aviso_bandera_generico"] = p

    return paths


def generate_all_urban_textures(out_dir: str) -> dict[str, str]:
    """Generate every PNG texture required by the 6 urban element packages."""
    os.makedirs(out_dir, exist_ok=True)
    paths: dict[str, str] = {}
    paths.update(_generate_paradero_textures(out_dir))
    paths.update(_generate_traffic_sign_textures(out_dir))
    paths.update(_generate_furniture_and_commercial_textures(out_dir))
    return paths
