import React from 'react';
import {
  SubjectDefinition,
  SubjectMissionState,
  TelemetryData,
} from '../types/simulator';
import {
  AlertTriangle,
  Check,
  Gamepad,
  Pause,
  Play,
  Radar,
  Route,
  SkipForward,
  Square,
} from 'lucide-react';

interface BottomTelemetryDeckProps {
  sidebarOpen: boolean;
  telemetry: TelemetryData;
  subject: SubjectDefinition;
  isRunning: boolean;
  paused: boolean;
  subjectElapsedSec: number;
  checklistStepIndex: number;
  missionState: SubjectMissionState;
  showTrajectory: boolean;
  showRadar: boolean;
  showJoystick: boolean;
  onTogglePause: () => void;
  onStartOrConfirm: () => void;
  onSkipSubject: () => void;
  onAbortSubject: () => void;
  onAcknowledgeEmergency: () => void;
  onToggleTrajectory: () => void;
  onToggleRadar: () => void;
  onToggleJoystick: () => void;
  onToggleMotors: () => void;
}

function formatMinSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function getCardinalLabel(deg: number): string {
  const dirs = ['N 北', 'NE 東北', 'E 東', 'SE 東南', 'S 南', 'SW 西南', 'W 西', 'NW 西北'];
  return dirs[Math.round(((deg % 360) / 45)) % 8];
}

export const BottomTelemetryDeck: React.FC<BottomTelemetryDeckProps> = ({
  sidebarOpen,
  telemetry,
  subject,
  isRunning,
  paused,
  subjectElapsedSec,
  checklistStepIndex,
  missionState,
  showTrajectory,
  showRadar,
  showJoystick,
  onTogglePause,
  onStartOrConfirm,
  onSkipSubject,
  onAbortSubject,
  onAcknowledgeEmergency,
  onToggleTrajectory,
  onToggleRadar,
  onToggleJoystick,
  onToggleMotors,
}) => {
  const currentChecklistStep =
    subject.isChecklist && subject.steps ? subject.steps[checklistStepIndex] : undefined;

  const leftOffsetClass = sidebarOpen ? 'left-[302px]' : 'left-3';

  return (
    <div
      className={`fixed bottom-3 ${leftOffsetClass} right-3 z-30 flex flex-col gap-2 transition-all duration-300 pointer-events-none`}
    >
      <div className="w-full max-w-[1060px] mx-auto flex flex-col gap-2 pointer-events-auto">
        {/* Row 1: 6-Cell Digital Avionics Telemetry Ribbon */}
        <div className="hud-glass rounded-md p-1.5 grid grid-cols-3 lg:grid-cols-6 gap-1.5">
          {/* Altitude */}
          <div className="hud-cell rounded px-2.5 py-1.5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-mono uppercase tracking-wider text-on-surface-muted">
                高度 ALT
              </span>
              <span
                className={`text-[9px] font-mono ${
                  telemetry.y > 0.2 ? 'text-hud-emerald' : 'text-on-surface-muted/70'
                }`}
              >
                {telemetry.y > 0.2 ? 'AIRBORNE' : 'GROUND'}
              </span>
            </div>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="font-mono font-bold text-xl leading-none text-hud-cyan-light tabular-nums">
                {telemetry.y.toFixed(1)}
              </span>
              <span className="text-[10px] font-mono text-on-surface-muted">m</span>
            </div>
          </div>

          {/* Ground Speed */}
          <div className="hud-cell rounded px-2.5 py-1.5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-mono uppercase tracking-wider text-on-surface-muted">
                水平速度 SPD
              </span>
              <span className="text-[9px] font-mono text-hud-cyan-soft">
                {telemetry.groundSpeed > 4.5 ? '高速' : '穩定'}
              </span>
            </div>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="font-mono font-bold text-xl leading-none text-hud-cyan-light tabular-nums">
                {telemetry.groundSpeed.toFixed(1)}
              </span>
              <span className="text-[10px] font-mono text-on-surface-muted">m/s</span>
            </div>
          </div>

          {/* Vertical Speed */}
          <div className="hud-cell rounded px-2.5 py-1.5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-mono uppercase tracking-wider text-on-surface-muted">
                升降 V/S
              </span>
              <span className="text-[9px] font-mono text-hud-emerald">
                {Math.abs(telemetry.verticalSpeed) < 0.15 ? '等高' : telemetry.verticalSpeed > 0 ? '爬升' : '下降'}
              </span>
            </div>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="font-mono font-bold text-xl leading-none text-hud-emerald-bright tabular-nums">
                {telemetry.verticalSpeed >= 0 ? '+' : ''}
                {telemetry.verticalSpeed.toFixed(1)}
              </span>
              <span className="text-[10px] font-mono text-on-surface-muted">m/s</span>
            </div>
          </div>

          {/* Heading */}
          <div className="hud-cell rounded px-2.5 py-1.5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-mono uppercase tracking-wider text-on-surface-muted">
                航向 HDG
              </span>
              <span className="text-[9px] font-mono text-hud-cyan">
                {getCardinalLabel(telemetry.headingDeg)}
              </span>
            </div>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="font-mono font-bold text-xl leading-none text-hud-cyan-light tabular-nums">
                {String(Math.round(telemetry.headingDeg) % 360).padStart(3, '0')}°
              </span>
              <span className="text-[10px] font-mono text-on-surface-muted">MAG</span>
            </div>
          </div>

          {/* Battery */}
          <div className="hud-cell rounded px-2.5 py-1.5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-mono uppercase tracking-wider text-on-surface-muted">
                電量 BAT
              </span>
              <span className="text-[9px] font-mono text-hud-emerald tabular-nums">
                {telemetry.voltage.toFixed(1)}V
              </span>
            </div>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span
                className={`font-mono font-bold text-xl leading-none tabular-nums ${
                  telemetry.batteryPct < 25 ? 'text-hud-danger' : 'text-hud-emerald-bright'
                }`}
              >
                {Math.round(telemetry.batteryPct)}
              </span>
              <span className="text-[10px] font-mono text-on-surface-muted">%</span>
            </div>
          </div>

          {/* Subject Timer + Pause */}
          <div className="hud-cell rounded px-2.5 py-1.5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-mono uppercase tracking-wider text-on-surface-muted">
                訓練時間
              </span>
              <button
                type="button"
                onClick={onTogglePause}
                className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold flex items-center gap-0.5 transition-colors ${
                  paused
                    ? 'bg-hud-amber text-[#1f1200]'
                    : 'bg-surface-high text-on-surface hover:text-hud-cyan'
                }`}
              >
                {paused ? (
                  <Play className="w-2.5 h-2.5" aria-hidden="true" />
                ) : (
                  <Pause className="w-2.5 h-2.5" aria-hidden="true" />
                )}
                {paused ? '繼續 P' : '暫停 P'}
              </button>
            </div>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="font-mono font-bold text-xl leading-none text-hud-amber-bright tabular-nums">
                {formatMinSec(subjectElapsedSec)}
              </span>
              <span className="text-[9px] font-mono text-on-surface-muted">
                {isRunning ? 'LIVE' : 'READY'}
              </span>
            </div>
          </div>
        </div>

        {/* Row 2: Active Subject Mission Action Deck */}
        <div className="hud-glass-strong rounded-md px-3.5 py-2.5 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Left: Subject Identity + Live Guidance / Checklist Step */}
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className="w-10 h-10 rounded bg-hud-cyan text-[#041820] font-mono font-bold text-lg flex items-center justify-center shrink-0 shadow-hud-cyan">
                {subject.id}
              </div>

              <div className="flex flex-col min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-bold text-sm text-hud-cyan-light">
                    {subject.name}
                  </h2>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-on-surface-muted" lang="en">
                    {subject.enName}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold ${
                      isRunning
                        ? missionState.emergencyTriggered && !missionState.emergencyAcknowledged
                          ? 'bg-hud-danger/25 text-hud-danger border border-hud-danger/50 motion-safe:animate-pulse'
                          : 'bg-hud-cyan/15 text-hud-cyan border border-hud-cyan/35'
                        : 'bg-surface-high text-on-surface-muted'
                    }`}
                  >
                    {!isRunning
                      ? '準備就緒'
                      : subject.isChecklist && subject.steps
                      ? `步驟 ${checklistStepIndex + 1} / ${subject.steps.length} · ${currentChecklistStep?.category ?? ''}`
                      : missionState.stageLabel}
                  </span>
                </div>

                <p className="text-xs text-on-surface/90 mt-1 leading-snug">
                  {!isRunning
                    ? subject.detailRule
                    : subject.isChecklist && currentChecklistStep
                    ? `${currentChecklistStep.title}：${currentChecklistStep.detail}`
                    : missionState.message}
                </p>

                {/* Progress bar when running */}
                {isRunning && (() => {
                  const pct = Math.round(
                    subject.isChecklist && subject.steps
                      ? (checklistStepIndex / subject.steps.length) * 100
                      : missionState.stageProgress * 100
                  );
                  return (
                    <div
                      role="progressbar"
                      aria-label="目前科目執行進度"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={pct}
                      className="w-full max-w-md h-1 bg-surface-high rounded-full mt-1.5 overflow-hidden"
                    >
                      <div
                        className="h-full bg-gradient-to-r from-hud-cyan to-hud-emerald transition-all duration-200"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Right: Action Buttons */}
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              {isRunning && !subject.isChecklist && (
                <button
                  type="button"
                  onClick={onToggleMotors}
                  className={`px-2.5 py-2 rounded text-xs font-mono font-semibold border transition-colors ${
                    telemetry.motorsArmed
                      ? 'bg-hud-emerald/15 border-hud-emerald/40 text-hud-emerald-bright'
                      : 'bg-surface-high hover:bg-surface-bright border-hud-cyan/30 text-hud-cyan-light'
                  }`}
                >
                  {telemetry.motorsArmed ? '馬達運轉中' : '啟動馬達 [Space]'}
                </button>
              )}

              {isRunning && subject.id === 'F' && missionState.emergencyTriggered && !missionState.emergencyAcknowledged && (
                <button
                  type="button"
                  onClick={onAcknowledgeEmergency}
                  className="px-3 py-2 rounded bg-hud-danger hover:bg-red-500 text-white font-bold text-xs flex items-center gap-1.5 motion-safe:animate-pulse shadow-lg"
                >
                  <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                  緊急返航確認 [R]
                </button>
              )}

              {/* Primary CTA */}
              {!isRunning ? (
                <button
                  type="button"
                  onClick={onStartOrConfirm}
                  className="px-4 py-2 rounded bg-hud-amber hover:bg-hud-amber-bright text-[#1f1200] font-bold text-xs tracking-wide flex items-center gap-1.5 shadow-hud-amber transition-all"
                >
                  <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  開始科目 [Enter]
                </button>
              ) : subject.isChecklist ? (
                <button
                  type="button"
                  onClick={onStartOrConfirm}
                  className="px-4 py-2 rounded bg-hud-amber hover:bg-hud-amber-bright text-[#1f1200] font-bold text-xs tracking-wide flex items-center gap-1.5 shadow-hud-amber transition-all"
                >
                  <Check className="w-4 h-4" aria-hidden="true" />
                  完成檢查・確認 [Enter]
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onAbortSubject}
                  className="px-3 py-2 rounded bg-hud-danger/15 hover:bg-hud-danger/30 border border-hud-danger/40 text-hud-danger font-semibold text-xs flex items-center gap-1 transition-colors"
                >
                  <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                  中止 (U)
                </button>
              )}

              <button
                type="button"
                onClick={onSkipSubject}
                className="px-3 py-2 rounded bg-surface-high/90 hover:bg-surface-bright border border-white/10 text-on-surface-muted hover:text-on-surface text-xs font-medium flex items-center gap-1 transition-colors"
              >
                <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
                略過
              </button>
            </div>
          </div>

          {/* Bottom Strip: Keyboard Legend & Quick Overlay Toggles */}
          <div className="pt-1.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] text-on-surface-muted">
              <span>
                <kbd className="px-1 py-0.5 rounded bg-surface-high text-hud-cyan-light">Space</kbd> 啟動馬達
              </span>
              <span>
                <kbd className="px-1 py-0.5 rounded bg-surface-high text-hud-cyan-light">W/S</kbd> 高度
              </span>
              <span>
                <kbd className="px-1 py-0.5 rounded bg-surface-high text-hud-cyan-light">Q/E</kbd> 轉向
              </span>
              <span>
                <kbd className="px-1 py-0.5 rounded bg-surface-high text-hud-cyan-light">↑↓←→</kbd> 前後/平移
              </span>
              <span>
                <kbd className="px-1 py-0.5 rounded bg-surface-high text-hud-cyan-light">Shift</kbd> 35% 微調
              </span>
              <span>
                <kbd className="px-1 py-0.5 rounded bg-surface-high text-hud-cyan-light">R</kbd> 緊急返航口令
              </span>
            </div>

            <div className="flex items-center gap-1.5" role="group" aria-label="輔助顯示開關">
              <button
                type="button"
                aria-pressed={showTrajectory}
                onClick={onToggleTrajectory}
                className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 border transition-colors ${
                  showTrajectory
                    ? 'bg-hud-cyan/15 border-hud-cyan/40 text-hud-cyan-light'
                    : 'bg-surface-low border-white/10 text-on-surface-muted hover:text-on-surface'
                }`}
              >
                <Route className="w-3 h-3" aria-hidden="true" />
                航線
              </button>
              <button
                type="button"
                aria-pressed={showRadar}
                onClick={onToggleRadar}
                className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 border transition-colors ${
                  showRadar
                    ? 'bg-hud-cyan/15 border-hud-cyan/40 text-hud-cyan-light'
                    : 'bg-surface-low border-white/10 text-on-surface-muted hover:text-on-surface'
                }`}
              >
                <Radar className="w-3 h-3" aria-hidden="true" />
                俯視圖
              </button>
              <button
                type="button"
                aria-pressed={showJoystick}
                onClick={onToggleJoystick}
                className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 border transition-colors ${
                  showJoystick
                    ? 'bg-hud-cyan/15 border-hud-cyan/40 text-hud-cyan-light'
                    : 'bg-surface-low border-white/10 text-on-surface-muted hover:text-on-surface'
                }`}
              >
                <Gamepad className="w-3 h-3" aria-hidden="true" />
                搖桿
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
