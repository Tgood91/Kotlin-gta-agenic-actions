import * as THREE from 'three';
import { Baked, Finish, Kit, Pair, Surface } from './gear';

/** A car described by its side view in metres: x runs from the nose to the tail, y up from the road. */
export interface CarShape {
  length: number;
  width: number;
  height: number;
  /** Ground to the sill. */
  clearance: number;
  axles: number[];
  wheel: number;
  tyre?: number;
  /** Height of the leading edge of the bonnet. */
  hood: number;
  /** Bottom of the windscreen. */
  cowl: Pair;
  /** Where the flat part of the roof starts and ends. */
  roof: Pair;
  /** Bottom of the rear window. */
  deck: Pair;
  tail?: number;
  doors: 2 | 4;
  /** Roof width compared with the body. */
  top?: number;
  bed?: boolean;
  /** Metal sides behind the front doors, as on a van. */
  panelVan?: boolean;
  flares?: boolean;
  wing?: 'lip' | 'low' | 'tall' | 'gt' | 'roof';
  stripe?: Surface;
  hoodPanel?: Surface;
  roofPanel?: Surface;
  scoop?: boolean;
  slashes?: boolean;
  /** Colour of the doors when it differs from the paint. */
  doorPanel?: Surface;
  lamp?: 'slim' | 'tall' | 'swept' | 'bar';
  lights?: 'round' | 'block' | 'bar';
  rim?: Surface;
  spokes?: number;
  seat?: Surface;
  sport?: boolean;
  electric?: boolean;
}
/** `near` for cars seen up close, `far` for traffic. */
export type Detail = 'near' | 'far';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (t: number) => t * t * (3 - 2 * t);
type Point = [number, number, number];

/** A smooth sheet through fn(u, v). */
function sheet(fn: (u: number, v: number) => Point, us: number[], vs: number[], flip: boolean): THREE.BufferGeometry {
  const position: number[] = [];
  const index: number[] = [];
  for (const u of us) for (const v of vs) position.push(...fn(u, v));
  const n = vs.length;
  for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < n - 1; j++) {
    const [a, b, c, d] = [i * n + j, i * n + j + 1, (i + 1) * n + j, (i + 1) * n + j + 1];
    index.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
const steps = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

/** The painted shell and everything fixed to it. The front of the car is at z = -length / 2. */
export function carBody(k: Kit, c: CarShape, detail: Detail): void {
  const near = detail === 'near';
  const [L, half, R] = [c.length, c.width / 2, c.wheel * 1.14];
  const tail = c.tail ?? c.deck[1] - 0.03;
  const Z = (x: number) => x - L / 2;

  const topY = (x: number): number => {
    const round = 0.07 * (clamp(1 - x / 0.12) ** 2) + 0.05 * (clamp(1 - (L - x) / 0.1) ** 2);
    if (x < c.cowl[0]) return lerp(c.hood, c.cowl[1], 1 - (1 - x / c.cowl[0]) ** 1.5) - round;
    if (x < c.deck[0]) return lerp(c.cowl[1], c.deck[1], (x - c.cowl[0]) / (c.deck[0] - c.cowl[0])) - (c.bed ? 0 : round * 0.2);
    return lerp(c.deck[1], tail, (x - c.deck[0]) / Math.max(0.01, L - c.deck[0])) - (c.bed ? 0 : round);
  };
  const lowY = (x: number): number => {
    let y = c.clearance + 0.07 * clamp(1 - x / 0.7) + 0.1 * clamp(1 - (L - x) / 0.7);
    for (const a of c.axles) {
      const d = Math.abs(x - a);
      if (d < R) y = Math.max(y, c.wheel + Math.sqrt(R * R - d * d));
    }
    return Math.min(y, topY(x) - 0.06);
  };
  const boxy = c.bed || c.panelVan || c.height > 1.7;
  const plan = (x: number) => half * (1 - (boxy ? 0.1 : 0.24) * clamp(1 - x / 0.6) ** 2.2 - (boxy ? 0.04 : 0.14) * clamp(1 - (L - x) / 0.5) ** 2.2);
  const sideX = (x: number, y: number): number => {
    const h = clamp((y - c.clearance) / (topY(x) - c.clearance));
    let w = plan(x) * (h < 0.55 ? 1 - 0.16 * (0.55 - h) ** 2 : 1 - 0.3 * (h - 0.55) ** 2);
    if (h > 0.9) w -= 0.022 * ((h - 0.9) / 0.1) ** 2;
    // A crease along the doors and a lip round each wheel arch
    w += 0.012 * Math.exp(-(((h - 0.7) / 0.05) ** 2));
    for (const a of c.axles) {
      const out = Math.hypot(x - a, y - c.wheel) - R;
      if (out < 0.34) w += (c.flares ? 0.055 : 0.022) * ease(clamp(1 - Math.max(0, out) / 0.34));
    }
    return w;
  };
  const side = (s: number, lift = 0) => (x: number, v: number): Point => {
    const y = lerp(lowY(x), topY(x), v);
    return [s * (sideX(x, y) + lift), y, Z(x)];
  };
  const crown = boxy ? 0.02 : 0.045;
  // How far the middle of the nose and tail curves out
  const swell = [boxy ? 0.06 : 0.13, c.bed ? 0.01 : boxy ? 0.04 : 0.09];
  const lid = (s: number, lift = 0) => (x: number, t: number): Point => {
    const y = topY(x);
    const round = 1 - (1 - t) ** 2;
    return [s * sideX(x, y) * (1 - t), y + crown * round + lift, Z(x) + round * (swell[1] * clamp(1 - (L - x) / 0.3) - swell[0] * clamp(1 - x / 0.5))];
  };

  // Stations along the car, packed round the wheel arches
  const xs = new Set<number>([0, 0.03, 0.08, 0.14, 0.25, 0.4, 0.6, c.cowl[0], c.deck[0], L - 0.4, L - 0.2, L - 0.1, L - 0.04, L]);
  for (const a of c.axles) {
    const n = near ? 9 : 5;
    for (let i = 0; i <= n; i++) xs.add(a - R * Math.cos((i / n) * Math.PI));
    xs.add(a - R - 0.002).add(a + R + 0.002).add(a - R - 0.12).add(a + R + 0.12);
  }
  for (let x = 0.2; x < L; x += near ? 0.16 : 0.4) xs.add(x);
  const along = [...xs].filter((x) => x >= 0 && x <= L).sort((a, b) => a - b).filter((x, i, all) => !i || x - all[i - 1] > 0.0015);
  const between = (a: number, b: number) => [a, ...along.filter((x) => x > a + 0.004 && x < b - 0.004), b];
  const up = near ? [0, 0.15, 0.32, 0.5, 0.64, 0.7, 0.76, 0.88, 0.94, 1] : [0, 0.3, 0.62, 0.72, 0.9, 1];
  const over = near ? [0, 0.12, 0.35, 0.65, 1] : [0, 0.4, 1];

  const bedFrom = c.bed ? c.deck[0] + 0.1 : L;
  for (const s of [-1, 1]) {
    k.add('paint', sheet(side(s), along, up, s < 0));
    k.add('paint', sheet(lid(s), between(0, c.cowl[0]), over, s < 0));
    k.add('black', sheet(lid(s), between(c.cowl[0], c.deck[0]), [0, 1], s < 0));
    if (bedFrom - c.deck[0] > 0.02) k.add('paint', sheet(lid(s), between(c.deck[0], bedFrom), over, s < 0));
    // Inside of the wheel arches
    for (const a of c.axles) {
      const liner = new THREE.CylinderGeometry(R, R, 0.42, near ? 18 : 8, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2);
      const [index, normal] = [liner.index!, liner.attributes.normal];
      for (let i = 0; i < index.count; i += 3) {
        const t = index.getX(i);
        index.setX(i, index.getX(i + 1));
        index.setX(i + 1, t);
      }
      for (let i = 0; i < normal.count; i++) normal.setXYZ(i, -normal.getX(i), -normal.getY(i), -normal.getZ(i));
      k.add('well', liner.translate(s * (half - 0.27), c.wheel, Z(a)));
      // Close the arch off below the axle, and on its inner side
      const floor = c.clearance + 0.02;
      for (const e of [-1, 1]) k.box('well', half * 0.98, c.wheel - floor + 0.01, 0.012, (s * half) / 2, (c.wheel + floor) / 2, Z(a) + e * (R + 0.007));
      k.box('well', 0.012, c.wheel + R - floor, R * 2, s * (half - 0.49), (c.wheel + R + floor) / 2, Z(a));
    }
  }
  // Nose, tail and floor. `face` is the curved front (end 0) or back (end 1): u runs across from -1 to 1, v up from 0 to 1.
  const face = (end: number, lift = 0) => (u: number, v: number): Point => {
    const [x, y] = side(1)(end * L, clamp(v));
    const bumper = (c.bed && end ? 0 : 0.045) * ease(clamp(v / 0.1)) * (1 - ease(clamp((v - 0.42) / 0.14)));
    const out = swell[end] * (1 - u * u) + bumper * (1 - u ** 8) + lift;
    return [u * x, y + (v >= 1 ? crown * (1 - u * u) : 0), Z(end * L) + (end ? out : -out)];
  };
  const patch = (finish: Finish, end: number, u0: number, u1: number, v0: number, v1: number, lift: number, both = false) => {
    const nu = Math.max(1, Math.ceil((u1 - u0) * (near ? 9 : 3)));
    const nv = near ? Math.max(1, Math.ceil((v1 - v0) * 9)) : 1;
    k.add(finish, sheet(face(end, lift), steps(u0, u1, nu), steps(v0, v1, nv), end === 1));
    if (both) k.add(finish, sheet(face(end, lift), steps(-u1, -u0, nu), steps(v0, v1, nv), end === 1));
  };
  /** A short round fitting set into the front or back. */
  const disc = (finish: Finish, end: number, u: number, v: number, r: number, lift: number, sides = near ? 26 : 12) => {
    const [x, y, z] = face(end, lift)(u, v);
    k.tube(finish, r, r, z + (end ? -0.03 : 0.03), z, y, x, sides);
  };
  for (const end of [0, 1]) k.add('paint', sheet(face(end), near ? steps(-1, 1, 20) : steps(-1, 1, 8), near ? [0, 0.05, 0.1, 0.2, 0.3, 0.42, 0.47, 0.52, 0.56, 0.66, 0.8, 0.9, 0.95, 0.999, 1] : [0, 0.1, 0.42, 0.56, 0.8, 1], end === 1));
  k.box('black', c.width * 0.72, 0.05, L * 0.94, 0, c.clearance + 0.06, 0);

  if (c.bed) {
    const [from, to, rim] = [bedFrom, L - 0.03, c.deck[1]];
    const [m, l] = [Z((from + to) / 2), to - from];
    k.box('black', c.width * 0.86, 0.03, l, 0, rim - 0.4, m);
    for (const s of [-1, 1]) k.box('paint', 0.09, 0.42, l, s * (half * 0.93 - 0.05), rim - 0.2, m).box('black', 0.1, 0.02, l, s * (half * 0.93 - 0.05), rim + 0.015, m);
    k.box('paint', c.width * 0.88, 0.42, 0.06, 0, rim - 0.2, Z(to) - 0.02).box('paint', c.width * 0.88, 0.42, 0.05, 0, rim - 0.2, Z(from));
  }

  // ---- Cabin ----
  const [r0, r1] = c.roof;
  const [front, back] = [c.cowl[0] + 0.02, c.deck[0] - 0.02];
  const roofHalf = half * (c.top ?? (boxy ? 0.8 : 0.66));
  const roofY = (x: number): number => {
    const base = topY(x);
    if (x < r0) { const t = clamp((x - front) / (r0 - front)); return lerp(base, c.height - 0.025, t + 0.1 * Math.sin(t * Math.PI) * (1 - t)); }
    if (x > r1) { const t = clamp((back - x) / Math.max(0.01, back - r1)); return lerp(base, c.height - 0.03, t + 0.12 * Math.sin(t * Math.PI) * (1 - t)); }
    const t = (x - r0) / (r1 - r0);
    return c.height - 0.025 - 0.005 * t + 0.02 * Math.sin(t * Math.PI);
  };
  const baseX = (x: number) => sideX(x, topY(x)) - 0.045;
  const edgeX = (x: number) => lerp(baseX(x), roofHalf, clamp((roofY(x) - topY(x)) / (c.height - topY(x))));
  const pane = (s: number, lift = 0) => (x: number, t: number): Point => {
    const y = lerp(topY(x) - 0.01, roofY(x), t);
    return [s * (lerp(baseX(x), edgeX(x), t) + 0.02 * Math.sin(t * Math.PI) + lift), y, Z(x)];
  };
  const cap = (s: number, lift = 0) => (x: number, t: number): Point => [s * edgeX(x) * (1 - t), roofY(x) + 0.05 * (1 - (1 - t) ** 2) * clamp((roofY(x) - topY(x)) * 4) + lift, Z(x) + (x > r1 ? lift : x < r0 ? -lift : 0)];
  const n = near ? 7 : 3;
  const screen = steps(front, r0, n);
  const rear = steps(r1, back, n);
  const roof = steps(r0, r1, near ? 6 : 2);
  const tall = near ? [0, 0.33, 0.66, 1] : [0, 1];
  const pillar = c.doors === 4 || boxy ? lerp(r0, r1, 0.42) : lerp(r0, r1, 0.72);
  for (const s of [-1, 1]) {
    const flip = s < 0;
    k.add('glass', sheet(pane(s), [...screen, ...roof.slice(1), ...rear.slice(1)], tall, flip));
    k.add('glass', sheet(cap(s), screen, over, flip)).add('glass', sheet(cap(s), rear, over, flip));
    k.add(c.roofPanel ?? 'paint', sheet(cap(s, 0.004), steps(r0 - 0.03, r1 + 0.03, near ? 7 : 2), over, flip));
    // Pillars and window frames
    k.add('paint', sheet(cap(s, 0.005), screen, [0, 0.1], flip)).add('paint', sheet(cap(s, 0.005), rear, [0, 0.12], flip));
    const rail = (x: number, t: number): Point => pane(s, 0.005)(x, clamp(1 - (0.075 / Math.max(0.08, roofY(x) - topY(x))) * (1 - t)));
    k.add('paint', sheet(rail, [...screen, ...roof.slice(1), ...rear.slice(1)], [0, 1], flip));
    const post = (from: number, width: number, finish: 'paint' | 'black', lean = 0) =>
      k.add(finish, sheet((u, t) => pane(s, 0.006)(from + u * width + lean * t, t), [0, 1], tall, flip));
    post(pillar, 0.08, 'black');
    if (c.panelVan) k.add('paint', sheet(pane(s, 0.007), steps(pillar + 0.08, back - 0.02, 4), tall, flip));
    else {
      const wide = c.doors === 4 ? 0.24 : 0.34;
      k.add('paint', sheet((u, t) => pane(s, 0.006)(lerp(back - wide * 1.25 + u * wide * 1.25, r1 - 0.1 + u * (0.1 + wide * 0.4), t), t), steps(0, 1, near ? 4 : 1), tall, flip));
    }
    k.add('black', sheet((x, t) => pane(s, 0.007)(x, t * 0.045), [front + 0.05, ...roof, back - 0.05], [0, 1], flip));

    // Door gaps, handles, sills, mirrors
    const groove = (x: number, v0 = 0.06) => k.add('black', sheet((u, v) => side(s, 0.0025)(x + u, v), [0, 0.009], near ? steps(v0, 0.995, 6) : [v0, 0.995], flip));
    const doors = c.doors === 4 ? [c.cowl[0] + 0.12, pillar + 0.04, back - 0.32] : [c.cowl[0] + 0.12, pillar + 0.12];
    if (near) for (const x of doors) if (c.axles.every((a) => Math.abs(x - a) > R)) groove(x);
    if (near) {
      k.add('black', sheet((x, u) => lid(s, 0.006)(x, 0.12 + u), between(0.12, c.cowl[0] - 0.02), [0, 0.012], flip));
      for (const x of doors.slice(1)) {
        const [hx, hy, hz] = side(s)(x - 0.17, 0.82);
        k.box('paint', 0.03, 0.026, 0.15, hx, hy, hz).box('black', 0.018, 0.045, 0.12, hx, hy - 0.004, hz);
      }
    }
    if (c.doorPanel) {
      const span = steps(doors[0], Math.min(doors[doors.length - 1], c.axles[1] - R - 0.03), near ? 14 : 6);
      k.add(c.doorPanel, sheet(side(s, 0.005), span, near ? steps(0.16, 0.97, 9) : [0.16, 0.4, 0.62, 0.72, 0.97], flip));
      k.add('blue', sheet(side(s, 0.009), span, [0.3, 0.42], flip));
    }
    const [first, last] = [c.axles[0] + R + 0.03, c.axles[1] - R - 0.03];
    k.add(c.sport ? 'carbon' : 'black', sheet((x, v) => side(s, 0.02)(x, v), steps(first, last, 3), [0, 0.15], flip));
    const [mx, my, mz] = pane(s)(c.cowl[0] + 0.42, 0.1);
    k.add('paint', new THREE.SphereGeometry(1, near ? 12 : 6, near ? 8 : 4).scale(0.1, 0.065, 0.055).translate(mx + s * 0.13, my + 0.06, mz));
    k.box('glass', 0.15, 0.09, 0.004, mx + s * 0.13, my + 0.06, mz + 0.052).box('black', 0.1, 0.02, 0.03, mx + s * 0.05, my + 0.03, mz);
  }

  // Seats, dashboard and wheel show through the glass
  const seat = c.seat ?? 'seat';
  const deep = Math.min(0.55, c.height - c.cowl[1] - 0.09);
  const chair = (x: number) => {
    for (const s of [-1, 1]) {
      const y = topY(x);
      k.side(seat, [[-0.05, y - 0.02], [-0.13, y + deep * 0.72], [-0.02, y + deep * 0.74], [0.07, y + 0.02]], half * 0.44, s * half * 0.38, near ? 0.02 : 0);
      k.box(seat, half * 0.24, deep * 0.24, 0.07, s * half * 0.38, y + deep * 0.88, 0.09);
    }
  };
  // side() measures forward from z = 0, so build each row there and move it
  const row = (x: number) => {
    const before = k.count();
    chair(x);
    k.shift(before, 0, 0, Z(x));
  };
  row(lerp(r0, r1, 0.16));
  if (c.doors === 4 && !c.panelVan) row(lerp(r0, r1, 0.86));
  k.box('black', c.width * 0.72, 0.07, 0.3, 0, topY(c.cowl[0]) + 0.05, Z(c.cowl[0] + 0.32));
  if (near) k.add('black', new THREE.TorusGeometry(0.16, 0.014, 6, 18).rotateX(-0.45).translate(-half * 0.38, topY(c.cowl[0]) + 0.1, Z(c.cowl[0] + 0.56)));

  // ---- Lights, grille and bumpers ----
  const lampV: Pair = c.lamp === 'tall' ? [0.64, 0.92] : c.lamp === 'swept' ? [0.68, 0.9] : c.lamp === 'bar' ? [0.8, 0.88] : [0.7, 0.88];
  const lampM = (lampV[0] + lampV[1]) / 2;
  const [hoodTop, chin] = [topY(0), lowY(0)];
  const tall0 = hoodTop - chin;
  const wrap = c.lamp === 'swept' ? 0.42 : c.lamp === 'bar' ? 0.3 : 0.2;
  const inner = c.lamp === 'bar' ? 0.4 : c.lamp === 'tall' ? 0.6 : 0.54;
  const lampAt = steps(0, wrap, near ? 8 : 3);
  for (const s of [-1, 1]) {
    // Dark glass running round the corner, with a thin daytime light along its lower edge
    const rise = (x: number, v: number) => (c.lamp === 'swept' ? lerp(v, lampV[1], (x / wrap) * 0.8) : v);
    k.add('lamp', sheet((x, v) => side(s, 0.007)(x, rise(x, v)), lampAt, near ? steps(...lampV, 3) : [...lampV], s < 0));
    k.add('head', sheet((x, v) => side(s, 0.011)(x, rise(x, lampV[0] + 0.012 + v)), lampAt.map((x) => x * 0.85), [0, 0.03], s < 0));
  }
  patch('lamp', 0, inner, 1, ...lampV, 0.007, true);
  patch('head', 0, inner + 0.03, 1, lampV[0] + 0.012, lampV[0] + 0.045, 0.012, true);
  if (c.lamp !== 'bar') for (const s of [-1, 1]) for (const at of c.lamp === 'tall' ? [0.79] : [0.68, 0.86]) {
    const r = Math.min(tall0 * (lampV[1] - lampV[0]) * 0.42, 0.062);
    disc('stainless', 0, s * at, lampM + 0.015, r, 0.009);
    disc('head', 0, s * at, lampM + 0.015, r * 0.78, 0.013);
  }
  if (c.electric) patch('head', 0, -inner, inner, 0.84, 0.865, 0.008);
  else {
    const g = inner - 0.08;
    patch('black', 0, -g, g, 0.68, 0.87, 0.006);
    if (near) {
      for (let i = 0; i < 5; i++) patch('darkAlloy', 0, -g + 0.01, g - 0.01, 0.698 + i * 0.036, 0.707 + i * 0.036, 0.011);
      patch('stainless', 0, -g, g, 0.868, 0.878, 0.01);
    }
  }
  // Lower intakes sit in the painted bumper
  patch('black', 0, -0.52, 0.52, 0.1, 0.36, 0.005);
  patch('black', 0, 0.64, 0.9, 0.14, 0.34, 0.005, true);
  if (near) {
    for (let i = 0; i < 4; i++) patch('darkAlloy', 0, -0.51, 0.51, 0.135 + i * 0.058, 0.146 + i * 0.058, 0.01);
    for (const s of [-1, 1]) disc('stainless', 0, s * 0.77, 0.24, 0.036, 0.007, 18);
    for (const s of [-1, 1]) disc('head', 0, s * 0.77, 0.24, 0.028, 0.01, 18);
    k.add('amber', sheet((x, v) => side(1, 0.006)(x, v), [0.3, 0.4], [0.56, 0.6], false)).add('amber', sheet((x, v) => side(-1, 0.006)(x, v), [0.3, 0.4], [0.56, 0.6], true));
  }
  k.add(c.sport ? 'carbon' : 'black', sheet((u, t) => { const p = face(0, lerp(-0.1, c.sport ? 0.09 : 0.04, t))(u, 0.02); return [p[0] * 1.01, chin + 0.004, p[2]]; }, steps(-1, 1, near ? 14 : 6), [0, 1], false));
  patch(c.sport ? 'carbon' : 'black', 0, -1, 1, 0, 0.05, 0.03);

  const [bootTop, skirt] = [topY(L), lowY(L)];
  const [rearW, end] = [plan(L), Z(L) + 0.03];
  const deep1 = bootTop - skirt;
  if (c.bed) {
    const [ty, th, w] = [lerp(skirt, bootTop, 0.62), deep1 * 0.4, rearW * 0.2];
    for (const s of [-1, 1]) k.box('black', w + 0.025, th + 0.025, 0.05, s * (rearW - w / 2 - 0.008), ty, end - 0.012).box('tail', w, th, 0.05, s * (rearW - w / 2 - 0.012), ty, end - 0.005).box('amber', w * 0.8, th * 0.2, 0.05, s * (rearW - w / 2 - 0.012), ty - th * 0.2, end - 0.002);
    k.box('stainless', rearW * 1.9, 0.13, 0.12, 0, skirt + 0.08, end + 0.02).box('black', rearW * 1.2, 0.02, 0.1, 0, skirt + 0.15, end + 0.025);
  } else if (c.lights === 'round') {
    // Two glowing rings a side, each with a lit centre
    for (const s of [-1, 1]) for (const [at, size] of [[0.78, 0.106], [0.47, 0.082]]) {
      const r = Math.min(size, deep1 * 0.2);
      disc('black', 1, s * at, 0.74, r * 1.12, 0.012, near ? 34 : 14);
      disc('tail', 1, s * at, 0.74, r, 0.02, near ? 34 : 14);
      disc('lamp', 1, s * at, 0.74, r * 0.66, 0.024, near ? 30 : 12);
      disc('tail', 1, s * at, 0.74, r * 0.4, 0.028, near ? 24 : 10);
    }
  } else {
    const [v0, v1, u0] = c.lights === 'bar' ? [0.72, 0.84, 0] : [0.62, 0.84, 0.54];
    patch('lamp', 1, u0, 1, v0, v1, 0.006, true);
    patch('tail', 1, u0 + (u0 ? 0.03 : 0), 1, v0 + 0.03, v1 - 0.03, 0.011, true);
    if (near && u0) patch('amber', 1, 0.6, 0.7, v0 + 0.05, v1 - 0.05, 0.015, true);
    for (const s of [-1, 1]) {
      const at = [L - 0.16, L - 0.1, L - 0.05, L];
      k.add('lamp', sheet((x, v) => side(s, 0.006)(x, v), at, [v0, v1], s < 0)).add('tail', sheet((x, v) => side(s, 0.011)(x, v), at.map((x) => Math.max(x, L - 0.14)), [v0 + 0.03, v1 - 0.03], s < 0));
    }
  }
  if (!c.bed) {
    patch('black', 1, -0.27, 0.27, 0.46, 0.66, 0.004);
    patch(c.sport ? 'carbon' : 'black', 1, -0.86, 0.86, 0, 0.2, 0.012);
    if (c.sport) for (let i = -3; i <= 3; i++) k.side('carbon', [[-end + 0.1, skirt - 0.02], [-end - 0.12, skirt - 0.01], [-end - 0.13, skirt + 0.09], [-end + 0.1, skirt + 0.11]], 0.012, i * 0.11, 0);
  }
  if (!c.electric) for (const s of [-1, 1]) for (const at of c.sport ? [0.76, 0.56] : [0.62]) {
    const r = c.sport ? 0.05 : 0.034;
    const [x, , z] = face(1, 0.02)(s * at, 0.1);
    const y = skirt + 0.06;
    k.tube('stainless', r, r, z - 0.16, z + 0.03, y, x, near ? 24 : 10).tube('black', r * 0.84, r * 0.84, z + 0.028, z + 0.032, y, x, near ? 24 : 10);
  }
  if (!c.bed) for (const e of near ? [0, 1] : [1]) {
    const [, y, z] = face(e, 0.012)(0, e ? 0.56 : 0.5);
    const g = new THREE.PlaneGeometry(0.31, 0.155);
    k.add('licence', (e ? g : g.rotateY(Math.PI)).translate(0, y, z), true);
  } else k.add('licence', new THREE.PlaneGeometry(0.31, 0.155).translate(0, lerp(skirt, bootTop, 0.48), end + 0.016), true);

  // ---- Extras ----
  if (c.stripe) for (const [a, b] of [[0.06, c.cowl[0] - 0.02], [r0, r1], [c.deck[0] + 0.03, L - 0.05]]) if (b - a > 0.1) {
    for (const s of [-1, 1]) k.add(c.stripe, sheet(a === r0 ? cap(s, 0.009) : lid(s, 0.005), a === r0 ? steps(a, b, 5) : between(a, b), [0.68, 0.8, 0.94], s < 0));
  }
  if (c.hoodPanel) for (const s of [-1, 1]) k.add(c.hoodPanel, sheet(lid(s, 0.004), between(0.12, c.cowl[0] - 0.03), [0.13, 0.35, 0.65, 1], s < 0));
  if (c.scoop) {
    const [a, b] = [c.cowl[0] * 0.5, c.cowl[0] - 0.1];
    k.side('paint', [[-Z(a), topY(a) + 0.03], [-Z(a), topY(a) + 0.125], [-Z(b), topY(b) + 0.06], [-Z(b), topY(b)]], 0.5, 0, 0.012).box('black', 0.44, 0.055, 0.02, 0, topY(a) + 0.085, Z(a) - 0.006);
  }
  if (near && c.sport && !c.scoop) for (const s of [-1, 1]) k.box('black', 0.2, 0.012, 0.12, s * 0.33, topY(c.cowl[0] * 0.62) + crown * 0.95, Z(c.cowl[0] * 0.62), 0.12);
  if (c.slashes) for (const s of [-1, 1]) for (const [i, f] of (['stripe', 'black', 'gunmetal'] as Surface[]).entries()) k.add(f, sheet((u, v) => side(s, 0.004)(c.axles[1] - R - 0.62 + i * 0.12 + u + v * 0.28, v), [0, 0.085], steps(0.1, 0.95, 5), s < 0));
  if (c.wing) {
    const bx = L - 0.17;
    const by = topY(bx);
    const blade = (y: number, z: number, w: number, chord: number, finish: Finish) => k.side(finish, [[-z + chord / 2, y], [-z + chord * 0.2, y + 0.022], [-z - chord / 2, y + 0.04], [-z - chord / 2, y + 0.032], [-z, y + 0.002]], w, 0, 0.002);
    const posts = (y: number, at: number, z: number) => { for (const s of [-1, 1]) k.side('black', [[-z + 0.07, by - 0.01], [-z + 0.03, y + 0.012], [-z - 0.06, y + 0.012], [-z - 0.05, by - 0.01]], 0.018, s * at, 0.002); };
    if (c.wing === 'roof') blade(roofY(r1) + 0.02, Z(r1 + 0.12), roofHalf * 1.9, 0.3, 'paint');
    else if (c.wing === 'lip') blade(by + 0.03, Z(bx), rearW * 1.7, 0.14, 'carbon');
    else {
      const up2 = c.wing === 'low' ? 0.12 : c.wing === 'tall' ? 0.24 : 0.3;
      const wide = c.wing === 'gt' ? half * 1.82 : half * 1.7;
      const finish: Finish = c.wing === 'gt' ? 'carbon' : 'paint';
      posts(by + up2, c.wing === 'gt' ? half * 0.52 : half * 0.7, Z(bx));
      blade(by + up2, Z(bx), wide, c.wing === 'gt' ? 0.28 : 0.22, finish);
      for (const s of [-1, 1]) k.side(finish, [[-Z(bx) + 0.16, by + up2 - 0.05], [-Z(bx) + 0.14, by + up2 + 0.06], [-Z(bx) - 0.16, by + up2 + 0.08], [-Z(bx) - 0.16, by + up2 - 0.05]], 0.014, s * (wide / 2), 0.002);
    }
  }
}

const wheels = new Map<string, [Baked, Baked]>();
/** Left and right wheel, centred on the hub: tread, sidewalls, spokes, brake disc and caliper. */
export function carWheel(radius: number, width: number, rim: Surface = 'alloy', spokes = 5, detail: Detail = 'near', offroad = false): [Baked, Baked] {
  const key = [radius, width, rim, spokes, detail, offroad].join();
  const old = wheels.get(key);
  if (old) return old;
  const near = detail === 'near';
  const round = near ? 36 : 14;
  const [r, w, inner] = [radius, width / 2, radius * (offroad ? 0.56 : 0.68)];
  const k = new Kit();
  // Lathes turn round Y; roll them over so the axle lies along X and +X is the outside
  const turn = (points: Pair[]) => new THREE.LatheGeometry(points.map(([y, x]) => new THREE.Vector2(y, x)), round).rotateZ(-Math.PI / 2);
  const tread = turn([[r - 0.012, -w * 0.92], [r, -w * 0.72], [r, w * 0.72], [r - 0.012, w * 0.92]]);
  const uv = tread.attributes.uv;
  const repeats = Math.max(3, Math.round((Math.PI * 2 * r) / (offroad ? 0.5 : 0.36)));
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * repeats);
  k.add('tyre', tread, true);
  k.add('black', turn([[r - 0.012, w * 0.92], [r * 0.93, w], [r * 0.82, w * 1.02], [inner * 1.02, w * 0.86]]));
  k.add('black', turn([[inner, -w * 0.86], [r * 0.82, -w], [r - 0.012, -w * 0.92]]));
  k.add(rim, turn([[inner * 0.94, -w * 0.4], [inner * 0.93, w * 0.62], [inner, w * 0.88], [inner * 1.035, w * 0.88], [inner * 1.035, w * 0.8]]));
  k.add('black', turn([[0.001, -w * 0.45], [inner * 0.95, -w * 0.45]]));
  if (near) k.add('stainless', turn([[inner * 0.3, w * 0.12], [inner * 0.8, w * 0.12], [inner * 0.8, w * 0.02]]));
  for (let i = 0; i < spokes; i++) {
    const blade = new THREE.BoxGeometry(w * 0.22, inner * 0.84, inner * (spokes > 7 ? 0.13 : 0.24));
    const p = blade.attributes.position;
    for (let j = 0; j < p.count; j++) if (p.getY(j) > 0) p.setZ(j, p.getZ(j) * 0.66); else p.setX(j, p.getX(j) - w * 0.1);
    blade.computeVertexNormals();
    k.add(rim, blade.translate(w * 0.62, inner * 0.52, 0).rotateX((i / spokes) * Math.PI * 2));
  }
  k.add(rim, new THREE.CylinderGeometry(inner * 0.2, inner * 0.24, w * 0.4, near ? 16 : 8).rotateZ(-Math.PI / 2).translate(w * 0.58, 0, 0));
  if (near) for (let i = 0; i < 5; i++) k.add('gunmetal', new THREE.CylinderGeometry(0.009, 0.009, 0.02, 6).rotateZ(Math.PI / 2).translate(w * 0.79, inner * 0.13, 0).rotateX((i / 5) * Math.PI * 2 + 0.3));
  const right = k.bake();
  const left = right.map(([f, g]) => [f, g.clone().rotateY(Math.PI)] as [Finish, THREE.BufferGeometry]);
  const pair: [Baked, Baked] = [left, right];
  wheels.set(key, pair);
  return pair;
}

/** Adds still wheels to a car that is drawn as one piece. */
export function addWheels(k: Kit, c: CarShape, detail: Detail): void {
  const wide = c.tyre ?? 0.24;
  const pair = carWheel(c.wheel, wide, c.rim, c.spokes, detail, !!c.bed);
  for (const a of c.axles) for (const s of [0, 1]) for (const [f, g] of pair[s]) k.add(f, g.clone().translate((s ? 1 : -1) * (c.width / 2 - wide / 2 + 0.005), c.wheel, a - c.length / 2), true);
}
