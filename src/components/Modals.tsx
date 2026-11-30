import React, { useEffect, useId, useRef } from 'react';
import {
  FieldClass,
  FlightMode,
  PracticeMode,
  SubjectId,
  SubjectRecord,
  WindDirection,
} from '../types/simulator';
import { FIELD_DIMENSIONS, SUBJECTS } from '../data/syllabus';
import {
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Download,
  Keyboard,
  ShieldAlert,
  SkipForward,
  X,
  XCircle,
} from 'lucide-react';

interface NativeModalDialogProps {
  open: boolean;
  onClose: () => void;
  titleId: string;
  maxWidthClass: string;
  children: React.ReactNode;
}

/**
 * 原生 <dialog> Modal 容器：
 * - 使用 showModal() 進入 Top Layer 並自動將背景設為 inert、管理焦點與 Esc 關閉
 * - 透過 closedby="any" 宣告式啟用點擊背景關閉（Light Dismiss）
 * - 針對尚未支援 closedBy 的瀏覽器（如 Safari）提供點擊座標 fallback
 */
const NativeModalDialog: React.FC<NativeModalDialogProps> = ({
  open,
  onClose,
  titleId,
  maxWidthClass,
  children,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleNativeClose = () => {
      onClose();
    };
    dialog.addEventListener('close', handleNativeClose);

    // Fallback for browsers without closedby support (e.g. Safari)
    const supportsClosedBy =
      typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype;

    const handleBackdropClick = (event: MouseEvent) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const isDialogContent =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (isDialogContent) return;
      dialog.close();
    };

    if (!supportsClosedBy) {
      dialog.addEventListener('click', handleBackdropClick);
    }

    return () => {
      dialog.removeEventListener('close', handleNativeClose);
      if (!supportsClosedBy) {
        dialog.removeEventListener('click', handleBackdropClick);
      }
    };
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
      className={`hud-dialog w-full ${maxWidthClass}`}
    >
      <div className="w-full hud-glass-strong rounded-lg overflow-hidden flex flex-col max-h-[88dvh]">
        {children}
      </div>
    </dialog>
  );
};

interface HelpModalProps {
  open: boolean;
  onClose: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ open, onClose }) => {
  const titleId = useId();

  const keyBindings = [
    { key: 'Enter', desc: '開始科目 / 檢查確認 / 下一科' },
    { key: 'Space', desc: '啟動／關閉無刷馬達（地面安全鎖）' },
    { key: 'W / S', desc: '垂直上升 / 垂直下降（油門）' },
    { key: 'Q/E · A/D', desc: '機頭左轉 / 右轉（偏航）' },
    { key: '↑ / ↓', desc: '依機頭方向前進 / 後退（俯仰）' },
    { key: '← / →', desc: '依機身橫向左平移 / 右平移（滾轉）' },
    { key: 'Shift（按住）', desc: '切換 35% 慢速精準微調模式' },
    { key: 'R', desc: '科目 F 緊急返航口令觸發／確認' },
    { key: 'P', desc: '暫停 / 繼續模擬與計時' },
    { key: 'F11 / Esc', desc: '切換考場全螢幕 / 關閉視窗' },
  ];

  return (
    <NativeModalDialog
      open={open}
      onClose={onClose}
      titleId={titleId}
      maxWidthClass="max-w-2xl"
    >
      <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between bg-surface-lowest/70">
        <div className="flex items-center gap-2.5">
          <BookOpen className="w-5 h-5 text-hud-cyan shrink-0" aria-hidden="true" />
          <div>
            <h2 id={titleId} className="font-bold text-base text-hud-cyan-light">
              AEROFIELD · 操作說明（AC 107-005D 基本級）
            </h2>
            <p className="text-[11px] font-mono text-on-surface-muted" lang="en">
              CIVIL AERONAUTICS ADMINISTRATION · MULTI-ROTOR BASIC PRACTICAL EXAM
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="關閉操作說明"
          className="p-2 rounded bg-surface-high hover:bg-surface-bright text-on-surface-muted hover:text-white transition-colors"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="p-5 overflow-y-auto hud-scroll flex flex-col gap-4">
        {/* CAA Regulation Banner */}
        <div className="p-3.5 rounded bg-hud-amber/10 border border-hud-amber/35 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-hud-amber-bright shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-xs leading-relaxed text-on-surface">
            <p className="font-bold text-hud-amber-bright mb-1">
              民航局 AC 107-005D（勘誤 2026.1.21）測驗規範重點
            </p>
            <ul className="list-disc pl-4 space-y-1 text-on-surface/90">
              <li>30 分鐘飛行測驗時限<strong>不含 A 飛行前檢查與 G 飛行後檢查</strong>。</li>
              <li>支援 I 級（80×20m）、II 級（120×30m）、III 級（160×40m）三種標準考場。</li>
              <li>「姿態模式（ATTI）」模擬真實慣性與側風飄移（270° 西風／90° 東風），飛手需主動打桿修正；「定位模式（P-MODE）」提供 GPS 煞車輔助。</li>
              <li>本模擬器標記「S」僅代表練習完成，不代表正式術科鑑測合格。</li>
            </ul>
          </div>
        </div>

        {/* Keyboard Table */}
        <div>
          <h3 className="text-xs font-mono uppercase tracking-wider text-hud-cyan font-bold mb-2 flex items-center gap-1.5">
            <Keyboard className="w-4 h-4" aria-hidden="true" /> 鍵盤操控對照（亦支援右側與左側 Mode 2 觸控虛擬搖桿）
          </h3>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {keyBindings.map((item) => (
              <li
                key={item.key}
                className="hud-cell rounded px-3 py-2 flex items-center justify-between gap-2 text-xs"
              >
                <kbd className="px-2 py-0.5 rounded bg-surface-high border border-hud-cyan/25 font-mono text-[11px] font-bold text-hud-cyan-light whitespace-nowrap">
                  {item.key}
                </kbd>
                <span className="text-on-surface/90 text-right">{item.desc}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="px-5 py-3 border-t border-white/10 bg-surface-lowest/70 flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="px-5 py-1.5 rounded bg-hud-cyan text-[#041820] font-bold text-xs hover:brightness-110 transition-all"
        >
          了解，返回考場
        </button>
      </div>
    </NativeModalDialog>
  );
};

interface RecordsModalProps {
  open: boolean;
  onClose: () => void;
  records: Record<SubjectId, SubjectRecord>;
  activeSubjectId: SubjectId;
  isSubjectRunning: boolean;
  subjectElapsedSec: number;
  practiceMode: PracticeMode;
  fieldClass: FieldClass;
  flightMode: FlightMode;
  windDir: WindDirection;
  totalFlightUsedSec: number;
  onExportJson: () => void;
}

function formatSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const RecordsModal: React.FC<RecordsModalProps> = ({
  open,
  onClose,
  records,
  activeSubjectId,
  isSubjectRunning,
  subjectElapsedSec,
  practiceMode,
  fieldClass,
  flightMode,
  windDir,
  totalFlightUsedSec,
  onExportJson,
}) => {
  const titleId = useId();

  const list = SUBJECTS.map((s) => ({ def: s, rec: records[s.id] }));
  const countS = list.filter((x) => x.rec.status === 'S').length;
  const countU = list.filter((x) => x.rec.status === 'U').length;
  const countN = list.filter((x) => x.rec.status === 'N').length;

  return (
    <NativeModalDialog
      open={open}
      onClose={onClose}
      titleId={titleId}
      maxWidthClass="max-w-3xl"
    >
      <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between bg-surface-lowest/70">
        <div className="flex items-center gap-2.5">
          <ClipboardList className="w-5 h-5 text-hud-cyan shrink-0" aria-hidden="true" />
          <div>
            <h2 id={titleId} className="font-bold text-base text-hud-cyan-light">
              AEROFIELD · 無人多旋翼機基本級訓練紀錄
            </h2>
            <p className="text-[11px] font-mono text-on-surface-muted">
              {FIELD_DIMENSIONS[fieldClass].label} ·{' '}
              {practiceMode === 'guided' ? '導引練習' : '獨立練習'} ·{' '}
              {flightMode === 'gps' ? '定位模式' : '姿態模式'} · 來風 {windDir}°
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="關閉訓練紀錄"
          className="p-2 rounded bg-surface-high hover:bg-surface-bright text-on-surface-muted hover:text-white transition-colors"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="p-5 overflow-y-auto hud-scroll flex flex-col gap-4">
        {/* Summary KPI Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="hud-cell rounded p-3">
            <span className="text-[10px] font-mono text-on-surface-muted uppercase">累計飛行測驗時間</span>
            <div className="font-mono font-bold text-xl text-hud-amber-bright mt-0.5 tabular-nums">
              {formatSec(totalFlightUsedSec)} <span className="text-xs text-on-surface-muted">/ 30:00</span>
            </div>
          </div>
          <div className="hud-cell rounded p-3">
            <span className="text-[10px] font-mono text-on-surface-muted uppercase">S 練習完成</span>
            <div className="font-mono font-bold text-xl text-hud-emerald-bright mt-0.5 tabular-nums">
              {countS} <span className="text-xs text-on-surface-muted">/ 7 科</span>
            </div>
          </div>
          <div className="hud-cell rounded p-3">
            <span className="text-[10px] font-mono text-on-surface-muted uppercase">U 中止</span>
            <div className="font-mono font-bold text-xl text-hud-danger mt-0.5 tabular-nums">{countU}</div>
          </div>
          <div className="hud-cell rounded p-3">
            <span className="text-[10px] font-mono text-on-surface-muted uppercase">N 略過</span>
            <div className="font-mono font-bold text-xl text-on-surface-muted mt-0.5 tabular-nums">{countN}</div>
          </div>
        </div>

        {/* Per-Subject Breakdown */}
        <ul className="flex flex-col gap-2" aria-label="各科目訓練明細">
          {list.map(({ def, rec }) => {
            const isLiveNow = isSubjectRunning && activeSubjectId === def.id;
            const displayElapsed = isLiveNow ? subjectElapsedSec : rec.elapsedSec;
            const displayNote = isLiveNow ? '現正測驗進行中…' : rec.note || '尚未開始測驗';
            return (
              <li
                key={def.id}
                className={`hud-cell rounded px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs ${
                  isLiveNow ? 'border-hud-cyan/50 bg-hud-cyan/10' : ''
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-6 h-6 rounded bg-surface-high font-mono font-bold text-hud-cyan flex items-center justify-center shrink-0">
                    {def.id}
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="font-semibold text-on-surface">{def.name}</span>
                    <span className="text-[11px] text-on-surface-muted truncate">
                      {displayNote}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 font-mono text-[11px] shrink-0">
                  <span className="text-on-surface-muted tabular-nums">
                    耗時 {formatSec(displayElapsed)}
                  </span>
                  {!def.isChecklist && (rec.status !== 'pending' || isLiveNow) && (
                    <span className="hidden sm:inline text-on-surface-muted tabular-nums">
                      最大偏移 {rec.maxPathDrift.toFixed(1)}m
                    </span>
                  )}
                  {isLiveNow ? (
                    <span className="px-2 py-0.5 rounded bg-hud-amber text-[#1f1200] font-bold motion-safe:animate-pulse">
                      測驗中
                    </span>
                  ) : rec.status === 'S' ? (
                    <span className="px-2 py-0.5 rounded bg-hud-emerald/20 text-hud-emerald-bright font-bold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> [S] 完成
                    </span>
                  ) : rec.status === 'U' ? (
                    <span className="px-2 py-0.5 rounded bg-hud-danger/20 text-hud-danger font-bold flex items-center gap-1">
                      <XCircle className="w-3.5 h-3.5" aria-hidden="true" /> [U] 中止
                    </span>
                  ) : rec.status === 'N' ? (
                    <span className="px-2 py-0.5 rounded bg-surface-bright text-on-surface-muted font-bold flex items-center gap-1">
                      <SkipForward className="w-3.5 h-3.5" aria-hidden="true" /> [N] 略過
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded bg-surface-low text-on-surface-muted/70">
                      待測
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="px-5 py-3 border-t border-white/10 bg-surface-lowest/70 flex items-center justify-between gap-3">
        <span className="text-[11px] font-mono text-on-surface-muted">
          狀態圖例：S 練習完成 / U 中止 / N 略過
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onExportJson}
            className="px-4 py-1.5 rounded bg-hud-amber hover:bg-hud-amber-bright text-[#1f1200] font-bold text-xs flex items-center gap-1.5 shadow-hud-amber transition-all"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            匯出 JSON 紀錄
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-surface-high hover:bg-surface-bright text-on-surface text-xs font-medium transition-colors"
          >
            關閉
          </button>
        </div>
      </div>
    </NativeModalDialog>
  );
};
