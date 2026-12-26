import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rockiesAt } from './rockies';
import { pbr, texture } from './downtownWorld';
import type { CityVendorSpot } from './downtown';
import type { CityStop } from './cityJobs';
import rawRoute from './canmoreRoute.json?raw';

/**
 * Highway 1 west from downtown Calgary to Canmore, shrunk to about 24 km (1 : 3.7, hills at half height).
 * Bow Trail leaves through a gap in the west wall, crosses the prairie and the foothills, then runs up the
 * Bow Valley between the peaks to a small town site at the end. The route is the real one (Mapbox Directions);
 * the land is drawn from the same height map and textures as the backdrop range.
 * Only the player goes out here; traffic and police stay in the city.
 */
const TILE = 760; // one mountain from the height map
const ROAD = 7; // half the road's width
const WIDE = 2800; // how far either side of the road you can drive: up to the ridge tops
const BAND = 3200; // how far either side of the road the land is drawn
const BLOCK = 2000; // far land is drawn in blocks this big, near land in quarters of quarters
const SUB = BLOCK / 4;
const VIEW = 7200;
export const PASS_GAP = 13; // half the opening in the wall

const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// ---- The route: road centre z and height every 20 m west of the wall ----
const ROUTE = JSON.parse(rawRoute) as { edgeX: number; step: number; frontX: number; z: number[]; y: number[]; s: number[] };
const LAST = ROUTE.z.length - 1;
const SLOPE = ROUTE.z.map((_, i) => {
  const [a, b] = [Math.max(0, i - 1), Math.min(LAST, i + 1)];
  return (ROUTE.z[b] - ROUTE.z[a]) / ((b - a) * ROUTE.step); // z per metre west
});
/** Length of the road in metres, wall to town. */
export const ROAD_LENGTH = ROUTE.s[LAST];

interface RoadPoint {
  x: number;
  z: number;
  y: number;
  /** z gained per metre west */
  m: number;
}
function routeFor(edgeX: number, gapZ: number) {
  const shift = gapZ - ROUTE.z[0];
  const endX = edgeX - LAST * ROUTE.step;
  const at: RoadPoint = { x: 0, z: 0, y: 0, m: 0 };
  const byIndex = (f: number): RoadPoint => {
    f = Math.max(0, Math.min(LAST, f));
    const i = Math.min(LAST - 1, Math.floor(f));
    const t = f - i;
    at.x = edgeX - f * ROUTE.step;
    at.z = ROUTE.z[i] + (ROUTE.z[i + 1] - ROUTE.z[i]) * t + shift;
    at.y = ROUTE.y[i] + (ROUTE.y[i + 1] - ROUTE.y[i]) * t;
    at.m = SLOPE[i] + (SLOPE[i + 1] - SLOPE[i]) * t;
    return at;
  };
  /** The road where it crosses x (its end, past the end). */
  const atX = (x: number) => byIndex((edgeX - x) / ROUTE.step);
  /** A point s metres along the road and `off` metres to the left of it, heading west; past the end it carries on straight. */
  const along = (s: number, off = 0): RoadPoint & { face: number } => {
    let lo = 0;
    let hi = LAST;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (ROUTE.s[mid] <= s) lo = mid;
      else hi = mid;
    }
    const f = Math.min(LAST, lo + Math.max(0, s - ROUTE.s[lo]) / (ROUTE.s[hi] - ROUTE.s[lo] || 1));
    const p = { ...byIndex(f) };
    const n = Math.hypot(1, p.m);
    const [tx, tz] = [-1 / n, p.m / n]; // heading
    const extra = Math.max(0, s - ROAD_LENGTH);
    const [x, z] = [p.x + tx * extra + tz * off, p.z + tz * extra - tx * off];
    return { ...p, x, z, face: Math.atan2(tx, tz) };
  };
  const end = along(ROAD_LENGTH);
  const endZ = end.z;
  /** Distance from the road; past its end, from the end. */
  const side = (x: number, z: number) => {
    const a = atX(x);
    const d = Math.abs(z - a.z) / Math.hypot(1, a.m);
    return x < endX ? Math.hypot(d, endX - x) : d;
  };
  return { atX, along, side, endX, endZ, frontX: ROUTE.frontX + (edgeX - ROUTE.edgeX) };
}

export interface MountainPass {
  group: THREE.Group;
  /** Height of the ground; 0 in town. */
  groundAt(x: number, z: number): number;
  /** Whether a backdrop mountain at (x, z) with radius r would stand on the land drawn here. */
  overlaps(x: number, z: number, r: number): boolean;
  /** The nearest point within the drivable corridor. */
  clamp(x: number, z: number, r: number): [number, number];
  /** Loads the land around the player, a little each frame. */
  update(x: number, z: number): void;
  /** The made-up side roads: name, length and how far each climbs. */
  sideRoads: Array<{ name: string; length: number; climb: number }>;
  /** Where the town garage stands, and the point in front of it. */
  garage: CityVendorSpot;
}

/** Close-up ground layers, tiled every few metres, laid over the mountain-scale textures so the ground isn't smeared near the player. */
export interface GroundLayers {
  /** Flat ground: meadow. */
  grass: THREE.Texture;
  /** Steep or high ground: stony scree. */
  scree: THREE.Texture;
  /** Fine bumps, as a tangent-space normal map. */
  bumps?: THREE.Texture;
}

const repeat = (t: THREE.Texture) => {
  const c = t.clone();
  c.wrapS = c.wrapT = THREE.RepeatWrapping;
  c.needsUpdate = true;
  return c;
};

// ---- Made-up side roads off the highway: control points in metres along it, and metres to its left ----
const SIDE = 4; // half the width of a side road
const SIDE_BAND = 11; // how far from a side road's centre you can drive
const SIDE_ROADS: Array<{ name: string; loop: boolean; points: Array<[number, number]> }> = [
  // A gravel loop out into the foothills and back
  { name: 'foothills', loop: true, points: [[3200, -7.5], [3500, -260], [4400, -760], [5800, -980], [7100, -720], [7750, -260], [8000, -7.5]] },
  // A logging road into the forest, ending in a clearing
  { name: 'logging', loop: false, points: [[14200, 7.5], [14420, 240], [14150, 600], [14650, 980], [15250, 1180]] },
  // Switchbacks up the valley wall to a lookout
  { name: 'lookout', loop: false, points: [[19800, -7.5], [19860, -140], [19450, -250], [20150, -370], [19450, -490], [20100, -610], [19800, -700]] },
];

/** Each side road as points every 6 m along a smooth curve through its control points. */
function sideRoadPaths(route: ReturnType<typeof routeFor>) {
  return SIDE_ROADS.map((road) => {
    const c = road.points.map(([s, off]) => route.along(s, off)).map((p) => [p.x, p.z] as [number, number]);
    // Catmull-Rom through the control points, finely, then even 6 m steps
    const fine: Array<[number, number]> = [];
    for (let i = 0; i < c.length - 1; i++) {
      const [p0, p1, p2, p3] = [c[Math.max(0, i - 1)], c[i], c[i + 1], c[Math.min(c.length - 1, i + 2)]];
      for (let k = 0; k < 40; k++) {
        const t = k / 40;
        const [t2, t3] = [t * t, t * t * t];
        const f = (a: number, b: number, d: number, e: number) => 0.5 * (2 * b + (-a + d) * t + (2 * a - 5 * b + 4 * d - e) * t2 + (-a + 3 * b - 3 * d + e) * t3);
        fine.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    fine.push(c[c.length - 1]);
    const pts: Array<[number, number]> = [fine[0]];
    let carry = 0;
    for (let i = 1; i < fine.length; i++) {
      const [a, b] = [fine[i - 1], fine[i]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let u = 6 - carry;
      while (u <= l) {
        pts.push([a[0] + ((b[0] - a[0]) * u) / l, a[1] + ((b[1] - a[1]) * u) / l]);
        u += 6;
      }
      carry = l - (u - 6);
    }
    // End on the last control point, without a sliver of a step before it
    const last = c[c.length - 1];
    if (Math.hypot(last[0] - pts[pts.length - 1][0], last[1] - pts[pts.length - 1][1]) < 3) pts.pop();
    pts.push(last);
    return { ...road, pts };
  });
}

/** A vendor at s metres along the road, `off` metres to its left, facing the road. */
function spot(route: ReturnType<typeof routeFor>, kind: CityVendorSpot['kind'], s: number, off: number, extra: Partial<CityVendorSpot> = {}): CityVendorSpot {
  const at = route.along(s, off);
  const stop = route.along(s, Math.sign(off) * 11);
  return { kind, x: at.x, z: at.z, stop: [stop.x, stop.z], face: Math.atan2(stop.x - at.x, stop.z - at.z), ...extra };
}

/** The vendors along the highway and in the town at its end. All names are made up. */
export function mountainVendorSpots(edgeX: number, gapZ: number): CityVendorSpot[] {
  const route = routeFor(edgeX, gapZ);
  const L = ROAD_LENGTH;
  const jerky = spot(route, 'food', 6000, 24, { name: 'Chinook Jerky Stand', pitch: 'Smoked low and slow at the top of the first hill.' });
  const griddle = spot(route, 'food', 12500, -32, { name: 'Summit Griddle', pitch: 'Highest grill on the highway. Pancakes all day.', look: 'diner' });
  const shaft = spot(route, 'market', 15600, 28, { name: 'Down the Shaft', pitch: 'Old mine, new owners. Cash only.', look: 'underground' });
  const peaks = spot(route, 'food', L + 30, 46, { name: 'Three Peaks Diner', pitch: 'Bottomless coffee for the drive back.', look: 'diner' });
  const cellar = spot(route, 'market', L + 10, -44, { name: 'The Root Cellar', pitch: 'Knock twice. Leave your phone in the car.', look: 'underground' });
  const drop = (v: CityVendorSpot, done: string): CityStop => ({ label: `Deliver to ${v.name}`, x: v.stop[0], z: v.stop[1], done });
  const checkpoint = (s: number, i: number): CityStop => {
    const p = route.along(s);
    return { label: i < 4 ? `Checkpoint ${i + 1} of 5` : 'Finish at the summit', x: p.x, z: p.z, done: i < 4 ? `Checkpoint ${i + 1} of 5` : 'Summit!', rolling: true };
  };
  return [
    spot(route, 'parcel', 180, 30, {
      name: 'Pass Freight',
      pitch: 'Four drops up the highway, last one in the mountains.',
      offer: { title: 'Haul freight to the mountains', about: 'Four drops along the highway, the last in the town at the end. About 24 km.' },
      course: [drop(jerky, 'Jerky stand stocked'), drop(griddle, 'Griddle restocked'), drop(shaft, 'Left at the shaft'), drop(peaks, 'Freight delivered')],
      courseTitle: 'Mountain freight',
      courseRate: [200, 0.06, 20],
    }),
    spot(route, 'race', 700, -22, {
      name: 'Summit Sprint',
      pitch: 'Wall to the summit, 12 km uphill. Five checkpoints.',
      offer: { title: 'Race to the summit', about: 'Five checkpoints up the highway to its highest point. No need to stop.' },
      course: [2500, 5000, 7500, 10000, 12400].map(checkpoint),
      courseTitle: 'Summit Sprint',
      courseRate: [300, 0.05, 26],
    }),
    (() => {
      const climb = sideRoadPaths(route).find((r) => r.name === 'lookout')!.pts;
      return spot(route, 'race', 19740, -22, {
        name: 'Lookout Hill Climb',
        pitch: 'Up the switchbacks to the lookout. Hairpins all the way.',
        offer: { title: 'Run the hill climb', about: 'Five checkpoints up the switchback road to the lookout. No need to stop.' },
        course: [0.2, 0.4, 0.6, 0.8, 1].map((f, i) => {
          const [x, z] = climb[Math.round(f * (climb.length - 1))];
          return { label: i < 4 ? `Checkpoint ${i + 1} of 5` : 'Finish at the lookout', x, z, done: i < 4 ? `Checkpoint ${i + 1} of 5` : 'Top of the climb!', rolling: true };
        }),
        courseTitle: 'Lookout Hill Climb',
        courseRate: [300, 0.08, 12],
      });
    })(),
    jerky,
    griddle,
    shaft,
    peaks,
    cellar,
  ];
}

export function createMountainPass(edgeX: number, gapZ: number, layers: GroundLayers): MountainPass {
  const route = routeFor(edgeX, gapZ);
  const { atX, endX, endZ, frontX } = route;

  const natural = (x: number, z: number): number => {
    if (x >= edgeX) return 0;
    const a = atX(x);
    const yr = a.y;
    let side = Math.abs(z - a.z) / Math.hypot(1, a.m);
    if (x < endX) side = Math.hypot(side, endX - x);
    const d = edgeX - x;
    const keep = smooth(ROAD + 14, 230, side) * smooth(0, 260, d) * smooth(150, 420, Math.hypot(x - endX, z - endZ)); // flat on the road, by the wall and in town
    if (keep === 0) return yr;
    const rockies = smooth(frontX + 4500, frontX - 1500, x); // 0 on the prairie, 1 in the mountains
    const hills = (12 + 46 * smooth(800, 9000, d)) * (0.2 + 0.8 * rockiesAt(x / 2900, z / 2900) + 0.25 * Math.sin(x / 83) * Math.sin(z / 97));
    const peaks = rockiesAt((x - edgeX) / TILE, (z - gapZ) / TILE) * 640 * rockies * smooth(170, 950, side);
    // A ridge along the far edge, so the land is closed in
    const ridge = (170 + 560 * rockies) * smooth(BAND - 1500, BAND - 250, side);
    return yr + keep * (hills * (1 - 0.5 * rockies) + peaks + ridge);
  };

  // ---- Side roads: heights follow the land, smoothed and kept under 11%, joining the highway level ----
  const segs: number[] = []; // ax, az, ay, bx, bz, by for every 6 m piece
  const roads = sideRoadPaths(route).map((road) => {
    const n = road.pts.length;
    let h = road.pts.map(([x, z]) => natural(x, z));
    h = h.map((_, i) => {
      let [sum, w] = [0, 0];
      for (let j = Math.max(0, i - 12); j <= Math.min(n - 1, i + 12); j++) [sum, w] = [sum + h[j], w + 1];
      return sum / w;
    });
    const join = (i: number) => atX(road.pts[i][0]).y;
    for (let i = 0; i < Math.min(n, 12); i++) h[i] = join(0) + (h[i] - join(0)) * smooth(0, 11, i);
    if (road.loop) for (let i = n - 12; i < n; i++) h[i] = join(n - 1) + (h[i] - join(n - 1)) * smooth(n - 1, n - 12, i);
    const G = 0.11 * 6;
    for (let i = 1; i < n; i++) h[i] = Math.max(h[i - 1] - G, Math.min(h[i - 1] + G, h[i]));
    if (road.loop) for (let i = n - 2; i >= 0; i--) h[i] = Math.max(h[i + 1] - G, Math.min(h[i + 1] + G, h[i]));
    for (let i = 1; i < n; i++) segs.push(road.pts[i - 1][0], road.pts[i - 1][1], h[i - 1], road.pts[i][0], road.pts[i][1], h[i]);
    return { ...road, h };
  });
  const CELL = 64;
  const cellKey = (ix: number, iz: number) => (ix + 50000) * 100000 + iz + 50000;
  const cells = new Map<number, number[]>();
  for (let k = 0; k < segs.length; k += 6) {
    const [x0, x1] = [Math.min(segs[k], segs[k + 3]) - 60, Math.max(segs[k], segs[k + 3]) + 60];
    const [z0, z1] = [Math.min(segs[k + 1], segs[k + 4]) - 60, Math.max(segs[k + 1], segs[k + 4]) + 60];
    for (let ix = Math.floor(x0 / CELL); ix <= Math.floor(x1 / CELL); ix++)
      for (let iz = Math.floor(z0 / CELL); iz <= Math.floor(z1 / CELL); iz++) {
        const list = cells.get(cellKey(ix, iz));
        if (list) list.push(k);
        else cells.set(cellKey(ix, iz), [k]);
      }
  }
  const near = { d: 0, y: 0, x: 0, z: 0 };
  /** The nearest point on a side road, if one is within 60 m. */
  const nearSide = (x: number, z: number): typeof near | null => {
    const list = cells.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (!list) return null;
    near.d = Infinity;
    for (const k of list) {
      const [ax, az, dx, dz] = [segs[k], segs[k + 1], segs[k + 3] - segs[k], segs[k + 4] - segs[k + 1]];
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      const [px, pz] = [ax + dx * t, az + dz * t];
      const d = Math.hypot(x - px, z - pz);
      if (d < near.d) [near.d, near.x, near.z, near.y] = [d, px, pz, segs[k + 2] + (segs[k + 5] - segs[k + 2]) * t];
    }
    return near.d < 60 ? near : null;
  };
  const groundAt = (x: number, z: number): number => {
    const h = natural(x, z);
    const n = nearSide(x, z);
    return n ? h + (n.y - h) * (1 - smooth(SIDE + 3, SIDE + 45, n.d)) : h;
  };

  const group = new THREE.Group();
  group.name = 'mountain-pass';

  // ---- Ground material: three layers of texture ----
  const look = pbr('rockies', 1, { vertexColors: false, normalScale: new THREE.Vector2(0.75, 0.75), metalness: 0 });
  const rock = look.map!;
  look.map = texture('foothills', 'color', 1);
  // Three layers: the mountain-scale paint, then close-up meadow or scree in its colours, then fine bumps on its normals
  const [grass, scree] = [repeat(layers.grass), repeat(layers.scree)];
  const bumps = layers.bumps ? repeat(layers.bumps) : null;
  look.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { snowMap: { value: rock }, grassMap: { value: grass }, screeMap: { value: scree }, bumpDetail: { value: bumps } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float snow;\nattribute float rocky;\nattribute vec2 fine;\nvarying float vSnow;\nvarying float vRocky;\nvarying vec2 vFine;\nvarying vec3 vUp;\nvarying float vHeight;')
      // The land is built in world coordinates, so its own normal and height are the world's
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSnow = snow;\nvRocky = rocky;\nvFine = fine;\nvUp = normal;\nvHeight = position.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform sampler2D snowMap;
uniform sampler2D grassMap;
uniform sampler2D screeMap;
${bumps ? 'uniform sampler2D bumpDetail;' : ''}
varying float vSnow;
varying float vRocky;
varying vec2 vFine;
varying vec3 vUp;
varying float vHeight;
// A texture laid on from above stretches into streaks on steep faces, so every layer is laid on
// three ways, from above and from the two sides (across x, and across z, against height),
// and blended by the slope at every angle above flat
vec3 sideWeights() {
  vec3 w = pow(abs(normalize(vUp)), vec3(4.0));
  return w / (w.x + w.y + w.z);
}
vec4 laid(sampler2D t, vec2 top, float up, vec3 w) {
  vec4 c = texture2D(t, top);
  // Flat ground (under about 5 degrees) needs only the view from above: the sides would add under 0.01%
  if (w.y > 0.9999) return c;
  return c * w.y + texture2D(t, vec2(top.x, up)) * w.z + texture2D(t, vec2(top.y, up)) * w.x;
}`,
      )
      .replace(
        '#include <map_fragment>',
        `// 1. Mountain scale: green foothills, giving way to snowy rock up high and on steep faces
vec3 sides = sideWeights();
vec4 macro = mix(laid(map, vMapUv, vHeight / ${TILE}.0, sides), laid(snowMap, vMapUv, vHeight / ${TILE}.0, sides), max(vSnow, vRocky * 0.85));
// 2. Close up: meadow on the flat, scree on the steep, every 9 m
vec2 fineUv = vFine;
float stony = max(vRocky, vSnow);
vec3 fine = mix(laid(grassMap, fineUv, vHeight / 9.0, sides).rgb, laid(screeMap, fineUv * 0.7 + 0.37, vHeight / 9.0 * 0.7 + 0.37, sides).rgb, stony);
vec3 fineAverage = mix(texture2D(grassMap, fineUv, 9.0).rgb, texture2D(screeMap, fineUv * 0.7 + 0.37, 9.0).rgb, stony);
const vec3 LUMA = vec3(0.299, 0.587, 0.114);
float nearby = 1.0 - smoothstep(25.0, 240.0, length(vViewPosition));
// Its grain in the mountain's colours, and near the player some of its own colour too
vec3 grain = macro.rgb * clamp(dot(fine, LUMA) / max(dot(fineAverage, LUMA), 0.02), 0.55, 1.6);
diffuseColor.rgb *= mix(macro.rgb, mix(grain, fine * dot(macro.rgb, LUMA) / max(dot(fineAverage, LUMA), 0.02), 0.35), nearby);
diffuseColor.a *= macro.a;`,
      );
    // 3. The mountain's normals, laid on the same way, with fine bumps blended in
    // The chunk is filled in after this hook, so put in our own copy of it, changed
    const LINE = 'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;';
    if (!THREE.ShaderChunk.normal_fragment_maps.includes(LINE)) return;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      THREE.ShaderChunk.normal_fragment_maps.replace(
        LINE,
        `vec3 mapN = laid( normalMap, vNormalMapUv, vHeight / ${TILE}.0, sides ).xyz * 2.0 - 1.0;` +
          (bumps
            ? `
vec3 fineN = laid( bumpDetail, vFine * 1.5, vHeight / 6.0, sides ).xyz * 2.0 - 1.0;
mapN = normalize( vec3( mapN.xy + fineN.xy * ( 0.3 + 0.7 * nearby ), mapN.z * fineN.z ) );`
            : ''),
      ),
    );
  };
  look.customProgramCacheKey = () => 'mountain-pass-sides';

  /** One square of land: heights on a grid with a border for smooth normals, and skirts hanging from its edges to hide cracks. */
  const patch = (x0: number, z0: number, size: number, n: number): THREE.Mesh => {
    const cell = size / n;
    const w = n + 3;
    const h = new Float32Array(w * w);
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) h[j * w + i] = groundAt(x0 + (i - 1) * cell, z0 + (j - 1) * cell);
    const rows = n + 1;
    const count = rows * rows + 4 * rows;
    const pos = new Float32Array(count * 3);
    const nor = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    const fine = new Float32Array(count * 2);
    const snow = new Float32Array(count);
    const rocky = new Float32Array(count);
    // Fine texture coordinates start on a whole number of tiles, so they line up between squares and stay small
    const [ox, oz] = [Math.floor(x0 / 18) * 18, Math.floor(z0 / 18) * 18];
    // Near the road, coarse squares are kept down to the road's height so they never cover it
    const level = ROAD + 14 + cell * 1.5;
    const put = (k: number, x: number, y: number, z: number, nx: number, ny: number, nz: number, yr: number) => {
      pos.set([x, y + 0.03, z], k * 3);
      nor.set([nx, ny, nz], k * 3);
      uv.set([(x - edgeX) / TILE, -(z - gapZ) / TILE], k * 2);
      fine.set([(x - ox) / 9, -(z - oz) / 9], k * 2);
      snow[k] = smooth(330, 560, y - yr);
      rocky[k] = smooth(0.14, 0.42, 1 - ny);
    };
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < rows; i++) {
        const [x, z] = [x0 + i * cell, z0 + j * cell];
        const c = (j + 1) * w + i + 1;
        const gx = (h[c + 1] - h[c - 1]) / (2 * cell);
        const gz = (h[c + w] - h[c - w]) / (2 * cell);
        const l = Math.hypot(gx, 1, gz);
        const yr = atX(x).y;
        let y = route.side(x, z) < level ? Math.min(h[c], yr) : h[c];
        const sr = nearSide(x, z);
        if (sr && sr.d < SIDE + 3 + cell * 1.5) y = Math.min(y, sr.y);
        put(j * rows + i, x, y, z, -gx / l, 1 / l, -gz / l, yr);
      }
    const index: number[] = [];
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const a = j * rows + i;
        index.push(a, a + rows, a + 1, a + 1, a + rows, a + rows + 1); // wound to face up
      }
    // Skirts: each edge again, hanging below, drawn from both sides
    const drop = Math.max(8, cell * 1.2);
    const edges = [(t: number) => t, (t: number) => n * rows + t, (t: number) => t * rows, (t: number) => t * rows + n];
    edges.forEach((edge, e) => {
      const base = rows * rows + e * rows;
      for (let t = 0; t < rows; t++) {
        const k = edge(t);
        put(base + t, pos[k * 3], pos[k * 3 + 1] - 0.03 - drop, pos[k * 3 + 2], nor[k * 3], nor[k * 3 + 1], nor[k * 3 + 2], 0);
        snow[base + t] = snow[k];
        rocky[base + t] = rocky[k];
        if (t) index.push(edge(t - 1), base + t - 1, edge(t), edge(t), base + t - 1, base + t, edge(t - 1), edge(t), base + t - 1, edge(t), base + t, base + t - 1);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('fine', new THREE.BufferAttribute(fine, 2));
    g.setAttribute('snow', new THREE.BufferAttribute(snow, 1));
    g.setAttribute('rocky', new THREE.BufferAttribute(rocky, 1));
    g.setIndex(index);
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, look);
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.visible = false;
    return mesh;
  };

  // ---- Which blocks of land there are: every block within reach of the road ----
  interface Square {
    x0: number;
    z0: number;
    key: string;
  }
  const blocks: Array<Square & { subs: Square[] }> = [];
  const westX = endX - 1600;
  for (let x0 = edgeX - BLOCK; x0 + BLOCK > westX; x0 -= BLOCK) {
    let [lo, hi] = [Infinity, -Infinity];
    for (let x = x0; x <= x0 + BLOCK; x += ROUTE.step) {
      const a = atX(x);
      const reach = BAND * Math.hypot(1, a.m);
      [lo, hi] = [Math.min(lo, a.z - reach), Math.max(hi, a.z + reach)];
    }
    for (let z0 = Math.floor(lo / BLOCK) * BLOCK; z0 < hi; z0 += BLOCK) {
      const subs: Square[] = [];
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) subs.push({ x0: x0 + i * SUB, z0: z0 + j * SUB, key: `${x0 + i * SUB},${z0 + j * SUB}` });
      blocks.push({ x0, z0, key: `${x0},${z0}`, subs });
    }
  }
  const gap = (sq: Square, size: number, x: number, z: number) =>
    Math.hypot(Math.max(sq.x0 - x, 0, x - sq.x0 - size), Math.max(sq.z0 - z, 0, z - sq.z0 - size));
  const land = new Map<string, { mesh: THREE.Mesh; used: number }>();
  let frame = 0;

  // ---- Spruce, a few thousand, in a cluster per block so far ones can be hidden ----
  const tree = mergeGeometries([
    new THREE.CylinderGeometry(0.22, 0.3, 1.6, 5, 1, true).translate(0, 0.8, 0),
    new THREE.ConeGeometry(2.1, 4.6, 6, 1, true).translate(0, 3.4, 0),
    new THREE.ConeGeometry(1.5, 3.6, 6, 1, true).translate(0, 5.8, 0),
  ]);
  const shade = new Float32Array(tree.attributes.position.count * 3);
  for (let i = 0; i < tree.attributes.position.count; i++) {
    const y = tree.attributes.position.getY(i);
    const c = y < 1.6 ? [0.29, 0.21, 0.15] : [0.1 + y * 0.008, 0.22 + y * 0.012, 0.13 + y * 0.004];
    shade.set(c, i * 3);
  }
  tree.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  const needles = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide });
  const hash = (x: number, z: number) => {
    const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const forests = new Map<string, THREE.InstancedMesh>();
  const forest = (b: Square): THREE.InstancedMesh => {
    const spots: THREE.Matrix4[] = [];
    const q = new THREE.Quaternion();
    for (let x = b.x0 + 30; x < b.x0 + BLOCK; x += 55)
      for (let z = b.z0 + 30; z < b.z0 + BLOCK; z += 55) {
        const [tx, tz] = [x + (hash(x, z) - 0.5) * 50, z + (hash(z, x) - 0.5) * 50];
        if (tx >= edgeX - 40) continue;
        const side = route.side(tx, tz);
        if (side < 26 || side > 1100 || Math.hypot(tx - endX, tz - endZ) < 170 || (nearSide(tx, tz)?.d ?? 99) < 14) continue;
        const d = edgeX - tx;
        if (hash(tx * 0.7, tz * 1.3) > 0.08 + 0.42 * smooth(2500, 14000, d)) continue;
        const y = groundAt(tx, tz);
        const steep = Math.hypot(groundAt(tx + 3, tz) - y, groundAt(tx, tz + 3) - y) / 3;
        if (steep > 0.55 || y - atX(tx).y > 300) continue;
        const k = 0.7 + hash(tz, tx * 0.3) * 0.8;
        q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, hash(tx, 7) * 6.28);
        spots.push(new THREE.Matrix4().compose(new THREE.Vector3(tx, y - 0.3, tz), q, new THREE.Vector3(k, k * (0.9 + hash(7, tz) * 0.4), k)));
      }
    const mesh = new THREE.InstancedMesh(tree, needles, Math.max(1, spots.length));
    spots.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.count = spots.length;
    mesh.computeBoundingSphere();
    mesh.castShadow = false;
    group.add(mesh);
    return mesh;
  };

  const update = (px: number, pz: number) => {
    frame++;
    const first = frame === 1;
    const begin = performance.now();
    const ready = (k: string) => land.get(k)?.mesh;
    const build = (k: string, x0: number, z0: number, size: number, n: number) => {
      if (land.has(k) || (!first && performance.now() - begin > 5)) return;
      const mesh = patch(x0, z0, size, n);
      group.add(mesh);
      land.set(k, { mesh, used: frame });
    };
    const shown = new Set<THREE.Mesh>();
    const wanted: Array<[number, () => void]> = [];
    for (const b of blocks) {
      const far = gap(b, BLOCK, px, pz);
      const trees = forests.get(b.key);
      if (trees) trees.visible = far < 2600;
      else if (far < 2600) wanted.push([far, () => (first || performance.now() - begin < 5) && forests.set(b.key, forest(b))]);
      if (far > VIEW) continue;
      const coarse = `${b.key}:32`;
      if (far > 1900) {
        wanted.push([far, () => build(coarse, b.x0, b.z0, BLOCK, 32)]);
        const m = ready(coarse);
        if (m) shown.add(m);
        continue;
      }
      // Near: sixteen squares, finer the closer they are; until they are all ready, the coarse block stands in
      const subs = b.subs.map((s) => {
        const d = gap(s, SUB, px, pz);
        const n = d < 700 ? 48 : d < 1900 ? 20 : 8;
        const k = `${s.key}:${n}`;
        wanted.push([d, () => build(k, s.x0, s.z0, SUB, n)]);
        return ready(k) ?? ready(`${s.key}:48`) ?? ready(`${s.key}:20`) ?? ready(`${s.key}:8`);
      });
      if (subs.every(Boolean)) for (const m of subs) shown.add(m!);
      else {
        wanted.push([far, () => build(coarse, b.x0, b.z0, BLOCK, 32)]);
        const m = ready(coarse);
        if (m) shown.add(m);
      }
    }
    wanted.sort((a, b) => a[0] - b[0]);
    for (const [, make] of wanted) make();
    if (first) return update(px, pz);
    for (const [k, v] of land) {
      v.mesh.visible = shown.has(v.mesh);
      if (v.mesh.visible) v.used = frame;
      else if (land.size > 260 && frame - v.used > 120) {
        group.remove(v.mesh);
        v.mesh.geometry.dispose();
        land.delete(k);
      }
    }
  };

  // ---- The road, with a dashed centre line, in pieces so far ones are culled ----
  const asphalt = pbr('highway', 1, { vertexColors: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const paint = new THREE.MeshStandardMaterial({ color: 0xe8c547, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  const PIECE = 1200;
  for (let s0 = -10; s0 < ROAD_LENGTH; s0 += PIECE) {
    const strip: number[] = [];
    const uvs: number[] = [];
    const index: number[] = [];
    const dash: number[] = [];
    const dashIndex: number[] = [];
    let k = 0;
    for (let s = s0; s <= Math.min(ROAD_LENGTH, s0 + PIECE) + 0.01; s += 8, k++) {
      const p = route.along(Math.max(0, s));
      const x = s < 0 ? edgeX - s : p.x;
      const n = Math.hypot(1, p.m);
      const [lx, lz] = [p.m / n, 1 / n];
      for (const sign of [1, -1]) {
        const [vx, vz] = [x + lx * ROAD * sign, p.z + lz * ROAD * sign];
        strip.push(vx, groundAt(vx, vz) + 0.1, vz);
      }
      uvs.push(0, s / 14, 1, s / 14);
      if (k) index.push(2 * k - 2, 2 * k - 1, 2 * k, 2 * k - 1, 2 * k + 1, 2 * k); // wound to face up
    }
    // Six metres of paint, six of gap
    for (let s = Math.max(12, Math.ceil(s0 / 12) * 12); s + 6 <= Math.min(ROAD_LENGTH, s0 + PIECE); s += 12) {
      const b = dash.length / 3;
      for (const t of [s, s + 6]) {
        const q = route.along(t);
        const n = Math.hypot(1, q.m);
        const [lx, lz] = [(q.m / n) * 0.11, (1 / n) * 0.11];
        dash.push(q.x + lx, q.y + 0.13, q.z + lz, q.x - lx, q.y + 0.13, q.z - lz);
      }
      dashIndex.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
    const road = new THREE.BufferGeometry();
    road.setAttribute('position', new THREE.Float32BufferAttribute(strip, 3));
    road.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    road.setIndex(index);
    road.computeVertexNormals();
    const piece = new THREE.Mesh(road, asphalt);
    piece.receiveShadow = true;
    const lines = new THREE.BufferGeometry();
    lines.setAttribute('position', new THREE.Float32BufferAttribute(dash, 3));
    lines.setIndex(dashIndex);
    lines.computeVertexNormals();
    group.add(piece, new THREE.Mesh(lines, paint));
  }

  // Side roads: gravel with grassy edges and tyre ruts, no centre line
  const gravel = pbr('gravel-road', 1, { vertexColors: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  for (const road of roads) {
    const strip: number[] = [];
    const uvs: number[] = [];
    const index: number[] = [];
    road.pts.forEach(([x, z], k) => {
      const [a, b] = [road.pts[Math.max(0, k - 1)], road.pts[Math.min(road.pts.length - 1, k + 1)]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [lx, lz] = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; // left of the heading
      for (const sign of [1, -1]) {
        const [vx, vz] = [x + lx * SIDE * sign, z + lz * SIDE * sign];
        strip.push(vx, groundAt(vx, vz) + 0.1, vz);
      }
      uvs.push(0, (k * 6) / 16, 1, (k * 6) / 16);
      if (k) index.push(2 * k - 2, 2 * k - 1, 2 * k, 2 * k - 1, 2 * k + 1, 2 * k);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(strip, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, gravel);
    mesh.receiveShadow = true;
    mesh.name = `side-road-${road.name}`;
    group.add(mesh);
  }

  // The town garage stands where the road ends, its door facing back down the road
  const [bay, door] = [route.along(ROAD_LENGTH + 75), route.along(ROAD_LENGTH + 66)];
  return {
    group,
    groundAt,
    overlaps: (x, z, r) => x - r < edgeX && x + r > westX && route.side(Math.min(x, edgeX), z) < BAND + r,
    clamp: (x, z, r) => {
      const cx = Math.max(endX - 300 + r, x);
      const a = atX(cx);
      const reach = (WIDE - r) * Math.hypot(1, a.m);
      const inCorridor: [number, number] = [cx, Math.max(a.z - reach, Math.min(a.z + reach, z))];
      if (inCorridor[0] === x && inCorridor[1] === z) return inCorridor;
      // Out on a side road you can go as far as it goes, and a little either side of it
      const n = nearSide(x, z);
      if (!n) return inCorridor;
      if (n.d <= SIDE_BAND - r) return [x, z];
      const k = (SIDE_BAND - r) / n.d;
      const onRoad: [number, number] = [n.x + (x - n.x) * k, n.z + (z - n.z) * k];
      return Math.hypot(onRoad[0] - x, onRoad[1] - z) < Math.hypot(inCorridor[0] - x, inCorridor[1] - z) ? onRoad : inCorridor;
    },
    sideRoads: roads.map((r) => ({ name: r.name, length: (r.pts.length - 1) * 6, climb: Math.max(...r.h) - r.h[0] })),
    update,
    garage: { kind: 'garage', x: bay.x, z: bay.z, stop: [door.x, door.z], face: bay.face + Math.PI },
  };
}
