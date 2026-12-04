"""Deterministic PBR PNG texture generator for Pereira 2050 urban vehicles.

Generates crisp, brand-free textures for Colombian urban vehicles in `art/vehicles/textures/`:
- Tire tread & sidewall albedo, tangent normal, and roughness maps (256x256)
- Taxi yellow livery with door seams and subtle black/white checkered beltline (512x512)
- Buseta white livery with Pereira-inspired emerald & amber stripes and panel seams (512x512)
- Compact urban hatchback metallic steel-blue detail & panel seams (512x512)
- Urban motorcycle crimson tank stripe & panel detail (512x512)

UV layout convention for vehicle body textures (`512x512`, origin top-left in PNG):
- `v in [0.00, 0.62]` (bottom 62% of image in UV space, i.e. PNG rows 195..511):
  side elevation mapping (`u = normalized length from front +Z to rear -Z`, `v = normalized height`).
- `v in [0.68, 1.00]` (top 32% of image in UV space, i.e. PNG rows 0..164):
  clean uniform base paint for hood, roof, trunk, bumpers, and mirrors.
"""

from __future__ import annotations

import os
import struct
import zlib

import numpy as np


def _write_png_rgba(path: str, rgba: np.ndarray) -> None:
    """Write an (H, W, 4) uint8 array to a valid PNG file without external dependencies."""
    height, width, channels = rgba.shape
    assert channels == 4
    os.makedirs(os.path.dirname(path), exist_ok=True)

    # Filter type 0 (None) per scanline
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


def _uv_to_row_bounds(v0: float, v1: float, h: int) -> tuple[int, int]:
    """Convert UV v in [0, 1] (0=bottom, 1=top) to PNG row indices [r0, r1)."""
    r0 = max(0, min(h, int(round((1.0 - max(v0, v1)) * h))))
    r1 = max(0, min(h, int(round((1.0 - min(v0, v1)) * h))))
    return r0, r1


def _fill_uv_rect(
    arr: np.ndarray,
    u0: float,
    v0: float,
    u1: float,
    v1: float,
    rgb: tuple[int, int, int],
) -> None:
    h, w, _ = arr.shape
    c0 = max(0, min(w, int(round(min(u0, u1) * w))))
    c1 = max(0, min(w, int(round(max(u0, u1) * w))))
    r0, r1 = _uv_to_row_bounds(v0, v1, h)
    if c1 > c0 and r1 > r0:
        arr[r0:r1, c0:c1, 0] = rgb[0]
        arr[r0:r1, c0:c1, 1] = rgb[1]
        arr[r0:r1, c0:c1, 2] = rgb[2]


def _generate_tire_maps(out_dir: str) -> dict[str, str]:
    """Generate 256x256 tire albedo, tangent normal, and roughness maps.

    UV convention on wheels:
    - `v in [0.00, 0.52]` = cylindrical tread band (repeats around circumference along `u`)
    - `v in [0.54, 1.00]` = rubber sidewall ring
    """
    w, h = 256, 256
    u = (np.arange(w, dtype=np.float32) + 0.5) / w
    v = 1.0 - (np.arange(h, dtype=np.float32) + 0.5) / h
    uu, vv = np.meshgrid(u, v)

    # Heightfield in [-1, 0] for tread grooves & sidewall ribs
    height = np.zeros((h, w), dtype=np.float32)
    tread_mask = vv <= 0.52

    # 3 circumferential water channels
    for ch_v in (0.17, 0.26, 0.35):
        dist = np.abs(vv - ch_v)
        groove = np.clip(1.0 - dist / 0.018, 0.0, 1.0)
        height = np.where(tread_mask, np.minimum(height, -0.85 * groove), height)

    # Angled lateral shoulder sipes (8 repeats across U)
    phase_u = (uu * 8.0) % 1.0
    sipe_left = np.abs(phase_u - (0.35 + (vv - 0.05) * 0.6))
    sipe_right = np.abs(phase_u - (0.65 - (vv - 0.47) * 0.6))
    in_shoulder_l = tread_mask & (vv >= 0.04) & (vv <= 0.16)
    in_shoulder_r = tread_mask & (vv >= 0.36) & (vv <= 0.48)
    sipe_l = np.clip(1.0 - np.minimum(sipe_left, 1.0 - sipe_left) / 0.055, 0.0, 1.0)
    sipe_r = np.clip(1.0 - np.minimum(sipe_right, 1.0 - sipe_right) / 0.055, 0.0, 1.0)
    height = np.where(in_shoulder_l, np.minimum(height, -0.65 * sipe_l), height)
    height = np.where(in_shoulder_r, np.minimum(height, -0.65 * sipe_r), height)

    # Sidewall subtle concentric rib
    side_mask = vv >= 0.54
    rib = 0.12 * np.sin((vv - 0.54) / 0.46 * np.pi * 6.0)
    height = np.where(side_mask, rib, height)

    # Albedo: deep dark vulcanized rubber with slightly darker grooves
    albedo_val = np.where(
        tread_mask,
        28.0 + height * 11.0,
        32.0 + height * 6.0,
    )
    albedo_rgb = np.clip(albedo_val, 14, 42).astype(np.uint8)
    albedo = np.zeros((h, w, 4), dtype=np.uint8)
    albedo[:, :, 0] = albedo_rgb
    albedo[:, :, 1] = albedo_rgb
    albedo[:, :, 2] = np.clip(albedo_rgb.astype(np.int16) + 2, 0, 255).astype(np.uint8)
    albedo[:, :, 3] = 255

    # Tangent-space Normal map from height derivatives
    dh_du = np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)
    dh_dv = np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)
    strength = 1.8
    nx = -dh_du * strength
    ny = dh_dv * strength
    nz = np.ones_like(height)
    norm_len = np.sqrt(nx * nx + ny * ny + nz * nz)
    nx /= norm_len
    ny /= norm_len
    nz /= norm_len

    normal = np.zeros((h, w, 4), dtype=np.uint8)
    normal[:, :, 0] = np.clip((nx * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    normal[:, :, 1] = np.clip((ny * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    normal[:, :, 2] = np.clip((nz * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    normal[:, :, 3] = 255

    # Roughness: tread crown slightly lower (0.76), grooves & sidewall rougher (0.88)
    rough_f = np.where(tread_mask, 0.77 - height * 0.14, 0.86 - height * 0.04)
    rough_u8 = np.clip(rough_f * 255.0, 175, 240).astype(np.uint8)
    roughness = np.zeros((h, w, 4), dtype=np.uint8)
    roughness[:, :, 0] = rough_u8
    roughness[:, :, 1] = rough_u8
    roughness[:, :, 2] = rough_u8
    roughness[:, :, 3] = 255

    paths = {
        "tire_albedo": os.path.join(out_dir, "vehicle_tire_albedo.png"),
        "tire_normal": os.path.join(out_dir, "vehicle_tire_normal.png"),
        "tire_roughness": os.path.join(out_dir, "vehicle_tire_roughness.png"),
    }
    _write_png_rgba(paths["tire_albedo"], albedo)
    _write_png_rgba(paths["tire_normal"], normal)
    _write_png_rgba(paths["tire_roughness"], roughness)
    return paths


def _generate_taxi_livery(out_dir: str) -> str:
    """Colombian urban taxi yellow with subtle panel shutlines and checkered door belt."""
    w, h = 512, 512
    base = (242, 183, 5)  # #f2b705
    seam = (176, 128, 6)
    rocker = (42, 45, 50)
    arr = _new_canvas(w, h, base)

    # Subtle lower rocker band in side region
    _fill_uv_rect(arr, 0.0, 0.02, 1.0, 0.08, rocker)

    # Colombian taxi subtle checkered strip along front & rear doors (u in [0.24, 0.74], v around beltline)
    _fill_uv_rect(arr, 0.24, 0.275, 0.74, 0.315, (28, 30, 34))
    cols = 20
    u_start, u_end = 0.245, 0.735
    step = (u_end - u_start) / cols
    for idx in range(cols):
        cu0 = u_start + idx * step
        cu1 = cu0 + step
        top_white = idx % 2 == 0
        c_top = (242, 244, 245) if top_white else (26, 28, 32)
        c_bot = (26, 28, 32) if top_white else (242, 244, 245)
        _fill_uv_rect(arr, cu0, 0.295, cu1, 0.311, c_top)
        _fill_uv_rect(arr, cu0, 0.279, cu1, 0.295, c_bot)

    # Door & fender shutlines (u from front=0.02 to rear=0.98)
    for u_seam in (0.23, 0.49, 0.75):
        _fill_uv_rect(arr, u_seam - 0.0025, 0.09, u_seam + 0.0025, 0.38, seam)

    # Subtle door handles
    for u_handle in (0.44, 0.69):
        _fill_uv_rect(arr, u_handle, 0.33, u_handle + 0.032, 0.345, (48, 50, 56))

    path = os.path.join(out_dir, "taxi_livery_albedo.png")
    _write_png_rgba(path, arr)
    return path


def _generate_buseta_livery(out_dir: str) -> str:
    """Pereira-inspired public buseta white body with crisp emerald green & amber-gold bands."""
    w, h = 512, 512
    base = (240, 243, 246)  # #f0f3f6
    green = (15, 138, 86)   # #0f8a56
    amber = (232, 156, 22)  # #e89c16
    dark_trim = (44, 48, 54)
    seam = (196, 202, 210)
    arr = _new_canvas(w, h, base)

    # Lower protective skirt
    _fill_uv_rect(arr, 0.0, 0.02, 1.0, 0.085, dark_trim)
    # Main emerald lower belt stripe & amber-gold accent stripe (stops cleanly at u=0.74 before rear swoosh)
    _fill_uv_rect(arr, 0.04, 0.125, 0.76, 0.215, green)
    _fill_uv_rect(arr, 0.04, 0.222, 0.76, 0.252, amber)
    # Thin upper emerald header accent along roofline edge
    _fill_uv_rect(arr, 0.05, 0.545, 0.95, 0.568, green)

    # Smooth vectorized diagonal swoosh on rear quarter (u in [0.74, 0.96])
    u_coords = (np.arange(w, dtype=np.float32) + 0.5) / w
    v_coords = 1.0 - (np.arange(h, dtype=np.float32) + 0.5) / h
    uu, vv = np.meshgrid(u_coords, v_coords)
    in_swoosh = (uu >= 0.74) & (uu <= 0.96)
    slope = (uu - 0.74) / 0.22
    v_bot = 0.125 + slope * 0.13
    v_mid = 0.215 + slope * 0.15
    v_top = 0.252 + slope * 0.16
    green_swoosh = in_swoosh & (vv >= v_bot) & (vv <= v_mid)
    amber_swoosh = in_swoosh & (vv > v_mid + 0.006) & (vv <= v_top)
    arr[green_swoosh, 0], arr[green_swoosh, 1], arr[green_swoosh, 2] = green
    arr[amber_swoosh, 0], arr[amber_swoosh, 1], arr[amber_swoosh, 2] = amber

    # Subtle body panel seams
    for u_seam in (0.18, 0.36, 0.54, 0.72, 0.88):
        _fill_uv_rect(arr, u_seam - 0.002, 0.09, u_seam + 0.002, 0.54, seam)

    path = os.path.join(out_dir, "buseta_livery_albedo.png")
    _write_png_rgba(path, arr)
    return path


def _generate_compacto_detail(out_dir: str) -> str:
    """Steel-blue compact private hatchback with crisp door lines and dark rocker."""
    w, h = 512, 512
    base = (42, 82, 120)  # #2a5278
    highlight = (54, 98, 138)
    seam = (22, 46, 70)
    rocker = (34, 38, 44)
    arr = _new_canvas(w, h, base)

    # Lower rocker molding
    _fill_uv_rect(arr, 0.0, 0.02, 1.0, 0.08, rocker)
    # Subtle body shoulder reflection highlight band
    _fill_uv_rect(arr, 0.06, 0.30, 0.94, 0.335, highlight)

    # Door panel shutlines
    for u_seam in (0.24, 0.50, 0.75):
        _fill_uv_rect(arr, u_seam - 0.0025, 0.09, u_seam + 0.0025, 0.38, seam)

    # Subtle dark door handles
    for u_handle in (0.45, 0.69):
        _fill_uv_rect(arr, u_handle, 0.325, u_handle + 0.032, 0.34, (32, 36, 42))

    path = os.path.join(out_dir, "compacto_detail_albedo.png")
    _write_png_rgba(path, arr)
    return path


def _generate_moto_detail(out_dir: str) -> str:
    """Crimson commuter motorcycle fuel tank accent stripe."""
    w, h = 512, 512
    base = (184, 35, 35)  # #b82323
    white = (242, 244, 247)
    charcoal = (38, 40, 44)
    arr = _new_canvas(w, h, base)

    # Clean sporty tank side stripes aligned to tank height (z ~ 0.74..0.92 => v ~ 0.39..0.48)
    _fill_uv_rect(arr, 0.14, 0.425, 0.86, 0.460, white)
    _fill_uv_rect(arr, 0.16, 0.392, 0.84, 0.418, charcoal)

    path = os.path.join(out_dir, "moto_detail_albedo.png")
    _write_png_rgba(path, arr)
    return path


def generate_all_textures(out_dir: str) -> dict[str, str]:
    """Generate all vehicle PBR textures deterministically and return their paths."""
    os.makedirs(out_dir, exist_ok=True)
    paths = _generate_tire_maps(out_dir)
    paths["taxi_livery"] = _generate_taxi_livery(out_dir)
    paths["buseta_livery"] = _generate_buseta_livery(out_dir)
    paths["compacto_detail"] = _generate_compacto_detail(out_dir)
    paths["moto_detail"] = _generate_moto_detail(out_dir)
    return paths
