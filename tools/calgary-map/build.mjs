// Builds public/calgary/calgary.json from an OpenStreetMap extract of Calgary.
// Usage: node build.mjs <calgary.osm.pbf>   (https://download.bbbike.org/osm/bbbike/Calgary/)
import { writeFileSync } from "node:fs";
import { ORIGIN, area, clipper, contains, isPark, isWater, load, pack, project, simplify } from "./osm.mjs";

const file = process.argv[2];
if (!file) throw new Error("Usage: node build.mjs <calgary.osm.pbf>");

// City limits, and the quadrant line: Centre St and Macleod Trail, the Trans-Canada, the Bow River and Memorial Drive.
const BOUNDS = { w: -114.315796, s: 50.842822, e: -113.859905, n: 51.212425 };
const CENTRE = [-114.061, 51.0527];
const NORTH = [[-114.0693, 51.2125], [-114.0693, 51.1856], [-114.0662, 51.1659], [-114.0694, 51.1594], [-114.068, 51.1546], [-114.0672, 51.1406], [-114.0697, 51.1335], [-114.0689, 51.1305], [-114.0621, 51.1232], [-114.0606, 51.1185], [-114.0608, 51.0566], CENTRE];
const SOUTH = [CENTRE, [-114.0614, 51.0442], [-114.0591, 51.0433], [-114.0597, 51.0349], [-114.0578, 51.023], [-114.0634, 51.0145], [-114.07, 51.0023], [-114.07, 50.9741], [-114.0669, 50.935], [-114.0691, 50.9268], [-114.0637, 50.9151], [-114.0694, 50.8878], [-114.0693, 50.8428]];
const WEST = [[-114.3158, 51.0867], [-114.2274, 51.0869], [-114.2036, 51.0812], [-114.1866, 51.0807], [-114.1807, 51.0695], [-114.1595, 51.0725], [-114.1495, 51.065], [-114.1428, 51.0568], [-114.133, 51.0556], [-114.125, 51.0536], [-114.118, 51.0505], [-114.1154, 51.0477], [-114.1131, 51.0467], [-114.1064, 51.0479], [-114.0925, 51.0477], [-114.0894, 51.0495], [-114.0814, 51.0513], [-114.0737, 51.0556], [-114.0688, 51.0563], CENTRE];
const EAST = [CENTRE, [-114.0487, 51.0497], [-114.034, 51.0466], [-114.0229, 51.0462], [-114.0144, 51.0469], [-114.002, 51.044], [-113.9961, 51.0448], [-113.9909, 51.0473], [-113.9814, 51.0504], [-113.9731, 51.0517], [-113.9574, 51.0517], [-113.9512, 51.0527], [-113.9458, 51.0513], [-113.8599, 51.0513]];

const [minX, minZ] = project([BOUNDS.w, BOUNDS.n]);
const [maxX, maxZ] = project([BOUNDS.e, BOUNDS.s]);
const clip = clipper([minX, minZ, maxX, maxZ]);

const CLASSES = ["highway", "ramp", "main", "collector", "local", "alley"];
const QUADS = ["NW", "NE", "SW", "SE"];
const CLASS_OF = {
  motorway: 0, trunk: 0, motorway_link: 1, trunk_link: 1, primary: 2, secondary: 2, primary_link: 2, secondary_link: 2,
  tertiary: 3, tertiary_link: 3, residential: 4, unclassified: 4, living_street: 4, busway: -1,
};
const WORDS = "Alley Avenue Bay Boulevard Circle Close Common Cove Court Crescent Drive Garden Gardens Gate Green Grove Heath Heights Highway Hill Island Landing Lane Link Manor Mews Mount Parade Park Parkway Passage Path Place Plaza Point Rise Road Row Square Street Terrace Trail View Villas Way".split(" ");

function roadClass(t) {
  if (t.area === "yes") return -1;
  if (t.highway === "service") return t.service === "alley" ? 5 : -1;
  return CLASS_OF[t.highway] ?? -1;
}

const osm = await load(file, { way: (t) => (t.highway ? roadClass(t) >= 0 : isPark(t) || isWater(t)), relation: (t) => isPark(t) || isWater(t) });
const roads = osm.ways.filter((w) => w.t.highway);
const areas = [...osm.ways.filter((w) => !w.t.highway).map((w) => ({ outer: [w.id], inner: [], t: w.t })), ...osm.multi];

const { w, s, e, n } = BOUNDS, pad = 0.01;
const quadRings = [
  [[w - pad, n + pad], [NORTH[0][0], n + pad], ...NORTH, ...WEST.toReversed().slice(1), [w - pad, WEST[0][1]]],
  [[NORTH[0][0], n + pad], [e + pad, n + pad], [e + pad, EAST.at(-1)[1]], ...EAST.toReversed(), ...NORTH.toReversed().slice(1)],
  [[w - pad, s - pad], [w - pad, WEST[0][1]], ...WEST, ...SOUTH.slice(1), [SOUTH.at(-1)[0], s - pad]],
  [[e + pad, s - pad], [SOUTH.at(-1)[0], s - pad], ...SOUTH.toReversed(), ...EAST.slice(1), [e + pad, EAST.at(-1)[1]]],
].map((r) => r.map(project));
const quadOf = (p) => quadRings.findIndex((r) => contains(r, p));

const names = [""], nameAt = new Map([["", 0]]);
const nameIndex = (v = "") => { if (!nameAt.has(v)) nameAt.set(v, names.push(v) - 1); return nameAt.get(v); };
const tidy = (v) => v?.replace(/ (North|South)(west|east)$/i, (_, a, b) => ` ${a[0].toUpperCase()}${b[0].toUpperCase()}`);
const typeOf = (v = "") => WORDS.findLast((word) => new RegExp(`\\b${word}\\b`).test(v.replace(/ (NW|NE|SW|SE)$/, "").split(" ").at(-1))) ?? "";

const types = [""], outRoads = [], km = {}, check = { same: 0, different: 0 };
for (const { id, t } of roads) {
  const name = tidy(t.name), signed = QUADS.indexOf(name?.match(/ (NW|NE|SW|SE)$/)?.[1]), type = typeOf(name);
  if (!types.includes(type)) types.push(type);
  for (const line of clip.line(osm.line(id))) {
    if (line.length < 2) continue;
    const p = simplify(line, 0.5), drawn = quadOf(p[p.length >> 1]);
    if (signed >= 0) check[signed === drawn ? "same" : "different"]++;
    const c = roadClass(t), length = p.slice(1).reduce((sum, b, i) => sum + Math.hypot(b[0] - p[i][0], b[1] - p[i][1]), 0);
    km[CLASSES[c]] = (km[CLASSES[c]] ?? 0) + length / 1000;
    // Oneway: 1 along the points, 2 against them.
    const oneway = t.oneway === "-1" ? 2 : t.oneway === "yes" || t.highway === "motorway" || t.junction === "roundabout" ? 1 : 0;
    const flags = oneway | (t.bridge && t.bridge !== "no" ? 4 : 0) | (t.tunnel && t.tunnel !== "no" ? 8 : 0);
    outRoads.push([c, nameIndex(name || t.ref), types.indexOf(type), signed >= 0 ? signed : drawn, flags, Number.parseInt(t.lanes) || 0, pack(p)]);
  }
}
const parks = [], water = [];
for (const a of areas) {
  const make = (ids) => osm.rings(ids).map((r) => simplify(clip.ring(r), 1)).filter((r) => r.length > 2 && area(r) > 60);
  const outer = make(a.outer), inner = make(a.inner);
  if (!outer.length) continue;
  const biggest = outer.reduce((x, y) => (area(x) > area(y) ? x : y));
  const mid = biggest.reduce((m, p) => [m[0] + p[0] / biggest.length, m[1] + p[1] / biggest.length], [0, 0]);
  const m2 = outer.reduce((sum, r) => sum + area(r), 0) - inner.reduce((sum, r) => sum + area(r), 0);
  (isPark(a.t) ? parks : water).push([nameIndex(a.t.name), quadOf(mid), Math.round(m2), [...outer, ...inner].map(pack)]);
}
parks.sort((a, b) => b[2] - a[2]);

const out = {
  source: "© OpenStreetMap contributors, ODbL 1.0", origin: ORIGIN, unit: 0.1, bounds: [minX, minZ, maxX, maxZ].map(Math.round),
  classes: CLASSES, quads: QUADS, types, names, roads: outRoads, parks, water,
  divider: [[...NORTH, ...SOUTH.slice(1)], [...WEST, ...EAST.slice(1)]].map((l) => pack(l.map(project))),
};
writeFileSync(new URL("../../public/calgary/calgary.json", import.meta.url), JSON.stringify(out));
console.log({ roads: outRoads.length, names: names.length, parks: parks.length, water: water.length, km, quadrantSigns: check });
