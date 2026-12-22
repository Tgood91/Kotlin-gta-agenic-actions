// Builds src/game/downtown.json: the drivable downtown, from the Bow River to 17 Avenue, at true size.
// Usage: node downtown.mjs <calgary.osm.pbf>
import { writeFileSync } from "node:fs";
import { area, clipper, contains, isPark, isWater, load, pack, project, simplify } from "./osm.mjs";

const file = process.argv[2];
if (!file) throw new Error("Usage: node downtown.mjs <calgary.osm.pbf>");

const BOUNDS = [...project([-114.0955, 51.0566]), ...project([-114.04, 51.0362])];
const clip = clipper(BOUNDS);
const CAR = 1.9; // clearance a car needs, slightly more than the game's collision radius

const CLASSES = ["highway", "main", "street", "alley", "walk"];
const ROAD = { motorway: 0, trunk: 0, motorway_link: 0, trunk_link: 0, primary: 1, secondary: 1, primary_link: 1, secondary_link: 1, tertiary: 1, tertiary_link: 1, residential: 2, unclassified: 2, living_street: 2, busway: 2 };
const LANES = { motorway: 3, trunk: 3, primary: 4, secondary: 3, tertiary: 3, residential: 2, unclassified: 2, living_street: 2, busway: 2 };
function roadClass(t) {
  if (t.area === "yes") return -1;
  // Transit and walking streets that are fun to drive: 7 Avenue, Stephen Avenue and the Peace Bridge.
  if (/^7 Avenue|^8 Avenue/.test(t.name ?? "") && ["service", "pedestrian", "busway"].includes(t.highway)) return 4;
  if (/Peace Bridge/.test(`${t.name ?? ""} ${t["bridge:name"] ?? ""}`) && ["footway", "cycleway", "path"].includes(t.highway)) return 4;
  if (t.highway === "service") return t.service === "alley" ? 3 : -1;
  return ROAD[t.highway] ?? -1;
}
function roadWidth(t, c) {
  if (c === 3) return 5.5;
  if (c === 4) return 9;
  const lanes = Number.parseInt(t.lanes) || (t.highway.endsWith("_link") ? 1 : LANES[t.highway]);
  return Math.max(6.5, lanes * 3.4 + 1.2 + (c === 2 ? 1.6 : 0));
}

// Place kinds use Mapbox category names.
const FOOD = { restaurant: "restaurant", cafe: "cafe", fast_food: "fast_food", bar: "bar", pub: "pub", nightclub: "nightclub", ice_cream: "ice_cream" };
const AMENITY = { ...FOOD, theatre: "theatre", cinema: "cinema", bank: "bank", pharmacy: "pharmacy", library: "library", hospital: "hospital", fuel: "gas_station", police: "police_station", fire_station: "fire_station", post_office: "post_office", townhall: "townhall", place_of_worship: "place_of_worship", school: "school", college: "college", university: "university", arts_centre: "arts_center", casino: "casino", courthouse: "courthouse", community_centre: "community_center" };
const SHOP = { supermarket: "supermarket", convenience: "convenience_store", mall: "shopping_mall", department_store: "department_store", hardware: "hardware_store", doityourself: "hardware_store", trade: "hardware_store", bakery: "bakery", clothes: "clothing_store", books: "book_store", music: "music_shop" };
const TOURISM = { hotel: "hotel", hostel: "hostel", museum: "museum", gallery: "art_gallery", attraction: "tourist_attraction", viewpoint: "viewpoint" };
const LEISURE = { park: "park", stadium: "stadium", ice_rink: "ice_rink", sports_centre: "sports_center", fitness_centre: "fitness_center" };
const placeKind = (t) => {
  if (!t.name) return null;
  if (t.railway === "station" || t.station === "light_rail") return "light_rail_station";
  return AMENITY[t.amenity] ?? SHOP[t.shop] ?? TOURISM[t.tourism] ?? LEISURE[t.leisure] ?? (t.office ? "office" : null) ?? (t.building === "apartments" ? "apartment_or_condo" : t.building === "office" ? "office" : null);
};
// Street furniture, in the order the game reads it.
const PROPS = ["lamp", "signal", "bench", "bus_stop", "tree"];
const propOf = (t) => (t.highway === "street_lamp" ? 0 : t.highway === "traffic_signals" ? 1 : t.amenity === "bench" ? 2 : t.highway === "bus_stop" ? 3 : t.natural === "tree" ? 4 : -1);
const isTrack = (t) => ["light_rail", "rail"].includes(t.railway) && (!t.tunnel || t.tunnel === "no") && !t.service;
const isBuilding = (t) => t.building && t.building !== "no" && !["roof", "carport", "bridge", "service", "construction", "container", "guardhouse", "toilets"].includes(t.building) && t.location !== "underground" && !(Number(t.layer) < 0);

const osm = await load(file, {
  way: (t) => (t.highway ? roadClass(t) >= 0 : isBuilding(t) || isPark(t) || isWater(t) || isTrack(t) || !!placeKind(t)),
  relation: (t) => isBuilding(t) || isPark(t) || isWater(t),
  node: (t) => !!placeKind(t) || propOf(t) >= 0,
});

// ---- Roads, split where they meet so the game gets a network it can route on ----
const roadLines = [];
for (const { id, t } of osm.ways.filter((w) => w.t.highway)) for (const p of clip.line(osm.line(id))) if (p.length > 1) roadLines.push({ t, c: roadClass(t), p });
const key = ([x, z]) => `${Math.round(x * 10)},${Math.round(z * 10)}`;
const uses = new Map();
for (const { p } of roadLines) p.forEach((q, i) => uses.set(key(q), (uses.get(key(q)) ?? 0) + (i === 0 || i === p.length - 1 ? 2 : 1)));
const nodes = [], nodeAt = new Map();
const nodeOf = (q) => { const k = key(q); if (!nodeAt.has(k)) nodeAt.set(k, nodes.push(q) - 1); return nodeAt.get(k); };
const names = [""], nameAt = new Map([["", 0]]);
const nameOf = (v = "") => { if (!nameAt.has(v)) nameAt.set(v, names.push(v) - 1); return nameAt.get(v); };
let edges = [];
for (const { t, c, p } of roadLines) {
  let from = 0;
  for (let i = 1; i < p.length; i++) {
    if (i < p.length - 1 && uses.get(key(p[i])) < 2) continue;
    const line = simplify(p.slice(from, i + 1), 0.3);
    from = i;
    const oneway = t.oneway === "-1" ? 2 : t.oneway === "yes" || t.highway === "motorway" || t.junction === "roundabout" ? 1 : 0;
    edges.push({ a: nodeOf(line[0]), b: nodeOf(line.at(-1)), c, w: roadWidth(t, c), name: t.name ?? "", oneway, bridge: !!t.bridge && t.bridge !== "no", line });
  }
}

// ---- Water, parks ----
const areasOf = (want, tolerance, min) => {
  const all = [...osm.ways.filter((w) => !w.t.highway && want(w.t)).map((w) => ({ outer: [w.id], inner: [], t: w.t })), ...osm.multi.filter((m) => want(m.t))];
  return all.flatMap((a) => {
    const make = (ids) => osm.rings(ids).map((r) => simplify(clip.ring(r), tolerance)).filter((r) => r.length > 2 && area(r) > min);
    const outer = make(a.outer);
    return outer.length ? [{ name: a.t.name ?? "", rings: [...outer, ...make(a.inner)] }] : [];
  });
};
const water = areasOf(isWater, 0.6, 80), parks = areasOf((t) => isPark(t) && !isBuilding(t), 0.8, 120);
const inWater = (q) => water.some((w) => w.rings.reduce((n, r) => n + contains(r, q), 0) % 2 === 1);

// ---- Buildings ----
const KINDS = ["glass", "brick", "house", "tower", "dome"];
const LOW = ["house", "detached", "garage", "garages", "shed", "semidetached_house", "terrace"];
const buildings = [];
for (const a of [...osm.ways.filter((w) => isBuilding(w.t) && !w.t.highway).map((w) => ({ outer: [w.id], t: w.t })), ...osm.multi.filter((m) => isBuilding(m.t))]) {
  const t = a.t;
  for (const r of osm.rings(a.outer)) {
    if (!r.some(clip.inside)) continue;
    const ring = simplify([...r, r[0]], 0.35).slice(0, -1), size = area(ring);
    if (ring.length < 3 || size < 25) continue;
    const tagged = Number.parseFloat(t.height) || (Number.parseFloat(t["building:levels"]) || 0) * 3.4;
    const guess = /garage|shed/.test(t.building) ? 3 : LOW.includes(t.building) ? 7 : t.building === "apartments" ? 15 : size > 1500 ? 12 : 8;
    const h = Math.min(260, Math.max(3, tagged || guess));
    const kind = t.name === "Calgary Tower" ? 3 : /Saddledome/.test(t.name ?? "") ? 4 : h > 34 || t.building === "office" ? 0 : LOW.includes(t.building) && h < 11 ? 2 : 1;
    buildings.push({ h, kind, ring, name: t.name ?? "", t, box: ring.reduce((b, [x, z]) => [Math.min(b[0], x), Math.min(b[1], z), Math.max(b[2], x), Math.max(b[3], z)], [1e9, 1e9, -1e9, -1e9]) });
  }
}

// A building over a street is a walkway or an archway: lift it so cars pass underneath, or drop it if it is too low.
const walk = (line, step) => line.slice(1).flatMap((b, i) => { const a = line[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); return Array.from({ length: n }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); });
const near = (b, q, r = 0) => q[0] > b.box[0] - r && q[0] < b.box[2] + r && q[1] > b.box[1] - r && q[1] < b.box[3] + r;
for (const e of edges) for (const q of walk(e.line, 2)) for (const b of buildings) if (!b.open && near(b, q) && contains(b.ring, q)) b.open = e.name || CLASSES[e.c];
const over = buildings.filter((b) => b.open);
const solid = buildings.filter((b) => !b.open);
const drawn = buildings.filter((b) => !b.open || b.h > 9);

// ---- Can a car get there? Flood out from the Calgary Tower's front door on a half-metre-accurate grid ----
const CELL = 1, gw = Math.ceil((BOUNDS[2] - BOUNDS[0]) / CELL), gh = Math.ceil((BOUNDS[3] - BOUNDS[1]) / CELL);
const blocked = new Uint8Array(gw * gh);
const at = ([x, z]) => Math.min(gh - 1, Math.max(0, Math.floor((z - BOUNDS[1]) / CELL))) * gw + Math.min(gw - 1, Math.max(0, Math.floor((x - BOUNDS[0]) / CELL)));
const mark = (ring, value) => {
  const zs = ring.map((q) => q[1]), z0 = Math.max(0, Math.floor((Math.min(...zs) - BOUNDS[1]) / CELL)), z1 = Math.min(gh - 1, Math.ceil((Math.max(...zs) - BOUNDS[1]) / CELL));
  for (let gz = z0; gz <= z1; gz++) {
    const z = BOUNDS[1] + (gz + 0.5) * CELL, xs = [];
    ring.forEach((b, i) => { const a = ring.at(i - 1); if (a[1] > z !== b[1] > z) xs.push(a[0] + ((z - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); });
    xs.sort((m, n) => m - n);
    for (let i = 0; i + 1 < xs.length; i += 2) for (let gx = Math.max(0, Math.ceil((xs[i] - BOUNDS[0]) / CELL - 0.5)); gx < Math.min(gw, (xs[i + 1] - BOUNDS[0]) / CELL - 0.5); gx++) blocked[gz * gw + gx] = value(blocked[gz * gw + gx]);
  }
};
for (const w of water) w.rings.forEach((r) => mark(r, (v) => v ^ 1));
const stamp = (q, r, value, only) => { for (let dz = -r; dz <= r; dz += CELL) for (let dx = -r; dx <= r; dx += CELL) if (dx * dx + dz * dz <= r * r) { const i = at([q[0] + dx, q[1] + dz]); if (only === undefined || blocked[i] === only) blocked[i] = value; } };
for (const e of edges) if (e.line.some(inWater) || e.bridge) for (const q of walk(e.line, 1)) stamp(q, e.w / 2 + CAR, 0, 1);
for (const b of solid) { mark(b.ring, () => 2); for (const q of walk([...b.ring, b.ring[0]], 1)) stamp(q, CAR - 0.5, 2, 0); }
const seen = new Uint8Array(gw * gh);
const start = nodes.reduce((best, q) => (Math.hypot(q[0], q[1] - 60) < Math.hypot(best[0], best[1] - 60) && !blocked[at(q)] ? q : best), [1e9, 1e9]);
const queue = new Int32Array(gw * gh);
let head = 0, tail = 0;
queue[tail++] = at(start); seen[at(start)] = 1;
while (head < tail) { const i = queue[head++], x = i % gw; for (const j of [x > 0 ? i - 1 : -1, x < gw - 1 ? i + 1 : -1, i - gw, i + gw]) if (j >= 0 && j < gw * gh && !seen[j] && !blocked[j]) { seen[j] = 1; queue[tail++] = j; } }
const length = (l) => l.slice(1).reduce((s, b, i) => s + Math.hypot(b[0] - l[i][0], b[1] - l[i][1]), 0);
const reach = (e) => { const w = walk(e.line, 2); return w.filter((q) => seen[at(q)]).length / w.length; };
const cutOff = edges.filter((e) => reach(e) < 0.98);
// Alleys squeezed by a garage stay as scenery; the game only routes on edges marked clear.
for (const e of edges) e.clear = reach(e) >= 0.98;

// ---- Places: where they are, and the nearest kerb a car can stop at ----
const kerb = (q, classes = [1, 2]) => {
  let best = null, bestD = 1e9;
  for (const e of edges) if (e.clear && classes.includes(e.c)) for (let i = 1; i < e.line.length; i++) {
    const a = e.line[i - 1], b = e.line[i], dx = b[0] - a[0], dz = b[1] - a[1], len = dx * dx + dz * dz || 1;
    const u = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / len)), p = [a[0] + u * dx, a[1] + u * dz], d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (d < bestD) { bestD = d; const s = Math.sign((q[0] - a[0]) * dz - (q[1] - a[1]) * dx) || 1, l = Math.sqrt(len), off = Math.max(0, e.w / 2 - 2); best = { p: [p[0] + ((s * dz) / l) * off, p[1] - ((s * dx) / l) * off], n: [(s * dz) / l, (-s * dx) / l], w: e.w, d }; }
  }
  return best;
};
const middle = (p) => p.reduce((m, q) => [m[0] + q[0] / p.length, m[1] + q[1] / p.length], [0, 0]);
const found = new Map();
for (const f of [...osm.features, ...osm.ways.filter((w) => !w.t.highway && placeKind(w.t)).map((w) => ({ p: middle(osm.line(w.id)), t: w.t }))]) {
  if (!placeKind(f.t) || !clip.inside(f.p)) continue;
  const id = `${f.t.name}|${placeKind(f.t)}`;
  if (found.has(id)) continue;
  const k = kerb(f.p);
  if (k && k.d < 90 && seen[at(k.p)]) found.set(id, { name: f.t.name, kind: placeKind(f.t), stop: k.p });
}
const places = [...found.values()];

// ---- Vendors: made-up businesses, placed on open ground beside real streets ----
const LL = (lat, lon) => project([lon, lat]);
const VENDORS = [
  ["garage", LL(51.0428, -114.0655)], ["cab", LL(51.0454, -114.0605)], ["cab", LL(51.0386, -114.0735)],
  ["food", LL(51.0459, -114.0705)], ["food", LL(51.0383, -114.0800)], ["food", LL(51.0480, -114.0545)], ["food", LL(51.0405, -114.0660)], ["food", LL(51.0500, -114.0725)],
  ["market", LL(51.0419, -114.0755)], ["market", LL(51.0459, -114.0475)], ["market", LL(51.0478, -114.0900)],
  ["mill", LL(51.0407, -114.0470)], ["ops", LL(51.0465, -114.0625)], ["race", LL(51.0375, -114.0640)], ["parcel", LL(51.0440, -114.0850)], ["tow", LL(51.0425, -114.0560)],
];
const clearAround = (q, r) => { for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) { const p = [q[0] + dx, q[1] + dz]; if (!clip.inside(p) || blocked[at(p)] || !seen[at(p)]) return false; } return true; };
const roadSamples = edges.flatMap((e) => walk(e.line, 4).map((p) => ({ p, w: e.w })));
const offRoad = (q, r) => roadSamples.every((s) => Math.hypot(s.p[0] - q[0], s.p[1] - q[1]) > s.w / 2 + r);
const taken = [];
const vendors = VENDORS.map(([kind, q]) => {
  const size = kind === "garage" || kind === "mill" ? 9 : 4;
  let best = null, bestD = 1e9;
  for (const e of edges) if (e.clear && (e.c === 1 || e.c === 2)) for (let i = 1; i < e.line.length; i++) {
    const a = e.line[i - 1], b = e.line[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 1) continue;
    for (let s = 6; s < l; s += 6) for (const side of [1, -1]) {
      const n = [(side * (b[1] - a[1])) / l, (-side * (b[0] - a[0])) / l], on = [a[0] + ((b[0] - a[0]) * s) / l, a[1] + ((b[1] - a[1]) * s) / l], off = e.w / 2 + size + 1.5, p = [on[0] + n[0] * off, on[1] + n[1] * off], d = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (d < bestD && taken.every((t) => Math.hypot(t[0] - p[0], t[1] - p[1]) > 60) && clearAround(p, size) && offRoad(p, size - 1)) { bestD = d; best = { kind, p, stop: [on[0] + n[0] * (e.w / 2 - 2), on[1] + n[1] * (e.w / 2 - 2)], face: Math.atan2(-n[0], -n[1]) }; }
    }
  }
  if (!best) throw new Error(`No room for ${kind}`);
  taken.push(best.p);
  return best;
});

// Lamps, lights, benches and stops keep their real spots, nudged onto the kerb if they were mapped on the road itself.
const props = PROPS.map(() => []);
for (const f of osm.features) {
  const kind = propOf(f.t);
  if (kind < 0 || !clip.inside(f.p) || blocked[at(f.p)] === 2) continue;
  let p = f.p;
  for (let pass = 0; pass < 3; pass++) {
    let worst = 0, push = null;
    for (const e of edges) for (let i = 1; i < e.line.length; i++) {
      const a = e.line[i - 1], b = e.line[i], dx = b[0] - a[0], dz = b[1] - a[1], len = dx * dx + dz * dz || 1;
      const u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / len)), d = Math.hypot(p[0] - a[0] - u * dx, p[1] - a[1] - u * dz), over = e.w / 2 + 0.8 - d;
      if (over > worst) { worst = over; const l = Math.sqrt(len), s = Math.sign((p[0] - a[0]) * dz - (p[1] - a[1]) * dx) || 1; push = [(s * dz) / l, (-s * dx) / l]; }
    }
    if (!push) break;
    p = [p[0] + push[0] * (worst + 0.1), p[1] + push[1] * (worst + 0.1)];
  }
  const near = kind < 4 ? kerb(p, [0, 1, 2, 3, 4]) : null;
  if (offRoad(p, 0.2) && taken.every((t) => Math.hypot(t[0] - p[0], t[1] - p[1]) > 9) && props[kind].every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 2)) props[kind].push([...p, near ? Math.atan2(-near.n[0], -near.n[1]) : 0]);
}
const tracks = osm.ways.filter((w) => isTrack(w.t)).flatMap((w) => clip.line(osm.line(w.id))).filter((l) => l.length > 1).map((l) => simplify(l, 0.3));

// ---- A traffic circuit through the core, following the streets ----
const next = nodes.map(() => []);
edges.forEach((e, i) => { if (!e.clear || e.c > 2) return; const l = length(e.line) / (e.c === 1 ? 1.4 : 1); if (e.oneway !== 2) next[e.a].push([e.b, i, 1, l]); if (e.oneway !== 1) next[e.b].push([e.a, i, 0, l]); });
function route(from, to) {
  const dist = new Map([[from, 0]]), back = new Map(), open = new Set([from]);
  while (open.size) {
    let n = -1;
    for (const m of open) if (n < 0 || dist.get(m) < dist.get(n)) n = m;
    open.delete(n);
    if (n === to) break;
    for (const [m, i, dir, l] of next[n]) if (dist.get(n) + l < (dist.get(m) ?? 1e9)) { dist.set(m, dist.get(n) + l); back.set(m, [n, i, dir]); open.add(m); }
  }
  if (!back.has(to)) throw new Error("The traffic circuit is broken");
  const out = [];
  for (let n = to; n !== from; ) { const [m, i, dir] = back.get(n); out.unshift(...(dir ? edges[i].line : edges[i].line.toReversed()).slice(1)); n = m; }
  return out;
}
const nearestNode = (q) => nodes.reduce((b, p, i) => (next[i].length > 1 && Math.hypot(p[0] - q[0], p[1] - q[1]) < Math.hypot(nodes[b][0] - q[0], nodes[b][1] - q[1]) ? i : b), next.findIndex((l) => l.length > 1));
const corners = [LL(51.0478, -114.0800), LL(51.0478, -114.0600), LL(51.0420, -114.0590), LL(51.0378, -114.0640), LL(51.0378, -114.0800), LL(51.0430, -114.0830)].map(nearestNode);
const circuit = simplify(corners.flatMap((n, i) => route(n, corners[(i + 1) % corners.length])), 0.5);
// Meeting points for ops and roadblocks: junctions near the core.
const spots = [[-350, -250], [300, -250], [-700, 150], [250, 250], [-300, 450], [-800, 550], [-650, -300], [50, 600], [-120, 120], [420, 40]].map((q) => nodes[nearestNode(q)]);

const flat = (l) => l.map((q) => q.map((v) => Math.round(v * 10) / 10));
const out = {
  source: "© OpenStreetMap contributors, ODbL 1.0", bounds: BOUNDS.map(Math.round), classes: CLASSES, kinds: KINDS, names,
  nodes: pack(nodes),
  // [from, to, class, width in tenths, name, flags: 1 or 2 one-way, 4 clear for routing, points]
  edges: edges.map((e) => [e.a, e.b, e.c, Math.round(e.w * 10), nameOf(e.name), e.oneway | (e.clear ? 4 : 0), pack(e.line)]),
  // [kind, height in tenths, 1 if cars pass underneath, name, outline]
  buildings: drawn.map((b) => [b.kind, Math.round(b.h * 10), b.open ? 1 : 0, nameOf(b.h > 60 || b.kind > 2 ? b.name : ""), pack(b.ring)]),
  water: water.map((w) => w.rings.map(pack)), parks: parks.map((p) => [nameOf(p.name), p.rings.map(pack)]),
  // For each kind: x and z in tenths, facing in hundredths of a radian
  props: Object.fromEntries(PROPS.map((k, i) => [k, props[i].flatMap(([x, z, r]) => [Math.round(x * 10), Math.round(z * 10), Math.round(r * 100)])])),
  tracks: tracks.map(pack),
  places: places.map((p) => [p.name, p.kind, ...flat([p.stop])[0]]),
  vendors: vendors.map((v) => [v.kind, ...flat([v.p, v.stop]).flat(), Math.round(v.face * 1000) / 1000]),
  circuit: pack(circuit), spots: flat(spots),
};
writeFileSync(new URL("../../src/game/downtown.json", import.meta.url), JSON.stringify(out));
const drive = edges.filter((e) => e.c < 3), km = (l) => +(l.reduce((s, e) => s + length(e.line), 0) / 1000).toFixed(1);
console.log({ bounds: out.bounds, start: start.map(Math.round), nodes: nodes.length, edges: edges.length, km: Object.fromEntries(CLASSES.map((c, i) => [c, km(edges.filter((e) => e.c === i))])), buildings: drawn.length, dropped: buildings.length - drawn.length, places: places.length, circuit: circuit.length, circuitKm: length(circuit) / 1000 });
console.log("streets cut off:", km(drive.filter((e) => !e.clear)), "km of", km(drive), "| alleys cut off:", km(cutOff.filter((e) => e.c === 3)));
console.log(Object.entries(cutOff.filter((e) => e.c !== 3).reduce((m, e) => ((m[`${e.name || "?"} ${CLASSES[e.c]}`] = (m[`${e.name || "?"} ${CLASSES[e.c]}`] ?? 0) + Math.round(length(e.line))), m), {})).sort((a, b) => b[1] - a[1]).slice(0, 15).join(" | "));
console.log("over streets:", over.map((b) => `${b.name || b.t.building} h${Math.round(b.h)} (${b.open})`).join("; "));
console.log("props:", Object.fromEntries(PROPS.map((k, i) => [k, props[i].length])), "tracks:", tracks.length);
console.log("vendors:", vendors.map((v) => `${v.kind} ${v.p.map(Math.round)}`).join("; "));
const count = {}; places.forEach((p) => (count[p.kind] = (count[p.kind] ?? 0) + 1)); console.log(count);
