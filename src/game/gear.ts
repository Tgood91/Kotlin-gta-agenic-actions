import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pbr } from './downtownWorld';

/**
 * Shared surfaces and shape helpers for weapons and vehicles.
 * Shapes are in metres and face -Z. UVs are in metres too, so every surface keeps its real scale.
 */
export type Surface =
  | 'gunmetal' | 'blued' | 'stainless' | 'polymer' | 'walnut' | 'timber' | 'brass' | 'inlay' | 'olive' | 'purple' | 'crimson'
  | 'black' | 'carbon' | 'alloy' | 'darkAlloy' | 'bronze' | 'gold' | 'white' | 'tyre' | 'glass' | 'lens' | 'seat' | 'leather' | 'canvas' | 'head' | 'tail' | 'amber' | 'caliper'
  | 'jacket' | 'jeans' | 'glove' | 'boot' | 'knit' | 'plate' | 'skin' | 'ice' | 'coil' | 'sirenRed' | 'sirenBlue' | 'cream' | 'signal' | 'stripe' | 'blue' | 'lamp' | 'licence' | 'well' | 'optic' | 'dot';

const std = (color: number, roughness: number, metalness: number, more: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });
const photo = (name: string, tilesPerMetre: number, color: number, bump = 1, more: THREE.MeshStandardMaterialParameters = {}) =>
  pbr(name, tilesPerMetre, { vertexColors: false, color, normalScale: new THREE.Vector2(bump, bump), ...more });
const glow = (color: number, emissive: number, emissiveIntensity: number) => std(color, 0.3, 0, { emissive, emissiveIntensity });

/** A made-up number plate. */
function licencePlate(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  [c.width, c.height] = [256, 128];
  const g = c.getContext('2d')!;
  g.fillStyle = '#f1f0ea';
  g.fillRect(0, 0, 256, 128);
  g.strokeStyle = '#8f9296';
  g.lineWidth = 6;
  g.strokeRect(5, 5, 246, 118);
  g.textAlign = 'center';
  g.fillStyle = '#b3262b';
  g.font = '700 22px sans-serif';
  g.fillText('CALGARY', 128, 32);
  g.fillStyle = '#23272c';
  g.font = '800 62px sans-serif';
  g.fillText('YYC·777', 128, 94);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const MAKE: Record<Surface, () => THREE.MeshStandardMaterial> = {
  gunmetal: () => photo('gunmetal', 4, 0x6c737b, 1.6, { roughness: 0.95 }),
  blued: () => photo('gunmetal', 5, 0x434d5f, 1.2, { roughness: 0.62, envMapIntensity: 1.25 }),
  stainless: () => photo('alloy', 7, 0xc3c9ce, 1, { roughness: 0.8 }),
  polymer: () => photo('grip', 9, 0x383c41, 1.6),
  walnut: () => photo('walnut', 2.2, 0x74401f, 1.8, { roughness: 0.72, envMapIntensity: 1.2 }),
  timber: () => photo('walnut', 0.7, 0xc9935a, 2),
  brass: () => photo('brass', 5, 0xd9a24a, 1, { roughness: 0.7 }),
  inlay: () => photo('inlay', 11, 0xffffff, 1.3, { roughness: 0.8, envMapIntensity: 1.2 }),
  olive: () => photo('gunmetal', 5, 0x6b6a3c, 1.6, { metalness: 0.15 }),
  purple: () => photo('gunmetal', 6, 0x5b4274, 1.2, { roughness: 0.62, metalness: 0.55, envMapIntensity: 1.3 }),
  crimson: () => photo('leather', 8, 0xa8242a),
  black: () => photo('grip', 4, 0x1b1d20, 1),
  carbon: () => photo('carbon', 5, 0x5a5e63),
  alloy: () => photo('alloy', 3, 0xc4cacf, 1, { roughness: 0.85 }),
  darkAlloy: () => photo('alloy', 3, 0x474d55, 1, { roughness: 0.9 }),
  bronze: () => photo('alloy', 3, 0xa8713a, 1, { roughness: 0.85 }),
  gold: () => photo('alloy', 3, 0xd2a040, 1, { roughness: 0.8 }),
  white: () => std(0xe8ebe9, 0.32, 0.1),
  tyre: () => photo('tyre', 1, 0x33363a, 1.4),
  glass: () => std(0x14222c, 0.05, 0.5, { transparent: true, opacity: 0.68, envMapIntensity: 1.5 }),
  lens: () => std(0x3a1420, 0.04, 0.6, { envMapIntensity: 2 }),
  seat: () => photo('mesh', 7, 0x50555c, 1.4),
  leather: () => photo('leather', 2.5, 0x8a5634),
  canvas: () => photo('canvas', 1.2, 0xd9c79d),
  head: () => glow(0xfff3d6, 0xffe2a8, 0.9),
  tail: () => glow(0xb01f24, 0xff2b2b, 0.45),
  amber: () => glow(0xffb347, 0xff9a1f, 0.8),
  caliper: () => std(0xc0262b, 0.4, 0.2),
  jacket: () => photo('weave', 3, 0xb0523a, 1.2),
  jeans: () => photo('denim', 1.6, 0x4d6a94),
  glove: () => photo('leather', 6, 0x3a3026),
  boot: () => photo('leather', 3, 0x5c3f2a),
  knit: () => photo('weave', 5, 0x323d49, 1.6),
  plate: () => photo('carbon', 5, 0x868e96),
  skin: () => std(0xd8a884, 0.62, 0),
  ice: () => glow(0x5ec8f2, 0x2ca8df, 1.4),
  coil: () => glow(0x7ee6d2, 0x2bbfa8, 1.3),
  sirenRed: () => glow(0xff3b30, 0xff261b, 2.2),
  sirenBlue: () => glow(0x38a3ff, 0x1b85ff, 2.2),
  cream: () => std(0xe6dcc8, 0.45, 0.05),
  signal: () => std(0xd9532f, 0.38, 0.1),
  stripe: () => std(0xd2353a, 0.3, 0.1),
  well: () => std(0x08090a, 1, 0, { envMapIntensity: 0.15 }),
  optic: () => std(0x7a2c3c, 0.03, 0.2, { transparent: true, opacity: 0.16, depthWrite: false, envMapIntensity: 1.5 }),
  dot: () => std(0x000000, 1, 0, { emissive: 0xff3b2a, emissiveIntensity: 6 }),
  lamp: () => std(0x0d1116, 0.06, 0.3, { envMapIntensity: 1.6 }),
  licence: () => std(0xffffff, 0.45, 0, { map: licencePlate() }),
  blue: () => std(0x1f6fb5, 0.35, 0.1),
};
const made = new Map<Surface, THREE.MeshStandardMaterial>();
/** One material per surface for the whole game. Never dispose or recolour the result. */
export function surface(name: Surface): THREE.MeshStandardMaterial {
  let m = made.get(name);
  if (!m) made.set(name, (m = MAKE[name]()));
  return m;
}
export const allSurfaces = (): THREE.MeshStandardMaterial[] => (Object.keys(MAKE) as Surface[]).map(surface);

export type Pair = [number, number];
export type Finish = Surface | 'paint';

/** Gives every triangle flat UVs in metres, looking along whichever axis it faces most. Grain runs along Z. */
function metreUvs(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = g.attributes.position;
  const uv = new Float32Array(p.count * 2);
  const [a, b, c, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    n.crossVectors(b.clone().sub(a), c.clone().sub(a));
    const [x, y, z] = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
    [a, b, c].forEach((v, k) => {
      const at = (i + k) * 2;
      uv[at] = x >= y && x >= z ? v.z : y >= z ? v.z : v.x;
      uv[at + 1] = y > x && y >= z ? v.x : v.y;
    });
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/** Collects shapes by surface, then turns each surface into a single mesh. */
export class Kit {
  private parts = new Map<Finish, THREE.BufferGeometry[]>();

  add(finish: Finish, g: THREE.BufferGeometry, keepUv = false): this {
    const flat = g.index ? g.toNonIndexed() : g;
    if (!keepUv) metreUvs(flat);
    for (const name of Object.keys(flat.attributes)) if (!['position', 'normal', 'uv'].includes(name)) flat.deleteAttribute(name);
    if (!this.parts.has(finish)) this.parts.set(finish, []);
    this.parts.get(finish)!.push(flat);
    return this;
  }
  box(finish: Finish, w: number, h: number, d: number, x: number, y: number, z: number, pitch = 0): this {
    return this.add(finish, new THREE.BoxGeometry(w, h, d).rotateX(pitch).translate(x, y, z));
  }
  /** A cylinder lying along Z between two points of Z. */
  tube(finish: Finish, r0: number, r1: number, z0: number, z1: number, y: number, x = 0, sides = 18, open = false): this {
    return this.add(finish, new THREE.CylinderGeometry(r0, r1, Math.abs(z1 - z0), sides, 1, open).rotateX(z1 > z0 ? -Math.PI / 2 : Math.PI / 2).translate(x, y, (z0 + z1) / 2));
  }
  /** A side view in [forward, up], cut across the width with softened edges. */
  side(finish: Finish, points: Pair[], width: number, x = 0, bevel = 0.0025): this {
    const shape = new THREE.Shape(points.map(([f, y]) => new THREE.Vector2(f, y)));
    const depth = Math.max(0.0005, width - bevel * 2);
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 6 });
    return this.add(finish, g.translate(0, 0, -depth / 2).rotateY(Math.PI / 2).translate(x, 0, 0));
  }
  /** A bent strip in side view, such as a trigger guard or a lever. */
  strip(finish: Finish, points: Pair[], thick: number, width: number, x = 0): this {
    for (let i = 1; i < points.length; i++) {
      const [[f0, y0], [f1, y1]] = [points[i - 1], points[i]];
      const l = Math.hypot(f1 - f0, y1 - y0);
      this.add(finish, new THREE.BoxGeometry(width, thick, l + thick * 0.7).rotateX(Math.atan2(y1 - y0, f1 - f0)).translate(x, (y0 + y1) / 2, -(f0 + f1) / 2));
    }
    return this;
  }
  /** Shapes added so far, for shift(). */
  count(): Map<Finish, number> {
    return new Map([...this.parts].map(([f, list]) => [f, list.length]));
  }
  /** Moves everything added since `mark`. */
  shift(mark: Map<Finish, number>, x: number, y: number, z: number): this {
    for (const [f, list] of this.parts) for (const g of list.slice(mark.get(f) ?? 0)) g.translate(x, y, z);
    return this;
  }
  bake(): Baked {
    return [...this.parts].map(([finish, list]) => [finish, mergeGeometries(list)!]);
  }
}
export type Baked = Array<[Finish, THREE.BufferGeometry]>;

export function meshes(baked: Baked, paint?: THREE.Material, shadows = true): THREE.Group {
  const group = new THREE.Group();
  for (const [finish, geometry] of baked) {
    const mesh = new THREE.Mesh(geometry, finish === 'paint' ? paint! : surface(finish));
    mesh.castShadow = shadows && !['glass', 'lens', 'optic', 'dot'].includes(finish);
    group.add(mesh);
  }
  return group;
}

/** Joins the still parts of a group so that each material is drawn once. Moving parts must not be inside it. */
export function flatten(group: THREE.Group): THREE.Group {
  group.updateMatrixWorld(true);
  const home = group.matrixWorld.clone().invert();
  const lists = new Map<THREE.Material, { geometries: THREE.BufferGeometry[]; shadow: boolean }>();
  const old: Array<THREE.Mesh<THREE.BufferGeometry, THREE.Material>> = [];
  group.traverse((o) => {
    if (o instanceof THREE.Mesh && o.visible && !Array.isArray(o.material)) old.push(o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>);
  });
  for (const mesh of old) {
    const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    g.applyMatrix4(home.clone().multiply(mesh.matrixWorld));
    const entry = lists.get(mesh.material) ?? { geometries: [], shadow: false };
    entry.geometries.push(metreUvs(g));
    entry.shadow ||= mesh.castShadow;
    lists.set(mesh.material, entry);
    mesh.removeFromParent();
  }
  for (const [material, { geometries, shadow }] of lists) {
    const mesh = new THREE.Mesh(mergeGeometries(geometries)!, material);
    mesh.castShadow = shadow;
    group.add(mesh);
  }
  return group;
}
