"""Writes golden/showroom.golden.json: what lua/showroom.lua and src/game/showroomBuilds.ts must both produce.

A third, separate version of the maths, so neither side is marked against itself. The keys below were read off the clips,
frame by frame. Run it again only when the clips or the agreed numbers change, and review the JSON diff.
"""
import hashlib, json, math, pathlib, sys
import numpy as np

SECONDS, FOV, NEAR, FAR, CORNER, EYE, AIM = 12, 16, 8.7, 8.4, 0.9, 1.3, 0.58
CARS = [
    dict(id='silvia_s15', name='Nissan Silvia S15', clip='4543', still='4528', length=4.445, wide=1.80, height=1.25, wheelbase=2.525, wheel=0.312, spokes=12,
         paint=0xE4E2DC, metallic=0.15, caliper=True, carbonHood=False, tail='block', exhaust='right',
         path=[[0, 50], [.75, 50], [1.5, 32], [2.2, 0], [3, -42], [4.2, -90], [5.25, -138], [6.05, -180], [7, -226], [8, -248], [9.3, -270], [10, -286], [11, -310], [12, -310]]),
    dict(id='180sx_rps13', name='Nissan 180SX', clip='4542', still='4536', length=4.52, wide=1.84, height=1.24, wheelbase=2.475, wheel=0.31, spokes=12,
         paint=0x8A5636, metallic=0.7, caliper=True, carbonHood=True, tail='panel', exhaust='right',
         path=[[0, -42], [.5, -42], [1, -34], [1.8, 0], [2.75, 42], [4.1, 90], [5.25, 132], [6.5, 180], [7.1, 180], [7.75, 150], [8.7, 90], [9.75, 44], [10.35, 0], [11.25, -40], [12, -42]]),
    dict(id='skyline_r34', name='Nissan Skyline R34', clip='4535', still='', length=4.60, wide=1.83, height=1.32, wheelbase=2.665, wheel=0.32, spokes=12,
         paint=0xB0121B, metallic=0.35, caliper=True, carbonHood=False, tail='round', exhaust='left',
         path=[[0, -48], [.75, -48], [1.25, -42], [2.15, 0], [3, 46], [4.1, 90], [5.25, 130], [6.6, 180], [7.5, 212], [9, 270], [9.75, 292], [11, 312], [12, 312]]),
    dict(id='lancer_evo_vi', name='Mitsubishi Lancer Evolution VI', clip='', still='4529', length=4.35, wide=1.80, height=1.405, wheelbase=2.51, wheel=0.32, spokes=12,
         paint=0x6E0A14, metallic=0.6, caliper=True, carbonHood=True, tail='block', exhaust='right',
         path=[[0, 50], [0.75, 50], [2, 0], [4, -90], [6, -180], [8, -270], [10, -310], [12, -310]]),
]


def angle(path, t):
    """Solves each stretch as a cubic from its four end conditions, instead of using Hermite weights."""
    p = np.array(path, float)
    rise = np.diff(p[:, 1]) / np.diff(p[:, 0])
    slope = np.zeros(len(p))
    for i in range(1, len(p) - 1):
        a, b = rise[i - 1], rise[i]
        slope[i] = 0 if a * b <= 0 else 2 * a * b / (a + b)
    t = t % SECONDS
    i = min(int(np.searchsorted(p[:, 0], t, side='right')) - 1, len(p) - 2)
    h = p[i + 1, 0] - p[i, 0]
    system = [[1, 0, 0, 0], [0, 1, 0, 0], [1, h, h * h, h ** 3], [0, 1, 2 * h, 3 * h * h]]
    c = np.linalg.solve(system, [p[i, 1], slope[i], p[i + 1, 1], slope[i + 1]])
    return float(np.polyval(c[::-1], t - p[i, 0]))


def pose(path, t):
    """Builds the view as a look-at matrix, then reads the quaternion out of it."""
    a = math.radians(angle(path, t))
    r = NEAR + (FAR - NEAR) * (1 + math.cos(2 * a)) / 2 + CORNER * (1 - math.cos(4 * a)) / 2
    at = np.array([-math.sin(a) * r, EYE, -math.cos(a) * r])
    back = at - np.array([0, AIM, 0]); back /= np.linalg.norm(back)
    right = np.cross([0, 1, 0], back); right /= np.linalg.norm(right)
    m = np.column_stack([right, np.cross(back, right), back])
    # The quaternion is the eigenvector of this matrix with eigenvalue 1; its sign is free, so the check compares both
    k = np.array([[m[0, 0] - m[1, 1] - m[2, 2], 0, 0, 0], [m[1, 0] + m[0, 1], m[1, 1] - m[0, 0] - m[2, 2], 0, 0],
                  [m[2, 0] + m[0, 2], m[2, 1] + m[1, 2], m[2, 2] - m[0, 0] - m[1, 1], 0],
                  [m[2, 1] - m[1, 2], m[0, 2] - m[2, 0], m[1, 0] - m[0, 1], m[0, 0] + m[1, 1] + m[2, 2]]]) / 3
    q = np.linalg.eigh(k)[1][:, -1]
    values = dict(angle=math.degrees(a), x=at[0], y=at[1], z=at[2], qx=q[0], qy=q[1], qz=q[2], qw=q[3])
    return {'t': t, **{n: round(float(v), 9) + 0.0 for n, v in values.items()}}


def wheels(c):
    x, z = c['wide'] / 2 - 0.125, c['wheelbase'] / 2
    return [dict(x=round(sx * x, 9), y=c['wheel'], z=round(sz * z, 9)) for sz in (-1, 1) for sx in (-1, 1)]


sources = {pathlib.Path(a).stem.split('-')[-1]: hashlib.sha256(pathlib.Path(a).read_bytes()).hexdigest() for a in sys.argv[1:]}
times = sorted({round(i * 0.5, 2) for i in range(25)} | {0.1, 2.33, 6.8, 11.99, 12.25, 25.4})
out = dict(version='1.1.0', tolerance=1e-6, settings=dict(seconds=SECONDS, fov=FOV, near=NEAR, far=FAR, corner=CORNER, eye=EYE, aim=AIM),
           sources=sources, cars=[dict(spec=c, wheels=wheels(c), camera=[pose(c['path'], t) for t in times]) for c in CARS])
path = pathlib.Path(__file__).resolve().parents[2] / 'golden/showroom.golden.json'
path.write_text(json.dumps(out, indent=1) + '\n')
print(path, len(times) * len(CARS), 'camera poses')
