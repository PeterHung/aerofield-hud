import React from 'react';
import { FieldClass, TelemetryData, WindDirection } from '../types/simulator';
import { FIELD_DIMENSIONS } from '../data/syllabus';
import { Wind } from 'lucide-react';

interface TacticalRadarProps {
  visible: boolean;
  telemetry: TelemetryData;
  fieldClass: FieldClass;
  windDir: WindDirection;
}

export const TacticalRadar: React.FC<TacticalRadarProps> = ({
  visible,
  telemetry,
  fieldClass,
  windDir,
}) => {
  if (!visible) return null;

  const dims = FIELD_DIMENSIONS[fieldClass];
  // Map field coordinates into 160x160 SVG radar centered at (80, 80)
  const scale = 68 / (dims.length * 0.5);
  const rPx = dims.circleRadius * scale;
  const halfLPx = (dims.length / 2) * scale;
  const halfWPx = (dims.width / 2) * scale;

  const droneX = Math.max(10, Math.min(150, 80 + telemetry.x * scale));
  const droneY = Math.max(10, Math.min(150, 80 + telemetry.z * scale));

  return (
    <div className="fixed right-3 top-[4.5rem] z-30 flex flex-col items-end gap-1.5 pointer-events-auto">
      <div className="w-[216px] hud-glass rounded-md p-2.5 flex flex-col items-center">
        {/* Header */}
        <div className="w-full flex items-center justify-between pb-1.5 border-b border-white/10">
          <span className="text-[10px] font-mono font-bold tracking-wider text-hud-cyan uppercase">
            TACTICAL RADAR
          </span>
          <span className="text-[10px] font-mono text-hud-emerald flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-hud-emerald animate-pulse" />
            RTK LOCK
          </span>
        </div>

        {/* Circular Radar Canvas */}
        <div className="relative w-40 h-40 rounded-full bg-[#060b14] border border-hud-cyan/25 overflow-hidden my-2 shadow-inner">
          {/* Concentric rings */}
          <div className="absolute inset-3 rounded-full border border-hud-cyan/15 pointer-events-none" />
          <div className="absolute inset-8 rounded-full border border-hud-cyan/20 pointer-events-none" />
          <div className="absolute inset-14 rounded-full border border-hud-cyan/25 pointer-events-none" />
          {/* Axes */}
          <div className="absolute inset-x-0 top-1/2 h-px bg-hud-cyan/15 pointer-events-none" />
          <div className="absolute inset-y-0 left-1/2 w-px bg-hud-cyan/15 pointer-events-none" />

          {/* Sweeping radar sector */}
          <div className="absolute inset-0 animate-radar-sweep pointer-events-none">
            <div
              className="w-1/2 h-1/2 origin-bottom-right"
              style={{
                background:
                  'conic-gradient(from 0deg at 100% 100%, rgba(0, 229, 255, 0.24) 0deg, rgba(0, 229, 255, 0) 68deg)',
              }}
            />
          </div>

          {/* Field geometry & Live Drone Blip */}
          <svg viewBox="0 0 160 160" className="absolute inset-0 w-full h-full">
            {/* Arena Rectangle */}
            <rect
              x={80 - halfLPx}
              y={80 - halfWPx}
              width={halfLPx * 2}
              height={halfWPx * 2}
              fill="none"
              stroke="rgba(148, 163, 184, 0.35)"
              strokeWidth="1"
            />
            {/* Pilot Safety Line */}
            <line
              x1={80 - halfLPx * 0.85}
              y1={80 + halfWPx * 0.72}
              x2={80 + halfLPx * 0.85}
              y2={80 + halfWPx * 0.72}
              stroke="#f97316"
              strokeWidth="1.4"
              strokeOpacity="0.85"
            />
            {/* Figure-8 Circles */}
            <circle
              cx={80 - rPx}
              cy={80}
              r={rPx}
              fill="none"
              stroke="#00e5ff"
              strokeWidth="1.2"
              strokeDasharray="3 2"
              strokeOpacity="0.7"
            />
            <circle
              cx={80 + rPx}
              cy={80}
              r={rPx}
              fill="none"
              stroke="#00e5ff"
              strokeWidth="1.2"
              strokeDasharray="3 2"
              strokeOpacity="0.7"
            />
            {/* H Center */}
            <circle cx={80} cy={80} r="2.8" fill="#ffb95f" />
            <text x={80} y={73} textAnchor="middle" fill="#ffb95f" fontSize="7" fontFamily="JetBrains Mono">
              H
            </text>

            {/* Cardinal North indicator */}
            <text x={80} y={11} textAnchor="middle" fill="#94a6be" fontSize="8" fontFamily="JetBrains Mono" fontWeight="bold">
              N
            </text>

            {/* Live Drone Vector Cone & Arrow */}
            <g transform={`translate(${droneX}, ${droneY}) rotate(${telemetry.headingDeg})`}>
              <polygon points="0,-18 7,0 -7,0" fill="#00e5ff" opacity="0.22" />
              <polygon points="0,-6 4.5,4.5 0,2 -4.5,4.5" fill="#00e5ff" />
            </g>
          </svg>
        </div>

        {/* Precision Distance Readouts */}
        <div className="w-full grid grid-cols-2 gap-1.5 text-[10px] font-mono tabular-nums pt-1 border-t border-white/10">
          <div className="flex flex-col">
            <span className="text-on-surface-muted text-[9px]">離 H 距離</span>
            <span className="text-hud-emerald font-bold">{telemetry.distanceFromH.toFixed(2)} m</span>
          </div>
          <div className="flex flex-col text-right">
            <span className="text-on-surface-muted text-[9px]">航線偏移</span>
            <span
              className={`font-bold ${
                telemetry.pathDrift > 1.5 ? 'text-hud-amber-bright' : 'text-hud-cyan-light'
              }`}
            >
              {telemetry.pathDrift.toFixed(2)} m
            </span>
          </div>
        </div>
      </div>

      {/* Compact Ground Wind Chip */}
      <div className="w-[216px] hud-glass rounded-md px-2.5 py-1.5 flex items-center justify-between text-[11px] font-mono">
        <span className="flex items-center gap-1 text-on-surface-muted">
          <Wind className="w-3.5 h-3.5 text-hud-amber-bright" />
          地面風
        </span>
        <span className="text-hud-amber-bright font-bold">
          {windDir === 270 ? '270° (W)' : '090° (E)'} · 2.8m/s
        </span>
      </div>
    </div>
  );
};
