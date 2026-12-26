import React, { useEffect, useRef, useState } from 'react';
import { getMapInfo, getWeaponSpec } from '../game/catalog';
import { getCity } from '../game/downtown';
import { GitHubSyncReport } from '../game/githubSync';
import { MapLandmark, RoadSegment2D } from '../game/maps';
import { getOnFootWeaponSpec } from '../game/onFootWeapons';
import { GarageTab, HudSnapshot, MapId } from '../game/types';
import { MiniMap } from './MiniMap';
import { PhoneMenu } from './PhoneMenu';
import { SpawnMenu, SpawnPlace } from './SpawnMenu';

export interface HudProps {
  hud: HudSnapshot;
  roads2D: RoadSegment2D[];
  riverBands: Array<{ z: number; halfWidth: number; bridgeXs: number[] }>;
  landmarks: MapLandmark[];
  onOpenVendor: () => void;
  gitSync: GitHubSyncReport;
  onSyncGitHub: () => void;
  onOpenGarage: (tab: GarageTab) => void;
  onOpenMap: () => void;
  onOpenPause: () => void;
  onOpenControls: () => void;
  onOpenPhoto: () => void;
  onToggleMute: () => void;
  onCancelMission: () => void;
  onToggleOnFoot: () => void;
  onToggleCamera: () => void;
  onReloadWeapon: () => void;
  onCycleWeapon: () => void;
  touchControlsEnabled: boolean;
  onToggleTouchControls: () => void;
  onSpawn: (mapId: MapId, place: SpawnPlace) => void;
}

export const Hud: React.FC<HudProps> = ({
  hud,
  roads2D,
  riverBands,
  landmarks,
  onOpenVendor,
  gitSync,
  onSyncGitHub,
  onOpenGarage,
  onOpenMap,
  onOpenPause,
  onOpenControls,
  onOpenPhoto,
  onToggleMute,
  onCancelMission,
  onToggleOnFoot,
  onToggleCamera,
  onReloadWeapon,
  onCycleWeapon,
  touchControlsEnabled,
  onToggleTouchControls,
  onSpawn,
}) => {
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [coverageOpen, setCoverageOpen] = useState(false);
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  );
  // Zoomable & draggable mini-map state
  const [mapZoom, setMapZoom] = useState<number>(1);
  const [mapOffset, setMapOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragMapRef = useRef<{ active: boolean; sx: number; sy: number; ox: number; oy: number }>({
    active: false,
    sx: 0,
    sy: 0,
    ox: 0,
    oy: 0,
  });

  const mapInfo = getMapInfo(hud.mapId);
  const vehicleWeapon = getWeaponSpec(hud.equippedWeapon);
  const onFootWeapon = getOnFootWeaponSpec(hud.equippedOnFootWeapon);

  useEffect(() => {
    const id = window.setInterval(() => {
      setClockText(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const showDriftCard = hud.driftScore > 0 && !hud.isOnFoot;
  const calgaryQuadrant = hud.quadrant || null;

  const onMapDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    dragMapRef.current = {
      active: true,
      sx: e.clientX,
      sy: e.clientY,
      ox: mapOffset.x,
      oy: mapOffset.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onMapDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragMapRef.current.active) return;
    const nx = dragMapRef.current.ox + (e.clientX - dragMapRef.current.sx);
    const ny = dragMapRef.current.oy + (e.clientY - dragMapRef.current.sy);
    setMapOffset({
      x: Math.max(-220, Math.min(16, nx)),
      y: Math.max(0, Math.min(240, ny)),
    });
  };

  const onMapDragEnd = () => {
    dragMapRef.current.active = false;
  };

  const syncDot =
    gitSync.state === 'syncing'
      ? '⏳'
      : gitSync.state === 'synced'
        ? '🟢'
        : '🟡';

  return (
    // The open phone menu goes over the touch buttons
    <div className={`fixed inset-0 ${phoneOpen ? 'z-20' : 'z-10'} pointer-events-none flex flex-col justify-between overflow-hidden`}>
      {/* First-person crosshair */}
      {hud.isOnFoot && hud.cameraMode === 'hood' && !hud.isWrecked && (
        <div aria-hidden data-testid="crosshair" className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-6 opacity-90 [&>i]:absolute [&>i]:bg-white [&>i]:shadow-[0_0_2px_#000]">
          <i className="left-0 top-[11px] w-2 h-0.5" />
          <i className="right-0 top-[11px] w-2 h-0.5" />
          <i className="top-0 left-[11px] h-2 w-0.5" />
          <i className="bottom-0 left-[11px] h-2 w-0.5" />
          <i className="left-[11px] top-[11px] w-0.5 h-0.5" />
        </div>
      )}
      {/* GTA WASTED OVERLAY */}
      {hud.isWrecked && (
        <div className="fixed inset-0 z-20 pointer-events-none flex items-center justify-center">
          <div
            className="w-full py-6 text-center border-y border-danger/60"
            style={{ backgroundColor: 'rgba(12, 16, 20, 0.88)' }}
          >
            <div className="font-display text-5xl md:text-6xl font-extrabold tracking-[0.22em] text-[#e85d4a]">
              WASTED
            </div>
            <div className="text-xs font-mono-num text-[#d8dfe5] mt-2">
              Recovering at Alpine Garage · Wanted Level Cleared
            </div>
          </div>
        </div>
      )}

      {/* TOP SLIM PHONE STATUS BAR (CHECKABLE WHILE DRIVING, NEVER PAUSES) */}
      <div className="flex flex-col items-center w-full px-2 pt-2 gap-1.5">
        <div
          className="pointer-events-auto w-full max-w-[680px] px-3 py-1.5 rounded-xl border border-white/14 flex items-center justify-between gap-2 text-[11px] font-mono-num"
          style={{ backgroundColor: 'rgba(13, 18, 23, 0.90)' }}
        >
          {/* Left: 403 Brand + Silver + Rep */}
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-display font-extrabold text-text tracking-tight whitespace-nowrap">
              403·YYC
            </span>
            <span className="text-[#dce4eb] font-bold whitespace-nowrap">
              {hud.cash.toLocaleString()} <span className="text-brand">Silver</span>
            </span>
            <span className="hidden sm:inline text-white/25">|</span>
            <span className="hidden sm:inline text-[#c2d2de] whitespace-nowrap">{hud.rep} Rep</span>
          </div>

          {/* Center: Pull-Down Coverage Pill */}
          <button
            type="button"
            onClick={() => setCoverageOpen((o) => !o)}
            className="px-2 py-0.5 rounded bg-white/8 hover:bg-white/16 text-text font-semibold cursor-pointer whitespace-nowrap shrink-0"
            title="Toggle Coverage Snapshot while driving"
          >
            {coverageOpen ? '▲' : '▼'} 577/601
          </button>

          {/* Right: Health Mini-Bar + Clock + Sync Icon */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1">
              <div className="w-10 sm:w-14 h-1.5 rounded-sm bg-white/12 overflow-hidden">
                <div
                  className="h-full"
                  style={{
                    width: `${hpPct}%`,
                    backgroundColor: hpPct > 35 ? '#4ea876' : '#e05344',
                  }}
                />
              </div>
              {hud.hasTeflonArmour && <span title="Teflon Armour -32% DMG">🛡</span>}
            </div>
            <span className="hidden sm:inline text-muted">{clockText}</span>
            <button
              type="button"
              onClick={onSyncGitHub}
              title={`GitHub Sync: ${gitSync.message}`}
              className="cursor-pointer leading-none text-xs"
            >
              {syncDot}
            </button>
          </div>
        </div>

        {/* SLIM COVERAGE PULL-DOWN DRAWER (DOES NOT BLOCK DRIVING) */}
        {coverageOpen && (
          <div
            className="pointer-events-auto w-full max-w-[680px] px-3.5 py-2.5 rounded-xl border border-white/14 text-[11px] font-mono-num text-soft space-y-1"
            style={{ backgroundColor: 'rgba(13, 18, 23, 0.94)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-gold font-bold">
                Coverage Truth: 577/601 (96.0%)
              </span>
              <span className="text-muted">{mapInfo.name}</span>
            </div>
            <div className="text-[#c2d1dc] leading-relaxed">
              Calgary 242/253 (SW 70/70 · NW 56/57 · NE 54/60 · SE 62/66) · Canada 17/24 · GP→NS 7/9 legs
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/10 text-[10px] text-muted">
              <span>
                GitHub: {gitSync.message}
                {gitSync.lastCheckedAt ? ` (${gitSync.lastCheckedAt})` : ''}
              </span>
              <button
                type="button"
                onClick={onSyncGitHub}
                className="text-brand font-semibold hover:underline cursor-pointer"
              >
                {gitSync.state === 'syncing' ? 'Syncing...' : 'Sync Now'}
              </button>
            </div>
          </div>
        )}

        {/* SLIM PHONE NOTIFICATION TOAST */}
        {hud.toast && (
          <div
            key={hud.toast.id}
            className="px-3.5 py-1.5 rounded-lg border text-[11px] font-medium text-[#f4f1eb] max-w-[92vw] text-center"
            style={{
              backgroundColor: 'rgba(13, 18, 23, 0.92)',
              borderColor:
                hud.toast.tone === 'cash'
                  ? 'rgba(232, 155, 60, 0.55)'
                  : hud.toast.tone === 'warn'
                    ? 'rgba(224, 83, 68, 0.55)'
                    : hud.toast.tone === 'op'
                      ? 'rgba(94, 200, 242, 0.55)'
                      : 'rgba(255, 255, 255, 0.16)',
            }}
          >
            {hud.toast.text}
          </div>
        )}

        {/* ACTIVE DRIFT COMBO CHIP (COMPACT) */}
        {showDriftCard && (
          <div
            className="px-4 py-1.5 rounded-lg border border-brand/60 text-center"
            style={{ backgroundColor: 'rgba(13, 18, 23, 0.90)' }}
          >
            <div className="flex items-baseline justify-center gap-2 font-mono-num">
              <span className="text-lg font-bold text-gold">
                +{Math.round(hud.driftScore * hud.driftMultiplier).toLocaleString()}
              </span>
              <span className="text-xs font-bold text-white">x{hud.driftMultiplier}</span>
              <span className="text-[10px] text-[#c6d3dc]">{hud.driftAngleDeg}°</span>
            </div>
            <div className="mt-1 w-32 h-1 bg-white/12 rounded-sm overflow-hidden mx-auto">
              <div
                className="h-full bg-brand"
                style={{ width: `${Math.round(hud.driftTimerRatio * 100)}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* DRAGGABLE & ZOOMABLE MINIMAP + WANTED STARS (TOP-RIGHT CORNER) */}
      <div
        className="fixed top-12 right-2.5 z-10 flex flex-col items-end gap-1.5 pointer-events-none"
        style={{ transform: `translate(${mapOffset.x}px, ${mapOffset.y}px)` }}
      >
        <div
          className="pointer-events-auto p-1.5 rounded-xl border border-white/14"
          style={{ backgroundColor: 'rgba(13, 18, 23, 0.90)' }}
        >
          {/* Drag Handle + Zoom Buttons */}
          <div
            onPointerDown={onMapDragStart}
            onPointerMove={onMapDragMove}
            onPointerUp={onMapDragEnd}
            onPointerCancel={onMapDragEnd}
            className="flex items-center justify-between gap-1 px-0.5 pb-1 cursor-grab active:cursor-grabbing text-[10px] font-mono-num text-muted"
            title="Drag to move minimap"
          >
            <span className="truncate max-w-[54px]">
              {calgaryQuadrant ? `${getCity(hud.mapId)?.code} ${calgaryQuadrant}` : mapInfo.name.split(' ')[0]}
            </span>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setMapZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))));
                }}
                className="px-1 rounded bg-white/8 hover:bg-white/16 text-white cursor-pointer"
                title="Zoom Out Minimap"
              >
                −
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setMapZoom((z) => Math.min(2.5, Number((z + 0.5).toFixed(1))));
                }}
                className="px-1 rounded bg-white/8 hover:bg-white/16 text-white cursor-pointer"
                title="Zoom In Minimap"
              >
                +
              </button>
            </div>
          </div>

          <MiniMap hud={hud} roads2D={roads2D} riverBands={riverBands} landmarks={landmarks} zoom={mapZoom} onOpenMap={onOpenMap}
            className={`rounded-lg block cursor-pointer ${getCity(hud.mapId) ? 'w-[132px] h-[132px] [@media(max-height:480px)]:w-[72px] [@media(max-height:480px)]:h-[72px]' : 'w-[106px] h-[106px]'}`}
          />
          {getCity(hud.mapId) && (
            <div className="w-[132px] [@media(max-height:480px)]:w-[72px] pt-1 leading-tight">
              <div className="text-[11px] font-bold text-text truncate">{hud.street || 'Off street'}</div>
              <div className="text-[8px] text-[#8fa2af] whitespace-nowrap">
                © OpenStreetMap<span className="[@media(max-height:480px)]:hidden"> contributors</span>
              </div>
            </div>
          )}
        </div>

        {/* GTA 5-Star Wanted Level */}
        {hud.wantedLevel > 0 && (
          <div
            className="px-2 py-1 rounded-lg border border-danger/60 text-xs tracking-wider"
            style={{ backgroundColor: 'rgba(13, 18, 23, 0.92)' }}
            aria-label={`Wanted level ${hud.wantedLevel} of 5`}
          >
            {[1, 2, 3, 4, 5].map((idx) => (
              <span key={idx} className={idx <= hud.wantedLevel ? 'text-gold' : 'text-white/20'}>
                ★
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="fixed top-2 left-2.5 z-20">
        <SpawnMenu current={hud.mapId} onSpawn={onSpawn} />
      </div>

      {/* CONTEXTUAL PROMPTS & ACTIVE MISSION (BOTTOM-LEFT, CLEARS TOUCH JOYSTICK/ARROWS) */}
      <div
        className={`fixed left-2.5 z-10 flex flex-col gap-1.5 max-w-[235px] pointer-events-none ${
          touchControlsEnabled ? 'bottom-[194px]' : 'bottom-16'
        }`}
      >
        {hud.activeMission && (
          <div
            className="pointer-events-auto px-3 py-2 rounded-xl border border-white/12 text-[11px]"
            style={{ backgroundColor: 'rgba(13, 18, 23, 0.90)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-gold truncate">{hud.activeMission.title}</span>
              <button
                type="button"
                onClick={onCancelMission}
                className="text-muted hover:text-white cursor-pointer"
                title="Cancel contract"
              >
                ✕
              </button>
            </div>
            <div className="flex items-center justify-between text-[#d6dfe5] mt-0.5 font-mono-num">
              <span className="mr-1">{hud.activeMission.objective}</span>
              <span className="font-bold text-white shrink-0">
                {hud.activeMission.progress}/{hud.activeMission.target}
              </span>
            </div>
            {hud.activeMission.timeRemaining !== null && (
              <div className="text-[10px] font-mono-num text-[#d9b682] mt-0.5">
                ⏱ {hud.activeMission.timeRemaining}s
              </div>
            )}
          </div>
        )}

        {hud.nearVendor && (
          <button
            type="button"
            onClick={onOpenVendor}
            className="pointer-events-auto self-start px-3 py-1.5 rounded-lg bg-gold text-ink text-xs font-bold cursor-pointer"
          >
            {hud.nearVendor.icon} {hud.nearVendor.name} [E]
          </button>
        )}
        {hud.isOnFoot && hud.nearVehicle && (
          <button
            type="button"
            onClick={onToggleOnFoot}
            className="pointer-events-auto self-start px-3 py-1.5 rounded-lg bg-info text-ink text-xs font-bold cursor-pointer"
          >
            🚗 Enter Car [E/V]
          </button>
        )}
        {hud.isOnFoot && !hud.nearVehicle && hud.nearStealableCar && (
          <button
            type="button"
            onClick={onToggleOnFoot}
            className="pointer-events-auto self-start px-3 py-1.5 rounded-lg bg-brand text-ink text-xs font-bold cursor-pointer"
          >
            🔑 Jack Car [E/V]
          </button>
        )}
        {hud.nearGarage && (
          <button
            type="button"
            onClick={() => onOpenGarage('vehicles')}
            className="pointer-events-auto self-start px-3 py-1.5 rounded-lg bg-brand text-ink text-xs font-bold cursor-pointer"
          >
            🔧 Garage Bay [G/E]
          </button>
        )}
      </div>

      {/* BOTTOM PHONE BAR + SLIDE-UP 403 SMARTPHONE APP DRAWER */}
      <div className="w-full px-2 pb-2 flex items-end justify-between gap-2">
        {/* Bottom-Left Compact Telemetry Chip (Speed / Nitro OR On-Foot Ammo) */}
        <div
          className="pointer-events-auto px-2.5 sm:px-3 py-2 rounded-xl border border-white/14 flex items-center gap-2 sm:gap-3 shrink-0"
          style={{ backgroundColor: 'rgba(13, 18, 23, 0.90)' }}
        >
          {hud.isOnFoot ? (
            <>
              <button
                type="button"
                onClick={onCycleWeapon}
                title="Switch Weapon"
                className="text-left leading-tight cursor-pointer pr-1"
              >
                <div className="text-[11px] sm:text-xs font-bold text-text whitespace-nowrap flex items-center gap-1">
                  <span>{onFootWeapon.name.split(' ')[0]}</span>
                  <span className="text-[10px] text-brand">⇄</span>
                </div>
                <div className="text-[10px] font-mono-num text-muted">
                  {hud.isReloading ? 'Reload...' : `${hud.onFootAmmo}/${hud.onFootMagSize} RDS`}
                </div>
              </button>
              <button
                type="button"
                onClick={onReloadWeapon}
                disabled={hud.isReloading || hud.onFootAmmo >= hud.onFootMagSize}
                className="px-2 py-1 rounded bg-white/10 hover:bg-white/18 disabled:opacity-40 text-[11px] font-bold text-white cursor-pointer"
              >
                🔄 [R]
              </button>
            </>
          ) : (
            <>
              <div className="flex items-baseline gap-1 font-mono-num">
                <span className="text-lg sm:text-xl font-extrabold text-text leading-none">{hud.speedKmh}</span>
                <span className="text-[9px] sm:text-[10px] text-[#95a8b5]">km/h</span>
              </div>
              <div className="w-10 sm:w-16 flex flex-col gap-0.5">
                <div className="text-[9px] font-mono-num text-muted flex justify-between">
                  <span>N2O</span>
                  <span className="hidden sm:inline">{hud.nitro}%</span>
                </div>
                <div className="h-1.5 rounded-sm bg-white/12 overflow-hidden">
                  <div className="h-full bg-brand" style={{ width: `${hud.nitro}%` }} />
                </div>
              </div>
              <div className="hidden sm:block text-[10px] font-mono-num text-soft border-l border-white/10 pl-2.5 whitespace-nowrap">
                {vehicleWeapon.name}
              </div>
            </>
          )}
        </div>

        {/* Bottom-Right: Compact 403 Smartphone Frame Launcher */}
        <div className="flex flex-col items-end gap-1.5">
          {phoneOpen && (
            <PhoneMenu
              className="fixed z-20 right-2 bottom-[58px] w-[258px] max-w-[92vw] max-h-[calc(100dvh-66px)]"
              hud={hud} gitSync={gitSync} clockText={clockText} touchControlsEnabled={touchControlsEnabled}
              onClose={() => setPhoneOpen(false)} onToggleOnFoot={onToggleOnFoot} onToggleCamera={onToggleCamera} onOpenPhoto={onOpenPhoto}
              onOpenGarage={onOpenGarage} onOpenMap={onOpenMap} onSyncGitHub={onSyncGitHub} onToggleMute={onToggleMute}
              onToggleTouchControls={onToggleTouchControls} onOpenPause={onOpenPause} onOpenControls={onOpenControls}
            />
          )}

          {/* Always-Accessible Quick Switch Bar: Exit/Enter Vehicle + Camera View Switch + Phone */}
          <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={onToggleOnFoot}
              className={`px-2 sm:px-2.5 py-2 rounded-xl border text-[11px] sm:text-xs font-bold cursor-pointer whitespace-nowrap ${
                hud.isOnFoot
                  ? 'border-info/60 text-info hover:bg-[#1a2933]'
                  : 'border-white/14 text-text hover:bg-raised'
              }`}
              style={{ backgroundColor: 'rgba(13, 18, 23, 0.92)' }}
              title={hud.isOnFoot ? 'Enter / Carjack Vehicle (E or V)' : 'Exit Vehicle On Foot (E or V)'}
            >
              {hud.isOnFoot ? (hud.nearVehicle ? '🚗 Enter' : hud.nearStealableCar ? '🔑 Jack' : '🚗 Car') : '🚶 Exit'}
            </button>
            <button
              type="button"
              onClick={onToggleCamera}
              className="px-2 sm:px-2.5 py-2 rounded-xl border border-white/14 text-[11px] sm:text-xs font-bold text-text hover:bg-raised cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: 'rgba(13, 18, 23, 0.92)' }}
              title="Switch Camera View: Follow / Hood / Iso (C)"
            >
              🎥 {hud.cameraMode === 'chase' ? 'Follow' : hud.cameraMode === 'hood' ? (hud.isOnFoot ? 'FPS' : 'Hood') : 'Iso'}
            </button>
            <button
              type="button"
              onClick={onOpenPhoto}
              className="hidden sm:inline-flex px-2.5 py-2 rounded-xl border border-white/14 text-xs font-bold text-text hover:bg-raised cursor-pointer"
              style={{ backgroundColor: 'rgba(13, 18, 23, 0.90)' }}
              title="Cinematic Photo Mode (P)"
            >
              📷
            </button>
            <button
              type="button"
              onClick={() => setPhoneOpen((p) => !p)}
              className={`px-2.5 sm:px-3.5 py-2 rounded-xl border text-[11px] sm:text-xs font-bold cursor-pointer whitespace-nowrap ${
                phoneOpen
                  ? 'bg-brand border-brand text-ink'
                  : 'border-white/14 text-text hover:bg-raised'
              }`}
              style={!phoneOpen ? { backgroundColor: 'rgba(13, 18, 23, 0.92)' } : undefined}
            >
              {phoneOpen ? '📱 Close' : '📱 Phone'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
