import * as THREE from 'three';
import { Build, Part } from './showroomBody';
import { showroomBuild, showroomWheels } from './showroomBuilds';
import { SHOWROOM_LINES } from './showroomCars';
import { showroomCaliper, showroomWheel } from './showroomParts';

const files = import.meta.glob<string>('../assets/showroom/**/*.webp', { eager: true, import: 'default', query: '?url' });
const loader = new THREE.TextureLoader();
const loaded = new Map<string, THREE.Texture>();
/** A texture from src/assets/showroom. `tile` is its size in metres; leave it out for one that fits its area exactly. */
function texture(name: string, colour: boolean, tile?: number): THREE.Texture | null {
  const url = files[`../assets/showroom/${name}.webp`];
  if (!url) return null;
  const key = `${name}:${tile}`;
  let t = loaded.get(key);
  if (!t) {
    t = loader.load(url);
    if (colour) t.colorSpace = THREE.SRGBColorSpace;
    if (tile) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(1 / tile, 1 / tile);
    }
    t.anisotropy = 8;
    loaded.set(key, t);
  }
  return t;
}

type Params = THREE.MeshPhysicalMaterialParameters;
const physical = (p: Params) => new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, ...p });
const bump = (n: number) => new THREE.Vector2(n, n);
const MAKE: Record<string, () => THREE.MeshPhysicalMaterial> = {
  carbon: () => physical({ color: 0xb9b2a8, map: texture('carbon-color', true, 0.14), normalMap: texture('carbon-normal', false, 0.14), normalScale: bump(0.8), roughness: 0.42, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.04 }),
  trim: () => physical({ color: 0x08090a, roughness: 0.28, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.15 }),
  black: () => physical({ color: 0x060607, roughness: 0.85, metalness: 0 }),
  gap: () => physical({ color: 0x030303, roughness: 1, metalness: 0 }),
  mesh: () => physical({ color: 0x0b0c0d, roughness: 0.6, metalness: 0.5 }),
  glass: () => physical({ color: 0x0a0d0f, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.42, envMapIntensity: 1.3, depthWrite: false }),
  rubber: () => physical({ color: 0x5a5a5c, map: texture('rubber-color', true, 0.12), normalMap: texture('rubber-normal', false, 0.12), normalScale: bump(0.5), roughness: 0.72, metalness: 0 }),
  tread: () => physical({ color: 0x161617, roughness: 0.88, metalness: 0 }),
  alloy: () => physical({ color: 0xd9dbdd, normalMap: texture('brushed-normal', false, 0.2), normalScale: bump(0.18), roughness: 0.2, metalness: 1 }),
  wheel: () => physical({ color: 0xc9cbce, normalMap: texture('flake-normal', false, 0.06), normalScale: bump(0.1), roughness: 0.32, metalness: 0.75, clearcoat: 0.6, clearcoatRoughness: 0.12 }),
  steel: () => physical({ color: 0x8f9296, map: texture('brushed-color', true, 0.15), normalMap: texture('brushed-normal', false, 0.15), normalScale: bump(0.4), roughness: 0.38, metalness: 0.95 }),
  fins: () => { const map = texture('fins-color', true); if (map) { map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(9, 2); } return physical({ color: 0x777a7e, map, roughness: 0.6, metalness: 0.7 }); },
  caliper: () => physical({ color: 0xc1121c, roughness: 0.35, metalness: 0.1, clearcoat: 0.8, clearcoatRoughness: 0.1 }),
  seat: () => physical({ color: 0x24262a, map: texture('fabric-color', true, 0.1), normalMap: texture('fabric-normal', false, 0.1), normalScale: bump(0.8), roughness: 0.95, metalness: 0 }),
  dash: () => physical({ color: 0x0d0e10, roughness: 0.7, metalness: 0 }),
  amber: () => physical({ color: 0xe07412, emissive: 0x7a2c00, emissiveIntensity: 0.35, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05 }),
  red: () => physical({ color: 0xa30710, emissive: 0x500003, emissiveIntensity: 0.4, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.04 }),
  plate: () => physical({ color: 0x0c0c0d, roughness: 0.45, metalness: 0, clearcoat: 0.5 }),
  lens: () => physical({ color: 0xc9ccd0, roughness: 0.2, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 }),
  bolt: () => physical({ color: 0xd2d4d6, roughness: 0.25, metalness: 1 }),
  burnt: () => physical({ color: 0xb59a78, normalMap: texture('brushed-normal', false, 0.2), normalScale: bump(0.2), roughness: 0.24, metalness: 1 }),
};
const made = new Map<string, THREE.Material>();
/** `id` picks the car's own paint and decals; a decal with no file is left out. */
function material(part: Part, id: string): THREE.Material | null {
  const own = part === 'paint' || part.startsWith('decal:');
  const key = own ? `${id}/${part}` : part;
  let m = made.get(key);
  if (m) return m;
  if (part === 'paint') {
    const { paint, metallic } = showroomBuild(id)!;
    m = physical({ color: paint, metalness: metallic, roughness: 0.4, normalMap: texture('flake-normal', false, 0.05), normalScale: bump(metallic * 0.42), clearcoat: 1, clearcoatRoughness: 0.03 });
  } else if (part.startsWith('photo:')) {
    const map = texture(part.slice(6), true);
    m = physical({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.16, roughness: 0.35, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02 });
  } else if (part.startsWith('decal:')) {
    const map = texture(`decals/${id}-${part.slice(6)}`, true);
    if (!map) return null;
    m = physical({ map, transparent: true, alphaTest: 0.05, roughness: 0.4, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, polygonOffset: true, polygonOffsetFactor: -2 });
  } else m = (MAKE[part] ?? MAKE.black)();
  m.name = key;
  made.set(key, m);
  return m;
}

const baked = new Map<string, Map<Part, THREE.BufferGeometry>>();
/** One of the cars from the stills and clips, standing on y = 0 with its nose toward -z. */
export function createShowroomCar(id: string): THREE.Group | null {
  const spec = showroomBuild(id);
  const lines = SHOWROOM_LINES[id];
  if (!spec || !lines) return null;
  let parts = baked.get(id);
  if (!parts) {
    const build = new Build(lines, spec.wide);
    build.run();
    baked.set(id, (parts = build.bake()));
  }
  const car = new THREE.Group();
  car.name = id;
  for (const [part, g] of parts) {
    const m = material(part, id);
    if (!m) continue;
    const mesh = new THREE.Mesh(g, m);
    mesh.name = part;
    mesh.castShadow = part !== 'glass' && !part.startsWith('decal:');
    mesh.renderOrder = part === 'glass' ? 2 : 0;
    car.add(mesh);
  }
  const wheel = showroomWheel(spec.wheel, 0.25);
  for (const [i, at] of showroomWheels(spec).entries()) {
    const hub = new THREE.Group();
    for (const [part, g] of wheel) {
      const mesh = new THREE.Mesh(g, material(part, id)!);
      mesh.castShadow = true;
      hub.add(mesh);
    }
    const left = i % 2 === 0;
    const rear = i > 1;
    if (spec.caliper) hub.add(new THREE.Mesh(showroomCaliper(spec.wheel, 0.25, left ? !rear : rear), material('caliper', id)!));
    hub.rotation.y = left ? Math.PI : 0;
    hub.position.set(at.x, at.y, at.z);
    car.add(hub);
  }
  return car;
}
