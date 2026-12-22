// Shared OpenStreetMap reading and geometry. Game coordinates are metres from the origin (by default the Calgary Tower): x east, z south.
import { createOSMStream } from "osm-pbf-parser-node";

export let ORIGIN = [-114.0631, 51.0443];
export const setOrigin = (lonLat) => { ORIGIN = lonLat; };
const K = 111_320;
export const project = ([lon, lat]) => [(lon - ORIGIN[0]) * K * Math.cos((ORIGIN[1] * Math.PI) / 180), -(lat - ORIGIN[1]) * K];

/** Reads the ways and multipolygons the filters keep, then the points they need, plus any wanted point features. */
export async function load(file, { way, relation, node = () => false }) {
  const refs = new Map(), ways = [], relations = [], features = [];
  for await (const it of createOSMStream(file, { withTags: true, withInfo: false })) {
    const t = it.tags ?? {};
    if (it.type === "way") {
      refs.set(it.id, it.refs);
      if (way(t)) ways.push({ id: it.id, t });
    } else if (it.type === "relation" && t.type === "multipolygon" && relation(t)) relations.push(it);
    else if (it.type === "node" && node(t)) features.push({ p: project([it.lon, it.lat]), t });
  }
  const multi = relations.map((r) => {
    const pick = (inner) => r.members.filter((m) => m.type === "way" && (m.role === "inner") === inner && refs.has(m.ref)).map((m) => m.ref);
    return { outer: pick(false), inner: pick(true), t: r.tags };
  });
  const needed = new Set();
  for (const id of [...ways.map((w) => w.id), ...multi.flatMap((m) => [...m.outer, ...m.inner])]) refs.get(id).forEach((n) => needed.add(n));
  const nodes = new Map();
  for await (const it of createOSMStream(file, { withTags: false, withInfo: false })) {
    if (it.type === "node" && needed.has(it.id)) nodes.set(it.id, project([it.lon, it.lat]));
  }
  const points = (ids) => ids.map((n) => nodes.get(n)).filter(Boolean);
  return { refs, ways, multi, features, points, line: (id) => points(refs.get(id)), rings: (ids) => joinRings(ids, refs).map((r) => points(r).slice(0, -1)) };
}

// Joins way pieces end to end into closed rings; pieces that never close (cut by the extract) are dropped.
function joinRings(ids, refs) {
  const open = ids.map((id) => [...refs.get(id)]), done = [];
  while (open.length) {
    const ring = open.pop();
    while (ring[0] !== ring.at(-1)) {
      const i = open.findIndex((p) => p[0] === ring.at(-1) || p.at(-1) === ring.at(-1));
      if (i < 0) break;
      const [p] = open.splice(i, 1);
      if (p[0] !== ring.at(-1)) p.reverse();
      ring.push(...p.slice(1));
    }
    if (ring.length > 3 && ring[0] === ring.at(-1)) done.push(ring);
  }
  return done;
}

export function simplify(p, tolerance) {
  if (p.length < 3) return p;
  const keep = new Uint8Array(p.length), stack = [[0, p.length - 1]];
  keep[0] = keep[p.length - 1] = 1;
  while (stack.length) {
    const [a, b] = stack.pop();
    const dx = p[b][0] - p[a][0], dz = p[b][1] - p[a][1], len = dx * dx + dz * dz;
    let worst = tolerance, at = 0;
    for (let i = a + 1; i < b; i++) {
      const u = len ? Math.max(0, Math.min(1, ((p[i][0] - p[a][0]) * dx + (p[i][1] - p[a][1]) * dz) / len)) : 0;
      const d = Math.hypot(p[i][0] - p[a][0] - u * dx, p[i][1] - p[a][1] - u * dz);
      if (d > worst) { worst = d; at = i; }
    }
    if (at) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return p.filter((_, i) => keep[i]);
}

/** Cutters for a box [minX, minZ, maxX, maxZ]. */
export function clipper([minX, minZ, maxX, maxZ]) {
  const inside = ([x, z]) => x >= minX && x <= maxX && z >= minZ && z <= maxZ;
  // Liang-Barsky
  const cut = (a, b) => {
    let t0 = 0, t1 = 1;
    const dx = b[0] - a[0], dz = b[1] - a[1];
    for (const [p, q] of [[-dx, a[0] - minX], [dx, maxX - a[0]], [-dz, a[1] - minZ], [dz, maxZ - a[1]]]) {
      if (p === 0) { if (q < 0) return null; continue; }
      const r = q / p;
      if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r);
    }
    return t0 < t1 ? [[a[0] + t0 * dx, a[1] + t0 * dz], [a[0] + t1 * dx, a[1] + t1 * dz]] : null;
  };
  const line = (p) => {
    if (p.every(inside)) return [p];
    const out = [];
    let run = null;
    for (let i = 1; i < p.length; i++) {
      const s = cut(p[i - 1], p[i]);
      if (!s) { run = null; continue; }
      if (!run) out.push((run = [s[0]]));
      run.push(s[1]);
      if (!inside(p[i])) run = null;
    }
    return out;
  };
  const ring = (p) => {
    for (const [axis, edge, sign] of [[0, minX, 1], [0, maxX, -1], [1, minZ, 1], [1, maxZ, -1]]) {
      const out = [], ok = (v) => (v[axis] - edge) * sign >= 0;
      p.forEach((b, i) => {
        const a = p.at(i - 1);
        if (ok(a) !== ok(b)) { const u = (edge - a[axis]) / (b[axis] - a[axis]); out.push([a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1])]); }
        if (ok(b)) out.push(b);
      });
      p = out;
      if (p.length < 3) return [];
    }
    return p;
  };
  return { inside, line, ring };
}

export const area = (p) => Math.abs(p.reduce((s, b, i) => { const a = p.at(i - 1); return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
export const contains = (ring, [x, z]) => ring.reduce((r, b, i) => { const a = ring.at(i - 1); return a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0] ? !r : r; }, false);
/** First point, then the step to each next point, in tenths of a metre. */
export const pack = (p) => {
  let px = 0, pz = 0;
  return p.flatMap(([x, z]) => { const X = Math.round(x * 10), Z = Math.round(z * 10), d = [X - px, Z - pz]; px = X; pz = Z; return d; });
};
export const isPark = (t) => ["park", "nature_reserve", "dog_park", "golf_course", "garden"].includes(t.leisure) && t.access !== "private";
export const isWater = (t) => (t.natural === "water" && !["wastewater", "basin"].includes(t.water)) || t.waterway === "riverbank";
