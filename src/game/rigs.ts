import * as THREE from 'three';
import { carBody, carWheel, CarShape } from './carBody';
import { garageCar, lacquer, paint, policeCar, stillCar } from './carModels';
import { Baked, Kit, meshes, Pair, surface } from './gear';
import type { OnFootWeaponId, VehicleId, WeaponId } from './types';
import type { ProceduralTextureSet } from './textures';
import { createViewModel, createWeapon } from './weaponModels';

const cache = new Map<string, Baked>();
const baked = (key: string, build: (k: Kit) => void): Baked => {
  let b = cache.get(key);
  if (!b) {
    const k = new Kit();
    build(k);
    cache.set(key, (b = k.bake()));
  }
  return b;
};

let shadowMat: THREE.MeshBasicMaterial | null = null;
const shadowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
/** A soft dark patch under a vehicle or person. */
export function contactShadow(textures: ProceduralTextureSet, w: number, l: number): THREE.Mesh {
  if (shadowMat?.map !== textures.contactShadow) {
    shadowMat = new THREE.MeshBasicMaterial({ map: textures.contactShadow, transparent: true, opacity: 0.72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  }
  const mesh = new THREE.Mesh(shadowGeo, shadowMat!);
  mesh.scale.set(w, 1, l);
  mesh.position.y = 0.04;
  return mesh;
}

// ---- Roof turrets ----
/** Muzzle as [forward, up]. */
const TURRETS: Record<WeaponId, { muzzle: Pair; build: (k: Kit) => void }> = {
  autocannon: {
    muzzle: [1.22, 0.3],
    build: (k) => {
      for (const x of [-0.1, 0.1]) {
        k.tube('blued', 0.036, 0.03, -0.3, -1.1, 0.3, x).tube('gunmetal', 0.05, 0.05, -0.28, -0.62, 0.3, x);
        for (let i = 0; i < 5; i++) k.tube('gunmetal', 0.056, 0.056, -0.34 - i * 0.055, -0.36 - i * 0.055, 0.3, x);
        k.tube('gunmetal', 0.044, 0.044, -1.08, -1.22, 0.3, x).tube('black', 0.026, 0.026, -1.219, -1.222, 0.3, x);
      }
      k.box('signal', 0.36, 0.05, 0.12, 0, 0.42, -0.12).box('olive', 0.16, 0.2, 0.3, 0.29, 0.26, 0.05);
      for (let i = 0; i < 6; i++) k.add('brass', new THREE.CylinderGeometry(0.014, 0.014, 0.1, 8).rotateZ(Math.PI / 2).translate(0.22 - i * 0.014, 0.37 + Math.sin(i / 2) * 0.01, -0.02 - i * 0.03));
    },
  },
  bushidoCarbine: {
    muzzle: [1.16, 0.3],
    build: (k) => {
      for (const x of [-0.09, 0.09]) k.tube('blued', 0.028, 0.024, -0.3, -1.1, 0.3, x).tube('walnut', 0.046, 0.042, -0.3, -0.7, 0.3, x).tube('brass', 0.048, 0.048, -0.7, -0.73, 0.3, x).tube('gunmetal', 0.034, 0.034, -1.04, -1.16, 0.3, x);
      for (const x of [-0.186, 0.186]) k.side('inlay', [[-0.24, 0.2], [-0.24, 0.38], [0.24, 0.38], [0.26, 0.2]], 0.006, x, 0.001);
      k.side('blued', [[-0.02, 0.18], [0.06, 0.18], [0.12, 0.0], [0.04, -0.02]], 0.06, 0.24);
    },
  },
  mini223: {
    muzzle: [1.36, 0.3],
    build: (k) => {
      for (const x of [-0.08, 0.08]) k.tube('stainless', 0.022, 0.018, -0.3, -1.3, 0.3, x).tube('polymer', 0.042, 0.038, -0.3, -0.78, 0.3, x).tube('blued', 0.028, 0.028, -1.28, -1.36, 0.3, x);
      k.box('stainless', 0.05, 0.24, 0.12, 0, 0.12, -0.22, 0.2);
    },
  },
  rail_slug: {
    muzzle: [1.5, 0.31],
    build: (k) => {
      for (const y of [0.225, 0.395]) k.side('gunmetal', [[0.2, y - 0.045], [0.2, y + 0.045], [1.4, y + 0.03], [1.48, y], [1.4, y - 0.03]], 0.13);
      k.box('ice', 0.05, 0.05, 1.1, 0, 0.31, -0.85);
      for (let i = 0; i < 6; i++) k.box('darkAlloy', 0.17, 0.28, 0.04, 0, 0.31, -0.42 - i * 0.18).box('ice', 0.174, 0.03, 0.044, 0, 0.31, -0.42 - i * 0.18);
    },
  },
  mortar_rockets: {
    muzzle: [0.62, 0.36],
    build: (k) => {
      k.box('olive', 0.66, 0.4, 0.86, 0, 0.36, -0.12);
      for (const x of [-0.21, 0, 0.21]) for (const y of [0.27, 0.45]) k.tube('gunmetal', 0.085, 0.085, -0.54, -0.6, y, x, 20, true).tube('black', 0.078, 0.078, -0.53, -0.552, y, x, 20).tube('olive', 0.055, 0.012, -0.552, -0.66, y, x, 14);
      for (const x of [-0.336, 0.336]) k.box('signal', 0.004, 0.06, 0.7, x, 0.36, -0.12);
    },
  },
  harborShotgun: {
    muzzle: [0.96, 0.3],
    build: (k) => {
      for (const x of [-0.09, 0.09]) k.tube('gunmetal', 0.062, 0.058, -0.3, -0.9, 0.3, x).tube('blued', 0.07, 0.07, -0.86, -0.95, 0.3, x).tube('black', 0.05, 0.05, -0.949, -0.952, 0.3, x);
      k.box('walnut', 0.26, 0.09, 0.32, 0, 0.23, -0.56);
      for (let i = 0; i < 5; i++) k.add('stripe', new THREE.CylinderGeometry(0.03, 0.03, 0.13, 12).translate(-0.225, 0.34, 0.16 - i * 0.075)).add('brass', new THREE.CylinderGeometry(0.032, 0.032, 0.04, 12).translate(-0.225, 0.26, 0.16 - i * 0.075));
    },
  },
  blackdraco: {
    muzzle: [1.08, 0.32],
    build: (k) => {
      for (const x of [-0.09, 0.09]) k.tube('blued', 0.03, 0.026, -0.3, -0.98, 0.32, x).tube('gunmetal', 0.052, 0.05, -0.3, -0.72, 0.32, x).tube('brass', 0.055, 0.055, -0.72, -0.74, 0.32, x).tube('gunmetal', 0.038, 0.038, -0.96, -1.08, 0.32, x);
      for (const x of [-0.186, 0.186]) k.side('inlay', [[-0.24, 0.19], [-0.24, 0.4], [0.24, 0.4], [0.26, 0.19]], 0.006, x, 0.001);
      k.add('purple', new THREE.CylinderGeometry(0.15, 0.15, 0.14, 26).rotateZ(Math.PI / 2).translate(0.27, 0.24, -0.02)).add('brass', new THREE.CylinderGeometry(0.06, 0.06, 0.15, 18).rotateZ(Math.PI / 2).translate(0.272, 0.24, -0.02));
    },
  },
  emp_arc: {
    muzzle: [1.05, 0.32],
    build: (k) => {
      k.tube('darkAlloy', 0.11, 0.045, -0.28, -1.0, 0.32).add('coil', new THREE.SphereGeometry(0.06, 16, 12).translate(0, 0.32, -1.02));
      for (let i = 0; i < 4; i++) k.add('coil', new THREE.TorusGeometry(0.17 - i * 0.02, 0.022, 10, 28).translate(0, 0.32, -0.4 - i * 0.16));
      for (const x of [-0.13, 0.13]) k.tube('brass', 0.012, 0.012, -0.28, -0.9, 0.32, x, 8);
    },
  },
};
function createTurret(id: WeaponId): { group: THREE.Group; muzzle: THREE.Object3D } {
  const { muzzle, build } = TURRETS[id];
  const group = meshes(baked(`turret-${id}`, (k) => {
    k.add('gunmetal', new THREE.CylinderGeometry(0.27, 0.33, 0.09, 28).translate(0, 0.045, 0)).add('black', new THREE.CylinderGeometry(0.2, 0.2, 0.1, 24).translate(0, 0.13, 0));
    k.side('gunmetal', [[-0.3, 0.17], [-0.32, 0.36], [-0.2, 0.42], [0.2, 0.42], [0.32, 0.36], [0.32, 0.2], [0.22, 0.17]], 0.36, 0, 0.012);
    k.box('black', 0.09, 0.08, 0.16, -0.11, 0.46, 0.0).box('lens', 0.07, 0.055, 0.006, -0.11, 0.462, -0.082);
    build(k);
  }));
  const at = new THREE.Object3D();
  at.position.set(0, muzzle[1], -muzzle[0]);
  group.add(at);
  return { group, muzzle: at };
}

// ---- The player's vehicle ----
export interface VehicleRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  frontWheelPivots: THREE.Group[];
  wheelMeshes: THREE.Object3D[];
  brakeLights: THREE.MeshStandardMaterial;
  boostFlameLeft: THREE.Mesh;
  boostFlameRight: THREE.Mesh;
  turretPivot: THREE.Group;
  muzzlePoint: THREE.Object3D;
  bodyPaintMat: THREE.MeshStandardMaterial;
  /** Camera spot for the bonnet view: height, and distance ahead of the car's centre. */
  hood: { y: number; ahead: number };
  setWeaponVisual: (weaponId: WeaponId) => void;
  setPaintColor: (hex: string) => void;
  dispose: () => void;
}
const flameGeo = new THREE.ConeGeometry(0.13, 0.9, 12).rotateX(Math.PI / 2);
const flameMat = new THREE.MeshBasicMaterial({ color: 0xffa834, transparent: true, opacity: 0.85 });

export function createVehicleRig(vehicleId: VehicleId, paintHex: string, weaponId: WeaponId, textures: ProceduralTextureSet): VehicleRig {
  const { shape, body, wheels } = garageCar(vehicleId);
  const root = new THREE.Group();
  const bodyPaintMat = lacquer(paintHex);
  const brakeLights = surface('tail').clone();
  const bodyGroup = meshes(body, bodyPaintMat);
  for (const m of bodyGroup.children as THREE.Mesh[]) if (m.material === surface('tail')) m.material = brakeLights;
  root.add(bodyGroup);

  const frontWheelPivots: THREE.Group[] = [];
  const wheelMeshes: THREE.Object3D[] = [];
  const half = (shape.width - (shape.tyre ?? 0.24)) / 2 + 0.005;
  shape.axles.forEach((a, i) => {
    for (const s of [0, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(s ? half : -half, shape.wheel, a - shape.length / 2);
      const wheel = meshes(wheels[s]);
      pivot.add(wheel);
      root.add(pivot);
      wheelMeshes.push(wheel);
      if (i === 0) frontWheelPivots.push(pivot);
    }
  });

  const flame = (x: number) => {
    const m = new THREE.Mesh(flameGeo, flameMat);
    m.position.set(x, shape.clearance + 0.16, shape.length / 2 + 0.45);
    m.visible = false;
    bodyGroup.add(m);
    return m;
  };
  root.add(contactShadow(textures, shape.width + 1, shape.length + 1));

  const turretPivot = new THREE.Group();
  turretPivot.position.set(0, shape.height + 0.02, (shape.roof[0] + shape.roof[1]) / 2 - shape.length / 2 + 0.1);
  bodyGroup.add(turretPivot);
  let turret = createTurret(weaponId);
  turretPivot.add(turret.group);

  const rig: VehicleRig = {
    root, bodyGroup, frontWheelPivots, wheelMeshes, brakeLights, turretPivot, bodyPaintMat,
    boostFlameLeft: flame(-shape.width * 0.3),
    boostFlameRight: flame(shape.width * 0.3),
    muzzlePoint: turret.muzzle,
    hood: { y: shape.cowl[1] + 0.3, ahead: shape.length / 2 - shape.cowl[0] + 0.15 },
    setWeaponVisual: (next) => {
      turretPivot.remove(turret.group);
      turret = createTurret(next);
      turretPivot.add(turret.group);
      rig.muzzlePoint = turret.muzzle;
    },
    setPaintColor: (hex) => void bodyPaintMat.color.set(hex),
    dispose: () => {
      bodyPaintMat.dispose();
      brakeLights.dispose();
    },
  };
  return rig;
}

// ---- Traffic and police ----
export interface TrafficCarRig {
  group: THREE.Group;
  sirenRed?: THREE.MeshStandardMaterial;
  sirenBlue?: THREE.MeshStandardMaterial;
}
const CITY_CAR: CarShape = { length: 4.7, width: 1.84, height: 1.46, clearance: 0.17, axles: [0.9, 3.7], wheel: 0.33, hood: 0.76, cowl: [1.36, 0.98], roof: [2.02, 3.25], deck: [3.95, 1.05], doors: 4, lamp: 'swept', spokes: 10 };
export function createTrafficCarModel(colorHex: number, isPolice: boolean, textures: ProceduralTextureSet): TrafficCarRig {
  const group = isPolice ? meshes(policeCar('far'), paint(0x15181c)) : meshes(stillCar('city', CITY_CAR, 'far'), paint(colorHex));
  group.add(contactShadow(textures, 2.8, 5.5));
  return isPolice ? { group, sirenRed: surface('sirenRed'), sirenBlue: surface('sirenBlue') } : { group };
}

// ---- Enemies ----
const CONVOY: CarShape = { length: 5.9, width: 2.3, height: 2.35, clearance: 0.5, axles: [1.05, 4.6], wheel: 0.52, tyre: 0.36, hood: 1.35, cowl: [1.5, 1.5], roof: [1.95, 5.2], deck: [5.6, 1.5], doors: 2, panelVan: true, top: 0.86, flares: true, lamp: 'tall', rim: 'black', spokes: 8, stripe: 'stripe' };
const HUNTER: CarShape = { length: 4.9, width: 2.0, height: 1.36, clearance: 0.17, axles: [0.96, 3.88], wheel: 0.37, tyre: 0.3, hood: 0.78, cowl: [1.65, 0.99], roof: [2.45, 3.2], deck: [4.3, 1.05], doors: 2, flares: true, wing: 'low', scoop: true, sport: true, stripe: 'stripe', lamp: 'bar', lights: 'bar', rim: 'stripe', spokes: 5 };
const RAIDER: CarShape = { length: 8.4, width: 4.0, height: 3.9, clearance: 0.9, axles: [1.5, 4.3, 7.0], wheel: 0.95, tyre: 0.7, hood: 2.3, cowl: [1.6, 2.6], roof: [2.1, 5.4], deck: [5.8, 2.6], doors: 2, panelVan: true, top: 0.84, flares: true, lamp: 'tall', rim: 'gunmetal', spokes: 8, stripe: 'stripe' };
export type EnemyKind = 'convoy' | 'drone' | 'jammer' | 'interceptor' | 'boss';
export function enemyBody(kind: EnemyKind, textures: ProceduralTextureSet): { group: THREE.Group; bodyMat: THREE.MeshStandardMaterial; barY: number; ringR: number } {
  const bodyMat = new THREE.MeshStandardMaterial({ color: kind === 'boss' ? 0x3b2226 : kind === 'interceptor' ? 0x17191d : 0x3c444d, roughness: 0.42, metalness: 0.45 });
  const whole = (shape: CarShape, more: (k: Kit) => void) => baked(`enemy-${kind}`, (k) => {
    carBody(k, shape, 'far');
    const wide = shape.tyre ?? 0.24;
    const pair = carWheel(shape.wheel, wide, shape.rim, shape.spokes, 'far', true);
    for (const a of shape.axles) for (const s of [0, 1]) for (const [f, g] of pair[s]) k.add(f, g.clone().translate((s ? 1 : -1) * (shape.width / 2 - wide / 2 + 0.005), shape.wheel, a - shape.length / 2), true);
    more(k);
  });
  const gun = (k: Kit, y: number, z: number, size: number) => {
    k.add('gunmetal', new THREE.CylinderGeometry(0.4 * size, 0.5 * size, 0.24 * size, 20).translate(0, y + 0.12 * size, z)).box('gunmetal', 0.6 * size, 0.32 * size, 0.8 * size, 0, y + 0.36 * size, z);
    for (const x of [-0.14, 0.14]) k.tube('blued', 0.05 * size, 0.045 * size, z - 0.3 * size, z - 1.3 * size, y + 0.38 * size, x * size);
    k.box('sirenRed', 0.3 * size, 0.05 * size, 0.02, 0, y + 0.46 * size, z - 0.41 * size);
  };
  if (kind === 'convoy' || kind === 'interceptor') {
    const shape = kind === 'convoy' ? CONVOY : HUNTER;
    const group = meshes(whole(shape, (k) => gun(k, shape.height, 0.1, kind === 'convoy' ? 1 : 0.65)), bodyMat);
    group.add(contactShadow(textures, shape.width + 1.1, shape.length + 1.1));
    return { group, bodyMat, barY: shape.height + 1.5, ringR: 3 };
  }
  if (kind === 'boss') {
    const group = meshes(whole(RAIDER, (k) => {
      gun(k, 3.9, -0.4, 1.7);
      // Snow plough with worn hazard blocks
      k.side('gunmetal', [[4.3, 0.35], [5.0, 0.2], [4.85, 0.9], [5.05, 1.75], [4.3, 1.5]], 4.9, 0, 0.03);
      for (let i = 0; i < 8; i++) k.box(i % 2 ? 'black' : 'amber', 0.6, 0.16, 0.03, (i - 3.5) * 0.6, 1.62, -5.05);
      for (const s of [-1, 1]) k.box('sirenRed', 0.04, 0.12, 2.6, s * 1.99, 2.2, 0.4).tube('stainless', 0.13, 0.13, 3.4, 4.5, 3.2, s * 1.2);
    }), bodyMat);
    group.add(contactShadow(textures, 6, 10.4));
    return { group, bodyMat, barY: 6.6, ringR: 6.2 };
  }
  if (kind === 'drone') {
    const group = meshes(baked('enemy-drone', (k) => {
      k.add('paint', new THREE.SphereGeometry(0.75, 26, 16).scale(1, 0.42, 1.25).translate(0, 2.6, 0)).box('carbon', 1.1, 0.08, 0.6, 0, 2.9, 0.1);
      for (const x of [-1, 1]) for (const z of [-1, 1]) {
        k.add('gunmetal', new THREE.CylinderGeometry(0.05, 0.07, 1.25, 8).rotateZ(Math.PI / 2).rotateY(x * z * -0.75).translate(x * 0.75, 2.66, z * 0.7));
        k.add('black', new THREE.TorusGeometry(0.56, 0.045, 8, 26).rotateX(Math.PI / 2).translate(x * 1.2, 2.78, z * 1.12)).add('gunmetal', new THREE.CylinderGeometry(0.09, 0.09, 0.2, 12).translate(x * 1.2, 2.74, z * 1.12));
        k.add('carbon', new THREE.BoxGeometry(1.02, 0.014, 0.09).rotateY(x + z).translate(x * 1.2, 2.86, z * 1.12));
      }
      k.add('sirenRed', new THREE.SphereGeometry(0.17, 16, 12).translate(0, 2.56, -0.86)).add('black', new THREE.TorusGeometry(0.2, 0.05, 8, 20).translate(0, 2.56, -0.82));
      for (const x of [-0.28, 0.28]) k.tube('blued', 0.045, 0.04, -0.3, -1.05, 2.3, x);
    }), bodyMat);
    group.add(contactShadow(textures, 2.8, 2.8));
    return { group, bodyMat, barY: 4.2, ringR: 2.6 };
  }
  const group = meshes(baked('enemy-jammer', (k) => {
    k.add('gunmetal', new THREE.CylinderGeometry(2.5, 2.9, 0.8, 12).translate(0, 0.4, 0));
    k.box('paint', 1.6, 1.5, 1.3, 0, 1.5, 0.5).box('black', 1.3, 0.5, 0.02, 0, 1.7, -0.16).box('sirenRed', 1.1, 0.06, 0.03, 0, 1.35, -0.16);
    // Lattice mast
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.add('alloy', new THREE.CylinderGeometry(0.05, 0.09, 6.6, 8).rotateX(z * -0.07).rotateZ(x * 0.07).translate(x * 0.42, 4.1, z * 0.42));
    for (let i = 0; i < 8; i++) {
      const w = 1.25 - i * 0.1;
      for (const s of [-1, 1]) k.add('alloy', new THREE.BoxGeometry(w * 1.25, 0.04, 0.04).rotateZ(i % 2 ? 0.6 : -0.6).translate(0, 1.3 + i * 0.78, (s * w) / 2)).add('alloy', new THREE.BoxGeometry(0.04, 0.04, w * 1.25).rotateX(i % 2 ? 0.6 : -0.6).translate((s * w) / 2, 1.3 + i * 0.78, 0));
    }
    for (const a of [0, 2.1, 4.2]) k.add('white', new THREE.SphereGeometry(0.75, 20, 8, 0, Math.PI * 2, 0, 0.9).rotateX(Math.PI / 2).translate(0, 0, 0.1).rotateY(a).translate(0, 6.3, 0));
    k.add('sirenRed', new THREE.SphereGeometry(0.42, 18, 14).translate(0, 7.9, 0)).add('coil', new THREE.TorusGeometry(0.95, 0.06, 10, 30).rotateX(Math.PI / 2).translate(0, 7.4, 0));
  }), bodyMat);
  return { group, bodyMat, barY: 9.8, ringR: 4.4 };
}

// ---- The player on foot ----
export interface OnFootPlayerRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  teflonVest: THREE.Group;
  muzzlePoint: THREE.Object3D;
  setWeaponVisual: (weaponId: OnFootWeaponId) => void;
  setTeflonVisible: (visible: boolean) => void;
}
const capsule = (r: number, l: number, x: number, y: number, z: number, pitch = 0, roll = 0) => new THREE.CapsuleGeometry(r, l, 6, 14).rotateX(pitch).rotateZ(roll).translate(x, y, z);
const HIP = 0.93;
/** Where the shooting hand holds the weapon. */
const HAND = new THREE.Vector3(0.1, 1.34, -0.36);

export function createOnFootPlayerRig(weaponId: OnFootWeaponId, hasTeflon: boolean, textures: ProceduralTextureSet): OnFootPlayerRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot, contactShadow(textures, 1.1, 1.1));
  const leg = (x: number) => {
    const pivot = meshes(baked('leg', (k) => {
      k.add('jeans', capsule(0.088, 0.34, 0, -0.21, 0, 0.04)).add('jeans', capsule(0.066, 0.34, 0, -0.6, 0.012, -0.03));
      k.add('boot', capsule(0.06, 0.13, 0, -0.875, -0.05, Math.PI / 2)).add('boot', capsule(0.064, 0.08, 0, -0.78, 0.02)).box('black', 0.115, 0.025, 0.27, 0, -0.918, -0.045);
    }));
    pivot.position.set(x, HIP, 0);
    return pivot;
  };
  const [leftLeg, rightLeg] = [leg(-0.105), leg(0.105)];
  const torso = meshes(baked('torso', (k) => {
    k.add('jeans', new THREE.SphereGeometry(0.17, 18, 12).scale(1.12, 0.75, 0.8).translate(0, 0.96, 0)).add('leather', new THREE.CylinderGeometry(0.172, 0.176, 0.045, 22).scale(1.06, 1, 0.76).translate(0, 1.04, 0));
    // Jacket: hem, chest and shoulders
    k.add('jacket', new THREE.LatheGeometry([[0.178, 0.99], [0.19, 1.03], [0.185, 1.16], [0.208, 1.32], [0.212, 1.4], [0.19, 1.46], [0.12, 1.51], [0.07, 1.53]].map(([x, y]) => new THREE.Vector2(x, y)), 26).scale(1.06, 1, 0.72));
    for (const s of [-1, 1]) k.add('jacket', new THREE.SphereGeometry(0.074, 16, 12).translate(s * 0.196, 1.415, 0));
    k.box('black', 0.012, 0.44, 0.012, 0, 1.24, -0.146);
    k.add('knit', new THREE.TorusGeometry(0.075, 0.034, 10, 22).rotateX(Math.PI / 2).translate(0, 1.525, -0.005)).add('skin', new THREE.CylinderGeometry(0.052, 0.058, 0.12, 14).translate(0, 1.56, 0));
    // Head: face, jaw, nose, ears, toque
    k.add('skin', new THREE.SphereGeometry(0.103, 22, 16).scale(0.86, 1.12, 1).translate(0, 1.685, -0.008)).add('skin', new THREE.SphereGeometry(0.066, 16, 10).scale(0.9, 0.7, 1).translate(0, 1.617, -0.04)).add('skin', new THREE.ConeGeometry(0.015, 0.04, 8).translate(0, 1.68, -0.112));
    for (const s of [-1, 1]) k.add('skin', new THREE.SphereGeometry(0.02, 8, 6).scale(0.5, 1.2, 0.8).translate(s * 0.09, 1.68, 0)).add('black', new THREE.SphereGeometry(0.0095, 8, 6).translate(s * 0.034, 1.695, -0.1));
    k.add('knit', new THREE.SphereGeometry(0.112, 22, 12, 0, Math.PI * 2, 0, 1.55).scale(0.93, 1.05, 1.02).translate(0, 1.715, 0)).add('knit', new THREE.TorusGeometry(0.104, 0.019, 8, 26).rotateX(Math.PI / 2).scale(0.92, 1, 1).translate(0, 1.722, 0)).add('knit', new THREE.SphereGeometry(0.028, 10, 8).translate(0, 1.845, 0));
    // Upper arms reach forward to the weapon
    k.add('jacket', limb([0.2, 1.42, 0], [0.24, 1.2, -0.03], 0.062, 0.052)).add('jacket', limb([-0.2, 1.42, 0], [-0.19, 1.22, -0.17], 0.062, 0.052));
  }));
  const teflonVest = meshes(baked('vest', (k) => {
    k.side('plate', [[0.135, 1.1], [0.165, 1.16], [0.17, 1.38], [0.14, 1.46]], 0.3, 0, 0.012).side('plate', [[-0.135, 1.1], [-0.165, 1.16], [-0.17, 1.38], [-0.14, 1.46]], 0.3, 0, 0.012);
    for (const x of [-0.1, 0.1]) k.box('polymer', 0.05, 0.025, 0.3, x, 1.49, 0);
    for (const s of [-1, 1]) k.box('polymer', 0.02, 0.1, 0.29, s * 0.212, 1.18, 0);
    for (const x of [-0.09, 0, 0.09]) k.box('canvas', 0.075, 0.12, 0.04, x, 1.18, -0.185);
  }));
  teflonVest.visible = hasTeflon;
  bodyPivot.add(leftLeg, rightLeg, torso, teflonVest);

  const socket = new THREE.Group();
  socket.position.copy(HAND);
  bodyPivot.add(socket);
  const hold = (id: OnFootWeaponId) => {
    const { support } = createWeapon(id);
    return createViewModel(id, [new THREE.Vector3(0.24, 1.2, -0.03).sub(HAND), new THREE.Vector3(-0.19, 1.22, -0.17 - Math.max(0, support[0]) * 0.2).sub(HAND)]);
  };
  let held = hold(weaponId);
  socket.add(held.group);
  const rig: OnFootPlayerRig = {
    root, bodyPivot, leftLeg, rightLeg, teflonVest,
    muzzlePoint: held.muzzle,
    setWeaponVisual: (next) => {
      socket.remove(held.group);
      held = hold(next);
      socket.add(held.group);
      rig.muzzlePoint = held.muzzle;
    },
    setTeflonVisible: (visible) => void (teflonVest.visible = visible),
  };
  return rig;
}
function limb(from: [number, number, number], to: [number, number, number], r0: number, r1: number): THREE.BufferGeometry {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const d = b.clone().sub(a);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  return new THREE.CylinderGeometry(r1, r0, d.length() + r1, 14).applyQuaternion(turn).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}
