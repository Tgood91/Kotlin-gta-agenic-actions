"""Prepares src/assets/showroom/ from free CC0 texture sets and the owner's own stills and clips.

Usage: python3 tools/showroom/build_textures.py <folder of unpacked textures> <folder of stills and frames>
CC0 sources: ambientCG Fabric004 (carbon), Rubber004, Metal009, Fabric030; Poly Haven hangar_concrete_floor.
"""
import pathlib, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import gaussian_filter, map_coordinates

tx, ref = map(pathlib.Path, sys.argv[1:3])
out = pathlib.Path(__file__).resolve().parents[2] / 'src/assets/showroom'
save = lambda im, name, q=86: im.save(out / f'{name}.webp', quality=q, method=6)
load = lambda p, size: Image.open(p).convert('RGB').resize((size, size), Image.LANCZOS)

for name, src, size in [('carbon', 'Fabric004', 512), ('rubber', 'Rubber004', 512), ('brushed', 'Metal009', 512), ('fabric', 'Fabric030', 512)]:
    base = tx / f'z/{src}/{src}_1K-JPG'
    save(load(f'{base}_Color.jpg', size), f'{name}-color')
    save(load(f'{base}_NormalGL.jpg', size), f'{name}-normal', 90)
save(load(tx / 'ph/hangar_concrete_floor_diff.jpg', 1024), 'floor-color')
save(load(tx / 'ph/hangar_concrete_floor_nor_gl.jpg', 1024), 'floor-normal', 88)
arm = np.asarray(load(tx / 'ph/hangar_concrete_floor_arm.jpg', 1024)).astype(float)
# Polished: keep the pattern of the real floor's wear, but shinier
arm[..., 1] = 60 + (arm[..., 1] - arm[..., 1].mean()) * 1.6 + 25
save(Image.fromarray(np.clip(arm, 0, 255).astype(np.uint8)), 'floor-arm')

# Metal flake: a field of tiny tilted facets
rng = np.random.default_rng(7)
seed = rng.random((256, 256, 2)) * 2 - 1
flake = np.dstack([gaussian_filter(seed[..., k], 0.6, mode='wrap') for k in (0, 1)])
flake = flake / flake.std() * 0.24
n = np.dstack([flake, np.ones((256, 256))])
n /= np.linalg.norm(n, axis=2, keepdims=True)
save(Image.fromarray(((n * 0.5 + 0.5) * 255).astype(np.uint8)), 'flake-normal', 92)
# Ribs between the bars of an intercooler
y, x = np.mgrid[0:128, 0:256]
rib = 40 + 70 * (np.sin(x / 256 * 2 * np.pi * 16) > 0.1) + 30 * (np.abs((y % 32) - 16) < 13)
save(Image.fromarray(np.dstack([rib] * 3).astype(np.uint8)), 'fins-color')

# ---- Lamps: warp each lamp in the photo to its outline on the model ----
def lamp(name, photo, rect, pairs, width=512, grade=1.0):
    im = np.asarray(Image.open(ref / photo).convert('RGB')).astype(float)
    w0, y0, w1, y1 = rect
    h = max(64, round(width * (y1 - y0) / (w1 - w0)))
    src, dst = np.array([p for p, _ in pairs], float), np.array([m for _, m in pairs], float)
    f = RBFInterpolator(dst, src, kernel='thin_plate_spline', smoothing=1e-9)
    gw, gy = np.meshgrid(np.linspace(w0, w1, width), np.linspace(y1, y0, h))
    at = f(np.c_[gw.ravel(), gy.ravel()]).reshape(h, width, 2)
    px = np.dstack([map_coordinates(im[..., c], [at[..., 1], at[..., 0]], order=3, mode='nearest') for c in range(3)])
    save(Image.fromarray(np.clip(px * grade, 0, 255).astype(np.uint8)), name, 90)

lamp('s15-front', '10c92aee-image.jpg', (0.285, 0.455, 0.8, 0.615), [((531, 642), (.295, .468)), ((563, 609), (.345, .512)), ((689, 586), (.52, .556)), ((823, 567), (.66, .60)), ((893, 570), (.75, .605)), ((919, 590), (.79, .565)), ((884, 625), (.74, .513)), ((775, 649), (.55, .478))])
lamp('180sx-front', '74a48da5-image.jpg', (0.46, 0.35, 0.625, 0.428), [((1165, 716), (.615, .418)), ((1256, 714), (.47, .418)), ((1257, 747), (.47, .36)), ((1164, 751), (.61, .36)), ((1210, 714.5), (.54, .418)), ((1210, 749.5), (.54, .36))], 320)
lamp('evo-front', 'ca1f3a7c-image.jpg', (0.335, 0.573, 0.805, 0.71), [((553, 656), (.345, .585)), ((584, 590), (.375, .695)), ((700, 586), (.55, .70)), ((862, 592), (.76, .69)), ((877, 625), (.795, .63)), ((874, 652), (.785, .582))])
lamp('r34-front', 'r34_f.png', (0.34, 0.51, 0.785, 0.692), [((529, 430), (.35, .522)), ((527, 407), (.355, .60)), ((516, 394), (.42, .625)), ((440, 375), (.64, .682)), ((404, 377), (.74, .68)), ((395, 393), (.775, .61)), ((398, 424), (.765, .528))])
lamp('s15-rear', 's15_r.png', (0.33, 0.632, 0.775, 0.82), [((474, 378), (.34, .645)), ((430, 339), (.42, .72)), ((399, 310), (.52, .81)), ((326, 313), (.72, .805)), ((312, 334), (.762, .75)), ((312, 376), (.74, .642))])
lamp('180sx-rear', 's13_r.png', (0.295, 0.555, 0.77, 0.73), [((499, 331), (.305, .72)), ((352, 331), (.66, .72)), ((319, 347), (.735, .695)), ((306, 374), (.76, .64)), ((312, 398), (.75, .565)), ((453, 398), (.40, .565)), ((478, 367), (.345, .63))])

# ---- Decals: plain lettering in a generic typeface, with the owner's permission to use the NISMO, HKS and JDM names. Replace any file to change a decal; see README ----
FONTS = '/usr/share/fonts/truetype/google-fonts'
def text(size, italic=True):
    return ImageFont.truetype(f'{FONTS}/{"Poppins-BoldItalic" if italic else "Poppins-Bold"}.ttf', size)
def decal(name, size, draw):
    im = Image.new('RGBA', size, (0, 0, 0, 0))
    draw(ImageDraw.Draw(im), *size)
    save(im, f'decals/{name}', 92)
def fit(d, s, w, h, italic=True):
    size = 10
    while True:
        b = d.textbbox((0, 0), s, font=text(size + 2, italic))
        if b[2] - b[0] > w or b[3] - b[1] > h: return text(size, italic)
        size += 2
def centred(d, s, box, fill, italic=True):
    x0, y0, x1, y1 = box
    f = fit(d, s, x1 - x0, y1 - y0, italic)
    b = d.textbbox((0, 0), s, font=f)
    d.text(((x0 + x1 - b[2] - b[0]) / 2, (y0 + y1 - b[3] - b[1]) / 2), s, font=f, fill=fill)
decal('180sx_rps13-cooler', (1024, 256), lambda d, w, h: centred(d, 'NISMO', (20, 16, w - 20, h - 16), (236, 238, 240, 255)))
def white(d, w, h):
    red, dark = (196, 24, 34, 255), (24, 26, 30, 255)
    centred(d, 'JDM', (0, 10, 430, h - 10), red)
    for k, c in enumerate([red, dark, (120, 126, 134, 255)]):
        d.polygon([(480 + k * 46, h - 14), (508 + k * 46, h - 14), (554 + k * 46, 14), (526 + k * 46, 14)], fill=c)
    centred(d, 'HKS', (650, 10, w - 10, h - 10), dark)
decal('silvia_s15-side', (1280, 274), white)
def rally(d, w, h):
    white, grey = (244, 244, 242, 255), (150, 154, 160, 255)
    centred(d, 'FOOTHILLS RALLY', (0, 6, w * 0.7, h * 0.66), white)
    d.rectangle((0, h * 0.8, w, h * 0.87), fill=white)
    d.rectangle((0, h * 0.91, w, h * 0.95), fill=grey)
    for k in range(4): d.polygon([(w * 0.74 + k * 60, h * 0.66), (w * 0.74 + 34 + k * 60, h * 0.66), (w * 0.74 + 74 + k * 60, 8), (w * 0.74 + 40 + k * 60, 8)], fill=white if k % 2 == 0 else grey)
decal('lancer_evo_vi-side', (1536, 195), rally)
print(sum(f.stat().st_size for f in out.rglob('*.webp')) // 1024, 'KB')
