import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Crosshair, Eye, Footprints, RotateCw } from 'lucide-react';
import { Stick } from './Stick';

interface MobileControlsProps {
  isOnFoot: boolean;
  isReloading: boolean;
  canReload: boolean;
  /** 0-100, drawn as a fill inside the N2O button */
  nitro: number;
  onDriveInput: (partial: {
    throttle?: number;
    steer?: number;
    handbrake?: boolean;
    boost?: boolean;
  }) => void;
  onMoveVector: (x: number, y: number) => void;
  onLook: (x: number, y: number) => void;
  onFire: (active: boolean) => void;
  onSprint: (active: boolean) => void;
  onDodge: () => void;
  onReload: () => void;
}

const TONES = {
  plain: ['border-white/25 bg-hud text-text', 'border-brand bg-brand text-ink'],
  danger: ['border-danger bg-danger-deep text-text', 'border-text bg-danger text-ink'],
};

interface HoldButtonProps {
  label: string;
  tone?: keyof typeof TONES;
  large?: boolean;
  disabled?: boolean;
  fill?: number;
  onHold: (active: boolean) => void;
  children: React.ReactNode;
}

/** Round button that is on for as long as a thumb is on it. */
const HoldButton: React.FC<HoldButtonProps> = ({ label, tone = 'plain', large, disabled, fill, onHold, children }) => {
  const [held, setHeld] = useState(false);
  const release = () => {
    if (!held) return;
    setHeld(false);
    onHold(false);
  };
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        setHeld(true);
        onHold(true);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      className={`pointer-events-auto touch-none select-none relative overflow-hidden shrink-0 rounded-full border-2 flex items-center justify-center text-xs font-bold disabled:opacity-40 ${large ? 'w-16 h-16' : 'w-13 h-13'} ${TONES[tone][held ? 1 : 0]}`}
    >
      {fill !== undefined && !held && <span aria-hidden className="absolute inset-x-0 bottom-0 bg-brand/45" style={{ height: `${fill}%` }} />}
      <span className="relative">{children}</span>
    </button>
  );
};

/**
 * Two-stick touch controls.
 * - Driving: left stick steers. Right stick is gas (up) and brake (down); push it sideways to drift.
 * - On foot: left stick walks, right stick aims.
 */
export const MobileControls: React.FC<MobileControlsProps> = ({
  isOnFoot, isReloading, canReload, nitro, onDriveInput, onMoveVector, onLook, onFire, onSprint, onDodge, onReload,
}) => {
  const pedal = useRef(0);
  const boosting = useRef(false);
  const stickDrift = useRef(false);
  const buttonDrift = useRef(false);

  // Let go of everything when the player gets in or out, or the controls go away
  useEffect(() => {
    const reset = () => {
      pedal.current = 0;
      boosting.current = stickDrift.current = buttonDrift.current = false;
      onDriveInput({ throttle: 0, steer: 0, handbrake: false, boost: false });
      onMoveVector(0, 0);
      onLook(0, 0);
      onFire(false);
      onSprint(false);
    };
    reset();
    return reset;
  }, [isOnFoot, onDriveInput, onMoveVector, onLook, onFire, onSprint]);

  // N2O on its own also gives gas, so lifting the thumb off the stick to press it does not slow the car
  const sendPedals = () =>
    onDriveInput({
      throttle: pedal.current || (boosting.current ? 1 : 0),
      handbrake: stickDrift.current || buttonDrift.current,
      boost: boosting.current,
    });

  // Finer steering near the centre, full lock at the rim
  const steer = (x: number) => onDriveInput({ steer: -Math.sign(x) * Math.abs(x) ** 1.4 });

  const drivePedals = (x: number, y: number) => {
    stickDrift.current = Math.abs(x) > 0.55;
    // Drifting diagonally still means full gas or brake
    pedal.current = Math.max(-1, Math.min(1, stickDrift.current ? y * 1.4 : y));
    sendPedals();
  };

  return (
    <div className="mobile-controls fixed inset-x-0 z-10 pointer-events-none px-4 flex justify-end">
      {/* Out of the flow, so the button row may run above it on narrow phones */}
      <div className="absolute left-4 bottom-0">
      {isOnFoot ? (
        <Stick key="walk" label="Walk" onMove={onMoveVector}>
          <Footprints className="w-5 h-5" />
        </Stick>
      ) : (
        <Stick key="steer" label="Steer" axis="x" onMove={steer} hints={{ left: '◀', right: '▶' }}>
          <ArrowLeftRight className="w-5 h-5" />
        </Stick>
      )}
      </div>

      <div className="flex flex-col short:flex-row items-end gap-3">
        <div className="flex items-center gap-2">
          {isOnFoot ? (
            <>
              <HoldButton label="Reload" disabled={isReloading || !canReload} onHold={(on) => on && onReload()}><RotateCw className="w-5 h-5" /></HoldButton>
              <HoldButton label="Dodge roll" onHold={(on) => on && onDodge()}>Roll</HoldButton>
              <HoldButton label="Run" onHold={onSprint}>Run</HoldButton>
              <HoldButton label="Fire" tone="danger" large onHold={onFire}><Crosshair className="w-7 h-7" /></HoldButton>
            </>
          ) : (
            <>
              <HoldButton label="Fire turret" tone="danger" onHold={onFire}><Crosshair className="w-6 h-6" /></HoldButton>
              <HoldButton label="Drift" onHold={(on) => { buttonDrift.current = on; sendPedals(); }}>Drift</HoldButton>
              <HoldButton label={`Nitro, ${nitro}% left`} fill={nitro} onHold={(on) => { boosting.current = on; sendPedals(); }}>N2O</HoldButton>
            </>
          )}
        </div>
        {isOnFoot ? (
          <Stick key="aim" label="Aim" onMove={onLook}>
            <Eye className="w-5 h-5" />
          </Stick>
        ) : (
          <Stick key="pedals" label="Gas and brake. Push sideways to drift" onMove={drivePedals} hints={{ up: 'GAS', down: 'BRAKE' }}>
            <span className="text-[10px] font-bold">DRIVE</span>
          </Stick>
        )}
      </div>
    </div>
  );
};
