"""Procedural seamless PBR pavement/sidewalk/curb & decal generator for Pereira 2050.

Generates:
1. Five strictly toroidal (seam-free) 1024x1024 master PBR sets in `art/street-kit/textures/<id>/`:
   - `diff.png` (sRGB albedo)
   - `normal.png` (OpenGL tangent-space normal, +Y up)
   - `arm.png` (R=AO, G=Roughness, B=Metalness=0)
2. Six Colombian Manual de Senalizacion Vial horizontal marking decals (RGBA PNG) in both
   `public/textures/street-kit/decals/` and `art/street-kit/textures/`.
3. Three GLB-embedded detail textures in `art/street-kit/textures/`:
   - `tactile_warning_yellow.png`
   - `manhole_cast_iron.png`
   - `marking_thermoplastic_wear.png`

Run via Blender 5.2 LTS Python (which bundles NumPy):
  blender --background --factory-startup --python-exit-code 1 --python art/street-kit/textures.py
"""

from __future__ import annotations

import json
import math
import os
import struct
import zlib

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
ART_TEX_DIR = os.path.join(HERE, "textures")
PUBLIC_TEX_DIR = os.path.join(ROOT, "public", "textures", "street-kit")
PUBLIC_DECALS_DIR = os.path.join(PUBLIC_TEX_DIR, "decals")

SIZE = 1024


def _write_png_rgba(path: str, rgba: np.ndarray) -> None:
    """Write an (H, W, 4) uint8 array to PNG with pure stdlib zlib/struct."""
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


def _write_png_rgb(path: str, rgb: np.ndarray) -> None:
    """Write an (H, W, 3) uint8 array as RGBA PNG (opaque alpha) for consistent tooling."""
    h, w, _ = rgb.shape
    rgba = np.empty((h, w, 4), dtype=np.uint8)
    rgba[:, :, :3] = rgb
    rgba[:, :, 3] = 255
    _write_png_rgba(path, rgba)


def _srgb_to_linear(arr: np.ndarray) -> np.ndarray:
    """Convert normalized [0, 1] sRGB floats to linear floats."""
    return np.where(arr <= 0.04045, arr / 12.92, ((arr + 0.055) / 1.055) ** 2.4)


def _linear_to_srgb(arr: np.ndarray) -> np.ndarray:
    """Convert normalized [0, 1] linear floats to sRGB floats."""
    c = np.clip(arr, 0.0, 1.0)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * (c ** (1.0 / 2.4)) - 0.055)


def _periodic_value_noise(size: int, grid_n: int, seed: int) -> np.ndarray:
    """Toroidally periodic 2D quintic value noise in [0, 1]."""
    rng = np.random.default_rng(seed)
    grid = rng.random((grid_n, grid_n), dtype=np.float32)

    coords = np.arange(size, dtype=np.float32) * (grid_n / float(size))
    i0 = np.floor(coords).astype(np.int32) % grid_n
    i1 = (i0 + 1) % grid_n
    f = coords - np.floor(coords)
    w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0)

    wy = w[:, None]
    wx = w[None, :]
    v00 = grid[i0[:, None], i0[None, :]]
    v10 = grid[i0[:, None], i1[None, :]]
    v01 = grid[i1[:, None], i0[None, :]]
    v11 = grid[i1[:, None], i1[None, :]]

    top = v00 * (1.0 - wx) + v10 * wx
    bot = v01 * (1.0 - wx) + v11 * wx
    return top * (1.0 - wy) + bot * wy


def _periodic_fbm(size: int, octaves: list[tuple[int, float]], seed: int) -> np.ndarray:
    """Normalized periodic multi-octave fBm in [0, 1]."""
    acc = np.zeros((size, size), dtype=np.float32)
    weight_sum = 0.0
    for idx, (grid_n, weight) in enumerate(octaves):
        acc += weight * _periodic_value_noise(size, grid_n, seed + idx * 97)
        weight_sum += weight
    return acc / max(weight_sum, 1e-6)


def _periodic_voronoi(
    size: int,
    cells_n: int,
    seed: int,
    jitter: float = 0.85,
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Toroidally periodic 2D Voronoi returning (f1, edge_dist, cell_hash) in cell units."""
    rng = np.random.default_rng(seed)
    off_x = (rng.random((cells_n, cells_n), dtype=np.float32) - 0.5) * jitter + 0.5
    off_y = (rng.random((cells_n, cells_n), dtype=np.float32) - 0.5) * jitter + 0.5
    cell_val = rng.random((cells_n, cells_n), dtype=np.float32)

    px = (np.arange(size, dtype=np.float32) + 0.5) * (cells_n / float(size))
    py = (np.arange(size, dtype=np.float32) + 0.5) * (cells_n / float(size))
    gx = np.floor(px).astype(np.int32)
    gy = np.floor(py).astype(np.int32)

    f1 = np.full((size, size), 1e6, dtype=np.float32)
    f2 = np.full((size, size), 1e6, dtype=np.float32)
    best_hash = np.zeros((size, size), dtype=np.float32)

    for dy in (-1, 0, 1):
        cy = (gy + dy) % cells_n
        y_base = gy + dy
        for dx in (-1, 0, 1):
            cx = (gx + dx) % cells_n
            x_base = gx + dx
            sx = x_base[None, :] + off_x[cy[:, None], cx[None, :]]
            sy = y_base[:, None] + off_y[cy[:, None], cx[None, :]]
            dist = np.sqrt((px[None, :] - sx) ** 2 + (py[:, None] - sy) ** 2)

            mask1 = dist < f1
            f2 = np.where(mask1, f1, np.minimum(f2, dist))
            f1 = np.where(mask1, dist, f1)
            h_grid = cell_val[cy[:, None], cx[None, :]]
            best_hash = np.where(mask1, h_grid, best_hash)

    edge_dist = np.clip(f2 - f1, 0.0, 2.0)
    return f1, edge_dist, best_hash


def _height_to_opengl_normal(height: np.ndarray, strength: float) -> np.ndarray:
    """Compute OpenGL tangent-space normal map (+Y up, toroidal) from height field."""
    # Note: image row 0 is top (v=1). Moving down (row + 1) decreases V (-Y),
    # so dH/dv_up = -(H[row+1] - H[row-1]) * 0.5.
    dx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 0.5
    dy_up = -(np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 0.5

    nx = -dx * strength
    ny = -dy_up * strength
    nz = np.ones_like(height, dtype=np.float32)
    inv_len = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz)
    nx *= inv_len
    ny *= inv_len
    nz *= inv_len

    out = np.empty((height.shape[0], height.shape[1], 3), dtype=np.uint8)
    out[:, :, 0] = np.clip((nx * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    out[:, :, 1] = np.clip((ny * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    out[:, :, 2] = np.clip((nz * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    return out


def _pack_arm(ao: np.ndarray, roughness: np.ndarray, metalness: float = 0.0) -> np.ndarray:
    """Pack R=AO, G=Roughness, B=Metalness matching Three.js & surfaceMaterials.ts."""
    h, w = ao.shape
    arm = np.empty((h, w, 3), dtype=np.uint8)
    arm[:, :, 0] = np.clip(ao * 255.0, 0, 255).astype(np.uint8)
    arm[:, :, 1] = np.clip(roughness * 255.0, 0, 255).astype(np.uint8)
    arm[:, :, 2] = int(round(np.clip(metalness, 0.0, 1.0) * 255.0))
    return arm


def _seam_error_max_diff(rgb: np.ndarray) -> float:
    """Measure max absolute seam difference across toroidal left/right and top/bottom wrap."""
    f = rgb.astype(np.float32)
    col_diff = float(np.mean(np.abs(f[:, 0, :] - f[:, -1, :])))
    row_diff = float(np.mean(np.abs(f[0, :, :] - f[-1, :, :])))
    return max(col_diff, row_diff)


def _mean_linear_luminance(rgb_u8: np.ndarray) -> float:
    lin = _srgb_to_linear(rgb_u8.astype(np.float32) / 255.0)
    lum = 0.2126 * lin[:, :, 0] + 0.7152 * lin[:, :, 1] + 0.0722 * lin[:, :, 2]
    return float(np.mean(lum))


# ---------------------------------------------------------------------------
# 5 Pereira PBR Material Sets
# ---------------------------------------------------------------------------


def _sample_periodic_bilinear(field: np.ndarray, fx: np.ndarray, fy: np.ndarray) -> np.ndarray:
    """Bilinearly sample a (SIZE, SIZE) periodic array at floating pixel coords (fx, fy)."""
    h, w = field.shape
    x0 = np.floor(fx).astype(np.int32) % w
    y0 = np.floor(fy).astype(np.int32) % h
    x1 = (x0 + 1) % w
    y1 = (y0 + 1) % h
    tx = fx - np.floor(fx)
    ty = fy - np.floor(fy)
    v00 = field[y0, x0]
    v10 = field[y0, x1]
    v01 = field[y1, x0]
    v11 = field[y1, x1]
    return (v00 * (1.0 - tx) + v10 * tx) * (1.0 - ty) + (v01 * (1.0 - tx) + v11 * tx) * ty


def _build_pereira_asphalt_urban() -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Standard urban avenue asphalt (Circunvalar, Av. 30 de Agosto). 6.0 m isotropic tile."""
    macro = _periodic_fbm(SIZE, [(3, 0.50), (6, 0.30), (12, 0.20)], seed=101)
    mid = _periodic_fbm(SIZE, [(24, 0.55), (48, 0.45)], seed=102)
    grain_med = _periodic_value_noise(SIZE, 128, seed=103)
    grain_fine = _periodic_value_noise(SIZE, 256, seed=104)
    # Angular crushed stone aggregate via ridged/warped noise (no round polka dots!)
    stone_field = _periodic_fbm(SIZE, [(96, 0.55), (192, 0.45)], seed=105)
    quartz_speck = np.clip((stone_field - 0.67) / 0.14, 0.0, 1.0) * np.clip((grain_med - 0.52) / 0.25, 0.0, 1.0)
    dark_basalt = np.clip((0.36 - stone_field) / 0.14, 0.0, 1.0)

    # Medium-dark compacted volcanic asphalt ~ 62..84 sRGB
    base = (
        67.0
        + (macro - 0.5) * 9.0
        + (mid - 0.5) * 7.5
        + (grain_med - 0.5) * 8.0
        + (grain_fine - 0.5) * 5.0
        + quartz_speck * 18.0
        - dark_basalt * 10.0
    )
    warm_tint = (grain_med - 0.5) * 2.5
    r = np.clip(base - 1.2 + warm_tint, 42, 118)
    g = np.clip(base - 0.2 + warm_tint * 0.4, 43, 116)
    b = np.clip(base + 2.0 - warm_tint, 45, 118)
    diff = np.stack([r, g, b], axis=-1).astype(np.uint8)

    height = (
        0.22 * macro
        + 0.22 * mid
        + 0.28 * stone_field
        + 0.18 * grain_med
        + 0.10 * grain_fine
    )
    normal = _height_to_opengl_normal(height, strength=4.2)

    ao = np.clip(0.84 + 0.16 * stone_field - 0.08 * dark_basalt, 0.70, 1.0)
    rough = np.clip(0.84 - 0.06 * quartz_speck + (macro - 0.5) * 0.05 + (grain_med - 0.5) * 0.05, 0.72, 0.92)
    arm = _pack_arm(ao, rough, 0.0)
    return diff, normal, arm


def _build_pereira_asphalt_aged() -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Weathered urban asphalt with organic sinuous sealed cracks & faded wear (Centro). 8.0 m tile."""
    macro = _periodic_fbm(SIZE, [(3, 0.45), (6, 0.35), (12, 0.20)], seed=201)
    mid = _periodic_fbm(SIZE, [(20, 0.55), (40, 0.45)], seed=202)
    grain_med = _periodic_value_noise(SIZE, 128, seed=203)
    grain_fine = _periodic_value_noise(SIZE, 256, seed=204)
    stone_field = _periodic_fbm(SIZE, [(96, 0.55), (192, 0.45)], seed=205)
    quartz_speck = np.clip((stone_field - 0.64) / 0.14, 0.0, 1.0) * np.clip((grain_med - 0.50) / 0.24, 0.0, 1.0)
    dark_basalt = np.clip((0.37 - stone_field) / 0.14, 0.0, 1.0)

    # Sinuous domain-warped periodic fBm contour cracks (strictly toroidal, organic branching)
    xs = np.arange(SIZE, dtype=np.float32)
    ys = np.arange(SIZE, dtype=np.float32)
    xx, yy = np.meshgrid(xs, ys)
    warp_u = (_periodic_fbm(SIZE, [(4, 0.65), (8, 0.35)], seed=206) - 0.5) * 165.0
    warp_v = (_periodic_fbm(SIZE, [(4, 0.65), (8, 0.35)], seed=207) - 0.5) * 165.0
    base_crack_field = _periodic_fbm(SIZE, [(5, 0.55), (11, 0.30), (22, 0.15)], seed=208)
    warped_crack = _sample_periodic_bilinear(base_crack_field, xx + warp_u, yy + warp_v)

    # Keep cracks localized into natural weathered zones (25-35% of tile)
    crack_zone = _periodic_fbm(SIZE, [(3, 0.70), (6, 0.30)], seed=209)
    crack_active = np.clip((crack_zone - 0.49) / 0.14, 0.0, 1.0)
    dist_ridge = np.abs(warped_crack - 0.50)
    crack_line = np.exp(-((dist_ridge / 0.0085) ** 2)) * crack_active
    tar_seal = np.exp(-((dist_ridge / 0.022) ** 2)) * crack_active

    # Subtle worn repair patch blend (soft organic edge)
    patch_noise = _periodic_fbm(SIZE, [(3, 0.70), (6, 0.30)], seed=210)
    patch = np.clip((patch_noise - 0.62) / 0.14, 0.0, 1.0) * 0.42

    # Sun-faded slate ~ 78..104 sRGB with organic aggregate & sealed cracks
    base = (
        85.0
        + (macro - 0.5) * 11.0
        + (mid - 0.5) * 8.0
        + (grain_med - 0.5) * 8.5
        + (grain_fine - 0.5) * 5.0
        + quartz_speck * 19.0
        - dark_basalt * 9.0
    )
    base = base * (1.0 - 0.16 * patch) * (1.0 - 0.28 * tar_seal) * (1.0 - 0.42 * crack_line)

    warm_tint = (grain_med - 0.5) * 2.8
    r = np.clip(base + 1.5 + warm_tint - 1.5 * patch, 32, 132)
    g = np.clip(base + 0.8 + warm_tint * 0.4 - 1.0 * patch, 32, 130)
    b = np.clip(base + 1.8 - warm_tint + 0.5 * patch, 34, 131)
    diff = np.stack([r, g, b], axis=-1).astype(np.uint8)

    height = (
        0.24 * macro
        + 0.22 * mid
        + 0.28 * stone_field
        + 0.16 * grain_med
        + 0.06 * grain_fine
        - 0.20 * crack_line
    )
    normal = _height_to_opengl_normal(height, strength=3.2)

    ao = np.clip(0.82 + 0.18 * stone_field - 0.34 * crack_line - 0.08 * tar_seal, 0.46, 1.0)
    rough = np.clip(
        0.85 - 0.06 * quartz_speck + (macro - 0.5) * 0.06 - 0.10 * tar_seal - 0.06 * crack_line,
        0.70,
        0.93,
    )
    arm = _pack_arm(ao, rough, 0.0)
    return diff, normal, arm


def _build_pereira_pavement_residential() -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Pereira residential street concrete slabs (Pinares, Alamos). 6.0 m tile = 2x2 slabs (3.0 m)."""
    u = (np.arange(SIZE, dtype=np.float32) + 0.5) / SIZE
    v = (np.arange(SIZE, dtype=np.float32) + 0.5) / SIZE
    uu, vv = np.meshgrid(u, v)

    # Shift slab grid by 0.5 cell so border pixels (0 and 1023) sit safely inside slab centers
    n_slabs = 2.0
    su = (uu * n_slabs + 0.5) % 1.0
    sv = (vv * n_slabs + 0.5) % 1.0
    iu = np.floor((uu * n_slabs + 0.5) % n_slabs).astype(np.int32)
    iv = np.floor((vv * n_slabs + 0.5) % n_slabs).astype(np.int32)

    # Deterministic slight tone per slab
    slab_tone_lut = np.array([[0.985, 1.018], [1.012, 0.982]], dtype=np.float32)
    slab_tone = slab_tone_lut[iv, iu]

    # Joint distance inside [0, 0.5]
    du = np.minimum(su, 1.0 - su)
    dv = np.minimum(sv, 1.0 - sv)
    d_joint = np.minimum(du, dv)
    # 12 mm expansion joint in 3.0 m slab = 0.004 cell units -> crisp ~4 px groove
    joint_groove = np.exp(-((d_joint / 0.0045) ** 2))
    chamfer = np.clip(1.0 - d_joint / 0.014, 0.0, 1.0) * (1.0 - joint_groove)

    macro = _periodic_fbm(SIZE, [(4, 0.5), (8, 0.3), (16, 0.2)], seed=301)
    mid = _periodic_fbm(SIZE, [(32, 0.6), (64, 0.4)], seed=302)
    fine = _periodic_value_noise(SIZE, 256, seed=303)
    # Subtle isotropic brush/aggregate texture
    micro_grain = _periodic_value_noise(SIZE, 512, seed=304)

    # Light warm-cool concrete slabs ~ 134..156
    base = (144.0 + (macro - 0.5) * 10.0 + (mid - 0.5) * 7.0 + (fine - 0.5) * 5.0 + (micro_grain - 0.5) * 4.0)
    base *= slab_tone
    base *= (1.0 - 0.34 * joint_groove)
    base += 5.0 * chamfer

    r = np.clip(base + 2.0, 62, 182)
    g = np.clip(base + 0.5, 61, 180)
    b = np.clip(base - 2.5, 58, 176)
    diff = np.stack([r, g, b], axis=-1).astype(np.uint8)

    height = (
        0.55
        + 0.14 * macro
        + 0.10 * mid
        + 0.08 * fine
        + 0.06 * micro_grain
        - 0.42 * joint_groove
        - 0.09 * chamfer
    )
    normal = _height_to_opengl_normal(height, strength=3.8)

    ao = np.clip(0.92 + 0.08 * mid - 0.36 * joint_groove - 0.08 * chamfer, 0.52, 1.0)
    rough = np.clip(0.84 + (macro - 0.5) * 0.05 + (fine - 0.5) * 0.05 + 0.06 * joint_groove, 0.78, 0.94)
    arm = _pack_arm(ao, rough, 0.0)
    return diff, normal, arm


def _build_pereira_sidewalk_concrete() -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Pereira sidewalk precast concrete tiles (losetas 40x40 cm). 2.4 m tile = 6x6 grid."""
    u = (np.arange(SIZE, dtype=np.float32) + 0.5) / SIZE
    v = (np.arange(SIZE, dtype=np.float32) + 0.5) / SIZE
    uu, vv = np.meshgrid(u, v)

    n_tiles = 6
    su = (uu * n_tiles + 0.5) % 1.0
    sv = (vv * n_tiles + 0.5) % 1.0
    iu = np.floor((uu * n_tiles + 0.5) % n_tiles).astype(np.int32)
    iv = np.floor((vv * n_tiles + 0.5) % n_tiles).astype(np.int32)

    rng = np.random.default_rng(401)
    tile_tint = 1.0 + (rng.random((n_tiles, n_tiles), dtype=np.float32) - 0.5) * 0.068
    tile_hue = (rng.random((n_tiles, n_tiles), dtype=np.float32) - 0.5) * 3.0
    per_tile_val = tile_tint[iv, iu]
    per_tile_hue = tile_hue[iv, iu]

    du = np.minimum(su, 1.0 - su)
    dv = np.minimum(sv, 1.0 - sv)
    d_grout = np.minimum(du, dv)
    # 8 mm joint in 40 cm tile = 0.020 cell units -> crisp beveled seam
    grout = np.exp(-((d_grout / 0.015) ** 2))
    bevel = np.clip(1.0 - d_grout / 0.036, 0.0, 1.0) * (1.0 - grout)

    macro = _periodic_fbm(SIZE, [(4, 0.5), (8, 0.3), (16, 0.2)], seed=402)
    fine = _periodic_value_noise(SIZE, 256, seed=403)
    sand = _periodic_value_noise(SIZE, 512, seed=404)

    # Bright warm-neutral pedestrian loseta concrete ~ 166..190
    base = (176.0 + (macro - 0.5) * 9.0 + (fine - 0.5) * 6.0 + (sand - 0.5) * 5.0)
    base = base * per_tile_val
    base = base * (1.0 - 0.30 * grout) + 6.0 * bevel

    r = np.clip(base + 3.0 + per_tile_hue, 92, 212)
    g = np.clip(base + 0.5, 90, 208)
    b = np.clip(base - 4.0 - per_tile_hue, 86, 202)
    diff = np.stack([r, g, b], axis=-1).astype(np.uint8)

    height = (
        0.62
        + 0.08 * macro
        + 0.09 * fine
        + 0.07 * sand
        - 0.44 * grout
        - 0.11 * bevel
    )
    normal = _height_to_opengl_normal(height, strength=4.0)

    ao = np.clip(0.93 + 0.07 * fine - 0.38 * grout - 0.08 * bevel, 0.50, 1.0)
    rough = np.clip(0.84 + (macro - 0.5) * 0.04 + (sand - 0.5) * 0.05 + 0.05 * grout, 0.78, 0.94)
    arm = _pack_arm(ao, rough, 0.0)
    return diff, normal, arm


def _build_pereira_curb_gutter() -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Precast concrete curb & gutter stone. 2.0 m toroidal tile (2x 1.0 m segments)."""
    u = (np.arange(SIZE, dtype=np.float32) + 0.5) / SIZE
    v = (np.arange(SIZE, dtype=np.float32) + 0.5) / SIZE
    uu, vv = np.meshgrid(u, v)

    # Two 1.0 m precast concrete curb pieces along U, shifted by 0.5 cell so border u=0/1 is clean
    n_seg = 2
    su = (uu * n_seg + 0.5) % 1.0
    iu = np.floor((uu * n_seg + 0.5) % n_seg).astype(np.int32)
    seg_tone = np.where(iu == 0, 0.985, 1.015).astype(np.float32)

    du = np.minimum(su, 1.0 - su)
    seam = np.exp(-((du / 0.0055) ** 2))
    chamfer = np.clip(1.0 - du / 0.015, 0.0, 1.0) * (1.0 - seam)

    macro = _periodic_fbm(SIZE, [(4, 0.5), (8, 0.3), (16, 0.2)], seed=501)
    mid = _periodic_fbm(SIZE, [(32, 0.6), (64, 0.4)], seed=502)
    pores = _periodic_value_noise(SIZE, 256, seed=503)
    # Subtle periodic pores/pits in cast concrete
    pit = np.clip((0.18 - pores) / 0.18, 0.0, 1.0) * 0.22
    # Gentle periodic formwork grain along U (wraps cleanly in both U & V)
    formwork = np.sin(2.0 * np.pi * vv * 6.0) * 0.015 + np.sin(2.0 * np.pi * vv * 14.0) * 0.008

    # Clean light neutral precast curb stone ~ 166..190
    base = (178.0 + (macro - 0.5) * 10.0 + (mid - 0.5) * 7.0 + (pores - 0.5) * 6.0 + formwork * 40.0)
    base *= seg_tone
    base = base * (1.0 - 0.32 * seam) * (1.0 - 0.18 * pit) + 4.0 * chamfer

    r = np.clip(base + 2.5, 92, 212)
    g = np.clip(base + 1.0, 91, 210)
    b = np.clip(base - 2.5, 88, 206)
    diff = np.stack([r, g, b], axis=-1).astype(np.uint8)

    height = (
        0.60
        + 0.10 * macro
        + 0.09 * mid
        + 0.06 * pores
        + formwork
        - 0.20 * pit
        - 0.42 * seam
        - 0.08 * chamfer
    )
    normal = _height_to_opengl_normal(height, strength=3.9)

    ao = np.clip(0.92 + 0.08 * mid - 0.35 * seam - 0.22 * pit, 0.50, 1.0)
    rough = np.clip(0.82 + (macro - 0.5) * 0.05 + (pores - 0.5) * 0.05 + 0.07 * seam, 0.75, 0.93)
    arm = _pack_arm(ao, rough, 0.0)
    return diff, normal, arm


# ---------------------------------------------------------------------------
# Horizontal Road-Marking Decals & Embedded Detail Textures
# ---------------------------------------------------------------------------


def _apply_thermoplastic_wear(
    rgba: np.ndarray,
    seed: int,
    paint_rgb: tuple[int, int, int],
    wear_strength: float = 0.16,
) -> np.ndarray:
    """Add subtle realistic road-wear specks & grain to thermoplastic road paint without blurring edges."""
    h, w, _ = rgba.shape
    noise_a = _periodic_fbm(max(h, w), [(16, 0.6), (32, 0.4)], seed=seed)[:h, :w]
    noise_b = _periodic_fbm(max(h, w), [(64, 0.6), (128, 0.4)], seed=seed + 19)[:h, :w]
    # Keep solid paint bright, add subtle scuff flecks so it looks grounded on asphalt
    scuff = np.clip((noise_a * 0.55 + noise_b * 0.45 - 0.56) / 0.28, 0.0, 1.0) * wear_strength
    shade = 1.0 - scuff * 0.35 - (noise_b - 0.5) * 0.06

    out = rgba.copy()
    mask = out[:, :, 3] > 0
    for c in range(3):
        vals = np.clip(paint_rgb[c] * shade, 0, 255).astype(np.uint8)
        out[:, :, c] = np.where(mask, vals, out[:, :, c])
    alpha_mod = np.clip(out[:, :, 3].astype(np.float32) * (1.0 - scuff * 0.45), 0, 255).astype(np.uint8)
    out[:, :, 3] = np.where(mask, alpha_mod, 0)
    return out


def _draw_polygon_mask(w: int, h: int, pts: list[tuple[float, float]]) -> np.ndarray:
    """Rasterize a normalized [0..1] polygon into an anti-aliased float alpha mask (H, W) with 2x2 SSAA."""
    sw, sh = w * 2, h * 2
    xs = (np.arange(sw, dtype=np.float32) + 0.5) / sw
    ys = (np.arange(sh, dtype=np.float32) + 0.5) / sh
    xx, yy = np.meshgrid(xs, ys)
    inside = np.zeros((sh, sw), dtype=bool)
    n = len(pts)
    for i in range(n):
        x0, y0 = pts[i]
        x1, y1 = pts[(i + 1) % n]
        cond = (y0 > yy) != (y1 > yy)
        x_int = (x1 - x0) * (yy - y0) / (y1 - y0 + 1e-12) + x0
        inside ^= cond & (xx < x_int)
    f = inside.astype(np.float32)
    return 0.25 * (f[0::2, 0::2] + f[0::2, 1::2] + f[1::2, 0::2] + f[1::2, 1::2])


def _generate_decals() -> dict[str, str]:
    """Generate 6 crisp Colombian road-marking decal PNGs + 3 embedded GLB detail PNGs."""
    white = (238, 240, 242)
    yellow = (234, 176, 30)  # Colombian traffic yellow #eab01e
    paths: dict[str, str] = {}

    def save_decal(filename: str, rgba: np.ndarray) -> None:
        p_pub = os.path.join(PUBLIC_DECALS_DIR, filename)
        p_art = os.path.join(ART_TEX_DIR, filename)
        _write_png_rgba(p_pub, rgba)
        _write_png_rgba(p_art, rgba)
        paths[filename] = p_pub

    # 1. decal_paso_cebra.png (512x512, represents 3.50 m x 3.00 m module)
    # 4 stripes of 0.45 m, 3 interior gaps of 0.425 m, 0.2125 m margin on each side -> tiles cleanly!
    w, h = 512, 512
    cebra = np.zeros((h, w, 4), dtype=np.uint8)
    cebra[:, :, :3] = white
    u_x = (np.arange(w, dtype=np.float32) + 0.5) / w * 3.50
    v_y = (np.arange(h, dtype=np.float32) + 0.5) / h
    stripe_mask = np.zeros(w, dtype=np.float32)
    for k in range(4):
        x0 = 0.2125 + k * (0.45 + 0.425)
        x1 = x0 + 0.45
        edge = np.minimum(np.clip((u_x - x0) / 0.015, 0.0, 1.0), np.clip((x1 - u_x) / 0.015, 0.0, 1.0))
        stripe_mask = np.maximum(stripe_mask, edge)
    # Trim 1.5% top/bottom margin for clean edge anti-aliasing
    y_env = np.minimum(np.clip(v_y / 0.015, 0.0, 1.0), np.clip((1.0 - v_y) / 0.015, 0.0, 1.0))
    alpha = (y_env[:, None] * stripe_mask[None, :] * 248.0).astype(np.uint8)
    cebra[:, :, 3] = alpha
    cebra = _apply_thermoplastic_wear(cebra, seed=601, paint_rgb=white, wear_strength=0.18)
    save_decal("decal_paso_cebra.png", cebra)

    # 2. decal_linea_pare.png (512x128, represents 3.50 m x 0.45 m stop bar)
    w, h = 512, 128
    pare = np.zeros((h, w, 4), dtype=np.uint8)
    pare[:, :, :3] = white
    vx = (np.arange(w, dtype=np.float32) + 0.5) / w
    vy = (np.arange(h, dtype=np.float32) + 0.5) / h
    ax = np.minimum(np.clip(vx / 0.01, 0.0, 1.0), np.clip((1.0 - vx) / 0.01, 0.0, 1.0))
    ay = np.minimum(np.clip(vy / 0.06, 0.0, 1.0), np.clip((1.0 - vy) / 0.06, 0.0, 1.0))
    pare[:, :, 3] = (ay[:, None] * ax[None, :] * 248.0).astype(np.uint8)
    pare = _apply_thermoplastic_wear(pare, seed=602, paint_rgb=white, wear_strength=0.15)
    save_decal("decal_linea_pare.png", pare)

    # 3. decal_flecha_recta.png (256x512, represents 1.20 m x 4.00 m straight arrow pointing UP/v=1)
    w, h = 256, 512
    # In PNG rows: row 0 is top (arrow tip), row h-1 is bottom (shaft base)
    shaft_pts = [(0.40, 0.94), (0.60, 0.94), (0.60, 0.34), (0.40, 0.34)]
    head_pts = [(0.50, 0.06), (0.88, 0.37), (0.68, 0.37), (0.32, 0.37), (0.12, 0.37)]
    mask_f = np.maximum(_draw_polygon_mask(w, h, shaft_pts), _draw_polygon_mask(w, h, head_pts))
    f_recta = np.zeros((h, w, 4), dtype=np.uint8)
    f_recta[:, :, :3] = white
    f_recta[:, :, 3] = np.clip(mask_f * 248.0, 0, 255).astype(np.uint8)
    f_recta = _apply_thermoplastic_wear(f_recta, seed=603, paint_rgb=white, wear_strength=0.14)
    save_decal("decal_flecha_recta.png", f_recta)

    # 4. decal_flecha_giro.png (512x512, represents 1.85 m x 4.20 m straight + right-turn arrow)
    w, h = 512, 512
    stem_pts = [(0.24, 0.94), (0.37, 0.94), (0.37, 0.34), (0.24, 0.34)]
    top_head = [(0.305, 0.06), (0.52, 0.36), (0.09, 0.36)]
    branch_pts = [(0.35, 0.62), (0.68, 0.50), (0.68, 0.58), (0.35, 0.72)]
    right_head = [(0.92, 0.48), (0.65, 0.38), (0.65, 0.62)]
    mask_g = np.maximum.reduce([
        _draw_polygon_mask(w, h, stem_pts),
        _draw_polygon_mask(w, h, top_head),
        _draw_polygon_mask(w, h, branch_pts),
        _draw_polygon_mask(w, h, right_head),
    ])
    f_giro = np.zeros((h, w, 4), dtype=np.uint8)
    f_giro[:, :, :3] = white
    f_giro[:, :, 3] = np.clip(mask_g * 248.0, 0, 255).astype(np.uint8)
    f_giro = _apply_thermoplastic_wear(f_giro, seed=604, paint_rgb=white, wear_strength=0.14)
    save_decal("decal_flecha_giro.png", f_giro)

    # 5. decal_linea_doble_amarilla.png (128x512, vertically tileable, 0.48 m wide x 4.0 m long)
    w, h = 128, 512
    doble = np.zeros((h, w, 4), dtype=np.uint8)
    doble[:, :, :3] = yellow
    ux = (np.arange(w, dtype=np.float32) + 0.5) / w * 0.48
    # Two 0.12 m yellow bands separated by 0.12 m gap -> [0.06..0.18] and [0.30..0.42]
    b1 = np.minimum(np.clip((ux - 0.06) / 0.01, 0.0, 1.0), np.clip((0.18 - ux) / 0.01, 0.0, 1.0))
    b2 = np.minimum(np.clip((ux - 0.30) / 0.01, 0.0, 1.0), np.clip((0.42 - ux) / 0.01, 0.0, 1.0))
    band = np.maximum(b1, b2)
    doble[:, :, 3] = np.broadcast_to((band * 248.0).astype(np.uint8)[None, :], (h, w))
    doble = _apply_thermoplastic_wear(doble, seed=605, paint_rgb=yellow, wear_strength=0.14)
    save_decal("decal_linea_doble_amarilla.png", doble)

    # 6. decal_linea_carril_blanca_discontinua.png (128x512, vertically tileable, 0.24 m wide x 8.0 m period)
    w, h = 128, 512
    disc = np.zeros((h, w, 4), dtype=np.uint8)
    disc[:, :, :3] = white
    ux = (np.arange(w, dtype=np.float32) + 0.5) / w * 0.24
    vy = (np.arange(h, dtype=np.float32) + 0.5) / h
    # 0.12 m centered stripe in 0.24 m texture -> [0.06..0.18]
    bx = np.minimum(np.clip((ux - 0.06) / 0.01, 0.0, 1.0), np.clip((0.18 - ux) / 0.01, 0.0, 1.0))
    # Colombian 3:5 dash ratio (e.g. 3.0 m stripe / 5.0 m gap inside 8.0 m module) centered away from wrap seam
    by = np.minimum(np.clip((vy - 0.3125) / 0.012, 0.0, 1.0), np.clip((0.6875 - vy) / 0.012, 0.0, 1.0))
    disc[:, :, 3] = (by[:, None] * bx[None, :] * 248.0).astype(np.uint8)
    disc = _apply_thermoplastic_wear(disc, seed=606, paint_rgb=white, wear_strength=0.14)
    save_decal("decal_linea_carril_blanca_discontinua.png", disc)

    # 7. Embedded GLB detail: tactile_warning_yellow.png (256x256 RGBA)
    sz = 256
    u = (np.arange(sz, dtype=np.float32) + 0.5) / sz
    v = (np.arange(sz, dtype=np.float32) + 0.5) / sz
    uu, vv = np.meshgrid(u, v)
    n_domes = 8.0
    du = ((uu * n_domes) % 1.0) - 0.5
    dv = ((vv * n_domes) % 1.0) - 0.5
    r_dome = np.sqrt(du * du + dv * dv)
    dome_top = np.clip(1.0 - np.maximum(r_dome - 0.18, 0.0) / 0.12, 0.0, 1.0)
    # Directional top-left highlight & bottom-right bevel shadow on truncated tactile domes
    directional = np.clip(0.88 - 0.26 * (du + dv) * dome_top, 0.70, 1.12)
    collar_ao = np.where((r_dome > 0.25) & (r_dome < 0.36), 0.78, 1.0)
    grain = (_periodic_value_noise(sz, 128, seed=607) - 0.5) * 0.06
    tact = np.zeros((sz, sz, 4), dtype=np.uint8)
    for c_i, val in enumerate((234.0, 176.0, 30.0)):
        tact[:, :, c_i] = np.clip(val * (directional * collar_ao + grain), 0, 255).astype(np.uint8)
    tact[:, :, 3] = 255
    _write_png_rgba(os.path.join(ART_TEX_DIR, "tactile_warning_yellow.png"), tact)

    # 8. Embedded GLB detail: manhole_cast_iron.png (256x256 RGBA, brand-free municipal geometry)
    sz = 256
    u = ((np.arange(sz, dtype=np.float32) + 0.5) / sz) * 2.0 - 1.0
    v = ((np.arange(sz, dtype=np.float32) + 0.5) / sz) * 2.0 - 1.0
    uu, vv = np.meshgrid(u, v)
    rad = np.sqrt(uu * uu + vv * vv)
    ang = np.arctan2(vv, uu)
    iron_noise = (_periodic_value_noise(sz, 96, seed=608) - 0.5) * 10.0

    # Concentric cast-iron rings + radial anti-slip lugs + twin pry notches
    ring1 = np.exp(-((rad - 0.88) / 0.032) ** 2)
    ring2 = np.exp(-((rad - 0.62) / 0.025) ** 2)
    ring3 = np.exp(-((rad - 0.26) / 0.028) ** 2)
    lug_ang = np.abs(np.sin(ang * 12.0)) > 0.72
    lugs = lug_ang.astype(np.float32) * ((rad > 0.34) & (rad < 0.82)).astype(np.float32) * (
        np.abs(((rad * 12.0) % 1.0) - 0.5) < 0.26
    ).astype(np.float32)
    keyholes = (((np.abs(uu) > 0.70) & (np.abs(uu) < 0.80) & (np.abs(vv) < 0.07))).astype(np.float32)

    base = 58.0 + iron_noise + 14.0 * (ring1 + ring2 + ring3) + 12.0 * lugs - 26.0 * keyholes
    # Subtle brownish oxide patina in recesses
    mh = np.zeros((sz, sz, 4), dtype=np.uint8)
    mh[:, :, 0] = np.clip(base + 5.0, 22, 98).astype(np.uint8)
    mh[:, :, 1] = np.clip(base + 2.0, 22, 96).astype(np.uint8)
    mh[:, :, 2] = np.clip(base + 1.0, 24, 96).astype(np.uint8)
    mh[:, :, 3] = 255
    _write_png_rgba(os.path.join(ART_TEX_DIR, "manhole_cast_iron.png"), mh)

    # 9. Embedded GLB detail: marking_thermoplastic_wear.png (256x256 RGBA)
    sz = 256
    n_a = _periodic_fbm(sz, [(8, 0.55), (16, 0.45)], seed=609)
    n_b = _periodic_value_noise(sz, 128, seed=610)
    wear = 236.0 - np.clip((n_a - 0.55) / 0.35, 0.0, 1.0) * 26.0 - (n_b - 0.5) * 10.0
    mtex = np.zeros((sz, sz, 4), dtype=np.uint8)
    mtex[:, :, 0] = np.clip(wear, 196, 245).astype(np.uint8)
    mtex[:, :, 1] = np.clip(wear + 1.0, 197, 246).astype(np.uint8)
    mtex[:, :, 2] = np.clip(wear + 2.0, 198, 247).astype(np.uint8)
    mtex[:, :, 3] = 255
    _write_png_rgba(os.path.join(ART_TEX_DIR, "marking_thermoplastic_wear.png"), mtex)

    return paths


PBR_SPECS = [
    {
        "id": "pereira_asphalt_urban",
        "labelEs": "Asfalto urbano estándar",
        "usage": "Arterias y avenidas principales (Circunvalar, Av. 30 de Agosto)",
        "tileSizeM": 6.0,
        "surfaceMaterialsKind": "Asphalt",
        "recommendedTintMix": 0.35,
        "recommendedAlbedo": 0.08,
        "builder": _build_pereira_asphalt_urban,
    },
    {
        "id": "pereira_asphalt_aged",
        "labelEs": "Asfalto envejecido con fisuras selladas",
        "usage": "Tramos de tráfico pesado e intersecciones (Centro, ejes antiguos)",
        "tileSizeM": 8.0,
        "surfaceMaterialsKind": "AsphaltAged",
        "recommendedTintMix": 0.35,
        "recommendedAlbedo": 0.095,
        "builder": _build_pereira_asphalt_aged,
    },
    {
        "id": "pereira_pavement_residential",
        "labelEs": "Pavimento rígido residencial",
        "usage": "Calles locales y barriales en losas de concreto (Pinares, Álamos)",
        "tileSizeM": 6.0,
        "surfaceMaterialsKind": "PavingResidential",
        "recommendedTintMix": 0.40,
        "recommendedAlbedo": 0.26,
        "builder": _build_pereira_pavement_residential,
    },
    {
        "id": "pereira_sidewalk_concrete",
        "labelEs": "Concreto modular para aceras (losetas 40x40 cm)",
        "usage": "Andenes urbanos (Circunvalar, Centro, Ciudad Victoria)",
        "tileSizeM": 2.4,
        "surfaceMaterialsKind": "Sidewalk",
        "recommendedTintMix": 0.45,
        "recommendedAlbedo": 0.40,
        "builder": _build_pereira_sidewalk_concrete,
    },
    {
        "id": "pereira_curb_gutter",
        "labelEs": "Concreto prefabricado para bordillos y cunetas",
        "usage": "Sardineles y cunetas de escorrentía cada 1.0 m",
        "tileSizeM": 2.0,
        "surfaceMaterialsKind": "Curb",
        "recommendedTintMix": 0.55,
        "recommendedAlbedo": 0.42,
        "builder": _build_pereira_curb_gutter,
    },
]


def main() -> None:
    os.makedirs(ART_TEX_DIR, exist_ok=True)
    os.makedirs(PUBLIC_DECALS_DIR, exist_ok=True)

    stats: dict[str, dict] = {}
    for spec in PBR_SPECS:
        sid = spec["id"]
        diff, normal, arm = spec["builder"]()
        seam_err = _seam_error_max_diff(diff)
        if seam_err >= 2.0:
            raise RuntimeError(f"{sid}: border seam difference {seam_err:.3f} >= 2.0/255")
        mean_lum = _mean_linear_luminance(diff)

        out_dir = os.path.join(ART_TEX_DIR, sid)
        os.makedirs(out_dir, exist_ok=True)
        _write_png_rgb(os.path.join(out_dir, "diff.png"), diff)
        _write_png_rgb(os.path.join(out_dir, "normal.png"), normal)
        _write_png_rgb(os.path.join(out_dir, "arm.png"), arm)

        stats[sid] = {
            "id": sid,
            "labelEs": spec["labelEs"],
            "usage": spec["usage"],
            "tileSizeM": spec["tileSizeM"],
            "surfaceMaterialsKind": spec["surfaceMaterialsKind"],
            "recommendedTintMix": spec["recommendedTintMix"],
            "recommendedAlbedo": spec["recommendedAlbedo"],
            "masterMeanLuminanceLinear": round(mean_lum, 6),
            "seamErrorMaxDiff": round(seam_err, 4),
        }
        print(
            f"  PBR_MASTER {sid:<30} | tile={spec['tileSizeM']:.1f}m | "
            f"meanLum={mean_lum:.4f} | seamErr={seam_err:.3f}/255"
        )

    _generate_decals()

    stats_path = os.path.join(ART_TEX_DIR, "master_stats.json")
    with open(stats_path, "w", encoding="utf-8") as f:
        json.dump(stats, f, indent=2, ensure_ascii=False)
        f.write("\n")

    print("STREET_KIT_MASTER_TEXTURES_OK")


if __name__ == "__main__":
    main()
