import React, { useRef, useState } from 'react';

interface VirtualJoystickProps {
  labelTop: string;
  labelBottom: string;
  onChange: (x: number, y: number) => void;
  accent?: 'cyan' | 'amber';
}

/**
 * Mode 2 擬真航電虛擬搖桿（支援滑鼠與觸控拖曳，放開自動回中）
 */
export const VirtualJoystick: React.FC<VirtualJoystickProps> = ({
  labelTop,
  labelBottom,
  onChange,
  accent = 'cyan',
}) => {
  const padRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const maxRadius = 38;

  const updateFromPointer = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnob({ x: dx, y: dy });
    // Normalize: +x = right, +y = up (invert screen Y)
    onChange(dx / maxRadius, -dy / maxRadius);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerUp = () => {
    setDragging(false);
    setKnob({ x: 0, y: 0 });
    onChange(0, 0);
  };

  const isCyan = accent === 'cyan';

  return (
    <div
      role="group"
      aria-label={`${labelTop}與${labelBottom}虛擬搖桿`}
      className="flex flex-col items-center gap-1 select-none pointer-events-auto"
    >
      <div
        ref={padRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="relative w-[108px] h-[108px] rounded-full hud-glass flex items-center justify-center touch-none cursor-grab active:cursor-grabbing"
      >
        {/* Concentric range rings */}
        <div className="absolute inset-2 rounded-full border border-hud-cyan/20 pointer-events-none" />
        <div className="absolute inset-6 rounded-full border border-hud-cyan/30 pointer-events-none" />
        {/* Precision Crosshairs */}
        <div className="absolute inset-x-3 top-1/2 h-px bg-hud-cyan/25 pointer-events-none" />
        <div className="absolute inset-y-3 left-1/2 w-px bg-hud-cyan/25 pointer-events-none" />

        {/* Movable Gimbal Thumb */}
        <div
          className={`w-8 h-8 rounded-full flex items-center justify-center transition-shadow pointer-events-none ${
            isCyan
              ? 'bg-hud-cyan shadow-[0_0_16px_rgba(0,229,255,0.75)]'
              : 'bg-hud-amber shadow-[0_0_16px_rgba(245,158,11,0.75)]'
          }`}
          style={{
            transform: `translate(${knob.x}px, ${knob.y}px)`,
          }}
        >
          <div className="w-3 h-3 rounded-full bg-[#04131c]" />
        </div>
      </div>
      <div className="px-2 py-0.5 rounded bg-surface-lowest/85 border border-white/10 text-[10px] font-mono text-on-surface-muted flex items-center gap-1.5">
        <span className={isCyan ? 'text-hud-cyan-light font-semibold' : 'text-hud-amber-bright font-semibold'}>
          {labelTop}
        </span>
        <span>/</span>
        <span>{labelBottom}</span>
      </div>
    </div>
  );
};
