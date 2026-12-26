import React, { useEffect, useRef } from 'react';
import { Downtown, drawCityMap, getCity } from '../game/downtown';
import { MapLandmark, RoadSegment2D } from '../game/maps';
import { HudSnapshot } from '../game/types';

const CITY_SCALE = 0.6; // pixels per metre in the pre-drawn city picture
const cityPictures = new WeakMap<Downtown, HTMLCanvasElement>();
function getCityPicture(city: Downtown): HTMLCanvasElement {
  const ready = cityPictures.get(city);
  if (ready) return ready;
  const { minX, minZ, maxX, maxZ } = city.bounds;
  const cityPicture = document.createElement('canvas');
  cityPicture.width = (maxX - minX) * CITY_SCALE;
  cityPicture.height = (maxZ - minZ) * CITY_SCALE;
  const ctx = cityPicture.getContext('2d')!;
  ctx.fillStyle = '#1b252d';
  ctx.fillRect(0, 0, cityPicture.width, cityPicture.height);
  ctx.scale(CITY_SCALE, CITY_SCALE);
  ctx.translate(-minX, -minZ);
  drawCityMap(ctx, city, CITY_SCALE, true);
  cityPictures.set(city, cityPicture);
  return cityPicture;
}

/** Street map around the player: route, vendors, targets and police. */
function drawCityMiniMap(ctx: CanvasRenderingContext2D, city: Downtown, size: number, hud: HudSnapshot, zoom: number, landmarks: MapLandmark[]): void {
  const { minX, minZ } = city.bounds;
  const scale = (size / 420) * zoom;
  const toX = (x: number) => size / 2 + (x - hud.playerX) * scale;
  const toY = (z: number) => size / 2 + (z - hud.playerZ) * scale;
  ctx.fillStyle = '#10171c';
  ctx.fillRect(0, 0, size, size);
  const picture = getCityPicture(city);
  ctx.drawImage(picture, toX(minX), toY(minZ), (picture.width / CITY_SCALE) * scale, (picture.height / CITY_SCALE) * scale);
  if (hud.route) {
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    hud.route.forEach(([x, z], i) => (i ? ctx.lineTo(toX(x), toY(z)) : ctx.moveTo(toX(x), toY(z))));
    ctx.stroke();
  }
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const lm of landmarks) if (lm.icon) ctx.fillText(lm.icon, toX(lm.x), toY(lm.z));
  for (const ent of hud.entities) {
    if (ent.kind === 'landmark') continue;
    // Far targets stay on the rim, so there is always a direction to follow
    const pin = ent.kind === 'objective' || ent.kind === 'garage';
    const x = pin ? Math.max(6, Math.min(size - 6, toX(ent.x))) : toX(ent.x);
    const y = pin ? Math.max(6, Math.min(size - 6, toY(ent.z))) : toY(ent.z);
    ctx.fillStyle = ent.kind === 'garage' ? '#5ec8f2' : ent.kind === 'objective' ? '#f5b041' : '#ff4b3a';
    ctx.strokeStyle = '#10171c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (ent.kind === 'garage') ctx.rect(x - 4, y - 4, 8, 8);
    else ctx.arc(x, y, ent.kind === 'boss' ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

interface MiniMapProps {
  hud: HudSnapshot;
  roads2D: RoadSegment2D[];
  riverBands: Array<{ z: number; halfWidth: number; bridgeXs: number[] }>;
  landmarks: MapLandmark[];
  zoom: number;
  className: string;
  onOpenMap: () => void;
}

/** The live street map, shared by the PC and mobile HUDs. Tap it for the full map. */
export const MiniMap: React.FC<MiniMapProps> = ({ hud, roads2D, riverBands, landmarks, zoom: mapZoom, className, onOpenMap }) => {
  const miniMapRef = useRef<HTMLCanvasElement | null>(null);

  // Draw crisp zoomable 2D live mini-map radar centered around player when zoomed
  useEffect(() => {
    const canvas = miniMapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const city = getCity(hud.mapId);
    const ratio = city ? 1 : 2;
    const w = canvas.width / ratio;
    const h = canvas.height / ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const baseScale = (w * 0.45) / Math.max(100, hud.worldRadius);
    const scale = baseScale * mapZoom;
    const centerX = mapZoom > 1.05 ? hud.playerX : 0;
    const centerZ = mapZoom > 1.05 ? hud.playerZ : 0;
    const toX = (wx: number) => w / 2 + (wx - centerX) * scale;
    const toY = (wz: number) => h / 2 + (wz - centerZ) * scale;

    ctx.clearRect(0, 0, w, h);
    if (city) drawCityMiniMap(ctx, city, w, hud, mapZoom, landmarks);
    else {
    ctx.fillStyle = '#141d24';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(toX(0), toY(0), hud.worldRadius * scale, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(72, 152, 184, 0.55)';
    for (const band of riverBands) {
      ctx.fillRect(0, toY(band.z - band.halfWidth), w, band.halfWidth * 2 * scale);
    }

    ctx.fillStyle = 'rgba(216, 224, 232, 0.36)';
    for (const r of roads2D) {
      ctx.save();
      ctx.translate(toX(r.x), toY(r.z));
      ctx.rotate(-r.rotY);
      ctx.fillRect((-r.w * scale) / 2, (-r.l * scale) / 2, r.w * scale, r.l * scale);
      ctx.restore();
    }

    for (const ent of hud.entities) {
      const ex = toX(ent.x);
      const ey = toY(ent.z);
      if (ent.kind === 'garage') {
        ctx.fillStyle = '#5ec8f2';
        ctx.fillRect(ex - 3, ey - 3, 6, 6);
      } else if (ent.kind === 'objective') {
        ctx.fillStyle = '#f5b041';
        ctx.beginPath();
        ctx.arc(ex, ey, 3.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (ent.kind === 'enemy' || ent.kind === 'boss') {
        ctx.fillStyle = ent.kind === 'boss' ? '#ff3b30' : '#ef6c57';
        ctx.beginPath();
        ctx.arc(ex, ey, ent.kind === 'boss' ? 4.8 : 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    }

    const px = city ? w / 2 : toX(hud.playerX);
    const py = city ? h / 2 : toY(hud.playerZ);
    ctx.save();
    ctx.translate(px, py);
    if (city) ctx.scale(1.4, 1.4);
    ctx.rotate(-hud.playerHeading);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -5.5);
    ctx.lineTo(3.8, 4.5);
    ctx.lineTo(0, 2);
    ctx.lineTo(-3.8, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }, [hud, roads2D, riverBands, landmarks, mapZoom]);

  return (
    <canvas ref={miniMapRef} width={212} height={212} onClick={onOpenMap} className={className} title="Tap to open World Atlas (M)" />
  );
};
