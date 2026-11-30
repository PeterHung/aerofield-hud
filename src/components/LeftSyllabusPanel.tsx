import React from 'react';
import {
  FieldClass,
  FlightMode,
  PracticeMode,
  SubjectId,
  SubjectRecord,
  WindDirection,
} from '../types/simulator';
import { FIELD_DIMENSIONS, SUBJECTS } from '../data/syllabus';
import { CheckCircle2, Lock, RotateCcw, SkipForward, SlidersHorizontal, XCircle } from 'lucide-react';

interface LeftSyllabusPanelProps {
  open: boolean;
  activeSubject: SubjectId;
  isSubjectRunning: boolean;
  records: Record<SubjectId, SubjectRecord>;
  practiceMode: PracticeMode;
  fieldClass: FieldClass;
  flightMode: FlightMode;
  windDir: WindDirection;
  onSelectSubject: (id: SubjectId) => void;
  onCyclePracticeMode: () => void;
  onCycleFieldClass: () => void;
  onCycleFlightMode: () => void;
  onCycleWindDir: () => void;
  onResetSession: () => void;
}

export const LeftSyllabusPanel: React.FC<LeftSyllabusPanelProps> = ({
  open,
  activeSubject,
  isSubjectRunning,
  records,
  practiceMode,
  fieldClass,
  flightMode,
  windDir,
  onSelectSubject,
  onCyclePracticeMode,
  onCycleFieldClass,
  onCycleFlightMode,
  onCycleWindDir,
  onResetSession,
}) => {
  if (!open) return null;

  const completedCount = Object.values(records).filter((r) => r.status === 'S').length;
  const progressPct = (completedCount / SUBJECTS.length) * 100;

  return (
    <aside
      aria-label="訓練科目與考場設定"
      className="fixed left-3 top-[4.5rem] bottom-3 w-[278px] z-30 hud-glass rounded-md flex flex-col justify-between overflow-hidden"
    >
      {/* Upper: A-G Exam Syllabus List */}
      <div className="flex flex-col min-h-0 flex-1 p-2.5">
        <div className="pb-2 border-b border-white/10">
          <div className="flex items-center justify-between">
            <h2 className="text-[11px] font-mono font-bold tracking-wider uppercase text-hud-cyan">
              訓練科目 · A–G 基本級
            </h2>
            <span className="text-[11px] font-mono font-semibold text-hud-emerald tabular-nums">
              {completedCount} / {SUBJECTS.length} 完成
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="術科科目完成進度"
            aria-valuemin={0}
            aria-valuemax={SUBJECTS.length}
            aria-valuenow={completedCount}
            className="w-full h-1 bg-surface-high rounded-full mt-1.5 overflow-hidden"
          >
            <div
              className="h-full bg-gradient-to-r from-hud-cyan to-hud-emerald transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <ul className="flex flex-col gap-1.5 mt-2 overflow-y-auto hud-scroll pr-1" aria-label="A 至 G 術科科目清單">
          {SUBJECTS.map((subj) => {
            const rec = records[subj.id];
            const isSelected = activeSubject === subj.id;
            const lockedByRunning = isSubjectRunning && !isSelected;
            const lockedByIndependent = practiceMode === 'independent' && !isSelected;
            const disabled = lockedByRunning || lockedByIndependent;

            return (
              <li key={subj.id}>
                <button
                  type="button"
                  disabled={disabled}
                  aria-current={isSelected ? 'true' : undefined}
                  onClick={() => onSelectSubject(subj.id)}
                  className={`relative w-full text-left px-2.5 py-2 rounded transition-all flex items-center justify-between gap-2 border ${
                    isSelected
                      ? 'bg-hud-cyan/12 border-hud-cyan/50 shadow-hud-cyan'
                      : disabled
                      ? 'bg-surface-low/40 border-white/5 opacity-55 cursor-not-allowed'
                      : 'bg-surface-low/70 border-white/5 hover:bg-surface-high/80 hover:border-hud-cyan/30'
                  }`}
                >
                  {isSelected && (
                    <span aria-hidden="true" className="absolute left-0 top-1 bottom-1 w-1 rounded-r bg-hud-cyan" />
                  )}

                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-5 h-5 rounded text-[11px] font-mono font-bold flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-hud-cyan text-[#041820]'
                          : rec.status === 'S'
                          ? 'bg-hud-emerald/20 text-hud-emerald'
                          : 'bg-surface-high text-on-surface-muted'
                      }`}
                    >
                      {subj.id}
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span
                        className={`text-xs font-semibold truncate ${
                          isSelected ? 'text-hud-cyan-light' : 'text-on-surface'
                        }`}
                      >
                        {subj.name}
                      </span>
                      <span className="text-[9px] font-mono tracking-wide text-on-surface-muted truncate" lang="en">
                        {subj.enName}
                      </span>
                    </div>
                  </div>

                  {/* Status Badge */}
                  <div className="shrink-0">
                    {rec.status === 'S' ? (
                      <span className="px-1.5 py-0.5 rounded bg-hud-emerald/20 text-hud-emerald-bright text-[10px] font-mono font-bold flex items-center gap-0.5">
                        <CheckCircle2 className="w-3 h-3" aria-hidden="true" /> S
                      </span>
                    ) : rec.status === 'N' ? (
                      <span className="px-1.5 py-0.5 rounded bg-surface-bright/80 text-on-surface-muted text-[10px] font-mono font-bold flex items-center gap-0.5">
                        <SkipForward className="w-2.5 h-2.5" aria-hidden="true" /> N
                      </span>
                    ) : rec.status === 'U' ? (
                      <span className="px-1.5 py-0.5 rounded bg-hud-danger/20 text-hud-danger text-[10px] font-mono font-bold flex items-center gap-0.5">
                        <XCircle className="w-3 h-3" aria-hidden="true" /> U
                      </span>
                    ) : isSelected && isSubjectRunning ? (
                      <span className="px-1.5 py-0.5 rounded bg-hud-amber text-[#1f1200] text-[9px] font-mono font-bold motion-safe:animate-pulse">
                        測驗中
                      </span>
                    ) : disabled ? (
                      <Lock className="w-3 h-3 text-on-surface-muted/60" aria-hidden="true" />
                    ) : (
                      <span className="text-[10px] font-mono text-on-surface-muted/70">待測</span>
                    )}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Lower: Field & Flight Controller Settings */}
      <div className="p-2.5 bg-surface-lowest/75 border-t border-white/10 flex flex-col gap-1.5">
        <div className="flex items-center justify-between mb-0.5">
          <h2 className="text-[10px] font-mono font-bold uppercase tracking-wider text-hud-cyan flex items-center gap-1">
            <SlidersHorizontal className="w-3 h-3" aria-hidden="true" /> 訓練設定（點擊切換）
          </h2>
          {isSubjectRunning && (
            <span className="text-[9px] font-mono text-hud-amber-bright">測驗鎖定</span>
          )}
        </div>

        <button
          type="button"
          disabled={isSubjectRunning}
          onClick={onCyclePracticeMode}
          className="w-full px-2.5 py-1.5 rounded hud-cell hover:border-hud-cyan/40 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-between text-xs transition-colors"
        >
          <span className="text-on-surface-muted">練習方式</span>
          <span className="font-mono font-semibold text-hud-cyan-light">
            {practiceMode === 'guided' ? '導引練習' : '獨立練習（依序）'}
          </span>
        </button>

        <button
          type="button"
          disabled={isSubjectRunning}
          onClick={onCycleFieldClass}
          className="w-full px-2.5 py-1.5 rounded hud-cell hover:border-hud-cyan/40 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-between text-xs transition-colors"
        >
          <span className="text-on-surface-muted">考場級別</span>
          <span className="font-mono font-semibold text-hud-cyan-soft">
            {FIELD_DIMENSIONS[fieldClass].label}
          </span>
        </button>

        <button
          type="button"
          disabled={isSubjectRunning}
          onClick={onCycleFlightMode}
          className="w-full px-2.5 py-1.5 rounded hud-cell hover:border-hud-cyan/40 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-between text-xs transition-colors"
        >
          <span className="text-on-surface-muted">飛行模式</span>
          <span
            className={`font-mono font-semibold ${
              flightMode === 'gps' ? 'text-hud-emerald' : 'text-hud-amber-bright'
            }`}
          >
            {flightMode === 'gps' ? '定位模式 (GPS)' : '姿態模式 (ATTI)'}
          </span>
        </button>

        <button
          type="button"
          disabled={isSubjectRunning}
          onClick={onCycleWindDir}
          className="w-full px-2.5 py-1.5 rounded hud-cell hover:border-hud-cyan/40 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-between text-xs transition-colors"
        >
          <span className="text-on-surface-muted">來風方向</span>
          <span className="font-mono font-semibold text-hud-amber-bright">
            {windDir === 270 ? '左側 270° (西風)' : '右側 090° (東風)'}
          </span>
        </button>

        <button
          type="button"
          onClick={onResetSession}
          className="mt-1 w-full py-1.5 rounded bg-surface-high/90 hover:bg-surface-bright border border-hud-cyan/25 text-hud-cyan-light font-mono text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          開始新訓練 · RESET
        </button>

        <p className="text-[10px] text-on-surface-muted/80 leading-relaxed pt-0.5">
          S：練習完成（不代表正式鑑測）。30 分鐘計時不含 A／G 檢查。
        </p>
      </div>
    </aside>
  );
};
