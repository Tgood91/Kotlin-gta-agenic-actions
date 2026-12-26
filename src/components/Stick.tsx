import React, { useRef, useState } from 'react';

const DEAD_ZONE = 0.1;

interface StickProps {
  label: string;
  /** Limits the knob to one direction, such as steering */
  axis?: 'both' | 'x';
  /** Called with -1..1 values: right and up are positive. 0, 0 on release. */
  onMove: (x: number, y: number) => void;
  hints?: { up?: string; down?: string; left?: string; right?: string };
  children: React.ReactNode;
}

/** Analog thumb stick. The touch area is wider than the ring, so a thumb that lands near it still counts. */
export const Stick: React.FC<StickProps> = ({ label, axis = 'both', onMove, hints = {}, children }) => {
  const [knob, setKnob] = useState<{ x: number; y: number } | null>(null);
  const ring = useRef<HTMLDivElement | null>(null);
  const pointer = useRef<number | null>(null);

  const move = (e: React.PointerEvent) => {
    const rect = ring.current!.getBoundingClientRect();
    const reach = rect.width * 0.34;
    let x = (e.clientX - rect.left - rect.width / 2) / reach;
    let y = axis === 'x' ? 0 : (rect.top + rect.height / 2 - e.clientY) / reach;
    const size = Math.hypot(x, y);
    if (size > 1) {
      x /= size;
      y /= size;
    }
    setKnob({ x: x * reach, y: -y * reach });
    // Rescale so movement starts from zero at the edge of the dead zone
    const push = Math.min(1, size);
    const k = push <= DEAD_ZONE ? 0 : (push - DEAD_ZONE) / (1 - DEAD_ZONE) / push;
    onMove(x * k, y * k);
  };

  const release = (e: React.PointerEvent) => {
    if (pointer.current !== e.pointerId) return;
    pointer.current = null;
    setKnob(null);
    onMove(0, 0);
  };

  const hint = 'absolute text-[10px] font-bold text-soft';
  return (
    <div
      role="group"
      aria-label={label}
      className="pointer-events-auto touch-none select-none -m-4 p-4"
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (pointer.current !== null) return;
        e.preventDefault();
        pointer.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={(e) => pointer.current === e.pointerId && move(e)}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      <div
        ref={ring}
        className={`relative w-(--stick) h-(--stick) stick-base rounded-full border-2 flex items-center justify-center pointer-events-none ${knob ? 'border-brand' : 'border-white/25'}`}
      >
        {hints.up && <span className={`${hint} top-1.5`}>{hints.up}</span>}
        {hints.down && <span className={`${hint} bottom-1.5`}>{hints.down}</span>}
        {hints.left && <span className={`${hint} left-2`}>{hints.left}</span>}
        {hints.right && <span className={`${hint} right-2`}>{hints.right}</span>}
        <div
          className={`stick-cap w-[44%] h-[44%] rounded-full border-2 flex items-center justify-center ${knob ? 'border-brand text-gold' : 'text-text border-white/30 transition-transform duration-100 ease-out'}`}
          style={{ transform: knob ? `translate(${knob.x}px, ${knob.y}px)` : undefined }}
        >
          {children}
        </div>
      </div>
    </div>
  );
};
