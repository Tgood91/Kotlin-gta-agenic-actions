import React from 'react';
import { GitHubSyncReport } from '../game/githubSync';
import { GarageTab, HudSnapshot } from '../game/types';

export interface PhoneMenuProps {
  /** Where the menu sits; each HUD places its own */
  className: string;
  hud: HudSnapshot;
  gitSync: GitHubSyncReport;
  clockText: string;
  touchControlsEnabled: boolean;
  onClose: () => void;
  onToggleOnFoot: () => void;
  onToggleCamera: () => void;
  onOpenPhoto: () => void;
  onOpenGarage: (tab: GarageTab) => void;
  onOpenMap: () => void;
  onSyncGitHub: () => void;
  onToggleMute: () => void;
  onToggleTouchControls: () => void;
  onOpenPause: () => void;
  onOpenControls: () => void;
}

/** The 403 Phone: every menu in the game. Shared by the PC and mobile HUDs. */
export const PhoneMenu: React.FC<PhoneMenuProps> = ({
  className, hud, gitSync, clockText, touchControlsEnabled, onClose, onToggleOnFoot, onToggleCamera, onOpenPhoto,
  onOpenGarage, onOpenMap, onSyncGitHub, onToggleMute, onToggleTouchControls, onOpenPause, onOpenControls,
}) => {
  const syncDot = gitSync.state === 'syncing' ? '⏳' : gitSync.state === 'synced' ? '🟢' : '🟡';
  return (
    <div
      className={`${className} pointer-events-auto overflow-y-auto overscroll-contain alpine-scroll rounded-2xl border-2 border-white/18 p-2.5 space-y-2`}
      style={{ backgroundColor: 'rgba(13, 18, 23, 0.96)' }}
    >
      {/* Phone Notch / Header */}
      <div className="flex items-center justify-between px-1 pb-1.5 border-b border-white/10 text-[11px] font-mono-num">
        <span className="font-bold text-text">📱 403 Phone</span>
        <span className="text-muted">{clockText} · 5G</span>
      </div>

      {/* 4x2 Smartphone App Icon Grid (Emojis per Calgary GTA style rule) */}
      <div className="grid grid-cols-3 gap-1.5 text-[11px] font-semibold">
        <button
          type="button"
          onClick={onToggleOnFoot}
          className="py-2 px-1 rounded-xl bg-white/8 hover:bg-white/16 text-text flex flex-col items-center gap-0.5 cursor-pointer"
        >
          <span className="text-base">{hud.isOnFoot ? '🚗' : '🚶'}</span>
          <span>{hud.isOnFoot ? 'Enter' : 'Exit'}</span>
        </button>
        <button
          type="button"
          onClick={onToggleCamera}
          className="py-2 px-1 rounded-xl bg-white/8 hover:bg-white/16 text-text flex flex-col items-center gap-0.5 cursor-pointer"
        >
          <span className="text-base">🎥</span>
          <span>
            {hud.cameraMode === 'chase'
              ? 'Follow'
              : hud.cameraMode === 'hood'
                ? hud.isOnFoot
                  ? 'FPS'
                  : 'Hood'
                : 'Iso'}
          </span>
        </button>
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenPhoto();
          }}
          className="py-2 px-1 rounded-xl bg-white/8 hover:bg-white/16 text-text flex flex-col items-center gap-0.5 cursor-pointer"
        >
          <span className="text-base">📷</span>
          <span>Photo</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenGarage('weapons');
          }}
          className="py-2 px-1 rounded-xl bg-white/8 hover:bg-white/16 text-text flex flex-col items-center gap-0.5 cursor-pointer"
        >
          <span className="text-base">🔧</span>
          <span>Garage</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenGarage('marketplace');
          }}
          className="py-2 px-1 rounded-xl bg-brand/20 hover:bg-brand/32 border border-brand/40 text-[#f7ca86] flex flex-col items-center gap-0.5 cursor-pointer"
        >
          <span className="text-base">🛒</span>
          <span>Market</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenGarage('ops');
          }}
          className="py-2 px-1 rounded-xl bg-white/8 hover:bg-white/16 text-text flex flex-col items-center gap-0.5 cursor-pointer"
        >
          <span className="text-base">📋</span>
          <span>Ops</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenMap();
          }}
          className="py-2 px-1 rounded-xl bg-white/8 hover:bg-white/16 text-text flex flex-col items-center gap-0.5 cursor-pointer"
        >
          <span className="text-base">🗺</span>
          <span>Maps</span>
        </button>
        <button
          type="button"
          onClick={onSyncGitHub}
          className="py-2 px-1 rounded-xl bg-white/8 hover:bg-white/16 text-text flex flex-col items-center gap-0.5 cursor-pointer"
        >
          <span className="text-base">{syncDot}</span>
          <span>{gitSync.state === 'syncing' ? 'Sync...' : 'Git Sync'}</span>
        </button>
        <button
          type="button"
          onClick={onToggleMute}
          className="py-2 px-1 rounded-xl bg-white/8 hover:bg-white/16 text-text flex flex-col items-center gap-0.5 cursor-pointer"
        >
          <span className="text-base">{hud.muted ? '🔇' : '🔊'}</span>
          <span>{hud.muted ? 'Muted' : 'Sound'}</span>
        </button>
      </div>

      {/* Compact GitHub Sync Footnote */}
      <div className="px-1.5 py-1.5 rounded-lg bg-white/5 text-[10px] font-mono-num text-[#a6b8c5] leading-snug">
        <div className="truncate">{gitSync.message}</div>
        <div className="text-[#8195a3]">
          {gitSync.vendorCount} vendors · {gitSync.vehicleCount} cars · {gitSync.firearmCount} guns
        </div>
      </div>

      <button
        type="button"
        onClick={onToggleTouchControls}
        className={`w-full py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
          touchControlsEnabled
            ? 'bg-brand/25 border border-brand/50 text-[#f7ca86]'
            : 'bg-white/10 hover:bg-white/16 text-white'
        }`}
      >
        🎮 Touch Pad: {touchControlsEnabled ? 'ON (two sticks)' : 'OFF'}
      </button>
      <button
        type="button"
        onClick={() => {
          onClose();
          onOpenPause();
        }}
        className="w-full py-1.5 rounded-lg bg-white/10 hover:bg-white/16 text-xs font-semibold text-white cursor-pointer"
      >
        ⏸ Pause &amp; Save Backup{touchControlsEnabled ? '' : ' [Esc]'}
      </button>
      <button
        type="button"
        onClick={() => {
          onClose();
          onOpenControls();
        }}
        className="w-full py-1.5 rounded-lg bg-white/10 hover:bg-white/16 text-xs font-semibold text-white cursor-pointer"
      >
        ⌨ Controls{touchControlsEnabled ? '' : ' [H]'}
      </button>
    </div>
  );
};
