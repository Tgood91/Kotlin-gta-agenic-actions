import * as THREE from 'three';

const ASSET_PATHS = {
  brickFacade: '/src/assets/images/urban_brick_texture_1797622302769.jpg',
  tacticalTextile: '/src/assets/images/tactical_textile_weave_1797622302853.jpg',
  weatheredAsphalt: '/src/assets/images/weathered_asphalt_texture_1797622304083.jpg',
  cedarTimber: '/src/assets/images/cedar_timber_planks_1797622330920.jpg',
  alpineMeadow: '/src/assets/images/alpine_meadow_snow_1797622330619.jpg',
};

export interface ProceduralTextureSet {
  groundAlpine: THREE.Texture;
  groundUrban: THREE.Texture;
  groundPass: THREE.Texture;
  asphaltRoad: THREE.CanvasTexture;
  timberWall: THREE.Texture;
  brickFacade: THREE.Texture;
  tacticalTextile: THREE.Texture;
  waterGlacial: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  garageBay: THREE.CanvasTexture;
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
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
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
): void {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    if (postDraw) {
      postDraw(ctx, canvas.width, canvas.height);
    }
    tex.needsUpdate = true;
  };
  img.src = url;
}

function makeGroundTexture(
  baseHex: string,
  patchHexA: string,
  patchHexB: string,
  anisotropy: number,
  repeat: number,
  photoUrl?: string,
  tintAlpha = 0,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 420; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 10 + Math.random() * 44;
    ctx.fillStyle = i % 2 === 0 ? patchHexA : patchHexB;
    ctx.globalAlpha = 0.08 + Math.random() * 0.14;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 0.06;
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = i % 3 === 0 ? '#ffffff' : '#1b2420';
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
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
  // Subtle winter salt / frost edge dusting
  const edgeGradL = ctx.createLinearGradient(0, 0, 26, 0);
  edgeGradL.addColorStop(0, 'rgba(225,232,238,0.22)');
  edgeGradL.addColorStop(1, 'rgba(225,232,238,0)');
  ctx.fillStyle = edgeGradL;
  ctx.fillRect(0, 0, 26, h);

  const edgeGradR = ctx.createLinearGradient(w - 26, 0, w, 0);
  edgeGradR.addColorStop(0, 'rgba(225,232,238,0)');
  edgeGradR.addColorStop(1, 'rgba(225,232,238,0.22)');
  ctx.fillStyle = edgeGradR;
  ctx.fillRect(w - 26, 0, 26, h);

  // Outer crisp white shoulders
  ctx.fillStyle = 'rgba(240, 238, 232, 0.58)';
  ctx.fillRect(14, 0, 4, h);
  ctx.fillRect(w - 18, 0, 4, h);

  // Dashed amber Canadian centerline
  ctx.fillStyle = '#e4a43b';
  for (let y = 14; y < h; y += 64) {
    ctx.fillRect(w / 2 - 3, y, 6, 36);
  }
}

function makeAsphaltTexture(anisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#343c44';
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(12,16,20,0.14)';
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
  drawRoadMarkings(ctx, w, h);

  const tex = finalizeTexture(canvas, anisotropy, 1, 1, true);
  hydrateCanvasWithImage(canvas, tex, ASSET_PATHS.weatheredAsphalt, (c, cw, ch) => {
    c.fillStyle = 'rgba(22, 28, 34, 0.28)';
    c.fillRect(0, 0, cw, ch);
    drawRoadMarkings(c, cw, ch);
  });
  return tex;
}

function makeTimberTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#8b5a36';
  ctx.fillRect(0, 0, size, size);

  const planks = 10;
  const plankH = size / planks;
  for (let i = 0; i < planks; i++) {
    const shade = (i % 3) * 8 - 8;
    ctx.fillStyle = `rgb(${139 + shade}, ${90 + Math.floor(shade * 0.7)}, ${54 + Math.floor(shade * 0.4)})`;
    ctx.fillRect(0, i * plankH + 1, size, plankH - 2);
    ctx.fillStyle = 'rgba(35, 20, 10, 0.35)';
    ctx.fillRect(0, i * plankH, size, 2);
  }

  const tex = finalizeTexture(canvas, anisotropy, 1, 1, true);
  hydrateCanvasWithImage(canvas, tex, ASSET_PATHS.cedarTimber);
  return tex;
}

function makeBrickTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#6c6862';
  ctx.fillRect(0, 0, size, size);
  const rows = 16;
  const cols = 8;
  const bh = size / rows;
  const bw = size / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const shade = ((r * 7 + c * 13) % 24) - 12;
      ctx.fillStyle = `rgb(${148 + shade}, ${82 + Math.floor(shade * 0.5)}, ${66 + Math.floor(shade * 0.4)})`;
      ctx.fillRect(c * bw + offset + 2, r * bh + 2, bw - 4, bh - 4);
    }
  }

  const tex = finalizeTexture(canvas, anisotropy, 2, 2, true);
  hydrateCanvasWithImage(canvas, tex, ASSET_PATHS.brickFacade);
  return tex;
}

function makeTextileTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3c4650';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(255,255,255,0.09)';
  ctx.lineWidth = 1;
  for (let i = 0; i < size; i += 8) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  const tex = finalizeTexture(canvas, anisotropy, 2, 2, true);
  hydrateCanvasWithImage(canvas, tex, ASSET_PATHS.tacticalTextile);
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
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2a3238';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#e89b3c';
  ctx.lineWidth = 14;
  ctx.strokeRect(14, 14, size - 28, size - 28);

  ctx.strokeStyle = 'rgba(242, 239, 233, 0.38)';
  ctx.lineWidth = 4;
  ctx.setLineDash([14, 10]);
  ctx.strokeRect(36, 36, size - 72, size - 72);

  ctx.setLineDash([]);
  ctx.fillStyle = '#f2efe9';
  ctx.font = 'bold 34px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GARAGE', size / 2, size / 2 - 14);
  ctx.fillStyle = '#e89b3c';
  ctx.font = 'bold 18px JetBrains Mono, monospace';
  ctx.fillText('PRESS G / E', size / 2, size / 2 + 22);

  return finalizeTexture(canvas, anisotropy, 1, 1, true);
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

  const groundAlpine = makeGroundTexture('#6f8569', '#d4ddd6', '#566c55', anisotropy, 24, ASSET_PATHS.alpineMeadow, 0.14);
  const groundUrban = makeGroundTexture('#545f66', '#727e85', '#445047', anisotropy, 26, ASSET_PATHS.weatheredAsphalt, 0.45);
  const groundPass = makeGroundTexture('#98a8b2', '#dce5ec', '#67747d', anisotropy, 24, ASSET_PATHS.alpineMeadow, 0.36);
  const asphaltRoad = makeAsphaltTexture(anisotropy);
  const timberWall = makeTimberTexture(anisotropy);
  const brickFacade = makeBrickTexture(anisotropy);
  const tacticalTextile = makeTextileTexture(anisotropy);
  const waterGlacial = makeWaterTexture(anisotropy);
  const contactShadow = makeContactShadowTexture(anisotropy);
  const garageBay = makeGarageBayTexture(anisotropy);

  return {
    groundAlpine,
    groundUrban,
    groundPass,
    asphaltRoad,
    timberWall,
    brickFacade,
    tacticalTextile,
    waterGlacial,
    contactShadow,
    garageBay,
    dispose: () => {
      groundAlpine.dispose();
      groundUrban.dispose();
      groundPass.dispose();
      asphaltRoad.dispose();
      timberWall.dispose();
      brickFacade.dispose();
      tacticalTextile.dispose();
      waterGlacial.dispose();
      contactShadow.dispose();
      garageBay.dispose();
    },
  };
}
