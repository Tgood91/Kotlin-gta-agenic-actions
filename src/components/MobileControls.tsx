import React, { useEffect, useRef, useState } from 'react';

interface MobileControlsProps {
  isOnFoot: boolean;
  isReloading: boolean;
  canReload: boolean;
  onDriveInput: (partial: {
    throttle?: number;
    steer?: number;
    handbrake?: boolean;
    boost?: boolean;
  }) => void;
  onMoveVector: (x: number, y: number) => void;
  onFire: (active: boolean) => void;
  onSprint: (active: boolean) => void;
  onDodge: () => void;
  onReload: () => void;
}

const JOY_SIZE = 112;
const JOY_MAX_R = 38;

/**
 * Android-first multi-touch controls:
 * - On Foot: Smooth analog virtual joystick (left) + Fire / Sprint / Roll / Reload (right)
 * - Driving: Wide slide-friendly Left/Right arrows (left) + Gas/Brake arrows & Drift/N2O/Fire (right)
 * Positioned cleanly above the bottom slim phone HUD bar with zero viewport center occlusion.
 */
export const MobileControls: React.FC<MobileControlsProps> = ({
  isOnFoot,
  isReloading,
  canReload,
  onDriveInput,
  onMoveVector,
  onFire,
  onSprint,
  onDodge,
  onReload,
}) => {
  // Smooth analog joystick knob offset
  const [knob, setKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const joyPointerIdRef = useRef<number | null>(null);
  const joyBaseRef = useRef<HTMLDivElement | null>(null);

  // Active button visual feedback state
  const [steerLeft, setSteerLeft] = useState(false);
  const [steerRight, setSteerRight] = useState(false);
  const [gasOn, setGasOn] = useState(false);
  const [brakeOn, setBrakeOn] = useState(false);
  const [driftOn, setDriftOn] = useState(false);
  const [boostOn, setBoostOn] = useState(false);
  const [fireOn, setFireOn] = useState(false);
  const [sprintOn, setSprintOn] = useState(false);
  const steerPointerRef = useRef<number | null>(null);
  const steerPadRef = useRef<HTMLDivElement | null>(null);

  // Reset all virtual inputs cleanly whenever switching Driving <-> On Foot or unmounting
  useEffect(() => {
    joyPointerIdRef.current = null;
    steerPointerRef.current = null;
    setKnob({ x: 0, y: 0 });
    setSteerLeft(false);
    setSteerRight(false);
    setGasOn(false);
    setBrakeOn(false);
    setDriftOn(false);
    setBoostOn(false);
    setFireOn(false);
    setSprintOn(false);
    onDriveInput({ throttle: 0, steer: 0, handbrake: false, boost: false });
    onMoveVector(0, 0);
    onFire(false);
    onSprint(false);
  }, [isOnFoot, onDriveInput, onMoveVector, onFire, onSprint]);

  // Update analog joystick from pointer position
  const updateJoystick = (clientX: number, clientY: number) => {
    const el = joyBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(JOY_MAX_R, dist);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 0 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 0 ? Math.sin(angle) * clamped : 0;
    setKnob({ x: kx, y: ky });

    const norm = clamped / JOY_MAX_R;
    if (norm < 0.08) {
      onMoveVector(0, 0);
    } else {
      // +X = right, +Y = forward (up on screen is negative screen dy)
      onMoveVector(kx / JOY_MAX_R, -ky / JOY_MAX_R);
    }
  };

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    joyPointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    e.preventDefault();
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    joyPointerIdRef.current = null;
    setKnob({ x: 0, y: 0 });
    onMoveVector(0, 0);
  };

  // Slide-friendly steering arrow pad (dragging thumb left <-> right steers effortlessly)
  const applySteerFromPoint = (clientX: number) => {
    const pad = steerPadRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const rel = (clientX - rect.left) / Math.max(1, rect.width);
    if (rel < 0.45) {
      setSteerLeft(true);
      setSteerRight(false);
      onDriveInput({ steer: 1 });
    } else if (rel > 0.55) {
      setSteerLeft(false);
      setSteerRight(true);
      onDriveInput({ steer: -1 });
    } else {
      setSteerLeft(false);
      setSteerRight(false);
      onDriveInput({ steer: 0 });
    }
  };

  const handleSteerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    steerPointerRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    applySteerFromPoint(e.clientX);
  };

  const handleSteerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (steerPointerRef.current !== e.pointerId) return;
    e.stopPropagation();
    e.preventDefault();
    applySteerFromPoint(e.clientX);
  };

  const handleSteerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (steerPointerRef.current !== e.pointerId) return;
    e.stopPropagation();
    steerPointerRef.current = null;
    setSteerLeft(false);
    setSteerRight(false);
    onDriveInput({ steer: 0 });
  };

  const btnBase =
    'select-none touch-none flex items-center justify-center rounded-2xl border font-bold text-white cursor-pointer active:scale-95 transition-transform';

  if (isOnFoot) {
    return (
      <div className="fixed inset-x-0 bottom-[62px] z-10 pointer-events-none flex items-end justify-between px-3 sm:px-5 pb-1">
        {/* LEFT: Analog Virtual Joystick for Walking */}
        <div
          ref={joyBaseRef}
          onPointerDown={handleJoyDown}
          onPointerMove={handleJoyMove}
          onPointerUp={handleJoyUp}
          onPointerCancel={handleJoyUp}
          className="pointer-events-auto relative rounded-full border-2 border-white/22 touch-none select-none flex items-center justify-center"
          style={{
            width: JOY_SIZE,
            height: JOY_SIZE,
            backgroundColor: 'rgba(13, 18, 23, 0.72)',
          }}
          aria-label="Walking Joystick"
        >
          {/* Subtle crosshairs inside joystick ring */}
          <div className="absolute inset-x-3 h-px bg-white/10 pointer-events-none" />
          <div className="absolute inset-y-3 w-px bg-white/10 pointer-events-none" />
          <div className="text-[9px] font-mono-num text-white/30 absolute top-1.5 pointer-events-none">
            ▲
          </div>
          <div className="text-[9px] font-mono-num text-white/30 absolute bottom-1.5 pointer-events-none">
            ▼
          </div>
          {/* Draggable Joystick Thumb Knob */}
          <div
            className="w-11 h-11 rounded-full border-2 border-[#e89b3c] pointer-events-none flex items-center justify-center text-sm"
            style={{
              backgroundColor: 'rgba(232, 155, 60, 0.34)',
              transform: `translate(${knob.x}px, ${knob.y}px)`,
            }}
          >
            🚶
          </div>
        </div>

        {/* RIGHT: On-Foot Combat Cluster (Fire, Sprint, Roll, Reload) */}
        <div className="pointer-events-auto flex flex-col [@media(max-height:480px)]:flex-row items-end gap-2 touch-none">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                setSprintOn(true);
                onSprint(true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                setSprintOn(false);
                onSprint(false);
              }}
              onPointerCancel={() => {
                setSprintOn(false);
                onSprint(false);
              }}
              className={`${btnBase} h-11 px-3 text-xs ${
                sprintOn ? 'border-[#5ec8f2] bg-[#1e3d4f]' : 'border-white/20'
              }`}
              style={!sprintOn ? { backgroundColor: 'rgba(13, 18, 23, 0.78)' } : undefined}
            >
              🏃 Run
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                onDodge();
              }}
              className={`${btnBase} h-11 px-3 text-xs border-white/20`}
              style={{ backgroundColor: 'rgba(13, 18, 23, 0.78)' }}
            >
              💨 Roll
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isReloading || !canReload}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                onReload();
              }}
              className={`${btnBase} w-12 h-12 text-sm border-white/20 disabled:opacity-40`}
              style={{ backgroundColor: 'rgba(13, 18, 23, 0.78)' }}
              aria-label="Reload Weapon"
            >
              🔄
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                setFireOn(true);
                onFire(true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                setFireOn(false);
                onFire(false);
              }}
              onPointerCancel={() => {
                setFireOn(false);
                onFire(false);
              }}
              className={`${btnBase} w-16 h-16 text-lg border-2 ${
                fireOn ? 'border-[#ff6b57] bg-[#6e241b]' : 'border-[#e05344]/80'
              }`}
              style={!fireOn ? { backgroundColor: 'rgba(84, 24, 18, 0.85)' } : undefined}
              aria-label="Fire Weapon"
            >
              🔥
            </button>
          </div>
        </div>
      </div>
    );
  }

  // DRIVING MODE: Wide Steering Arrows (Left) + Gas/Brake Arrows & N2O/Drift/Fire (Right)
  return (
    <div className="fixed inset-x-0 bottom-[62px] z-10 pointer-events-none flex items-end justify-between px-3 sm:px-5 pb-1">
      {/* LEFT: Slide-Friendly Steering Arrows (◀ ▶) */}
      <div
        ref={steerPadRef}
        onPointerDown={handleSteerDown}
        onPointerMove={handleSteerMove}
        onPointerUp={handleSteerUp}
        onPointerCancel={handleSteerUp}
        className="pointer-events-auto flex items-center gap-2 touch-none select-none"
        aria-label="Steering Arrows"
      >
        <div
          className={`w-[58px] h-[58px] rounded-2xl border-2 flex items-center justify-center text-2xl font-bold pointer-events-none ${
            steerLeft
              ? 'border-[#e89b3c] bg-[#4a3217] text-[#f5b041]'
              : 'border-white/22 text-[#f2efe9]'
          }`}
          style={!steerLeft ? { backgroundColor: 'rgba(13, 18, 23, 0.78)' } : undefined}
        >
          ◀
        </div>
        <div
          className={`w-[58px] h-[58px] rounded-2xl border-2 flex items-center justify-center text-2xl font-bold pointer-events-none ${
            steerRight
              ? 'border-[#e89b3c] bg-[#4a3217] text-[#f5b041]'
              : 'border-white/22 text-[#f2efe9]'
          }`}
          style={!steerRight ? { backgroundColor: 'rgba(13, 18, 23, 0.78)' } : undefined}
        >
          ▶
        </div>
      </div>

      {/* RIGHT: Utility Mini-Row (Fire / N2O / Drift) + Gas/Brake Arrows (▲ ▼) */}
      <div className="pointer-events-auto flex flex-col items-end gap-2 touch-none">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              setFireOn(true);
              onFire(true);
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              setFireOn(false);
              onFire(false);
            }}
            onPointerCancel={() => {
              setFireOn(false);
              onFire(false);
            }}
            className={`${btnBase} h-10 px-2.5 text-xs border ${
              fireOn ? 'border-[#ff6b57] bg-[#6e241b]' : 'border-[#e05344]/70'
            }`}
            style={!fireOn ? { backgroundColor: 'rgba(64, 22, 18, 0.84)' } : undefined}
            aria-label="Fire Turret"
          >
            🔥
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              setBoostOn(true);
              onDriveInput({ boost: true });
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              setBoostOn(false);
              onDriveInput({ boost: false });
            }}
            onPointerCancel={() => {
              setBoostOn(false);
              onDriveInput({ boost: false });
            }}
            className={`${btnBase} h-10 px-2.5 text-[11px] ${
              boostOn ? 'border-[#e89b3c] bg-[#4a3217] text-[#f5b041]' : 'border-white/22'
            }`}
            style={!boostOn ? { backgroundColor: 'rgba(13, 18, 23, 0.78)' } : undefined}
          >
            N2O
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              setDriftOn(true);
              onDriveInput({ handbrake: true });
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              setDriftOn(false);
              onDriveInput({ handbrake: false });
            }}
            onPointerCancel={() => {
              setDriftOn(false);
              onDriveInput({ handbrake: false });
            }}
            className={`${btnBase} h-10 px-2.5 text-[11px] ${
              driftOn ? 'border-[#5ec8f2] bg-[#1c3d4f]' : 'border-white/22'
            }`}
            style={!driftOn ? { backgroundColor: 'rgba(13, 18, 23, 0.78)' } : undefined}
          >
            Drift
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              setBrakeOn(true);
              onDriveInput({ throttle: -1 });
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              setBrakeOn(false);
              onDriveInput({ throttle: gasOn ? 1 : 0 });
            }}
            onPointerCancel={() => {
              setBrakeOn(false);
              onDriveInput({ throttle: gasOn ? 1 : 0 });
            }}
            className={`${btnBase} w-[58px] h-[58px] text-2xl border-2 ${
              brakeOn ? 'border-[#e05344] bg-[#4a201b] text-[#ff7d6e]' : 'border-white/22'
            }`}
            style={!brakeOn ? { backgroundColor: 'rgba(13, 18, 23, 0.8)' } : undefined}
            aria-label="Brake or Reverse"
          >
            ▼
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              setGasOn(true);
              onDriveInput({ throttle: 1 });
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              setGasOn(false);
              onDriveInput({ throttle: brakeOn ? -1 : 0 });
            }}
            onPointerCancel={() => {
              setGasOn(false);
              onDriveInput({ throttle: brakeOn ? -1 : 0 });
            }}
            className={`${btnBase} w-[58px] h-[58px] text-2xl border-2 ${
              gasOn ? 'border-[#4ea876] bg-[#1e4230] text-[#72e6a4]' : 'border-[#4ea876]/70'
            }`}
            style={!gasOn ? { backgroundColor: 'rgba(20, 42, 30, 0.84)' } : undefined}
            aria-label="Accelerate"
          >
            ▲
          </button>
        </div>
      </div>
    </div>
  );
};
