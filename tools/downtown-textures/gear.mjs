// Weapon and vehicle materials, made the same way as the downtown ones in build.mjs.
// Usage: node gear.mjs            rebuild src/assets/downtown from maps/
//        node gear.mjs <folder>   first refresh maps/ from ambientCG 1K-JPG downloads unpacked as <folder>/Wood026/*.jpg and so on
// The photos are from ambientCG.com (CC0). The tyre tread and the scroll engraving are drawn here.
import sharp from "sharp";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const SOURCES = { walnut: "Wood026", gunmetal: "Metal046A", alloy: "Metal009", brass: "Metal007", grip: "Rubber004", mesh: "Fabric061", weave: "Fabric030" };
const maps = fileURLToPath(new URL("maps/", import.meta.url));
if (process.argv[2]) {
  for (const [name, id] of Object.entries(SOURCES)) {
    for (const [from, to] of [["Color", "albedo"], ["NormalGL", "normal-gl"], ["NormalDX", "normal-dx"], ["Displacement", "height"], ["Roughness", "roughness"]]) {
      await sharp(join(process.argv[2], id, `${id}_1K-JPG_${from}.jpg`)).toColourspace("srgb").removeAlpha().webp({ quality: 82 }).toFile(join(maps, `${name}-${to}.webp`));
    }
  }
}
const out = (name) => join(fileURLToPath(new URL("../../src/assets/downtown/", import.meta.url)), `${name}.webp`);
const read = (name, map, size) => sharp(join(maps, `${name}-${map}.webp`)).toColourspace("srgb").removeAlpha().resize(size, size).raw().toBuffer();
const save = (rgb, size, name, quality) => sharp(rgb, { raw: { width: size, height: size, channels: 3 } }).webp({ quality }).toFile(out(name));
const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));

/** Grey around one brightness so the game can tint it; `keep` leaves some of the photo's own colour in. */
function tintable(rgb, mean, contrast, keep = 0) {
  const n = rgb.length / 3, avg = [0, 0, 0];
  for (let i = 0; i < rgb.length; i++) avg[i % 3] += rgb[i] / n;
  const lum = (i) => 0.3 * rgb[i] + 0.59 * rgb[i + 1] + 0.11 * rgb[i + 2], middle = 0.3 * avg[0] + 0.59 * avg[1] + 0.11 * avg[2];
  const made = Buffer.alloc(rgb.length);
  for (let i = 0; i < rgb.length; i += 3) for (let c = 0; c < 3; c++) made[i + c] = clamp(mean + (lum(i) - middle) * contrast * (1 - keep) + (rgb[i + c] - avg[c]) * contrast * keep);
  return made;
}
/** OpenGL normal map and shade from a height field that repeats at the edges. */
function relief(height, size, strength) {
  const at = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];
  const normal = Buffer.alloc(size * size * 3);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (at(x - 1, y) - at(x + 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1);
    normal.set([clamp(128 + (dx / l) * 127), clamp(128 + (dy / l) * 127), clamp(128 + 127 / l)], (y * size + x) * 3);
  }
  return normal;
}
const blend = (a, b) => a.map((v, i) => (i % 3 === 2 ? Math.min(v, b[i]) : clamp(v + b[i] - 128)));

for (const [name, size, mean, contrast, keep, metal, rough] of [
  ["walnut", 512, 170, 1.5, 0.35, 0, 0.85], ["gunmetal", 512, 200, 0.8, 0, 255, 1], ["alloy", 256, 215, 0.7, 0, 255, 0.8], ["brass", 512, 205, 0.8, 0.6, 255, 1],
  ["grip", 256, 195, 2.2, 0, 0, 1], ["mesh", 256, 170, 0.9, 0, 0, 1], ["weave", 256, 195, 1.1, 0, 0, 1],
]) {
  const [albedo, normal, roughness, height] = await Promise.all(["albedo", "normal-gl", "roughness", "height"].map((m) => read(name, m, size)));
  let mid = 0;
  for (let i = 0; i < height.length; i += 3) mid += height[i] / (height.length / 3);
  const orm = Buffer.alloc(albedo.length);
  for (let i = 0; i < orm.length; i += 3) orm.set([clamp(235 + (height[i] - mid) * 1.2), clamp(roughness[i] * rough), metal], i);
  await Promise.all([save(tintable(albedo, mean, contrast, keep), size, `${name}-color`, 74), save(normal, size, `${name}-normal`, 80), save(orm, size, `${name}-orm`, 68)]);
}

// Gold scrolls let into black steel: mirrored spirals with leaves, one repeat per tile
{
  const size = 512, height = new Float32Array(size * size).fill(1);
  const cut = (x, y, r) => {
    for (let j = Math.floor(y - r - 1); j <= y + r + 1; j++) for (let i = Math.floor(x - r - 1); i <= x + r + 1; i++) {
      const d = Math.hypot(i - x, j - y), k = ((j + size) % size) * size + ((i + size) % size);
      if (d < r + 1) height[k] = Math.min(height[k], Math.max(0, Math.min(1, (d - r * 0.45) / (r * 0.55 + 1))));
    }
  };
  for (const [cx, cy, flip, start] of [[128, 128, 1, 0], [384, 128, -1, Math.PI], [128, 384, -1, Math.PI], [384, 384, 1, 0]]) {
    for (let t = 0; t < 1; t += 0.0012) {
      const a = start + flip * t * Math.PI * 5.2, r = 118 * (1 - t) ** 0.8;
      cut(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 3.4 - t * 1.6);
    }
    for (let leaf = 0; leaf < 13; leaf++) {
      const t = leaf / 16, a = start + flip * t * Math.PI * 5.2, r = 118 * (1 - t) ** 0.8, len = 34 * (1 - t * 0.6);
      for (let s = 0; s < 1; s += 0.03) {
        const b = a + flip * s * 0.55, q = r + Math.sin(s * Math.PI * 0.8) * len * 0.62;
        cut(cx + Math.cos(b) * q, cy + Math.sin(b) * q, 2.8 * Math.sin(Math.PI * (0.15 + s * 0.8)) + 0.5);
      }
    }
  }
  const [steel, normal, roughness, brass] = await Promise.all([read("gunmetal", "albedo", size), read("gunmetal", "normal-gl", size), read("gunmetal", "roughness", size), read("brass", "albedo", size)]);
  const dark = tintable(steel, 66, 0.7), gold = tintable(brass, 200, 0.7, 0.6), color = Buffer.alloc(dark.length), orm = Buffer.alloc(dark.length);
  for (let i = 0; i < height.length; i++) {
    const g = 1 - height[i], tint = [1.02, 0.78, 0.4];
    for (let c = 0; c < 3; c++) color[i * 3 + c] = clamp(dark[i * 3 + c] * (1 - g) + gold[i * 3 + c] * tint[c] * g);
    orm.set([clamp(255 - 90 * 4 * g * (1 - g)), clamp(roughness[i * 3] * (1 - g) + 95 * g), 255], i * 3);
  }
  await Promise.all([save(color, size, "inlay-color", 78), save(blend(normal, relief(height, size, 1.1)), size, "inlay-normal", 82), save(orm, size, "inlay-orm", 70)]);
}

// Tyre: u runs round the wheel, v across the tread. Three grooves, angled shoulder blocks and fine cuts.
{
  const size = 256, height = new Float32Array(size * size), rubber = tintable(await read("grip", "albedo", size), 190, 1.4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const v = y / size, side = Math.abs(v - 0.5) * 2, slant = (x / size + side * 0.18 * (v < 0.5 ? 1 : -1) + 2) % 1;
    const groove = Math.min(Math.abs(v - 0.5), Math.abs(v - 0.28), Math.abs(v - 0.72)) < 0.022;
    const block = Math.abs(((slant * 4) % 1) - 0.5) > 0.44 && side > 0.46, sipe = Math.abs(((slant * 12) % 1) - 0.5) < 0.06 && side < 0.42;
    height[y * size + x] = groove || block ? 0 : sipe ? 0.6 : 1;
  }
  const orm = Buffer.alloc(rubber.length);
  for (let i = 0; i < rubber.length; i++) rubber[i] = clamp(rubber[i] * (0.4 + 0.6 * height[Math.floor(i / 3)]));
  for (let i = 0; i < orm.length; i += 3) orm.set([clamp(90 + 165 * height[i / 3]), 225, 0], i);
  await Promise.all([save(rubber, size, "tyre-color", 72), save(relief(height, size, 1.2), size, "tyre-normal", 80), save(orm, size, "tyre-orm", 66)]);
}
