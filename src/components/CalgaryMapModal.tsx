import React, { useEffect, useRef, useState } from 'react';
import {
  Compass,
  Globe2,
  MapPin,
  Navigation,
  Radar,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CALGARY_MAPS, getMapInfo } from '../game/catalog';
import { MapLandmark, RoadSegment2D } from '../game/maps';
import { HudSnapshot, MapId } from '../game/types';

interface SectorGeoAnchor {
  id: MapId;
  label: string;
  regionTag: string;
  coordsLabel: string;
  // Normalized continental atlas coordinates (0..1)
  nx: number;
  ny: number;
  pinColor: string;
  terrainStyle: 'alpine' | 'urban' | 'lakefront' | 'metro_south' | 'island';
}

const SECTOR_GEO_ANCHORS: Record<MapId, SectorGeoAnchor> = {
  bow_valley: {
    id: 'bow_valley',
    label: 'Bow Valley Foothills',
    regionTag: 'Canmore / Rockies, AB',
    coordsLabel: '51.0884° N, 115.3479° W',
    nx: 0.23,
    ny: 0.30,
    pinColor: '#e89b3c',
    terrainStyle: 'alpine',
  },
  kananaskis_pass: {
    id: 'kananaskis_pass',
    label: 'Kananaskis Pass',
    regionTag: 'Hwy 40 Summit, AB',
    coordsLabel: '50.9165° N, 115.1408° W',
    nx: 0.25,
    ny: 0.38,
    pinColor: '#66c28b',
    terrainStyle: 'alpine',
  },
  downtown_calgary: {
    id: 'downtown_calgary',
    label: 'Downtown Calgary',
    regionTag: 'Bow River Core, AB',
    coordsLabel: '51.0443° N, 114.0631° W',
    nx: 0.33,
    ny: 0.33,
    pinColor: '#5ec8f2',
    terrainStyle: 'urban',
  },
  chicago_312: {
    id: 'chicago_312',
    label: 'Chicago 312 Loop',
    regionTag: 'Lake Michigan West, IL',
    coordsLabel: '41.8789° N, 87.6359° W',
    nx: 0.67,
    ny: 0.50,
    pinColor: '#7eb3e8',
    terrainStyle: 'lakefront',
  },
  island_312_1017: {
    id: 'island_312_1017',
    label: '312 ↔ 1017 Island',
    regionTag: 'Harbor Bridge & Mt. Fuugee',
    coordsLabel: '41.8917° N, 87.6086° W',
    nx: 0.77,
    ny: 0.54,
    pinColor: '#d48cff',
    terrainStyle: 'island',
  },
  atlanta_1017: {
    id: 'atlanta_1017',
    label: 'Atlanta 1017 Core',
    regionTag: 'Peachtree & I-285, GA',
    coordsLabel: '33.7490° N, 84.3880° W',
    nx: 0.72,
    ny: 0.74,
    pinColor: '#f08b54',
    terrainStyle: 'metro_south',
  },
};

const ATLAS_ROUTES: Array<[MapId, MapId]> = [
  ['bow_valley', 'kananaskis_pass'],
  ['bow_valley', 'downtown_calgary'],
  ['downtown_calgary', 'chicago_312'],
  ['chicago_312', 'island_312_1017'],
  ['chicago_312', 'atlanta_1017'],
  ['island_312_1017', 'atlanta_1017'],
];

interface CalgaryMapModalProps {
  hud: HudSnapshot;
  roads2D: RoadSegment2D[];
  riverBands: Array<{ z: number; halfWidth: number; bridgeXs: number[] }>;
  landmarks: MapLandmark[];
  onSwitchMap: (mapId: MapId) => void;
  onClose: () => void;
}

type MapViewMode = 'atlas' | 'radar';
type AtlasStyleLayer = 'satellite' | 'topo' | 'streets' | 'night';

export const CalgaryMapModal: React.FC<CalgaryMapModalProps> = ({
  hud,
  roads2D,
  riverBands,
  landmarks,
  onSwitchMap,
  onClose,
}) => {
  const atlasCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const radarCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [viewMode, setViewMode] = useState<MapViewMode>('atlas');
  const [atlasLayer, setAtlasLayer] = useState<AtlasStyleLayer>('satellite');
  const [focusedSector, setFocusedSector] = useState<MapId>(hud.mapId);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const activeMap = getMapInfo(hud.mapId);
  const focusedGeo = SECTOR_GEO_ANCHORS[focusedSector] ?? SECTOR_GEO_ANCHORS.bow_valley;

  useEffect(() => {
    setFocusedSector(hud.mapId);
  }, [hud.mapId]);

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  // Draw standalone interactive Satellite/Topo World Atlas (zero external API keys)
  useEffect(() => {
    if (viewMode !== 'atlas') return;
    const canvas = atlasCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Base ocean / background color by layer style
    const bgColors: Record<AtlasStyleLayer, string> = {
      satellite: '#122634',
      topo: '#1a2722',
      streets: '#1a2026',
      night: '#0a1016',
    };
    ctx.fillStyle = bgColors[atlasLayer];
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w / 2 + pan.x, h / 2 + pan.y);
    ctx.scale(zoom, zoom);
    ctx.translate(-w / 2, -h / 2);

    // Subtle landmass silhouette & terrain relief bands
    const landGrad = ctx.createLinearGradient(0, 0, w, h);
    if (atlasLayer === 'satellite') {
      landGrad.addColorStop(0, '#35493b');
      landGrad.addColorStop(0.35, '#2b3e33');
      landGrad.addColorStop(0.7, '#324839');
      landGrad.addColorStop(1, '#2a3d31');
    } else if (atlasLayer === 'topo') {
      landGrad.addColorStop(0, '#3f5140');
      landGrad.addColorStop(0.5, '#334636');
      landGrad.addColorStop(1, '#2d3c30');
    } else if (atlasLayer === 'streets') {
      landGrad.addColorStop(0, '#252e37');
      landGrad.addColorStop(1, '#1f2830');
    } else {
      landGrad.addColorStop(0, '#121a22');
      landGrad.addColorStop(1, '#0e151c');
    }

    ctx.fillStyle = landGrad;
    ctx.beginPath();
    ctx.moveTo(w * 0.05, h * 0.10);
    ctx.lineTo(w * 0.62, h * 0.12);
    ctx.quadraticCurveTo(w * 0.72, h * 0.28, w * 0.68, h * 0.44);
    ctx.quadraticCurveTo(w * 0.84, h * 0.48, w * 0.88, h * 0.66);
    ctx.lineTo(w * 0.84, h * 0.90);
    ctx.lineTo(w * 0.10, h * 0.88);
    ctx.quadraticCurveTo(w * 0.04, h * 0.50, w * 0.05, h * 0.10);
    ctx.closePath();
    ctx.fill();

    // Lake Michigan / Great Lakes & coastal harbor basin on east side
    ctx.fillStyle = atlasLayer === 'night' ? '#0b2235' : '#1b4e6e';
    ctx.beginPath();
    ctx.ellipse(w * 0.76, h * 0.44, w * 0.085, h * 0.15, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // 312 <-> 1017 Island landmass inside the harbor
    ctx.fillStyle = atlasLayer === 'streets' ? '#323e4a' : '#405644';
    ctx.beginPath();
    ctx.ellipse(w * 0.77, h * 0.54, w * 0.045, h * 0.032, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 140, 255, 0.5)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Rocky Mountain Foothills snow-capped contour ridges (West — Bow Valley / Kananaskis)
    for (let i = 0; i < 6; i++) {
      ctx.strokeStyle =
        atlasLayer === 'topo'
          ? 'rgba(215, 232, 200, 0.22)'
          : atlasLayer === 'night'
            ? 'rgba(124, 198, 232, 0.14)'
            : 'rgba(236, 244, 248, 0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(w * 0.21, h * 0.34, w * (0.04 + i * 0.024), h * (0.07 + i * 0.034), -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Bow River & Chicago River channels
    ctx.strokeStyle = atlasLayer === 'night' ? '#2c7ba8' : '#4898b8';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(w * 0.16, h * 0.25);
    ctx.quadraticCurveTo(w * 0.26, h * 0.31, w * 0.38, h * 0.35);
    ctx.stroke();

    // Street grid overlays for urban zones when in streets/satellite mode
    if (atlasLayer === 'streets' || atlasLayer === 'satellite') {
      ctx.strokeStyle = atlasLayer === 'streets' ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 0.8;
      const urbanCenters: Array<[number, number]> = [
        [w * 0.33, h * 0.33],
        [w * 0.67, h * 0.50],
        [w * 0.72, h * 0.74],
      ];
      for (const [cx, cy] of urbanCenters) {
        for (let d = -24; d <= 24; d += 8) {
          ctx.beginPath();
          ctx.moveTo(cx - 24, cy + d);
          ctx.lineTo(cx + 24, cy + d);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(cx + d, cy - 24);
          ctx.lineTo(cx + d, cy + 24);
          ctx.stroke();
        }
      }
    }

    // Lat/Lng graticule lines
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += w / 6) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += h / 5) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Fast-travel corridor lines connecting the 6 playable sectors
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = atlasLayer === 'night' ? 'rgba(232, 155, 60, 0.55)' : 'rgba(240, 178, 84, 0.45)';
    ctx.lineWidth = 1.6;
    for (const [fromId, toId] of ATLAS_ROUTES) {
      const a = SECTOR_GEO_ANCHORS[fromId];
      const b = SECTOR_GEO_ANCHORS[toId];
      ctx.beginPath();
      ctx.moveTo(a.nx * w, a.ny * h);
      ctx.lineTo(b.nx * w, b.ny * h);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Draw clickable Sector Pins
    ctx.textAlign = 'center';
    for (const anchor of Object.values(SECTOR_GEO_ANCHORS)) {
      const px = anchor.nx * w;
      const py = anchor.ny * h;
      const isSelected = anchor.id === focusedSector;
      const isCurrent = anchor.id === hud.mapId;

      // Outer ring for selected/current
      if (isSelected || isCurrent) {
        ctx.strokeStyle = isSelected ? '#f5b041' : '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, isSelected ? 12 : 9.5, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Pin marker body
      ctx.fillStyle = isSelected ? '#e89b3c' : anchor.pinColor;
      ctx.beginPath();
      ctx.arc(px, py, isSelected ? 7.2 : 5.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#10161c';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Label plate
      ctx.font = isSelected ? '700 11px "Plus Jakarta Sans", sans-serif' : '600 10px "Plus Jakarta Sans", sans-serif';
      const textW = ctx.measureText(anchor.label).width;
      ctx.fillStyle = 'rgba(13, 19, 25, 0.86)';
      ctx.fillRect(px - textW / 2 - 5, py - 24, textW + 10, 15);
      ctx.fillStyle = isSelected ? '#f6f3ed' : '#d2dde5';
      ctx.fillText(anchor.label, px, py - 13);
    }

    ctx.restore();
  }, [viewMode, atlasLayer, focusedSector, hud.mapId, zoom, pan]);

  // Draw live in-game 3D Sector Tactical Radar
  useEffect(() => {
    if (viewMode !== 'radar') return;
    const canvas = radarCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const scale = (Math.min(w, h) * 0.44) / Math.max(100, hud.worldRadius);
    const toX = (wx: number) => w / 2 + wx * scale;
    const toY = (wz: number) => h / 2 + wz * scale;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#151f27';
    ctx.fillRect(0, 0, w, h);

    // Subtle topographic grid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (let x = 32; x < w; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 32; y < h; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Playable perimeter ring
    ctx.strokeStyle = 'rgba(232, 155, 60, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, hud.worldRadius * scale, 0, Math.PI * 2);
    ctx.stroke();

    // River / Lake water features
    ctx.fillStyle = 'rgba(72, 152, 184, 0.46)';
    for (const band of riverBands) {
      ctx.fillRect(0, toY(band.z - band.halfWidth), w, band.halfWidth * 2 * scale);
    }
    if (hud.mapId === 'chicago_312') {
      ctx.fillRect(toX(95), 0, w - toX(95), h);
    }

    // Roadways
    ctx.fillStyle = hud.mapId === 'atlanta_1017' ? 'rgba(222, 118, 51, 0.62)' : 'rgba(214, 224, 232, 0.42)';
    for (const r of roads2D) {
      ctx.save();
      ctx.translate(toX(r.x), toY(r.z));
      ctx.rotate(-r.rotY);
      ctx.fillRect((-r.w * scale) / 2, (-r.l * scale) / 2, r.w * scale, r.l * scale);
      ctx.restore();
    }

    // Named landmarks
    ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    for (const lm of landmarks) {
      const lx = toX(lm.x);
      const ly = toY(lm.z);
      ctx.fillStyle = '#5ec8f2';
      ctx.beginPath();
      ctx.arc(lx, ly, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e7edf2';
      ctx.fillText(lm.label, lx, ly - 7);
    }

    // Active Objectives & Hostiles
    for (const ent of hud.entities) {
      const ex = toX(ent.x);
      const ey = toY(ent.z);
      if (ent.kind === 'objective') {
        ctx.fillStyle = '#f5b041';
        ctx.beginPath();
        ctx.arc(ex, ey, 5.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (ent.kind === 'enemy' || ent.kind === 'boss') {
        ctx.fillStyle = ent.kind === 'boss' ? '#ff3b30' : '#ef6c57';
        ctx.beginPath();
        ctx.arc(ex, ey, ent.kind === 'boss' ? 6.5 : 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Player Chevron
    const px = toX(hud.playerX);
    const py = toY(hud.playerZ);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-hud.playerHeading);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5.5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5.5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }, [hud, roads2D, riverBands, landmarks, viewMode]);

  const handleAtlasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = atlasCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((e.clientY - rect.top) / rect.height) * canvas.height;
    // Invert pan + zoom
    const wx = (cx - canvas.width / 2 - pan.x) / zoom + canvas.width / 2;
    const wy = (cy - canvas.height / 2 - pan.y) / zoom + canvas.height / 2;

    let closest: SectorGeoAnchor | null = null;
    let bestDist = 28 / zoom;
    for (const anchor of Object.values(SECTOR_GEO_ANCHORS)) {
      const dist = Math.hypot(anchor.nx * canvas.width - wx, anchor.ny * canvas.height - wy);
      if (dist < bestDist) {
        bestDist = dist;
        closest = anchor;
      }
    }
    if (closest) {
      setFocusedSector(closest.id);
    }
  };

  const handleAtlasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handleAtlasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setPan({
      x: Math.max(-180, Math.min(180, dragRef.current.origX + dx)),
      y: Math.max(-150, Math.min(150, dragRef.current.origY + dy)),
    });
  };

  const handleAtlasMouseUp = () => {
    dragRef.current.active = false;
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 md:p-6"
      style={{ backgroundColor: 'rgba(8, 12, 16, 0.78)' }}
    >
      <div
        className="w-full max-w-6xl max-h-[90vh] rounded-xl border border-white/14 flex flex-col overflow-hidden"
        style={{ backgroundColor: '#131a20' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <Compass className="w-5 h-5 text-[#7cc6e8]" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#f6f3ed]">
                Standalone World Atlas &amp; Fast Travel
              </h2>
              <p className="text-xs text-[#9ab0be] mt-0.5">
                6 Playable 3D Sectors · 100% Offline Cartographic Atlas &amp; Live Tactical Radar (No API Keys)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center p-1 rounded-lg bg-[#0d1318] border border-white/10">
              <button
                type="button"
                onClick={() => setViewMode('atlas')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewMode === 'atlas'
                    ? 'bg-[#e89b3c] text-[#11171c]'
                    : 'text-[#a8bac6] hover:text-white'
                }`}
              >
                <Globe2 className="w-3.5 h-3.5" />
                <span>World Atlas</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('radar')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewMode === 'radar'
                    ? 'bg-[#e89b3c] text-[#11171c]'
                    : 'text-[#a8bac6] hover:text-white'
                }`}
              >
                <Radar className="w-3.5 h-3.5" />
                <span>Tactical 3D Radar</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-white/8 hover:bg-white/14 text-[#c7d3dc] hover:text-white transition-colors cursor-pointer"
              aria-label="Close Map"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto alpine-scroll p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Standalone Interactive Atlas or Live 3D Sector Radar */}
          <div className="lg:col-span-6 flex flex-col gap-3">
            {viewMode === 'atlas' ? (
              <div className="p-3 rounded-xl border border-white/10 bg-[#0e151b] flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-xs text-[#d4e0e8]">
                    <strong className="text-[#f6f3ed]">{focusedGeo.label}</strong>
                    <span className="text-[#8ea2b0] ml-2 font-mono-num text-[11px]">
                      {focusedGeo.coordsLabel}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    {(['satellite', 'topo', 'streets', 'night'] as AtlasStyleLayer[]).map((layer) => (
                      <button
                        key={layer}
                        type="button"
                        onClick={() => setAtlasLayer(layer)}
                        className={`px-2.5 py-1 rounded text-[11px] font-medium capitalize transition-colors cursor-pointer ${
                          atlasLayer === layer
                            ? 'bg-white/20 text-white'
                            : 'bg-white/5 text-[#9eb1be] hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {layer}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="relative h-[360px] w-full rounded-lg overflow-hidden border border-white/10 bg-[#122634]">
                  <canvas
                    ref={atlasCanvasRef}
                    width={560}
                    height={360}
                    onClick={handleAtlasClick}
                    onMouseDown={handleAtlasMouseDown}
                    onMouseMove={handleAtlasMouseMove}
                    onMouseUp={handleAtlasMouseUp}
                    onMouseLeave={handleAtlasMouseUp}
                    className="w-full h-full block cursor-grab active:cursor-grabbing"
                  />

                  {/* Standalone Zoom & Reset Controls */}
                  <div className="absolute right-2.5 bottom-2.5 flex flex-col gap-1">
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.25).toFixed(2))))}
                      title="Zoom In"
                      className="p-1.5 rounded bg-[#10171d]/90 hover:bg-[#1c2832] border border-white/15 text-[#dbe4eb] cursor-pointer"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.25).toFixed(2))))}
                      title="Zoom Out"
                      className="p-1.5 rounded bg-[#10171d]/90 hover:bg-[#1c2832] border border-white/15 text-[#dbe4eb] cursor-pointer"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={resetView}
                      title="Reset View"
                      className="p-1.5 rounded bg-[#10171d]/90 hover:bg-[#1c2832] border border-white/15 text-[#dbe4eb] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px] text-[#9eb2bf] px-0.5">
                  <span>Drag to pan, zoom, or click any sector pin to fast-travel offline.</span>
                  {focusedSector !== hud.mapId && (
                    <button
                      type="button"
                      onClick={() => {
                        onSwitchMap(focusedSector);
                        onClose();
                      }}
                      className="px-3 py-1 rounded-md bg-[#e89b3c] hover:bg-[#f2aa4e] text-[#11171c] font-semibold cursor-pointer shrink-0"
                    >
                      Travel to {focusedGeo.label}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl border border-white/10 bg-[#0e151b]">
                <canvas
                  ref={radarCanvasRef}
                  width={480}
                  height={360}
                  className="w-full h-[360px] object-contain rounded-lg block bg-[#151f27]"
                />
              </div>
            )}

            <div className="p-3.5 rounded-xl border border-white/10 bg-[#182128]">
              <div className="flex items-baseline justify-between">
                <h3 className="font-display text-sm font-bold text-[#f6f3ed]">{activeMap.name}</h3>
                <span className="text-xs font-mono-num text-[#e89b3c]">{activeMap.elevation}</span>
              </div>
              <p className="text-xs text-[#b5c2cb] mt-1 leading-relaxed">{activeMap.description}</p>
              <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#9eb2bf]">
                <span>White: You</span>
                <span>·</span>
                <span>Blue: Landmarks</span>
                <span>·</span>
                <span>Amber: Objectives</span>
                <span>·</span>
                <span>Red: Hostiles &amp; Police</span>
              </div>
            </div>
          </div>

          {/* Right: 6 Selectable 3D Sector Cards */}
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5 content-start">
            {CALGARY_MAPS.map((m) => {
              const isCurrent = hud.mapId === m.id;
              const isFocused = focusedSector === m.id;
              return (
                <div
                  key={m.id}
                  onClick={() => setFocusedSector(m.id)}
                  className={`p-4 rounded-xl border flex flex-col justify-between cursor-pointer transition-colors ${
                    isCurrent
                      ? 'border-[#e89b3c]/70 bg-[#1a242c]'
                      : isFocused
                        ? 'border-[#7cc6e8]/55 bg-[#19232b]'
                        : 'border-white/10 bg-[#182128] hover:border-white/20'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-display text-sm font-bold text-[#f6f3ed]">{m.name}</h4>
                      <span className="text-[11px] font-mono-num text-[#9cb0be] shrink-0">
                        {m.elevation}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#d9b682] mt-0.5">{m.region}</div>
                    <p className="text-xs text-[#b5c2cb] mt-2 leading-relaxed">{m.description}</p>
                    <div className="mt-2.5 text-[11px] text-[#8ea2b0] flex items-center gap-1.5 flex-wrap">
                      <MapPin className="w-3 h-3 text-[#7cc6e8] shrink-0" />
                      <span>{m.highlights.join(' · ')}</span>
                    </div>
                  </div>

                  <div className="mt-3.5 pt-3 border-t border-white/8 flex justify-end">
                    <button
                      type="button"
                      disabled={isCurrent}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSwitchMap(m.id);
                        onClose();
                      }}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                        isCurrent
                          ? 'bg-white/10 text-[#9cb0be] cursor-default'
                          : 'bg-[#e89b3c] hover:bg-[#f2aa4e] text-[#11171c] cursor-pointer'
                      }`}
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>{isCurrent ? 'Current Sector' : 'Travel Here'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
