// Evening sky for downtown, from ambientCG's EveningSkyHDRI046B (CC0): node sky.mjs <tonemapped 4K jpg>
// The lower half becomes dark road, so paint and glass reflect a street instead of open air.
import sharp from "sharp";
const [W, H] = [3072, 1536];
const { data } = await sharp(process.argv[2]).resize(W, H).modulate({ saturation: 1.25, brightness: 1.12 }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const road = [58, 54, 51];
for (let y = H / 2; y < H; y++) {
  const t = Math.min(1, (y - H / 2) / (H * 0.05));
  for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) {
    const i = (y * W + x) * 3 + c;
    data[i] = data[i] * (1 - t) + road[c] * t;
  }
}
await sharp(data, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 84 }).toFile(new URL("../../src/assets/downtown/sky-evening.webp", import.meta.url).pathname);
