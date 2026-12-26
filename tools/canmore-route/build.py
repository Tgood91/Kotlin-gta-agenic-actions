"""Builds src/game/canmoreRoute.json: Highway 1 from Calgary to Canmore, shrunk to fit the game.

Route shape: Mapbox Directions (driving), downtown Calgary to Canmore, 104.6 km, simplified geometry.
Heights: approximate ground heights in metres above sea level at those points (Scott Lake Hill,
the Bow River at Morley, the Bow Valley floor), to be replaced by Mapbox terrain heights.

Game coordinates: x east, z south, metres. The road starts at the gap in downtown's west wall.
Run with: python3 -I tools/canmore-route/build.py
"""
import json, math, os

# Highway 1 westbound from the west edge of Calgary (lon, lat, approx. height m)
ROUTE = [
    (-114.232025, 51.088569, 1190), (-114.456519, 51.086683, 1240), (-114.575348, 51.091195, 1225),
    (-114.648897, 51.11324, 1260), (-114.763364, 51.162324, 1370), (-114.958954, 51.128265, 1225),
    (-115.049702, 51.092399, 1290), (-115.06648, 51.074034, 1300), (-115.088631, 51.066683, 1300),
    (-115.119716, 51.069663, 1305), (-115.144262, 51.054629, 1305), (-115.179556, 51.047718, 1310),
    (-115.198857, 51.05525, 1310), (-115.238557, 51.040827, 1315), (-115.273406, 51.039366, 1315),
    (-115.318045, 51.057819, 1320), (-115.344289, 51.090292, 1320),
]
MOUNTAIN_FRONT_LON = -115.03  # where the Bow Valley enters the mountains
EDGE_X, GAP_Z = -2268.0, -121.0  # the gap in downtown's west wall
CITY_HEIGHT = 1045.0  # downtown Calgary, game height 0
LENGTH = 25000.0  # metres of road in the game, gap to Canmore
LEAD_IN = 1500.0  # metres from the gap to where the real highway starts
VERTICAL = 0.5  # hills are kept at half height, so grades stay drivable
STEP = 20.0  # sample spacing along x

lon0, lat0 = ROUTE[0][0], ROUTE[0][1]
k_lon = 111320.0 * math.cos(math.radians(lat0))
pts = [((lon - lon0) * k_lon, -(lat - lat0) * 111320.0, h) for lon, lat, h in ROUTE]
real = sum(math.dist(a[:2], b[:2]) for a, b in zip(pts, pts[1:]))
scale = (LENGTH - LEAD_IN) / real
pts = [(EDGE_X - LEAD_IN + x * scale, GAP_Z + z * scale, h) for x, z, h in pts]
front_x = EDGE_X - LEAD_IN + (MOUNTAIN_FRONT_LON - lon0) * k_lon * scale

# Road centre and height as functions of x, every STEP metres westward from the gap
def at(x):
    if x >= pts[0][0]:  # lead-in: straight out of the gap, bending to meet the highway
        t = (EDGE_X - x) / (EDGE_X - pts[0][0])
        s = t * t * (3 - 2 * t)
        return GAP_Z + (pts[0][1] - GAP_Z) * s, (pts[0][2] - CITY_HEIGHT) * s
    for a, b in zip(pts, pts[1:]):
        if b[0] <= x <= a[0]:
            t = (a[0] - x) / (a[0] - b[0])
            return a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t - CITY_HEIGHT
    return pts[-1][1], pts[-1][2] - CITY_HEIGHT

xs = [EDGE_X - i * STEP for i in range(int((EDGE_X - pts[-1][0]) / STEP) + 1)]
raw = [at(x) for x in xs]
# Smooth the bends (about 300 m) and the climbs (about 600 m) so the road drives well
def blur(values, sigma_m):
    r = int(3 * sigma_m / STEP)
    w = [math.exp(-0.5 * (i * STEP / sigma_m) ** 2) for i in range(-r, r + 1)]
    out = []
    for i in range(len(values)):
        acc = tot = 0.0
        for j, wj in zip(range(i - r, i + r + 1), w):
            v = values[min(len(values) - 1, max(0, j))]
            acc += v * wj
            tot += wj
        out.append(acc / tot)
    return out
z = blur([r[0] for r in raw], 300)
y = blur([r[1] * VERTICAL for r in raw], 600)
z[0], y[0] = GAP_Z, 0.0
y = [v * min(1.0, i * STEP / 400) for i, v in enumerate(y)]  # level where it leaves town
s = [0.0]
for i in range(1, len(xs)):
    s.append(s[-1] + math.hypot(STEP, z[i] - z[i - 1]))
grade = max(abs(y[i] - y[i - 1]) / (s[i] - s[i - 1]) for i in range(1, len(xs)))

out = {
    "source": "Mapbox Directions, Calgary to Canmore (104.6 km); heights approximate",
    "edgeX": EDGE_X, "step": STEP, "frontX": round(front_x, 1),
    "z": [round(v, 1) for v in z], "y": [round(v, 2) for v in y], "s": [round(v, 1) for v in s],
}
path = os.path.join(os.path.dirname(__file__), "..", "..", "src", "game", "canmoreRoute.json")
json.dump(out, open(path, "w"), separators=(",", ":"))
print(f"{len(xs)} samples, road {s[-1]/1000:.1f} km, x {xs[0]:.0f} to {xs[-1]:.0f}, z {min(z):.0f} to {max(z):.0f},"
      f" height {min(y):.0f} to {max(y):.0f} m, steepest {grade*100:.1f}%, mountain front at x {front_x:.0f}, scale 1:{1/scale:.2f}")
