import React, { useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
} from '@vis.gl/react-google-maps';
import { Compass, Globe2, MapPin, Navigation, Radar, X } from 'lucide-react';
import { CALGARY_MAPS, getMapInfo } from '../game/catalog';
import { MapLandmark, RoadSegment2D } from '../game/maps';
import { HudSnapshot, MapId } from '../game/types';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

interface SectorGeoAnchor {
  id: MapId;
  label: string;
  position: { lat: number; lng: number };
  zoom: number;
  pinColor: string;
}

const SECTOR_GEO_ANCHORS: Record<MapId, SectorGeoAnchor> = {
  bow_valley: {
    id: 'bow_valley',
    label: 'Bow Valley Foothills',
    position: { lat: 51.0884, lng: -115.3479 },
    zoom: 13,
    pinColor: '#e89b3c',
  },
  downtown_calgary: {
    id: 'downtown_calgary',
    label: 'Downtown Calgary',
    position: { lat: 51.0443, lng: -114.0631 },
    zoom: 14,
    pinColor: '#5ec8f2',
  },
  kananaskis_pass: {
    id: 'kananaskis_pass',
    label: 'Kananaskis Pass',
    position: { lat: 50.9165, lng: -115.1408 },
    zoom: 12,
    pinColor: '#66c28b',
  },
  chicago_312: {
    id: 'chicago_312',
    label: 'Chicago 312 Loop',
    position: { lat: 41.8789, lng: -87.6359 },
    zoom: 13,
    pinColor: '#7eb3e8',
  },
  atlanta_1017: {
    id: 'atlanta_1017',
    label: 'Atlanta 1017 Core',
    position: { lat: 33.749, lng: -84.388 },
    zoom: 13,
    pinColor: '#f08b54',
  },
  island_312_1017: {
    id: 'island_312_1017',
    label: '312 ↔ 1017 Harbor',
    position: { lat: 41.8917, lng: -87.6086 },
    zoom: 13,
    pinColor: '#d48cff',
  },
};

const SectorCameraController: React.FC<{
  position: { lat: number; lng: number };
  zoom: number;
}> = ({ position, zoom }) => {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    map.panTo(position);
    map.setZoom(zoom);
  }, [map, position.lat, position.lng, zoom]);

  return null;
};

interface CalgaryMapModalProps {
  hud: HudSnapshot;
  roads2D: RoadSegment2D[];
  riverBands: Array<{ z: number; halfWidth: number; bridgeXs: number[] }>;
  landmarks: MapLandmark[];
  onSwitchMap: (mapId: MapId) => void;
  onClose: () => void;
}

type MapViewMode = 'satellite' | 'radar';
type GoogleMapLayer = 'hybrid' | 'satellite' | 'terrain' | 'roadmap';

export const CalgaryMapModal: React.FC<CalgaryMapModalProps> = ({
  hud,
  roads2D,
  riverBands,
  landmarks,
  onSwitchMap,
  onClose,
}) => {
  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [viewMode, setViewMode] = useState<MapViewMode>(MAPS_API_KEY ? 'satellite' : 'radar');
  const [mapLayer, setMapLayer] = useState<GoogleMapLayer>('hybrid');
  const [focusedSector, setFocusedSector] = useState<MapId>(hud.mapId);

  const activeMap = getMapInfo(hud.mapId);
  const focusedGeo = SECTOR_GEO_ANCHORS[focusedSector] ?? SECTOR_GEO_ANCHORS.bow_valley;

  useEffect(() => {
    setFocusedSector(hud.mapId);
  }, [hud.mapId]);

  useEffect(() => {
    if (viewMode !== 'radar') return;
    const canvas = mapCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const scale = (w * 0.44) / Math.max(100, hud.worldRadius);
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
                World Atlas &amp; Satellite Fast Travel
              </h2>
              <p className="text-xs text-[#9ab0be] mt-0.5">
                6 Playable 3D Sectors · Live Google Maps Satellite Survey &amp; Tactical Radar
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center p-1 rounded-lg bg-[#0d1318] border border-white/10">
              <button
                type="button"
                onClick={() => setViewMode('satellite')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewMode === 'satellite'
                    ? 'bg-[#e89b3c] text-[#11171c]'
                    : 'text-[#a8bac6] hover:text-white'
                }`}
              >
                <Globe2 className="w-3.5 h-3.5" />
                <span>Google Maps Satellite</span>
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
          {/* Left: Interactive Google Maps Satellite or Tactical Radar */}
          <div className="lg:col-span-6 flex flex-col gap-3">
            {viewMode === 'satellite' && MAPS_API_KEY ? (
              <div className="p-3 rounded-xl border border-white/10 bg-[#0e151b] flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-medium text-[#d4e0e8]">
                    Satellite Focus: <strong className="text-[#f6f3ed]">{focusedGeo.label}</strong>
                  </span>
                  <div className="flex items-center gap-1">
                    {(['hybrid', 'satellite', 'terrain', 'roadmap'] as GoogleMapLayer[]).map((layer) => (
                      <button
                        key={layer}
                        type="button"
                        onClick={() => setMapLayer(layer)}
                        className={`px-2.5 py-1 rounded text-[11px] font-medium capitalize transition-colors cursor-pointer ${
                          mapLayer === layer
                            ? 'bg-white/20 text-white'
                            : 'bg-white/5 text-[#9eb1be] hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {layer}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="h-[360px] w-full rounded-lg overflow-hidden border border-white/10">
                  <APIProvider apiKey={MAPS_API_KEY} libraries={['marker']}>
                    <GoogleMap
                      defaultCenter={focusedGeo.position}
                      defaultZoom={focusedGeo.zoom}
                      mapId="DEMO_MAP_ID"
                      mapTypeId={mapLayer}
                      gestureHandling="greedy"
                      disableDefaultUI={false}
                      streetViewControl={false}
                      fullscreenControl={false}
                      mapTypeControl={false}
                      internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                      style={{ width: '100%', height: '100%' }}
                    >
                      <SectorCameraController position={focusedGeo.position} zoom={focusedGeo.zoom} />
                      {Object.values(SECTOR_GEO_ANCHORS).map((anchor) => {
                        const isSelected = anchor.id === focusedSector;
                        return (
                          <AdvancedMarker
                            key={anchor.id}
                            position={anchor.position}
                            title={anchor.label}
                            onClick={() => setFocusedSector(anchor.id)}
                          >
                            <Pin
                              background={isSelected ? '#e89b3c' : anchor.pinColor}
                              borderColor="#11171c"
                              glyphColor="#11171c"
                              scale={isSelected ? 1.2 : 0.95}
                            />
                          </AdvancedMarker>
                        );
                      })}
                    </GoogleMap>
                  </APIProvider>
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px] text-[#9eb2bf] px-0.5">
                  <span>Click any sector pin or card to inspect real terrain &amp; street grids.</span>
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
                {viewMode === 'satellite' && !MAPS_API_KEY && (
                  <div className="mb-2 px-3 py-2 rounded-lg bg-[#1c262f] border border-white/10 text-xs text-[#c7d4dd]">
                    Google Maps key unavailable in this environment — showing live 3D Tactical Radar.
                  </div>
                )}
                <canvas ref={mapCanvasRef} width={420} height={360} className="w-full h-[360px] object-contain rounded-lg block bg-[#151f27]" />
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
