import * as THREE from 'three';
import { createLayeredTerrainPack, LayeredTerrainPack } from './terrainLayers';

export const TEXTURE_ASSET_PATHS = {
  brickFacade: '/src/assets/images/urban_brick_texture_1797622302769.jpg',
  tacticalTextile: '/src/assets/images/tactical_textile_weave_1797622302853.jpg',
  weatheredAsphalt: '/src/assets/images/weathered_asphalt_texture_1797622304083.jpg',
  cedarTimber: '/src/assets/images/cedar_timber_planks_1797622330920.jpg',
  alpineMeadow: '/src/assets/images/alpine_meadow_snow_1797622330619.jpg',
  concreteSidewalk: '/src/assets/images/concrete_sidewalk_pavers_1797624514558.jpg',
  brushedSteel: '/src/assets/images/brushed_steel_cladding_1797624515998.jpg',
  darkDenim: '/src/assets/images/dark_denim_textile_1797624514311.jpg',
  carbonFiber: '/src/assets/images/carbon_fiber_weave_1797624513966.jpg',
  slateRoof: '/src/assets/images/slate_roof_shingles_1797624516708.jpg',
  stitchedLeather: '/src/assets/images/stitched_leather_textile_1797624517302.jpg',
};

export interface ProceduralTextureSet {
  groundAlpine: THREE.Texture;
  groundUrban: THREE.Texture;
  groundPass: THREE.Texture;
  asphaltRoad: THREE.CanvasTexture;
  timberWall: THREE.Texture;
  brickFacade: THREE.Texture;
  brickBump: THREE.Texture;
  tacticalTextile: THREE.Texture;
  concreteSidewalk: THREE.Texture;
  concreteBump: THREE.Texture;
  brushedSteel: THREE.Texture;
  brushedSteelBump: THREE.Texture;
  darkDenim: THREE.Texture;
  carbonFiber: THREE.Texture;
  carbonFiberBump: THREE.Texture;
  slateRoof: THREE.Texture;
  slateRoofBump: THREE.Texture;
  stitchedLeather: THREE.Texture;
  waterGlacial: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  garageBay: THREE.CanvasTexture;
  terrainLayers: LayeredTerrainPack;
  resolutionLabel: string;
  dispose: () => void;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a linear grayscale height/bump map directly from an albedo canvas
 * so sunlight & specular highlights catch bricks, seams, weave fibers, and grain.
 */
function syncBumpFromAlbedo(
  srcCanvas: HTMLCanvasElement,
  bumpCanvas: HTMLCanvasElement,
  bumpTex: THREE.CanvasTexture,
  contrast = 1.6,
): void {
  const w = bumpCanvas.width;
  const h = bumpCanvas.height;
  const bctx = bumpCanvas.getContext('2d');
  if (!bctx) return;

  bctx.drawImage(srcCanvas, 0, 0, w, h);
  const imgData = bctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const luma = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
    const boosted = Math.max(0, Math.min(255, (luma - 128) * contrast + 128));
    d[i] = boosted;
    d[i + 1] = boosted;
    d[i + 2] = boosted;
  }
  bctx.putImageData(imgData, 0, 0);
  bumpTex.needsUpdate = true;
}

/**
 * Loads a high-resolution seamless PBR photo texture from /src/assets/images/
 * while seamlessly painting over a procedural canvas fallback so frame 1 is
 * immediately textured with zero black frames or pop-in glitches.
 */
function hydrateCanvasWithImage(
  canvas: HTMLCanvasElement,
  tex: THREE.CanvasTexture,
  url: string,
  postDraw?: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  onReady?: () => void,
): void {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    if (postDraw) {
      postDraw(ctx, canvas.width, canvas.height);
    }
    tex.needsUpdate = true;
    if (onReady) onReady();
  };
  img.src = url;
}

function makeSurfaceWithBump(
  baseHex: string,
  fallbackDraw: (ctx: CanvasRenderingContext2D, size: number) => void,
  photoUrl: string,
  anisotropy: number,
  targetSize: number,
  repeatX: number,
  repeatY: number,
  bumpContrast = 1.65,
): { albedo: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, targetSize, targetSize);
  fallbackDraw(ctx, targetSize);

  const bumpSize = Math.min(512, targetSize);
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = bumpSize;
  bumpCanvas.height = bumpSize;

  const albedo = finalizeTexture(canvas, anisotropy, repeatX, repeatY, true);
  const bump = finalizeTexture(bumpCanvas, anisotropy, repeatX, repeatY, false);
  syncBumpFromAlbedo(canvas, bumpCanvas, bump, bumpContrast);

  hydrateCanvasWithImage(canvas, albedo, photoUrl, undefined, () => {
    syncBumpFromAlbedo(canvas, bumpCanvas, bump, bumpContrast);
  });

  return { albedo, bump };
}

function makeGroundTexture(
  baseHex: string,
  patchHexA: string,
  patchHexB: string,
  anisotropy: number,
  targetSize: number,
  repeat: number,
  photoUrl?: string,
  tintAlpha = 0,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, targetSize, targetSize);

  for (let i = 0; i < 420; i++) {
    const x = Math.random() * targetSize;
    const y = Math.random() * targetSize;
    const r = (10 + Math.random() * 44) * (targetSize / 512);
    ctx.fillStyle = i % 2 === 0 ? patchHexA : patchHexB;
    ctx.globalAlpha = 0.08 + Math.random() * 0.14;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 0.06;
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = i % 3 === 0 ? '#ffffff' : '#1b2420';
    ctx.fillRect(Math.random() * targetSize, Math.random() * targetSize, 2, 2);
  }
  ctx.globalAlpha = 1;

  const tex = finalizeTexture(canvas, anisotropy, repeat, repeat, true);

  if (photoUrl) {
    hydrateCanvasWithImage(canvas, tex, photoUrl, (c, w, h) => {
      if (tintAlpha > 0) {
        c.fillStyle = baseHex;
        c.globalAlpha = tintAlpha;
        c.fillRect(0, 0, w, h);
        c.globalAlpha = 1;
      }
    });
  }

  return tex;
}

function drawRoadMarkings(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const scale = w / 512;
  // Subtle winter salt / frost edge dusting
  const edgeW = Math.round(26 * scale);
  ctx.fillStyle = 'rgba(225,232,238,0.14)';
  ctx.fillRect(0, 0, edgeW, h);
  ctx.fillRect(w - edgeW, 0, edgeW, h);

  // Outer crisp white shoulders
  ctx.fillStyle = 'rgba(240, 238, 232, 0.64)';
  ctx.fillRect(Math.round(14 * scale), 0, Math.max(2, Math.round(4 * scale)), h);
  ctx.fillRect(w - Math.round(18 * scale), 0, Math.max(2, Math.round(4 * scale)), h);

  // Dashed amber Canadian centerline
  ctx.fillStyle = '#e4a43b';
  const step = Math.round(64 * scale);
  const dash = Math.round(36 * scale);
  const lw = Math.max(3, Math.round(6 * scale));
  for (let y = Math.round(14 * scale); y < h; y += step) {
    ctx.fillRect(w / 2 - lw / 2, y, lw, dash);
  }
}

function makeAsphaltTexture(anisotropy: number, targetSize: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#343c44';
  ctx.fillRect(0, 0, targetSize, targetSize);

  for (let i = 0; i < 3600; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(12,16,20,0.14)';
    ctx.fillRect(Math.random() * targetSize, Math.random() * targetSize, 2, 2);
  }
  drawRoadMarkings(ctx, targetSize, targetSize);

  const tex = finalizeTexture(canvas, anisotropy, 1, 1, true);
  hydrateCanvasWithImage(canvas, tex, TEXTURE_ASSET_PATHS.weatheredAsphalt, (c, cw, ch) => {
    c.fillStyle = 'rgba(22, 28, 34, 0.28)';
    c.fillRect(0, 0, cw, ch);
    drawRoadMarkings(c, cw, ch);
  });
  return tex;
}

function makeWaterTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3a8499';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 210, 224, 0.16)' : 'rgba(26, 72, 90, 0.18)';
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillRect(x, y, 22 + Math.random() * 48, 3 + Math.random() * 4);
  }

  return finalizeTexture(canvas, anisotropy, 6, 2, true);
}

function makeContactShadowTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(10, 16, 20, 0.62)');
  grad.addColorStop(0.55, 'rgba(10, 16, 20, 0.32)');
  grad.addColorStop(1, 'rgba(10, 16, 20, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = anisotropy;
  return tex;
}

function makeGarageBayTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2a3238';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#e89b3c';
  ctx.lineWidth = 22;
  ctx.strokeRect(24, 24, size - 48, size - 48);

  ctx.strokeStyle = 'rgba(242, 239, 233, 0.38)';
  ctx.lineWidth = 8;
  ctx.setLineDash([28, 18]);
  ctx.strokeRect(68, 68, size - 136, size - 136);

  ctx.setLineDash([]);
  ctx.fillStyle = '#f2efe9';
  ctx.font = 'bold 68px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GARAGE', size / 2, size / 2 - 28);
  ctx.fillStyle = '#e89b3c';
  ctx.font = 'bold 34px JetBrains Mono, monospace';
  ctx.fillText('PRESS G / E', size / 2, size / 2 + 44);

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const maxTex = renderer.capabilities.maxTextureSize || 2048;
  const isMobile = /Android|iPhone|iPad/i.test(navigator.userAgent) || window.innerWidth <= 500;
  // Cap at 2048px on capable desktop GPUs for razor-sharp upscaled canvas composites over 1024px photo scans,
  // downscaled cleanly to 1024px on mobile so WebGL VRAM stays fast and stable.
  const targetSize = !isMobile && maxTex >= 4096 ? 1024 : 512;
  const anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), isMobile ? 4 : 16);

  const groundAlpine = makeGroundTexture('#6f8569', '#d4ddd6', '#566c55', anisotropy, targetSize, 24, TEXTURE_ASSET_PATHS.alpineMeadow, 0.14);
  const groundUrban = makeGroundTexture('#545f66', '#727e85', '#445047', anisotropy, targetSize, 26, TEXTURE_ASSET_PATHS.weatheredAsphalt, 0.45);
  const groundPass = makeGroundTexture('#98a8b2', '#dce5ec', '#67747d', anisotropy, targetSize, 24, TEXTURE_ASSET_PATHS.alpineMeadow, 0.36);
  const asphaltRoad = makeAsphaltTexture(anisotropy, targetSize);

  const timber = makeSurfaceWithBump(
    '#8b5a36',
    (c, s) => {
      const planks = 10;
      const ph = s / planks;
      for (let i = 0; i < planks; i++) {
        c.fillStyle = i % 2 === 0 ? '#8c5d3a' : '#7c4e2e';
        c.fillRect(0, i * ph + 2, s, ph - 3);
      }
    },
    TEXTURE_ASSET_PATHS.cedarTimber,
    anisotropy,
    targetSize,
    1,
    1,
    1.5,
  );

  const brick = makeSurfaceWithBump(
    '#6c6862',
    (c, s) => {
      const rows = 16;
      const cols = 8;
      const bh = s / rows;
      const bw = s / cols;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (bw * 0.5);
        for (let col = -1; col <= cols; col++) {
          c.fillStyle = (r + col) % 2 === 0 ? '#965444' : '#82463a';
          c.fillRect(col * bw + off + 2, r * bh + 2, bw - 4, bh - 4);
        }
      }
    },
    TEXTURE_ASSET_PATHS.brickFacade,
    anisotropy,
    targetSize,
    2,
    2,
    1.85,
  );

  const concrete = makeSurfaceWithBump(
    '#8a8d8e',
    (c, s) => {
      c.strokeStyle = 'rgba(40,42,44,0.35)';
      c.lineWidth = 3;
      const step = s / 4;
      for (let i = 0; i <= s; i += step) {
        c.strokeRect(i, 0, step, s);
        c.strokeRect(0, i, s, step);
      }
    },
    TEXTURE_ASSET_PATHS.concreteSidewalk,
    anisotropy,
    targetSize,
    2,
    2,
    1.7,
  );

  const steel = makeSurfaceWithBump(
    '#8a9196',
    (c, s) => {
      const cols = 8;
      const pw = s / cols;
      for (let i = 0; i < cols; i++) {
        c.fillStyle = i % 2 === 0 ? '#9199a0' : '#828a91';
        c.fillRect(i * pw, 0, pw - 2, s);
      }
    },
    TEXTURE_ASSET_PATHS.brushedSteel,
    anisotropy,
    targetSize,
    2,
    2,
    1.6,
  );

  const carbon = makeSurfaceWithBump(
    '#1f2428',
    (c, s) => {
      const step = Math.max(8, s / 32);
      for (let y = 0; y < s; y += step) {
        for (let x = 0; x < s; x += step) {
          c.fillStyle = ((x / step + y / step) % 2 === 0) ? '#2f353b' : '#1b2025';
          c.fillRect(x, y, step, step);
        }
      }
    },
    TEXTURE_ASSET_PATHS.carbonFiber,
    anisotropy,
    targetSize,
    3,
    3,
    1.8,
  );

  const slate = makeSurfaceWithBump(
    '#34393e',
    (c, s) => {
      const rows = 12;
      const rh = s / rows;
      for (let r = 0; r < rows; r++) {
        c.fillStyle = r % 2 === 0 ? '#3a4046' : '#2e343a';
        c.fillRect(0, r * rh, s, rh - 2);
      }
    },
    TEXTURE_ASSET_PATHS.slateRoof,
    anisotropy,
    targetSize,
    3,
    3,
    1.9,
  );

  const tacticalTextile = makeSurfaceWithBump(
    '#3c4650',
    (c, s) => {
      c.strokeStyle = 'rgba(255,255,255,0.08)';
      c.lineWidth = 1;
      for (let i = 0; i < s; i += 8) {
        c.beginPath(); c.moveTo(i, 0); c.lineTo(i, s); c.stroke();
        c.beginPath(); c.moveTo(0, i); c.lineTo(s, i); c.stroke();
      }
    },
    TEXTURE_ASSET_PATHS.tacticalTextile,
    anisotropy,
    Math.min(512, targetSize),
    2,
    2,
    1.4,
  ).albedo;

  const darkDenim = makeSurfaceWithBump(
    '#273b52',
    (c, s) => {
      c.strokeStyle = 'rgba(210,220,235,0.12)';
      for (let i = -s; i < s * 2; i += 10) {
        c.beginPath(); c.moveTo(i, 0); c.lineTo(i + s, s); c.stroke();
      }
    },
    TEXTURE_ASSET_PATHS.darkDenim,
    anisotropy,
    Math.min(512, targetSize),
    2,
    2,
    1.4,
  ).albedo;

  const stitchedLeather = makeSurfaceWithBump(
    '#282726',
    (c, s) => {
      c.fillStyle = '#33312f';
      c.fillRect(0, 0, s, s);
    },
    TEXTURE_ASSET_PATHS.stitchedLeather,
    anisotropy,
    Math.min(512, targetSize),
    2,
    2,
    1.5,
  ).albedo;

  const waterGlacial = makeWaterTexture(anisotropy);
  const contactShadow = makeContactShadowTexture(anisotropy);
  const garageBay = makeGarageBayTexture(anisotropy);
  const terrainLayers = createLayeredTerrainPack(renderer);

  return {
    groundAlpine,
    groundUrban,
    groundPass,
    asphaltRoad,
    timberWall: timber.albedo,
    brickFacade: brick.albedo,
    brickBump: brick.bump,
    tacticalTextile,
    concreteSidewalk: concrete.albedo,
    concreteBump: concrete.bump,
    brushedSteel: steel.albedo,
    brushedSteelBump: steel.bump,
    darkDenim,
    carbonFiber: carbon.albedo,
    carbonFiberBump: carbon.bump,
    slateRoof: slate.albedo,
    slateRoofBump: slate.bump,
    stitchedLeather,
    waterGlacial,
    contactShadow,
    garageBay,
    terrainLayers,
    resolutionLabel: `11 PBR Scans + 7 Layered Terrain Maps · ${targetSize}px (${anisotropy}x Aniso)`,
    dispose: () => {
      groundAlpine.dispose();
      groundUrban.dispose();
      groundPass.dispose();
      asphaltRoad.dispose();
      timber.albedo.dispose();
      timber.bump.dispose();
      brick.albedo.dispose();
      brick.bump.dispose();
      tacticalTextile.dispose();
      concrete.albedo.dispose();
      concrete.bump.dispose();
      steel.albedo.dispose();
      steel.bump.dispose();
      darkDenim.dispose();
      carbon.albedo.dispose();
      carbon.bump.dispose();
      slate.albedo.dispose();
      slate.bump.dispose();
      stitchedLeather.dispose();
      waterGlacial.dispose();
      contactShadow.dispose();
      garageBay.dispose();
      terrainLayers.dispose();
    },
  };
}
