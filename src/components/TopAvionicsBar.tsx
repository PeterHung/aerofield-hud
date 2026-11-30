import React from 'react';
import {
  CameraViewMode,
  FieldClass,
  FlightMode,
  WindDirection,
} from '../types/simulator';
import { FIELD_DIMENSIONS } from '../data/syllabus';
import {
  BookOpen,
  ClipboardList,
  Compass,
  Eye,
  Gamepad2,
  Home,
  Layers,
  LogOut,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  Video,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';

interface TopAvionicsBarProps {
  fieldClass: FieldClass;
  flightMode: FlightMode;
  windDir: WindDirection;
  cameraMode: CameraViewMode;
  onCameraModeChange: (mode: CameraViewMode) => void;
  remainingSeconds: number;
  flightTimerActive: boolean;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onOpenRecords: () => void;
  onOpenHelp: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  motorsArmed: boolean;
  authEnabled?: boolean;
  userLabel?: string;
  hubUrl?: string;
  onSignOut?: () => void;
}

function formatClock(sec: number): string {
  const clamped = Math.max(0, Math.floor(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const TopAvionicsBar: React.FC<TopAvionicsBarProps> = ({
  fieldClass,
  flightMode,
  windDir,
  cameraMode,
  onCameraModeChange,
  remainingSeconds,
  flightTimerActive,
  soundEnabled,
  onToggleSound,
  onOpenRecords,
  onOpenHelp,
  isFullscreen,
  onToggleFullscreen,
  sidebarOpen,
  onToggleSidebar,
  motorsArmed,
  authEnabled,
  userLabel,
  hubUrl,
  onSignOut,
}) => {
  const dims = FIELD_DIMENSIONS[fieldClass];

  const cameraButtons: { id: CameraViewMode; label: string; sub: string; icon: React.ReactNode }[] = [
    { id: 'visual', label: '目視', sub: '3RD', icon: <Eye className="w-3.5 h-3.5" aria-hidden="true" /> },
    { id: 'chase', label: '跟隨', sub: 'CHASE', icon: <Video className="w-3.5 h-3.5" aria-hidden="true" /> },
    { id: 'fpv', label: 'FPV', sub: 'HUD', icon: <Gamepad2 className="w-3.5 h-3.5" aria-hidden="true" /> },
    { id: 'top', label: '俯視', sub: 'TOP', icon: <Layers className="w-3.5 h-3.5" aria-hidden="true" /> },
  ];

  const isLowTime = remainingSeconds < 300;

  return (
    <header className="fixed top-3 left-3 right-3 z-40 h-14 hud-glass rounded-md px-3 flex items-center justify-between gap-3">
      {/* Left: Sidebar toggle + Brand Mark + Live Exam Parameter Pills */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-expanded={sidebarOpen}
          aria-label={sidebarOpen ? '收合任務側欄' : '展開任務側欄'}
          title={sidebarOpen ? '收合任務側欄' : '展開任務側欄'}
          className="p-2 rounded bg-surface-high/80 hover:bg-surface-bright text-hud-cyan-light transition-colors shrink-0 border border-white/5"
        >
          {sidebarOpen ? (
            <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
          ) : (
            <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
          )}
        </button>

        {/* Custom Vector Aerospace Emblem */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 rounded bg-hud-cyan/15 border border-hud-cyan/40 flex items-center justify-center shadow-hud-cyan">
            <svg viewBox="0 0 32 32" className="w-5 h-5 text-hud-cyan" fill="none" aria-hidden="true">
              <circle cx="8" cy="8" r="4" stroke="currentColor" strokeWidth="1.8" />
              <circle cx="24" cy="8" r="4" stroke="currentColor" strokeWidth="1.8" />
              <circle cx="8" cy="24" r="4" stroke="currentColor" strokeWidth="1.8" />
              <circle cx="24" cy="24" r="4" stroke="currentColor" strokeWidth="1.8" />
              <path d="M11 11L21 21M21 11L11 21" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <rect x="13" y="13" width="6" height="6" rx="1.2" fill="currentColor" />
            </svg>
          </div>
          <div className="flex flex-col leading-none">
            <div className="flex items-center gap-1.5">
              <h1 className="font-bold tracking-wider text-sm text-hud-cyan-light">AEROFIELD</h1>
              <span className="px-1.5 py-0.5 rounded bg-hud-cyan/15 border border-hud-cyan/30 text-[10px] font-mono font-semibold text-hud-cyan">
                AC 107-005D
              </span>
            </div>
            <span className="text-[11px] text-on-surface-muted mt-0.5 whitespace-nowrap">
              無人多旋翼機基本級術科模擬器
            </span>
          </div>
        </div>

        <div className="hidden xl:block h-6 w-px bg-white/10 mx-0.5" aria-hidden="true" />

        {/* Live Field / Flight / Wind Badges */}
        <div className="hidden xl:flex items-center gap-1.5 min-w-0">
          <span className="px-2 py-1 rounded bg-surface-low/90 border border-white/10 text-[11px] font-mono text-hud-cyan-soft whitespace-nowrap">
            {dims.fieldClass} 級 {dims.length}×{dims.width}m
          </span>
          <span
            className={`px-2 py-1 rounded bg-surface-low/90 border text-[11px] font-mono flex items-center gap-1.5 whitespace-nowrap ${
              flightMode === 'gps'
                ? 'border-hud-emerald/30 text-hud-emerald'
                : 'border-hud-amber/40 text-hud-amber-bright'
            }`}
          >
            <span
              aria-hidden="true"
              className={`w-1.5 h-1.5 rounded-full ${
                flightMode === 'gps'
                  ? 'bg-hud-emerald motion-safe:animate-pulse'
                  : 'bg-hud-amber motion-safe:animate-pulse'
              }`}
            />
            {flightMode === 'gps' ? '定位 P-MODE' : '姿態 ATTI'}
          </span>
          <span className="px-2 py-1 rounded bg-surface-low/90 border border-white/10 text-[11px] font-mono text-hud-amber-bright flex items-center gap-1 whitespace-nowrap">
            <Wind className="w-3 h-3" aria-hidden="true" />
            {windDir === 270 ? '270° 西風' : '090° 東風'}
          </span>
          <span
            className={`hidden 2xl:flex items-center gap-1 px-2 py-1 rounded text-[11px] font-mono border whitespace-nowrap ${
              motorsArmed
                ? 'bg-hud-emerald/15 border-hud-emerald/40 text-hud-emerald-bright'
                : 'bg-surface-low/90 border-white/10 text-on-surface-muted'
            }`}
          >
            <Compass className="w-3 h-3" aria-hidden="true" />
            {motorsArmed ? '馬達已啟動' : '待命 DISARMED'}
          </span>
        </div>
      </div>

      {/* Center: Camera Viewpoint Segmented Control */}
      <div
        role="group"
        aria-label="攝影機視角切換"
        className="flex items-center gap-1 bg-surface-lowest/80 p-1 rounded border border-white/10 shrink-0"
      >
        {cameraButtons.map((btn) => {
          const active = cameraMode === btn.id;
          return (
            <button
              key={btn.id}
              type="button"
              aria-pressed={active}
              onClick={() => onCameraModeChange(btn.id)}
              className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1.5 transition-all whitespace-nowrap ${
                active
                  ? 'bg-hud-cyan text-[#041820] font-bold shadow-hud-cyan'
                  : 'text-on-surface-muted hover:text-on-surface hover:bg-surface-high/70'
              }`}
            >
              {btn.icon}
              <span>{btn.label}</span>
              <span className={`hidden md:inline text-[9px] font-mono ${active ? 'text-[#041820]/80' : 'text-on-surface-muted/70'}`}>
                {btn.sub}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-pressed={isFullscreen}
          aria-label={isFullscreen ? '退出全螢幕' : '切換全螢幕'}
          title="切換全螢幕 (F11)"
          className="ml-0.5 p-2 rounded text-on-surface-muted hover:text-hud-cyan hover:bg-surface-high/70 transition-colors"
        >
          {isFullscreen ? (
            <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Right: Mission Flight Timer + Utility Buttons */}
      <div className="flex items-center gap-2 shrink-0">
        <div
          className={`flex items-center gap-2 px-2.5 py-1 rounded border ${
            isLowTime
              ? 'bg-hud-danger/15 border-hud-danger/50'
              : 'bg-surface-low/90 border-white/10'
          }`}
          title="AC 107-005D 30 分鐘飛行測驗總時限（不含 A/G 檢查）"
        >
          <div className="flex flex-col leading-none">
            <span className="text-[9px] font-mono uppercase tracking-wider text-on-surface-muted">
              飛行時限
            </span>
            <span className="text-[8px] font-mono text-on-surface-muted/70">
              {flightTimerActive ? '計時中' : 'A/G 不計時'}
            </span>
          </div>
          <span
            className={`font-mono font-bold text-base tabular-nums tracking-wider ${
              isLowTime ? 'text-hud-danger motion-safe:animate-pulse' : 'text-hud-amber-bright'
            }`}
          >
            {formatClock(remainingSeconds)}
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenRecords}
          aria-label="開啟訓練紀錄"
          className="px-2.5 py-1.5 rounded bg-surface-high/85 hover:bg-surface-bright border border-white/10 text-xs font-medium text-on-surface flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <ClipboardList className="w-3.5 h-3.5 text-hud-cyan" aria-hidden="true" />
          <span className="hidden sm:inline">訓練紀錄</span>
        </button>

        <button
          type="button"
          onClick={onToggleSound}
          aria-pressed={soundEnabled}
          aria-label={soundEnabled ? '音效開，點擊靜音' : '靜音，點擊開啟音效'}
          title={soundEnabled ? '關閉飛控與馬達音效' : '開啟飛控與馬達音效'}
          className={`px-2.5 py-1.5 rounded border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
            soundEnabled
              ? 'bg-hud-cyan/15 border-hud-cyan/40 text-hud-cyan'
              : 'bg-surface-high/85 border-white/10 text-on-surface-muted hover:text-on-surface'
          }`}
        >
          {soundEnabled ? (
            <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span className="hidden md:inline">{soundEnabled ? '音效開' : '靜音'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenHelp}
          className="px-2.5 py-1.5 rounded bg-hud-amber hover:bg-hud-amber-bright text-[#1f1200] font-bold text-xs flex items-center gap-1.5 transition-all shadow-hud-amber whitespace-nowrap"
        >
          <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
          <span>操作說明</span>
        </button>

        {authEnabled && (
          <div className="flex items-center gap-1 pl-1 border-l border-white/10">
            {hubUrl && (
              <a
                href={hubUrl}
                aria-label="返回 Peter's Work Hub"
                title="返回 Peter's Work Hub"
                className="p-2 rounded bg-surface-high/85 hover:bg-surface-bright border border-white/10 text-hud-cyan-light transition-colors"
              >
                <Home className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                aria-label={`登出（${userLabel || '目前帳號'}）`}
                title={`登出 (${userLabel || '已登入'})`}
                className="px-2 py-1.5 rounded bg-surface-high/85 hover:bg-hud-danger/25 border border-white/10 hover:border-hud-danger/40 text-on-surface-muted hover:text-hud-danger text-xs flex items-center gap-1 transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden 2xl:inline max-w-[84px] truncate font-mono text-[10px]">
                  {userLabel || '登出'}
                </span>
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
};
