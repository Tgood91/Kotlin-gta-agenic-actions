import * as THREE from 'three';
import { clearRockies, createRockies } from './rockies';
import { createMountainPass, mountainVendorSpots, PASS_GAP } from './mountainPass';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CityVendor, cityVendors } from './cityJobs';
import { CityBuilding, CityId, Downtown, getCity, inRing, Point } from './downtown';
import type { BuiltCalgaryMap, MapLandmark } from './maps';
import {
  createAlpineGarage,
  createCalgaryTower,
  createCloudGateBean,
  createNavyPierFerrisWheel,
  createPeaceBridge,
  createSaddledome,
  createTrafficCarModel,
} from './models';
import { ProceduralTextureSet } from './textures';

const BLOCK = 560; // buildings and props are grouped in squares this wide, so the ones out of view are skipped
const C = (hex: number) => new THREE.Color(hex);

/** Growing vertex lists for one merged mesh. */
class Batch {
  pos: number[] = [];
  normal: number[] = [];
  color: number[] = [];
  uv: number[] = [];
  index: number[] = [];

  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: THREE.Color, u: number, v: number): number {
    this.pos.push(x, y, z);
    this.normal.push(nx, ny, nz);
    this.color.push(c.r, c.g, c.b);
    this.uv.push(u, v);
    return this.pos.length / 3 - 1;
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.index);
    return g;
  }
}

const signedArea = (r: Point[]) => r.reduce((s, b, i) => s + r[(i || r.length) - 1][0] * b[1] - b[0] * r[(i || r.length) - 1][1], 0) / 2;

/** A flat polygon with holes, facing up. */
function addFlat(batch: Batch, outer: Point[], holes: Point[][], y: number, c: THREE.Color): void {
  const all = [outer, ...holes].flat();
  const tris = THREE.ShapeUtils.triangulateShape(
    outer.map((p) => new THREE.Vector2(p[0], p[1])),
    holes.map((h) => h.map((p) => new THREE.Vector2(p[0], p[1]))),
  );
  const base = batch.pos.length / 3;
  for (const [x, z] of all) batch.vertex(x, y, z, 0, 1, 0, c, x / 9, z / 9);
  for (const [i, j, k] of tris) {
    const [a, b, d] = [all[i], all[j], all[k]];
    const up = (b[1] - a[1]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[1] - a[1]) > 0;
    batch.index.push(base + i, base + (up ? j : k), base + (up ? k : j));
  }
}

/** Rings inside another ring are holes in it. */
function addArea(batch: Batch, rings: Point[][], c: THREE.Color): void {
  const inside = (r: Point[], o: Point[]) => r !== o && inRing(o, r[0][0], r[0][1]) && Math.abs(signedArea(o)) > Math.abs(signedArea(r));
  const outers = rings.filter((r) => rings.filter((o) => inside(r, o)).length % 2 === 0);
  for (const o of outers) addFlat(batch, o, rings.filter((r) => !outers.includes(r) && inside(r, o)), 0, c);
}

function addQuad(batch: Batch, a: Point, b: Point, half: number, shift: number, c: THREE.Color): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const nx = -(b[1] - a[1]) / l;
  const nz = (b[0] - a[0]) / l;
  const base = batch.pos.length / 3;
  for (const [p, s] of [[a, shift - half], [a, shift + half], [b, shift - half], [b, shift + half]] as Array<[Point, number]>) {
    const x = p[0] + nx * s;
    const z = p[1] + nz * s;
    batch.vertex(x, 0, z, 0, 1, 0, c, x / 9, z / 9);
  }
  batch.index.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
}

/** A street surface: straight pieces with round joints, so bends and junctions have no gaps. */
function addRibbon(batch: Batch, line: Point[], half: number, c: THREE.Color): void {
  for (let i = 1; i < line.length; i++) addQuad(batch, line[i - 1], line[i], half, 0, c);
  for (const [x, z] of line) {
    const base = batch.pos.length / 3;
    const n = 12;
    // UVs near zero keep the maps sharp. 20 m is a whole number of both road and pavement tiles.
    const u0 = Math.round(x / 20) * 20;
    const v0 = Math.round(z / 20) * 20;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      batch.vertex(x + Math.cos(a) * half, 0, z + Math.sin(a) * half, 0, 1, 0, c, (x + Math.cos(a) * half - u0) / 9, (z + Math.sin(a) * half - v0) / 9);
    }
    // Rows across the disc rather than a fan: long slivers make the surface maps speckle
    for (let k = 0; k < n / 2 - 1; k++) {
      const [p, q, r, s] = [k, k + 1, n - 1 - k, n - 2 - k].map((i) => base + i);
      batch.index.push(p, r, q);
      if (s !== q) batch.index.push(q, r, s);
    }
  }
}

function addMarkings(batch: Batch, city: Downtown): void {
  const white = C(0xd9dde0);
  const yellow = C(0xe0b23c);
  const busy = city.nodes.map(() => 0);
  city.edges.forEach((e) => {
    if (e.cls !== 3) {
      busy[e.a]++;
      busy[e.b]++;
    }
  });
  for (const e of city.edges) {
    if (e.cls > 2 || e.length < 12) continue;
    const lanes = Math.max(1, Math.round((e.width - 1.2) / 3.4));
    const from = busy[e.a] > 2 ? 9 : 0;
    const to = e.length - (busy[e.b] > 2 ? 9 : 0);
    const lines: Array<{ shift: number; color: THREE.Color; solid: boolean }> = [];
    if (e.oneway) {
      for (let k = 1; k < lanes; k++) lines.push({ shift: (k - lanes / 2) * 3.4, color: white, solid: false });
    } else {
      lines.push({ shift: 0, color: yellow, solid: e.cls < 2 });
      if (lanes >= 4) for (const s of [-1, 1]) lines.push({ shift: s * 3.4, color: white, solid: false });
    }
    let at = 0;
    for (let i = 1; i < e.pts.length; i++) {
      const [a, b] = [e.pts[i - 1], e.pts[i]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const point = (d: number): Point => [a[0] + ((b[0] - a[0]) * (d - at)) / l, a[1] + ((b[1] - a[1]) * (d - at)) / l];
      const s0 = Math.max(from, at);
      const s1 = Math.min(to, at + l);
      for (const line of lines) {
        if (line.solid) {
          if (s1 - s0 > 0.5) addQuad(batch, point(s0), point(s1), 0.09, line.shift, line.color);
        } else {
          for (let d = Math.ceil(s0 / 9) * 9; d + 3 <= s1; d += 9) addQuad(batch, point(d), point(d + 3), 0.09, line.shift, line.color);
        }
      }
      at += l;
    }
    // Zebra crossings where streets meet
    for (const end of [0, 1]) {
      if (busy[end ? e.b : e.a] < 3 || e.length < 26) continue;
      const pts = end ? [...e.pts].reverse() : e.pts;
      const [a, b] = pts;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      if (l < 10) continue;
      const on = (d: number): Point => [a[0] + ((b[0] - a[0]) * d) / l, a[1] + ((b[1] - a[1]) * d) / l];
      for (let s = -e.width / 2 + 0.8; s < e.width / 2 - 0.4; s += 1.3) addQuad(batch, on(6), on(8.6), 0.3, s, white);
    }
  }
}

const FILES = import.meta.glob('../assets/downtown/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

/** One tiling texture from src/assets/downtown (built by tools/downtown-textures). `repeat` is tiles per UV unit. */
export function texture(name: string, kind: 'color' | 'normal' | 'orm', repeat: number): THREE.Texture {
  const t = new THREE.TextureLoader().load(FILES[`../assets/downtown/${name}-${kind}.webp`]);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.setScalar(repeat);
  t.anisotropy = 8;
  if (kind === 'color') t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A PBR material from the three textures of that name. */
export function pbr(name: string, repeat: number, options: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  const map = texture(name, 'color', repeat);
  const orm = texture(name, 'orm', repeat);
  return new THREE.MeshStandardMaterial({ map, normalMap: texture(name, 'normal', repeat), aoMap: orm, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, vertexColors: true, ...options });
}

const GLASS = [0xbfd6e6, 0x9fb9cc, 0xcfd9dd, 0x8fb0b8, 0xb9c2d6, 0xd8cfc0, 0x86a0b5].map(C);
const MASONRY = [0xb5694c, 0xc9a27a, 0xa9a49b, 0xd3c6ae, 0x8d6a58, 0xbcb7b0, 0x9b8a78].map(C);
const HOUSE = [0xd9d3c5, 0x9fb0b5, 0xb98f72, 0xc9c3a5, 0x8a9a86, 0xcfd6da, 0xa87f6b].map(C);
/** Frayser's made-up apartment court: painted brick, unlike anything around it. */
const COURT = [0x5f9aa0, 0x6fa7a6, 0xe3c58a].map(C);
const DARK = C(0x3a4148);
const ROOF = [0x7a7f84, 0x8d8a86, 0x6d6a6c, 0x94908a].map(C);
const FABRIC = [0xb8323a, 0x1f6f5c, 0xe0a12c, 0x2d5f8f, 0x7a3f6d, 0xd9d2c2, 0x33424d].map(C);
const STRIPE = C(0xf2ece0);

/** A sloped cloth awning with a hanging edge, striped if the shop likes stripes. */
function addAwning(batch: Batch, x: number, z: number, nx: number, nz: number, width: number, seed: number): void {
  const c = FABRIC[seed % FABRIC.length];
  const n = 6;
  const striped = seed % 3 > 0;
  for (let i = 0; i < n; i++) {
    const color = striped && i % 2 ? STRIPE : c;
    const s0 = (i / n - 0.5) * width;
    const s1 = ((i + 1) / n - 0.5) * width;
    const at = (s: number, out: number): Point => [x + nz * s + nx * out, z - nx * s + nz * out];
    const rows: Array<[number, number]> = [[0.02, 3.5], [1.35, 2.85], [1.35, 2.5]];
    for (let r = 1; r < 3; r++) {
      const [o0, y0] = rows[r - 1];
      const [o1, y1] = rows[r];
      const [ny, nh] = r === 1 ? [0.9, 0.44] : [0, 1];
      const base = batch.pos.length / 3;
      for (const [s, o, y] of [[s0, o0, y0], [s1, o0, y0], [s0, o1, y1], [s1, o1, y1]]) {
        const [px, pz] = at(s, o);
        batch.vertex(px, y, pz, nx * nh, ny, nz * nh, color, s / 1.2, (o + y) / 1.2);
      }
      batch.index.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }
}

/** A long cloth banner hung from a lamp post. */
function addBanner(batch: Batch, x: number, z: number, face: number, seed: number): void {
  const c = FABRIC[(seed >> 2) % 4];
  const [dx, dz] = [Math.cos(face), -Math.sin(face)];
  const base = batch.pos.length / 3;
  for (const [s, y] of [[0.12, 4.2], [0.95, 4.2], [0.12, 6.4], [0.95, 6.4]]) batch.vertex(x + dx * s, y, z + dz * s, Math.sin(face), 0, Math.cos(face), c, s / 1.2, y / 1.2);
  batch.index.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
}

function addBuilding(walls: Batch, roofs: Batch, slate: Batch, b: CityBuilding, seed: number, tint?: THREE.Color): void {
  const palette = b.kind === 'glass' ? GLASS : b.kind === 'house' ? HOUSE : b.kind === 'court' ? COURT : MASONRY;
  const c = tint ?? palette[seed % palette.length];
  const c2 = tint ?? ROOF[seed % ROOF.length];
  const bottom = b.open ? 5.2 : 0;
  const ring = signedArea(b.ring) > 0 ? b.ring : [...b.ring].reverse();
  const floors = Math.max(1, Math.round((b.height - bottom) / 3.4));
  let along = 0;
  ring.forEach((q, i) => {
    const p = ring[(i || ring.length) - 1];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (l < 0.05) return;
    const nx = (q[1] - p[1]) / l;
    const nz = -(q[0] - p[0]) / l;
    const u0 = along / 13.6;
    along += Math.max(3.4, Math.round(l / 3.4) * 3.4);
    const u1 = along / 13.6;
    const v = floors / 4;
    const a = walls.vertex(p[0], bottom, p[1], nx, 0, nz, c, u0, 0);
    walls.vertex(q[0], bottom, q[1], nx, 0, nz, c, u1, 0);
    walls.vertex(p[0], b.height, p[1], nx, 0, nz, c, u0, v);
    walls.vertex(q[0], b.height, q[1], nx, 0, nz, c, u1, v);
    walls.index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  });
  const [cx, cz] = middleOf(b.ring);
  if ((b.kind === 'house' || b.kind === 'court') && ring.length < 9 && inRing(ring, cx, cz)) {
    // Houses get a pitched slate roof
    const peak = b.height + 2.4;
    ring.forEach((q, i) => {
      const p = ring[(i || ring.length) - 1];
      const n = new THREE.Vector3(cx - p[0], peak - b.height, cz - p[1]).cross(new THREE.Vector3(q[0] - p[0], 0, q[1] - p[1])).normalize();
      if (n.y < 0) n.negate();
      const at = slate.pos.length / 3;
      for (const [x, y, z] of [[p[0], b.height, p[1]], [cx, peak, cz], [q[0], b.height, q[1]]]) slate.vertex(x, y, z, n.x, n.y, n.z, c2, x / 9, z / 9);
      slate.index.push(at, at + 1, at + 2);
    });
    return;
  }
  addFlat(roofs, ring, [], b.height, c2);
  if (b.open) {
    // The underside, seen from the street
    const from = roofs.index.length;
    addFlat(roofs, ring, [], bottom, ROOF[2]);
    for (let i = from; i < roofs.index.length; i += 3) {
      const t = roofs.index[i + 1];
      roofs.index[i + 1] = roofs.index[i + 2];
      roofs.index[i + 2] = t;
    }
  }
}

function box(w: number, h: number, d: number, x: number, y: number, z: number, hex: number): THREE.BufferGeometry {
  return paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex);
}
function paint(source: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const g = source.index ? source.toNonIndexed() : source;
  const c = C(hex);
  const n = g.getAttribute('position').count;
  const list = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) list.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(list, 3));
  return g;
}
const cylinder = (r0: number, r1: number, h: number, n: number, y: number, hex: number) => paint(new THREE.CylinderGeometry(r0, r1, h, n).translate(0, y, 0), hex);

function tiled(source: THREE.Texture, repeat: number): THREE.Texture {
  const t = source.clone();
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.setScalar(repeat);
  t.needsUpdate = true;
  return t;
}

/** Spruce: eight rounded, drooping tiers, dark near the trunk and lighter at the branch tips. */
function spruceTree(): THREE.BufferGeometry {
  const parts = [cylinder(0.1, 0.2, 1.6, 8, 0.8, 0x4a3a2e)];
  const SIDES = 24;
  const [deep, mid, tip] = [C(0x23392a), C(0x34543a), C(0x67884f)];
  for (let t = 0; t < 8; t++) {
    const [r, y] = [1.8 * (1 - t / 8.7), 1.45 + t * 0.72];
    // Two rings down the side, so each tier bows out a little before its tips droop
    const g = new THREE.ConeGeometry(r, 1.5, SIDES, 2, true);
    const p = g.getAttribute('position');
    const color = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const h = (p.getY(i) + 0.75) / 1.5; // 0 at the rim, 1 at the top
      const a = Math.atan2(p.getX(i), p.getZ(i));
      // Every other branch reaches out and hangs lower; the amount varies around the tree and from tier to tier
      const reach = Math.max(0, Math.cos(a * (SIDES / 2))) * (0.75 + 0.25 * Math.sin(a * 5 + t * 2.3));
      const out = h === 0 ? 1 + 0.12 * reach : h < 0.9 ? 1.06 : 1;
      p.setXYZ(i, p.getX(i) * out, p.getY(i) + y - (h === 0 ? 0.16 * reach : 0), p.getZ(i) * out);
      const c = h < 0.5 ? mid.clone().lerp(tip, (1 - h * 2) * (0.35 + 0.65 * reach)) : mid.clone().lerp(deep, (h - 0.5) * 2);
      color.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    g.rotateY(t * 0.9);
    g.computeVertexNormals();
    parts.push(g.toNonIndexed());
  }
  return mergeGeometries(parts);
}
/** Broadleaf tree: forked trunk under a crown of loose clumps, shaded from its middle outwards. */
function leafyTree(dark: number, light: number, lite: boolean): THREE.BufferGeometry {
  const parts = [cylinder(0.12, 0.2, 2.4, 6, 1.2, 0x57473a)];
  // Chicago has thousands of mapped trees, so its trees are plainer
  if (!lite) for (const [x, z] of [[0.5, 0.1], [-0.4, 0.35], [0, -0.5]]) parts.push(paint(new THREE.CylinderGeometry(0.05, 0.09, 1.7, 5).rotateZ(-x).rotateX(z).translate(x * 0.75, 2.9, z * 0.75), 0x57473a));
  const clumps = [[0, 4.9, 0, 1.3], [1, 4.1, 0.1, 1.05], [-0.8, 4.2, 0.75, 1.1], [-0.2, 4, -0.95, 1.05]];
  const [low, high] = [C(dark), C(light)];
  for (const [n, [x, y, z, r]] of clumps.entries()) {
    const g = new THREE.IcosahedronGeometry(lite ? r * 1.12 : r, lite ? 0 : 1);
    const [p, q] = [g.getAttribute('position'), g.getAttribute('normal')];
    const color = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i);
      const rough = 1 + 0.17 * Math.sin(v.x * 9 + n) * Math.cos(v.y * 8 + v.z * 7);
      v.multiplyScalar(rough).add(new THREE.Vector3(x, y, z));
      p.setXYZ(i, v.x, v.y, v.z);
      const c = low.clone().lerp(high, THREE.MathUtils.clamp((v.y - 3.1) / 2.8 + (rough - 1) * 1.6, 0, 1));
      color.set([c.r, c.g, c.b], i * 3);
      v.sub(new THREE.Vector3(0, 4, 0)).normalize();
      q.setXYZ(i, v.x, v.y, v.z);
    }
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    parts.push(g);
  }
  return mergeGeometries(parts);
}

function propShapes(leaves: [number, number], treesFar: number, lite: boolean): Record<string, { geometry: THREE.BufferGeometry; shadow: boolean; far: number; smooth?: boolean }> {
  return {
    lamp: { geometry: mergeGeometries([cylinder(0.07, 0.11, 7.4, 5, 3.7, 0x3f464c), box(0.12, 0.12, 1.7, 0, 7.3, 0.8, 0x3f464c), box(0.32, 0.14, 0.7, 0, 7.24, 1.6, 0xfff1c9)]), shadow: false, far: 420 },
    signal: {
      geometry: mergeGeometries([cylinder(0.09, 0.12, 5.6, 5, 2.8, 0x4a5157), box(0.1, 0.1, 2.6, 0, 5.5, 1.3, 0x4a5157), box(0.42, 1.15, 0.34, 0, 5.1, 2.5, 0xe3a82b), box(0.44, 0.24, 0.36, 0, 5.45, 2.5, 0xe0463a), box(0.44, 0.24, 0.36, 0, 4.75, 2.5, 0x3fc06a)]),
      shadow: false,
      far: 420,
    },
    bench: { geometry: mergeGeometries([box(1.7, 0.1, 0.5, 0, 0.48, 0, 0x8a5f3c), box(1.7, 0.5, 0.08, 0, 0.8, -0.24, 0x8a5f3c), box(1.5, 0.45, 0.1, 0, 0.23, 0, 0x3c4248)]), shadow: false, far: 220 },
    bus_stop: {
      geometry: mergeGeometries([box(3.4, 0.12, 1.5, 0, 2.6, -0.4, 0x39434b), box(3.3, 2, 0.06, 0, 1.45, -1.1, 0x9fc4d6), box(0.1, 2.6, 0.1, -1.6, 1.3, 0.2, 0x39434b), box(0.1, 2.6, 0.1, 1.6, 1.3, 0.2, 0x39434b), box(0.6, 0.6, 0.06, 1.6, 3, 0.2, 0xc8323a)]),
      shadow: false,
      far: 320,
    },
    leafy: { geometry: leafyTree(...leaves, lite), shadow: true, far: treesFar, smooth: true },
    spruce: { geometry: spruceTree(), shadow: true, far: 900, smooth: true },
    rail: { geometry: box(0.22, 1, 4.1, 0, 0.5, 0, 0xb9bfc4), shadow: false, far: 700 },
  };
}

function signTexture(text: string, hex: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#151b20';
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = `#${hex.toString(16).padStart(6, '0')}`;
  ctx.fillRect(0, 84, 512, 12);
  let size = 52;
  do ctx.font = `800 ${size--}px "Plus Jakarta Sans", sans-serif`;
  while (ctx.measureText(text).width > 480);
  ctx.fillStyle = '#fff8ea';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 43);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Nine square tubes that stop at different heights, as on the real one. */
function addWillisTower(block: { glass: Batch; flat: Batch; slate: Batch }, b: CityBuilding): void {
  const [cx, cz] = middleOf(b.ring);
  const size = Math.sqrt(Math.abs(signedArea(b.ring))) / 3;
  // Rows run north to south; storeys as built: 50, 66, 90 and 108
  [[205, 368, 270], [442, 442, 368], [270, 368, 205]].forEach((row, r) =>
    row.forEach((height, c) => {
      const [x0, z0] = [cx + (c - 1.5) * size, cz + (r - 1.5) * size];
      const ring: Point[] = [[x0, z0], [x0 + size, z0], [x0 + size, z0 + size], [x0, z0 + size]];
      addBuilding(block.glass, block.flat, block.slate, { ...b, kind: 'glass', height, ring }, 0, DARK);
    }),
  );
}

/** Beyond the map: lake to the east, and rows of plain blocks in the haze on the other sides. */
function cityEdge(city: Downtown, water: THREE.Texture, plain: THREE.Material): { group: THREE.Group; lake: THREE.Mesh } {
  const { minX, minZ, maxX, maxZ } = city.bounds;
  const group = new THREE.Group();
  const shoreX = 1010;
  const map = water.clone();
  map.needsUpdate = true;
  map.repeat.setScalar(400);
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(7000, 14000), new THREE.MeshStandardMaterial({ map, color: 0x9fd0e6, roughness: 0.18, metalness: 0.3, depthTest: false, depthWrite: false }));
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(shoreX + 3500, 0, (minZ + maxZ) / 2);
  group.add(lake);
  const at = new THREE.Object3D();
  const spots: THREE.Matrix4[] = [];
  const noise = (n: number) => Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1;
  const add = (x: number, z: number, n: number, tall: number) => {
    const h = 9 + noise(n) ** 3 * tall;
    at.position.set(x + noise(n + 0.3) * 22, h / 2, z + noise(n + 0.6) * 22);
    at.scale.set(26 + noise(n + 0.1) * 26, h, 26 + noise(n + 0.2) * 26);
    at.updateMatrix();
    spots.push(at.matrix.clone());
  };
  let n = 1;
  for (let row = 0; row < 9; row++) {
    const out = 40 + row * 85;
    const tall = 130 - row * 10;
    for (let x = minX - out; x < shoreX - 120; x += 74) {
      add(x, minZ - out - 50, n++, tall);
      add(x, maxZ + out, n++, tall);
    }
    for (let z = minZ - out; z < maxZ + out; z += 74) add(minX - out - 50, z, n++, tall * 0.7);
  }
  const blocks = new THREE.InstancedMesh(paint(new THREE.BoxGeometry(1, 1, 1), 0x8d8a86), plain, spots.length);
  spots.forEach((m, i) => blocks.setMatrixAt(i, m));
  blocks.computeBoundingSphere();
  group.add(blocks);
  return { group, lake };
}

const RAIL_Y = 6.4;
/** The railway over the streets, with a train running along it. Returns the train's step. */
function elevatedRailway(city: Downtown, root: THREE.Group, plain: THREE.Material): () => void {
  const parts: THREE.BufferGeometry[] = [];
  const beam = (a: Point, b: Point, y: number, w: number, h: number, shift: number, hex: number) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 0.3) return;
    parts.push(paint(new THREE.BoxGeometry(w, h, l + 0.3).translate(shift, 0, 0).rotateY(Math.atan2(b[0] - a[0], b[1] - a[1])).translate((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2), hex));
  };
  for (const line of city.elevated) {
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      beam(a, b, RAIL_Y, 3.4, 0.25, 0, 0x5a4a3c);
      for (const s of [-1, 1]) {
        beam(a, b, RAIL_Y - 0.45, 0.22, 0.9, s * 1.6, 0x55655c);
        beam(a, b, RAIL_Y + 0.22, 0.09, 0.16, s * 0.72, 0xa3aab0);
      }
    }
  }
  for (const [x, z, tx, tz] of city.posts) {
    parts.push(box(0.42, RAIL_Y - 0.5, 0.42, x, (RAIL_Y - 0.5) / 2, z, 0x55655c));
    beam([x, z], [tx, tz], RAIL_Y - 0.6, 0.3, 0.55, 0, 0x55655c);
  }
  const structure = new THREE.Mesh(mergeGeometries(parts), plain);
  structure.castShadow = structure.receiveShadow = true;
  root.add(structure);

  const at: number[] = [0];
  city.train.forEach((p, i) => i && at.push(at[i - 1] + Math.hypot(p[0] - city.train[i - 1][0], p[1] - city.train[i - 1][1])));
  const total = at[at.length - 1];
  const point = (d: number): Point => {
    let i = 1;
    while (i < at.length - 1 && at[i] < d) i++;
    const u = (d - at[i - 1]) / (at[i] - at[i - 1] || 1);
    const [a, b] = [city.train[i - 1], city.train[i]];
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  };
  const car = mergeGeometries([box(2.8, 2.9, 14, 0, 2, 0, 0xb9c1c7), box(2.86, 0.9, 12.6, 0, 2.5, 0, 0x2a333b), box(2.88, 0.22, 14, 0, 1.4, 0, 0x2f6fb0), box(2.4, 0.6, 12, 0, 0.45, 0, 0x33393e)]);
  const cars = Array.from({ length: 6 }, () => {
    const mesh = new THREE.Mesh(car, plain);
    mesh.castShadow = true;
    root.add(mesh);
    return mesh;
  });
  const CAR = 14.8;
  const run = total + CAR * cars.length;
  return () => {
    // About 40 km/h; it runs off one end of the line and comes back on at the other
    const head = (performance.now() * 0.011) % run;
    cars.forEach((mesh, i) => {
      const d = head - i * CAR;
      mesh.visible = d > 7 && d < total - 7;
      if (!mesh.visible) return;
      const [a, b] = [point(d - 5), point(d + 5)];
      mesh.position.set((a[0] + b[0]) / 2, RAIL_Y + 0.1, (a[1] + b[1]) / 2);
      mesh.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]);
    });
  };
}

/** The low wooded skyline around a flat city: three uneven bands, paler with distance. */
function treeLine(x: number, z: number): THREE.Mesh {
  const batch = new Batch();
  [[3300, 34, 0x3c4a2c], [3900, 58, 0x4d5b41], [4700, 88, 0x66705c]].forEach(([r, h, hex], band) => {
    const n = 420;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const top = h * (0.72 + 0.16 * Math.sin(a * 9 + band) + 0.1 * Math.sin(a * 31 + band * 2) + 0.07 * Math.sin(a * 113));
      const k = batch.vertex(Math.cos(a) * r, 0, Math.sin(a) * r, 0, 1, 0, C(hex), 0, 0);
      batch.vertex(Math.cos(a) * r, top, Math.sin(a) * r, 0, 1, 0, C(hex), 0, 0);
      if (i < n) batch.index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  });
  const mesh = new THREE.Mesh(batch.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }));
  mesh.position.set(x, 0, z);
  return mesh;
}

/** A stall facing the street (+z). */
function vendorModel(v: CityVendor, textures: ProceduralTextureSet, plain: THREE.Material, cloth: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const parts: THREE.BufferGeometry[] = [];
  const fabric: THREE.BufferGeometry[] = [];
  let signY = 3.5;
  let signZ = 1.75;
  let signW = 5.2;
  const stripes = (z: number, y: number, w: number) => {
    for (let i = 0; i < 6; i++) fabric.push(box(w / 6, 0.12, 1.7, -w / 2 + (w / 6) * (i + 0.5), y, z, i % 2 ? 0xf3ede2 : v.color));
  };
  if (v.look === 'diner') {
    // A roadside diner: a long box with a chrome band, a wall of windows and a tall sign out front
    signY = 6.4;
    signZ = 4.2;
    signW = 8;
    parts.push(
      box(12, 4, 7, 0, 2, 0, 0xf1ece2),
      box(12.3, 0.6, 7.3, 0, 0.3, 0, v.color),
      box(12.2, 0.3, 7.2, 0, 2.05, 0, 0xc8ced2),
      box(12.8, 0.35, 7.8, 0, 4.15, 0, 0x5d6468),
      box(8.4, 1.4, 0.1, -1.4, 2.9, 3.52, 0x2a3036),
      box(1.5, 2.7, 0.12, 4.5, 1.35, 3.53, 0x6b4527),
      box(0.25, 6.2, 0.25, -4.5, 3.1, 4.2, 0xaab3b9),
      box(0.25, 6.2, 0.25, 4.5, 3.1, 4.2, 0xaab3b9),
    );
  } else if (v.look === 'underground') {
    // Steps down to a cellar door: a squat concrete head-house, a dark doorway and a strip of purple light
    signY = 3.1;
    signZ = 1.95;
    signW = 4.2;
    parts.push(
      box(4.2, 2.6, 3.6, 0, 1.3, 0, 0x8d8f8c),
      box(4.5, 0.25, 3.9, 0, 2.7, 0, 0x5d6468),
      box(1.5, 2.1, 0.1, 0, 1.05, 1.81, 0x0b0a0d),
      box(1.9, 0.12, 0.12, 0, 2.2, 1.86, 0xb04cff),
      paint(new THREE.BoxGeometry(1.5, 0.08, 1.6).rotateX(-0.5).translate(0, 0.35, 2.55), 0x3a3d40),
    );
  } else if (v.kind === 'food') {
    parts.push(box(5, 2.3, 2.4, 0, 1.55, 0, 0xf1ece2), box(5, 0.5, 2.44, 0, 0.75, 0, v.color), box(3, 1, 0.1, -0.4, 1.95, 1.2, 0x2a3036), box(3.2, 0.1, 0.6, -0.4, 1.4, 1.45, 0xc8ced2));
    for (const x of [-1.7, 1.7]) for (const z of [-1, 1]) parts.push(paint(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 10).rotateX(Math.PI / 2).translate(x, 0.4, z), 0x1c2024));
    stripes(1.95, 2.7, 3.4);
  } else if (v.kind === 'mill') {
    signY = 5.6;
    signZ = 3.1;
    signW = 9;
    parts.push(box(12, 4.6, 0.3, 0, 2.3, -3, 0x8a5a34), box(12.6, 0.3, 7, 0, 4.9, 0, 0x5d6468));
    for (const x of [-5.8, 0, 5.8]) parts.push(box(0.4, 4.8, 0.4, x, 2.4, 2.8, 0x6b4527));
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) parts.push(paint(new THREE.CylinderGeometry(0.42, 0.42, 5, 8).rotateZ(Math.PI / 2).translate(-3, 0.42 + r * 0.74, -1.6 + i * 0.86 + r * 0.43), 0x9a6b42));
    for (let i = 0; i < 6; i++) parts.push(box(3.6, 0.22, 1.8, 3, 0.2 + i * 0.27, -0.4, i % 2 ? 0xd9b27c : 0xc79a62));
  } else if (v.kind === 'ops' || v.kind === 'market') {
    const body = v.kind === 'ops' ? 0x2d3f4d : 0x33303a;
    parts.push(box(5.2, 2.3, 2.3, 0, 1.6, 0, body), box(1.4, 1.5, 2.25, 3.2, 1.2, 0, body), box(0.1, 0.7, 1.9, 3.92, 1.6, 0, 0x9fc4d6), box(2.6, 1.5, 0.08, -0.8, 1.7, 1.18, v.kind === 'ops' ? 0x3f7fae : 0x1a181e));
    for (const x of [-1.8, 2.7]) for (const z of [-1, 1]) parts.push(paint(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 10).rotateX(Math.PI / 2).translate(x, 0.45, z), 0x15181b));
    if (v.kind === 'market') for (const [x, h] of [[-2.2, 0.8], [-1.3, 0.55], [1.4, 0.7]]) parts.push(box(0.8, h, 0.7, x, h / 2, 2, 0x8f6f48));
    else parts.push(cylinder(0.05, 0.05, 2.4, 5, 4, 0xaab3b9), box(1.2, 0.6, 0.1, 0, 4.9, 0, 0xaab3b9));
  } else {
    parts.push(box(4.4, 2.5, 2.2, 0, 1.25, -0.6, 0xe6e0d4), box(3.2, 1.1, 0.1, 0, 1.6, 0.52, 0x27313a), box(4.6, 0.16, 2.8, 0, 2.6, -0.4, v.color));
    stripes(1.2, 2.5, 4.4);
  }
  const mesh = new THREE.Mesh(mergeGeometries(parts), plain);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  if (fabric.length) {
    const awning = new THREE.Mesh(mergeGeometries(fabric), cloth);
    awning.castShadow = true;
    g.add(awning);
  }
  if (v.kind === 'cab' || v.kind === 'tow' || v.kind === 'race') {
    const car = createTrafficCarModel(v.color, false, textures).group;
    car.position.set(0, 0, 3.4);
    car.rotation.y = Math.PI / 2;
    car.scale.setScalar(0.8);
    g.add(car);
  }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(signW, signW * 0.1875), new THREE.MeshBasicMaterial({ map: signTexture(v.name, v.color), side: THREE.DoubleSide }));
  sign.position.set(0, signY, signZ);
  g.add(sign);
  g.position.set(v.x, 0, v.z);
  g.rotation.y = v.face;
  return g;
}

/** Scales a model to a height and, if given, a footprint, and stands it on the ground. */
function fit(model: THREE.Object3D, height: number, width?: number): THREE.Object3D {
  const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
  const y = height / size.y;
  const xz = width ? width / Math.max(size.x, size.z) : y;
  model.scale.set(xz, y, xz);
  return model;
}
const middleOf = (ring: Point[]): Point => {
  const xs = ring.map((p) => p[0]);
  const zs = ring.map((p) => p[1]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
};

const vendorsAdded = new WeakSet<Downtown>();
const built = new WeakMap<ProceduralTextureSet, Map<CityId, BuiltCalgaryMap>>();

/** What sets each city apart once its streets and buildings are in place. */
const STYLES: Record<CityId, { prairie: number; verge: [number, number]; leaves: [number, number]; spruceEvery: number; treesFar: number; treeScale: number; garage: string; landmarks: string[] }> = {
  downtown_calgary: {
    prairie: 0x8b9180,
    verge: [2.8, 2.8],
    leaves: [0x7a5a2c, 0xd1a24a],
    spruceEvery: 4,
    treesFar: 900,
    treeScale: 1,
    garage: 'Alpine Garage',
    landmarks: ['The Bow', 'Brookfield Place', 'Telus Sky', 'Calgary Central Library'],
  },
  chicago_312: {
    prairie: 0x7d8078,
    verge: [3, 2.6],
    leaves: [0x5f5324, 0xb9963f],
    spruceEvery: 40,
    treesFar: 520,
    treeScale: 1.15,
    garage: 'Printers Row Garage',
    landmarks: ['Aon Center', 'Merchandise Mart', 'Tribune Tower', 'Chicago Cultural Center', 'Art Institute of Chicago'],
  },
  frayser_memphis: {
    prairie: 0x66724a,
    verge: [2.2, 1.4],
    leaves: [0x34481f, 0x8a9a45],
    spruceEvery: 11,
    treesFar: 520,
    treeScale: 1.45,
    garage: 'Boulevard Garage',
    landmarks: ['Bluff Lantern Court', 'Frayser Park'],
  },
};

/** The city's data must already be loaded: see `fetchCity`. */
/** Where Bow Trail SW meets the west edge of downtown, between its two carriageways. */
const PASS_Z = -121;

export function buildCity(id: CityId, textures: ProceduralTextureSet): BuiltCalgaryMap {
  let maps = built.get(textures);
  if (!maps) built.set(textures, (maps = new Map()));
  let map = maps.get(id);
  if (!map) maps.set(id, (map = build(getCity(id)!, textures)));
  return map;
}

function build(city: Downtown, textures: ProceduralTextureSet): BuiltCalgaryMap {
  const style = STYLES[city.id];
  const suburb = city.id === 'frayser_memphis';
  const root = new THREE.Group();
  const { minX, minZ, maxX, maxZ } = city.bounds;
  const [midX, midZ] = [(minX + maxX) / 2, (minZ + maxZ) / 2];

  // Buildings between the camera and the player fade to a dither, so the car is never lost behind a tower.
  const seeThrough = { value: new THREE.Vector4(0, 0, 0, 0) };
  const fade = (material: THREE.Material) => {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.seeThrough = seeThrough;
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', 'uniform vec4 seeThrough;\nvoid main() {\n  if (seeThrough.w > 0.0) {\n    vec3 at = -vViewPosition;\n    float t = dot(at, seeThrough.xyz) / dot(seeThrough.xyz, seeThrough.xyz);\n    if (t < 0.93 && distance(at, seeThrough.xyz * t) < seeThrough.w * (0.35 + 0.65 * t) && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y) * 2.0, 5.0) > 0.5) discard;\n  }');
    };
    return material;
  };
  // UVs on building fronts count 13.6 m tiles; everywhere else one unit is 9 m.
  const materials = {
    glass: fade(pbr('front-glass', 1, { envMapIntensity: 1.3 })),
    brick: fade(pbr('front-brick', 1)),
    stone: fade(pbr('front-stone', 1)),
    flat: fade(pbr('pavers', 3)),
    slate: fade(pbr('slate', 2.5)),
    canvas: fade(pbr('canvas', 1, { side: THREE.DoubleSide, metalness: 0 })),
    denim: fade(pbr('denim', 1, { side: THREE.DoubleSide, metalness: 0 })),
  };
  const plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true });
  // Leaves are shaded smoothly; flat shading made the trees look like folded paper
  const foliage = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });

  // ---- Ground: one mesh painted back to front, so layers at the same height never flicker ----
  const base = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000), new THREE.MeshStandardMaterial({ color: style.prairie, roughness: 1 }));
  base.rotation.x = -Math.PI / 2;
  base.position.set(midX, 0, midZ);
  base.receiveShadow = true;
  base.renderOrder = -20;
  root.add(base);

  const [slab, grass, river, walks, roads, paint2] = Array.from({ length: 6 }, () => new Batch());
  addFlat(slab, [[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ]], [], 0, C(suburb ? 0xa9b583 : 0xaaa9a2));
  for (const p of city.parks) addArea(grass, p.rings, C(0xb9c98e));
  for (const w of city.water) addArea(river, w, C(0x9fd0e6));
  for (const d of city.decks) addFlat(walks, d, [], 0, C(0xc2b8a6));
  for (const e of city.edges) if (e.cls < 3) addRibbon(walks, e.pts, e.width / 2 + (e.cls === 0 ? 1 : style.verge[e.cls - 1]), C(e.cls === 0 ? 0x868b8d : 0xc9c7bf));
  if (suburb) {
    // Driveways: from each house to its street
    for (const b of city.buildings) {
      if (b.kind !== 'house') continue;
      const [x, z] = middleOf(b.ring);
      const road = city.roadNear(x, z);
      if (road && road.d < 42) addQuad(walks, [x, z], [road.x, road.z], 1.5, 0, C(0xb9b5aa));
    }
  }
  const tarmac = [0x54595e, 0x5b6065, 0x63686c, 0x7a786f, 0xb9a994].map(C);
  for (const cls of [3, 4, 2, 1, 0]) for (const e of city.edges) if (e.cls === cls) addRibbon(roads, e.pts, e.width / 2, tarmac[cls]);
  for (const t of city.tracks) {
    for (let i = 1; i < t.length; i++) for (const s of [-0.72, 0.72]) addQuad(paint2, t[i - 1], t[i], 0.07, s, C(0x9aa3a9));
  }
  addMarkings(paint2, city);
  const flat = { depthTest: false, depthWrite: false };
  const water = textures.waterGlacial.clone();
  water.needsUpdate = true;
  water.wrapS = water.wrapT = THREE.RepeatWrapping;
  water.repeat.setScalar(0.35);
  const layer = (batch: Batch, material: THREE.Material, order: number) => {
    const mesh = new THREE.Mesh(batch.geometry(), material);
    mesh.renderOrder = order;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    root.add(mesh);
    return mesh;
  };
  const pavers = pbr('pavers', 9 / 4, flat);
  const lawn = new THREE.MeshStandardMaterial({ map: textures.terrainLayers ? tiled(textures.groundAlpine, 1) : null, vertexColors: true, roughness: 1, ...flat });
  layer(slab, suburb ? lawn : pavers, -16);
  layer(grass, lawn, -15);
  const waterMesh = layer(river, new THREE.MeshStandardMaterial({ map: water, vertexColors: true, roughness: 0.18, metalness: 0.3, ...flat }), -14);
  layer(walks, pavers, -13);
  layer(roads, pbr('asphalt', 9 / 5, flat), -12);
  layer(paint2, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, ...flat }), -11);

  // ---- Buildings ----
  const blocks = new Map<string, Record<keyof typeof materials, Batch>>();
  const blockAt = (x: number, z: number) => {
    const key = `${Math.floor(x / BLOCK)},${Math.floor(z / BLOCK)}`;
    let block = blocks.get(key);
    if (!block) blocks.set(key, (block = { glass: new Batch(), brick: new Batch(), stone: new Batch(), flat: new Batch(), slate: new Batch(), canvas: new Batch(), denim: new Batch() }));
    return block;
  };
  city.buildings.forEach((b, i) => {
    if (b.kind === 'tower' || b.kind === 'dome') return;
    if (b.kind === 'willis') {
      addWillisTower(blockAt(b.ring[0][0], b.ring[0][1]), b);
      return;
    }
    const block = blockAt(b.ring[0][0], b.ring[0][1]);
    const seed = Math.abs(i * 7919) % 9973;
    addBuilding(b.kind === 'glass' ? block.glass : b.height <= (suburb ? 3.2 : 5) ? block.flat : seed % 5 > 2 ? block.stone : block.brick, block.flat, block.slate, b, seed);
  });

  // ---- Cloth: awnings on real shop and restaurant fronts, banners down the main streets ----
  const boxes = city.buildings.filter((b) => !b.open && b.kind !== 'tower' && b.kind !== 'dome').map((b) => ({ ring: signedArea(b.ring) > 0 ? b.ring : [...b.ring].reverse(), x: middleOf(b.ring), r: Math.max(...b.ring.map((p) => Math.hypot(p[0] - middleOf(b.ring)[0], p[1] - middleOf(b.ring)[1]))) }));
  const hung: Point[] = [];
  const shops = new Set(['restaurant', 'cafe', 'fast_food', 'bar', 'pub', 'bakery', 'ice_cream', 'hotel', 'clothing_store', 'book_store', 'convenience_store', 'supermarket', 'music_shop', 'art_gallery', 'theatre', 'nightclub']);
  city.places.forEach((p, i) => {
    if (!shops.has(p.kind)) return;
    let best = 22;
    let found: { x: number; z: number; nx: number; nz: number; l: number } | null = null;
    for (const b of boxes) {
      if (Math.hypot(b.x[0] - p.x, b.x[1] - p.z) > b.r + best) continue;
      b.ring.forEach((q, k) => {
        const o = b.ring[(k || b.ring.length) - 1];
        const l = Math.hypot(q[0] - o[0], q[1] - o[1]);
        if (l < 4.5) return;
        const nx = (q[1] - o[1]) / l;
        const nz = -(q[0] - o[0]) / l;
        if ((p.x - o[0]) * nx + (p.z - o[1]) * nz < 1.5) return; // facing away from the street
        const u = Math.max(2.2 / l, Math.min(1 - 2.2 / l, ((p.x - o[0]) * (q[0] - o[0]) + (p.z - o[1]) * (q[1] - o[1])) / (l * l)));
        const x = o[0] + (q[0] - o[0]) * u;
        const z = o[1] + (q[1] - o[1]) * u;
        const d = Math.hypot(x - p.x, z - p.z);
        if (d < best && hung.every((h) => Math.hypot(h[0] - x, h[1] - z) > 5)) {
          best = d;
          found = { x, z, nx, nz, l };
        }
      });
    }
    if (!found) return;
    const f: { x: number; z: number; nx: number; nz: number } = found;
    hung.push([f.x, f.z]);
    addAwning(blockAt(f.x, f.z).canvas, f.x, f.z, f.nx, f.nz, 4.2, i * 31);
  });
  city.props.lamp.forEach((l, i) => {
    if (city.id === 'downtown_calgary' && i % 2 === 0) addBanner(blockAt(l.x, l.z).denim, l.x, l.z, l.face, i);
  });

  for (const block of blocks.values()) {
    for (const [kind, batch] of Object.entries(block) as Array<[keyof typeof materials, Batch]>) {
      if (!batch.index.length) continue;
      const mesh = new THREE.Mesh(batch.geometry(), materials[kind]);
      mesh.castShadow = mesh.receiveShadow = true;
      root.add(mesh);
    }
  }

  // ---- Landmarks ----
  const landmarks: MapLandmark[] = [];
  for (const b of city.buildings) {
    if (b.kind !== 'tower' && b.kind !== 'dome') continue;
    const [x, z] = middleOf(b.ring);
    const span = Math.max(...b.ring.map((p) => Math.hypot(p[0] - x, p[1] - z))) * 2;
    const model = b.kind === 'tower' ? fit(createCalgaryTower(), b.height) : fit(createSaddledome(), 36, span);
    model.position.set(x, 0, z);
    root.add(model);
    landmarks.push({ x, z, label: b.kind === 'tower' ? 'Calgary Tower' : 'Saddledome' });
  }
  for (const name of style.landmarks) {
    const b = city.buildings.find((o) => o.name.startsWith(name)) ?? city.places.find((p) => p.name.startsWith(name));
    if (!b) continue;
    const [x, z] = 'ring' in b ? middleOf(b.ring) : [b.x, b.z];
    landmarks.push({ x, z, label: name });
  }
  const willis = city.buildings.find((b) => b.kind === 'willis');
  if (willis) {
    const [x, z] = middleOf(willis.ring);
    landmarks.push({ x, z, label: 'Willis Tower' });
    for (const s of [-1, 1]) {
      const mast = new THREE.Mesh(mergeGeometries([cylinder(2.4, 3, 26, 10, 13, 0xe6edf2), cylinder(0.5, 1.7, 59, 8, 55, 0xe6edf2)]), plain);
      mast.position.set(x + s * 11, willis.height, z);
      root.add(mast);
    }
  }
  const bean = city.marks.get('Cloud Gate');
  if (bean) {
    const model = createCloudGateBean();
    model.scale.setScalar(1.15);
    model.rotation.y = Math.PI / 2;
    model.position.set(bean[0], 0, bean[1]);
    root.add(model);
    landmarks.push({ x: bean[0], z: bean[1], label: 'Cloud Gate' });
  }
  const wheel = city.marks.get('Centennial Wheel');
  if (wheel) {
    const model = createNavyPierFerrisWheel();
    model.children[0].visible = false; // its own little pier: the real one is already there
    model.scale.setScalar(2.7);
    model.position.set(wheel[0] - 8 * 2.7, 0, wheel[1]);
    root.add(model);
    landmarks.push({ x: wheel[0], z: wheel[1], label: 'Navy Pier' });
  }
  const court = city.places.find((p) => p.name === 'Bluff Lantern Court');
  if (court) {
    // A low sign at the entrance, facing the street
    const rings = city.buildings.filter((b) => b.kind === 'court').map((b) => middleOf(b.ring));
    const [mx, mz] = [0, 1].map((k) => rings.reduce((s, r) => s + r[k], 0) / rings.length);
    const l = Math.hypot(mx - court.x, mz - court.z) || 1;
    const sign = new THREE.Group();
    sign.add(new THREE.Mesh(mergeGeometries([box(5.6, 0.5, 0.7, 0, 0.25, 0, 0x8d6a58), box(5.4, 1.2, 0.3, 0, 1.1, 0, 0x5f9aa0)]), plain));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(5, 0.94), new THREE.MeshBasicMaterial({ map: signTexture(court.name, 0x6fa7a6) }));
    face.position.set(0, 1.1, 0.17);
    sign.add(face);
    sign.position.set(court.x + ((mx - court.x) / l) * 6, 0, court.z + ((mz - court.z) / l) * 6);
    sign.rotation.y = Math.atan2(court.x - mx, court.z - mz);
    root.add(sign);
  }
  const peace = city.edges.filter((e) => /Peace Bridge/.test(e.name)).sort((a, b) => b.length - a.length)[0];
  if (peace) {
    const [a, b] = [peace.pts[0], peace.pts[peace.pts.length - 1]];
    const model = createPeaceBridge(Math.hypot(b[0] - a[0], b[1] - a[1]));
    model.children[0].visible = false; // the deck: the street surface is already there
    model.position.set((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2);
    model.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]);
    root.add(model);
    landmarks.push({ x: model.position.x, z: model.position.z, label: 'Peace Bridge' });
  }

  // ---- Street furniture, trees and bridge rails ----
  const shapes = propShapes(style.leaves, style.treesFar, city.props.tree.length > 7000);
  const spots: Record<string, Array<{ x: number; z: number; face: number; scale?: number }>> = {
    lamp: city.props.lamp,
    signal: city.props.signal,
    bench: city.props.bench,
    bus_stop: city.props.bus_stop,
    leafy: [],
    spruce: [],
    rail: [],
  };
  city.props.tree.forEach((t, i) => spots[i % style.spruceEvery ? 'leafy' : 'spruce'].push({ x: t.x, z: t.z, face: i, scale: (0.75 + ((i * 37) % 60) / 100) * style.treeScale }));
  for (const e of city.edges) {
    for (let i = 1; i < e.pts.length; i++) {
      const [a, b] = [e.pts[i - 1], e.pts[i]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 2 || /Peace Bridge/.test(e.name)) continue;
      const [dx, dz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      for (let d = 2; d < l; d += 4) {
        for (const s of [-1, 1]) {
          const off = s * (e.width / 2 + 0.6);
          const x = a[0] + dx * d - dz * off;
          const z = a[1] + dz * d + dx * off;
          if (city.inWater(x, z)) spots.rail.push({ x, z, face: Math.atan2(dx, dz) });
        }
      }
    }
  }
  if (suburb) {
    // Woods just past the edge of the map
    for (let row = 0; row < 3; row++) {
      const out = 9 + row * 11;
      for (let x = minX - out; x < maxX + out; x += 13) for (const z of [minZ - out, maxZ + out]) spots.leafy.push({ x: x + (row % 2) * 6, z: z + Math.sin(x) * 4, face: x, scale: 1.5 + Math.abs(Math.sin(x * 3.1)) * 0.7 });
      for (let z = minZ - out; z < maxZ + out; z += 13) for (const x of [minX - out, maxX + out]) spots.leafy.push({ x: x + Math.sin(z) * 4, z: z + (row % 2) * 6, face: z, scale: 1.5 + Math.abs(Math.sin(z * 3.1)) * 0.7 });
    }
  }
  const nearby: Array<{ mesh: THREE.InstancedMesh; x: number; z: number; far: number }> = [];
  const dummy = new THREE.Object3D();
  for (const [kind, list] of Object.entries(spots)) {
    const shape = shapes[kind];
    const cells = new Map<string, typeof list>();
    for (const p of list) {
      const key = `${Math.floor(p.x / BLOCK)},${Math.floor(p.z / BLOCK)}`;
      const cell = cells.get(key);
      if (cell) cell.push(p);
      else cells.set(key, [p]);
    }
    for (const [key, cell] of cells) {
      const mesh = new THREE.InstancedMesh(shape.geometry, shape.smooth ? foliage : plain, cell.length);
      cell.forEach((p, i) => {
        dummy.position.set(p.x, 0, p.z);
        dummy.rotation.y = p.face;
        dummy.scale.setScalar(p.scale ?? 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.castShadow = shape.shadow;
      mesh.computeBoundingSphere();
      root.add(mesh);
      const [cx, cz] = key.split(',').map((n) => (Number(n) + 0.5) * BLOCK);
      nearby.push({ mesh, x: cx, z: cz, far: shape.far + BLOCK * 0.7 });
    }
  }

  // ---- Calgary's highway west: Bow Trail runs on through a gap in the west wall, out to the mountains ----
  const pass =
    city.id === 'downtown_calgary'
      ? createMountainPass(minX, PASS_Z, { grass: textures.groundAlpine, scree: textures.groundPass, bumps: textures.terrainLayers?.groundErosionNormal })
      : null;
  city.annex = pass && { gapZ: PASS_Z, gapHalf: PASS_GAP, clamp: pass.clamp };
  const ground = pass ? pass.groundAt : () => 0;
  if (pass && !city.vendors.some((v) => v.name === 'Pass Freight')) city.vendors.push(...mountainVendorSpots(minX, PASS_Z));

  // ---- Vendors and the garage ----
  const vendors = cityVendors(city);
  const square = (x: number, z: number, face: number, w: number, d: number, back: number): Point[] =>
    ([[-w, -d], [w, -d], [w, d], [-w, d]] as Point[]).map(([a, b]) => [x + a * Math.cos(face) + (b + back) * Math.sin(face), z - a * Math.sin(face) + (b + back) * Math.cos(face)]);
  const garage = city.vendors.find((v) => v.kind === 'garage')!;
  const bay = createAlpineGarage(textures);
  bay.position.set(garage.x, 0, garage.z);
  bay.rotation.y = garage.face;
  root.add(bay);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xf5b041, transparent: true, opacity: 0.6, depthWrite: false });
  for (const v of vendors) {
    const model = vendorModel(v, textures, plain, materials.canvas);
    model.position.y = ground(v.x, v.z);
    root.add(model);
    const mark = new THREE.Mesh(new THREE.RingGeometry(2.3, 2.7, 28), ringMat);
    mark.rotation.x = -Math.PI / 2;
    mark.position.set(v.stop[0], ground(v.stop[0], v.stop[1]) + 0.12, v.stop[1]);
    root.add(mark);
    landmarks.push({ x: v.x, z: v.z, label: v.name, icon: v.icon });
  }
  if (!vendorsAdded.has(city)) {
    vendorsAdded.add(city);
    if (bean) city.addSolid(square(bean[0], bean[1], 0, 5, 10, 0));
    if (wheel) for (const s of [-1, 1]) city.addSolid(square(wheel[0] + s * 9, wheel[1], 0, 2.5, 7, 0));
    city.addSolid(square(garage.x, garage.z, garage.face, 7, 4.8, 0));
    for (const v of vendors) {
      const [w, d] = v.kind === 'mill' ? [6, 3.2] : v.look === 'diner' ? [6.2, 3.7] : v.look === 'underground' ? [2.2, 1.9] : [2.7, 1.3];
      city.addSolid(square(v.x, v.z, v.face, w, d, 0));
    }
    if (pass) city.addSolid(square(pass.garage.x, pass.garage.z, pass.garage.face, 7, 4.8, 0));
  }
  if (pass) {
    const g = pass.garage;
    const town = createAlpineGarage(textures);
    town.position.set(g.x, ground(g.x, g.z), g.z);
    town.rotation.y = g.face;
    root.add(town);
    landmarks.push({ x: g.x, z: g.z, label: 'Mountain Garage' });
  }
  landmarks.push({ x: garage.x, z: garage.z, label: style.garage });

  // ---- Edge of the map: a low barrier, then prairie and mountains, or wooded hills ----
  const [gapLo, gapHi] = pass ? [PASS_Z - PASS_GAP, PASS_Z + PASS_GAP] : [midZ, midZ];
  const barrier = new THREE.Mesh(
    mergeGeometries([
      box(maxX - minX, 1.1, 0.6, midX, 0.55, minZ, 0xd7d2c8),
      box(maxX - minX, 1.1, 0.6, midX, 0.55, maxZ, 0xd7d2c8),
      box(0.6, 1.1, gapLo - minZ, minX, 0.55, (minZ + gapLo) / 2, 0xd7d2c8),
      box(0.6, 1.1, maxZ - gapHi, minX, 0.55, (gapHi + maxZ) / 2, 0xd7d2c8),
      box(0.6, 1.1, maxZ - minZ, maxX, 0.55, midZ, 0xd7d2c8),
    ]),
    plain,
  );
  root.add(barrier);
  if (city.id === 'chicago_312') {
    const { group, lake } = cityEdge(city, water, plain);
    root.add(group);
    // The same slow ripple as the river
    lake.renderOrder = -19;
  } else if (suburb) root.add(treeLine(midX, midZ));
  else {
    const mountains = createRockies(330, 'alpine_mix');
    mountains.scale.set(9, 7, 9);
    mountains.position.set(midX, 0, midZ);
    if (pass) {
      clearRockies(mountains, pass.overlaps);
      root.add(pass.group);
    }
    root.add(mountains);
  }

  const train = city.train.length ? elevatedRailway(city, root, plain) : null;

  const player = new THREE.Vector3();
  return {
    id: city.id,
    root,
    groundAt: pass?.groundAt,
    waterMesh,
    colliders: [],
    roads2D: [],
    riverBands: [],
    waypoints: city.spots,
    patrolLoop: city.circuit,
    landmarks,
    garagePos: garage.stop,
    garages: pass ? [pass.garage.stop] : undefined,
    spawnPos: garage.stop,
    spawnHeading: garage.face - Math.PI / 2,
    worldRadius: (maxX - minX) / 2,
    city,
    vendors,
    update: (camera, x, z, clear) => {
      pass?.update(x, z);
      for (const n of nearby) n.mesh.visible = Math.hypot(n.x - x, n.z - z) < n.far;
      train?.();
      camera.updateMatrixWorld();
      player.set(x, 1.4, z).applyMatrix4(camera.matrixWorldInverse);
      seeThrough.value.set(player.x, player.y, player.z, clear);
    },
  };
}
