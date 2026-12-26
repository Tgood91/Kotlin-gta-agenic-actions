import rawDowntown from './downtown.json?raw';
import chicagoUrl from './chicago.json?url';
import frayserUrl from './frayser.json?url';
import type { MapId } from './types';

/**
 * Real cities at true size (1 unit = 1 metre; x east, z south): downtown Calgary, measured from the
 * Calgary Tower, central Chicago, measured from State and Madison, and Frayser in Memphis. Built by tools/calgary-map/downtown.mjs from OpenStreetMap data.
 * Map data © OpenStreetMap contributors, ODbL. Keep that credit visible wherever the map is shown.
 */
export const MAP_CREDIT = '© OpenStreetMap contributors';

export type Point = [number, number];
export type RoadClass = 0 | 1 | 2 | 3 | 4; // highway, main, street, alley, walking street
export type VendorKind = 'garage' | 'cab' | 'food' | 'market' | 'mill' | 'ops' | 'race' | 'parcel' | 'tow';

export interface CityEdge {
  a: number;
  b: number;
  cls: RoadClass;
  width: number;
  name: string;
  oneway: 0 | 1 | 2;
  clear: boolean;
  pts: Point[];
  length: number;
}
export interface CityBuilding {
  kind: 'glass' | 'brick' | 'house' | 'tower' | 'dome' | 'court' | 'willis';
  height: number;
  /** Cars pass underneath it. */
  open: boolean;
  name: string;
  ring: Point[];
}
export interface CityPlace {
  name: string;
  kind: string; // a Mapbox category name
  x: number;
  z: number;
}
export interface CityVendorSpot {
  kind: VendorKind;
  x: number;
  z: number;
  stop: Point;
  face: number;
  /** Vendors outside the street data carry their own name and look. */
  name?: string;
  pitch?: string;
  look?: 'diner' | 'underground';
  /** A job on fixed stops instead of random ones. */
  offer?: { title: string; about: string };
  course?: Array<{ label: string; x: number; z: number; done: string; rolling?: boolean }>;
  courseTitle?: string;
  /** Base pay, pay per metre, and the metres per second the clock allows. */
  courseRate?: [number, number, number];
}
type Prop = { x: number; z: number; face: number };
interface Link {
  edge: number;
  forward: boolean;
  to: number;
}

const CELL = 40;
const cellKey = (x: number, z: number) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);

function unpack(list: number[]): Point[] {
  const out: Point[] = [];
  let x = 0;
  let z = 0;
  for (let i = 0; i < list.length; i += 2) {
    x += list[i];
    z += list[i + 1];
    out.push([x / 10, z / 10]);
  }
  return out;
}

export function inRing(ring: Point[], x: number, z: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j];
    const b = ring[i];
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

export interface SolidHit {
  x: number;
  z: number;
  nx: number;
  nz: number;
  hit: boolean;
}

export type CityId = Extract<MapId, 'downtown_calgary' | 'chicago_312' | 'frayser_memphis'>;

export class Downtown {
  readonly bounds: { minX: number; minZ: number; maxX: number; maxZ: number };
  readonly nodes: Point[];
  readonly edges: CityEdge[];
  readonly buildings: CityBuilding[];
  readonly water: Point[][][];
  readonly parks: Array<{ name: string; rings: Point[][] }>;
  readonly places: CityPlace[];
  readonly vendors: CityVendorSpot[];
  readonly circuit: Point[];
  readonly spots: Point[];
  readonly tracks: Point[][];
  /** Piers: solid ground over water. */
  readonly decks: Point[][];
  /** Railway above the streets, the posts that carry it (post and track positions), and one run for a train. */
  readonly elevated: Point[][];
  readonly posts: Array<[number, number, number, number]>;
  readonly train: Point[];
  /** Spots for landmark models, by name. */
  readonly marks: Map<string, Point>;
  readonly props: Record<'lamp' | 'signal' | 'bench' | 'bus_stop' | 'tree', Prop[]>;
  /** Streets leaving each junction: legal for traffic, and any direction for police and GPS. */
  readonly legal: Link[][];
  readonly links: Link[][];

  /** Open country past the west wall, reached through a gap in it. Only the player goes there: see `resolve`'s `roam`. */
  /** Land beyond the west wall, reached through a gap in it: keeps a point within its drivable corridor. */
  annex: { gapZ: number; gapHalf: number; clamp(x: number, z: number, r: number): [number, number] } | null = null;

  private readonly solids: Point[][] = [];
  private readonly solidCells = new Map<number, number[]>();
  private readonly roadCells = new Map<number, Array<[number, number]>>();

  constructor(readonly id: CityId, json: string) {
    const raw = JSON.parse(json);
    const [minX, minZ, maxX, maxZ] = raw.bounds;
    this.bounds = { minX, minZ, maxX, maxZ };
    this.nodes = unpack(raw.nodes);
    this.edges = raw.edges.map(([a, b, cls, width, name, flags, pts]: [number, number, RoadClass, number, number, number, number[]]) => {
      const line = unpack(pts);
      let length = 0;
      for (let i = 1; i < line.length; i++) length += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
      return { a, b, cls, width: width / 10, name: raw.names[name], oneway: (flags & 3) as 0 | 1 | 2, clear: !!(flags & 4), pts: line, length };
    });
    this.buildings = raw.buildings.map(([kind, h, open, name, ring]: [number, number, number, number, number[]]) => ({
      kind: raw.kinds[kind],
      height: h / 10,
      open: !!open,
      name: raw.names[name],
      ring: unpack(ring),
    }));
    this.water = raw.water.map((rings: number[][]) => rings.map(unpack));
    this.parks = raw.parks.map(([name, rings]: [number, number[][]]) => ({ name: raw.names[name], rings: rings.map(unpack) }));
    this.places = raw.places.map(([name, kind, x, z]: [string, string, number, number]) => ({ name, kind, x, z }));
    this.vendors = raw.vendors.map(([kind, x, z, sx, sz, face]: [VendorKind, number, number, number, number, number]) => ({ kind, x, z, stop: [sx, sz], face }));
    this.circuit = unpack(raw.circuit);
    this.spots = raw.spots;
    this.tracks = raw.tracks.map(unpack);
    this.decks = (raw.decks ?? []).map(unpack);
    this.elevated = (raw.elevated ?? []).map(unpack);
    this.train = unpack(raw.train ?? []);
    this.posts = [];
    for (let i = 0; i < (raw.posts ?? []).length; i += 4) this.posts.push([0, 1, 2, 3].map((k) => raw.posts[i + k] / 10) as [number, number, number, number]);
    this.marks = new Map((raw.marks ?? []).map(([name, x, z]: [string, number, number]) => [name, [x, z]]));
    this.props = Object.fromEntries(
      Object.entries(raw.props as Record<string, number[]>).map(([key, list]) => {
        const out: Prop[] = [];
        for (let i = 0; i < list.length; i += 3) out.push({ x: list[i] / 10, z: list[i + 1] / 10, face: list[i + 2] / 100 });
        return [key, out];
      }),
    ) as Downtown['props'];

    this.legal = this.nodes.map(() => []);
    this.links = this.nodes.map(() => []);
    this.edges.forEach((e, i) => {
      if (e.clear) {
        this.links[e.a].push({ edge: i, forward: true, to: e.b });
        this.links[e.b].push({ edge: i, forward: false, to: e.a });
        if (e.cls < 3) {
          if (e.oneway !== 2) this.legal[e.a].push({ edge: i, forward: true, to: e.b });
          if (e.oneway !== 1) this.legal[e.b].push({ edge: i, forward: false, to: e.a });
        }
      }
      for (let s = 1; s < e.pts.length; s++) {
        const [p, q] = [e.pts[s - 1], e.pts[s]];
        this.eachCell(Math.min(p[0], q[0]) - 12, Math.min(p[1], q[1]) - 12, Math.max(p[0], q[0]) + 12, Math.max(p[1], q[1]) + 12, (key) => {
          const list = this.roadCells.get(key);
          if (list) list.push([i, s]);
          else this.roadCells.set(key, [[i, s]]);
        });
      }
    });
    // Keep only the network joined to downtown: a route to a cut-off scrap of road would run straight through buildings
    const visited = new Set<number>();
    let joined = new Set<number>();
    for (let start = 0; start < this.nodes.length; start++) {
      if (visited.has(start)) continue;
      const piece = new Set([start]);
      for (const n of piece) for (const l of this.links[n]) piece.add(l.to);
      piece.forEach((n) => visited.add(n));
      if (piece.size > joined.size) joined = piece;
    }
    this.links.forEach((l, n) => {
      if (!joined.has(n)) l.length = 0;
    });
    for (const b of this.buildings) if (!b.open) this.addSolid(b.ring);
  }

  private eachCell(x0: number, z0: number, x1: number, z1: number, visit: (key: number) => void): void {
    for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) {
      for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) visit(cx * 4096 + cz);
    }
  }

  addSolid(ring: Point[]): void {
    const id = this.solids.push(ring) - 1;
    const xs = ring.map((p) => p[0]);
    const zs = ring.map((p) => p[1]);
    this.eachCell(Math.min(...xs) - 4, Math.min(...zs) - 4, Math.max(...xs) + 4, Math.max(...zs) + 4, (key) => {
      const list = this.solidCells.get(key);
      if (list) list.push(id);
      else this.solidCells.set(key, [id]);
    });
  }

  inBuilding(x: number, z: number): boolean {
    return (this.solidCells.get(cellKey(x, z)) ?? []).some((id) => inRing(this.solids[id], x, z));
  }

  /** Water you cannot drive on: inside the river or a pond, and not on a bridge. */
  inWater(x: number, z: number): boolean {
    let wet = false;
    for (const rings of this.water) {
      let inside = false;
      for (const ring of rings) if (inRing(ring, x, z)) inside = !inside;
      if (inside) {
        wet = true;
        break;
      }
    }
    return wet && !this.onRoad(x, z, 0.3) && !this.decks.some((d) => inRing(d, x, z));
  }

  private onRoad(x: number, z: number, extra: number): boolean {
    for (const [i, s] of this.roadCells.get(cellKey(x, z)) ?? []) {
      const e = this.edges[i];
      const [p, q] = [e.pts[s - 1], e.pts[s]];
      const dx = q[0] - p[0];
      const dz = q[1] - p[1];
      const u = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(x - p[0] - u * dx, z - p[1] - u * dz) < e.width / 2 + extra) return true;
    }
    return false;
  }

  /** The closest point on a drivable street, if one is within about 40 m. */
  roadNear(x: number, z: number): { x: number; z: number; d: number; width: number } | null {
    let best: { x: number; z: number; d: number; width: number } | null = null;
    for (let gx = -1; gx <= 1; gx++) {
      for (let gz = -1; gz <= 1; gz++) {
        for (const [i, s] of this.roadCells.get(cellKey(x + gx * CELL, z + gz * CELL)) ?? []) {
          const e = this.edges[i];
          const [p, q] = [e.pts[s - 1], e.pts[s]];
          const dx = q[0] - p[0];
          const dz = q[1] - p[1];
          const u = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1)));
          const [px, pz] = [p[0] + u * dx, p[1] + u * dz];
          const d = Math.hypot(x - px, z - pz);
          if (!best || d < best.d) best = { x: px, z: pz, d, width: e.width };
        }
      }
    }
    return best;
  }

  /** Name of the street underfoot, or the nearest one within a few metres. */
  streetAt(x: number, z: number): string {
    let best = '';
    let bestD = 30;
    for (const [i, s] of this.roadCells.get(cellKey(x, z)) ?? []) {
      const e = this.edges[i];
      if (!e.name) continue;
      const [p, q] = [e.pts[s - 1], e.pts[s]];
      const dx = q[0] - p[0];
      const dz = q[1] - p[1];
      const u = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1)));
      const d = Math.hypot(x - p[0] - u * dx, z - p[1] - u * dz);
      if (d < bestD) {
        bestD = d;
        best = e.name;
      }
    }
    return best;
  }

  blocked(x: number, z: number, r: number): boolean {
    const b = this.bounds;
    if (x < b.minX + r || x > b.maxX - r || z < b.minZ + r || z > b.maxZ - r) return true;
    return this.resolve(x, z, x, z, r).hit || this.inWater(x, z);
  }

  /** Moves a circle out of buildings, back from the water's edge, and inside the map. With `roam`, the map includes the open country past the west wall. */
  resolve(x: number, z: number, fromX: number, fromZ: number, r: number, roam = false): SolidHit {
    const out: SolidHit = { x, z, nx: 0, nz: 0, hit: false };
    for (const id of this.solidCells.get(cellKey(x, z)) ?? []) {
      const ring = this.solids[id];
      let best = Infinity;
      let px = 0;
      let pz = 0;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const a = ring[j];
        const dx = ring[i][0] - a[0];
        const dz = ring[i][1] - a[1];
        const u = Math.max(0, Math.min(1, ((out.x - a[0]) * dx + (out.z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
        const cx = a[0] + u * dx;
        const cz = a[1] + u * dz;
        const d = Math.hypot(out.x - cx, out.z - cz);
        if (d < best) {
          best = d;
          px = cx;
          pz = cz;
        }
      }
      const inside = inRing(ring, out.x, out.z);
      if (!inside && best >= r) continue;
      const sign = inside ? -1 : 1;
      const l = best || 1;
      out.nx = (sign * (out.x - px)) / l;
      out.nz = (sign * (out.z - pz)) / l;
      const move = inside ? best + r : r - best;
      out.x += out.nx * move;
      out.z += out.nz * move;
      out.hit = true;
    }
    if (this.inWater(out.x, out.z)) {
      // Slide along the bank or bridge rail if one direction is still dry; otherwise stop.
      if (!this.inWater(out.x, fromZ)) {
        out.nx = 0;
        out.nz = Math.sign(fromZ - out.z) || 1;
        out.z = fromZ;
      } else if (!this.inWater(fromX, out.z)) {
        out.nx = Math.sign(fromX - out.x) || 1;
        out.nz = 0;
        out.x = fromX;
      } else {
        const l = Math.hypot(fromX - out.x, fromZ - out.z) || 1;
        out.nx = (fromX - out.x) / l;
        out.nz = (fromZ - out.z) / l;
        out.x = fromX;
        out.z = fromZ;
      }
      out.hit = true;
    }
    const b = this.bounds;
    const a = roam ? this.annex : null;
    if (a && out.x < b.minX + r) {
      const gap = Math.abs(out.z - a.gapZ) <= a.gapHalf - r;
      if (gap || fromX < b.minX + r) {
        // Out in the valley, or passing through the gap: stay in the valley, and the wall beside the gap still stops you
        let [cx, cz] = a.clamp(out.x, out.z, r);
        if (!gap) cx = Math.min(cx, b.minX - r);
        if (cx !== out.x || cz !== out.z) {
          out.nx = Math.sign(cx - out.x);
          out.nz = out.nx ? 0 : Math.sign(cz - out.z);
          [out.x, out.z, out.hit] = [cx, cz, true];
        }
        return out;
      }
    }
    const cx = Math.max(b.minX + r, Math.min(b.maxX - r, out.x));
    const cz = Math.max(b.minZ + r, Math.min(b.maxZ - r, out.z));
    if (cx !== out.x || cz !== out.z) {
      out.nx = Math.sign(cx - out.x);
      out.nz = out.nx ? 0 : Math.sign(cz - out.z);
      out.x = cx;
      out.z = cz;
      out.hit = true;
    }
    return out;
  }

  nearestNode(x: number, z: number): number {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < this.nodes.length; i++) {
      if (!this.links[i].length) continue;
      const d = (this.nodes[i][0] - x) ** 2 + (this.nodes[i][1] - z) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  /** Street distance from every junction to one junction, any direction. */
  distancesTo(node: number): Float64Array {
    const dist = new Float64Array(this.nodes.length).fill(Infinity);
    dist[node] = 0;
    // Binary heap of [distance, node]
    const heap: Array<[number, number]> = [[0, node]];
    while (heap.length) {
      const [d, n] = heap[0];
      const last = heap.pop()!;
      if (heap.length) {
        let i = 0;
        for (;;) {
          let c = 2 * i + 1;
          if (c >= heap.length) break;
          if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
          if (heap[c][0] >= last[0]) break;
          heap[i] = heap[c];
          i = c;
        }
        heap[i] = last;
      }
      if (d > dist[n]) continue;
      for (const l of this.links[n]) {
        // Alleys cost more, so routes prefer proper streets.
        const next = d + this.edges[l.edge].length * (this.edges[l.edge].cls > 2 ? 2.2 : 1);
        if (next >= dist[l.to]) continue;
        dist[l.to] = next;
        let i = heap.push([next, l.to]) - 1;
        while (i > 0) {
          const p = (i - 1) >> 1;
          if (heap[p][0] <= next) break;
          heap[i] = heap[p];
          i = p;
        }
        heap[i] = [next, l.to];
      }
    }
    return dist;
  }

  /** The way along real streets, as points. */
  route(x: number, z: number, toX: number, toZ: number): Point[] {
    const end = this.nearestNode(toX, toZ);
    const dist = this.distancesTo(end);
    let node = this.nearestNode(x, z);
    const out: Point[] = [this.nodes[node]];
    for (let guard = 0; node !== end && guard < 600; guard++) {
      let best: Link | null = null;
      let bestD = Infinity;
      for (const l of this.links[node]) {
        const e = this.edges[l.edge];
        const d = dist[l.to] + e.length * (e.cls > 2 ? 2.2 : 1);
        if (d < bestD) {
          bestD = d;
          best = l;
        }
      }
      if (!best) break;
      const pts = this.edges[best.edge].pts;
      out.push(...(best.forward ? pts.slice(1) : pts.slice(0, -1).reverse()));
      node = best.to;
    }
    // Skip the part behind the player: start from the closest point on the route.
    let from = 0;
    let bestD = Infinity;
    for (let i = 0; i < Math.min(out.length, 12); i++) {
      const d = Math.hypot(out[i][0] - x, out[i][1] - z);
      if (d < bestD) {
        bestD = d;
        from = i;
      }
    }
    if (from + 1 < out.length) {
      const [p, q] = [out[from], out[from + 1]];
      if ((x - p[0]) * (q[0] - p[0]) + (z - p[1]) * (q[1] - p[1]) > 0) from++;
    }
    return [[x, z], ...out.slice(from), [toX, toZ]];
  }

  /** Shown on the map: 'YYC SW' in Calgary, '312 NE' in Chicago, '901 NE' in Frayser. */
  get code(): string {
    return { downtown_calgary: 'YYC', chicago_312: '312', frayser_memphis: '901' }[this.id];
  }

  quadrant(x: number, z: number): string {
    if (this.id !== 'downtown_calgary') return `${z < 0 ? 'N' : 'S'}${x < 0 ? 'W' : 'E'}`;
    const tag = this.streetAt(x, z).match(/ (NW|NE|SW|SE)$/)?.[1];
    if (tag) return tag;
    return `${z < -900 ? 'N' : 'S'}${x < 60 ? 'W' : 'E'}`;
  }
}

const cities = new Map<MapId, Downtown>();
/** Cities that are only fetched when someone goes there, so they never slow the first start. */
const ON_DEMAND: Partial<Record<MapId, string>> = { chicago_312: chicagoUrl, frayser_memphis: frayserUrl };
export const isCityMap = (id: MapId): id is CityId => id === 'downtown_calgary' || id in ON_DEMAND;

/** The city for a map, or null if the map is not a real city or has not been fetched yet. */
export function getCity(id: MapId): Downtown | null {
  const city = cities.get(id);
  if (city || id !== 'downtown_calgary') return city ?? null;
  const made = new Downtown(id, rawDowntown);
  cities.set(id, made);
  return made;
}

export async function fetchCity(id: MapId): Promise<void> {
  const url = ON_DEMAND[id];
  if (!url || !isCityMap(id) || cities.has(id)) return;
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`City data: HTTP ${answer.status}`);
  const json = await answer.text();
  if (!cities.has(id)) cities.set(id, new Downtown(id, json));
}

/** Follows streets junction by junction, keeping right. Used by traffic, police and pursuing enemies. */
export class StreetRider {
  x = 0;
  z = 0;
  heading = 0;
  private link: Link;
  private step = 1;

  constructor(private readonly city: Downtown, link: Link, x?: number, z?: number, along = 0) {
    this.link = link;
    const pts = this.points();
    const at = Math.min(pts.length - 1, Math.max(0, Math.floor(along * (pts.length - 1))));
    this.step = at + 1;
    const p = pts[at];
    const q = pts[at + 1] ?? pts[at];
    const t = pts.length === 2 ? along : 0;
    this.x = x ?? p[0] + (q[0] - p[0]) * t;
    this.z = z ?? p[1] + (q[1] - p[1]) * t;
    this.heading = Math.atan2(-(q[0] - p[0]), -(q[1] - p[1]));
    if (x === undefined) {
      const [dx, dz] = this.lane(p, q);
      this.x += dx;
      this.z += dz;
    }
  }

  private points(): Point[] {
    const pts = this.city.edges[this.link.edge].pts;
    return this.link.forward ? pts : [...pts].reverse();
  }

  private lane(p: Point, q: Point): Point {
    const e = this.city.edges[this.link.edge];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const off = e.oneway ? (this.link.edge % 2 ? 1 : -1) * Math.min(3.2, e.width * 0.2) : e.width * 0.24;
    // Right of travel: heading (dx, dz) has its right hand at (-dz, dx)
    return [(-(q[1] - p[1]) / l) * off, ((q[0] - p[0]) / l) * off];
  }

  /** Moves `distance` metres; `choose` picks the next street at each junction. */
  advance(distance: number, choose: (options: Link[], from: Link) => Link | null): boolean {
    const pts = this.points();
    const i = Math.min(this.step, pts.length - 1);
    const p = pts[i - 1] ?? pts[i];
    const q = pts[i];
    const [ox, oz] = this.lane(p, q);
    const dx = q[0] + ox - this.x;
    const dz = q[1] + oz - this.z;
    const d = Math.hypot(dx, dz);
    if (d < Math.max(3, distance * 1.5)) {
      if (this.step < pts.length - 1) this.step++;
      else {
        const next = choose(this.city.links[this.link.to], this.link);
        if (!next) return false;
        this.link = next;
        this.step = 1;
      }
      return true;
    }
    const want = Math.atan2(-dx, -dz);
    let turn = want - this.heading;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    this.heading += turn * Math.min(1, distance * 0.35);
    this.x += (dx / d) * distance;
    this.z += (dz / d) * distance;
    return true;
  }
}

/** Traffic: any legal street except straight back, unless it is a dead end. */
export function wander(city: Downtown): (options: Link[], from: Link) => Link | null {
  return (_options, from) => {
    const legal = city.legal[from.to];
    const ahead = legal.filter((l) => l.edge !== from.edge);
    const list = ahead.length ? ahead : legal;
    return list.length ? list[Math.floor(Math.random() * list.length)] : null;
  };
}

/** Pursuit: the street that gets closest to the target, given distances from `distancesTo`. */
export function pursue(city: Downtown, dist: Float64Array): (options: Link[]) => Link | null {
  return (options) => {
    let best: Link | null = null;
    let bestD = Infinity;
    for (const l of options) {
      const d = dist[l.to] + city.edges[l.edge].length;
      if (d < bestD) {
        bestD = d;
        best = l;
      }
    }
    return best;
  };
}

export interface CityMapPaths {
  water: Path2D;
  decks: Path2D;
  parks: Path2D;
  roads: Array<{ path: Path2D; cls: RoadClass; width: number }>;
  tracks: Path2D;
}

const paths = new WeakMap<Downtown, CityMapPaths>();
/** Ready-made outlines for the minimap and the full map, in world metres. */
export function getCityMapPaths(city: Downtown): CityMapPaths {
  const ready = paths.get(city);
  if (ready) return ready;
  const trace = (path: Path2D, pts: Point[], close: boolean) => {
    pts.forEach(([x, z], i) => (i ? path.lineTo(x, z) : path.moveTo(x, z)));
    if (close) path.closePath();
  };
  const water = new Path2D();
  city.water.forEach((rings) => rings.forEach((r) => trace(water, r, true)));
  const decks = new Path2D();
  city.decks.forEach((d) => trace(decks, d, true));
  const parks = new Path2D();
  city.parks.forEach((p) => p.rings.forEach((r) => trace(parks, r, true)));
  const tracks = new Path2D();
  [...city.tracks, ...city.elevated].forEach((t) => trace(tracks, t, false));
  const roads = ([3, 4, 2, 1, 0] as RoadClass[]).map((cls) => {
    const path = new Path2D();
    city.edges.filter((e) => e.cls === cls).forEach((e) => trace(path, e.pts, false));
    return { path, cls, width: [15, 14, 9, 5, 8][cls] };
  });
  const made = { water, decks, parks, roads, tracks };
  paths.set(city, made);
  return made;
}

/** Draws the city under markers. The canvas must already be scaled to world metres. */
export function drawCityMap(ctx: CanvasRenderingContext2D, city: Downtown, pixelsPerMetre: number, showAlleys: boolean): void {
  const m = getCityMapPaths(city);
  ctx.fillStyle = '#22402c';
  ctx.fill(m.parks, 'evenodd');
  ctx.fillStyle = '#2b6c94';
  ctx.fill(m.water, 'evenodd');
  ctx.fillStyle = '#4a545c';
  ctx.fill(m.decks);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const r of m.roads) {
    if (r.cls === 3 && !showAlleys) continue;
    ctx.strokeStyle = ['#f0803c', '#f4d58a', '#b9c4cd', '#7d6a4e', '#9d8bb8'][r.cls];
    ctx.lineWidth = Math.max(r.width, (r.cls < 2 ? 1.5 : 0.8) / pixelsPerMetre);
    ctx.stroke(r.path);
  }
  ctx.strokeStyle = '#d8434a';
  ctx.lineWidth = Math.max(1.5, 0.7 / pixelsPerMetre);
  ctx.stroke(m.tracks);
}
