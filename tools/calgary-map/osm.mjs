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
  return { refs, ways, multi, features, points, line: (id) => points(refs.get(id)), rings: (ids) => joinRings(ids, refs).map((r) => points(r).slice(0, -1)), chains: (ids) => joinChains(ids, refs).map(points) };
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

// Joins way pieces end to end as far as they go, closed or not.
function joinChains(ids, refs) {
  const open = ids.map((id) => [...refs.get(id)]), done = [];
  while (open.length) {
    let chain = open.pop();
    for (let turn = 0; turn < 2; turn++) {
      while (chain[0] !== chain.at(-1)) {
        const i = open.findIndex((p) => p[0] === chain.at(-1) || p.at(-1) === chain.at(-1));
        if (i < 0) break;
        const [p] = open.splice(i, 1);
        if (p[0] !== chain.at(-1)) p.reverse();
        chain.push(...p.slice(1));
      }
      chain = chain.toReversed();
    }
    done.push(chain);
  }
  return done;
}

/**
 * Water too big for the extract: closes its shoreline pieces along the edge of the box.
 * `wet` is a point on the edge known to be water; wet and dry stretches alternate from there.
 */
export function closeShore(chains, clip, [minX, minZ, maxX, maxZ], wet) {
  const w = maxX - minX, h = maxZ - minZ, round = 2 * (w + h);
  const along = ([x, z]) => (Math.abs(z - minZ) < 0.01 ? x - minX : Math.abs(x - maxX) < 0.01 ? w + z - minZ : Math.abs(z - maxZ) < 0.01 ? w + h + maxX - x : Math.abs(x - minX) < 0.01 ? 2 * w + h + maxZ - z : -1);
  const corners = [[0, [minX, minZ]], [w, [maxX, minZ]], [w + h, [maxX, maxZ]], [2 * w + h, [minX, maxZ]]];
  const pieces = chains.flatMap((c) => clip.line(c)).filter((p) => p.length > 1);
  const cut = pieces.filter((p) => along(p[0]) >= 0 && along(p.at(-1)) >= 0), holes = pieces.filter((p) => p.length > 3 && Math.hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) < 0.01 && along(p[0]) < 0).map((p) => p.slice(0, -1));
  const start = along(wet);
  const ends = cut.flatMap((p, i) => [{ i, first: true, d: along(p[0]) }, { i, first: false, d: along(p.at(-1)) }]).map((e) => ({ ...e, d: (e.d - start + round) % round })).sort((a, b) => a.d - b.d);
  // The stretch through `wet` joins the last end to the first; then every second one is wet.
  const n = ends.length, rings = [], used = new Set();
  const partner = (k) => (k % 2 ? (k + 1) % n : (k - 1 + n) % n);
  const other = (k) => ends.findIndex((e) => e.i === ends[k].i && e.first !== ends[k].first);
  for (let s = 0; s < n; s++) {
    if (used.has(s)) continue;
    const ring = [];
    for (let k = s; !used.has(k); ) {
      const to = other(k), line = ends[k].first ? cut[ends[k].i] : cut[ends[k].i].toReversed();
      used.add(k).add(to);
      ring.push(...line);
      const next = partner(to), onward = to % 2 === 1, from = ends[to].d, gap = onward ? (ends[next].d - from + round) % round : (from - ends[next].d + round) % round;
      const between = corners.map(([d, p]) => [onward ? ((d - start - from) % round + round) % round : ((from - d + start) % round + round) % round, p]).filter(([d]) => d > 0 && d < gap).sort((a, b) => a[0] - b[0]);
      ring.push(...between.map(([, p]) => p));
      k = next;
    }
    rings.push(ring);
  }
  return { rings, holes };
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
