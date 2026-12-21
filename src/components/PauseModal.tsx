import React, { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { SaveData } from '../game/types';

interface PauseModalProps {
  save: SaveData;
  onResume: () => void;
  onResetSave: () => void;
  onImportSave: (rawJson: string) => boolean;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  save,
  onResume,
  onResetSave,
  onImportSave,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExportSave = () => {
    const blob = new Blob([JSON.stringify(save, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'chinook-drift-save.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setImportStatus('Exported chinook-drift-save.json');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportSave(String(reader.result ?? ''));
      setImportStatus(ok ? 'Save file loaded cleanly.' : 'Invalid save file format.');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(8, 12, 16, 0.78)' }}
    >
      <div
        className="w-full max-w-md rounded-xl border border-white/14 p-6 space-y-5"
        style={{ backgroundColor: '#131a20' }}
      >
        <div>
          <h2 className="font-display text-2xl font-bold text-[#f6f3ed]">Paused</h2>
          <p className="text-xs text-[#9cb0be] mt-1 font-mono-num">
            {save.cash.toLocaleString()} Silver · Best Drift {save.bestDriftCombo.toLocaleString()} · Jobs {save.jobsCompleted} · Ops {save.opsCompleted}
          </p>
        </div>

        <div className="space-y-2 text-xs text-[#c7d3dc] border-t border-b border-white/10 py-4">
          <div className="flex justify-between">
            <span>Drive / Walk &amp; Strafe</span>
            <span className="font-mono-num text-white">W A S D or Arrows</span>
          </div>
          <div className="flex justify-between">
            <span>Handbrake Drift / On-Foot Dodge</span>
            <span className="font-mono-num text-white">Space</span>
          </div>
          <div className="flex justify-between">
            <span>Nitro Boost / Sprint</span>
            <span className="font-mono-num text-white">Shift</span>
          </div>
          <div className="flex justify-between">
            <span>Exit / Enter / Commandeer Vehicle</span>
            <span className="font-mono-num text-white">V (or E)</span>
          </div>
          <div className="flex justify-between">
            <span>Switch View (Follow / Hood / Iso)</span>
            <span className="font-mono-num text-white">C</span>
          </div>
          <div className="flex justify-between">
            <span>Fire Weapon (Turret or On-Foot)</span>
            <span className="font-mono-num text-white">F or Left Click</span>
          </div>
          <div className="flex justify-between">
            <span>Reload On-Foot Firearm</span>
            <span className="font-mono-num text-white">R</span>
          </div>
          <div className="flex justify-between">
            <span>Quick-Switch Weapons</span>
            <span className="font-mono-num text-white">1 – 7</span>
          </div>
          <div className="flex justify-between">
            <span>Garage, Armory &amp; Lua Marketplace</span>
            <span className="font-mono-num text-white">G (or E in Bay)</span>
          </div>
          <div className="flex justify-between">
            <span>Standalone World Atlas &amp; Radar</span>
            <span className="font-mono-num text-white">M</span>
          </div>
          <div className="flex justify-between">
            <span>Cinematic Photo Mode</span>
            <span className="font-mono-num text-white">P</span>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 rounded-lg bg-[#e89b3c] hover:bg-[#f2aa4e] text-[#11171c] font-display font-bold text-sm cursor-pointer transition-colors"
          >
            Resume Game
          </button>

          {/* Standalone Local Save Export / Import */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleExportSave}
              className="py-2 px-3 rounded-lg bg-white/8 hover:bg-white/14 text-[#d5dee4] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[#7cc6e8]" />
              <span>Export Save</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="py-2 px-3 rounded-lg bg-white/8 hover:bg-white/14 text-[#d5dee4] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Upload className="w-3.5 h-3.5 text-[#e89b3c]" />
              <span>Import Save</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {importStatus && (
            <div className="text-[11px] text-center text-[#9cb0be] font-mono-num">
              {importStatus}
            </div>
          )}

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="w-full py-2 rounded-lg bg-white/6 hover:bg-white/12 text-[#c9d3db] text-xs font-medium cursor-pointer transition-colors"
            >
              Reset Local Save
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetSave();
                  setConfirmReset(false);
                  onResume();
                }}
                className="flex-1 py-2 rounded-lg bg-[#c93b32] hover:bg-[#db483e] text-white text-xs font-semibold cursor-pointer"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="flex-1 py-2 rounded-lg bg-white/10 hover:bg-white/16 text-[#d5dee4] text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
