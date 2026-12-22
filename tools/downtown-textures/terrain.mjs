// Turns the terrain maps in terrain/ (16-bit height, colour, flow, curvature) into the Rockies around every map.
// Usage: node terrain.mjs
import sharp from "sharp";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SIZE = 1024, GRID = 128;
const from = (name) => fileURLToPath(new URL(`terrain/${name}`, import.meta.url));
const assets = fileURLToPath(new URL("../../src/assets/downtown/", import.meta.url));
const grey16 = await sharp(from("height.png")).toColourspace("grey16").raw({ depth: "ushort" }).toBuffer();
const height = Float32Array.from(new Uint16Array(grey16.buffer, grey16.byteOffset, SIZE * SIZE), (v) => v / 65535);
const grey = async (name) => (await sharp(from(name)).toColourspace("b-w").resize(SIZE, SIZE).raw().toBuffer());
const [flow, curve, colour] = await Promise.all([grey("flow.webp"), grey("curvature.webp"), sharp(from("colour.webp")).removeAlpha().resize(SIZE, SIZE).raw().toBuffer()]);

const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const at = (x, y) => height[Math.max(0, Math.min(SIZE - 1, y)) * SIZE + Math.max(0, Math.min(SIZE - 1, x))];
const RELIEF = 0.55 * SIZE; // the mountain is about half as tall as it is wide
const out = { snow: Buffer.alloc(SIZE * SIZE * 3), green: Buffer.alloc(SIZE * SIZE * 3), normal: Buffer.alloc(SIZE * SIZE * 3), orm: Buffer.alloc(SIZE * SIZE * 3) };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
  const i = y * SIZE + x, j = i * 3, h = height[i];
  const dx = ((at(x - 1, y) - at(x + 1, y)) / 2) * RELIEF, dy = ((at(x, y + 1) - at(x, y - 1)) / 2) * RELIEF, l = Math.hypot(dx, dy, 1), up = 1 / l;
  out.normal.set([128 + (dx / l) * 127, 128 + (dy / l) * 127, 128 + up * 127].map(Math.round), j);
  const channel = smooth(80, 170, flow[i]), ridge = curve[i] / 255, c = [colour[j], colour[j + 1], colour[j + 2]];
  const light = 0.8 + (c[0] + c[1] + c[2]) / 765 * 0.4 + (ridge - 0.25) * 0.5;
  // Bare grey limestone on the steep parts, snow where it can lie and down the gullies
  const rock = mix([74, 78, 82], [122, 118, 112], smooth(0.1, 0.5, ridge)).map((v) => v * light);
  const lies = smooth(0.62, 0.86, up + (h - 0.45) * 0.5 + channel * 0.22);
  const fir = [44, 58, 46].map((v) => v * light);
  const ground = mix(fir, rock, smooth(0.18, 0.42, h + (1 - up) * 0.25));
  out.snow.set(mix(ground, [226, 233, 241].map((v) => v * (0.93 + ridge * 0.14)), lies * smooth(0.1, 0.36, h)).map((v) => Math.max(0, Math.min(255, Math.round(v)))), j);
  // Foothills keep the supplied colours, toned down from lime to prairie grass
  const g = (c[0] + c[1] + c[2]) / 3, grass = [g * 0.72 + c[0] * 0.16, g * 0.74 + c[1] * 0.16, g * 0.46 + c[2] * 0.2];
  out.green.set(mix(grass, rock, smooth(0.35, 0.75, 1 - up)).map((v) => Math.max(0, Math.min(255, Math.round(v * 0.82)))), j);
  out.orm.set([Math.round(255 * Math.min(1, 0.72 + ridge * 0.9)), Math.round(225 - lies * 45), 0], j);
}
const save = (rgb, name, quality) => sharp(rgb, { raw: { width: SIZE, height: SIZE, channels: 3 } }).webp({ quality }).toFile(`${assets}${name}.webp`);
await Promise.all([save(out.snow, "rockies-color", 76), save(out.green, "foothills-color", 74), save(out.normal, "rockies-normal", 80), save(out.orm, "rockies-orm", 62)]);

// The shape itself, small enough to ship in the code: GRID x GRID heights, 16 bits each
const grid = new Uint16Array(GRID * GRID);
for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) grid[y * GRID + x] = Math.round(at(Math.round((x / (GRID - 1)) * (SIZE - 1)), Math.round((y / (GRID - 1)) * (SIZE - 1))) * 65535);
writeFileSync(`${assets}rockies-height.json`, JSON.stringify({ size: GRID, heights: Buffer.from(grid.buffer).toString("base64") }) + "\n");
