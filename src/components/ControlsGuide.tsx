import React, { useState } from 'react';
import { X } from 'lucide-react';
import { WEAPONS } from '../game/catalog';
import { ON_FOOT_WEAPONS } from '../game/onFootWeapons';

type Row = [does: string, ...inputs: string[]];
type Section = { title: string; rows: Row[] };

const KEYS: Section[] = [
  { title: 'Driving', rows: [
    ['Drive, brake and steer', 'W A S D', 'Arrows'],
    ['Drift (handbrake)', 'Space'],
    ['Nitro boost', 'Shift'],
    ['Fire the roof turret', 'F', 'Left click'],
    ['Get out', 'E', 'V'],
  ] },
  { title: 'On foot', rows: [
    ['Walk', 'W A S D', 'Arrows'],
    ['Sprint', 'Shift'],
    ['Dodge roll', 'Space'],
    ['Fire', 'F', 'Left click'],
    ['Reload', 'R'],
    ['Get in, or take a car from traffic', 'E', 'V'],
  ] },
  { title: 'First person, on foot', rows: [
    ['Switch to it', 'C'],
    ['Look around', 'Click, then move mouse'],
    ['Aim down the sights', 'Hold right click'],
    ['Turn without a mouse', '← →'],
  ] },
  { title: 'Places and menus', rows: [
    ['Change camera: follow, hood or first person, overhead', 'C'],
    ['Garage, weapons and marketplace', 'G'],
    ['Talk to a vendor, or open a garage you are parked at', 'E'],
    ['Map and fast travel', 'M'],
    ['Pause and save backup', 'Esc'],
    ['This guide', 'H'],
  ] },
  { title: 'Photo mode', rows: [
    ['Open or leave', 'P'],
    ['Take the picture', 'Space', 'Enter'],
    ['Orbit and zoom', 'Drag', 'Mouse wheel'],
    ['Move the camera, faster with Shift', 'W A S D', 'Arrows'],
    ['Camera up and down', 'E', 'Q'],
    ['Reset the camera', 'R'],
    ['Hide or show the panel', 'H'],
  ] },
];

const TOUCH: Section[] = [
  { title: 'Driving', rows: [
    ['Steer: further from the middle turns harder', 'Left stick'],
    ['Gas', 'Right stick up'],
    ['Brake and reverse', 'Right stick down'],
    ['Drift', 'Right stick sideways', 'Drift'],
    ['Nitro boost', 'N2O'],
    ['Fire the roof turret', 'Red button'],
    ['Get out', 'Get out, top of the screen'],
  ] },
  { title: 'On foot', rows: [
    ['Walk', 'Left stick'],
    ['Turn and aim', 'Right stick'],
    ['Sprint', 'Run'],
    ['Dodge roll', 'Roll'],
    ['Fire', 'Red button'],
    ['Reload', '⟳'],
    ['Next weapon', 'Tap the weapon name'],
    ['Get in your car', '🚗 Get in your car'],
    ['Take a car from traffic', '🔑 Take this car'],
    ['Look around in first person', 'Right stick', 'Drag the screen'],
  ] },
  { title: 'Menu, ☰ at the top right', rows: [
    ['Change camera', '🎥'],
    ['Photo mode', '📷 Photo'],
    ['Garage and weapons', '🔧 Garage'],
    ['Marketplace and your wallet items', '🛒 Market'],
    ['Missions', '📋 Ops'],
    ['Map and fast travel', '🗺 Maps'],
    ['Sound on or off', '🔊 Sound'],
    ['Show or hide the touch buttons', '🎮 Touch Pad'],
    ['Pause and save backup', '⏸ Pause'],
  ] },
  { title: 'Photo mode', rows: [
    ['Orbit', 'Drag'],
    ['Zoom', 'Pinch'],
  ] },
];

const slots = (list: { name: string }[]): Row[] => list.slice(0, 8).map((w, i) => [w.name, String(i + 1)]);
const SLOTS: Section[] = [
  { title: 'Weapon keys on foot', rows: slots(ON_FOOT_WEAPONS) },
  { title: 'Turret keys in a car', rows: slots(WEAPONS) },
];

/** Every key and touch button in one place. Keep it in step with handleKeyDown in engine.ts and MobileControls. */
export function ControlsGuide({ touch, onClose }: { touch: boolean; onClose: () => void }) {
  const [view, setView] = useState<'touch' | 'keys'>(touch ? 'touch' : 'keys');
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6" style={{ backgroundColor: 'rgba(8, 12, 16, 0.82)' }}>
      <div role="dialog" aria-modal="true" aria-label="Controls guide" className="w-full max-w-4xl max-h-[92vh] rounded-xl border border-white/14 bg-panel flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-white/10">
          <h2 className="font-display text-lg font-bold text-text">Controls guide</h2>
          <button type="button" autoFocus onClick={onClose} aria-label="Close controls guide" className="min-w-10 min-h-10 rounded-lg bg-white/8 hover:bg-white/14 text-soft flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="shrink-0 flex gap-2 px-4 sm:px-6 py-2.5 border-b border-white/8">
          {([['touch', 'Phone'], ['keys', 'Keyboard and mouse']] as const).map(([id, label]) => (
            <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${view === id ? 'bg-brand text-ink' : 'bg-white/6 text-soft hover:bg-white/12'}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto alpine-scroll p-4 sm:p-6 sm:columns-2 gap-8">
          {(view === 'touch' ? TOUCH : [...KEYS, ...SLOTS]).map((s) => (
            <section key={s.title} className="break-inside-avoid mb-5">
              <h3 className="font-display text-sm font-bold text-gold mb-1.5">{s.title}</h3>
              <dl>
                {s.rows.map(([does, ...inputs]) => (
                  <div key={does} className="flex items-center justify-between gap-4 py-1.5 border-b border-white/6 text-xs">
                    <dt className="text-soft">{does}</dt>
                    <dd className="flex flex-wrap justify-end gap-1 shrink-0 max-w-[55%]">
                      {inputs.map((k) => <kbd key={k} className="px-2 py-0.5 rounded border border-white/18 bg-white/8 font-mono-num text-[11px] text-white whitespace-nowrap">{k}</kbd>)}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
          {view === 'keys' && <p className="text-xs text-muted">Number keys only pick weapons you own.</p>}
        </div>
      </div>
    </div>
  );
}
