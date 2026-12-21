import * as THREE from 'three';

/**
 * Synchronized Multi-Layer Hydraulic-Erosion PBR Terrain Texture Stack
 *
 * Generates pixel-locked heightfield + dendritic erosion flow + cavity/AO +
 * slope roughness + tangent-space normal + layered biome albedos (Snow-Capped
 * Alpine Peak & Eroded Olive-Green Alpine Foothills) so every PBR layer lines
 * up accurately across the 3D terrain mesh and surrounding Rocky Mountain ranges.
 */
export interface LayeredTerrainPack {
  /** Float32 height samples [0..1] of size `gridSize * gridSize` for exact 3D mesh displacement */
  heightData: Float32Array;
  /** Float32 dendritic erosion/flow accumulation [0..1] */
  flowData: Float32Array;
  gridSize: number;
  /** Layered sRGB albedo for snow-capped granite alpine peaks (snow in gullies & high benches, dark granite on cliffs) */
  snowAlpineAlbedo: THREE.CanvasTexture;
  /** Layered sRGB albedo for eroded olive-green alpine foothills (mossy ridges, dark rocky walls, alluvial valleys) */
  greenFoothillsAlbedo: THREE.CanvasTexture;
  /** Linear tangent-space normal map derived from eroded height + dendritic micro-relief */
  normalMap: THREE.CanvasTexture;
  /** Linear roughness map (rock faces sharper, snow/moss matte) */
  roughnessMap: THREE.CanvasTexture;
  /** Linear ambient occlusion / curvature cavity map (requires geometry uv2) */
  aoMap: THREE.CanvasTexture;
  /** Linear grayscale heightmap texture (also usable for terrain overlays/bump) */
  heightMap: THREE.CanvasTexture;
  /** Linear dendritic flow/erosion mask texture */
  flowMask: THREE.CanvasTexture;
  /** Tiled subtle ground normal map for playable valley floor detail */
  groundErosionNormal: THREE.CanvasTexture;
  /** Tiled subtle ground roughness map for playable valley floor detail */
  groundErosionRoughness: THREE.CanvasTexture;
  dispose: () => void;
}

// Deterministic fast hash for repeatable alpine formations across sessions
function hash2(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothNoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}

function fbm(x: number, y: number, seed: number, octaves = 5): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += smoothNoise(x * freq, y * freq, seed + i * 31) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.04;
  }
  return sum / norm;
}

function ridgedFbm(x: number, y: number, seed: number, octaves = 6): number {
  let sum = 0;
  let amp = 0.52;
  let freq = 1;
  let weight = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = smoothNoise(x * freq, y * freq, seed + i * 57);
    let signal = 1 - Math.abs(n * 2 - 1);
    signal = signal * signal * weight;
    weight = Math.max(0.15, Math.min(1, signal * 1.65));
    sum += signal * amp;
    norm += amp;
    amp *= 0.48;
    freq *= 2.12;
  }
  return sum / norm;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function makeCanvasTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  wrap: THREE.Wrapping = THREE.ClampToEdgeWrapping,
  repeat = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a tileable subtle dendritic erosion normal + roughness pair for the
 * drivable valley terrain ground plane so sunlight catches fine foothills relief.
 */
function buildTiledGroundDetail(size: number, anisotropy: number): {
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const h = new Float32Array(size * size);
  const twoPi = Math.PI * 2;
  // Tileable periodic ridged + flow pattern
  for (let y = 0; y < size; y++) {
    const v = (y / size) * twoPi;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * twoPi;
      const wx = Math.cos(u) * 1.45 + Math.sin(v * 2) * 0.35;
      const wy = Math.sin(u) * 1.45 + Math.cos(v * 2) * 0.35;
      const wz = Math.cos(v) * 1.45;
      const r1 = ridgedFbm(wx * 2.2 + wz * 1.1 + 10, wy * 2.2 - wz * 0.9 + 10, 91, 4);
      const r2 = ridgedFbm(wx * 5.2 - 4, wy * 5.2 + wz * 2.1 + 7, 137, 3);
      h[y * size + x] = r1 * 0.65 + r2 * 0.35;
    }
  }

  const normCanvas = document.createElement('canvas');
  normCanvas.width = size;
  normCanvas.height = size;
  const nCtx = normCanvas.getContext('2d')!;
  const nImg = nCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  const strength = 2.4;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (h[y * size + xp] - h[y * size + xm]) * strength;
      const dy = (h[yp * size + x] - h[ym * size + x]) * strength;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, nz);
      const idx = (y * size + x) * 4;

      nImg.data[idx] = Math.round(((-dx * invLen) * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round(((-dy * invLen) * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round(((nz * invLen) * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;

      // Subtle roughness contrast between eroded veins and flat soil/grass
      const rv = Math.round(lerp(185, 244, clamp01(0.35 + h[y * size + x] * 0.7)));
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    normal: makeCanvasTex(normCanvas, false, anisotropy, THREE.RepeatWrapping, 18),
    roughness: makeCanvasTex(roughCanvas, false, anisotropy, THREE.RepeatWrapping, 18),
  };
}

export function createLayeredTerrainPack(renderer: THREE.WebGLRenderer): LayeredTerrainPack {
  const isMobile = /Android|iPhone|iPad/i.test(navigator.userAgent) || window.innerWidth <= 500;
  const anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), isMobile ? 4 : 16);
  // 256px grid gives razor-sharp hydraulic erosion gullies and fast startup (<25ms) on all devices
  const S = 256;
  const N = S * S;

  const height = new Float32Array(N);
  const flow = new Float32Array(N);
  const wear = new Float32Array(N);
  const cavity = new Float32Array(N);

  // 1. Base Alpine Massif Heightfield (central sculpted peak fading cleanly to edges + ridged spurs)
  for (let y = 0; y < S; y++) {
    const ny = (y / (S - 1)) * 2 - 1;
    for (let x = 0; x < S; x++) {
      const nx = (x / (S - 1)) * 2 - 1;
      const dist = Math.hypot(nx * 1.05, ny * 1.05);
      const radialMask = smoothstep(1.05, 0.08, dist);

      // Domain warp for authentic Rocky Mountain thrust-fault ridges
      const warpX = (fbm(nx * 2.2 + 4.1, ny * 2.2 - 1.7, 19, 3) - 0.5) * 0.55;
      const warpY = (fbm(nx * 2.2 - 3.3, ny * 2.2 + 5.2, 43, 3) - 0.5) * 0.55;

      const primaryRidge = ridgedFbm((nx + warpX) * 2.4 + 3.2, (ny + warpY) * 2.4 + 2.8, 101, 6);
      const secondaryRidge = ridgedFbm((nx - warpY * 0.6) * 5.4 + 8.1, (ny + warpX * 0.6) * 5.4 + 1.4, 211, 5);
      const broadMass = fbm(nx * 1.6 + 6.4, ny * 1.6 + 4.9, 307, 4);

      // Combine into dramatic alpine spire with surrounding benches and valleys
      const raw = (primaryRidge * 0.62 + secondaryRidge * 0.24 + broadMass * 0.14) * radialMask;
      // Add central summit prominence
      const peakBoost = Math.exp(-((nx - 0.08) * (nx - 0.08) + (ny + 0.06) * (ny + 0.06)) * 5.2) * 0.34;
      height[y * S + x] = clamp01(Math.pow(clamp01(raw + peakBoost * radialMask), 1.18) * 1.12);
    }
  }

  // 2. Fast Particle Hydraulic Erosion Pass (carves real dendritic drainage gullies & alluvial fans)
  const dropletCount = isMobile ? 4200 : 7200;
  let rngState = 4032026;
  const nextRand = () => {
    rngState = (Math.imul(rngState, 1664525) + 1013904223) >>> 0;
    return rngState / 4294967296;
  };

  for (let d = 0; d < dropletCount; d++) {
    let px = 4 + nextRand() * (S - 9);
    let py = 4 + nextRand() * (S - 9);
    let dirX = 0;
    let dirY = 0;
    let speed = 1;
    let water = 1;
    let sediment = 0;

    for (let step = 0; step < 34; step++) {
      const ix = px | 0;
      const iy = py | 0;
      if (ix < 2 || ix >= S - 3 || iy < 2 || iy >= S - 3) break;
      const idx = iy * S + ix;
      const fx = px - ix;
      const fy = py - iy;

      const h00 = height[idx];
      const h10 = height[idx + 1];
      const h01 = height[idx + S];
      const h11 = height[idx + S + 1];

      const gx = (h10 - h00) * (1 - fy) + (h11 - h01) * fy;
      const gy = (h01 - h00) * (1 - fx) + (h11 - h10) * fx;

      dirX = dirX * 0.35 - gx * 0.65;
      dirY = dirY * 0.35 - gy * 0.65;
      const len = Math.hypot(dirX, dirY);
      if (len < 1e-5) break;
      dirX /= len;
      dirY /= len;

      const nx = px + dirX;
      const ny = py + dirY;
      const nix = nx | 0;
      const niy = ny | 0;
      if (nix < 2 || nix >= S - 3 || niy < 2 || niy >= S - 3) break;

      const curH = (h00 * (1 - fx) + h10 * fx) * (1 - fy) + (h01 * (1 - fx) + h11 * fx) * fy;
      const newH = height[niy * S + nix];
      const deltaH = newH - curH;

      const capacity = Math.max(-deltaH * speed * water * 4.2, 0.004);

      if (sediment > capacity || deltaH > 0) {
        const deposit = deltaH > 0 ? Math.min(deltaH, sediment) : (sediment - capacity) * 0.28;
        sediment -= deposit;
        height[idx] = clamp01(height[idx] + deposit * 0.45);
        flow[idx] = Math.min(1, flow[idx] + deposit * 6.5 + water * 0.055);
      } else {
        const erode = Math.min((capacity - sediment) * 0.24, -deltaH * 0.85, 0.018);
        sediment += erode;
        height[idx] = clamp01(height[idx] - erode * 0.55);
        height[idx + 1] = clamp01(height[idx + 1] - erode * 0.11);
        height[idx - 1] = clamp01(height[idx - 1] - erode * 0.11);
        height[idx + S] = clamp01(height[idx + S] - erode * 0.11);
        height[idx - S] = clamp01(height[idx - S] - erode * 0.11);
        wear[idx] = Math.min(1, wear[idx] + erode * 24);
        flow[idx] = Math.min(1, flow[idx] + water * 0.075);
      }

      speed = Math.sqrt(Math.max(0.05, speed * speed + Math.max(0, -deltaH) * 4));
      water *= 0.96;
      px = nx;
      py = ny;
    }
  }

  // Normalize & derive curvature/cavity + slope + layered PBR maps
  const snowCanvas = document.createElement('canvas');
  snowCanvas.width = S;
  snowCanvas.height = S;
  const snowCtx = snowCanvas.getContext('2d')!;
  const snowImg = snowCtx.createImageData(S, S);

  const greenCanvas = document.createElement('canvas');
  greenCanvas.width = S;
  greenCanvas.height = S;
  const greenCtx = greenCanvas.getContext('2d')!;
  const greenImg = greenCtx.createImageData(S, S);

  const normCanvas = document.createElement('canvas');
  normCanvas.width = S;
  normCanvas.height = S;
  const normCtx = normCanvas.getContext('2d')!;
  const normImg = normCtx.createImageData(S, S);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = S;
  roughCanvas.height = S;
  const roughCtx = roughCanvas.getContext('2d')!;
  const roughImg = roughCtx.createImageData(S, S);

  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = S;
  aoCanvas.height = S;
  const aoCtx = aoCanvas.getContext('2d')!;
  const aoImg = aoCtx.createImageData(S, S);

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = S;
  heightCanvas.height = S;
  const heightCtx = heightCanvas.getContext('2d')!;
  const heightImg = heightCtx.createImageData(S, S);

  const flowCanvas = document.createElement('canvas');
  flowCanvas.width = S;
  flowCanvas.height = S;
  const flowCtx = flowCanvas.getContext('2d')!;
  const flowImg = flowCtx.createImageData(S, S);

  const normalStrength = 9.5;
  for (let y = 0; y < S; y++) {
    const ym = Math.max(0, y - 1);
    const yp = Math.min(S - 1, y + 1);
    for (let x = 0; x < S; x++) {
      const xm = Math.max(0, x - 1);
      const xp = Math.min(S - 1, x + 1);
      const i = y * S + x;

      const hC = height[i];
      const hL = height[y * S + xm];
      const hR = height[y * S + xp];
      const hU = height[ym * S + x];
      const hD = height[yp * S + x];

      const dx = (hR - hL) * normalStrength;
      const dy = (hD - hU) * normalStrength;
      const slope = clamp01(Math.hypot(dx, dy) * 0.72);

      // Laplacian curvature -> cavity darkening in gullies, subtle highlight on knife ridges
      const avgNeighbor = (hL + hR + hU + hD) * 0.25;
      const lap = (hC - avgNeighbor) * 18;
      const cav = clamp01(0.76 + lap * 0.45 - flow[i] * 0.24 - slope * 0.16);
      cavity[i] = cav;

      const flowVal = clamp01(flow[i] * 1.15);
      const wearVal = clamp01(wear[i] * 1.1 + slope * 0.35);

      // Tangent-space normal RGB
      const invLen = 1 / Math.hypot(dx, dy, 1);
      const nx = -dx * invLen;
      const ny = -dy * invLen;
      const nz = invLen;

      const p = i * 4;
      normImg.data[p] = Math.round((nx * 0.5 + 0.5) * 255);
      normImg.data[p + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      normImg.data[p + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      normImg.data[p + 3] = 255;

      // Heightmap grayscale
      const hb = Math.round(hC * 255);
      heightImg.data[p] = hb;
      heightImg.data[p + 1] = hb;
      heightImg.data[p + 2] = hb;
      heightImg.data[p + 3] = 255;

      // Dendritic flow/snow-in-gully mask
      const fb = Math.round(flowVal * 255);
      flowImg.data[p] = fb;
      flowImg.data[p + 1] = fb;
      flowImg.data[p + 2] = fb;
      flowImg.data[p + 3] = 255;

      // AO / Cavity map (brighter on ridges, occluded inside gullies & crevices)
      const aob = Math.round(clamp01(0.42 + cav * 0.58) * 255);
      aoImg.data[p] = aob;
      aoImg.data[p + 1] = aob;
      aoImg.data[p + 2] = aob;
      aoImg.data[p + 3] = 255;

      // Roughness map: steep bare granite rock is slightly crisper (~0.66), snow & moss matte (~0.92)
      const rockRough = lerp(0.92, 0.64, smoothstep(0.28, 0.72, slope));
      const rb = Math.round(clamp01(rockRough - wearVal * 0.08) * 255);
      roughImg.data[p] = rb;
      roughImg.data[p + 1] = rb;
      roughImg.data[p + 2] = rb;
      roughImg.data[p + 3] = 255;

      // =========================================================================
      // LAYERED BIOME 1: SNOW-CAPPED GRANITE ALPINE PEAK (Image 1 & 2)
      // Base: dark sheared alpine granite rock -> scree strata -> crisp glacial
      // snowpack settling on low-slope benches, high peaks, AND inside gullies!
      // =========================================================================
      const strata = smoothNoise(x * 0.08, y * 0.08 + hC * 12, 419);
      let sr = lerp(66, 98, strata) * lerp(0.76, 1.08, cav);
      let sg = lerp(74, 106, strata) * lerp(0.76, 1.08, cav);
      let sb = lerp(80, 114, strata) * lerp(0.78, 1.08, cav);

      // Snow deposition weight: flat slopes + lower valley snow blanket + high ridges + gullies
      const flatSnow = smoothstep(0.58, 0.22, slope);
      const valleyBlanket = smoothstep(0.24, 0.04, hC);
      const summitCap = smoothstep(0.46, 0.78, hC) * smoothstep(0.76, 0.34, slope);
      const gullySnow = flowVal * smoothstep(0.72, 0.25, slope) * 0.85;
      const snowWeight = clamp01(Math.max(flatSnow * 0.92, valleyBlanket * 0.95, summitCap, gullySnow));

      // Cool blue-white shadow tint inside snowy gullies vs sunlit alpine snow
      const snowR = lerp(206, 240, cav);
      const snowG = lerp(218, 246, cav);
      const snowB = lerp(228, 252, cav);

      sr = lerp(sr, snowR, snowWeight);
      sg = lerp(sg, snowG, snowWeight);
      sb = lerp(sb, snowB, snowWeight);

      snowImg.data[p] = Math.round(clamp01(sr / 255) * 255);
      snowImg.data[p + 1] = Math.round(clamp01(sg / 255) * 255);
      snowImg.data[p + 2] = Math.round(clamp01(sb / 255) * 255);
      snowImg.data[p + 3] = 255;

      // =========================================================================
      // LAYERED BIOME 2: ERODED GREEN ALPINE FOOTHILLS (Image 3 & 5)
      // Base: deep slate cliff rock on steep faces -> olive alpine moss/meadow
      // on gentle ridges -> brighter lichen/alluvial turf along drainage channels!
      // =========================================================================
      // Dark rocky cliff layer
      let gr = lerp(38, 62, strata);
      let gg = lerp(46, 68, strata);
      let gb = lerp(42, 54, strata);

      // Olive-green foothills meadow layer (covers low-to-medium slopes & benches)
      const grassWeight = clamp01(smoothstep(0.62, 0.2, slope) * (1 - smoothstep(0.78, 0.96, hC) * 0.45));
      const mossTint = smoothNoise(x * 0.06, y * 0.06, 523);
      const meadowR = lerp(84, 126, mossTint);
      const meadowG = lerp(108, 148, mossTint);
      const meadowB = lerp(42, 62, mossTint);

      gr = lerp(gr, meadowR, grassWeight);
      gg = lerp(gg, meadowG, grassWeight);
      gb = lerp(gb, meadowB, grassWeight);

      // Sunlit golden-moss crest & alluvial flow sediment veins
      const flowSediment = clamp01(flowVal * 0.72);
      gr = lerp(gr, 134, flowSediment * 0.55);
      gg = lerp(gg, 150, flowSediment * 0.55);
      gb = lerp(gb, 72, flowSediment * 0.45);

      // Apply cavity/AO shading cleanly so every carved dendritic crease pops
      const aoShade = lerp(0.58, 1.12, cav);
      greenImg.data[p] = Math.round(clamp01((gr * aoShade) / 255) * 255);
      greenImg.data[p + 1] = Math.round(clamp01((gg * aoShade) / 255) * 255);
      greenImg.data[p + 2] = Math.round(clamp01((gb * aoShade) / 255) * 255);
      greenImg.data[p + 3] = 255;
    }
  }

  snowCtx.putImageData(snowImg, 0, 0);
  greenCtx.putImageData(greenImg, 0, 0);
  normCtx.putImageData(normImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);
  aoCtx.putImageData(aoImg, 0, 0);
  heightCtx.putImageData(heightImg, 0, 0);
  flowCtx.putImageData(flowImg, 0, 0);

  const snowAlpineAlbedo = makeCanvasTex(snowCanvas, true, anisotropy);
  const greenFoothillsAlbedo = makeCanvasTex(greenCanvas, true, anisotropy);
  const normalMap = makeCanvasTex(normCanvas, false, anisotropy);
  const roughnessMap = makeCanvasTex(roughCanvas, false, anisotropy);
  const aoMap = makeCanvasTex(aoCanvas, false, anisotropy);
  const heightMap = makeCanvasTex(heightCanvas, false, anisotropy);
  const flowMask = makeCanvasTex(flowCanvas, false, anisotropy);

  const groundDetail = buildTiledGroundDetail(128, anisotropy);

  return {
    heightData: height,
    flowData: flow,
    gridSize: S,
    snowAlpineAlbedo,
    greenFoothillsAlbedo,
    normalMap,
    roughnessMap,
    aoMap,
    heightMap,
    flowMask,
    groundErosionNormal: groundDetail.normal,
    groundErosionRoughness: groundDetail.roughness,
    dispose: () => {
      snowAlpineAlbedo.dispose();
      greenFoothillsAlbedo.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
      aoMap.dispose();
      heightMap.dispose();
      flowMask.dispose();
      groundDetail.normal.dispose();
      groundDetail.roughness.dispose();
    },
  };
}
