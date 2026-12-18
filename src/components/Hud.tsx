import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Car,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Footprints,
  Map as MapIcon,
  Pause,
  RotateCw,
  Shield,
  ShoppingBag,
  Star,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { getMapInfo, getWeaponSpec } from '../game/catalog';
import { RoadSegment2D } from '../game/maps';
import { getOnFootWeaponSpec } from '../game/onFootWeapons';
import { GarageTab, HudSnapshot } from '../game/types';

interface HudProps {
  hud: HudSnapshot;
  roads2D: RoadSegment2D[];
  riverBands: Array<{ z: number; halfWidth: number; bridgeXs: number[] }>;
  onOpenGarage: (tab: GarageTab) => void;
  onOpenMap: () => void;
  onOpenPause: () => void;
  onToggleMute: () => void;
  onCancelMission: () => void;
  onToggleOnFoot: () => void;
  onToggleCamera: () => void;
  onReloadWeapon: () => void;
}

export const Hud: React.FC<HudProps> = ({
  hud,
  roads2D,
  riverBands,
  onOpenGarage,
  onOpenMap,
  onOpenPause,
  onToggleMute,
  onCancelMission,
  onToggleOnFoot,
  onToggleCamera,
  onReloadWeapon,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const miniMapRef = useRef<HTMLCanvasElement | null>(null);
  const mapInfo = getMapInfo(hud.mapId);
  const vehicleWeapon = getWeaponSpec(hud.equippedWeapon);
  const onFootWeapon = getOnFootWeaponSpec(hud.equippedOnFootWeapon);

  // Draw crisp 2D live mini-map radar
  useEffect(() => {
    const canvas = miniMapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const scale = (w * 0.45) / Math.max(100, hud.worldRadius);
    const toX = (wx: number) => w / 2 + wx * scale;
    const toY = (wz: number) => h / 2 + wz * scale;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#18222a';
    ctx.fillRect(0, 0, w, h);

    // Subtle boundary circle
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, hud.worldRadius * scale, 0, Math.PI * 2);
    ctx.stroke();

    // Water bands
    ctx.fillStyle = 'rgba(72, 152, 184, 0.55)';
    for (const band of riverBands) {
      ctx.fillRect(0, toY(band.z - band.halfWidth), w, band.halfWidth * 2 * scale);
    }

    // Road network
    ctx.fillStyle = 'rgba(216, 224, 232, 0.34)';
    for (const r of roads2D) {
      ctx.save();
      ctx.translate(toX(r.x), toY(r.z));
      ctx.rotate(-r.rotY);
      ctx.fillRect((-r.w * scale) / 2, (-r.l * scale) / 2, r.w * scale, r.l * scale);
      ctx.restore();
    }

    // Entities (garage, objectives, enemies, boss)
    for (const ent of hud.entities) {
      const ex = toX(ent.x);
      const ey = toY(ent.z);
      if (ent.kind === 'garage') {
        ctx.fillStyle = '#5ec8f2';
        ctx.fillRect(ex - 3.5, ey - 3.5, 7, 7);
      } else if (ent.kind === 'objective') {
        ctx.fillStyle = '#f5b041';
        ctx.beginPath();
        ctx.arc(ex, ey, 4.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (ent.kind === 'enemy' || ent.kind === 'boss') {
        ctx.fillStyle = ent.kind === 'boss' ? '#ff3b30' : '#ef6c57';
        ctx.beginPath();
        ctx.arc(ex, ey, ent.kind === 'boss' ? 5.2 : 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Player chevron
    const px = toX(hud.playerX);
    const py = toY(hud.playerZ);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-hud.playerHeading);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.2, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.2, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }, [hud, roads2D, riverBands]);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const showDriftCard = hud.driftScore > 0 && !hud.isOnFoot;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 md:p-5">
      {/* GTA WASTED OVERLAY */}
      {hud.isWrecked && (
        <div className="fixed inset-0 z-20 pointer-events-none flex items-center justify-center">
          <div
            className="w-full py-6 text-center border-y border-[#e05344]/60"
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

      {/* TOP PERIMETER BAR */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Silver, Rep, Health/Hull & Active Sector */}
        <div className="flex flex-col gap-2">
          <div
            className="px-4 py-2.5 rounded-lg border border-white/10 pointer-events-auto"
            style={{ backgroundColor: 'rgba(15, 21, 26, 0.88)' }}
          >
            <div className="flex items-center gap-3 text-sm font-mono-num">
              <span className="text-[#dce4eb] font-bold">
                {hud.cash.toLocaleString()} <span className="text-[#f0b254]">Silver</span>
              </span>
              <span className="text-white/25" aria-hidden="true">·</span>
              <span className="text-[#c6d6e2] font-semibold">{hud.rep} Rep</span>
              <span className="text-white/25" aria-hidden="true">·</span>
              <span className="text-xs text-[#9cb0be] font-sans font-medium">{mapInfo.name}</span>
            </div>
            {/* Health / Hull bar + Teflon Vest status */}
            <div className="mt-2 flex items-center gap-2.5 flex-wrap">
              <span className="text-[11px] text-[#9cb0be] w-8">
                {hud.isOnFoot ? 'HP' : 'Hull'}
              </span>
              <div className="w-36 h-1.5 rounded-sm bg-white/10 overflow-hidden">
                <div
                  className="h-full transition-transform duration-100 origin-left"
                  style={{
                    width: `${hpPct}%`,
                    backgroundColor: hpPct > 35 ? '#4ea876' : '#e05344',
                  }}
                />
              </div>
              <span className="text-[11px] font-mono-num text-[#d7e0e6]">
                {hud.hp}/{hud.maxHp}
              </span>
              {hud.hasTeflonArmour && (
                <span className="flex items-center gap-1 text-[11px] font-mono-num text-[#7cc6e8] pl-1">
                  <Shield className="w-3 h-3" />
                  <span>Teflon -32%</span>
                </span>
              )}
            </div>
          </div>

          {/* Active Job or Tactical Op Tracker */}
          {hud.activeMission && (
            <div
              className="px-4 py-2.5 rounded-lg border border-white/12 max-w-xs pointer-events-auto"
              style={{ backgroundColor: 'rgba(15, 21, 26, 0.9)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#f0b254]">
                  {hud.activeMission.kind === 'op' ? 'Tactical Op' : 'Active Job'} · {hud.activeMission.title}
                </span>
                <button
                  type="button"
                  onClick={onCancelMission}
                  title="Cancel contract"
                  className="text-[#9cb0be] hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="mt-1 flex items-center justify-between text-xs text-[#d6dfe5]">
                <span>{hud.activeMission.objective}</span>
                <span className="font-mono-num font-bold text-white ml-2">
                  {hud.activeMission.progress.toLocaleString()}/{hud.activeMission.target.toLocaleString()}
                </span>
              </div>
              {hud.activeMission.timeRemaining !== null && (
                <div className="mt-1 text-[11px] font-mono-num text-[#d9b682]">
                  Time Left: {hud.activeMission.timeRemaining}s
                </div>
              )}
            </div>
          )}

          {/* Contextual GTA Vehicle / Garage Prompts */}
          {hud.isOnFoot && hud.nearVehicle && (
            <button
              type="button"
              onClick={onToggleOnFoot}
              className="self-start px-3.5 py-2 rounded-lg bg-[#5ec8f2] hover:bg-[#7bd5f7] text-[#11171c] text-xs font-bold pointer-events-auto cursor-pointer transition-colors"
            >
              Press V / E — Enter Your Vehicle
            </button>
          )}
          {hud.isOnFoot && !hud.nearVehicle && hud.nearStealableCar && (
            <button
              type="button"
              onClick={onToggleOnFoot}
              className="self-start px-3.5 py-2 rounded-lg bg-[#e89b3c] hover:bg-[#f2aa4e] text-[#11171c] text-xs font-bold pointer-events-auto cursor-pointer transition-colors"
            >
              Press V / E — Commandeer Street Car
            </button>
          )}
          {hud.nearGarage && (
            <button
              type="button"
              onClick={() => onOpenGarage('vehicles')}
              className="self-start px-3.5 py-2 rounded-lg bg-[#e89b3c] hover:bg-[#f2aa4e] text-[#11171c] text-xs font-bold pointer-events-auto cursor-pointer transition-colors"
            >
              Inside Garage Bay — Press E / G (Pay &apos;n&apos; Spray + Shop)
            </button>
          )}
        </div>

        {/* Top-Center: Drift Combo Meter & Notifications */}
        <div className="flex flex-col items-center gap-2">
          {showDriftCard && (
            <div
              className="px-5 py-2.5 rounded-lg border border-[#e89b3c]/50 text-center"
              style={{ backgroundColor: 'rgba(15, 21, 26, 0.9)' }}
            >
              <div className="flex items-baseline justify-center gap-2.5 font-mono-num">
                <span className="text-xl font-bold text-[#f5b041]">
                  +{Math.round(hud.driftScore * hud.driftMultiplier).toLocaleString()}
                </span>
                <span className="text-sm font-bold text-white">x{hud.driftMultiplier}</span>
              </div>
              <div className="text-[11px] font-mono-num text-[#c6d3dc] mt-0.5">
                {hud.driftAngleDeg}° Slip · {hud.driftDurationSec.toFixed(1)}s Drift
              </div>
              <div className="mt-1.5 w-40 h-1 bg-white/12 rounded-sm overflow-hidden">
                <div
                  className="h-full bg-[#e89b3c]"
                  style={{ width: `${Math.round(hud.driftTimerRatio * 100)}%` }}
                />
              </div>
            </div>
          )}

          {hud.toast && (
            <div
              key={hud.toast.id}
              className="px-4 py-2 rounded-lg border text-xs font-medium text-[#f4f1eb]"
              style={{
                backgroundColor: 'rgba(15, 21, 26, 0.92)',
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
        </div>

        {/* Top-Right: Compact Live Sector Mini-Map + GTA 5-Star Wanted Level */}
        <div className="flex flex-col items-end gap-2">
          <div
            className="p-2 rounded-lg border border-white/12 pointer-events-auto cursor-pointer"
            style={{ backgroundColor: 'rgba(15, 21, 26, 0.88)' }}
            onClick={onOpenMap}
            title="Open Full World Map & Satellite Survey (M)"
          >
            <canvas ref={miniMapRef} width={124} height={124} className="rounded block" />
            <div className="mt-1 flex items-center justify-between text-[10px] text-[#9fb2bf] px-0.5">
              <span className="truncate max-w-[82px]">{mapInfo.name}</span>
              <span className="font-mono-num text-[#e89b3c]">[M]</span>
            </div>
          </div>

          {hud.wantedLevel > 0 && (
            <div
              className="px-3 py-1.5 rounded-lg border border-[#e05344]/55 flex items-center gap-1"
              style={{ backgroundColor: 'rgba(15, 21, 26, 0.92)' }}
              aria-label={`Wanted level ${hud.wantedLevel} of 5`}
            >
              {[1, 2, 3, 4, 5].map((starIdx) => (
                <Star
                  key={starIdx}
                  className={`w-4 h-4 ${
                    starIdx <= hud.wantedLevel
                      ? 'text-[#f5b041] fill-[#f5b041]'
                      : 'text-white/20'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM UNIFIED COLLAPSIBLE CONTROL & TELEMETRY DOCK */}
      <div className="flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          className="pointer-events-auto mb-1 px-3 py-1 rounded-t-md border border-b-0 border-white/12 text-[11px] text-[#c7d4dd] hover:text-white flex items-center gap-1 cursor-pointer"
          style={{ backgroundColor: 'rgba(15, 21, 26, 0.86)' }}
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{dockCollapsed ? 'Show Controls' : 'Hide Controls'}</span>
        </button>

        {!dockCollapsed && (
          <div
            className="pointer-events-auto w-full max-w-[1040px] px-4 py-2.5 rounded-xl border border-white/12 flex flex-wrap items-center justify-between gap-3"
            style={{ backgroundColor: 'rgba(15, 21, 26, 0.90)' }}
          >
            {/* Left Telemetry: On-Foot Loadout OR Vehicle Speedometer + Mounted Turret */}
            {hud.isOnFoot ? (
              <div className="flex items-center gap-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#7cc6e8]">
                  <Footprints className="w-4 h-4" />
                  <span>On Foot</span>
                </div>

                <div className="flex flex-col gap-0.5 border-l border-white/10 pl-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#f3efe8]">
                    <Crosshair className="w-3.5 h-3.5 text-[#e89b3c]" />
                    <span className="whitespace-nowrap">{onFootWeapon.name}</span>
                  </div>
                  <div className="text-[11px] font-mono-num text-[#b8c6d0] flex items-center gap-2">
                    <span>
                      {hud.isReloading
                        ? 'Reloading...'
                        : `${hud.onFootAmmo} / ${hud.onFootMagSize} RDS`}
                    </span>
                    <span className="text-white/25">·</span>
                    <span className="text-[#9cb0be]">1–7 Switch</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onReloadWeapon}
                  disabled={hud.isReloading || hud.onFootAmmo >= hud.onFootMagSize}
                  className="px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/14 disabled:opacity-40 text-xs font-semibold text-[#e6edf2] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <RotateCw className="w-3.5 h-3.5 text-[#e89b3c]" />
                  <span>Reload (R)</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-4">
                <div className="flex items-baseline gap-1 font-mono-num min-w-[74px]">
                  <span className="text-2xl font-bold text-[#f6f3ed] leading-none">{hud.speedKmh}</span>
                  <span className="text-[11px] text-[#95a8b5]">km/h</span>
                </div>

                <div className="flex flex-col gap-1 w-24">
                  <div className="flex justify-between text-[10px] text-[#9eb1be] font-mono-num">
                    <span>Nitro</span>
                    <span>{hud.nitro}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-sm bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-[#e89b3c]"
                      style={{ width: `${hud.nitro}%` }}
                    />
                  </div>
                </div>

                {/* Active Mounted Weapon */}
                <div className="hidden sm:flex flex-col gap-1 border-l border-white/10 pl-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-[#e9eef2]">
                    <Crosshair className="w-3.5 h-3.5 text-[#e89b3c]" />
                    <span className="whitespace-nowrap">{vehicleWeapon.name}</span>
                  </div>
                  <div className="h-1 w-28 rounded-sm bg-white/10 overflow-hidden">
                    <div
                      className="h-full"
                      style={{
                        width: `${Math.round(hud.weaponCooldownRatio * 100)}%`,
                        backgroundColor: vehicleWeapon.color,
                      }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Action Buttons (Exit/Enter Car, Chase/Iso Cam, Garage, Lua Market, Ops, Maps, Audio, Pause) */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={onToggleOnFoot}
                className="px-2.5 py-1.5 rounded-lg bg-[#5ec8f2]/18 hover:bg-[#5ec8f2]/28 border border-[#5ec8f2]/35 text-xs font-semibold text-[#cdeefb] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {hud.isOnFoot ? <Car className="w-3.5 h-3.5" /> : <Footprints className="w-3.5 h-3.5" />}
                <span>{hud.isOnFoot ? 'Enter (V)' : 'Exit Car (V)'}</span>
              </button>
              <button
                type="button"
                onClick={onToggleCamera}
                title="Switch between GTA 3D Chase Camera and Isometric Camera (C)"
                className="px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/14 text-xs font-semibold text-[#f3efe8] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Camera className="w-3.5 h-3.5 text-[#e89b3c]" />
                <span>{hud.cameraMode === 'chase' ? 'Chase (C)' : 'Iso (C)'}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenGarage('weapons')}
                className="px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/14 text-xs font-semibold text-[#f3efe8] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Wrench className="w-3.5 h-3.5 text-[#e89b3c]" />
                <span>Garage</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenGarage('marketplace')}
                className="px-3 py-1.5 rounded-lg bg-[#e89b3c]/20 hover:bg-[#e89b3c]/32 border border-[#e89b3c]/35 text-xs font-semibold text-[#f7ca86] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ShoppingBag className="w-3.5 h-3.5 text-[#e89b3c]" />
                <span>Lua Market</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenGarage('ops')}
                className="px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/14 text-xs font-semibold text-[#f3efe8] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Jobs &amp; Ops
              </button>
              <button
                type="button"
                onClick={onOpenMap}
                className="px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/14 text-xs font-semibold text-[#f3efe8] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <MapIcon className="w-3.5 h-3.5 text-[#7cc6e8]" />
                <span>Maps</span>
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                title={hud.muted ? 'Unmute Audio' : 'Mute Audio'}
                className="p-2 rounded-lg bg-white/8 hover:bg-white/14 text-[#d8e0e6] hover:text-white transition-colors cursor-pointer"
              >
                {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={onOpenPause}
                title="Pause (Esc)"
                className="p-2 rounded-lg bg-white/8 hover:bg-white/14 text-[#d8e0e6] hover:text-white transition-colors cursor-pointer"
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
