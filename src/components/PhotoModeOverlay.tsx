import React, { useEffect, useState } from 'react';
import { getPhotoFilterPreset, PHOTO_FILTERS } from '../game/photoPostFx';
import { PhotoSettings } from '../game/types';

interface PhotoModeOverlayProps {
  settings: PhotoSettings;
  isSoftwareGl: boolean;
  onChange: (next: PhotoSettings) => void;
  onAutoFocus: () => void;
  onResetCamera: () => void;
  onZoom: (delta: number) => void;
  onCapture: () => string;
  onExit: () => void;
}

type PhotoDockTab = 'filters' | 'lens' | 'grade';

export const PhotoModeOverlay: React.FC<PhotoModeOverlayProps> = ({
  settings,
  isSoftwareGl,
  onChange,
  onAutoFocus,
  onResetCamera,
  onZoom,
  onCapture,
  onExit,
}) => {
  const [activeTab, setActiveTab] = useState<PhotoDockTab>('filters');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [flashActive, setFlashActive] = useState(false);
  const [lastShotUrl, setLastShotUrl] = useState<string | null>(null);
  const [shotCount, setShotCount] = useState(0);

  const activePreset = getPhotoFilterPreset(settings.filter);

  const update = <K extends keyof PhotoSettings>(key: K, value: PhotoSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  const triggerDownload = (dataUrl: string) => {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `calgary-gta-photo-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSnap = () => {
    setFlashActive(true);
    window.setTimeout(() => setFlashActive(false), 160);
    const dataUrl = onCapture();
    setLastShotUrl(dataUrl);
    setShotCount((c) => c + 1);
    triggerDownload(dataUrl);
  };

  // Convenient shutter (Space/Enter) & hide-UI (H) hotkeys inside Photo Mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.repeat) return;

      if (e.code === 'KeyH') {
        e.preventDefault();
        onChange({ ...settings, showUi: !settings.showUi });
      } else if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        handleSnap();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Approximate classic 35mm focal length from vertical FOV for authentic viewfinder readout
  const approxMm = Math.round(24 / Math.tan(((settings.fov * Math.PI) / 180) / 2) * 0.52);
  const approxFStop = settings.dofEnabled
    ? (1.4 + (1 - settings.aperture / 100) * 14.6).toFixed(1)
    : '16.0';

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden">
      {/* Software-WebGL fallback vignette overlay (GPU browsers bake this in GLSL) */}
      {isSoftwareGl && settings.vignette > 0 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 ${Math.round(80 + settings.vignette * 1.6)}px rgba(0, 0, 0, ${((settings.vignette / 100) * 0.85).toFixed(2)})`,
          }}
        />
      )}

      {/* Optional 2.39:1 Anamorphic Cinema Letterbox Bars (matched in PNG capture) */}
      {settings.letterbox && (
        <>
          <div className="fixed top-0 left-0 right-0 h-[10vh] max-h-[82px] bg-[#07090c] pointer-events-none" />
          <div className="fixed bottom-0 left-0 right-0 h-[10vh] max-h-[82px] bg-[#07090c] pointer-events-none" />
        </>
      )}

      {/* Optional Rule-of-Thirds Composition Grid */}
      {settings.showGrid && (
        <div className="fixed inset-0 pointer-events-none">
          <div className="absolute top-0 bottom-0 left-1/3 w-px bg-white/25" />
          <div className="absolute top-0 bottom-0 left-2/3 w-px bg-white/25" />
          <div className="absolute left-0 right-0 top-1/3 h-px bg-white/25" />
          <div className="absolute left-0 right-0 top-2/3 h-px bg-white/25" />
          {/* Subtle center autofocus reticle */}
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 border border-[#e89b3c]/70 rounded-sm" />
        </div>
      )}

      {/* Crisp Camera Shutter Flash */}
      {flashActive && (
        <div className="fixed inset-0 bg-white/75 pointer-events-none z-40" />
      )}

      {/* TOP VIEWFINDER BAR */}
      <div className="fixed top-3 left-3 right-3 z-30 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={onExit}
            className="px-3 py-2 rounded-lg border border-white/15 text-xs font-semibold text-[#f3efe8] hover:bg-[#1e2831] cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'rgba(15, 21, 26, 0.90)' }}
          >
            ← Exit [P]
          </button>
          {settings.showUi && (
            <div
              className="hidden sm:flex items-center gap-2.5 px-3 py-2 rounded-lg border border-white/12 text-[11px] font-mono-num text-[#d5dee4]"
              style={{ backgroundColor: 'rgba(15, 21, 26, 0.88)' }}
            >
              <span className="text-[#e89b3c] font-bold">PHOTO</span>
              <span>{approxMm}mm</span>
              <span>·</span>
              <span>f/{approxFStop}</span>
              <span>·</span>
              <span>{activePreset.label}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={() => update('showUi', !settings.showUi)}
            className="px-3 py-2 rounded-lg border border-white/15 text-xs font-semibold text-[#dce4eb] hover:bg-[#1e2831] cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'rgba(15, 21, 26, 0.90)' }}
            title="Toggle clean viewfinder (H)"
          >
            {settings.showUi ? '👁 Hide [H]' : '👁 Show [H]'}
          </button>

          <button
            type="button"
            onClick={handleSnap}
            className="px-3.5 py-2 rounded-lg bg-[#e89b3c] hover:bg-[#f2aa4e] text-[#11171c] text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
            title="Capture PNG Screenshot (Space)"
          >
            📷 Capture
          </button>
        </div>
      </div>

      {/* SAVED SCREENSHOT PREVIEW THUMBNAIL (TOP-RIGHT BELOW BAR) */}
      {lastShotUrl && settings.showUi && (
        <div
          className="fixed top-16 right-3 z-30 w-44 rounded-lg border border-white/15 overflow-hidden pointer-events-auto"
          style={{ backgroundColor: 'rgba(15, 21, 26, 0.94)' }}
        >
          <img
            src={lastShotUrl}
            alt="Captured screenshot preview"
            className="w-full h-24 object-cover block"
          />
          <div className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]">
            <span className="text-[#dce4eb] font-mono-num truncate">Saved #{shotCount}</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => triggerDownload(lastShotUrl)}
                className="text-[#e89b3c] font-semibold hover:underline cursor-pointer"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setLastShotUrl(null)}
                className="text-[#9cb0be] hover:text-white cursor-pointer"
                aria-label="Dismiss preview"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      )}

      {/* COLLAPSIBLE BOTTOM PHOTO CONTROL DOCK */}
      {settings.showUi && (
        <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-30 w-[min(920px,95vw)] flex flex-col items-center">
          <button
            type="button"
            onClick={() => setDockCollapsed((c) => !c)}
            className="pointer-events-auto mb-1 px-3 py-1 rounded-t-md border border-b-0 border-white/12 text-[11px] font-medium text-[#d4dee6] hover:text-white cursor-pointer"
            style={{ backgroundColor: 'rgba(15, 21, 26, 0.90)' }}
          >
            {dockCollapsed ? '▴ Show Photo Controls' : '▾ Collapse Controls'}
          </button>

          {!dockCollapsed && (
            <div
              className="pointer-events-auto w-full rounded-xl border border-white/14 p-3 space-y-2.5"
              style={{ backgroundColor: 'rgba(15, 21, 26, 0.92)' }}
            >
              {/* Tab Strip + Camera Quick Actions */}
              <div className="flex items-center justify-between gap-2 flex-wrap border-b border-white/10 pb-2">
                <div className="flex items-center gap-1.5 overflow-x-auto">
                  {([
                    { id: 'filters', label: '🎨 Filters' },
                    { id: 'lens', label: '🔍 Lens & DOF' },
                    { id: 'grade', label: '🎞 Grade & Frame' },
                  ] as Array<{ id: PhotoDockTab; label: string }>).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                        activeTab === tab.id
                          ? 'bg-[#e89b3c] text-[#11171c]'
                          : 'bg-white/6 text-[#b8c6d0] hover:bg-white/12 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => onZoom(-4)}
                    className="px-2 py-1 rounded bg-white/8 hover:bg-white/14 text-[#e4ecf2] font-mono-num cursor-pointer"
                    title="Zoom In"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={() => onZoom(4)}
                    className="px-2 py-1 rounded bg-white/8 hover:bg-white/14 text-[#e4ecf2] font-mono-num cursor-pointer"
                    title="Zoom Out"
                  >
                    −
                  </button>
                  <button
                    type="button"
                    onClick={onAutoFocus}
                    className="px-2.5 py-1 rounded bg-white/8 hover:bg-white/14 text-[#e4ecf2] font-semibold cursor-pointer whitespace-nowrap"
                    title="Lock focus on vehicle or player"
                  >
                    🎯 Focus
                  </button>
                  <button
                    type="button"
                    onClick={onResetCamera}
                    className="px-2.5 py-1 rounded bg-white/8 hover:bg-white/14 text-[#e4ecf2] font-semibold cursor-pointer whitespace-nowrap"
                    title="Reset camera angle (R)"
                  >
                    ↻ Reset
                  </button>
                </div>
              </div>

              {/* TAB 1: COLOR FILTERS */}
              {activeTab === 'filters' && (
                <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                  {PHOTO_FILTERS.map((preset) => {
                    const selected = settings.filter === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => update('filter', preset.id)}
                        className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                          selected
                            ? 'border-[#e89b3c] bg-white/12 text-white'
                            : 'border-white/10 bg-white/4 text-[#c2cfd8] hover:bg-white/8'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-sm border border-white/25 shrink-0"
                          style={{ backgroundColor: preset.swatch }}
                        />
                        <span>{preset.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* TAB 2: LENS & DEPTH OF FIELD BLUR */}
              {activeTab === 'lens' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center text-xs text-[#d6dfe5]">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="font-semibold">DOF Blur</label>
                      <button
                        type="button"
                        onClick={() => update('dofEnabled', !settings.dofEnabled)}
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                          settings.dofEnabled
                            ? 'bg-[#e89b3c] text-[#11171c]'
                            : 'bg-white/10 text-[#b8c6d0]'
                        }`}
                      >
                        {settings.dofEnabled ? 'ON' : 'OFF'}
                      </button>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={settings.aperture}
                      disabled={!settings.dofEnabled}
                      onChange={(e) => update('aperture', Number(e.target.value))}
                      className="w-full accent-[#e89b3c] cursor-pointer disabled:opacity-40"
                    />
                    <div className="text-[10px] font-mono-num text-[#9cb0be] flex justify-between">
                      <span>Aperture f/{approxFStop}</span>
                      <span>{settings.aperture}% Blur</span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <span className="font-semibold">Focus Distance</span>
                      <span className="font-mono-num text-[#e89b3c]">{settings.focusDistance.toFixed(1)}m</span>
                    </div>
                    <input
                      type="range"
                      min={4}
                      max={120}
                      step={0.5}
                      value={settings.focusDistance}
                      onChange={(e) => update('focusDistance', Number(e.target.value))}
                      className="w-full accent-[#e89b3c] cursor-pointer"
                    />
                    <div className="text-[10px] text-[#9cb0be]">
                      Tap Focus to snap onto player
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <span className="font-semibold">Lens FOV</span>
                      <span className="font-mono-num text-[#e89b3c]">{settings.fov}° ({approxMm}mm)</span>
                    </div>
                    <input
                      type="range"
                      min={18}
                      max={75}
                      value={settings.fov}
                      onChange={(e) => update('fov', Number(e.target.value))}
                      className="w-full accent-[#e89b3c] cursor-pointer"
                    />
                    <div className="text-[10px] text-[#9cb0be]">
                      Lower FOV = telephoto compression
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: GRADE, FRAME & TIME */}
              {activeTab === 'grade' && (
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center text-xs text-[#d6dfe5]">
                  <div className="sm:col-span-3 space-y-1">
                    <div className="flex justify-between">
                      <span className="font-semibold">Exposure</span>
                      <span className="font-mono-num text-[#e89b3c]">{settings.exposure.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={0.6}
                      max={1.5}
                      step={0.02}
                      value={settings.exposure}
                      onChange={(e) => update('exposure', Number(e.target.value))}
                      className="w-full accent-[#e89b3c] cursor-pointer"
                    />
                  </div>

                  <div className="sm:col-span-3 space-y-1">
                    <div className="flex justify-between">
                      <span className="font-semibold">Vignette</span>
                      <span className="font-mono-num text-[#e89b3c]">{settings.vignette}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={settings.vignette}
                      onChange={(e) => update('vignette', Number(e.target.value))}
                      className="w-full accent-[#e89b3c] cursor-pointer"
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <div className="flex justify-between">
                      <span className="font-semibold">Grain</span>
                      <span className="font-mono-num text-[#e89b3c]">{settings.grain}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={60}
                      value={settings.grain}
                      onChange={(e) => update('grain', Number(e.target.value))}
                      className="w-full accent-[#e89b3c] cursor-pointer"
                    />
                  </div>

                  <div className="sm:col-span-4 flex flex-wrap items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => update('letterbox', !settings.letterbox)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                        settings.letterbox
                          ? 'bg-[#e89b3c] text-[#11171c]'
                          : 'bg-white/8 text-[#c2cfd8] hover:bg-white/14'
                      }`}
                    >
                      2.39:1 Bars
                    </button>
                    <button
                      type="button"
                      onClick={() => update('showGrid', !settings.showGrid)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                        settings.showGrid
                          ? 'bg-[#e89b3c] text-[#11171c]'
                          : 'bg-white/8 text-[#c2cfd8] hover:bg-white/14'
                      }`}
                    >
                      ⊞ Grid
                    </button>
                    <button
                      type="button"
                      onClick={() => update('frozen', !settings.frozen)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                        settings.frozen
                          ? 'bg-[#5ec8f2] text-[#11171c]'
                          : 'bg-white/8 text-[#c2cfd8] hover:bg-white/14'
                      }`}
                    >
                      {settings.frozen ? '❄️ Frozen' : '▶ Live FX'}
                    </button>
                  </div>
                </div>
              )}

              {/* Subtle Compact Hint Row */}
              <div className="pt-1 border-t border-white/8 text-[10px] font-mono-num text-[#95a9b7] flex flex-wrap items-center justify-between gap-2">
                <span>Drag: Orbit · Scroll/Pinch: Zoom · WASD/QE: Pan &amp; Height · Shift: Fast</span>
                <span>Space: Capture · R: Reset · H: Hide UI</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
