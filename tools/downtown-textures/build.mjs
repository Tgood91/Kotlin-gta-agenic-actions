// Turns PBR maps into the downtown materials in src/assets/downtown.
// Usage: node build.mjs            rebuild from maps/
//        node build.mjs <folder>   first refresh maps/ from <folder>/{brick,pavers,...}-{albedo,normal-gl,normal-dx,roughness,ao}.png
// The height maps are rebuilt from normal-gl, because the ones the map maker returned did not line up with the pictures.
// three.js reads normal-gl. normal-dx is the same map for Unreal and other DirectX tools; the game does not load it.
// Each material becomes three files: -color, -normal, and -orm (red = shade, green = roughness, blue = metal).
import sharp from "sharp";
import { heightFromNormal } from "./height.mjs";
import { fileURLToPath } from "node:url";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const maps = fileURLToPath(new URL("maps/", import.meta.url));
if (process.argv[2]) {
  mkdirSync(maps, { recursive: true });
  for (const name of ["brick", "pavers", "asphalt", "slate", "canvas", "denim", "leather", "carbon", "steel"]) {
    await Promise.all(["albedo", "normal-gl", "normal-dx", "roughness", "ao"].map((m) =>
      sharp(join(process.argv[2], `${name}-${m}.png`)).removeAlpha().webp({ quality: 82 }).toFile(join(maps, `${name}-${m}.webp`))));
    const { data, info } = await sharp(join(process.argv[2], `${name}-normal-gl.png`)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    await sharp(heightFromNormal(data, info.width), { raw: { width: info.width, height: info.width, channels: 1 } }).webp({ quality: 82 }).toFile(join(maps, `${name}-height.webp`));
  }
}
const out = (name) => join(fileURLToPath(new URL("../../src/assets/downtown/", import.meta.url)), `${name}.webp`);
const read = (name, map, size) => sharp(join(maps, `${name}-${map}.webp`)).toColourspace("srgb").removeAlpha().resize(size, size).raw().toBuffer();
const save = (rgb, size, name, quality) => sharp(rgb, { raw: { width: size, height: size, channels: 3 } }).webp({ quality }).toFile(out(name));

/** Grey version around one brightness, so the game can tint it any colour. */
function neutral(rgb, mean, contrast) {
  const lum = new Float32Array(rgb.length / 3);
  let sum = 0;
  for (let i = 0; i < lum.length; i++) sum += lum[i] = 0.3 * rgb[i * 3] + 0.59 * rgb[i * 3 + 1] + 0.11 * rgb[i * 3 + 2];
  const middle = sum / lum.length, grey = Buffer.alloc(rgb.length);
  for (let i = 0; i < lum.length; i++) grey.fill(Math.max(0, Math.min(255, Math.round(mean + (lum[i] - middle) * contrast))), i * 3, i * 3 + 3);
  return grey;
}
/** Darkens the low parts (mortar, cracks, gaps between threads) using the height map. `depth` is how dark the lowest parts get. */
const carve = (rgb, height, depth = 0.32) => rgb.map((v, i) => Math.round(v * Math.min(1, 1 - depth + (height[i] * depth) / 108.8)));
/** Blurs away grain finer than a phone can show, which would otherwise shimmer at a distance. */
const soften = (rgb, n, sigma) => sharp(rgb, { raw: { width: n, height: n, channels: 3 } }).blur(sigma).raw().toBuffer();
/** Moves a normal map towards flat; 1 keeps it, 0 makes it flat. */
const flatten = (normal, k) => normal.map((v, i) => Math.round(i % 3 === 2 ? 255 - (255 - v) * k : 128 + (v - 128) * k));
const orm = (rough, ao) => { const b = Buffer.alloc(rough.length); for (let i = 0; i < b.length; i += 3) { b[i] = ao[i]; b[i + 1] = rough[i]; } return b; };

for (const [name, size, mean, contrast] of [["pavers", 512, 205, 0.8], ["asphalt", 512, 200, 0.7], ["slate", 512, 190, 1], ["canvas", 512, 205, 1.3], ["denim", 512, 200, 1.1], ["leather", 256, 205, 1], ["carbon", 256, 150, 1.6], ["steel", 256, 205, 0.8]]) {
  const [albedo, normal, rough, ao, height] = await Promise.all(["albedo", "normal-gl", "roughness", "ao", "height"].map((m) => read(name, m, size)));
  await Promise.all([save(carve(neutral(albedo, mean, contrast), height), size, `${name}-color`, 72), save(normal, size, `${name}-normal`, 78), save(orm(rough, ao), size, `${name}-orm`, 65)]);
}

// Building fronts: a tile is four floors by four bays, 13.6 m on a side. The wall repeats inside it and the windows are cut in.
const SIZE = 1024, BAY = SIZE / 4;
// Walls are seen from across the street, so they are kept soft: low contrast, shallow mortar, gentle bumps.
for (const [name, wall, repeat, win, soft] of [
  ["front-brick", "brick", 8, { x0: 62, x1: 194, y0: 52, y1: 200, sill: 14 }, { contrast: 0.5, depth: 0.18, blur: 0.8, bumps: 0.5 }],
  ["front-stone", "pavers", 4, { x0: 40, x1: 216, y0: 46, y1: 206, sill: 10 }, { contrast: 0.4, depth: 0.14, blur: 1.4, bumps: 0.4 }],
  ["front-glass", null, 1, { x0: 7, x1: 249, y0: 26, y1: 250, sill: 0 }],
]) {
  const n = SIZE / repeat;
  const surface = wall ? await Promise.all(["albedo", "normal-gl", "roughness", "ao", "height"].map((m) => read(wall, m, n))) : null;
  if (surface) [surface[0], surface[1]] = [await soften(surface[0], n, soft.blur), flatten(await soften(surface[1], n, soft.blur), soft.bumps)];
  const grey = surface && carve(neutral(surface[0], 205, soft.contrast), surface[4], soft.depth);
  const color = Buffer.alloc(SIZE * SIZE * 3), normal = Buffer.alloc(color.length), rma = Buffer.alloc(color.length);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const i = (y * SIZE + x) * 3, bx = x % BAY, by = y % BAY, r = Math.floor(y / BAY), c = Math.floor(x / BAY);
    const frame = 7, inside = bx >= win.x0 && bx < win.x1 && by >= win.y0 && by < win.y1;
    if (inside) {
      const edge = Math.min(bx - win.x0, win.x1 - 1 - bx, by - win.y0, win.y1 - 1 - by), mullion = wall ? Math.abs(bx - (win.x0 + win.x1) / 2) < 3 : false;
      const pane = (r * 7 + c * 13 + r * c * 5) % 9, lit = pane === 4, blind = pane === 2 && by < win.y0 + 70;
      if (edge < frame || mullion) {
        color.set(wall ? [214, 208, 198] : [96, 104, 112], i);
        rma.set([255, 120, wall ? 0 : 200], i);
        const s = edge < 2 ? 60 : 0;
        normal.set([128 + (bx - win.x0 < 2 ? s : win.x1 - bx <= 2 ? -s : 0), 128 + (by - win.y0 < 2 ? -s : win.y1 - by <= 2 ? s : 0), 235], i);
      } else {
        // Glass is lighter towards the top, where it catches the sky
        const sky = 1 - (by - win.y0) / (win.y1 - win.y0), base = wall ? 58 + pane * 4 : 118 + pane * 6;
        color.set(blind ? [196, 190, 178] : lit ? [246, 214, 150] : [base + sky * 34, base + 12 + sky * 42, base + 24 + sky * 50].map(Math.round), i);
        rma.set([255, blind ? 150 : 34, blind || lit ? 0 : wall ? 90 : 150], i);
        normal.set([128, 128, 255], i);
      }
    } else if (surface) {
      const j = ((y % n) * n + (x % n)) * 3, sill = win.sill && by >= win.y1 && by < win.y1 + win.sill && bx >= win.x0 - 8 && bx < win.x1 + 8;
      const shade = by >= win.y1 + win.sill && by < win.y1 + win.sill + 6 && bx >= win.x0 - 8 && bx < win.x1 + 8 ? 0.72 : 1;
      color.set(sill ? [226, 221, 210] : [grey[j] * shade, grey[j + 1] * shade, grey[j + 2] * shade].map(Math.round), i);
      normal.set(sill ? [128, by < win.y1 + 4 ? 185 : 128, 225] : [surface[1][j], surface[1][j + 1], surface[1][j + 2]], i);
      rma.set(sill ? [255, 190, 0] : [surface[3][j], surface[2][j], 0], i);
    } else {
      const seam = bx < 2 || by < 2;
      color.set(seam ? [70, 78, 86] : [150, 160, 168], i);
      normal.set([128, 128, 255], i);
      rma.set([255, 95, 170], i);
    }
  }
  await Promise.all([save(color, SIZE, `${name}-color`, 74), save(normal, SIZE, `${name}-normal`, 78), save(rma, SIZE, `${name}-orm`, 66)]);
}
