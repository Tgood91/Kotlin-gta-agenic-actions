import * as THREE from 'three';
import { addWheels, carBody, CarShape, carWheel } from './carBody';
import { paint } from './carModels';
import { Baked, Kit, meshes, Pair, Surface } from './gear';
import type { TrafficCarRig } from './rigs';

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

/** Side view: heights as fractions between underside and roof, lengths as fractions of the car. */
interface Side {
  hood: number;
  belt: number;
  /** Windscreen base, roof front, roof back, rear glass base. */
  cabin: [number, number, number, number];
  wheels: Pair;
  look: Partial<CarShape>;
}
const SIDES: Record<Exclude<Body, 'bike' | 'scooter'>, Side> = {
  hatch: { hood: 0.44, belt: 0.58, cabin: [0.27, 0.42, 0.84, 0.95], wheels: [0.19, 0.83], look: { lamp: 'swept', spokes: 6 } },
  sedan: { hood: 0.44, belt: 0.59, cabin: [0.29, 0.43, 0.69, 0.84], wheels: [0.19, 0.79], look: { lamp: 'swept', spokes: 10 } },
  coupe: { hood: 0.46, belt: 0.61, cabin: [0.34, 0.5, 0.67, 0.88], wheels: [0.2, 0.79], look: { lamp: 'slim', lights: 'bar', sport: true, flares: true, rim: 'darkAlloy', spokes: 5 } },
  super: { hood: 0.38, belt: 0.6, cabin: [0.25, 0.46, 0.6, 0.9], wheels: [0.2, 0.79], look: { lamp: 'bar', lights: 'bar', sport: true, flares: true, rim: 'darkAlloy', roofPanel: 'carbon', wing: 'lip', spokes: 5 } },
  suv: { hood: 0.47, belt: 0.58, cabin: [0.27, 0.37, 0.88, 0.96], wheels: [0.18, 0.79], look: { lamp: 'tall', flares: true, spokes: 6 } },
  pickup: { hood: 0.47, belt: 0.58, cabin: [0.29, 0.38, 0.57, 0.61], wheels: [0.19, 0.79], look: { lamp: 'tall', bed: true, flares: true, spokes: 6 } },
  van: { hood: 0.38, belt: 0.52, cabin: [0.13, 0.25, 0.95, 0.975], wheels: [0.17, 0.79], look: { doors: 2, lamp: 'tall', panelVan: true, top: 0.9, spokes: 6 } },
  box: { hood: 0.33, belt: 0.45, cabin: [0.07, 0.12, 0.27, 0.29], wheels: [0.15, 0.76], look: { doors: 2, lamp: 'tall', bed: true, top: 0.9, spokes: 6 } },
};
const SEATS: Record<StreetVehicle['seats'], Surface> = { denim: 'jeans', canvas: 'canvas', leather: 'leather' };

function carParts(k: Kit, s: StreetVehicle): void {
  const side = SIDES[s.body as keyof typeof SIDES];
  const y = (f: number) => s.clearance + (s.height - s.clearance) * f;
  const [a, b, c, d] = side.cabin.map((f) => f * s.length);
  const belt = y(side.belt);
  const shape: CarShape = {
    length: s.length, width: s.width, height: s.height, clearance: s.clearance, wheel: s.wheel, axles: side.wheels.map((f) => f * s.length),
    hood: y(side.hood), cowl: [a, belt], roof: [b, c], deck: [d, belt + 0.02], doors: s.body === 'coupe' || s.body === 'super' ? 2 : 4, seat: SEATS[s.seats], ...side.look,
  };
  if (s.extra === 'softtop') shape.roofPanel = 'canvas';
  if (s.extra === 'spoiler') shape.wing = 'tall';
  carBody(k, shape, 'far');
  addWheels(k, shape, 'far');

  const [w, front, roof] = [s.width, -s.length / 2, s.height];
  if (s.extra === 'tarp') k.box('canvas', w * 0.9, 0.07, s.length - d - 0.12, 0, belt + 0.05, (d + s.length) / 2 + front);
  if (s.extra === 'bullbar') {
    for (const h of [0.2, 0.44]) k.box('gunmetal', w * 0.66, 0.05, 0.05, 0, s.clearance + h, front - 0.14);
    for (const x of [-0.26, 0.26]) k.box('gunmetal', 0.05, 0.42, 0.05, x * w, s.clearance + 0.3, front - 0.13);
  }
  if (s.extra === 'rack') for (const f of [0.2, 0.5, 0.8]) k.box('gunmetal', w * 0.76, 0.04, 0.05, 0, roof + 0.05, b + (c - b) * f + front);
  if (s.body === 'box') {
    const [start, end] = [d + 0.1 + front, s.length / 2 - 0.05];
    const [m, l] = [(start + end) / 2, end - start];
    const band: Surface = s.extra === 'medic' ? 'blue' : 'white';
    k.box('paint', w * 0.98, roof - belt + 0.42, l, 0, (roof + belt) / 2 - 0.16, m);
    for (const x of [-1, 1]) k.box(band, 0.02, 0.18, l * 0.98, x * w * 0.492, belt + 0.2, m);
    if (s.extra === 'medic') for (const x of [-1, 1]) k.box('blue', 0.02, 0.7, 0.22, x * w * 0.493, belt + 0.85, m).box('blue', 0.02, 0.22, 0.7, x * w * 0.493, belt + 0.85, m);
    if (s.extra === 'ladder') {
      for (const x of [-0.35, 0.35]) k.box('alloy', 0.08, 0.1, l * 0.95, x, roof + 0.16, m);
      for (let i = 0; i < 11; i++) k.box('alloy', 0.7, 0.05, 0.05, 0, roof + 0.16, start + 0.3 + (i * (l - 0.6)) / 10);
    }
    k.box('tail', w * 0.5, 0.12, 0.2, 0, roof + 0.06, (b + c) / 2 + front);
  }
}

function bikeParts(k: Kit, s: StreetVehicle): void {
  const half = s.length / 2 - s.wheel;
  const seat = s.height * 0.7;
  const wheel = carWheel(s.wheel, 0.13, s.body === 'bike' ? 'darkAlloy' : 'alloy', 5, 'far')[1];
  for (const z of [-half, half]) for (const [f, g] of wheel) k.add(f, g.clone().translate(0, s.wheel, z), true);
  if (s.body === 'scooter') {
    k.side('paint', [[half - 0.12, 0.2], [-half - 0.1, 0.22], [-half - 0.24, seat - 0.04], [-0.08, seat - 0.06], [0, 0.34], [half - 0.34, 0.32], [half - 0.22, 0.86], [half - 0.1, 0.88]], 0.36, 0, 0.03);
  } else {
    k.box('gunmetal', 0.3, 0.34, 0.5, 0, s.clearance + 0.24, -0.02);
    k.side('paint', [[half - 0.1, 0.62], [0.5, 0.94], [0.15, seat + 0.16], [-0.18, seat], [-half - 0.2, seat + 0.14], [-0.45, 0.6], [0, 0.55]], 0.24, 0, 0.04);
    k.add('stainless', new THREE.CylinderGeometry(0.05, 0.06, 0.7, 10).rotateX(Math.PI / 2 - 0.12).translate(0.2, 0.36, 0.5));
  }
  k.box('leather', 0.28, 0.09, 0.66, 0, seat + 0.03, 0.34);
  for (const x of [-0.09, 0.09]) k.box('alloy', 0.035, 0.62, 0.05, x, s.wheel + 0.28, -half + 0.07, -0.2);
  k.box('black', s.width, 0.04, 0.05, 0, s.height - 0.1, -half + 0.24).box('head', 0.18, 0.13, 0.07, 0, s.height - 0.24, -half + 0.05).box('tail', 0.16, 0.07, 0.06, 0, seat, half + 0.2);
  k.box('glass', 0.26, 0.2, 0.03, 0, s.height - 0.02, -half + 0.12);
  // Rider: jacket, jeans, boots and helmet
  k.box('knit', 0.42, 0.56, 0.26, 0, seat + 0.38, 0.16);
  for (const x of [-0.17, 0.17]) k.box('knit', 0.11, 0.1, 0.52, x * 1.35, seat + 0.46, -0.16).box('jeans', 0.14, 0.15, 0.44, x, seat + 0.05, -0.02).box('jeans', 0.13, 0.4, 0.14, x, seat - 0.18, -0.16).box('boot', 0.12, 0.12, 0.26, x, seat - 0.42, -0.22);
  k.add('blue', new THREE.SphereGeometry(0.17, 14, 10).translate(0, seat + 0.83, 0.13)).box('glass', 0.26, 0.11, 0.05, 0, seat + 0.84, -0.03);
}

const models = new Map<string, Baked>();
/** Builds one vehicle facing -Z with its wheels on y = 0. Shapes and materials are shared, so do not dispose them. */
export function createStreetVehicle(s: StreetVehicle, colorHex: number): TrafficCarRig {
  let model = models.get(s.id);
  if (!model) {
    const k = new Kit();
    if (s.body === 'bike' || s.body === 'scooter') bikeParts(k, s);
    else carParts(k, s);
    models.set(s.id, (model = k.bake()));
  }
  const group = meshes(model, paint(s.paint ?? colorHex));
  group.name = s.name;
  // Only the big shapes throw a shadow
  for (const mesh of group.children) mesh.castShadow = (mesh as THREE.Mesh).material === paint(s.paint ?? colorHex) || (mesh as THREE.Mesh).geometry === model.find(([f]) => f === 'tyre')?.[1];
  return { group };
}
