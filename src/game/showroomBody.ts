import * as THREE from 'three';

/**
 * Builds a showroom car from measured lines instead of a generic shell.
 * Everything here is in metres from the front axle: X runs back towards the tail, y up from the road, w out from the centre.
 * One half is built, cut and then mirrored.
 */
export type P2 = [number, number];
type Fn = (x: number) => number;

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => { const u = clamp(t); return u * u * (3 - 2 * u); };

/** A smooth line through points that never overshoots them. */
export function curve(pts: P2[]): Fn {
  const n = pts.length;
  const rise = pts.slice(1).map(([x, y], i) => (y - pts[i][1]) / (x - pts[i][0]));
  const slope = pts.map((_, i) => {
    if (i === 0) return rise[0] ?? 0;
    if (i === n - 1) return rise[n - 2];
    const [a, b] = [rise[i - 1], rise[i]];
    return a * b > 0 ? (2 * a * b) / (a + b) : 0;
  });
  return (x) => {
    if (x <= pts[0][0]) return pts[0][1];
    if (x >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0;
    while (x > pts[i + 1][0]) i++;
    const h = pts[i + 1][0] - pts[i][0];
    const u = (x - pts[i][0]) / h;
    const v = 1 - u;
    return pts[i][1] * v * v * (1 + 2 * u) + pts[i + 1][1] * u * u * (3 - 2 * u) + h * u * v * (v * slope[i] - u * slope[i + 1]);
  };
}

/** Rounds the corners of a closed outline. `cut` is how much of each side a corner takes. */
export function loop(pts: P2[], cut = 0.2, times = 3): P2[] {
  let out = pts;
  for (let k = 0; k < times && cut > 0; k++) {
    const c = k ? 0.25 : cut;
    out = out.flatMap((p, i) => {
      const q = out[(i + 1) % out.length];
      return [[lerp(p[0], q[0], c), lerp(p[1], q[1], c)], [lerp(q[0], p[0], c), lerp(q[1], p[1], c)]] as P2[];
    });
  }
  return out;
}
/** Distance to an outline: positive inside it, negative outside. */
export function inside(pts: P2[]): (x: number, y: number) => number {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return (x, y) => {
    const away = Math.max(x0 - x, x - x1, y0 - y, y - y1);
    if (away > 0.12) return -away;
    let best = Infinity;
    let odd = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [ax, ay] = pts[j];
      const [bx, by] = pts[i];
      const [dx, dy] = [bx - ax, by - ay];
      const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1));
      best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
      if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * dx) odd = !odd;
    }
    return odd ? best : -best;
  };
}

/** Triangles with two extra numbers per corner, which say where on the car a point belongs. */
export interface Skin { p: number[]; n: number[]; a: number[]; i: number[] }
type Field = (w: number, y: number, X: number, a: number, b: number) => number;

/** Cuts a skin along field = 0 and returns the parts where it is positive and negative. */
export function cut(s: Skin, field: Field): [Skin, Skin] {
  const count = s.p.length / 3;
  const f = new Float64Array(count);
  let [plus, minus] = [false, false];
  for (let k = 0; k < count; k++) {
    f[k] = field(s.p[k * 3], s.p[k * 3 + 1], s.p[k * 3 + 2], s.a[k * 2], s.a[k * 2 + 1]);
    if (Math.abs(f[k]) < 1e-7) f[k] = 1e-7;
    if (f[k] > 0) plus = true;
    else minus = true;
  }
  const none = (): Skin => ({ p: [], n: [], a: [], i: [] });
  if (!minus) return [s, none()];
  if (!plus) return [none(), s];
  const sides = [none(), none()];
  const maps = [new Map<number, number>(), new Map<number, number>()];
  const old = (side: number, k: number) => {
    let id = maps[side].get(k);
    if (id === undefined) {
      const o = sides[side];
      id = o.p.length / 3;
      o.p.push(s.p[k * 3], s.p[k * 3 + 1], s.p[k * 3 + 2]);
      o.n.push(s.n[k * 3], s.n[k * 3 + 1], s.n[k * 3 + 2]);
      o.a.push(s.a[k * 2], s.a[k * 2 + 1]);
      maps[side].set(k, id);
    }
    return id;
  };
  const between = (side: number, i: number, j: number) => {
    const [a, b] = i < j ? [i, j] : [j, i];
    const key = -(a * count + b) - 1;
    let id = maps[side].get(key);
    if (id === undefined) {
      const o = sides[side];
      const t = f[a] / (f[a] - f[b]);
      id = o.p.length / 3;
      for (let c = 0; c < 3; c++) o.p.push(lerp(s.p[a * 3 + c], s.p[b * 3 + c], t));
      const nn = [0, 1, 2].map((c) => lerp(s.n[a * 3 + c], s.n[b * 3 + c], t));
      const l = Math.hypot(...nn) || 1;
      o.n.push(nn[0] / l, nn[1] / l, nn[2] / l);
      o.a.push(lerp(s.a[a * 2], s.a[b * 2], t), lerp(s.a[a * 2 + 1], s.a[b * 2 + 1], t));
      maps[side].set(key, id);
    }
    return id;
  };
  for (let t = 0; t < s.i.length; t += 3) {
    const v = [s.i[t], s.i[t + 1], s.i[t + 2]];
    const up = v.map((k) => f[k] > 0);
    const ups = up.filter(Boolean).length;
    if (ups === 3 || ups === 0) {
      const side = ups ? 0 : 1;
      sides[side].i.push(...v.map((k) => old(side, k)));
      continue;
    }
    // One corner stands alone; the other two make a quad with the cut
    const lone = up.findIndex((u) => u === (ups === 1));
    const [a, b, c] = [v[lone], v[(lone + 1) % 3], v[(lone + 2) % 3]];
    const [one, two] = ups === 1 ? [0, 1] : [1, 0];
    sides[one].i.push(old(one, a), between(one, a, b), between(one, a, c));
    const [ab, ac, B, C] = [between(two, a, b), between(two, a, c), old(two, b), old(two, c)];
    sides[two].i.push(ab, B, C, ab, C, ac);
  }
  return [sides[0], sides[1]];
}

/** A smooth sheet from rows of points. */
function grid(rows: number, cols: number, at: (r: number, c: number) => number[], extra: (r: number, c: number) => P2): Skin {
  const s: Skin = { p: [], n: [], a: [], i: [] };
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    s.p.push(...at(r, c));
    s.a.push(...extra(r, c));
  }
  for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) {
    const [a, b, d, e] = [r * cols + c, r * cols + c + 1, (r + 1) * cols + c, (r + 1) * cols + c + 1];
    s.i.push(a, d, b, b, d, e);
  }
  normals(s);
  return s;
}
function normals(s: Skin): void {
  s.n = new Array(s.p.length).fill(0);
  const P = s.p;
  for (let t = 0; t < s.i.length; t += 3) {
    const [a, b, c] = [s.i[t] * 3, s.i[t + 1] * 3, s.i[t + 2] * 3];
    const [ux, uy, uz, vx, vy, vz] = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2], P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const k of [a, b, c]) for (let j = 0; j < 3; j++) s.n[k + j] += n[j];
  }
  for (let k = 0; k < s.n.length; k += 3) {
    if (Math.abs(P[k]) < 1e-5) s.n[k] = 0;
    const l = Math.hypot(s.n[k], s.n[k + 1], s.n[k + 2]) || 1;
    for (let j = 0; j < 3; j++) s.n[k + j] /= l;
  }
}

// ---- What describes a car ----
export type Part = 'paint' | 'carbon' | 'trim' | 'black' | 'mesh' | 'glass' | 'rubber' | 'alloy' | 'wheel' | 'steel' | 'fins' | 'caliper' | 'seat' | 'dash' | 'gap' | 'amber' | 'red' | 'lens' | 'bolt' | 'burnt' | 'tread' | (string & {});
export interface Lines {
  id: string;
  wheelbase: number;
  /** X of the nose and tail, half the width of the body without its arches. */
  nose: number; tail: number; half: number;
  /** How far back the rounding of the nose and tail reaches, and how square it is. */
  noseRound: P2; tailRound: P2;
  /** Side view: top of the body's edge, top along the middle, and bottom. */
  edge: P2[]; ridge: P2[]; sill: P2[];
  /** Sections: how far the side, front and tail stand out at each height. */
  side: P2[]; front: P2[]; back: P2[];
  /** Narrowing along the length. */
  waist?: P2[];
  /** Height added to the bonnet at (X, w). */
  bonnet?: (X: number, w: number) => number;
  cabin: {
    screen: P2; header: P2; rearHeader: P2; rearBase: P2;
    screenBow: number; rearBow: number;
    /** Half widths: base of the screen, roof, base of the rear window. */
    base: number; roof: number; rear: number;
    top: P2[]; sideBase: P2[]; pillar: number; rearPillar: number;
  };
  /** Side view outlines. */
  daylight: P2[][]; windows: P2[][]; doors: P2[][];
  gaps?: { on: 'side' | 'front' | 'rear' | 'top'; line: P2[] }[];
  /** Openings with depth in the nose or tail, as (w, y). */
  holes: { end: 'front' | 'rear'; line: P2[]; depth: number; fill?: Part; wall?: Part }[];
  /** Areas in another material. */
  areas: { on: 'side' | 'front' | 'rear' | 'top'; line: P2[]; part: Part; photo?: [number, number, number, number]; lift?: number }[];
  /** Louvres in the bonnet, as (X, w) with the number of slats. */
  louvres?: { line: P2[]; slats: number }[];
  arch: number; axleY: number;
  flares: { from: number[]; reach: number[]; bolts: boolean; soft?: boolean };
  extras: (kit: Build) => void;
}

export class Build {
  readonly parts = new Map<Part, Skin[]>();
  readonly solids = new Map<Part, THREE.BufferGeometry[]>();
  readonly photo = new Map<Part, [number, number, number, number]>();
  stations: { X: number; w: number; nx: number; nw: number }[] = [];
  private readonly sideAt: Fn; private readonly frontAt: Fn; private readonly backAt: Fn;
  readonly edgeY: Fn; readonly ridgeY: Fn; private readonly sillY: Fn;

  constructor(readonly c: Lines, readonly wide: number) {
    [this.sideAt, this.frontAt, this.backAt, this.edgeY, this.ridgeY, this.sillY] = [c.side, c.front, c.back, c.edge, c.ridge, c.sill].map(curve);
    this.walk();
  }
  put(part: Part, s: Skin): void {
    if (!s.i.length) return;
    if (!this.parts.has(part)) this.parts.set(part, []);
    this.parts.get(part)!.push(s);
  }
  /** Adds a finished shape: x across, y up, z = X. */
  solid(part: Part, g: THREE.BufferGeometry): void {
    if (!this.solids.has(part)) this.solids.set(part, []);
    this.solids.get(part)!.push(g.index ? g.toNonIndexed() : g);
  }
  both(part: Part, make: (s: 1 | -1) => THREE.BufferGeometry): void {
    this.solid(part, make(1));
    this.solid(part, make(-1));
  }

  /** The outline of the body from above, walked from the middle of the nose to the middle of the tail. */
  private walk(): void {
    const { nose, tail, half, noseRound: [a, n], tailRound: [b, m] } = this.c;
    const waist = curve(this.c.waist ?? [[0, 0], [1, 0]]);
    const raw: P2[] = [];
    for (let k = 0; k <= 700; k++) {
      const t = (k / 700) ** 2 * (Math.PI / 2);
      raw.push([nose + a - a * Math.cos(t) ** (2 / n), half * Math.sin(t) ** (2 / n)]);
    }
    for (let k = 1; k < 300; k++) raw.push([lerp(nose + a, tail - b, k / 300), half]);
    for (let k = 700; k >= 0; k--) {
      const t = (k / 700) ** 2 * (Math.PI / 2);
      raw.push([tail - b + b * Math.cos(t) ** (2 / m), half * Math.sin(t) ** (2 / m)]);
    }
    for (const p of raw) p[1] += waist(p[0]) * (p[1] / half);
    const far = [0];
    for (let k = 1; k < raw.length; k++) far.push(far[k - 1] + Math.hypot(raw[k][0] - raw[k - 1][0], raw[k][1] - raw[k - 1][1]));
    const total = far[far.length - 1];
    const count = Math.round(total / 0.02);
    const at = (d: number): P2 => {
      let k = 1;
      while (k < far.length - 1 && far[k] < d) k++;
      const t = clamp((d - far[k - 1]) / (far[k] - far[k - 1] || 1));
      return [lerp(raw[k - 1][0], raw[k][0], t), lerp(raw[k - 1][1], raw[k][1], t)];
    };
    for (let k = 0; k <= count; k++) {
      const d = (k / count) * total;
      const [X, w] = at(d);
      const [p, q] = [at(Math.max(0, d - 0.02)), at(Math.min(total, d + 0.02))];
      let [nx, nw] = [-(q[1] - p[1]), q[0] - p[0]];
      if (k === 0) [nx, nw] = [-1, 0];
      if (k === count) [nx, nw] = [1, 0];
      const l = Math.hypot(nx, nw);
      this.stations.push({ X, w: k === 0 || k === count ? 0 : w, nx: nx / l, nw: nw / l });
    }
  }
  /** A point of the upright part of the body at station k and height y. */
  private wall(k: number, y: number, inset = 0): [number, number] {
    const s = this.stations[k];
    const d = s.nw * s.nw * this.sideAt(y - (this.edgeY(s.X) - this.edgeY(1)) * ease((y - 0.38) / 0.3)) + s.nx * s.nx * (s.nx < 0 ? this.frontAt(y) : this.backAt(y)) - inset;
    return [s.X + s.nx * d, Math.max(0, s.w + s.nw * d)];
  }
  /** X of the nose or tail surface at (w, y). */
  endX(end: 'front' | 'rear', w: number, y: number): number {
    const n = this.stations.length;
    const at = (k: number) => this.wall(end === 'front' ? k : n - 1 - k, y);
    let last = at(0);
    for (let k = 1; k < n / 2; k++) {
      const next = at(k);
      if (next[1] >= w) return lerp(last[0], next[0], clamp((w - last[1]) / (next[1] - last[1] || 1)));
      last = next;
    }
    return last[0];
  }
  /** Half width of the body at (X, y). */
  sideW(X: number, y: number): number {
    let last = this.wall(0, y);
    for (let k = 1; k < this.stations.length; k++) {
      const next = this.wall(k, y);
      if (next[0] >= X) return lerp(last[1], next[1], clamp((X - last[0]) / (next[0] - last[0] || 1)));
      last = next;
    }
    return 0;
  }
  /** Height of the bonnet, scuttle or boot at (X, w). */
  topY(X: number, w: number): number {
    const e = Math.max(0.02, this.sideW(X, this.edgeY(X) - 0.03) - 0.03);
    const u = clamp(w / e);
    return lerp(this.ridgeY(X), this.edgeY(X), u ** 2.4) + (this.c.bonnet?.(X, w) ?? 0);
  }

  run(): void {
    const { c } = this;
    const n = this.stations.length;
    const [walls, bend, top] = [40, 5, 20];
    const r = 0.035;
    const rows = walls + bend + top + 1;
    const pts: number[][][] = this.stations.map((s, k) => {
      const [y0, y1] = [this.sillY(s.X), this.edgeY(s.X)];
      const line: number[][] = [];
      for (let j = 0; j <= walls; j++) {
        const y = lerp(y0, y1 - r, j / walls);
        const [X, w] = this.wall(k, y);
        line.push([w, y, X]);
      }
      for (let j = 1; j <= bend; j++) {
        const t = (j / bend) * 1.35;
        const [X, w] = this.wall(k, y1 - r, r * (1 - Math.cos(t)));
        line.push([w, y1 - r + r * Math.sin(t), X]);
      }
      const [we, ye, Xe] = line[line.length - 1];
      const mid = Math.max(this.ridgeY(Xe), ye);
      for (let j = 1; j <= top; j++) {
        const t = j / top;
        const w = we * (1 - t);
        line.push([w, lerp(mid, ye, (1 - t) ** 2.4) + ease(t * 5) * (c.bonnet?.(Xe, w) ?? 0), Xe]);
      }
      return line;
    });
    let body = grid(rows, n, (j, k) => pts[k][j], (j, k) => [-this.stations[k].nx, clamp((j - walls) / bend)]);

    // ---- Wheel arches ----
    for (const ax of [0, c.wheelbase]) body = cut(body, (w, y, X, _a, b) => (b > 0.5 || w < 0.35 ? -1 : y < c.axleY ? c.arch - Math.abs(X - ax) : c.arch - Math.hypot(X - ax, y - c.axleY)))[1];

    // ---- Openings, lamps and panels ----
    const zone = (on: string, f: (x: number, y: number) => number): Field =>
      on === 'front' ? (w, y, _X, a, b) => Math.min(f(w, y), (a - 0.1) * 0.6, 0.5 - b)
      : on === 'rear' ? (w, y, _X, a, b) => Math.min(f(w, y), (-a - 0.1) * 0.6, 0.5 - b)
      : on === 'top' ? (w, _y, X, _a, b) => Math.min(f(X, w), (b - 0.6) * 0.1)
      : (_w, y, X, a, b) => Math.min(f(X, y), (0.8 - Math.abs(a)) * 0.6, (0.98 - b) * 0.1);
    for (const h of c.holes) {
      const line = loop(h.line, h.end === 'rear' ? 0.07 : 0.2, h.end === 'rear' ? 2 : 3);
      body = cut(body, zone(h.end, inside(line)))[1];
      this.recess(h.end, line, h.depth, h.wall ?? 'paint', h.fill ?? 'black');
    }
    for (const area of c.areas) {
      const [on, off] = cut(body, zone(area.on, inside(loop(area.line, 0.16))));
      // A rubber line round it, then the area itself
      const [core, seal] = area.photo ? cut(on, zone(area.on, ((g) => (x: number, y: number) => g(x, y) - 0.007)(inside(loop(area.line, 0.16))))) : [on, null];
      if (seal) this.put('black', seal);
      if (area.photo) this.photo.set(area.part, area.photo);
      this.put(area.part, core);
      body = off;
    }
    for (const v of c.louvres ?? []) {
      const line = loop(v.line, 0.12);
      const [on, off] = cut(body, zone('top', inside(line)));
      body = off;
      const [Xs, ws] = [line.map((p) => p[0]), line.map((p) => p[1])];
      const [x0, x1, w0, w1] = [Math.min(...Xs), Math.max(...Xs), Math.min(...ws), Math.max(...ws)];
      this.put('black', { ...on, p: on.p.map((q, i) => (i % 3 === 1 ? q - 0.035 : q)) });
      const slat = c.areas.some((a) => a.part === 'carbon') ? 'carbon' : 'paint';
      for (let k = 0; k < v.slats; k++) {
        const X = lerp(x0, x1, (k + 0.5) / v.slats);
        const run = (x1 - x0) / v.slats;
        this.both(slat, (s) => new THREE.BoxGeometry(w1 - w0 + 0.01, 0.005, run * 0.72).rotateX(0.42).translate(s * (w0 + w1) / 2, this.topY(X, (w0 + w1) / 2) - 0.002, X));
      }
    }
    const seams = [...c.doors.map((line) => ({ on: 'side' as const, line })), ...(c.gaps ?? [])];
    for (const g of seams) {
      const f = inside(loop(g.line, 0.14));
      const z = zone(g.on, () => 1);
      const [a, rest] = cut(body, (...q) => Math.min(z(...q), 0.0024 + (g.on === 'top' ? f(q[2], q[0]) : g.on === 'side' ? f(q[2], q[1]) : f(q[0], q[1]))));
      const [core, line] = cut(a, (w, y, X) => (g.on === 'top' ? f(X, w) : g.on === 'side' ? f(X, y) : f(w, y)) - 0.0024);
      this.put('gap', line);
      body = join(rest, core);
    }

    // ---- Cabin ----
    this.cabin((edge) => {
      const f = inside(edge);
      body = cut(body, (w, _y, X, _a, b) => (b < 0.7 ? -1 : f(X, w) - 0.012))[1];
    });
    this.put('paint', body);
    for (const [k, ax] of [0, c.wheelbase].entries()) this.flare(ax, k);
    this.inner();
    c.extras(this);
  }

  /** Walls and a back for an opening. */
  private recess(end: 'front' | 'rear', line: P2[], depth: number, wall: Part, fill: Part): void {
    const dir = end === 'front' ? 1 : -1;
    const s: Skin = { p: [], n: [], a: [], i: [] };
    const ring = line.map(([w, y]) => [Math.max(0, w), y] as P2);
    for (let i = 0; i < ring.length; i++) {
      const [p, q] = [ring[i], ring[(i + 1) % ring.length]];
      if (p[0] <= 0 && q[0] <= 0) continue;
      const at = s.p.length / 3;
      const [dw, dy] = [q[0] - p[0], q[1] - p[1]];
      const l = Math.hypot(dw, dy) || 1;
      for (const [w, y] of [p, q]) {
        const X = this.endX(end, w, y);
        s.p.push(w, y, X, w, y, X + dir * depth);
        for (let k = 0; k < 2; k++) { s.n.push(-dy / l, dw / l, 0); s.a.push(0, 0); }
      }
      s.i.push(at, at + 1, at + 2, at + 2, at + 1, at + 3);
    }
    normals(s);
    this.put(wall, s);
    const xs = line.map((p) => p[0]);
    const ys = line.map((p) => p[1]);
    const [w0, w1, y0, y1] = [Math.max(0, Math.min(...xs)), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const [nu, nv] = [10, 4];
    this.put(fill, grid(nv + 1, nu + 1, (r, k) => {
      const [w, y] = [lerp(w0, w1, k / nu), lerp(y0, y1, r / nv)];
      return [w, y, this.endX(end, w, y) + dir * depth * 0.97];
    }, () => [0, 0]));
  }

  private cabin(hole: (edge: P2[]) => void): void {
    const c = this.c.cabin;
    const [n0, n1, n2, nv, nt] = [26, 70, 24, 18, 14];
    const sideBase = curve(c.sideBase);
    const roof = curve(c.top);
    const over = (X: number, w: number) => roof(X) - 0.05 * clamp(w / c.roof) ** 2.6;
    const base: P2[] = [];
    const rail: P2[] = [];
    const tag: number[] = [];
    const add = (b: P2, t: P2, u: number) => { base.push(b); rail.push(t); tag.push(u); };
    const [headBow, tailBow] = [0.09, 0.07];
    for (let k = 0; k < n0; k++) { const s = k / n0; add([c.screen[0] + c.screenBow * s ** 2.2, c.base * s], [c.header[0] + headBow * s * s, c.roof * s], s); }
    for (let k = 0; k <= n1; k++) {
      const s = k / n1;
      const X = lerp(c.screen[0] + c.screenBow, c.rearBase[0] - c.rearBow, s);
      add([X, sideBase(X)], [lerp(c.header[0] + headBow, c.rearHeader[0] - tailBow, s), c.roof + 0.02 * Math.sin(s * Math.PI)], 1 + s);
    }
    for (let k = n2 - 1; k >= 0; k--) { const s = k / n2; add([c.rearBase[0] - c.rearBow * s ** 2.4, c.rear * s], [c.rearHeader[0] - tailBow * s * s, c.roof * s], 3 - s); }
    const N = base.length;
    const out = base.map((_, k) => {
      const [p, q] = [base[Math.max(0, k - 1)], base[Math.min(N - 1, k + 1)]];
      const [nx, nw] = [-(q[1] - p[1]), q[0] - p[0]];
      const l = Math.hypot(nx, nw) || 1;
      return [nx / l, nw / l];
    });
    let pts = base.map((b, k) => {
      const [t, u] = [rail[k], tag[k]];
      const [y0, y1] = [this.topY(b[0], b[1]) - 0.012, over(t[0], t[1])];
      const belly = u > 1 && u < 2 ? 0.028 : u <= 1 ? 0.022 : 0.012;
      const line: number[][] = [];
      for (let j = 0; j <= nv; j++) {
        const v = j / nv;
        const m = Math.sin(v * Math.PI) * belly;
        line.push([Math.max(0, lerp(b[1], t[1], v) + out[k][1] * m), lerp(y0, y1, v) + m * (u > 1 && u < 2 ? 0.1 : 0.7), lerp(b[0], t[0], v) + out[k][0] * m]);
      }
      for (let j = 1; j <= nt; j++) {
        const w = t[1] * (1 - j / nt);
        line.push([w, over(t[0], w), t[0]]);
      }
      return line;
    });
    // Soften the corners between screen, sides and roof
    for (let pass = 0; pass < 3; pass++) {
      pts = pts.map((line, k) => line.map((p, j) => {
        const [a, b] = [pts[Math.max(0, k - 1)][j], pts[Math.min(N - 1, k + 1)][j]];
        const near = Math.min(Math.abs(k - n0), Math.abs(k - n0 - n1));
        return near > 5 ? p : p.map((q, i) => (a[i] + 2 * q + b[i]) / 4);
      }));
      pts = pts.map((line) => line.map((p, j) => (Math.abs(j - nv) > 2 ? p : p.map((q, i) => (line[j - 1][i] + 2 * q + line[Math.min(line.length - 1, j + 1)][i]) / 4))));
    }
    hole([...pts.map((l) => [l[0][2], l[0][0]] as P2), [c.rearBase[0], -0.2], [c.screen[0], -0.2]]);
    let shell = grid(nv + nt + 1, N, (j, k) => pts[k][j], (j, k) => [tag[k], j / nv]);

    const glazed = (front: boolean, edge: number): Field => (_w, _y, _X, u, v) => {
      const across = (front ? 1 - u : u - 2) * lerp(front ? c.base : c.rear, c.roof, v);
      const tall = front ? Math.hypot(c.header[0] - c.screen[0], c.header[1] - c.screen[1]) : Math.hypot(c.rearHeader[0] - c.rearBase[0], c.rearHeader[1] - c.rearBase[1]);
      const [p, q, r] = [across - (front ? c.pillar : c.rearPillar) - edge, v * tall - 0.012 - edge, (1 - v) * tall - 0.03 - edge];
      const m = Math.min(p, q, r);
      // Round the corners
      const [i, j] = [Math.max(0, 0.06 - p), Math.max(0, 0.06 - Math.min(q, r))];
      return i > 0 && j > 0 ? 0.06 - Math.hypot(i, j) : m;
    };
    for (const front of [true, false]) {
      const [on, off] = cut(shell, glazed(front, 0));
      const [pane, band] = cut(on, glazed(front, 0.028));
      this.put('trim', band);
      this.put('glass', pane);
      shell = off;
    }
    const flank = (f: (x: number, y: number) => number): Field => (_w, y, X, u, v) => Math.min(f(X, y), (u - 1.0) * 0.8 + 0.02, (2.0 - u) * 0.8 + 0.03, (1 - v) * 0.3 + 0.01);
    let light: Skin = { p: [], n: [], a: [], i: [] };
    for (const d of this.c.daylight) {
      const [on, off] = cut(shell, flank(inside(loop(d, 0.12))));
      light = join(light, on);
      shell = off;
    }
    for (const w of this.c.windows) {
      const [on, off] = cut(light, flank(inside(loop(w, 0.14))));
      this.put('glass', on);
      light = off;
    }
    this.put('trim', light);
    this.put('paint', shell);
  }

  /** The arch round one wheel: from the body out to a lip over the tyre. */
  private flare(ax: number, which: number): void {
    const { arch, axleY, flares } = this.c;
    const [from, reach] = [flares.from, flares.reach[which]];
    const [a0, a1] = [from[which * 2], from[which * 2 + 1]];
    const out = this.wide / 2;
    const steps = 60;
    const foot = (deg: number, r: number): P2 => {
      const t = (deg * Math.PI) / 180;
      return [ax - Math.cos(t) * r, axleY + Math.sin(t) * r];
    };
    const line = (deg: number): number[][] => {
      const end = ease(Math.min(deg - a0, a1 - deg) / 16);
      const R = arch + lerp(0.035, reach, flares.soft ? 0.35 + 0.65 * end : 0.55 + 0.45 * end);
      const [Xa, ya] = foot(deg, R);
      const wa = this.sideW(Xa, Math.min(ya, this.edgeY(Xa) - 0.036)) + (flares.soft ? 0.0005 : 0.004);
      const lip = Math.max(wa + 0.012, out);
      const bulge: P2[] = flares.soft
        ? [[0, 0], [0.25, 0.12], [0.5, 0.42], [0.75, 0.8], [0.93, 0.99], [1, 1]]
        : [[0, -0.03], [0.001, 0.05], [0.12, 0.3], [0.3, 0.62], [0.55, 0.86], [0.8, 0.97], [0.96, 1], [1, 0.97]];
      const row = bulge.map(([t, k]) => { const [X, y] = foot(deg, lerp(R, arch, t)); return [lerp(wa, lip, k), y, X]; });
      const [Xi, yi] = foot(deg, arch);
      row.push([lip - 0.03, yi, Xi], [lip - 0.12, yi, Xi]);
      return row;
    };
    const rows = Array.from({ length: steps + 1 }, (_, k) => line(lerp(a0, a1, k / steps)));
    const s = grid(steps + 1, rows[0].length, (r, k) => rows[r][k], () => [0, 0]);
    this.put('paint', s);
    // Close both ends
    for (const row of [rows[0], rows[steps]]) {
      const cap: Skin = { p: row.flat(), n: row.flatMap(() => [0, -1, 0]), a: row.flatMap(() => [0, 0]), i: [] };
      for (let k = 1; k < row.length - 1; k++) cap.i.push(0, k, k + 1);
      normals(cap);
      this.put('paint', cap);
    }
    if (flares.bolts) for (let deg = a0 + 5; deg < a1 - 2; deg += 15) {
      const [p] = [line(deg)[2]];
      this.both('bolt', (side) => new THREE.SphereGeometry(0.0065, 8, 6).translate(side * (p[0] + 0.003), p[1], p[2]));
    }
  }

  /** Dark wheel wells, floor and cabin tub. */
  private inner(): void {
    const { c } = this;
    const R = c.arch + 0.012;
    for (const ax of [0, c.wheelbase]) this.both('black', (s) => {
      const g = new THREE.CylinderGeometry(R, R, 0.34, 30, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2);
      return g.translate(s * (this.wide / 2 - 0.23), c.axleY, ax);
    });
    for (const ax of [0, c.wheelbase]) this.both('black', (s) => new THREE.PlaneGeometry(R * 2, R + 0.18).rotateY(Math.PI / 2).translate(s * (this.wide / 2 - 0.4), c.axleY + R / 2 - 0.09, ax));
    for (const ax of [0, c.wheelbase]) for (const e of [-1, 1]) this.both('black', (s) => new THREE.PlaneGeometry(0.3, 0.2).translate(s * (this.wide / 2 - 0.25), c.axleY - 0.08, ax + e * R));
    const [f, b] = [c.nose + 0.3, c.tail - 0.25];
    this.solid('black', new THREE.BoxGeometry(c.half * 1.5, 0.03, b - f).translate(0, 0.17, (f + b) / 2));
    this.solid('black', new THREE.BoxGeometry(c.half * 1.7, 0.03, c.wheelbase - R * 2 - 0.02).translate(0, 0.16, c.wheelbase / 2));
    const [s0, s1] = [c.cabin.screen[0] + 0.12, c.cabin.rearBase[0] - 0.1];
    this.solid('black', new THREE.BoxGeometry(c.half * 1.6, 0.02, s1 - s0).translate(0, 0.42, (s0 + s1) / 2));
    this.both('dash', (s) => new THREE.BoxGeometry(0.03, 0.36, s1 - s0 - 0.2).translate(s * (c.half - 0.12), 0.6, (s0 + s1) / 2));
  }

  /** A patch lying just above the side or bonnet, for a decal. It reads the right way round on both sides. */
  sticker(part: Part, x0: number, x1: number, y0: number, y1: number, which: 1 | -1): void {
    const [nu, nv] = [24, 6];
    const g = new THREE.BufferGeometry();
    const [p, uv, index]: [number[], number[], number[]] = [[], [], []];
    for (let j = 0; j <= nv; j++) for (let k = 0; k <= nu; k++) {
      const [X, y] = [lerp(x0, x1, k / nu), lerp(y0, y1, j / nv)];
      p.push(which * (this.sideW(X, y) + 0.0022), y, X);
      uv.push(which < 0 ? k / nu : 1 - k / nu, j / nv);
      if (j < nv && k < nu) {
        const a = j * (nu + 1) + k;
        index.push(...(which < 0 ? [a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1] : [a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2]));
      }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    this.solid(part, g);
  }

  /** One geometry for each material, mirrored and centred on the wheelbase. */
  bake(): Map<Part, THREE.BufferGeometry> {
    const out = new Map<Part, THREE.BufferGeometry>();
    for (const part of new Set([...this.parts.keys(), ...this.solids.keys()])) {
      const [p, n, uv, idx]: [number[], number[], number[], number[]] = [[], [], [], []];
      const photo = this.photo.get(part);
      for (const s of this.parts.get(part) ?? []) for (const side of [1, -1]) {
        const at = p.length / 3;
        for (let k = 0; k < s.p.length; k += 3) {
          const [w, y, X] = [s.p[k], s.p[k + 1], s.p[k + 2]];
          const [a, b, d] = [s.n[k], s.n[k + 1], s.n[k + 2]];
          p.push(side * w, y, X);
          n.push(side * a, b, d);
          const flat = Math.abs(b) > Math.max(Math.abs(a), Math.abs(d)) ? [w, X] : Math.abs(a) > Math.abs(d) ? [X, y] : [w, y];
          uv.push(...(photo ? [(w - photo[0]) / (photo[2] - photo[0]), (y - photo[1]) / (photo[3] - photo[1])] : flat));
        }
        for (let t = 0; t < s.i.length; t += 3) idx.push(s.i[t] + at, ...(side > 0 ? [s.i[t + 1] + at, s.i[t + 2] + at] : [s.i[t + 2] + at, s.i[t + 1] + at]));
      }
      for (const g of this.solids.get(part) ?? []) {
        const at = p.length / 3;
        const [gp, gn, gu] = [g.attributes.position, g.attributes.normal, g.attributes.uv];
        for (let k = 0; k < gp.count; k++) {
          p.push(gp.getX(k), gp.getY(k), gp.getZ(k));
          n.push(gn.getX(k), gn.getY(k), gn.getZ(k));
          const [a, b, d] = [Math.abs(gn.getX(k)), Math.abs(gn.getY(k)), Math.abs(gn.getZ(k))];
          if (part.startsWith('decal') || part === 'tread' || part === 'fins') uv.push(gu.getX(k), gu.getY(k));
          else uv.push(...(b > a && b > d ? [gp.getX(k), gp.getZ(k)] : a > d ? [gp.getZ(k), gp.getY(k)] : [gp.getX(k), gp.getY(k)]));
          idx.push(at + k);
        }
      }
      for (let k = 2; k < p.length; k += 3) p[k] -= this.c.wheelbase / 2;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      out.set(part, g);
    }
    return out;
  }
}
const join = (a: Skin, b: Skin): Skin => {
  const at = a.p.length / 3;
  return { p: a.p.concat(b.p), n: a.n.concat(b.n), a: a.a.concat(b.a), i: a.i.concat(b.i.map((k) => k + at)) };
};
