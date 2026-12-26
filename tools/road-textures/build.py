"""Road surfaces for the mountain highway and its side roads, from bitmaps made with
Airogel Game Editor's bitmap generator (recipes in airogel/recipes.json).

Run: python3 -I tools/road-textures/build.py
Writes gravel-road-* and highway-* (color, normal, orm) to src/assets/downtown.
u runs across the road once (edge to edge); v runs along it and tiles.
"""
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
SRC = HERE / "airogel"
OUT = HERE.parents[1] / "src" / "assets" / "downtown"


def load(name):
    return np.asarray(Image.open(SRC / name).convert("RGBA")).astype(np.float32) / 255


def stretch(tile, mean, gain):
    """Airogel's tiles come out flat at this size: lift their contrast and set the tone."""
    rgb = tile[..., :3]
    return np.clip((rgb - rgb.mean((0, 1))) * gain + np.array(mean, np.float32) / 255, 0, 1)


def across(strip, width):
    """One row of a strip image, resampled to `width` pixels."""
    row = strip.mean(0)
    x = np.linspace(0, row.shape[0] - 1, width)
    i = np.floor(x).astype(int)
    j = np.minimum(i + 1, row.shape[0] - 1)
    f = (x - i)[:, None]
    return row[i] * (1 - f) + row[j] * f


def normal_map(height, strength):
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / 2
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / 2
    n = np.dstack([-dx * strength, dy * strength, np.ones_like(height)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * 0.5 + 0.5


def save(name, kind, rgb):
    Image.fromarray((np.clip(rgb, 0, 1) * 255 + 0.5).astype(np.uint8), "RGB").save(OUT / f"{name}-{kind}.webp", quality=88, method=6)


def build(name, surface, overlay, size, mean, gain, bump, rough):
    w, h = size
    tile = stretch(load(surface), mean, gain)
    base = np.tile(tile, (h // tile.shape[0], w // tile.shape[1], 1))
    strip = across(load(overlay), w)[None, :, :]
    a = strip[..., 3:4]
    color = base * (1 - a) + strip[..., :3] * a
    height = base.mean(2)
    height = (height - height.min()) / (np.ptp(height) or 1)
    painted = (a[..., 0] * (strip[..., :3].mean(2) > 0.8)).repeat(h, 0)
    orm = np.dstack([0.78 + 0.22 * height, np.full_like(height, rough) - 0.3 * painted, np.zeros_like(height)])
    save(name, "color", color)
    save(name, "normal", normal_map(height * (1 - painted), bump))
    save(name, "orm", orm)
    print(name, color.shape, (color.mean((0, 1)) * 255).round())


# Gravel: 512 px across 8 m, 1024 px along 16 m
build("gravel-road", "gravel-road-surface.png", "gravel-road-wear.png", (512, 1024), (128, 116, 96), 10, 5, 0.95)
# Highway: 1024 px across 14 m, 1024 px along 14 m
build("highway", "highway-asphalt-surface.png", "highway-markings.png", (1024, 1024), (66, 69, 73), 9, 3, 0.86)
