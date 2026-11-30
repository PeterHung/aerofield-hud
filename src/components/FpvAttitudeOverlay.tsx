import React from 'react';
import { TelemetryData } from '../types/simulator';

interface FpvAttitudeOverlayProps {
  visible: boolean;
  telemetry: TelemetryData;
}

/**
 * 第一人稱 FPV 視角專屬航電人工地平線與俯仰刻尺 HUD
 */
export const FpvAttitudeOverlay: React.FC<FpvAttitudeOverlayProps> = ({ visible, telemetry }) => {
  if (!visible) return null;

  const pitchOffset = telemetry.pitchDeg * 3.2;
  const rollAngle = telemetry.rollDeg;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex items-center justify-center">
      <svg
        viewBox="0 0 420 260"
        role="img"
        aria-label={`FPV 人工地平線：速度 ${telemetry.groundSpeed.toFixed(1)} 公尺每秒，高度 ${telemetry.y.toFixed(1)} 公尺`}
        className="w-[380px] h-[240px] opacity-85"
      >
        <defs>
          <clipPath id="fpvClip">
            <rect x="60" y="30" width="300" height="200" rx="8" />
          </clipPath>
        </defs>

        {/* Moving Pitch & Roll Horizon Ladder */}
        <g clipPath="url(#fpvClip)">
          <g transform={`translate(210, ${130 + pitchOffset}) rotate(${rollAngle})`}>
            {/* Horizon line */}
            <line x1="-110" y1="0" x2="-28" y2="0" stroke="#00e5ff" strokeWidth="2" />
            <line x1="28" y1="0" x2="110" y2="0" stroke="#00e5ff" strokeWidth="2" />
            {/* +10 deg */}
            <line x1="-52" y1="-36" x2="-18" y2="-36" stroke="#38bdf8" strokeWidth="1.4" />
            <line x1="18" y1="-36" x2="52" y2="-36" stroke="#38bdf8" strokeWidth="1.4" />
            <text x="-76" y="-32" fill="#38bdf8" fontSize="9" fontFamily="JetBrains Mono">+10</text>
            {/* -10 deg */}
            <line x1="-52" y1="36" x2="-18" y2="36" stroke="#ffb95f" strokeWidth="1.4" strokeDasharray="4 3" />
            <line x1="18" y1="36" x2="52" y2="36" stroke="#ffb95f" strokeWidth="1.4" strokeDasharray="4 3" />
            <text x="-76" y="40" fill="#ffb95f" fontSize="9" fontFamily="JetBrains Mono">-10</text>
          </g>
        </g>

        {/* Fixed Center Aircraft Boresight Reticle */}
        <g transform="translate(210, 130)">
          <circle cx="0" cy="0" r="3" fill="#00e5ff" />
          <path d="M-22 0 H-8 L-4 5 M22 0 H8 L4 5" stroke="#00e5ff" strokeWidth="2" fill="none" />
        </g>

        {/* Left Speed Bracket */}
        <path d="M56 50 H48 V210 H56" stroke="rgba(0,229,255,0.55)" strokeWidth="1.5" fill="none" />
        <text x="12" y="126" fill="#94a6be" fontSize="8" fontFamily="JetBrains Mono">SPD</text>
        <text x="12" y="139" fill="#00e5ff" fontSize="12" fontWeight="bold" fontFamily="JetBrains Mono">
          {telemetry.groundSpeed.toFixed(1)}
        </text>

        {/* Right Altitude Bracket */}
        <path d="M364 50 H372 V210 H364" stroke="rgba(0,229,255,0.55)" strokeWidth="1.5" fill="none" />
        <text x="378" y="126" fill="#94a6be" fontSize="8" fontFamily="JetBrains Mono">ALT</text>
        <text x="378" y="139" fill="#6ffbbe" fontSize="12" fontWeight="bold" fontFamily="JetBrains Mono">
          {telemetry.y.toFixed(1)}m
        </text>
      </svg>
    </div>
  );
};
