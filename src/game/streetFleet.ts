import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { pbr } from './downtownWorld';
import type { TrafficCarRig } from './models';

type Body = 'hatch' | 'sedan' | 'coupe' | 'super' | 'suv' | 'pickup' | 'van' | 'box' | 'bike' | 'scooter';
type Extra = 'softtop' | 'spoiler' | 'rack' | 'bullbar' | 'tarp' | 'medic' | 'ladder';

/** Original street vehicles: our own shapes and names. They drive in downtown traffic and are not for sale. Sizes in metres. */
export interface StreetVehicle {
  id: string;
  name: string;
  body: Body;
  length: number;
  width: number;
  height: number;
  /** Ground to the underside of the body. */
  clearance: number;
  wheel: number;
  seats: 'denim' | 'canvas' | 'leather';
  /** How often it turns up in traffic. */
  weight: number;
  extra?: Extra;
  /** Fixed paint; everyone else gets a random colour. */
  paint?: number;
}

const v = (id: string, name: string, body: Body, length: number, width: number, height: number, clearance: number, wheel: number, seats: StreetVehicle['seats'], weight: number, extra?: Extra, paint?: number): StreetVehicle => ({ id, name, body, length, width, height, clearance, wheel, seats, weight, extra, paint });

export const STREET_VEHICLES: StreetVehicle[] = [
  v('magpie', 'Magpie City', 'hatch', 3.1, 1.62, 1.54, 0.16, 0.29, 'denim', 5),
  v('gopher', 'Gopher GT', 'hatch', 4.0, 1.74, 1.42, 0.15, 0.31, 'denim', 6),
  v('chickadee', 'Chickadee Drop-Top', 'hatch', 3.8, 1.72, 1.44, 0.15, 0.31, 'leather', 3, 'softtop'),
  v('kensington', 'Kensington 4', 'sedan', 4.7, 1.82, 1.45, 0.15, 0.33, 'denim', 7),
  v('bowness', 'Bowness Classic', 'sedan', 5.0, 1.86, 1.47, 0.16, 0.33, 'leather', 5),
  v('inglewood', 'Inglewood Executive', 'sedan', 4.9, 1.88, 1.43, 0.14, 0.35, 'leather', 5),
  v('nosehill', 'Nose Hill 7', 'suv', 5.2, 2.0, 1.88, 0.24, 0.4, 'canvas', 4, 'rack'),
  v('foothill', 'Foothill XL', 'suv', 5.1, 2.0, 1.92, 0.25, 0.41, 'leather', 4),
  v('coulee', 'Coulee Square', 'suv', 4.6, 1.92, 1.96, 0.27, 0.41, 'canvas', 3, 'bullbar'),
  v('britannia', 'Britannia Sport', 'suv', 4.9, 1.98, 1.78, 0.21, 0.42, 'leather', 4),
  v('stampede', 'Stampede Ranch', 'pickup', 5.7, 2.02, 1.92, 0.28, 0.42, 'denim', 5),
  v('longhorn', 'Longhorn Crew', 'pickup', 5.8, 2.04, 1.95, 0.29, 0.43, 'canvas', 4, 'tarp'),
  v('badger', 'Badger Trail', 'pickup', 5.0, 1.88, 1.86, 0.32, 0.42, 'canvas', 3, 'bullbar'),
  v('blackfoot', 'Blackfoot High-Lift', 'pickup', 5.6, 2.12, 2.18, 0.52, 0.54, 'denim', 2, 'bullbar'),
  v('ogden', 'Ogden Hauler', 'van', 5.3, 2.0, 2.15, 0.2, 0.36, 'canvas', 4),
  v('foxglove', 'Foxglove Courier', 'van', 5.4, 2.02, 2.3, 0.2, 0.36, 'canvas', 4, 'rack'),
  v('redmile', 'Red Mile 350', 'coupe', 4.8, 1.9, 1.35, 0.14, 0.36, 'leather', 3),
  v('chinook', 'Chinook Turbo', 'coupe', 4.9, 1.92, 1.36, 0.14, 0.36, 'leather', 3, 'spoiler'),
  v('deerfoot', 'Deerfoot V8', 'coupe', 4.85, 1.94, 1.34, 0.13, 0.37, 'leather', 3),
  v('crowchild', 'Crowchild R', 'coupe', 4.6, 1.84, 1.38, 0.13, 0.35, 'denim', 3, 'spoiler'),
  v('northern', 'Northern Lights GT', 'coupe', 4.55, 1.88, 1.3, 0.12, 0.36, 'leather', 2),
  v('prairie', 'Prairie Falcon', 'super', 4.5, 1.98, 1.16, 0.1, 0.36, 'leather', 1),
  v('glacier', 'Glacier S', 'super', 4.6, 2.02, 1.12, 0.1, 0.37, 'leather', 1, 'spoiler'),
  v('peyto', 'Peyto 8', 'super', 4.55, 2.02, 1.14, 0.1, 0.37, 'leather', 1),
  v('puddle', 'Puddle 50', 'scooter', 1.8, 0.62, 1.1, 0.16, 0.24, 'leather', 2),
  v('switchback', 'Switchback 750', 'bike', 2.1, 0.66, 1.12, 0.18, 0.32, 'leather', 2),
  v('tenpeaks', 'Ten Peaks RR', 'bike', 2.05, 0.64, 1.14, 0.16, 0.32, 'leather', 2),
  v('medic', 'City Medic 12', 'box', 6.2, 2.2, 2.75, 0.26, 0.42, 'canvas', 1, 'medic', 0xf4f4f0),
  v('engine', 'Engine 9', 'box', 7.8, 2.4, 3.0, 0.3, 0.5, 'canvas', 1, 'ladder', 0xb3202a),
];

const TOTAL = STREET_VEHICLES.reduce((n, s) => n + s.weight, 0);
export function pickStreetVehicle(): StreetVehicle {
  let at = Math.random() * TOTAL;
  return STREET_VEHICLES.find((s) => (at -= s.weight) < 0) ?? STREET_VEHICLES[0];
}

/** Side view, front to back. Lengths are fractions of the car; heights are fractions between underside and roof. */
interface Side {
  nose: number;
  hood: number;
  belt: number;
  tail: number;
  /** Windscreen base, roof front, roof back, rear glass base. */
  cabin: [number, number, number, number];
  wheels: [number, number];
}
const SIDES: Record<Exclude<Body, 'bike' | 'scooter'>, Side> = {
  hatch: { nose: 0.4, hood: 0.5, belt: 0.56, tail: 0.56, cabin: [0.27, 0.42, 0.86, 0.97], wheels: [0.18, 0.83] },
  sedan: { nose: 0.4, hood: 0.52, belt: 0.58, tail: 0.56, cabin: [0.29, 0.42, 0.7, 0.84], wheels: [0.19, 0.8] },
  coupe: { nose: 0.38, hood: 0.52, belt: 0.58, tail: 0.6, cabin: [0.35, 0.5, 0.68, 0.88], wheels: [0.19, 0.8] },
  super: { nose: 0.26, hood: 0.46, belt: 0.58, tail: 0.64, cabin: [0.27, 0.47, 0.6, 0.86], wheels: [0.19, 0.8] },
  suv: { nose: 0.44, hood: 0.52, belt: 0.56, tail: 0.56, cabin: [0.27, 0.37, 0.92, 0.98], wheels: [0.18, 0.8] },
  pickup: { nose: 0.44, hood: 0.52, belt: 0.56, tail: 0.54, cabin: [0.27, 0.36, 0.57, 0.61], wheels: [0.18, 0.79] },
  van: { nose: 0.32, hood: 0.42, belt: 0.5, tail: 0.5, cabin: [0.11, 0.24, 0.98, 0.995], wheels: [0.17, 0.79] },
  box: { nose: 0.3, hood: 0.42, belt: 0.46, tail: 0.46, cabin: [0.04, 0.1, 0.27, 0.29], wheels: [0.17, 0.76] },
};

type Part = 'paint' | 'glass' | 'trim' | 'seat' | 'carbon' | 'rim' | 'head' | 'tail' | 'cloth' | 'white' | 'accent';
type Parts = Partial<Record<Part, THREE.BufferGeometry[]>>;
type Side2D = Array<[number, number]>;

const put = (parts: Parts, part: Part, g: THREE.BufferGeometry) => {
  const flat = g.index ? g.toNonIndexed() : g;
  (parts[part] ??= []).push(flat);
};
const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

/** Extrudes a side view across the car, centred on x. */
function across(shape: THREE.Shape, width: number, x = 0, bevel = 0): THREE.BufferGeometry {
  const depth = width - bevel * 2;
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 8 });
  return g.translate(0, 0, -depth / 2).rotateY(-Math.PI / 2).translate(x, 0, 0);
}
const poly = (points: Side2D) => new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)));

function wheel(parts: Parts, r: number, width: number, x: number, z: number): void {
  put(parts, 'trim', new THREE.CylinderGeometry(r, r, width, 18).rotateZ(Math.PI / 2).translate(x, r, z));
  put(parts, 'rim', new THREE.CylinderGeometry(r * 0.62, r * 0.62, width + 0.03, 12).rotateZ(Math.PI / 2).translate(x, r, z));
}

function carParts(s: StreetVehicle): Parts {
  const side = SIDES[s.body as keyof typeof SIDES];
  const parts: Parts = {};
  const z = (f: number) => (f - 0.5) * s.length;
  const y = (f: number) => s.clearance + (s.height - s.clearance) * f;
  const [a, b, c, d] = side.cabin.map(z);
  const [belt, roof] = [y(side.belt), s.height];
  const w = s.width;
  const arch = s.wheel * 1.16;

  // Body with wheel arches cut out
  const lower = new THREE.Shape();
  lower.moveTo(z(0.02), s.clearance + 0.04);
  for (const f of side.wheels) {
    const reach = Math.sqrt(Math.max(0.01, arch ** 2 - (s.wheel - s.clearance) ** 2));
    const start = Math.atan2(s.clearance - s.wheel, -reach);
    lower.lineTo(z(f) - reach, s.clearance);
    lower.absarc(z(f), s.wheel, arch, start < 0 ? start + Math.PI * 2 : start, Math.atan2(s.clearance - s.wheel, reach), true);
  }
  lower.lineTo(z(0.985), s.clearance + 0.06);
  lower.lineTo(z(1), y(side.tail * 0.7));
  lower.lineTo(z(0.985), y(side.tail));
  lower.lineTo(d, belt);
  lower.lineTo(a, belt);
  lower.quadraticCurveTo(z(side.cabin[0] * 0.5), y(side.hood + 0.03), z(0.025), y(side.nose));
  lower.lineTo(z(0), y(side.nose * 0.6));
  lower.closePath();
  put(parts, 'paint', across(lower, w, 0, 0.05));

  // Cabin: glass all round, painted roof and pillars
  const inner = w * 0.84;
  put(parts, 'glass', across(poly([[a + 0.04, belt - 0.03], [b, roof - 0.05], [c, roof - 0.05], [d - 0.04, belt - 0.03]]), inner));
  const solidRear = s.body === 'van';
  const lid = across(poly([[b - 0.06, roof - 0.07], [b + 0.04, roof - 0.005], [c - 0.04, roof], [c + 0.05, roof - 0.07]]), inner + 0.05, 0, 0.02);
  put(parts, s.extra === 'softtop' ? 'cloth' : s.body === 'super' ? 'carbon' : 'paint', lid);
  const mid = (b + c) / 2;
  for (const x of [-inner / 2, inner / 2]) {
    const pillar = (z0: number, z1: number, t: number) => across(poly([[z0, belt - 0.02], [z1, roof - 0.04], [z1 + t, roof - 0.04], [z0 + t, belt - 0.02]]), 0.05, x);
    put(parts, 'paint', pillar(a, b - 0.03, 0.09));
    put(parts, 'paint', pillar(d - 0.12, c - 0.08, 0.12));
    if (s.body !== 'coupe' && s.body !== 'super') put(parts, 'trim', pillar(mid, mid, 0.08));
    // Door handles and mirrors
    put(parts, 'trim', box(0.05, 0.035, 0.16, (Math.sign(x) * w) / 2, belt - 0.12, mid - 0.1));
    put(parts, 'paint', box(0.18, 0.12, 0.09, Math.sign(x) * (inner / 2 + 0.12), belt + 0.08, a + 0.3));
  }
  if (solidRear) put(parts, 'paint', across(poly([[mid - s.length * 0.12, belt - 0.02], [mid - s.length * 0.12, roof - 0.03], [c + 0.02, roof - 0.03], [d, belt - 0.02]]), inner + 0.06));

  // Seats show through the glass
  const row = (at: number) => {
    for (const x of [-0.24, 0.24]) {
      put(parts, 'seat', box(w * 0.26, 0.14, 0.5, x * w, belt - 0.02, at));
      put(parts, 'seat', box(w * 0.26, Math.min(0.62, roof - belt - 0.1), 0.13, x * w, belt + Math.min(0.62, roof - belt - 0.1) / 2, at + 0.27));
    }
  };
  row(a + (b - a) + Math.min(0.5, (c - b) * 0.3));
  if (s.body === 'sedan' || s.body === 'suv' || s.body === 'hatch') row(c - 0.45);

  // Bumpers, grille, lights
  const sport = s.body === 'super' || s.body === 'coupe';
  put(parts, sport ? 'carbon' : 'trim', box(w * 0.96, 0.12, 0.12, 0, s.clearance + 0.1, z(0) - 0.01));
  put(parts, sport ? 'carbon' : 'trim', box(w * 0.96, 0.14, 0.12, 0, s.clearance + 0.12, z(1)));
  put(parts, 'trim', box(w * 0.5, 0.14, 0.05, 0, y(side.nose * 0.55), z(0) - 0.04));
  for (const x of [-1, 1]) {
    put(parts, 'head', box(w * 0.2, 0.1, 0.07, x * w * 0.36, y(side.nose * 0.8), z(0.01) - 0.05));
    put(parts, 'tail', box(w * 0.2, 0.11, 0.06, x * w * 0.36, y(side.tail * 0.8), z(1) + 0.03));
    put(parts, 'trim', box(0.06, 0.07, (side.wheels[1] - side.wheels[0]) * s.length - arch * 2.1, (x * w) / 2, s.clearance + 0.05, z((side.wheels[0] + side.wheels[1]) / 2)));
    for (const f of side.wheels) wheel(parts, s.wheel, 0.23, x * (w / 2 - 0.09), z(f));
  }

  if (s.body === 'pickup') {
    const [start, end] = [d + 0.12, z(0.97)];
    const [m, l] = [(start + end) / 2, end - start];
    if (s.extra === 'tarp') put(parts, 'cloth', box(w * 0.9, 0.1, l, 0, belt + 0.05, m));
    else {
      put(parts, 'trim', box(w * 0.8, 0.02, l, 0, belt + 0.01, m));
      for (const x of [-1, 1]) put(parts, 'paint', box(0.07, 0.16, l, x * (w / 2 - 0.05), belt + 0.05, m));
      put(parts, 'paint', box(w * 0.95, 0.16, 0.07, 0, belt + 0.05, end));
    }
  }
  if (s.extra === 'spoiler') {
    put(parts, 'carbon', box(w * 0.86, 0.03, 0.26, 0, y(side.tail) + 0.24, z(0.95)));
    for (const x of [-0.3, 0.3]) put(parts, 'trim', box(0.04, 0.24, 0.1, x * w, y(side.tail) + 0.12, z(0.95)));
  }
  if (s.extra === 'bullbar') {
    for (const h of [0.18, 0.36]) put(parts, 'rim', box(w * 0.72, 0.05, 0.05, 0, s.clearance + h, z(0) - 0.16));
    for (const x of [-0.3, 0.3]) put(parts, 'rim', box(0.05, 0.34, 0.05, x * w, s.clearance + 0.26, z(0) - 0.15));
  }
  if (s.extra === 'rack') for (const f of [0.2, 0.5, 0.8]) put(parts, 'rim', box(inner, 0.04, 0.05, 0, roof + 0.07, b + (c - b) * f));
  if (s.body === 'box') {
    const [start, end] = [d + 0.06, z(0.99)];
    const [m, l] = [(start + end) / 2, end - start];
    put(parts, 'paint', box(w * 0.98, roof - belt + 0.1, l, 0, (roof + belt) / 2, m));
    for (const x of [-1, 1]) put(parts, s.extra === 'medic' ? 'accent' : 'white', box(0.02, 0.18, l * 0.98, x * w * 0.497, belt + 0.2, m));
    if (s.extra === 'medic') for (const x of [-1, 1]) {
      put(parts, 'accent', box(0.02, 0.7, 0.22, x * w * 0.498, belt + 0.85, m));
      put(parts, 'accent', box(0.02, 0.22, 0.7, x * w * 0.498, belt + 0.85, m));
    }
    if (s.extra === 'ladder') {
      for (const x of [-0.35, 0.35]) put(parts, 'rim', box(0.08, 0.1, l * 0.95, x, roof + 0.16, m));
      for (let k = 0; k < 11; k++) put(parts, 'rim', box(0.7, 0.05, 0.05, 0, roof + 0.16, start + 0.3 + (k * (l - 0.6)) / 10));
    }
    put(parts, 'tail', box(w * 0.5, 0.12, 0.2, 0, roof + 0.06, (b + c) / 2));
  }
  return parts;
}

function bikeParts(s: StreetVehicle): Parts {
  const parts: Parts = {};
  const half = s.length / 2 - s.wheel;
  const seat = s.height * 0.7;
  for (const e of [-half, half]) wheel(parts, s.wheel, 0.13, 0, e);
  if (s.body === 'scooter') {
    put(parts, 'paint', across(poly([[-half + 0.12, 0.2], [half + 0.1, 0.22], [half + 0.24, seat - 0.04], [0.08, seat - 0.06], [0, 0.34], [-half + 0.34, 0.32], [-half + 0.22, 0.86], [-half + 0.1, 0.88]]), 0.36, 0, 0.03));
  } else {
    put(parts, 'trim', box(0.3, 0.34, 0.5, 0, s.clearance + 0.24, -0.02));
    put(parts, 'paint', across(poly([[-half + 0.1, 0.62], [-0.5, 0.94], [-0.15, seat + 0.16], [0.18, seat], [half + 0.2, seat + 0.14], [0.45, 0.6], [0, 0.55]]), 0.24, 0, 0.04));
    put(parts, 'rim', new THREE.CylinderGeometry(0.05, 0.06, 0.7, 8).rotateX(Math.PI / 2 - 0.12).translate(0.2, 0.36, 0.5));
  }
  put(parts, 'seat', box(0.28, 0.09, 0.66, 0, seat + 0.03, 0.34));
  put(parts, 'rim', box(0.05, 0.62, 0.06, 0, s.wheel + 0.28, -half + 0.07));
  put(parts, 'trim', box(s.width, 0.04, 0.05, 0, s.height - 0.1, -half + 0.24));
  put(parts, 'head', box(0.18, 0.13, 0.07, 0, s.height - 0.24, -half + 0.05));
  put(parts, 'tail', box(0.16, 0.07, 0.06, 0, seat, half + 0.2));
  put(parts, 'glass', box(0.26, 0.2, 0.03, 0, s.height - 0.02, -half + 0.12));
  // Rider: jacket, jeans and helmet
  put(parts, 'cloth', box(0.42, 0.56, 0.26, 0, seat + 0.38, 0.16));
  for (const x of [-0.17, 0.17]) {
    put(parts, 'cloth', box(0.11, 0.1, 0.52, x * 1.35, seat + 0.46, -0.16));
    put(parts, 'cloth', box(0.14, 0.15, 0.44, x, seat + 0.05, -0.02));
    put(parts, 'cloth', box(0.13, 0.46, 0.14, x, seat - 0.2, -0.16));
  }
  put(parts, 'accent', new THREE.SphereGeometry(0.17, 12, 9).translate(0, seat + 0.83, 0.13));
  return parts;
}

let shared: Record<Exclude<Part, 'paint' | 'seat' | 'cloth'>, THREE.Material> & Record<StreetVehicle['seats'], THREE.Material> | null = null;
const paints = new Map<number, THREE.Material>();
const models = new Map<string, Partial<Record<Part, THREE.BufferGeometry>>>();

function materials() {
  if (shared) return shared;
  const surface = (name: string, repeat: number, color: number, metalness: number) => pbr(name, repeat, { vertexColors: false, color, metalness });
  shared = {
    glass: new THREE.MeshStandardMaterial({ color: 0x1d2f3c, roughness: 0.08, metalness: 0.6, transparent: true, opacity: 0.62 }),
    trim: new THREE.MeshStandardMaterial({ color: 0x1b1e21, roughness: 0.82, metalness: 0.1 }),
    carbon: surface('carbon', 3, 0x5a5e63, 0),
    rim: surface('steel', 1, 0xe3e8ec, 0),
    denim: surface('denim', 1.5, 0x5f7fa8, 0),
    canvas: surface('canvas', 1.2, 0xc2ad86, 0),
    leather: surface('leather', 1.5, 0x9a6238, 0),
    head: new THREE.MeshStandardMaterial({ color: 0xfff0c4, emissive: 0xffd278, emissiveIntensity: 1.1 }),
    tail: new THREE.MeshStandardMaterial({ color: 0xc92a2a, emissive: 0xff2b2b, emissiveIntensity: 0.8 }),
    white: new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.5 }),
    accent: new THREE.MeshStandardMaterial({ color: 0x1f6fb5, roughness: 0.35 }),
  };
  return shared;
}

/** Builds one vehicle facing -Z with its wheels on y = 0. Shapes and materials are shared, so do not dispose them. */
export function createStreetVehicle(s: StreetVehicle, colorHex: number): TrafficCarRig {
  let model = models.get(s.id);
  if (!model) {
    model = {};
    const parts = s.body === 'bike' || s.body === 'scooter' ? bikeParts(s) : carParts(s);
    for (const [part, list] of Object.entries(parts) as Array<[Part, THREE.BufferGeometry[]]>) model[part] = mergeGeometries(list);
    models.set(s.id, model);
  }
  const color = s.paint ?? colorHex;
  let paint = paints.get(color);
  if (!paint) paints.set(color, (paint = new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.4, envMapIntensity: 1.3 })));
  const m = materials();
  const group = new THREE.Group();
  group.name = s.name;
  for (const [part, geometry] of Object.entries(model) as Array<[Part, THREE.BufferGeometry]>) {
    const mesh = new THREE.Mesh(geometry, part === 'paint' ? paint : part === 'seat' ? m[s.seats] : part === 'cloth' ? (s.extra ? m.canvas : m.denim) : m[part]);
    mesh.castShadow = part === 'paint' || part === 'cloth';
    group.add(mesh);
  }
  return { group };
}
