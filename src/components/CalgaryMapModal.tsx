import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CALGARY_MAPS, getMapInfo } from '../game/catalog';
import { cityVendors } from '../game/cityJobs';
import { drawCityMap, getCity, MAP_CREDIT } from '../game/downtown';
import { STANDALONE_SHOPS } from '../game/calgaryCore';
import { MapLandmark, RoadSegment2D } from '../game/maps';
import { HudSnapshot, MapId } from '../game/types';

interface SectorGeoAnchor {
  id: MapId;
  label: string;
  regionTag: string;
  coordsLabel: string;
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
    regionTag: '403 / YYC · Real streets',
    coordsLabel: '51.0443° N, 114.0631° W',
    nx: 0.33,
    ny: 0.33,
    pinColor: '#5ec8f2',
    terrainStyle: 'urban',
  },
  frayser_memphis: {
    id: 'frayser_memphis',
    label: 'Frayser, Memphis',
    regionTag: '901 / TN · Real streets',
    coordsLabel: '35.2095° N, 89.9990° W',
    nx: 0.65,
    ny: 0.66,
    pinColor: '#9fd46a',
    terrainStyle: 'urban',
  },
  chicago_312: {
    id: 'chicago_312',
    label: '312 Loop',
    regionTag: '312 / IL · Real streets',
    coordsLabel: '41.8820° N, 87.6278° W',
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
    label: '1017 Core',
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
  ['chicago_312', 'frayser_memphis'],
  ['frayser_memphis', 'atlanta_1017'],
  ['island_312_1017', 'atlanta_1017'],
];

interface WaypointPin {
  x: number;
  z: number;
  label: string;
}

interface RadarLayers {
  roads: boolean;
  landmarks: boolean;
  heat: boolean;
  topo: boolean;
  grid: boolean;
}

type MapViewMode = 'radar' | 'atlas';
type AtlasStyleLayer = 'satellite' | 'topo' | 'streets' | 'night';
type BlipFilter = 'all' | 'landmarks' | 'objectives' | 'hostiles';

const WAYPOINT_STORAGE_PREFIX = 'calgary_gta_waypoint_v1_';

function loadWaypoint(mapId: MapId): WaypointPin | null {
  try {
    const raw = window.localStorage.getItem(WAYPOINT_STORAGE_PREFIX + mapId);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<WaypointPin>;
    if (typeof p.x === 'number' && typeof p.z === 'number') {
      return { x: p.x, z: p.z, label: typeof p.label === 'string' ? p.label : 'GPS Waypoint' };
    }
    return null;
  } catch {
    return null;
  }
}

function saveWaypoint(mapId: MapId, pin: WaypointPin | null): void {
  try {
    if (!pin) window.localStorage.removeItem(WAYPOINT_STORAGE_PREFIX + mapId);
    else window.localStorage.setItem(WAYPOINT_STORAGE_PREFIX + mapId, JSON.stringify(pin));
  } catch {
    // ignore storage quota errors
  }
}

function bearingLabel(dx: number, dz: number): string {
  const deg = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

function quadrantOf(mapId: MapId, x: number, z: number): string {
  return getCity(mapId)?.quadrant(x, z) ?? mapId.replace('_', ' ').toUpperCase();
}

function gridCoord(x: number, z: number, radius: number): string {
  const normX = Math.max(0, Math.min(0.999, (x + radius) / (radius * 2)));
  const normZ = Math.max(0, Math.min(0.999, (z + radius) / (radius * 2)));
  const col = String.fromCharCode(65 + Math.floor(normX * 6));
  const row = 1 + Math.floor(normZ * 6);
  return `${col}${row}`;
}

function getIntelForPoint(mapId: MapId, x: number, z: number): {
  zone: string;
  escape: string;
  shop: string;
  sightline: string;
} {
  const city = getCity(mapId);
  if (city) {
    const near = <T extends { x: number; z: number }>(list: T[]) => list.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a));
    const place = near(city.places);
    const street = city.streetAt(x, z);
    const metres = (p: { x: number; z: number }) => `${Math.round(Math.hypot(p.x - x, p.z - z))} m`;
    const vendor = near(cityVendors(city));
    return {
      zone: `${city.quadrant(x, z)} · ${street || 'off the street'}`,
      escape: city.id === 'chicago_312' ? (x > 700 ? 'Lake Shore Drive, either way' : z < -500 ? 'Over a river bridge' : 'Under the L tracks, then the alleys') : city.id === 'frayser_memphis' ? (z < -500 ? 'Frayser Boulevard, either way' : x > 1200 ? 'Range Line Road north' : 'Through the back streets') : x < -900 ? 'Bow Trail or 14 Street' : z < -400 ? 'Over a Bow River bridge' : x > 500 ? 'Macleod Trail south' : 'Through the back alleys',
      shop: `${vendor.icon} ${vendor.name}, ${metres(vendor)}`,
      sightline: `Near ${place.name} (${place.kind.replace(/_/g, ' ')}), ${metres(place)}`,
    };
  }
  return {
    zone: getMapInfo(mapId).region,
    escape: 'Perimeter highway ring or nearest river bridge',
    shop: STANDALONE_SHOPS[0],
    sightline: 'Use terrain ridges and buildings to drop wanted stars',
  };
}

interface CalgaryMapModalProps {
  hud: HudSnapshot;
  roads2D: RoadSegment2D[];
  riverBands: Array<{ z: number; halfWidth: number; bridgeXs: number[] }>;
  landmarks: MapLandmark[];
  onSwitchMap: (mapId: MapId) => void;
  onClose: () => void;
}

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

  const [viewMode, setViewMode] = useState<MapViewMode>('radar');
  const [atlasLayer, setAtlasLayer] = useState<AtlasStyleLayer>('satellite');
  const [focusedSector, setFocusedSector] = useState<MapId>(hud.mapId);
  const [blipFilter, setBlipFilter] = useState<BlipFilter>('all');
  const [layers, setLayers] = useState<RadarLayers>({
    roads: true,
    landmarks: true,
    heat: true,
    topo: true,
    grid: true,
  });

  const city = getCity(hud.mapId);
  const isCity = !!city;
  // Middle of the drawn area: the real cities are not centred on their origins.
  const midX = city ? (city.bounds.minX + city.bounds.maxX) / 2 : 0;
  const midZ = city ? (city.bounds.minZ + city.bounds.maxZ) / 2 : 0;

  // Independent pan & zoom for Tactical GPS Map and World Atlas
  const [radarZoom, setRadarZoom] = useState(isCity ? 1.6 : 1);
  const [radarPan, setRadarPan] = useState({ x: 0, y: 0 });
  const [hoverWorld, setHoverWorld] = useState<{ x: number; z: number } | null>(null);
  const [waypoint, setWaypoint] = useState<WaypointPin | null>(() => loadWaypoint(hud.mapId));

  const [atlasZoom, setAtlasZoom] = useState(1);
  const [atlasPan, setAtlasPan] = useState({ x: 0, y: 0 });

  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ active: false, moved: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  const activeMap = getMapInfo(hud.mapId);
  const focusedGeo = SECTOR_GEO_ANCHORS[focusedSector] ?? SECTOR_GEO_ANCHORS.downtown_calgary;

  useEffect(() => {
    setFocusedSector(hud.mapId);
    setWaypoint(loadWaypoint(hud.mapId));
    setRadarZoom(isCity ? 1.6 : 1);
    setRadarPan({ x: 0, y: 0 });
  }, [hud.mapId]);

  const setAndPersistWaypoint = (pin: WaypointPin | null) => {
    setWaypoint(pin);
    saveWaypoint(hud.mapId, pin);
  };

  // Auto-select GPS target: manual waypoint first, else active mission objective
  const activeGpsTarget = useMemo<WaypointPin | null>(() => {
    if (waypoint) return waypoint;
    if (hud.activeMission && hud.activeMission.targetX !== null && hud.activeMission.targetZ !== null) {
      return {
        x: hud.activeMission.targetX,
        z: hud.activeMission.targetZ,
        label: hud.activeMission.title,
      };
    }
    return null;
  }, [waypoint, hud.activeMission]);

  const gpsStats = useMemo(() => {
    if (!activeGpsTarget) return null;
    const dx = activeGpsTarget.x - hud.playerX;
    const dz = activeGpsTarget.z - hud.playerZ;
    const dist = Math.hypot(dx, dz);
    const bearing = bearingLabel(dx, dz);
    // Estimate ETA using ~34 m/s typical city cruise (Sedan/Sports)
    const etaSec = Math.max(1, Math.round(dist / 28));
    return { dist: Math.round(dist), bearing, etaSec };
  }, [activeGpsTarget, hud.playerX, hud.playerZ]);

  const hostileCount = useMemo(
    () => hud.entities.filter((e) => e.kind === 'enemy' || e.kind === 'boss').length,
    [hud.entities],
  );
  const objectiveCount = useMemo(
    () => hud.entities.filter((e) => e.kind === 'objective').length,
    [hud.entities],
  );

  const playerQuad = quadrantOf(hud.mapId, hud.playerX, hud.playerZ);
  const playerGrid = gridCoord(hud.playerX - midX, hud.playerZ - midZ, hud.worldRadius);
  const intelPoint = activeGpsTarget ?? hoverWorld ?? { x: hud.playerX, z: hud.playerZ };
  const districtIntel = useMemo(
    () => getIntelForPoint(hud.mapId, intelPoint.x, intelPoint.z),
    [hud.mapId, intelPoint.x, intelPoint.z],
  );

  const filteredBlips = useMemo(() => {
    const list: Array<{
      id: string;
      label: string;
      kind: 'landmark' | 'objective' | 'enemy' | 'boss';
      x: number;
      z: number;
      dist: number;
    }> = [];
    if (blipFilter === 'all' || blipFilter === 'landmarks') {
      for (const lm of landmarks) {
        list.push({
          id: `lm-${lm.label}-${lm.x}`,
          label: lm.label,
          kind: 'landmark',
          x: lm.x,
          z: lm.z,
          dist: Math.round(Math.hypot(lm.x - hud.playerX, lm.z - hud.playerZ)),
        });
      }
    }
    hud.entities.forEach((ent, i) => {
      if (ent.kind === 'objective' && (blipFilter === 'all' || blipFilter === 'objectives')) {
        list.push({
          id: `obj-${i}`,
          label: ent.label ?? 'Mission Objective',
          kind: 'objective',
          x: ent.x,
          z: ent.z,
          dist: Math.round(Math.hypot(ent.x - hud.playerX, ent.z - hud.playerZ)),
        });
      } else if (
        (ent.kind === 'enemy' || ent.kind === 'boss') &&
        (blipFilter === 'all' || blipFilter === 'hostiles')
      ) {
        list.push({
          id: `en-${i}`,
          label: ent.label ?? (ent.kind === 'boss' ? 'Apex Threat' : 'Hostile Unit'),
          kind: ent.kind,
          x: ent.x,
          z: ent.z,
          dist: Math.round(Math.hypot(ent.x - hud.playerX, ent.z - hud.playerZ)),
        });
      }
    });
    return list.sort((a, b) => a.dist - b.dist);
  }, [blipFilter, landmarks, hud.entities, hud.playerX, hud.playerZ]);

  const toggleLayer = (key: keyof RadarLayers) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Convert canvas CSS click/pointer coordinates to world (x, z)
  const radarPointToWorld = (clientX: number, clientY: number): { x: number; z: number } | null => {
    const canvas = radarCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const cx = ((clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((clientY - rect.top) / rect.height) * canvas.height;
    const w = canvas.width;
    const h = canvas.height;
    const scale = (Math.min(w, h) * 0.44) / Math.max(100, hud.worldRadius);
    const sx = (cx - w / 2 - radarPan.x) / radarZoom;
    const sy = (cy - h / 2 - radarPan.y) / radarZoom;
    return { x: sx / scale + midX, z: sy / scale + midZ };
  };

  // Draw GTA-Style Interactive Tactical GPS Map
  useEffect(() => {
    if (viewMode !== 'radar') return;
    const canvas = radarCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const scale = (Math.min(w, h) * 0.44) / Math.max(100, hud.worldRadius);
    const toX = (wx: number) => (wx - midX) * scale;
    const toY = (wz: number) => (wz - midZ) * scale;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0f161c';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w / 2 + radarPan.x, h / 2 + radarPan.y);
    ctx.scale(radarZoom, radarZoom);

    // Topographic elevation contour rings
    if (layers.topo && !isCity) {
      ctx.strokeStyle = 'rgba(180, 214, 190, 0.10)';
      ctx.lineWidth = 1 / radarZoom;
      const centers: Array<[number, number, number]> =
[[0, -hud.worldRadius * 0.45, hud.worldRadius * 0.34]];
      for (const [mx, mz, mr] of centers) {
        for (let ring = 1; ring <= 4; ring++) {
          ctx.beginPath();
          ctx.arc(toX(mx), toY(mz), mr * (ring * 0.38) * scale, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }

    // Tactical A1-F6 Grid Overlay
    if (layers.grid) {
      const r = hud.worldRadius * scale;
      const step = (r * 2) / 6;
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1 / radarZoom;
      for (let i = 0; i <= 6; i++) {
        const pos = -r + i * step;
        ctx.beginPath();
        ctx.moveTo(pos, -r);
        ctx.lineTo(pos, r);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-r, pos);
        ctx.lineTo(r, pos);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(200, 214, 224, 0.32)';
      ctx.font = `600 ${Math.max(8, 10 / radarZoom)}px monospace`;
      ctx.textAlign = 'center';
      for (let c = 0; c < 6; c++) {
        ctx.fillText(String.fromCharCode(65 + c), -r + step * (c + 0.5), -r + 12 / radarZoom);
      }
      ctx.textAlign = 'left';
      for (let row = 0; row < 6; row++) {
        ctx.fillText(String(row + 1), -r + 4 / radarZoom, -r + step * (row + 0.5) + 3 / radarZoom);
      }
    }

    // Playable perimeter ring
    ctx.strokeStyle = 'rgba(232, 155, 60, 0.35)';
    ctx.lineWidth = 1.6 / radarZoom;
    ctx.beginPath();
    if (city) {
      const b = city.bounds;
      ctx.rect(toX(b.minX), toY(b.minZ), (b.maxX - b.minX) * scale, (b.maxZ - b.minZ) * scale);
    } else ctx.arc(0, 0, hud.worldRadius * scale, 0, Math.PI * 2);
    ctx.stroke();
    if (city && layers.roads) {
      ctx.save();
      ctx.scale(scale, scale);
      ctx.translate(-midX, -midZ);
      drawCityMap(ctx, city, scale * radarZoom, radarZoom > 2.5);
      ctx.restore();
      if (radarZoom >= 6 && layers.landmarks) {
        // Real places, thinned out so the names never pile up
        const used: Array<[number, number]> = [];
        ctx.font = `600 ${9.5 / radarZoom}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'center';
        for (const p of city.places) {
          const sx = (toX(p.x) * radarZoom) + radarPan.x;
          const sy = (toY(p.z) * radarZoom) + radarPan.y;
          if (Math.abs(sx) > w / 2 || Math.abs(sy) > h / 2 || used.some((u) => Math.abs(u[0] - sx) < 92 && Math.abs(u[1] - sy) < 24)) continue;
          used.push([sx, sy]);
          ctx.lineWidth = 2.6 / radarZoom;
          ctx.strokeStyle = '#0f161c';
          ctx.fillStyle = '#ffe3b3';
          const label = p.name.length > 20 ? `${p.name.slice(0, 19)}…` : p.name;
          ctx.strokeText(label, toX(p.x), toY(p.z));
          ctx.fillText(label, toX(p.x), toY(p.z));
          ctx.fillStyle = '#9fc7db';
          ctx.strokeText(p.kind.replace(/_/g, ' '), toX(p.x), toY(p.z) + 10 / radarZoom);
          ctx.fillText(p.kind.replace(/_/g, ' '), toX(p.x), toY(p.z) + 10 / radarZoom);
        }
      }
    }

    // River / Lake water features
    ctx.fillStyle = 'rgba(56, 134, 170, 0.55)';
    const rOuter = hud.worldRadius * scale * 1.1;
    for (const band of riverBands) {
      ctx.fillRect(-rOuter, toY(band.z - band.halfWidth), rOuter * 2, band.halfWidth * 2 * scale);
    }

    // Roadways
    if (layers.roads) {
      ctx.fillStyle = hud.mapId === 'atlanta_1017' ? 'rgba(222, 118, 51, 0.68)' : 'rgba(218, 228, 236, 0.48)';
      for (const r of roads2D) {
        ctx.save();
        ctx.translate(toX(r.x), toY(r.z));
        ctx.rotate(-r.rotY);
        ctx.fillRect((-r.w * scale) / 2, (-r.l * scale) / 2, r.w * scale, r.l * scale);
        ctx.restore();
      }
    }

    // Heat / Police / Threat Radius Rings
    if (layers.heat) {
      for (const ent of hud.entities) {
        const ex = toX(ent.x);
        const ey = toY(ent.z);
        if (ent.kind === 'enemy' || ent.kind === 'boss') {
          ctx.fillStyle = ent.kind === 'boss' ? 'rgba(239, 68, 68, 0.22)' : 'rgba(239, 108, 87, 0.14)';
          ctx.strokeStyle = ent.kind === 'boss' ? 'rgba(239, 68, 68, 0.65)' : 'rgba(239, 108, 87, 0.45)';
          ctx.lineWidth = 1.2 / radarZoom;
          ctx.beginPath();
          ctx.arc(ex, ey, (ent.kind === 'boss' ? 42 : 24) * scale, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (ent.kind === 'objective') {
          ctx.fillStyle = 'rgba(232, 155, 60, 0.14)';
          ctx.strokeStyle = 'rgba(232, 155, 60, 0.55)';
          ctx.lineWidth = 1.2 / radarZoom;
          ctx.beginPath();
          ctx.arc(ex, ey, 26 * scale, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    // GTA-Style Manhattan/Grid GPS Route from Player -> Active Waypoint/Objective
    if (activeGpsTarget) {
      const px = toX(hud.playerX);
      const py = toY(hud.playerZ);
      const tx = toX(activeGpsTarget.x);
      const ty = toY(activeGpsTarget.z);
      // Clean 2-leg street-grid corner route (feels like GTA GPS corridor)
      const cornerX = Math.abs(tx - px) > Math.abs(ty - py) ? tx : px;
      const cornerY = Math.abs(tx - px) > Math.abs(ty - py) ? py : ty;

      ctx.strokeStyle = waypoint ? '#a855f7' : '#e89b3c';
      ctx.lineWidth = 3.4 / radarZoom;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.setLineDash([7 / radarZoom, 4 / radarZoom]);
      ctx.beginPath();
      if (city) {
        city
          .route(hud.playerX, hud.playerZ, activeGpsTarget.x, activeGpsTarget.z)
          .forEach(([x, z], i) => (i ? ctx.lineTo(toX(x), toY(z)) : ctx.moveTo(toX(x), toY(z))));
      } else {
        ctx.moveTo(px, py);
        ctx.lineTo(cornerX, cornerY);
        ctx.lineTo(tx, ty);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Waypoint pin diamond
      ctx.fillStyle = waypoint ? '#a855f7' : '#e89b3c';
      ctx.strokeStyle = '#0f161c';
      ctx.lineWidth = 1.8 / radarZoom;
      const pr = 7 / radarZoom;
      ctx.beginPath();
      ctx.moveTo(tx, ty - pr * 1.4);
      ctx.lineTo(tx + pr, ty);
      ctx.lineTo(tx, ty + pr * 1.1);
      ctx.lineTo(tx - pr, ty);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Named landmarks
    if (layers.landmarks && (blipFilter === 'all' || blipFilter === 'landmarks')) {
      ctx.font = `600 ${Math.max(8, 10 / radarZoom)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      for (const lm of landmarks) {
        const lx = toX(lm.x);
        const ly = toY(lm.z);
        if (lm.icon) {
          ctx.save();
          ctx.font = `${15 / radarZoom}px sans-serif`;
          ctx.fillText(lm.icon, lx, ly + 5 / radarZoom);
          ctx.restore();
          if (radarZoom < 2.4) continue;
        }
        ctx.fillStyle = '#5ec8f2';
        ctx.strokeStyle = '#0f161c';
        ctx.lineWidth = 1.2 / radarZoom;
        ctx.beginPath();
        ctx.arc(lx, ly, 4 / radarZoom, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(13, 18, 23, 0.85)';
        const tw = ctx.measureText(lm.label).width;
        ctx.fillRect(lx - tw / 2 - 3 / radarZoom, ly - 17 / radarZoom, tw + 6 / radarZoom, 11 / radarZoom);
        ctx.fillStyle = '#eef3f7';
        ctx.fillText(lm.label, lx, ly - 8.5 / radarZoom);
      }
    }

    // Active Objectives & Hostiles
    for (const ent of hud.entities) {
      const ex = toX(ent.x);
      const ey = toY(ent.z);
      if (ent.kind === 'objective' && (blipFilter === 'all' || blipFilter === 'objectives')) {
        ctx.fillStyle = '#f5b041';
        ctx.strokeStyle = '#0f161c';
        ctx.lineWidth = 1.4 / radarZoom;
        ctx.beginPath();
        ctx.arc(ex, ey, 5.5 / radarZoom, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (
        (ent.kind === 'enemy' || ent.kind === 'boss') &&
        (blipFilter === 'all' || blipFilter === 'hostiles')
      ) {
        ctx.fillStyle = ent.kind === 'boss' ? '#ff3b30' : '#ef6c57';
        ctx.strokeStyle = '#0f161c';
        ctx.lineWidth = 1.4 / radarZoom;
        ctx.beginPath();
        ctx.arc(ex, ey, (ent.kind === 'boss' ? 6.5 : 4.6) / radarZoom, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Player Chevron with Wanted heat halo
    const px = toX(hud.playerX);
    const py = toY(hud.playerZ);
    if (hud.wantedLevel > 0) {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.72)';
      ctx.lineWidth = 2 / radarZoom;
      ctx.beginPath();
      ctx.arc(px, py, 14 / radarZoom, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-hud.playerHeading);
    const cs = 1 / radarZoom;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f161c';
    ctx.lineWidth = 1.5 * cs;
    ctx.beginPath();
    ctx.moveTo(0, -9 * cs);
    ctx.lineTo(6.2 * cs, 6.8 * cs);
    ctx.lineTo(0, 3.4 * cs);
    ctx.lineTo(-6.2 * cs, 6.8 * cs);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }, [hud, roads2D, riverBands, landmarks, viewMode, layers, blipFilter, radarZoom, radarPan, activeGpsTarget, waypoint]);

  // Draw standalone interactive Satellite/Topo World Atlas
  useEffect(() => {
    if (viewMode !== 'atlas') return;
    const canvas = atlasCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const bgColors: Record<AtlasStyleLayer, string> = {
      satellite: '#122634',
      topo: '#1a2722',
      streets: '#1a2026',
      night: '#0a1016',
    };
    ctx.fillStyle = bgColors[atlasLayer];
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w / 2 + atlasPan.x, h / 2 + atlasPan.y);
    ctx.scale(atlasZoom, atlasZoom);
    ctx.translate(-w / 2, -h / 2);

    ctx.fillStyle =
      atlasLayer === 'satellite'
        ? '#2e4235'
        : atlasLayer === 'topo'
          ? '#364938'
          : atlasLayer === 'streets'
            ? '#232c35'
            : '#101820';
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

    // Lake Michigan / harbor
    ctx.fillStyle = atlasLayer === 'night' ? '#0b2235' : '#1b4e6e';
    ctx.beginPath();
    ctx.ellipse(w * 0.76, h * 0.44, w * 0.085, h * 0.15, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // Rocky ridges
    for (let i = 0; i < 6; i++) {
      ctx.strokeStyle = 'rgba(236, 244, 248, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(w * 0.21, h * 0.34, w * (0.04 + i * 0.024), h * (0.07 + i * 0.034), -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Hwy 1 / fast travel corridor
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = 'rgba(232, 155, 60, 0.55)';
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

    ctx.textAlign = 'center';
    for (const anchor of Object.values(SECTOR_GEO_ANCHORS)) {
      const px = anchor.nx * w;
      const py = anchor.ny * h;
      const isSelected = anchor.id === focusedSector;
      const isCurrent = anchor.id === hud.mapId;

      if (isSelected || isCurrent) {
        ctx.strokeStyle = isSelected ? '#f5b041' : '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, isSelected ? 12 : 9.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = isSelected ? '#e89b3c' : anchor.pinColor;
      ctx.beginPath();
      ctx.arc(px, py, isSelected ? 7 : 5.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = isSelected ? '700 11px "Plus Jakarta Sans", sans-serif' : '600 10px "Plus Jakarta Sans", sans-serif';
      const textW = ctx.measureText(anchor.label).width;
      ctx.fillStyle = 'rgba(13, 19, 25, 0.88)';
      ctx.fillRect(px - textW / 2 - 5, py - 24, textW + 10, 15);
      ctx.fillStyle = isSelected ? '#f6f3ed' : '#d2dde5';
      ctx.fillText(anchor.label, px, py - 13);
    }

    ctx.restore();
  }, [viewMode, atlasLayer, focusedSector, hud.mapId, atlasZoom, atlasPan]);

  // Unified pointer handlers for pan & tap-to-pin on Radar
  const onRadarPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origX: radarPan.x,
      origY: radarPan.y,
    };
  };

  const onRadarPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wp = radarPointToWorld(e.clientX, e.clientY);
    if (wp) setHoverWorld(wp);
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.hypot(dx, dy) > 6) dragRef.current.moved = true;
    setRadarPan({
      x: Math.max(-220, Math.min(220, dragRef.current.origX + dx)),
      y: Math.max(-180, Math.min(180, dragRef.current.origY + dy)),
    });
  };

  const onRadarPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current.active && !dragRef.current.moved) {
      const wp = radarPointToWorld(e.clientX, e.clientY);
      if (wp) {
        // Snap to nearby landmark if within click range
        let snapLabel = `GPS ${gridCoord(wp.x, wp.z, hud.worldRadius)} · ${quadrantOf(hud.mapId, wp.x, wp.z)}`;
        let sx = wp.x;
        let sz = wp.z;
        for (const lm of landmarks) {
          if (Math.hypot(lm.x - wp.x, lm.z - wp.z) < hud.worldRadius * 0.08) {
            sx = lm.x;
            sz = lm.z;
            snapLabel = lm.label;
            break;
          }
        }
        setAndPersistWaypoint({ x: sx, z: sz, label: snapLabel });
      }
    }
    dragRef.current.active = false;
  };

  const onAtlasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = atlasCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const wx = (cx - canvas.width / 2 - atlasPan.x) / atlasZoom + canvas.width / 2;
    const wy = (cy - canvas.height / 2 - atlasPan.y) / atlasZoom + canvas.height / 2;

    let closest: SectorGeoAnchor | null = null;
    let bestDist = 30 / atlasZoom;
    for (const anchor of Object.values(SECTOR_GEO_ANCHORS)) {
      const dist = Math.hypot(anchor.nx * canvas.width - wx, anchor.ny * canvas.height - wy);
      if (dist < bestDist) {
        bestDist = dist;
        closest = anchor;
      }
    }
    if (closest) setFocusedSector(closest.id);
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-2 sm:p-5"
      style={{ backgroundColor: 'rgba(8, 12, 16, 0.84)' }}
    >
      <div
        className="w-full max-w-6xl max-h-[94vh] rounded-xl border border-white/15 flex flex-col overflow-hidden"
        style={{ backgroundColor: '#121920' }}
      >
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3 border-b border-white/10">
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-bold text-[#f6f3ed] flex items-center gap-2">
              <span>🗺</span>
              <span className="truncate">{activeMap.name}</span>
            </h2>
            <p className="text-[11px] font-mono-num text-[#9ab0be]">
              Grid {playerGrid} · {playerQuad} · Threat {hud.wantedLevel > 0 ? `${'★'.repeat(hud.wantedLevel)}` : 'Clear'} · Coverage 577/601 (96.0%)
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center p-0.5 rounded-lg bg-[#0d1318] border border-white/10 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setViewMode('radar')}
                className={`px-2.5 sm:px-3 py-1.5 rounded-md cursor-pointer ${
                  viewMode === 'radar' ? 'bg-[#e89b3c] text-[#11171c]' : 'text-[#a8bac6] hover:text-white'
                }`}
              >
                🎯 GPS Map
              </button>
              <button
                type="button"
                onClick={() => setViewMode('atlas')}
                className={`px-2.5 sm:px-3 py-1.5 rounded-md cursor-pointer ${
                  viewMode === 'atlas' ? 'bg-[#e89b3c] text-[#11171c]' : 'text-[#a8bac6] hover:text-white'
                }`}
              >
                🌍 Atlas
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/18 text-white text-sm font-bold cursor-pointer"
              aria-label="Close Map"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 overflow-y-auto alpine-scroll p-3 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* LEFT: Interactive Map Canvas + Layer Toggles */}
          <div className="lg:col-span-7 flex flex-col gap-2.5">
            {viewMode === 'radar' ? (
              <div className="p-2.5 rounded-xl border border-white/10 bg-[#0d1319] flex flex-col gap-2">
                {/* Layer Chips */}
                <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                  <div className="flex flex-wrap items-center gap-1">
                    {(
                      [
                        { key: 'roads', label: '🛣 Roads' },
                        { key: 'landmarks', label: '📍 POIs' },
                        { key: 'heat', label: '🔥 Heat' },
                        { key: 'topo', label: '⛰ Topo' },
                        { key: 'grid', label: '📏 Grid' },
                      ] as const
                    ).map((l) => (
                      <button
                        key={l.key}
                        type="button"
                        onClick={() => toggleLayer(l.key)}
                        className={`px-2 py-1 rounded font-semibold cursor-pointer border ${
                          layers[l.key]
                            ? 'bg-[#e89b3c]/20 border-[#e89b3c]/60 text-[#f6d096]'
                            : 'bg-white/5 border-white/10 text-[#8ea2b0]'
                        }`}
                      >
                        {l.label}
                      </button>
                    ))}
                  </div>
                  {waypoint && (
                    <button
                      type="button"
                      onClick={() => setAndPersistWaypoint(null)}
                      className="px-2 py-1 rounded bg-[#a855f7]/25 border border-[#a855f7]/60 text-[#e4c6ff] font-semibold cursor-pointer"
                    >
                      Clear Pin ✕
                    </button>
                  )}
                </div>

                {/* Live Interactive Canvas */}
                <div className="relative w-full h-[310px] sm:h-[390px] rounded-lg overflow-hidden border border-white/10 bg-[#0f161c]">
                  <canvas
                    ref={radarCanvasRef}
                    width={640}
                    height={420}
                    onPointerDown={onRadarPointerDown}
                    onPointerMove={onRadarPointerMove}
                    onPointerUp={onRadarPointerUp}
                    onPointerCancel={onRadarPointerUp}
                    className="w-full h-full block touch-none cursor-crosshair"
                  />

                  {/* Live GPS Telemetry Corner Tag */}
                  <div
                    className="absolute left-2 top-2 px-2.5 py-1.5 rounded-lg border border-white/14 text-[10px] sm:text-[11px] font-mono-num text-[#eef3f7] pointer-events-none"
                    style={{ backgroundColor: 'rgba(13, 18, 23, 0.90)' }}
                  >
                    {activeGpsTarget && gpsStats ? (
                      <>
                        <div className={waypoint ? 'text-[#d8b4fe] font-bold' : 'text-[#f0b254] font-bold'}>
                          {waypoint ? '📍' : '🎯'} {activeGpsTarget.label}
                        </div>
                        <div className="text-[#c7d6e0]">
                          {gpsStats.dist}m {gpsStats.bearing} · ETA ~{gpsStats.etaSec}s
                        </div>
                      </>
                    ) : (
                      <div className="text-[#9cb0be]">Tap map to set GPS waypoint</div>
                    )}
                  </div>

                  {/* Zoom & Reset Controls */}
                  <div className="absolute right-2 bottom-2 flex flex-col gap-1">
                    <button
                      type="button"
                      onClick={() => setRadarZoom((z) => Math.min(isCity ? 14 : 2.6, Number((isCity ? z * 1.5 : z + 0.3).toFixed(2))))}
                      className="w-8 h-8 rounded bg-[#10171d] border border-white/20 text-white font-bold text-sm cursor-pointer"
                      aria-label="Zoom in"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      onClick={() => setRadarZoom((z) => Math.max(0.85, Number((isCity ? z / 1.5 : z - 0.3).toFixed(2))))}
                      className="w-8 h-8 rounded bg-[#10171d] border border-white/20 text-white font-bold text-sm cursor-pointer"
                      aria-label="Zoom out"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRadarZoom(isCity ? 1.6 : 1);
                        setRadarPan({ x: 0, y: 0 });
                      }}
                      className="w-8 h-8 rounded bg-[#10171d] border border-white/20 text-[#e89b3c] font-bold text-xs cursor-pointer"
                      aria-label="Center map"
                    >
                      ⌖
                    </button>
                  </div>
                </div>

                {/* Live Hover / Cursor Sector Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num text-[#9ab0be] px-0.5">
                  <span>Tap anywhere to pin GPS route · Drag to pan{isCity && ` · ${MAP_CREDIT}`}</span>
                  <span>
                    {hoverWorld
                      ? `Cursor ${gridCoord(hoverWorld.x, hoverWorld.z, hud.worldRadius)} · ${quadrantOf(hud.mapId, hoverWorld.x, hoverWorld.z)}`
                      : `Player ${playerGrid} · ${playerQuad}`}
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-2.5 rounded-xl border border-white/10 bg-[#0d1319] flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-[#f6f3ed] font-semibold">
                    {focusedGeo.label}{' '}
                    <span className="text-[11px] font-mono-num text-[#9ab0be] font-normal ml-1">
                      {focusedGeo.coordsLabel}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    {(['satellite', 'topo', 'streets', 'night'] as AtlasStyleLayer[]).map((layer) => (
                      <button
                        key={layer}
                        type="button"
                        onClick={() => setAtlasLayer(layer)}
                        className={`px-2 py-1 rounded text-[10px] font-semibold capitalize cursor-pointer ${
                          atlasLayer === layer ? 'bg-[#e89b3c] text-[#11171c]' : 'bg-white/8 text-[#a8bac6]'
                        }`}
                      >
                        {layer}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="relative w-full h-[310px] sm:h-[390px] rounded-lg overflow-hidden border border-white/10">
                  <canvas
                    ref={atlasCanvasRef}
                    width={580}
                    height={390}
                    onClick={onAtlasClick}
                    className="w-full h-full block cursor-pointer"
                  />
                  <div className="absolute right-2 bottom-2 flex flex-col gap-1">
                    <button
                      type="button"
                      onClick={() => setAtlasZoom((z) => Math.min(2.2, Number((z + 0.25).toFixed(2))))}
                      className="w-8 h-8 rounded bg-[#10171d] border border-white/20 text-white font-bold text-sm cursor-pointer"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      onClick={() => setAtlasZoom((z) => Math.max(0.85, Number((z - 0.25).toFixed(2))))}
                      className="w-8 h-8 rounded bg-[#10171d] border border-white/20 text-white font-bold text-sm cursor-pointer"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAtlasZoom(1);
                        setAtlasPan({ x: 0, y: 0 });
                      }}
                      className="w-8 h-8 rounded bg-[#10171d] border border-white/20 text-[#e89b3c] font-bold text-xs cursor-pointer"
                    >
                      ⌖
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Thought-Provoking District Tactical Dossier */}
            <div className="p-3 rounded-xl border border-white/10 bg-[#172028] grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
              <div>
                <div className="text-[#e89b3c] font-bold uppercase tracking-wide text-[10px]">District Intel</div>
                <div className="text-[#f6f3ed] font-semibold mt-0.5">{districtIntel.zone}</div>
                <div className="text-[#aebfc9] mt-0.5">{districtIntel.sightline}</div>
              </div>
              <div className="space-y-1 font-mono-num">
                <div>
                  <span className="text-[#8ea2b0]">Escape: </span>
                  <span className="text-[#e0e9ef]">{districtIntel.escape}</span>
                </div>
                <div>
                  <span className="text-[#8ea2b0]">Supply: </span>
                  <span className="text-[#7cc6e8]">{districtIntel.shop}</span>
                </div>
                <div>
                  <span className="text-[#8ea2b0]">Active: </span>
                  <span className="text-[#f0b254]">{objectiveCount} Obj</span>
                  <span className="text-[#8ea2b0]"> · </span>
                  <span className="text-[#ef6c57]">{hostileCount} Hostile</span>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: GTA Legend & Blip Directory OR 6 Sector Fast-Travel Cards */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            {viewMode === 'radar' ? (
              <div className="p-3 rounded-xl border border-white/10 bg-[#172028] flex flex-col gap-2.5 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-display text-sm font-bold text-[#f6f3ed]">Legend &amp; GPS Directory</div>
                  <span className="text-[10px] font-mono-num text-[#9ab0be]">{filteredBlips.length} blips</span>
                </div>

                <div className="flex flex-wrap gap-1 text-[11px]">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'landmarks', label: '📍 POIs' },
                      { id: 'objectives', label: '🎯 Obj' },
                      { id: 'hostiles', label: '🚨 Threats' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setBlipFilter(tab.id)}
                      className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                        blipFilter === tab.id ? 'bg-[#e89b3c] text-[#11171c]' : 'bg-white/8 text-[#b4c4ce]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="max-h-[340px] overflow-y-auto alpine-scroll space-y-1.5 pr-1">
                  {filteredBlips.length === 0 ? (
                    <div className="text-xs text-[#8ea2b0] py-4 text-center">No blips in this filter.</div>
                  ) : (
                    filteredBlips.map((b) => {
                      const isPinned =
                        waypoint && Math.hypot(waypoint.x - b.x, waypoint.z - b.z) < 2;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => setAndPersistWaypoint({ x: b.x, z: b.z, label: b.label })}
                          className={`w-full text-left px-3 py-2 rounded-lg border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                            isPinned
                              ? 'border-[#a855f7] bg-[#21182c]'
                              : 'border-white/8 bg-[#121920] hover:border-white/22'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#f5f2eb] truncate">
                              {b.kind === 'landmark'
                                ? '📍 '
                                : b.kind === 'objective'
                                  ? '🎯 '
                                  : b.kind === 'boss'
                                    ? '☠️ '
                                    : '🚨 '}
                              {b.label}
                            </div>
                            <div className="text-[10px] font-mono-num text-[#9ab0be]">
                              {gridCoord(b.x, b.z, hud.worldRadius)} · {quadrantOf(hud.mapId, b.x, b.z)} ·{' '}
                              {bearingLabel(b.x - hud.playerX, b.z - hud.playerZ)}
                            </div>
                          </div>
                          <span className="text-[11px] font-mono-num text-[#e89b3c] shrink-0">
                            {b.dist}m
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>

                {/* Quick Sector Fast Travel Bar */}
                <div className="pt-2 border-t border-white/10">
                  <div className="text-[10px] text-[#9ab0be] uppercase font-semibold mb-1.5">
                    Fast Travel Sectors
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {CALGARY_MAPS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        disabled={m.id === hud.mapId}
                        onClick={() => {
                          onSwitchMap(m.id);
                          onClose();
                        }}
                        className={`px-2 py-1.5 rounded text-[11px] font-semibold truncate text-left cursor-pointer ${
                          m.id === hud.mapId
                            ? 'bg-[#e89b3c]/20 text-[#f5d29c] border border-[#e89b3c]/50 cursor-default'
                            : 'bg-white/8 hover:bg-white/15 text-[#dbe4eb]'
                        }`}
                      >
                        {m.name.split(/[ ,]/)[0]} {m.id === 'downtown_calgary' ? 'YYC' : ''}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 content-start">
                {CALGARY_MAPS.map((m) => {
                  const isCurrent = hud.mapId === m.id;
                  const isFocused = focusedSector === m.id;
                  return (
                    <div
                      key={m.id}
                      onClick={() => setFocusedSector(m.id)}
                      className={`p-3.5 rounded-xl border flex flex-col justify-between cursor-pointer ${
                        isCurrent
                          ? 'border-[#e89b3c]/70 bg-[#1a242c]'
                          : isFocused
                            ? 'border-[#7cc6e8]/55 bg-[#19232b]'
                            : 'border-white/10 bg-[#172028]'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-display text-sm font-bold text-[#f6f3ed]">{m.name}</h4>
                          <span className="text-[10px] font-mono-num text-[#9cb0be] shrink-0">{m.elevation}</span>
                        </div>
                        <div className="text-[11px] text-[#d9b682] mt-0.5">{m.region}</div>
                        <p className="text-[11px] text-[#b5c2cb] mt-1.5 leading-relaxed">{m.description}</p>
                      </div>
                      <button
                        type="button"
                        disabled={isCurrent}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSwitchMap(m.id);
                          onClose();
                        }}
                        className={`mt-3 w-full py-1.5 rounded-lg text-xs font-semibold ${
                          isCurrent
                            ? 'bg-white/10 text-[#9cb0be] cursor-default'
                            : 'bg-[#e89b3c] hover:bg-[#f2aa4e] text-[#11171c] cursor-pointer'
                        }`}
                      >
                        {isCurrent ? 'Current Sector' : 'Travel Here'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
