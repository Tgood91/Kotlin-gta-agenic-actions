// Builds a drivable city at true size: src/game/downtown.json (Calgary), src/game/chicago.json or src/game/frayser.json (Memphis).
// Usage: node downtown.mjs <city.osm.pbf> [calgary|chicago|frayser]
import { writeFileSync } from "node:fs";
import { area, clipper, closeShore, contains, isPark, isWater, load, pack, project, setOrigin, simplify } from "./osm.mjs";
import { CITIES } from "./cities.mjs";

const [, , file, cityName = "calgary"] = process.argv;
const CITY = CITIES[cityName];
if (!file || !CITY) throw new Error(`Usage: node downtown.mjs <city.osm.pbf> [${Object.keys(CITIES).join("|")}]`);
setOrigin(CITY.origin);
const LL = ([lat, lon]) => project([lon, lat]);

const BOUNDS = CITY.corners.flatMap(LL);
const clip = clipper(BOUNDS);
const CAR = 1.9; // clearance a car needs, slightly more than the game's collision radius

const CLASSES = ["highway", "main", "street", "alley", "walk"];
const ROAD = { motorway: 0, trunk: 0, motorway_link: 0, trunk_link: 0, primary: 1, secondary: 1, primary_link: 1, secondary_link: 1, tertiary: 1, tertiary_link: 1, residential: 2, unclassified: 2, living_street: 2, busway: 2 };
const LANES = { motorway: 3, trunk: 3, primary: 4, secondary: 3, tertiary: 3, residential: 2, unclassified: 2, living_street: 2, busway: 2 };
function roadClass(t) {
  if (t.area === "yes") return -1;
  if (CITY.walk(t)) return 4;
  if (t.highway === "service") return CITY.service(t) ? 3 : -1;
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
const isTrack = (t) => ["light_rail", "rail"].includes(t.railway) && (!t.tunnel || t.tunnel === "no") && !t.service && !(CITY.stacked && (t.covered || Number(t.layer) < 0));
const isElevated = (t) => !!CITY.elevated?.(t) && !t.service;
const isPier = (t) => !!CITY.lake && t.man_made === "pier";
const isBuilding = (t) => t.building && !CITY.skip?.(t) && t.building !== "no" && !["roof", "carport", "bridge", "service", "construction", "container", "guardhouse", "toilets"].includes(t.building) && t.location !== "underground" && !(Number(t.layer) < 0);

const isWood = (t) => !!CITY.fill && (t.natural === "wood" || t.landuse === "forest");

const osm = await load(file, {
  way: (t) => (t.highway ? roadClass(t) >= 0 : isWood(t) || isElevated(t) || isPier(t) || isBuilding(t) || isPark(t) || isWater(t) || isTrack(t) || !!placeKind(t)),
  relation: (t) => isPier(t) || isWood(t) || isBuilding(t) || isPark(t) || isWater(t),
  node: (t) => !!placeKind(t) || propOf(t) >= 0,
});

// ---- Roads, split where they meet so the game gets a network it can route on ----
let roadLines = [];
for (const { id, t } of osm.ways.filter((w) => w.t.highway)) for (const p of clip.line(osm.line(id))) if (p.length > 1) roadLines.push({ t, c: roadClass(t), p });
const walk = (line, step) => line.slice(1).flatMap((b, i) => { const a = line[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); return Array.from({ length: n }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); });
if (CITY.stacked) {
  const lower = ({ t }) => Number(t.layer) < 0 || ["yes", "covered"].includes(t.tunnel) || t.covered === "yes" || /\bLower\b/.test(t.name ?? "");
  const upper = roadLines.filter((r) => !lower(r)), grid = new Set();
  for (const r of upper) if (r.c < 3) for (const [x, z] of walk(r.p, 3)) for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) grid.add(`${Math.round(x / 5) + dx},${Math.round(z / 5) + dz}`);
  const hidden = (r) => { const w = walk(r.p, 3); return w.filter(([x, z]) => grid.has(`${Math.round(x / 5)},${Math.round(z / 5)}`)).length > w.length * 0.6; };
  const kept = roadLines.filter((r) => lower(r) && r.c < 3 && !/\bLower\b|Service|Garage/.test(r.t.name ?? "") && r.t.name && !hidden(r));
  console.log("lower streets kept:", [...new Set(kept.map((r) => r.t.name))].join(", "));
  roadLines = [...upper, ...kept];
}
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
if (CITY.lake) {
  const { outer, inner } = osm.multi.find((m) => m.t.name === CITY.lake.name);
  const shore = closeShore(osm.chains([...outer, ...inner]), clip, BOUNDS, [BOUNDS[2], (BOUNDS[1] + BOUNDS[3]) / 2]);
  console.log("lake:", shore.rings.map((r) => Math.round(area(r))), "islands:", shore.holes.length);
  water.push({ name: CITY.lake.name, rings: [...shore.rings, ...shore.holes].map((r) => simplify(r, 0.6)) });
}
// Piers you can drive on
const decks = CITY.lake ? areasOf(isPier, 0.4, 600).flatMap((d) => d.rings) : [];
const inWater = (q) => !decks.some((d) => contains(d, q)) && water.some((w) => w.rings.reduce((n, r) => n + contains(r, q), 0) % 2 === 1);

// ---- Buildings ----
const KINDS = CITY.kinds, HEIGHTS = CITY.heights;
const LOW = ["house", "detached", "garage", "garages", "shed", "semidetached_house", "terrace"];
const middle = (p) => p.reduce((m, q) => [m[0] + q[0] / p.length, m[1] + q[1] / p.length], [0, 0]);
const courtBox = CITY.court && [LL([CITY.court.box[2], CITY.court.box[1]]), LL([CITY.court.box[0], CITY.court.box[3]])];
const inCourt = (q, t) => !!courtBox && CITY.court.types.includes(t.building) && q[0] > courtBox[0][0] && q[0] < courtBox[1][0] && q[1] > courtBox[0][1] && q[1] < courtBox[1][1];
const buildings = [];
for (const a of [...osm.ways.filter((w) => isBuilding(w.t) && !w.t.highway).map((w) => ({ outer: [w.id], t: w.t })), ...osm.multi.filter((m) => isBuilding(m.t))]) {
  const t = a.t;
  for (const r of osm.rings(a.outer)) {
    if (!r.some(clip.inside)) continue;
    const ring = simplify([...r, r[0]], 0.35).slice(0, -1), size = area(ring);
    if (ring.length < 3 || size < 25) continue;
    const tagged = Number.parseFloat(t.height) || (Number.parseFloat(t["building:levels"]) || 0) * 3.4;
    const low = LOW.includes(t.building) || (t.building === "yes" && !t.name && size < (HEIGHTS.smallIsHouse ?? 0));
    const guess = /garage|shed/.test(t.building) ? 3 : low ? HEIGHTS.house : t.building === "apartments" ? HEIGHTS.apartments : decks.some((d) => contains(d, middle(ring))) ? HEIGHTS.pier : size > 1500 ? HEIGHTS.big : HEIGHTS.other;
    const h = Math.min(HEIGHTS.max ?? 260, Math.max(3, tagged || guess));
    const court = inCourt(middle(ring), t);
    const kind = court ? KINDS.indexOf("court") : CITY.kindOf(t) >= 0 ? CITY.kindOf(t) : h > 34 || t.building === "office" ? 0 : low && h < 11 ? 2 : 1;
    buildings.push({ h, kind, ring, name: court ? CITY.court.name : t.name ?? "", t, box: ring.reduce((b, [x, z]) => [Math.min(b[0], x), Math.min(b[1], z), Math.max(b[2], x), Math.max(b[3], z)], [1e9, 1e9, -1e9, -1e9]) });
  }
}

// A building over a street is a walkway or an archway: lift it so cars pass underneath, or drop it if it is too low.
const near = (b, q, r = 0) => q[0] > b.box[0] - r && q[0] < b.box[2] + r && q[1] > b.box[1] - r && q[1] < b.box[3] + r;
for (const e of edges) for (const q of walk(e.line, 2)) for (const b of buildings) if (!b.open && near(b, q) && contains(b.ring, q)) b.open = e.name || CLASSES[e.c];
const over = buildings.filter((b) => b.open);
const solid = buildings.filter((b) => !b.open);
const drawn = buildings.filter((b) => !b.open || b.h > 9);

// ---- Can a car get there? Flood out from the middle of the city on a half-metre-accurate grid ----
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
for (const d of decks) mark(d, () => 0);
const stamp = (q, r, value, only) => { for (let dz = -r; dz <= r; dz += CELL) for (let dx = -r; dx <= r; dx += CELL) if (dx * dx + dz * dz <= r * r) { const i = at([q[0] + dx, q[1] + dz]); if (only === undefined || blocked[i] === only) blocked[i] = value; } };
for (const e of edges) if (e.line.some(inWater) || e.bridge) for (const q of walk(e.line, 1)) stamp(q, e.w / 2 + CAR, 0, 1);
for (const b of solid) { mark(b.ring, () => 2); for (const q of walk([...b.ring, b.ring[0]], 1)) stamp(q, CAR - 0.5, 2, 0); }
const seen = new Uint8Array(gw * gh);
const start = nodes.reduce((best, q) => (Math.hypot(q[0] - CITY.start[0], q[1] - CITY.start[1]) < Math.hypot(best[0] - CITY.start[0], best[1] - CITY.start[1]) && !blocked[at(q)] ? q : best), [1e9, 1e9]);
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
const found = new Map();
for (const f of [...osm.features, ...osm.ways.filter((w) => !w.t.highway && placeKind(w.t)).map((w) => ({ p: middle(osm.line(w.id)), t: w.t }))]) {
  if (!placeKind(f.t) || !clip.inside(f.p)) continue;
  if (CITY.court && placeKind(f.t) === "apartment_or_condo") continue; // people's homes keep their names out of it
  const id = `${f.t.name}|${placeKind(f.t)}`;
  if (found.has(id)) continue;
  const k = kerb(f.p);
  if (k && k.d < 90 && seen[at(k.p)]) found.set(id, { name: f.t.name, kind: placeKind(f.t), stop: k.p });
}
const places = [...found.values()];
if (CITY.court) {
  const mid = middle(buildings.filter((b) => KINDS[b.kind] === "court").map((b) => middle(b.ring)));
  places.push({ name: CITY.court.name, kind: "apartment_or_condo", stop: kerb(mid).p });
}
if (CITY.fill) {
  // One home per street, never a real address, and named corners well apart from each other
  const longest = new Map();
  for (const e of edges) if (e.clear && e.c === 2 && e.name && length(e.line) > (longest.has(e.name) ? length(longest.get(e.name).line) : 40)) longest.set(e.name, e);
  for (const [name, e] of longest) {
    const w = walk(e.line, 2), k = kerb(w[w.length >> 1]);
    if (seen[at(k.p)]) places.push({ name: `Home on ${name}`, kind: "house", stop: k.p });
  }
}
if (CITY.fill || CITY.streetCorners) {
  const meets = nodes.map(() => new Set());
  for (const e of edges) if (e.clear && e.c < 3 && e.c > 0 && e.name) { meets[e.a].add(e.name); meets[e.b].add(e.name); }
  const picked = [];
  nodes.forEach((q, i) => {
    if (meets[i].size < 2 || !seen[at(q)] || !clip.inside([q[0] - 30, q[1] - 30]) || !clip.inside([q[0] + 30, q[1] + 30]) || picked.some((p) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 220)) return;
    picked.push(q);
    places.push({ name: [...meets[i]].slice(0, 2).join(" & "), kind: "street_corner", stop: q });
  });
}

// ---- Vendors: made-up businesses, placed on open ground beside real streets ----
const clearAround = (q, r) => { for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) { const p = [q[0] + dx, q[1] + dz]; if (!clip.inside(p) || blocked[at(p)] || !seen[at(p)]) return false; } return true; };
const roadSamples = edges.flatMap((e) => walk(e.line, 4).map((p) => ({ p, w: e.w })));
const offRoad = (q, r) => roadSamples.every((s) => Math.hypot(s.p[0] - q[0], s.p[1] - q[1]) > s.w / 2 + r);
const taken = [];
const vendors = CITY.vendors.map(([kind, ...latLon]) => {
  const q = LL(latLon);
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
if (CITY.fill) {
  let seed = 901;
  const random = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) / 16777216; };
  for (const b of solid) if (KINDS[b.kind] === "house" || KINDS[b.kind] === "court") for (let k = 0; k < (KINDS[b.kind] === "court" ? 3 : 2); k++) {
    const [x, z] = middle(b.ring), a = random() * Math.PI * 2, r = 10 + random() * 9, p = [x + Math.cos(a) * r, z + Math.sin(a) * r];
    if (random() < CITY.fill.treeChance && clip.inside(p) && !blocked[at(p)] && offRoad(p, 2.5)) osm.features.push({ p, t: { natural: "tree" } });
  }
  for (const wood of areasOf(isWood, 1, 400)) {
    const all = wood.rings.flat(), [x0, x1] = [Math.min(...all.map((q) => q[0])), Math.max(...all.map((q) => q[0]))], [z0, z1] = [Math.min(...all.map((q) => q[1])), Math.max(...all.map((q) => q[1]))];
    for (let x = x0; x < x1; x += CITY.fill.woodEvery) for (let z = z0; z < z1; z += CITY.fill.woodEvery) {
      const p = [x + random() * CITY.fill.woodEvery, z + random() * CITY.fill.woodEvery];
      if (clip.inside(p) && wood.rings.reduce((n, r) => n + contains(r, p), 0) % 2 === 1 && !blocked[at(p)] && offRoad(p, 3)) osm.features.push({ p, t: { natural: "tree" } });
    }
  }
  const lamps = osm.features.filter((f) => propOf(f.t) === 0).map((f) => f.p);
  for (const e of edges) if (e.clear && (e.c === 1 || e.c === 2)) walk(e.line, 4).forEach((q, i, w) => {
    const o = w[i - 1] ?? w[i + 1];
    if (!o || lamps.some((p) => Math.hypot(p[0] - q[0], p[1] - q[1]) < CITY.fill.lampEvery)) return;
    const l = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1, off = e.w / 2 + 1, p = [q[0] - ((q[1] - o[1]) / l) * off, q[1] + ((q[0] - o[0]) / l) * off];
    if (blocked[at(p)] || !offRoad(p, 0.6)) return;
    lamps.push(p);
    osm.features.push({ p, t: { highway: "street_lamp" } });
  });
}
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

// ---- Elevated railway: tracks, the posts that carry them (kept off the road), and one long run for a train ----
const raised = osm.ways.filter((w) => isElevated(w.t));
const elevated = raised.flatMap((w) => clip.line(osm.line(w.id))).filter((l) => l.length > 1).map((l) => simplify(l, 0.2));
const posts = [];
for (const l of elevated) walk(l, 14).forEach((q, i, w) => {
  const o = w[i + 1] ?? w[i - 1];
  if (!o) return;
  const d = Math.hypot(o[0] - q[0], o[1] - q[1]) || 1, n = [(q[1] - o[1]) / d, (o[0] - q[0]) / d];
  for (const s of [1, -1]) for (let r = 2; r <= 13; r += 0.5) {
    const p = [q[0] + n[0] * r * s, q[1] + n[1] * r * s];
    if (!offRoad(p, 0.4) || blocked[at(p)] === 2) continue;
    if (posts.every((k) => Math.hypot(k[0] - p[0], k[1] - p[1]) > 7)) posts.push([...p, ...q]);
    break;
  }
});
const train = raised.length ? osm.chains(raised.map((w) => w.id)).flatMap((c) => clip.line(c)).filter((l) => l.length > 1).sort((a, b) => length(b) - length(a))[0] : null;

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
const corners = CITY.circuit.map(LL).map(nearestNode);
const circuit = simplify(corners.flatMap((n, i) => route(n, corners[(i + 1) % corners.length])), 0.5);
// Meeting points for ops and roadblocks: junctions near the core.
const spots = CITY.spots.map((q) => nodes[nearestNode(q)]);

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
  ...(CITY.lake && { decks: decks.map(pack) }),
  ...(train && { elevated: elevated.map(pack), posts: posts.flatMap((p) => p.map((v) => Math.round(v * 10))), train: pack(simplify(train, 0.2)) }),
  ...(CITY.marks && { marks: CITY.marks.map(([name, ...p]) => [name, ...flat([LL(p)])[0]]) }),
};
writeFileSync(new URL(`../../src/game/${CITY.out}`, import.meta.url), JSON.stringify(out));
const drive = edges.filter((e) => e.c < 3), km = (l) => +(l.reduce((s, e) => s + length(e.line), 0) / 1000).toFixed(1);
console.log({ bounds: out.bounds, start: start.map(Math.round), nodes: nodes.length, edges: edges.length, km: Object.fromEntries(CLASSES.map((c, i) => [c, km(edges.filter((e) => e.c === i))])), buildings: drawn.length, dropped: buildings.length - drawn.length, places: places.length, circuit: circuit.length, circuitKm: length(circuit) / 1000 });
console.log("streets cut off:", km(drive.filter((e) => !e.clear)), "km of", km(drive), "| alleys cut off:", km(cutOff.filter((e) => e.c === 3)));
console.log(Object.entries(cutOff.filter((e) => e.c !== 3).reduce((m, e) => ((m[`${e.name || "?"} ${CLASSES[e.c]}`] = (m[`${e.name || "?"} ${CLASSES[e.c]}`] ?? 0) + Math.round(length(e.line))), m), {})).sort((a, b) => b[1] - a[1]).slice(0, 15).join(" | "));
console.log("over streets:", over.map((b) => `${b.name || b.t.building} h${Math.round(b.h)} (${b.open})`).join("; "));
if (train) console.log("elevated:", elevated.length, "posts:", posts.length, "train km:", length(train) / 1000, "piers:", decks.length);
console.log("props:", Object.fromEntries(PROPS.map((k, i) => [k, props[i].length])), "tracks:", tracks.length);
console.log("vendors:", vendors.map((v) => `${v.kind} ${v.p.map(Math.round)}`).join("; "));
const count = {}; places.forEach((p) => (count[p.kind] = (count[p.kind] ?? 0) + 1)); console.log(count);
