import React from 'react';
import { SaveData } from '../game/types';

interface TitleScreenProps {
  save: SaveData;
  onStart: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({ save, onStart }) => {
  const hasProgress = save.jobsCompleted > 0 || save.opsCompleted > 0 || save.bestDriftCombo > 0;

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-8 md:p-12 pointer-events-none">
      {/* Subtle top-left editorial lockup over calm sky negative space */}
      <div className="max-w-xl pointer-events-auto">
        <div
          className="inline-block px-6 py-5 rounded-xl border border-white/12"
          style={{ backgroundColor: 'rgba(15, 21, 26, 0.86)' }}
        >
          {/* Bespoke inline SVG Mountain + Drift Track Emblem */}
          <div className="flex items-center gap-4 mb-3">
            <svg
              width="52"
              height="40"
              viewBox="0 0 52 40"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="shrink-0"
            >
              <path
                d="M4 32L18 9L28 24L35 14L48 32H4Z"
                fill="#293640"
                stroke="#E89B3C"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path d="M18 9L13.5 16.5L17.5 15L20 17.5L22.5 15.5L18 9Z" fill="#EDF3F7" />
              <path d="M35 14L31.5 19L35 18L38.5 19.5L35 14Z" fill="#EDF3F7" />
              <path
                d="M6 36C16 30 27 38 46 31"
                stroke="#E89B3C"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
            <div>
              <p className="text-xs font-medium tracking-wider text-[#d9b682]">
                Calgary Foothills · Chicago 312 · Atlanta 1017
              </p>
              <h1 className="font-display text-3xl md:text-4xl font-extrabold tracking-tight text-[#f6f3ed] leading-none mt-1">
                Chinook Drift
              </h1>
            </div>
          </div>

          <p className="text-sm text-[#c7d0d6] leading-relaxed max-w-md mb-5">
            Open-world 3D driving and on-foot action across Calgary Foothills, Chicago 312, and Atlanta 1017.
            Chain drift combos, step out armed with Glizzy19 and Drago loadouts, evade 5-star police pursuits, and trade Silver across the Lua marketplace.
          </p>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onStart}
              className="px-6 py-3 rounded-lg bg-[#e89b3c] hover:bg-[#f2aa4e] active:scale-[0.99] text-[#11171c] font-display font-bold text-sm tracking-wide transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {hasProgress ? 'Continue Free-Roam' : 'Drive Out'}
            </button>
            {hasProgress && (
              <div className="text-xs text-[#aeb9c2] font-mono-num">
                {save.cash.toLocaleString()} Silver · {save.rep} Rep · Best Drift {save.bestDriftCombo.toLocaleString()}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Single flat control-hint strip at bottom */}
      <div className="flex justify-center pointer-events-none">
        <div
          className="px-5 py-2.5 rounded-lg border border-white/10 text-xs text-[#d5dde3] tracking-wide font-mono-num"
          style={{ backgroundColor: 'rgba(15, 21, 26, 0.84)' }}
        >
          WASD Drive/Walk · Space Drift · V Exit/Jack Car · C Chase/Iso Cam · F/Click Fire · R Reload · P Photo · G Garage · M Atlas
        </div>
      </div>
    </div>
  );
};
