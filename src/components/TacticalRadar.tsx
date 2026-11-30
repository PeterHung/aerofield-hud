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

/**
 * 戰術雷達小地圖（100% 對齊 AC 107-005D 基本級幾何）
 * - 左圓心 (-R, -R)、右圓心 (+R, -R)，基準半徑 R、內圓 0.6R、外圓 1.4R
 * - H 起降點位於南側 P3–P7 連線中點 (0, 0)，P4 位於兩圓中心交會點 (0, -R)
 */
export const TacticalRadar: React.FC<TacticalRadarProps> = ({
  visible,
  telemetry,
  fieldClass,
  windDir,
}) => {
  if (!visible) return null;

  const dims = FIELD_DIMENSIONS[fieldClass];
  const r = dims.circleRadius;
  const rIn = dims.innerRadius;
  const rOut = dims.outerRadius;

  // Map figure-8 arena into 160x160 SVG centered on (0, -r) -> (80, 78)
  const scale = 58 / (r + rOut);
  const toSvgX = (wx: number) => 80 + wx * scale;
  const toSvgY = (wz: number) => 78 + (wz + r) * scale;

  const rPx = r * scale;
  const rInPx = rIn * scale;
  const rOutPx = rOut * scale;

  const leftCx = toSvgX(-r);
  const rightCx = toSvgX(r);
  const circleCy = toSvgY(-r);

  // Outer silhouette arc path clipped at x = 0
  const dyInter = Math.sqrt(Math.max(0, rOutPx * rOutPx - rPx * rPx));
  const topInterY = circleCy - dyInter;
  const botInterY = circleCy + dyInter;
  const figure8OuterPath = [
    `M 80 ${topInterY.toFixed(2)}`,
    `A ${rOutPx.toFixed(2)} ${rOutPx.toFixed(2)} 0 1 0 80 ${botInterY.toFixed(2)}`,
    `A ${rOutPx.toFixed(2)} ${rOutPx.toFixed(2)} 0 1 0 80 ${topInterY.toFixed(2)}`,
    'Z',
  ].join(' ');

  const cones: { label: string; x: number; y: number }[] = [
    { label: 'P1', x: toSvgX(-r), y: toSvgY(-2 * r) },
    { label: 'P2', x: toSvgX(-2 * r), y: toSvgY(-r) },
    { label: 'P3', x: toSvgX(-r), y: toSvgY(0) },
    { label: 'P4', x: toSvgX(0), y: toSvgY(-r) },
    { label: 'P5', x: toSvgX(r), y: toSvgY(-2 * r) },
    { label: 'P6', x: toSvgX(2 * r), y: toSvgY(-r) },
    { label: 'P7', x: toSvgX(r), y: toSvgY(0) },
  ];

  const hX = toSvgX(0);
  const hY = toSvgY(0);
  const safetyY = toSvgY(dims.pilotSafetyZ);

  const droneX = Math.max(10, Math.min(150, toSvgX(telemetry.x)));
  const droneY = Math.max(10, Math.min(150, toSvgY(telemetry.z)));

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
                  'conic-gradient(from 0deg at 100% 100%, rgba(0, 229, 255, 0.22) 0deg, rgba(0, 229, 255, 0) 68deg)',
              }}
            />
          </div>

          {/* AC 107-005D Exact Field Geometry & Live Drone Blip */}
          <svg viewBox="0 0 160 160" className="absolute inset-0 w-full h-full">
            {/* P3–H–P7 Extension Line */}
            <line x1="12" y1={hY} x2="148" y2={hY} stroke="rgba(226, 232, 240, 0.28)" strokeWidth="0.9" />

            {/* Pilot Safety Line */}
            <line
              x1="16"
              y1={safetyY}
              x2="144"
              y2={safetyY}
              stroke="#f97316"
              strokeWidth="1.4"
              strokeOpacity="0.85"
            />

            {/* Outer Figure-8 Silhouette */}
            <path d={figure8OuterPath} fill="none" stroke="rgba(226, 232, 240, 0.65)" strokeWidth="1.1" />

            {/* Inner Emergency Circles (0.6 R) */}
            <circle cx={leftCx} cy={circleCy} r={rInPx} fill="rgba(14,165,233,0.12)" stroke="rgba(226,232,240,0.6)" strokeWidth="1" />
            <circle cx={rightCx} cy={circleCy} r={rInPx} fill="rgba(14,165,233,0.12)" stroke="rgba(226,232,240,0.6)" strokeWidth="1" />

            {/* Centerline Figure-8 Flight Track (R) */}
            <circle
              cx={leftCx}
              cy={circleCy}
              r={rPx}
              fill="none"
              stroke="#00e5ff"
              strokeWidth="1"
              strokeDasharray="2.5 2"
              strokeOpacity="0.7"
            />
            <circle
              cx={rightCx}
              cy={circleCy}
              r={rPx}
              fill="none"
              stroke="#ffb95f"
              strokeWidth="1"
              strokeDasharray="2.5 2"
              strokeOpacity="0.7"
            />

            {/* P1 - P7 Cones */}
            {cones.map((c) => (
              <circle key={c.label} cx={c.x} cy={c.y} r="1.8" fill="#f97316" />
            ))}

            {/* H Helipad at South Pocket (0, 0) */}
            <circle cx={hX} cy={hY} r="4.5" fill="#2563eb" stroke="#ffffff" strokeWidth="1" />
            <text x={hX} y={hY + 2.2} textAnchor="middle" fill="#ffffff" fontSize="6" fontFamily="JetBrains Mono" fontWeight="bold">
              H
            </text>

            {/* Cardinal North indicator */}
            <text x={80} y={11} textAnchor="middle" fill="#94a6be" fontSize="8" fontFamily="JetBrains Mono" fontWeight="bold">
              N
            </text>

            {/* Live Drone Vector Cone & Arrow */}
            <g transform={`translate(${droneX}, ${droneY}) rotate(${telemetry.headingDeg})`}>
              <polygon points="0,-16 6,0 -6,0" fill="#00e5ff" opacity="0.25" />
              <polygon points="0,-5.5 4,4 0,1.8 -4,4" fill="#00e5ff" />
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
