import * as THREE from 'three';
import type { Build, P2, Part } from './showroomBody';

/** Fittings shared by the showroom cars. z is X, the distance behind the front axle. */
const V = THREE.Vector3;
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const pipe = (pts: [number, number, number][], r: number, sides = 12) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V(...p)), false, 'catmullrom', 0.3), pts.length * 8, r, sides);
/** A box with soft edges. */
const pebble = (w: number, h: number, d: number, soft = 0.55) => {
  const g = new THREE.SphereGeometry(1, 28, 18);
  const p = g.attributes.position;
  for (let k = 0; k < p.count; k++) {
    const q = [p.getX(k), p.getY(k), p.getZ(k)].map((v) => Math.sign(v) * Math.abs(v) ** soft);
    p.setXYZ(k, (q[0] * w) / 2, (q[1] * h) / 2, (q[2] * d) / 2);
  }
  g.computeVertexNormals();
  return g;
};
const plate = (pts: P2[], depth: number, bevel: number, holes: P2[][] = []) => {
  const shape = new THREE.Shape(pts.map((p) => new THREE.Vector2(...p)));
  shape.holes = holes.map((h) => new THREE.Path(h.map((p) => new THREE.Vector2(...p))));
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 24 });
};

// ---- Wheel: a deep polished lip and six pairs of slim spokes ----
/** Parts of one wheel. The axle lies along x and +x is the outside. */
export function showroomWheel(radius: number, width: number): Map<Part, THREE.BufferGeometry> {
  const out = new Map<Part, THREE.BufferGeometry[]>();
  const add = (part: Part, g: THREE.BufferGeometry) => { if (!out.has(part)) out.set(part, []); out.get(part)!.push(g.index ? g.toNonIndexed() : g); };
  const turn = (pts: P2[], seg = 72) => new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), seg).rotateZ(-Math.PI / 2);
  const [r, h] = [radius, width / 2];
  const rim = r * 0.768;
  // Tyre
  const tread = turn([[r - 0.004, -h * 0.8], [r, -h * 0.66], [r + 0.001, 0], [r, h * 0.66], [r - 0.004, h * 0.8]]);
  const uv = tread.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 9, uv.getY(k));
  add('tread', tread);
  for (const s of [-1, 1]) {
    const wall: P2[] = [[r - 0.004, 0.8], [r - 0.012, 0.93], [r - 0.028, 1.0], [r - 0.042, 1.015], [rim + 0.016, 0.985], [rim + 0.006, 0.94], [rim + 0.002, 0.9]].map(([a, b]) => [a, b * h * s] as P2);
    add('rubber', turn(s > 0 ? wall : wall.reverse()));
  }
  add('rubber', new THREE.TorusGeometry(rim + 0.021, 0.0022, 6, 72).rotateY(Math.PI / 2).translate(h * 0.992, 0, 0));
  // Rolled edge, lip and barrel
  add('alloy', turn([[rim + 0.006, h * 0.9], [rim + 0.007, h * 0.965], [rim + 0.002, h * 0.985], [rim - 0.005, h * 0.97], [rim - 0.008, h * 0.92], [rim - 0.014, h * 0.6], [rim - 0.022, h * 0.42], [rim - 0.03, h * 0.38]], 96));
  add('steel', turn([[rim - 0.024, h * 0.4], [rim - 0.03, h * 0.1], [rim - 0.034, -h * 0.9]]));
  // Face
  const R = rim - 0.024;
  const half = (q: number) => THREE.MathUtils.lerp(0.0125, 0.031, (q - 0.07) / (R - 0.07));
  const bar = (q: number) => THREE.MathUtils.lerp(0.0075, 0.0085, (q - 0.07) / (R - 0.07));
  const spin = (q: number, off: number, a: number): P2 => { const t = a + Math.asin(Math.max(-1, Math.min(1, off / q))); return [Math.cos(t) * q, Math.sin(t) * q]; };
  const holes: P2[][] = [];
  const N = 10;
  const r1 = R - 0.012;
  for (let k = 0; k < 6; k++) {
    const [a, b] = [(k / 6) * Math.PI * 2, ((k + 1) / 6) * Math.PI * 2];
    const span = (from: number, side: (q: number) => P2) => Array.from({ length: N + 1 }, (_, i) => side(THREE.MathUtils.lerp(from, r1, i / N)));
    holes.push([...span(0.088, (q) => spin(q, half(q) - bar(q), a)), ...span(0.088, (q) => spin(q, -(half(q) - bar(q)), a)).reverse()].reverse());
    const left = span(0.074, (q) => spin(q, half(q) + bar(q), a));
    const right = span(0.074, (q) => spin(q, -(half(q) + bar(q)), b));
    const [t0, t1] = [Math.atan2(left[N][1], left[N][0]), Math.atan2(right[N][1], right[N][0])];
    const sweep = ((t1 - t0) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const arc = Array.from({ length: 9 }, (_, i) => { const t = t0 + (sweep * (i + 1)) / 10; return [Math.cos(t) * r1, Math.sin(t) * r1] as P2; });
    holes.push([...left, ...arc, ...right.reverse()].reverse());
  }
  const ring = Array.from({ length: 96 }, (_, i) => [Math.cos((i / 96) * Math.PI * 2) * R, Math.sin((i / 96) * Math.PI * 2) * R] as P2);
  const face = plate(ring, 0.012, 0.004, holes);
  const p = face.attributes.position;
  for (let k = 0; k < p.count; k++) {
    const q = Math.hypot(p.getX(k), p.getY(k)) / R;
    p.setZ(k, p.getZ(k) + 0.024 * q * q - 0.006);
  }
  face.computeVertexNormals();
  add('wheel', face.rotateY(Math.PI / 2).translate(h * 0.24, 0, 0));
  add('wheel', new THREE.CylinderGeometry(0.052, 0.062, 0.022, 40).rotateZ(-Math.PI / 2).translate(h * 0.24 + 0.012, 0, 0));
  add('trim', new THREE.CylinderGeometry(0.026, 0.03, 0.02, 32).rotateZ(-Math.PI / 2).translate(h * 0.24 + 0.028, 0, 0));
  for (let k = 0; k < 5; k++) add('steel', new THREE.CylinderGeometry(0.0075, 0.0085, 0.022, 6).rotateZ(-Math.PI / 2).translate(h * 0.24 + 0.024, 0.045, 0).rotateX((k / 5) * Math.PI * 2 + 0.3));
  add('rubber', new THREE.CylinderGeometry(0.003, 0.004, 0.03, 8).rotateZ(-Math.PI / 2).translate(h * 0.62, -(rim - 0.03), 0));
  // Brake disc with its bell, and drilled holes
  const disc = Math.min(0.172, rim - 0.055);
  const drilled: P2[][] = [];
  for (let k = 0; k < 24; k++) for (const [j, q] of [0.66, 0.79, 0.91].entries()) {
    const t = ((k + j * 0.33) / 24) * Math.PI * 2;
    drilled.push(Array.from({ length: 6 }, (_, i) => [Math.cos(t) * disc * q + 0.0035 * Math.cos(-i * 1.047), Math.sin(t) * disc * q + 0.0035 * Math.sin(-i * 1.047)] as P2));
  }
  add('steel', plate(Array.from({ length: 64 }, (_, i) => [Math.cos((i / 64) * Math.PI * 2) * disc, Math.sin((i / 64) * Math.PI * 2) * disc] as P2), 0.022, 0, drilled).rotateY(Math.PI / 2).translate(-h * 0.24, 0, 0));
  add('black', new THREE.CylinderGeometry(disc * 0.52, disc * 0.52, 0.05, 32).rotateZ(-Math.PI / 2).translate(-h * 0.14, 0, 0));
  add('black', new THREE.CircleGeometry(rim - 0.03, 40).rotateY(Math.PI / 2).translate(-h * 0.5, 0, 0));
  return new Map([...out].map(([part, list]) => [part, merge(list)]));
}
/** A six-pot caliper gripping the disc on the side facing away from the bumper. */
export function showroomCaliper(radius: number, width: number, back: boolean): THREE.BufferGeometry {
  const disc = Math.min(0.172, radius * 0.768 - 0.055);
  const [q0, q1, a] = [disc * 0.6, disc * 1.13, 0.5];
  const pts: P2[] = [];
  for (let k = 0; k <= 10; k++) { const t = -a + (2 * a * k) / 10; pts.push([Math.cos(t) * q1, Math.sin(t) * q1]); }
  for (let k = 10; k >= 0; k--) { const t = (-a + (2 * a * k) / 10) * 0.94; pts.push([Math.cos(t) * q0, Math.sin(t) * q0]); }
  const g = plate(pts, 0.05, 0.007);
  // Plate lies in (x, y); turn it so that x runs along the car
  return g.rotateY(Math.PI / 2).rotateX(back ? 0.25 : Math.PI - 0.25).translate(-width * 0.12 - 0.008, 0, 0);
}
export function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const [p, n, uv]: [number[], number[], number[]] = [[], [], []];
  for (const g of list) {
    const s = g.index ? g.toNonIndexed() : g;
    for (const [to, from] of [[p, s.attributes.position], [n, s.attributes.normal], [uv, s.attributes.uv]] as [number[], THREE.BufferAttribute][]) for (let k = 0; k < from.array.length; k++) to.push(from.array[k]);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return out;
}

// ---- Fittings ----
/** Bar-and-plate intercooler behind the front opening, with its end tanks. `decal` goes across the bars. */
export function cooler(k: Build, half: number, y0: number, y1: number, set: number, decal?: Part): void {
  const X = k.endX('front', half, (y0 + y1) / 2) + set;
  const core = half * 0.8;
  k.solid('fins', new THREE.PlaneGeometry(core * 2, y1 - y0).rotateY(Math.PI).translate(0, (y0 + y1) / 2, X + 0.012));
  const bars = Math.round((y1 - y0) / 0.0165);
  for (let i = 0; i <= bars; i++) k.solid('alloy', pebble(core * 2 + 0.01, 0.0062, 0.02, 0.35).translate(0, y0 + ((y1 - y0) * i) / bars, X + 0.004));
  k.both('alloy', (s) => {
    const g = plate([[0, y0 - 0.006], [half * 0.2, y0 + 0.02], [half * 0.2, y1 - 0.03], [0, y1 + 0.006]], 0.05, 0.006);
    if (s < 0) g.scale(-1, 1, 1);
    if (s < 0) flip(g);
    return g.translate(s * core, 0, X);
  });
  if (decal) k.solid(decal, new THREE.PlaneGeometry(core * 1.36, core * 0.34).rotateY(Math.PI).translate(0, (y0 + y1) / 2, X - 0.0085));
}
const flip = (g: THREE.BufferGeometry) => {
  for (const a of Object.values(g.attributes) as THREE.BufferAttribute[]) for (let t = 0; t < a.count; t += 3) for (let c = 0; c < a.itemSize; c++) {
    const [i, j] = [(t + 1) * a.itemSize + c, (t + 2) * a.itemSize + c];
    [a.array[i], a.array[j]] = [a.array[j], a.array[i]];
  }
  g.computeVertexNormals();
};
/** Charge pipes seen through the outer intakes. */
export function ducts(k: Build, w: number, y: number): void {
  const X = k.endX('front', w, y) + 0.075;
  k.both('alloy', (s) => pipe([[s * (w - 0.17), y - 0.005, X + 0.01], [s * (w - 0.05), y - 0.012, X], [s * (w + 0.03), y, X + 0.03], [s * (w + 0.05), y + 0.05, X + 0.11]], 0.031, 18));
  k.both('black', (s) => new THREE.CylinderGeometry(0.035, 0.035, 0.05, 20).rotateZ(Math.PI / 2).translate(s * (w - 0.07), y - 0.011, X + 0.001));
}
export function mirrors(k: Build, X: number, y: number, soft = 0.62, size: [number, number, number] = [0.19, 0.115, 0.11]): void {
  const w = k.sideW(X, k.edgeY(X) - 0.03);
  k.both('paint', (s) => pebble(...size, soft).rotateY(s * -0.12).translate(s * (w + 0.085), y, X));
  k.both('steel', (s) => pebble(size[0] * 0.86, size[1] * 0.8, 0.012, soft).rotateY(s * -0.12).translate(s * (w + 0.085), y, X + size[2] * 0.47));
  k.both('paint', (s) => pebble(0.13, 0.05, 0.075, 0.7).rotateZ(s * 0.35).translate(s * (w - 0.015), y - 0.045, X - 0.005));
}
export function wipers(k: Build): void {
  const { screen, base, screenBow } = k.c.cabin;
  const at = (w: number, up: number): [number, number, number] => {
    const X = screen[0] + screenBow * (Math.abs(w) / base) ** 2.2;
    return [w, k.topY(X, Math.abs(w)) + 0.012 + up * 0.55, X - 0.012 + up * 0.8];
  };
  for (const [a, b] of [[0.5, -0.02], [-0.05, -0.56]]) {
    k.solid('black', pipe([at(a, 0.0), at((a + b) / 2, 0.035), at(b, 0.05)], 0.006, 6));
    k.solid('black', pipe([at(a + 0.02, 0.022), at((a + b) / 2, 0.05), at(b - 0.03, 0.05)], 0.0045, 6));
  }
}
export function cabinFittings(k: Build, seatX: number, cage: boolean): void {
  const { screen, header } = k.c.cabin;
  // Bucket seats: a shell with shoulder wings and a head rest in one piece
  const half: P2[] = [[0.17, 0], [0.235, 0.06], [0.25, 0.24], [0.245, 0.36], [0.2, 0.44], [0.145, 0.49], [0.135, 0.56], [0.115, 0.625], [0.07, 0.655]];
  const outline = [...half, ...half.map(([x, y]) => [-x, y] as P2).reverse()];
  const lean = 0.3;
  for (const w of [-0.35, 0.35]) {
    k.solid('seat', plate(outline, 0.07, 0.03).rotateX(lean).translate(w, 0.46, seatX));
    for (const s of [-1, 1]) {
      k.solid('seat', pebble(0.085, 0.38, 0.16, 0.7).rotateX(lean).translate(w + s * 0.205, 0.67, seatX + 0.0));
      k.solid('seat', pebble(0.085, 0.13, 0.42, 0.7).translate(w + s * 0.2, 0.49, seatX - 0.24));
    }
    k.solid('seat', pebble(0.4, 0.12, 0.46, 0.6).translate(w, 0.455, seatX - 0.24));
    for (const s of [-1, 1]) k.solid('red', box(0.045, 0.36, 0.004).rotateX(lean).translate(w + s * 0.075, 0.74, seatX + 0.024));
  }
  // Dashboard, wheel on the right, column and mirror
  const y = k.topY(screen[0], 0);
  k.solid('dash', pebble(1.3, 0.2, 0.42, 0.45).translate(0, y - 0.1, screen[0] + 0.36));
  k.solid('dash', pebble(0.3, 0.09, 0.2, 0.6).translate(0.35, y + 0.005, screen[0] + 0.42));
  k.solid('dash', new THREE.TorusGeometry(0.165, 0.015, 10, 40).rotateX(-0.42).translate(0.35, y - 0.03, screen[0] + 0.7));
  for (let i = 0; i < 3; i++) k.solid('steel', box(0.03, 0.15, 0.006).translate(0, 0.075, 0).rotateZ((i * Math.PI * 2) / 3 + Math.PI).rotateX(-0.42).translate(0.35, y - 0.03, screen[0] + 0.7));
  k.solid('dash', new THREE.CylinderGeometry(0.03, 0.03, 0.02, 20).rotateX(Math.PI / 2 - 0.42).translate(0.35, y - 0.03, screen[0] + 0.7));
  k.solid('dash', pebble(0.24, 0.065, 0.035, 0.5).translate(0, header[1] - 0.085, header[0] + 0.02));
  if (cage) {
    const [X, top] = [seatX + 0.32, header[1] - 0.035];
    const hoop: [number, number, number][] = [[-0.62, 0.42, X], [-0.6, 0.85, X], [-0.5, top - 0.03, X], [-0.3, top, X], [0.3, top, X], [0.5, top - 0.03, X], [0.6, 0.85, X], [0.62, 0.42, X]];
    k.solid('steel', pipe(hoop, 0.019, 10));
    for (const s of [-1, 1]) {
      k.solid('steel', pipe([[s * 0.47, top - 0.03, X], [s * 0.5, 0.8, X + 0.72]], 0.018, 10));
      k.solid('steel', pipe([[s * 0.47, top - 0.04, X], [-s * 0.45, 0.62, X + 0.02]], 0.016, 10));
    }
  } else k.solid('dash', pebble(1.15, 0.42, 0.2, 0.5).rotateX(0.3).translate(0, 0.66, seatX + 0.72));
}
/** One large canister, leaving the tail at (w, y). */
export function exhaust(k: Build, w: number, y: number, r = 0.062): void {
  const X = k.endX('rear', Math.abs(w), y + 0.08);
  const ring = (pts: P2[]) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 48).rotateX(Math.PI / 2).translate(w, y, X);
  k.solid('burnt', ring([[r * 0.86, -0.34], [r, -0.32], [r, -0.02], [r * 1.04, 0.03], [r * 1.05, 0.045], [r * 0.98, 0.047], [r * 0.93, 0.03], [r * 0.9, -0.12]]));
  k.solid('black', new THREE.CircleGeometry(r * 0.92, 32).translate(w, y, X - 0.1));
}
/** A shaped lip that follows the boot from side to side. */
export function duckTail(k: Build, X: number, half: number, chord: number, rise: number, part: Part = 'paint'): void {
  const [nw, prof]: [number, P2[]] = [36, [[0, 0], [0.3, 0.28], [0.65, 0.66], [0.93, 0.98], [1, 1], [0.985, 0.9], [0.8, 0.5], [0.72, 0]]];
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= nw; i++) {
    const w = -half + (2 * half * i) / nw;
    const u = Math.abs(w) / half;
    const taper = Math.sqrt(Math.max(0, 1 - u ** 7));
    const at = X - 0.11 * u * u;
    const floor = Math.min(k.topY(at, Math.abs(w)), k.topY(Math.min(at + chord * 0.7, k.c.tail - 0.02), Math.abs(w)));
    for (const [a, b] of prof) pos.push(w, floor - 0.006 + b * rise * taper, at + a * chord);
  }
  const m = prof.length;
  for (let i = 0; i < nw; i++) for (let j = 0; j < m - 1; j++) {
    const [a, b, c, d] = [i * m + j, i * m + j + 1, (i + 1) * m + j, (i + 1) * m + j + 1];
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  k.solid(part, g);
}
/** The saloon's tall rear wing: a blade between two swept uprights. */
export function rallyWing(k: Build, X: number, y: number, half: number): void {
  const blade = plate([[0, 0], [0.07, 0.022], [0.17, 0.03], [0.225, 0.022], [0.22, 0.012], [0.1, 0.004]], half * 2, 0.002).rotateY(-Math.PI / 2).translate(half, 0, 0);
  k.solid('carbon', blade.translate(0, y - 0.03, X));
  k.both('paint', (s) => plate([[-0.03, -0.02], [0.2, -0.02], [0.235, 0.1], [0.29, 0.215], [0.28, 0.255], [0.05, 0.225], [0.02, 0.1]], 0.03, 0.01).rotateY(-Math.PI / 2).translate(s * half + 0.015, y - 0.23, X - 0.03));
}
export function handles(k: Build, at: P2[]): void {
  for (const [X, y] of at) {
    const w = k.sideW(X, y);
    k.both('gap', (s) => pebble(0.012, 0.052, 0.17, 0.5).translate(s * (w - 0.003), y - 0.004, X));
    k.both('paint', (s) => pebble(0.03, 0.026, 0.165, 0.5).translate(s * (w + 0.005), y + 0.011, X));
  }
}
/** Three slats behind the front wheel. */
export function gills(k: Build, X: number, ys: number[]): void {
  for (const [i, y] of ys.entries()) {
    const run = 0.2 - i * 0.012;
    k.both('paint', (s) => pebble(0.03, 0.012, run, 0.45).rotateY(s * 0.05).translate(s * (k.sideW(X + run / 2, y) + 0.008), y, X + run / 2));
  }
}
/** A vented panel on the flank. */
export const strakes = (k: Build, part: Part, X: number, y: number, w: number, h: number, d: number) =>
  k.both(part, (s) => pebble(w, h, d, 0.4).translate(s * (k.sideW(X, y) + 0.004), y, X));
