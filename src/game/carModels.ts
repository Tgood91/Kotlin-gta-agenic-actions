import * as THREE from 'three';
import { addWheels, carBody, CarShape, carWheel, Detail } from './carBody';
import { Baked, Kit, meshes, Surface } from './gear';
import { createShowroomCar } from './showroomModel';
import type { VehicleId } from './types';

// ---- Paint ----
const paints = new Map<string, THREE.MeshStandardMaterial>();
/** Car paint. `clear` adds a lacquer layer; it costs more, so only the player and the showroom use it. */
export function paint(color: THREE.ColorRepresentation, clear = false): THREE.MeshStandardMaterial {
  const key = `${new THREE.Color(color).getHexString()}${clear}`;
  let m = paints.get(key);
  if (!m) paints.set(key, (m = clear ? lacquer(color) : new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.35, envMapIntensity: 1.25 })));
  return m;
}
export const lacquer = (color: THREE.ColorRepresentation) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, metalness: 0.45, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.2 });

// ---- Garage vehicles ----
type Extra = 'bullbar' | 'rack' | 'lightbar' | 'awning' | 'tracks' | 'box';
type Garage = CarShape & { extras?: Extra[] };
export const GARAGE_SHAPES: Record<VehicleId, Garage> = {
  chinook_pickup: { length: 5.3, width: 2.06, height: 1.96, clearance: 0.4, axles: [1.02, 4.16], wheel: 0.47, tyre: 0.32, hood: 1.12, cowl: [1.66, 1.26], roof: [2.16, 3.2], deck: [3.42, 1.28], doors: 4, bed: true, flares: true, lamp: 'tall', rim: 'darkAlloy', spokes: 8, extras: ['bullbar', 'lightbar'] },
  banff_rally: { length: 4.42, width: 1.86, height: 1.46, clearance: 0.2, axles: [0.9, 3.5], wheel: 0.34, tyre: 0.25, hood: 0.74, cowl: [1.3, 0.97], roof: [1.95, 3.0], deck: [3.68, 1.07], doors: 4, flares: true, wing: 'tall', scoop: true, sport: true, stripe: 'white', lamp: 'tall', rim: 'gold', spokes: 10, seat: 'canvas' },
  bow_interceptor: { length: 4.9, width: 1.95, height: 1.4, clearance: 0.16, axles: [0.96, 3.88], wheel: 0.36, tyre: 0.28, hood: 0.78, cowl: [1.62, 0.99], roof: [2.4, 3.3], deck: [4.3, 1.06], doors: 2, flares: true, wing: 'lip', scoop: true, sport: true, lamp: 'slim', lights: 'bar', rim: 'darkAlloy', spokes: 5 },
  stampede_rig: { length: 6.0, width: 2.14, height: 2.2, clearance: 0.52, axles: [1.08, 3.75, 4.95], wheel: 0.54, tyre: 0.36, hood: 1.3, cowl: [1.7, 1.46], roof: [2.12, 2.86], deck: [3.02, 1.46], doors: 2, bed: true, flares: true, lamp: 'tall', rim: 'stainless', spokes: 8, seat: 'leather', extras: ['bullbar', 'lightbar'] },
  kananaskis_snowcat: { length: 5.0, width: 2.3, height: 2.35, clearance: 0.6, axles: [0.95, 2.5, 4.05], wheel: 0.44, tyre: 0.4, hood: 1.22, cowl: [1.1, 1.42], roof: [1.42, 3.5], deck: [3.75, 1.42], doors: 4, top: 0.86, lamp: 'tall', rim: 'darkAlloy', spokes: 6, seat: 'canvas', extras: ['tracks', 'rack', 'lightbar'] },
  zipzapGT: { length: 4.5, width: 1.96, height: 1.24, clearance: 0.13, axles: [0.9, 3.6], wheel: 0.36, tyre: 0.29, hood: 0.62, cowl: [1.22, 0.86], roof: [2.12, 2.78], deck: [4.05, 0.95], doors: 2, flares: true, wing: 'lip', sport: true, electric: true, lamp: 'bar', lights: 'bar', rim: 'darkAlloy', spokes: 5 },
  tummyTruck: { length: 6.1, width: 2.2, height: 2.35, clearance: 0.3, axles: [1.0, 4.65], wheel: 0.4, tyre: 0.28, hood: 1.02, cowl: [0.78, 1.3], roof: [1.36, 5.7], deck: [5.86, 1.3], doors: 2, panelVan: true, top: 0.92, lamp: 'tall', rim: 'cream', spokes: 6, extras: ['awning'] },
  nightRunner: { length: 4.95, width: 1.98, height: 1.34, clearance: 0.14, axles: [0.98, 3.92], wheel: 0.37, tyre: 0.3, hood: 0.76, cowl: [1.7, 0.98], roof: [2.5, 3.2], deck: [4.4, 1.05], doors: 2, flares: true, wing: 'low', sport: true, lamp: 'bar', lights: 'bar', rim: 'black', spokes: 10, hoodPanel: 'carbon', roofPanel: 'carbon' },
  grt777: { length: 4.65, width: 1.95, height: 1.35, clearance: 0.12, axles: [0.94, 3.68], wheel: 0.36, tyre: 0.3, hood: 0.73, cowl: [1.45, 0.96], roof: [2.16, 2.96], deck: [3.95, 1.05], doors: 2, flares: true, wing: 'gt', sport: true, stripe: 'black', lamp: 'swept', lights: 'round', rim: 'bronze', spokes: 6 },
};

function addExtras(k: Kit, c: CarShape, extras: Extra[]): void {
  const [half, nose] = [c.width / 2, -c.length / 2];
  const roof = c.width * (c.top ?? 0.8);
  const mid = (c.roof[0] + c.roof[1]) / 2 + nose;
  for (const extra of extras) {
    if (extra === 'bullbar') {
      const pipe = (y: number, w: number) => k.add('gunmetal', new THREE.CylinderGeometry(0.032, 0.032, w, 10).rotateZ(Math.PI / 2).translate(0, y, nose - 0.17));
      pipe(c.clearance + 0.16, c.width * 0.74);
      pipe(c.hood - 0.04, c.width * 0.5);
      for (const s of [-1, 1]) {
        k.side('gunmetal', [[-nose + 0.0, c.clearance + 0.06], [-nose + 0.2, c.clearance + 0.1], [-nose + 0.2, c.hood - 0.02], [-nose + 0.15, c.hood - 0.02], [-nose + 0.14, c.clearance + 0.22], [-nose + 0.0, c.clearance + 0.2]], 0.045, s * c.width * 0.24, 0.006);
        k.add('gunmetal', new THREE.CylinderGeometry(0.075, 0.06, 0.07, 16).rotateX(-Math.PI / 2).translate(s * c.width * 0.13, c.clearance + 0.32, nose - 0.17)).add('head', new THREE.CylinderGeometry(0.066, 0.066, 0.01, 16).rotateX(Math.PI / 2).translate(s * c.width * 0.13, c.clearance + 0.32, nose - 0.208));
      }
    }
    if (extra === 'lightbar') {
      const z = c.roof[0] + nose + 0.06;
      k.box('black', roof * 0.72, 0.085, 0.09, 0, c.height + 0.09, z);
      for (let i = 0; i < 6; i++) k.box('head', roof * 0.1, 0.055, 0.02, (i - 2.5) * roof * 0.115, c.height + 0.09, z - 0.045);
      for (const s of [-1, 1]) k.box('black', 0.03, 0.08, 0.05, s * roof * 0.3, c.height + 0.04, z);
    }
    if (extra === 'rack') {
      const l = c.roof[1] - c.roof[0] - 0.2;
      for (const s of [-1, 1]) k.box('gunmetal', 0.035, 0.035, l, s * roof * 0.42, c.height + 0.1, mid).box('gunmetal', 0.035, 0.1, 0.035, s * roof * 0.42, c.height + 0.05, mid - l * 0.4).box('gunmetal', 0.035, 0.1, 0.035, s * roof * 0.42, c.height + 0.05, mid + l * 0.4);
      for (let i = 0; i < 4; i++) k.box('gunmetal', roof * 0.84, 0.025, 0.035, 0, c.height + 0.1, mid + (i / 3 - 0.5) * l);
    }
    if (extra === 'awning') {
      // Serving hatch on the right with a striped awning, counter and menu board
      const [x, z, l] = [half, 0.35, 2.3];
      k.box('black', 0.02, 0.72, l, x * 0.985, 1.66, z).box('head', 0.012, 0.05, l * 0.9, x * 0.99, 1.97, z).box('stainless', 0.34, 0.035, l, x + 0.13, 1.28, z);
      for (let i = 0; i < 10; i++) k.add(i % 2 ? 'cream' : 'signal', new THREE.BoxGeometry(0.72, 0.025, l / 10).rotateZ(-0.38).translate(x + 0.3, 2.0, z + ((i - 4.5) * l) / 10));
      k.box('walnut', 0.03, 0.6, 0.5, x * 0.99, 1.64, z + 1.5).box('signal', c.width * 0.9, 0.24, 0.05, 0, c.height + 0.13, mid - 1.4).box('cream', c.width * 0.8, 0.12, 0.012, 0, c.height + 0.13, mid - 1.43);
      k.add('stainless', new THREE.CylinderGeometry(0.13, 0.13, 0.32, 14).translate(-0.4, c.height + 0.16, 1.3));
    }
    if (extra === 'tracks') {
      const [z0, z1, r] = [c.axles[0] + nose, c.axles[c.axles.length - 1] + nose, c.wheel + 0.05];
      for (const s of [-1, 1]) {
        const x = s * (half - 0.2 + 0.005);
        for (const y of [0.025, c.wheel * 2 + 0.025]) k.box('black', 0.42, 0.05, z1 - z0, x, y, (z0 + z1) / 2);
        for (const [z, turn] of [[z0, -Math.PI / 2], [z1, Math.PI / 2]]) k.add('black', new THREE.CylinderGeometry(r, r, 0.42, 20, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(turn).translate(x, c.wheel, z));
        for (let i = 0; i <= 14; i++) for (const y of [0.012, c.wheel * 2 + 0.06]) k.box('gunmetal', 0.44, 0.04, 0.05, x, y, z0 + ((z1 - z0) * i) / 14);
      }
    }
  }
}

export interface CarParts {
  shape: CarShape;
  body: Baked;
  wheels: [Baked, Baked];
}
const garage = new Map<VehicleId, CarParts>();
/** Body and wheels apart, so the wheels can steer and spin. */
export function garageCar(id: VehicleId): CarParts {
  let parts = garage.get(id);
  if (!parts) {
    const shape: Garage = id.startsWith('market:') ? MARKET_CARS[id.slice(7)].shape : GARAGE_SHAPES[id];
    const k = new Kit();
    carBody(k, shape, 'near');
    addExtras(k, shape, shape.extras ?? []);
    garage.set(id, (parts = { shape, body: k.bake(), wheels: carWheel(shape.wheel, shape.tyre ?? 0.24, shape.rim, shape.spokes, 'near', !!shape.bed) }));
  }
  return parts;
}

// ---- Whole cars, for traffic and the showroom ----
const whole = new Map<string, Baked>();
export function stillCar(key: string, shape: CarShape, detail: Detail, more?: (k: Kit) => void): Baked {
  const name = `${key}:${detail}`;
  let baked = whole.get(name);
  if (!baked) {
    const k = new Kit();
    carBody(k, shape, detail);
    addWheels(k, shape, detail);
    more?.(k);
    whole.set(name, (baked = k.bake()));
  }
  return baked;
}

// ---- Marketplace cars ----
interface Listed { shape: CarShape; paint: number }
const base = { clearance: 0.14, wheel: 0.32, tyre: 0.23, sport: true } as const;
const car = (length: number, width: number, height: number, wheelbase: number, nose: number, hood: number, cowl: [number, number], roof: [number, number], deck: [number, number], doors: 2 | 4, lamp: CarShape['lamp'], lights: CarShape['lights'], more: Partial<CarShape> = {}): CarShape =>
  ({ ...base, length, width, height, axles: [nose, nose + wheelbase], hood, cowl, roof, deck, doors, lamp, lights, ...more });

const legacy = car(4.51, 1.69, 1.395, 2.58, 0.9, 0.7, [1.36, 0.93], [1.99, 3.08], [3.75, 1.0], 4, 'slim', 'block');
const gc8 = car(4.35, 1.69, 1.405, 2.52, 0.85, 0.7, [1.29, 0.93], [1.9, 2.95], [3.6, 1.01], 4, 'slim', 'block');
const gdb = car(4.415, 1.74, 1.43, 2.535, 0.88, 0.74, [1.28, 0.96], [1.93, 3.0], [3.68, 1.06], 4, 'tall', 'block');
const gvb = car(4.58, 1.795, 1.465, 2.625, 0.93, 0.77, [1.3, 0.99], [2.01, 3.12], [3.86, 1.1], 4, 'swept', 'block', { wheel: 0.33 });
const vab = car(4.635, 1.795, 1.47, 2.65, 0.94, 0.77, [1.26, 1.0], [2.02, 3.17], [3.92, 1.11], 4, 'swept', 'block', { wheel: 0.33 });
const grb = car(4.415, 1.795, 1.465, 2.62, 0.93, 0.77, [1.3, 0.99], [2.01, 3.42], [4.18, 1.06], 4, 'swept', 'block', { wheel: 0.33 });
const r32 = car(4.545, 1.755, 1.34, 2.615, 0.88, 0.69, [1.5, 0.91], [2.16, 2.98], [3.74, 0.98], 2, 'slim', 'round');
const r33 = car(4.675, 1.78, 1.36, 2.72, 0.9, 0.69, [1.52, 0.92], [2.2, 3.07], [3.88, 1.0], 2, 'slim', 'round');
const r34 = car(4.6, 1.785, 1.36, 2.665, 0.88, 0.73, [1.53, 0.94], [2.16, 3.01], [3.78, 1.03], 2, 'tall', 'round', { wheel: 0.33 });
const s14 = car(4.5, 1.73, 1.295, 2.525, 0.92, 0.66, [1.5, 0.89], [2.13, 2.85], [3.68, 0.96], 2, 'slim', 'block');
const z33 = car(4.42, 1.815, 1.305, 2.65, 0.83, 0.7, [1.37, 0.94], [2.11, 2.62], [3.96, 0.96], 2, 'tall', 'block', { wheel: 0.33 });
const z34 = car(4.33, 1.87, 1.315, 2.55, 0.84, 0.71, [1.31, 0.95], [2.04, 2.56], [3.87, 0.98], 2, 'swept', 'block', { wheel: 0.34 });
const r35 = car(4.69, 1.895, 1.37, 2.78, 0.95, 0.75, [1.43, 0.96], [2.15, 2.95], [4.0, 1.06], 2, 'swept', 'round', { wheel: 0.355, tyre: 0.28 });
const s13 = car(4.47, 1.69, 1.29, 2.475, 0.93, 0.65, [1.47, 0.88], [2.1, 2.79], [3.64, 0.95], 2, 'slim', 'block');
const st205 = car(4.42, 1.75, 1.305, 2.535, 0.95, 0.68, [1.44, 0.9], [2.09, 2.75], [3.85, 0.99], 2, 'tall', 'block');
const ba5 = car(4.51, 1.695, 1.295, 2.565, 0.91, 0.66, [1.42, 0.88], [2.05, 2.93], [3.69, 0.95], 2, 'slim', 'block');
const e39 = car(4.56, 1.695, 1.44, 2.6, 0.9, 0.74, [1.33, 0.96], [1.95, 3.08], [3.73, 1.04], 4, 'slim', 'block');
const gto = car(4.555, 1.84, 1.285, 2.47, 1.01, 0.67, [1.53, 0.89], [2.18, 2.8], [3.96, 0.98], 2, 'slim', 'block', { wheel: 0.33 });
const ef8 = car(3.8, 1.675, 1.27, 2.3, 0.79, 0.67, [1.2, 0.89], [1.81, 2.48], [3.58, 0.96], 2, 'slim', 'block', { wheel: 0.295 });
const cz4 = car(4.495, 1.81, 1.48, 2.65, 0.9, 0.79, [1.26, 1.01], [1.97, 3.08], [3.82, 1.11], 4, 'swept', 'block', { wheel: 0.33 });
const d33 = car(4.38, 1.745, 1.265, 2.51, 0.95, 0.65, [1.43, 0.87], [2.07, 2.65], [3.83, 0.96], 2, 'swept', 'block');

const list = (shape: CarShape, color: number, rim: Surface, spokes: number, wing: CarShape['wing'], more: Partial<CarShape> = {}): Listed => ({ shape: { ...shape, rim, spokes, wing, ...more }, paint: color });
const [BLUE, WHITE, SILVER, BLACK, GREY, YELLOW, RED] = [0x1f4fa8, 0xe9ecea, 0xa9b3ba, 0x1c1f25, 0x59626d, 0xe3b51d, 0xb8252c];
const wide = { flares: true };
/** The 36 cars sold in the marketplace, by model id: shape and paint only. Prices and stock live with the listings. */
export const MARKET_CARS: Record<string, Listed> = {
  'legacy-rs-ra-bc5': list(legacy, WHITE, 'alloy', 5, 'low', { scoop: true }),
  'skyline-nismo-bnr32': list(r32, GREY, 'alloy', 5, 'tall', wide),
  'impreza-sti-gc8': list(gc8, BLUE, 'gold', 6, 'low', { scoop: true }),
  'silvia-270r-s14': list(s14, BLACK, 'alloy', 5, 'tall', { stripe: 'stripe' }),
  'skyline-400r-bcnr33': list(r33, 0xe8b91c, 'alloy', 6, 'tall', { ...wide, stripe: 'stripe' }),
  'impreza-22b-gc8': list({ ...gc8, doors: 2 }, BLUE, 'gold', 10, 'tall', { ...wide, scoop: true }),
  'impreza-s201-gc8': list(gc8, SILVER, 'white', 10, 'gt', { scoop: true }),
  'impreza-s202-gdb': list(gdb, 0xd8c33a, 'gold', 6, 'gt', { scoop: true }),
  'impreza-s203-gdb': list(gdb, GREY, 'alloy', 10, 'low', { scoop: true }),
  'impreza-s204-gdb': list(gdb, BLUE, 'alloy', 10, 'low', { scoop: true }),
  'skyline-ztune-bnr34': list(r34, SILVER, 'darkAlloy', 6, 'gt', wide),
  'fairlady-380rs-z33': list(z33, WHITE, 'darkAlloy', 5, 'tall', { stripe: 'stripe' }),
  'impreza-r205-grb': list(grb, BLUE, 'darkAlloy', 5, 'roof', { ...wide, scoop: true }),
  'impreza-s206-gvb': list(gvb, WHITE, 'darkAlloy', 10, 'gt', { ...wide, scoop: true }),
  'fairlady-nismo-z34': list(z34, RED, 'alloy', 5, 'tall', wide),
  'gtr-nismo-r35': list(r35, WHITE, 'darkAlloy', 6, 'gt', { ...wide, stripe: 'stripe' }),
  'wrx-s207-vab': list(vab, YELLOW, 'darkAlloy', 10, 'low', { ...wide, scoop: true }),
  'wrx-s208-vab': list(vab, GREY, 'alloy', 10, 'gt', { ...wide, scoop: true }),
  'wrx-ej20-final-vab': list(vab, BLUE, 'gold', 10, 'tall', { ...wide, scoop: true, stripe: 'stripe' }),
  'gtr-nismo-se-r35': list(r35, 0x747c82, 'black', 6, 'gt', { ...wide, stripe: 'stripe', hoodPanel: 'carbon' }),
  'silvia-s13': list(s13, 0x2f8f86, 'white', 5, 'low'),
  'celica-st205': list(st205, WHITE, 'alloy', 6, 'tall', { scoop: true }),
  'prelude-ba5': list(ba5, RED, 'alloy', 10, 'low'),
  'galant-vr4': list(e39, 0x3b5a48, 'alloy', 5, 'low'),
  '3000gt-vr4': list(gto, 0xc4262e, 'alloy', 5, 'tall'),
  'skyline-bnr32': list(r32, BLACK, 'bronze', 6, 'tall', wide),
  'crx-ef8': list(ef8, YELLOW, 'white', 5, 'roof', wide),
  'skyline-bnr34': list(r34, BLUE, 'bronze', 6, 'tall', wide),
  'lancer-evo-x-ralliart': list(cz4, WHITE, 'darkAlloy', 10, 'gt', { ...wide, hoodPanel: 'carbon', slashes: true }),
  'eclipse-gsx-d33a': list(d33, 0x6fae2e, 'white', 5, 'tall'),
  'rx7-fd3s': list(car(4.285, 1.76, 1.23, 2.425, 0.91, 0.58, [1.42, 0.84], [2.08, 2.62], [3.62, 0.94], 2, 'slim', 'round'), RED, 'alloy', 5, 'low'),
  'bmw-e30-m50': list(car(4.325, 1.645, 1.38, 2.57, 0.75, 0.74, [1.42, 0.93], [1.95, 2.95], [3.55, 0.96], 2, 'tall', 'block', { sport: false }), 0x2b3f73, 'alloy', 10, 'lip'),
  'mercedes-r170': list(car(4.01, 1.715, 1.28, 2.4, 0.79, 0.72, [1.5, 0.93], [2.02, 2.55], [3.1, 0.98], 2, 'swept', 'block'), SILVER, 'alloy', 5, 'lip'),
  'toyota-hilux': list(car(4.7, 1.69, 1.79, 2.84, 0.74, 1.02, [1.28, 1.14], [1.72, 2.5], [2.68, 1.14], 2, 'tall', 'block', { bed: true, clearance: 0.36, wheel: 0.38, sport: false }), WHITE, 'white', 8, undefined, wide),
  'nissan-280sx': list(car(4.42, 1.69, 1.295, 2.32, 0.95, 0.66, [1.62, 0.9], [2.28, 2.9], [3.95, 0.95], 2, 'tall', 'block', { sport: false }), 0x8a5a2b, 'alloy', 5, 'lip'),
  'mazda-rx8-13b-msp': list(car(4.435, 1.77, 1.34, 2.7, 0.83, 0.68, [1.38, 0.92], [2.08, 2.85], [3.78, 1.0], 4, 'swept', 'round', { wheel: 0.33 }), 0xc4262e, 'darkAlloy', 5, 'low'),
};
export function createMarketCar(id: string): THREE.Group | null {
  const entry = MARKET_CARS[id];
  return entry ? meshes(stillCar(`market-${id}`, entry.shape, 'near'), paint(entry.paint, true)) : null;
}
// ---- Aftermarket catalogue: the cars in data/vehicles.lua, by id ----
const AFTERMARKET_SHAPES: Record<string, Listed> = {
  rx7_fd3s: MARKET_CARS['rx7-fd3s'],
  bmw_e30_m50: MARKET_CARS['bmw-e30-m50'],
  mercedes_r170: MARKET_CARS['mercedes-r170'],
  toyota_hilux: MARKET_CARS['toyota-hilux'],
  nissan_280sx: MARKET_CARS['nissan-280sx'],
  lancer_evo_x_ralliart: MARKET_CARS['lancer-evo-x-ralliart'],
  nissan_skyline_r32_gtr: MARKET_CARS['skyline-bnr32'],
  mazda_rx8_13b_msp: MARKET_CARS['mazda-rx8-13b-msp'],
  subaru_impreza_wrx_sti_gc8: list({ ...gc8, doors: 2 }, BLUE, 'gold', 6, 'tall', { scoop: true }),
};
export function createAftermarketCar(id: string): THREE.Group | null {
  const build = createShowroomCar(id);
  if (build) return build;
  const entry = AFTERMARKET_SHAPES[id];
  return entry ? meshes(stillCar(`aftermarket-${id}`, entry.shape, 'near'), paint(entry.paint, true)) : null;
}
export function createGarageCar(id: VehicleId, color: THREE.ColorRepresentation): THREE.Group {
  const { shape, body, wheels } = garageCar(id);
  const group = meshes(body, paint(color, true));
  const half = (shape.width - (shape.tyre ?? 0.24)) / 2 + 0.005;
  for (const a of shape.axles) for (const s of [0, 1]) {
    const w = meshes(wheels[s]);
    w.position.set(s ? half : -half, shape.wheel, a - shape.length / 2);
    group.add(w);
  }
  return group;
}

// ---- Police ----
export const POLICE_SHAPE: CarShape = { length: 5.0, width: 2.0, height: 1.8, clearance: 0.22, axles: [0.93, 3.8], wheel: 0.39, tyre: 0.26, hood: 0.98, cowl: [1.36, 1.14], roof: [1.98, 4.0], deck: [4.6, 1.16], doors: 4, lamp: 'swept', rim: 'black', spokes: 5, roofPanel: 'white', doorPanel: 'white', flares: true };
export function policeCar(detail: Detail): Baked {
  return stillCar('police', POLICE_SHAPE, detail, (k) => {
    addExtras(k, POLICE_SHAPE, ['bullbar']);
    const [c, z] = [POLICE_SHAPE, POLICE_SHAPE.roof[0] - POLICE_SHAPE.length / 2 + 0.45];
    k.box('black', 1.24, 0.05, 0.3, 0, c.height + 0.045, z);
    k.box('sirenRed', 0.54, 0.1, 0.24, -0.33, c.height + 0.115, z).box('sirenBlue', 0.54, 0.1, 0.24, 0.33, c.height + 0.115, z).box('white', 0.1, 0.09, 0.22, 0, c.height + 0.11, z);
  });
}
