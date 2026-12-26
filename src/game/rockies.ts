import * as THREE from 'three';
import relief from '../assets/downtown/rockies-height.json';
import { pbr, texture } from './downtownWorld';

const heights = (() => {
  const raw = atob(relief.heights);
  const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
  return Float32Array.from(new Uint16Array(bytes.buffer), (v) => v / 65535);
})();

/**
 * The height map's mountain, repeated every whole step of u and v and sinking to nothing at each tile's edges, so tiles join without seams.
 * Gives 0 to 1. The texture is drawn to match it when the same u and v are used, with v flipped.
 */
export function rockiesAt(u: number, v: number): number {
  const [fu, fv] = [u - Math.floor(u), v - Math.floor(v)];
  const n = relief.size - 1;
  const [x, y] = [Math.min(n - 1, Math.floor(fu * n)), Math.min(n - 1, Math.floor(fv * n))];
  const [gx, gy] = [fu * n - x, fv * n - y];
  const at = (a: number, b: number) => heights[(y + b) * relief.size + x + a];
  const h = (at(0, 0) * (1 - gx) + at(1, 0) * gx) * (1 - gy) + (at(0, 1) * (1 - gx) + at(1, 1) * gx) * gy;
  const edge = Math.min(1, Math.min(fu, 1 - fu, fv, 1 - fv) / 0.3);
  return h * edge * edge * (3 - 2 * edge);
}

/** Hides the backdrop mountains that stand where `clear` says, so open country can go there instead. */
export function clearRockies(group: THREE.Group, clear: (x: number, z: number, r: number) => boolean): void {
  const m = new THREE.Matrix4();
  const [p, q, k] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
  for (const mesh of group.children as THREE.InstancedMesh[]) {
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m);
      m.decompose(p, q, k);
      const [x, z] = [group.position.x + p.x * group.scale.x, group.position.z + p.z * group.scale.z];
      if (clear(x, z, 69 * k.x * group.scale.x)) mesh.setMatrixAt(i, m.makeScale(0, 0, 0));
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }
}

/** One mountain from the height map, sinking into the ground at its edges. */
function massif(width: number, peak: number, cells: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(width, width, cells, cells).rotateX(-Math.PI / 2);
  const { position: p, uv } = g.attributes;
  const n = relief.size - 1;
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i);
    const v = 1 - uv.getY(i);
    const [x, y] = [Math.min(n - 1, Math.floor(u * n)), Math.min(n - 1, Math.floor(v * n))];
    const [fx, fy] = [u * n - x, v * n - y];
    const at = (a: number, b: number) => heights[(y + b) * relief.size + x + a];
    const h = (at(0, 0) * (1 - fx) + at(1, 0) * fx) * (1 - fy) + (at(0, 1) * (1 - fx) + at(1, 1) * fx) * fy;
    const edge = Math.min(1, Math.min(u, 1 - u, v, 1 - v) / 0.3);
    const fade = edge * edge * (3 - 2 * edge);
    p.setY(i, h * peak * fade - (1 - fade) * 1.4);
  }
  g.computeVertexNormals();
  return g;
}

let shared: { near: THREE.BufferGeometry; snow: THREE.Material; green: THREE.Material } | null = null;
function parts() {
  if (shared) return shared;
  const look = { vertexColors: false, normalScale: new THREE.Vector2(0.75, 0.75), metalness: 0 };
  const snow = pbr('rockies', 1, look);
  // The foothills are the same ground in summer colours, so only the colour map differs
  const green = snow.clone();
  green.map = texture('foothills', 'color', 1);
  return (shared = { near: massif(138, 92, 52), snow, green });
}

/** Foothills in front and snowy peaks behind, all the way round the map. Shapes and textures are shared between maps. */
export function createRockies(radius: number, biome: 'alpine_mix' | 'snow_peaks' | 'foothills_green'): THREE.Group {
  const { near, snow, green } = parts();
  const group = new THREE.Group();
  const at = new THREE.Object3D();
  const ring = (count: number, material: THREE.Material, place: (i: number) => void) => {
    const mesh = new THREE.InstancedMesh(near, material, count);
    for (let i = 0; i < count; i++) {
      place(i);
      at.updateMatrix();
      mesh.setMatrixAt(i, at.matrix);
    }
    mesh.computeBoundingSphere();
    group.add(mesh);
  };
  ring(13, biome === 'snow_peaks' ? snow : green, (i) => {
    const angle = (i / 13) * Math.PI * 2 + 0.12;
    const wide = 0.95 + ((i * 5) % 7) * 0.06;
    at.position.set(Math.cos(angle) * (radius + 78 + (i % 3) * 14), -0.4, Math.sin(angle) * (radius + 78 + (i % 3) * 14));
    at.rotation.y = angle + i * 0.85;
    at.scale.set(wide, 0.3 + ((i * 3) % 5) * 0.05, wide * 0.94);
  });
  ring(16, biome === 'foothills_green' ? green : snow, (i) => {
    const angle = ((i + 0.5) / 16) * Math.PI * 2;
    const wide = 1.35 + ((i * 7) % 6) * 0.12;
    at.position.set(Math.cos(angle) * (radius + 148 + (i % 3) * 22), -0.6, Math.sin(angle) * (radius + 148 + (i % 3) * 22));
    at.rotation.y = angle * 1.3 + i * 0.7;
    at.scale.set(wide, 0.95 + ((i * 11) % 6) * 0.13, wide * 1.05);
  });
  return group;
}
