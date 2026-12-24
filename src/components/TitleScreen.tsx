import React, { useState } from 'react';
import { SaveData } from '../game/types';
import { ControlsGuide } from './ControlsGuide';
import { LoginModal } from './LoginModal';

interface TitleScreenProps {
  save: SaveData;
  touch: boolean;
  onLogin: (wallet: string, items: Record<string, number>) => void;
  onStart: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({ save, touch, onLogin, onStart }) => {
  const [guideOpen, setGuideOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const hasProgress = save.jobsCompleted > 0 || save.opsCompleted > 0 || save.bestDriftCombo > 0;

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between overflow-hidden bg-[#0d1217]">
      {/* Full-bleed Grand Theft Calgary cover art */}
      <img
        src="/assets/aistudio/1797638476713_88e3dd8f.jpg"
        alt="Grand Theft Calgary — red sports car drifting past Beltline and 9 Ave SW with CPS police chase, Calgary Tower, and downtown skyline"
        className="absolute inset-0 w-full h-full object-cover object-center select-none pointer-events-none"
        draggable={false}
      />

      {/* Light solid scrim only for text contrast (no gradients) */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ backgroundColor: 'rgba(10, 14, 18, 0.22)' }}
      />

      {/* Compact Top-Left Brand Lockup — keeps the car, CPS chase & Calgary skyline unobstructed */}
      <div className="relative z-10 p-4 sm:p-8 flex items-start justify-between gap-3">
        <div
          className="max-w-sm sm:max-w-md px-4 py-3.5 sm:px-6 sm:py-5 rounded-xl border border-white/18"
          style={{ backgroundColor: 'rgba(13, 18, 23, 0.88)' }}
        >
          <p className="text-[11px] sm:text-xs font-semibold tracking-wider text-[#e89b3c] uppercase">
            403 / YYC Edition · Beta
          </p>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-[#f6f3ed] leading-none mt-1">
            Grand Theft Calgary
          </h1>
          <p className="font-display text-base sm:text-lg font-bold text-[#f0b254] leading-tight mt-2.5">Welcome to Freedom</p>
          <p className="text-xs sm:text-sm text-[#e0e7ec] leading-relaxed mt-1">Beta users are given a Mythic Black Draco.</p>
          <p className="text-xs sm:text-sm text-[#c7d0d6] leading-relaxed mt-1.5 hidden sm:block">
            Beltline to Huntington Hills across all 4 quadrants. Stampede 30-30 included too.
          </p>

          <div className="mt-3.5 sm:mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onStart}
              className="px-5 py-2.5 sm:px-6 sm:py-3 rounded-lg bg-[#e89b3c] hover:bg-[#f2aa4e] active:scale-[0.98] text-[#11171c] font-display font-bold text-sm tracking-wide transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {hasProgress ? 'Continue Free-Roam' : 'Tap to Start'}
            </button>
            {!save.marketWallet && (
              <button
                type="button"
                onClick={() => setLoginOpen(true)}
                className="px-4 py-2.5 sm:py-3 rounded-lg bg-white/12 hover:bg-white/20 text-[#f6f3ed] font-semibold text-sm cursor-pointer whitespace-nowrap"
              >
                Log in
              </button>
            )}
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="px-4 py-2.5 sm:py-3 rounded-lg bg-white/12 hover:bg-white/20 text-[#f6f3ed] font-semibold text-sm cursor-pointer whitespace-nowrap"
            >
              Controls
            </button>
            {hasProgress && (
              <div className="text-[11px] sm:text-xs text-[#d5dee4] font-mono-num">
                {save.cash.toLocaleString()} Silver · {save.rep} Rep
              </div>
            )}
          </div>
        </div>

        {/* Compact Top-Right Corner Coverage Pill */}
        <div
          className="hidden sm:block px-3.5 py-2 rounded-lg border border-white/16 text-right font-mono-num text-[11px] text-[#e6ecf0] shrink-0"
          style={{ backgroundColor: 'rgba(13, 18, 23, 0.86)' }}
        >
          <div className="font-bold text-[#f6f3ed]">Calgary 242/253 · 577/601</div>
          <div className="text-[#9eb1be]">NW · NE · SW · SE · 96.0%</div>
        </div>
      </div>

      {loginOpen && <LoginModal onLogin={onLogin} onClose={() => setLoginOpen(false)} />}
      {guideOpen && <ControlsGuide touch={touch} onClose={() => setGuideOpen(false)} />}

      {/* Slim Bottom Control-Hint Strip */}
      <div className="relative z-10 p-3 sm:p-5 flex justify-center">
        <div
          className="px-3.5 sm:px-5 py-2 rounded-lg border border-white/12 text-[10px] sm:text-xs text-[#e0e7ec] tracking-wide font-mono-num text-center max-w-full"
          style={{ backgroundColor: 'rgba(13, 18, 23, 0.88)' }}
        >
          <span className="sm:hidden">Touch Joystick &amp; Arrows Ready · E/V Car · ⇄ Guns · 📱 Phone</span>
          <span className="hidden sm:inline">
            WASD Drive/Walk · Space Drift · E/V Exit/Enter Car · C Follow/Hood/Iso · F/Click Fire · R Reload · P Photo · G Garage · M Atlas
          </span>
        </div>
      </div>
    </div>
  );
};
