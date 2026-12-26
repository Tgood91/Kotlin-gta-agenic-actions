import React, { useEffect, useState } from 'react';
import { Camera, LogOut, Menu, X } from 'lucide-react';
import { getMapInfo } from '../game/catalog';
import { getCity } from '../game/downtown';
import { getOnFootWeaponSpec } from '../game/onFootWeapons';
import { HudProps } from './Hud';
import { MiniMap } from './MiniMap';
import { PhoneMenu } from './PhoneMenu';
import { SpawnMenu } from './SpawnMenu';

const TOAST_BORDER: Record<string, string> = { cash: 'border-brand', warn: 'border-danger', op: 'border-info' };
/** Messages name keys, as in "(E/V to re-enter)"; there are none on a touch screen */
const KEY_HINT = /\s*\((?:E\/V|[A-Z]\b)[^)]*\)| or H$/;
const panel = 'rounded-xl border border-white/15 bg-hud';
const iconButton = `${panel} pointer-events-auto min-h-11 px-3 flex items-center gap-1.5 text-xs font-bold text-text active:bg-raised`;
const prompt = 'pointer-events-auto min-h-12 px-4 rounded-full text-sm font-bold text-ink flex items-center gap-2 active:scale-95 transition-transform';

/**
 * HUD for touch screens. Status and menus stay at the top, because in-app browsers put
 * their own bar over the bottom edge. The lower part belongs to the thumbs (MobileControls).
 */
export const MobileHud: React.FC<HudProps> = (props) => {
  const { hud, onToggleOnFoot, onToggleCamera, onCycleWeapon, onOpenGarage, onOpenVendor, onCancelMission } = props;
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [clockText, setClockText] = useState('');
  useEffect(() => {
    const show = () => setClockText(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    show();
    const id = window.setInterval(show, 30000);
    return () => window.clearInterval(id);
  }, []);

  const hp = Math.max(0, Math.min(100, Math.round((hud.hp / Math.max(1, hud.maxHp)) * 100)));
  const gun = getOnFootWeaponSpec(hud.equippedOnFootWeapon);
  const city = getCity(hud.mapId);
  const camera = hud.cameraMode === 'chase' ? 'Follow' : hud.cameraMode === 'iso' ? 'Above' : hud.isOnFoot ? 'First person' : 'Hood';
  const mission = hud.activeMission;

  return (
    <div className={`mobile-hud fixed inset-0 ${phoneOpen ? 'z-20' : 'z-10'} pointer-events-none overflow-hidden`}>
      {hud.isOnFoot && hud.cameraMode === 'hood' && !hud.isWrecked && (
        <div aria-hidden data-testid="crosshair" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-6 [&>i]:absolute [&>i]:bg-white [&>i]:shadow-[0_0_2px_#000]">
          <i className="left-0 top-[11px] w-2 h-0.5" />
          <i className="right-0 top-[11px] w-2 h-0.5" />
          <i className="top-0 left-[11px] h-2 w-0.5" />
          <i className="bottom-0 left-[11px] h-2 w-0.5" />
        </div>
      )}

      {hud.isWrecked && (
        <div role="status" className="absolute inset-0 z-20 flex items-center justify-center">
          <div className="w-full py-6 text-center border-y border-danger bg-hud">
            <div className="font-display text-5xl font-extrabold tracking-[0.22em] text-danger">WASTED</div>
            <div className="text-xs text-soft mt-2">Back at the garage in a moment. Wanted level cleared.</div>
          </div>
        </div>
      )}

      <div className="absolute inset-x-2 top-2 flex items-start justify-between gap-2">
        {/* Left: what the player checks while moving */}
        <div className="flex flex-col items-start gap-2 min-w-0">
          <div className={`${panel} px-3 py-2 w-[148px]`}>
            {hud.isOnFoot ? (
              <button type="button" onClick={onCycleWeapon} aria-label={`${gun.name}. Tap for the next weapon`} className="pointer-events-auto w-full min-h-11 text-left">
                <span className="block font-mono-num text-xl font-bold leading-none text-text">
                  {hud.isReloading ? 'Reload' : <>{hud.onFootAmmo}<span className="text-sm text-muted">/{hud.onFootMagSize}</span></>}
                </span>
                <span className="flex justify-between gap-1 mt-1 text-xs font-semibold text-soft"><span className="truncate">{gun.name}</span><span aria-hidden className="text-brand">⇄</span></span>
              </button>
            ) : (
              <div className="font-mono-num text-3xl font-bold leading-none text-text">{hud.speedKmh}<span className="text-xs text-muted ml-1">km/h</span></div>
            )}
            <div role="meter" aria-label="Health" aria-valuemin={0} aria-valuemax={100} aria-valuenow={hp} className="mt-2 h-2 rounded-full bg-white/15 overflow-hidden">
              <div className={`h-full rounded-full ${hp > 35 ? 'bg-ok' : 'bg-danger'}`} style={{ width: `${hp}%` }} />
            </div>
            <div className="mt-1.5 flex justify-between text-xs font-bold text-text">
              <span>{hud.cash.toLocaleString()} <span className="text-brand">Silver</span></span>
              {hud.hasTeflonArmour && <span role="img" aria-label="Teflon armour on">🛡</span>}
            </div>
          </div>
          {hud.wantedLevel > 0 && (
            <div role="img" aria-label={`Wanted level ${hud.wantedLevel} of 5`} className={`${panel} px-2.5 py-1 text-sm tracking-wider`}>
              {[1, 2, 3, 4, 5].map((n) => <span key={n} className={n <= hud.wantedLevel ? 'text-gold' : 'text-white/25'}>★</span>)}
            </div>
          )}
          <SpawnMenu current={hud.mapId} onSpawn={props.onSpawn} />
          {mission && (
            <div className={`${panel} pl-3 pr-1 py-1 w-[190px] flex items-center gap-1 text-xs text-text`}>
              <div className="min-w-0 flex-1 py-1">
                <div className="font-bold text-gold truncate">{mission.title}</div>
                <div>{mission.objective}</div>
                <div className="font-mono-num font-bold">
                  {mission.progress}/{mission.target}{mission.timeRemaining !== null && ` · ${mission.timeRemaining}s left`}
                </div>
              </div>
              <button type="button" onClick={onCancelMission} aria-label={`Cancel ${mission.title}`} className="pointer-events-auto w-11 h-11 shrink-0 flex items-center justify-center text-muted"><X className="w-4 h-4" /></button>
            </div>
          )}
        </div>

        {/* Right: menu, quick actions and map */}
        <div className="flex flex-col short:flex-row-reverse items-end short:items-start gap-2">
          <div className="flex gap-2 short:flex-col short:items-end">
            <button type="button" onClick={onToggleCamera} aria-label={`Camera: ${camera}. Tap to change`} className={`${iconButton} short:order-2`}><Camera className="w-5 h-5" /></button>
            {/* On foot, a prompt appears next to a car instead */}
            {!hud.isOnFoot && (
              <button type="button" onClick={onToggleOnFoot} aria-label="Get out" className={`${iconButton} short:order-3`}>
                <LogOut className="w-5 h-5" /><span className="max-[359px]:hidden">Get out</span>
              </button>
            )}
            <button type="button" aria-expanded={phoneOpen} aria-label={phoneOpen ? 'Close menu' : 'Open menu'} onClick={() => setPhoneOpen((o) => !o)} className={`${iconButton} short:order-1`}>
              {phoneOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
          <div className={`${panel} p-1.5 w-[124px] short:w-[96px]`}>
            <div className="relative">
              <MiniMap hud={hud} roads2D={props.roads2D} riverBands={props.riverBands} landmarks={props.landmarks} zoom={zoom} onOpenMap={props.onOpenMap} className="pointer-events-auto block w-full aspect-square rounded-lg" />
              <button type="button" onClick={() => setZoom((z) => (z >= 2.5 ? 1 : z + 0.75))} aria-label="Zoom the small map" className="pointer-events-auto absolute right-0 bottom-0 w-11 h-11 flex items-end justify-end p-1">
                <span className="w-7 h-7 rounded-md bg-hud border border-white/20 text-sm font-bold text-text flex items-center justify-center">{zoom >= 2.5 ? '−' : '+'}</span>
              </button>
            </div>
            <div className="pt-1 text-xs font-bold text-text truncate">{city ? hud.street || 'Off street' : getMapInfo(hud.mapId).name}</div>
            {city && <div className="text-[9px] leading-tight text-muted">© OpenStreetMap contributors</div>}
          </div>
        </div>
      </div>

      {/* Messages above, prompts below: clear of the top panels and of the thumbs */}
      <div className="mobile-middle absolute inset-x-4 flex flex-col items-center gap-2 text-center">
        {hud.toast && (
          <div key={hud.toast.id} role="status" className={`px-4 py-2 rounded-xl border bg-hud text-sm font-medium text-text max-w-[340px] ${TOAST_BORDER[hud.toast.tone] ?? 'border-white/20'}`}>{hud.toast.text.replace('Phone menu', '☰ menu').replace(KEY_HINT, '')}</div>
        )}
        {hud.driftScore > 0 && !hud.isOnFoot && (
          <div className="px-4 py-1.5 rounded-xl border border-brand bg-hud font-mono-num">
            <span className="text-xl font-bold text-gold">+{Math.round(hud.driftScore * hud.driftMultiplier).toLocaleString()}</span>
            <span className="text-sm font-bold text-text ml-2">x{hud.driftMultiplier}</span>
            <div className="mt-1 h-1 rounded-full bg-white/15 overflow-hidden"><div className="h-full bg-brand" style={{ width: `${Math.round(hud.driftTimerRatio * 100)}%` }} /></div>
          </div>
        )}
        <div className="flex-1" />
        {hud.nearVendor && <button type="button" onClick={onOpenVendor} className={`${prompt} bg-gold`}>{hud.nearVendor.icon} {hud.nearVendor.name}</button>}
        {hud.isOnFoot && hud.nearVehicle && <button type="button" onClick={onToggleOnFoot} className={`${prompt} bg-info`}>🚗 Get in your car</button>}
        {hud.isOnFoot && !hud.nearVehicle && hud.nearStealableCar && <button type="button" onClick={onToggleOnFoot} className={`${prompt} bg-brand`}>🔑 Take this car</button>}
        {hud.nearGarage && <button type="button" onClick={() => onOpenGarage('vehicles')} className={`${prompt} bg-brand`}>🔧 Open garage</button>}
      </div>

      {phoneOpen && (
        <PhoneMenu {...props} clockText={clockText} onClose={() => setPhoneOpen(false)} className="absolute right-2 top-[60px] short:right-[124px] short:top-2 w-[300px] max-w-[calc(100vw-16px)] max-h-[calc(100%-68px)] short:max-h-[calc(100%-16px)]" />
      )}
    </div>
  );
};
