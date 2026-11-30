import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CameraViewMode,
  FieldClass,
  FlightMode,
  PracticeMode,
  SubjectId,
  SubjectMissionState,
  SubjectRecord,
  TelemetryData,
  WindDirection,
} from './types/simulator';
import {
  FIELD_DIMENSIONS,
  SUBJECTS,
  TOTAL_EXAM_LIMIT_SECONDS,
} from './data/syllabus';
import { AvionicsAudioEngine } from './engine/audioEngine';
import { DroneSimulatorEngine } from './engine/DroneSimulatorEngine';
import {
  createInitialMissionState,
  evaluateFlightMission,
} from './engine/missionEvaluator';
import { TopAvionicsBar } from './components/TopAvionicsBar';
import { LeftSyllabusPanel } from './components/LeftSyllabusPanel';
import { TacticalRadar } from './components/TacticalRadar';
import { VirtualJoystick } from './components/VirtualJoystick';
import { BottomTelemetryDeck } from './components/BottomTelemetryDeck';
import { FpvAttitudeOverlay } from './components/FpvAttitudeOverlay';
import { HelpModal, RecordsModal } from './components/Modals';
import { AuthContextValue } from './components/auth/AuthGate';
import { X } from 'lucide-react';

function createInitialRecords(): Record<SubjectId, SubjectRecord> {
  const out = {} as Record<SubjectId, SubjectRecord>;
  SUBJECTS.forEach((s) => {
    out[s.id] = {
      subjectId: s.id,
      status: 'pending',
      elapsedSec: 0,
      correctionSec: 0,
      maxAltError: 0,
      maxPathDrift: 0,
      note: '',
    };
  });
  return out;
}

const INITIAL_TELEMETRY: TelemetryData = {
  x: 0,
  y: 0,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  groundSpeed: 0,
  verticalSpeed: 0,
  headingDeg: 0,
  pitchDeg: 0,
  rollDeg: 0,
  batteryPct: 100,
  voltage: 25.2,
  motorsArmed: false,
  distanceFromH: 0,
  pathDrift: 0,
  altError: 0,
};

interface AppProps {
  auth?: AuthContextValue;
}

export function App({ auth }: AppProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<DroneSimulatorEngine | null>(null);
  const audioRef = useRef<AvionicsAudioEngine | null>(null);

  // Exam & Simulator Config
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('guided');
  const [fieldClass, setFieldClass] = useState<FieldClass>('I');
  const [flightMode, setFlightMode] = useState<FlightMode>('gps');
  const [windDir, setWindDir] = useState<WindDirection>(270);
  const [cameraMode, setCameraMode] = useState<CameraViewMode>('visual');

  // HUD Panel Visibility
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showTrajectory, setShowTrajectory] = useState(true);
  const [showRadar, setShowRadar] = useState(true);
  const [showJoystick, setShowJoystick] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [recordsOpen, setRecordsOpen] = useState(false);

  // Mission State
  const [activeSubjectId, setActiveSubjectId] = useState<SubjectId>('A');
  const [isSubjectRunning, setIsSubjectRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [checklistStepIndex, setChecklistStepIndex] = useState(0);
  const [missionState, setMissionState] = useState<SubjectMissionState>(() =>
    createInitialMissionState('A')
  );
  const [records, setRecords] = useState<Record<SubjectId, SubjectRecord>>(createInitialRecords);
  const [remainingFlightSec, setRemainingFlightSec] = useState(TOTAL_EXAM_LIMIT_SECONDS);
  const [subjectElapsedSec, setSubjectElapsedSec] = useState(0);
  const [telemetry, setTelemetry] = useState<TelemetryData>(INITIAL_TELEMETRY);
  const [toast, setToast] = useState<{ message: string; urgent?: boolean } | null>(null);
  const [toastPaused, setToastPaused] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState<{ message: string; urgent: boolean }>({
    message: '',
    urgent: false,
  });
  const toastPopoverRef = useRef<HTMLDivElement>(null);
  const priorFocusRef = useRef<HTMLElement | null>(null);

  // Refs synced for 20Hz engine callback
  const stateRef = useRef({
    activeSubjectId,
    isSubjectRunning,
    paused,
    fieldClass,
    windDir,
    missionState,
    subjectElapsedSec,
  });
  stateRef.current = {
    activeSubjectId,
    isSubjectRunning,
    paused,
    fieldClass,
    windDir,
    missionState,
    subjectElapsedSec,
  };

  const announceToAssistiveTech = useCallback((msg: string, urgent = false) => {
    const docWithNotify = document as Document & {
      ariaNotify?: (announcement: string, options?: { priority?: 'normal' | 'high' }) => void;
    };
    if (typeof docWithNotify.ariaNotify === 'function') {
      docWithNotify.ariaNotify(msg, { priority: urgent ? 'high' : 'normal' });
      return;
    }
    setLiveAnnouncement({ message: msg, urgent });
  }, []);

  const dismissToast = useCallback((restoreFocus = false) => {
    setToast(null);
    if (restoreFocus && priorFocusRef.current && document.contains(priorFocusRef.current)) {
      priorFocusRef.current.focus();
      priorFocusRef.current = null;
    }
  }, []);

  const modalOpenRef = useRef(false);
  modalOpenRef.current = helpOpen || recordsOpen;

  const showToast = useCallback(
    (msg: string, urgent = false) => {
      if (modalOpenRef.current) return;
      if (document.activeElement instanceof HTMLElement) {
        priorFocusRef.current = document.activeElement;
      }
      setToast({ message: msg, urgent });
      announceToAssistiveTech(msg, urgent);
    },
    [announceToAssistiveTech]
  );

  // Sync native popover="manual" top-layer visibility with toast state
  useEffect(() => {
    const el = toastPopoverRef.current;
    if (!el) return;
    const supportsPopover =
      typeof HTMLElement !== 'undefined' && Object.hasOwn(HTMLElement.prototype, 'popover');

    if (toast && !helpOpen && !recordsOpen) {
      if (supportsPopover) {
        try {
          if (!el.matches(':popover-open')) {
            el.showPopover();
          }
        } catch {
          // ignore if already open or detached
        }
      }
    } else if (supportsPopover) {
      try {
        if (el.matches(':popover-open')) {
          el.hidePopover();
        }
      } catch {
        // ignore if already closed
      }
    }
  }, [toast, helpOpen, recordsOpen]);

  useEffect(() => {
    if (!toast || toastPaused) return;
    const t = setTimeout(() => setToast(null), toast.urgent ? 5000 : 3200);
    return () => clearTimeout(t);
  }, [toast, toastPaused]);

  const activeSubject = SUBJECTS.find((s) => s.id === activeSubjectId)!;

  const advanceToNextSubject = useCallback((currentId: SubjectId) => {
    const idx = SUBJECTS.findIndex((s) => s.id === currentId);
    if (idx >= 0 && idx < SUBJECTS.length - 1) {
      const nextId = SUBJECTS[idx + 1].id;
      setActiveSubjectId(nextId);
      setChecklistStepIndex(0);
      setMissionState(createInitialMissionState(nextId));
      setSubjectElapsedSec(0);
      engineRef.current?.setActiveSubject(nextId);
    }
  }, []);

  const finishCurrentSubject = useCallback(
    (status: 'S' | 'U' | 'N', note: string) => {
      const currId = stateRef.current.activeSubjectId;
      const elapsed = stateRef.current.subjectElapsedSec;
      setIsSubjectRunning(false);
      setRecords((prev) => ({
        ...prev,
        [currId]: {
          ...prev[currId],
          status,
          elapsedSec: elapsed,
          note,
          completedAt: new Date().toISOString(),
        },
      }));
      if (status === 'S') {
        audioRef.current?.playSuccessChime();
        showToast(`科目 ${currId} 練習完成 [S]！`);
      } else if (status === 'N') {
        audioRef.current?.playBeep(520, 0.08, 0.07);
        showToast(`科目 ${currId} 已略過 [N]。`);
      } else {
        audioRef.current?.playBeep(360, 0.14, 0.08);
        showToast(`科目 ${currId} 已中止 [U]。`);
      }

      if (practiceMode === 'independent' || status === 'S' || status === 'N') {
        advanceToNextSubject(currId);
      }
    },
    [advanceToNextSubject, practiceMode, showToast]
  );

  // Initialize Three.js 3D Engine & Web Audio
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const audio = new AvionicsAudioEngine();
    audioRef.current = audio;

    const engine = new DroneSimulatorEngine(el, audio, (rawTelemetry, dt) => {
      const s = stateRef.current;
      const subj = SUBJECTS.find((x) => x.id === s.activeSubjectId)!;
      let pathDrift = rawTelemetry.distanceFromH;
      let altError = 0;

      if (s.isSubjectRunning && !s.paused && dt > 0) {
        setSubjectElapsedSec((prev) => prev + dt);
        if (subj.countsTowardFlightTimer) {
          setRemainingFlightSec((prev) => Math.max(0, prev - dt));
        }

        if (!subj.isChecklist) {
          const dims = FIELD_DIMENSIONS[s.fieldClass];
          const res = evaluateFlightMission(
            s.activeSubjectId,
            s.missionState,
            rawTelemetry,
            dims,
            s.windDir,
            dt
          );
          pathDrift = res.pathDrift;
          altError = res.altError;
          setMissionState(res.missionState);

          // Track max errors for records
          setRecords((prev) => {
            const cur = prev[s.activeSubjectId];
            if (pathDrift > cur.maxPathDrift || Math.abs(altError) > cur.maxAltError) {
              return {
                ...prev,
                [s.activeSubjectId]: {
                  ...cur,
                  maxPathDrift: Math.max(cur.maxPathDrift, pathDrift),
                  maxAltError: Math.max(cur.maxAltError, Math.abs(altError)),
                },
              };
            }
            return prev;
          });

          if (res.justTriggeredEmergency) {
            audio.playEmergencyAlert();
            showToast('⚠ 緊急返航口令！請立即原處懸停並按 [R] 確認！', true);
          }

          if (res.completed) {
            finishCurrentSubject('S', '達成 AC 107-005D 模擬飛行標準並安全著陸。');
          }
        }
      }

      setTelemetry({
        ...rawTelemetry,
        pathDrift,
        altError,
      });
    });

    engineRef.current = engine;
    engine.setActiveSubject('A');

    return () => {
      engine.dispose();
      audio.dispose();
      engineRef.current = null;
      audioRef.current = null;
    };
  }, [finishCurrentSubject, showToast]);

  // Sync configuration to 3D Engine
  useEffect(() => {
    engineRef.current?.setFieldClass(fieldClass);
  }, [fieldClass]);

  useEffect(() => {
    engineRef.current?.setFlightMode(flightMode);
  }, [flightMode]);

  useEffect(() => {
    engineRef.current?.setWindDirection(windDir);
  }, [windDir]);

  useEffect(() => {
    engineRef.current?.setCameraMode(cameraMode);
  }, [cameraMode]);

  useEffect(() => {
    engineRef.current?.setShowTrajectory(showTrajectory);
  }, [showTrajectory]);

  useEffect(() => {
    engineRef.current?.setPaused(paused);
  }, [paused]);

  useEffect(() => {
    engineRef.current?.setActiveSubject(activeSubjectId);
  }, [activeSubjectId]);

  // Subject Actions
  const handleStartOrConfirm = useCallback(() => {
    if (!isSubjectRunning) {
      setIsSubjectRunning(true);
      setPaused(false);
      setSubjectElapsedSec(0);
      setChecklistStepIndex(0);
      setMissionState(createInitialMissionState(activeSubjectId));
      engineRef.current?.resetDrone(!activeSubject.isChecklist);
      audioRef.current?.playBeep(820, 0.08, 0.09);
      showToast(
        activeSubject.isChecklist
          ? `開始科目 ${activeSubjectId}：${activeSubject.name}（共 ${activeSubject.steps?.length} 步）`
          : `開始科目 ${activeSubjectId}：${activeSubject.name}，馬達已就緒可起飛！`
      );
      return;
    }

    if (activeSubject.isChecklist && activeSubject.steps) {
      const nextStep = checklistStepIndex + 1;
      if (nextStep >= activeSubject.steps.length) {
        finishCurrentSubject('S', `已完成全部 ${activeSubject.steps.length} 項檢查程序。`);
      } else {
        setChecklistStepIndex(nextStep);
        audioRef.current?.playBeep(740, 0.06, 0.08);
      }
    }
  }, [activeSubject, activeSubjectId, checklistStepIndex, finishCurrentSubject, isSubjectRunning, showToast]);

  const handleSkipSubject = useCallback(() => {
    finishCurrentSubject('N', '本次科目略過。');
  }, [finishCurrentSubject]);

  const handleAbortSubject = useCallback(() => {
    finishCurrentSubject('U', '手動中止科目。');
    engineRef.current?.resetDrone(false);
  }, [finishCurrentSubject]);

  const handleAcknowledgeEmergency = useCallback(() => {
    if (!isSubjectRunning || activeSubjectId !== 'F') return;
    setMissionState((prev) => {
      if (!prev.emergencyTriggered) {
        audioRef.current?.playEmergencyAlert();
        showToast('⚠ 手動觸發緊急返航口令，已確認！請穩定下滑降落較近側內圈。');
        return {
          ...prev,
          emergencyTriggered: true,
          emergencyAcknowledged: true,
          stageIndex: 2,
        };
      }
      if (!prev.emergencyAcknowledged) {
        audioRef.current?.playBeep(920, 0.1, 0.1);
        showToast('已口誦確認緊急返航！請穩定進場降落較近側八字內圈。');
        return {
          ...prev,
          emergencyAcknowledged: true,
          stageIndex: 2,
        };
      }
      return prev;
    });
  }, [activeSubjectId, isSubjectRunning, showToast]);

  const handleResetSession = useCallback(() => {
    setIsSubjectRunning(false);
    setPaused(false);
    setRecords(createInitialRecords());
    setRemainingFlightSec(TOTAL_EXAM_LIMIT_SECONDS);
    setSubjectElapsedSec(0);
    setActiveSubjectId('A');
    setChecklistStepIndex(0);
    setMissionState(createInitialMissionState('A'));
    engineRef.current?.resetDrone(false);
    engineRef.current?.setActiveSubject('A');
    showToast('已重置全新測驗場次，載具歸位至 H 點。');
  }, [showToast]);

  // Keyboard Flight Controls & Hotkeys
  useEffect(() => {
    const pressed = new Set<string>();

    const syncFlightKeys = () => {
      const throttle = (pressed.has('KeyW') ? 1 : 0) - (pressed.has('KeyS') ? 1 : 0);
      const yaw =
        (pressed.has('KeyE') || pressed.has('KeyD') ? 1 : 0) -
        (pressed.has('KeyQ') || pressed.has('KeyA') ? 1 : 0);
      const pitch = (pressed.has('ArrowUp') ? 1 : 0) - (pressed.has('ArrowDown') ? 1 : 0);
      const roll = (pressed.has('ArrowRight') ? 1 : 0) - (pressed.has('ArrowLeft') ? 1 : 0);
      const precision = pressed.has('ShiftLeft') || pressed.has('ShiftRight');

      engineRef.current?.setKeyboardInput({ throttle, yaw, pitch, roll, precision });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      // Native <dialog> handles Escape and focus isolation when any modal is open
      if (helpOpen || recordsOpen) return;

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }

      if (!e.repeat) {
        if (e.code === 'Space') {
          const armed = engineRef.current?.toggleMotors();
          showToast(armed ? '馬達已啟動，可推動 W 鍵起飛。' : '馬達已安全關閉。');
        } else if (e.code === 'KeyP') {
          setPaused((prev) => !prev);
        } else if (e.code === 'Enter') {
          handleStartOrConfirm();
        } else if (e.code === 'KeyR') {
          handleAcknowledgeEmergency();
        }
      }

      pressed.add(e.code);
      syncFlightKeys();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      pressed.delete(e.code);
      syncFlightKeys();
    };

    const onBlur = () => {
      pressed.clear();
      syncFlightKeys();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [handleAcknowledgeEmergency, handleStartOrConfirm, helpOpen, recordsOpen, showToast]);

  // Fullscreen listener
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen();
    } else {
      void document.exitFullscreen();
    }
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    audioRef.current?.setEnabled(next);
    showToast(next ? '已開啟飛控與無刷馬達音效。' : '已靜音。');
  };

  const handleExportJson = () => {
    const payload = {
      simulator: 'AEROFIELD Web Avionics Edition (AC 107-005D)',
      exportedAt: new Date().toISOString(),
      configuration: {
        practiceMode,
        fieldClass,
        fieldDimensions: FIELD_DIMENSIONS[fieldClass],
        flightMode,
        windDirectionDeg: windDir,
      },
      totalFlightUsedSeconds: TOTAL_EXAM_LIMIT_SECONDS - remainingFlightSec,
      records,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const stamp = new Date().toISOString().replaceAll('-', '').replaceAll(':', '').replace('T', '').slice(0, 14);
    a.href = url;
    a.download = `AEROFIELD-Record-${stamp}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('已匯出 JSON 訓練紀錄檔案。');
  };

  const handleSelectSubject = (id: SubjectId) => {
    setActiveSubjectId(id);
    setChecklistStepIndex(0);
    setSubjectElapsedSec(0);
    setMissionState(createInitialMissionState(id));
  };

  const cycleFieldClass = () => {
    setFieldClass((prev) => (prev === 'I' ? 'II' : prev === 'II' ? 'III' : 'I'));
  };

  const joystickLeftOffset = sidebarOpen ? 'left-[308px]' : 'left-6';

  const supportsNativePopover =
    typeof HTMLElement !== 'undefined' && Object.hasOwn(HTMLElement.prototype, 'popover');

  return (
    <div className="relative w-screen h-screen supports-[height:100dvh]:h-dvh overflow-hidden bg-surface text-on-surface">
      {/* 1. Full-Bleed Three.js 3D Airfield Canvas */}
      <main aria-label="3D 無人機術科模擬考場" className="fixed inset-0 w-full h-full z-0 select-none">
        <div ref={viewportRef} className="w-full h-full" />
      </main>

      {/* Subtle Cockpit Edge Vignette */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-10 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(0,0,0,0) 60%, rgba(7, 11, 20, 0.36) 100%)',
        }}
      />

      {/* 2. FPV Artificial Horizon HUD Overlay */}
      <FpvAttitudeOverlay visible={cameraMode === 'fpv'} telemetry={telemetry} />

      {/* 3. Top Avionics Bar */}
      <TopAvionicsBar
        fieldClass={fieldClass}
        flightMode={flightMode}
        windDir={windDir}
        cameraMode={cameraMode}
        onCameraModeChange={setCameraMode}
        remainingSeconds={remainingFlightSec}
        flightTimerActive={isSubjectRunning && activeSubject.countsTowardFlightTimer && !paused}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        onOpenRecords={() => setRecordsOpen(true)}
        onOpenHelp={() => setHelpOpen(true)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((p) => !p)}
        motorsArmed={telemetry.motorsArmed}
        authEnabled={auth?.enabled}
        userLabel={auth?.userLabel}
        hubUrl={auth?.hubUrl}
        onSignOut={auth ? () => void auth.onSignOut() : undefined}
      />

      {/* 4. Left Collapsible Syllabus & Settings Sidebar */}
      <LeftSyllabusPanel
        open={sidebarOpen}
        activeSubject={activeSubjectId}
        isSubjectRunning={isSubjectRunning}
        records={records}
        practiceMode={practiceMode}
        fieldClass={fieldClass}
        flightMode={flightMode}
        windDir={windDir}
        onSelectSubject={handleSelectSubject}
        onCyclePracticeMode={() =>
          setPracticeMode((p) => (p === 'guided' ? 'independent' : 'guided'))
        }
        onCycleFieldClass={cycleFieldClass}
        onCycleFlightMode={() => setFlightMode((p) => (p === 'gps' ? 'atti' : 'gps'))}
        onCycleWindDir={() => setWindDir((p) => (p === 270 ? 90 : 270))}
        onResetSession={handleResetSession}
      />

      {/* 5. Top-Right Tactical Radar Minimap */}
      <TacticalRadar
        visible={showRadar}
        telemetry={telemetry}
        fieldClass={fieldClass}
        windDir={windDir}
      />

      {/* 6. Accessible Toast System Region (Native popover="manual" + ariaNotify / live region fallback) */}
      <div role="region" aria-label="系統通知">
        <p className="sr-only">螢幕報讀器系統通知</p>
        <div
          className="sr-only"
          aria-live={liveAnnouncement.urgent ? 'assertive' : 'polite'}
          aria-atomic="true"
        >
          {liveAnnouncement.message}
        </div>
        <div
          ref={toastPopoverRef}
          id="aerofield-toast"
          {...({ popover: 'manual' } as Record<string, string>)}
          hidden={!supportsNativePopover && !(toast && !helpOpen && !recordsOpen)}
          onFocus={() => setToastPaused(true)}
          onBlur={() => setToastPaused(false)}
          onMouseEnter={() => setToastPaused(true)}
          onMouseLeave={() => setToastPaused(false)}
          className={`hud-toast ${!supportsNativePopover ? 'fixed top-[4.8rem] left-1/2 -translate-x-1/2 z-40' : ''}`}
        >
          {toast && (
            <div
              className={`px-3.5 py-2 rounded-md hud-glass-strong text-xs font-medium flex items-center gap-2.5 shadow-hud-cyan ${
                toast.urgent
                  ? 'border-hud-danger/70 text-red-200'
                  : 'border-hud-cyan/50 text-hud-cyan-light'
              }`}
            >
              <span>{toast.message}</span>
              <button
                type="button"
                aria-label="關閉通知"
                {...({
                  popovertarget: 'aerofield-toast',
                  popovertargetaction: 'hide',
                } as Record<string, string>)}
                onClick={() => dismissToast(true)}
                className="p-1 rounded hover:bg-white/10 text-on-surface-muted hover:text-white transition-colors shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 7. Mode 2 Dual Virtual Avionics Joysticks (positioned cleanly above Bottom Deck) */}
      {showJoystick && (
        <>
          <div className={`fixed ${joystickLeftOffset} bottom-[210px] z-30 transition-all duration-300`}>
            <VirtualJoystick
              labelTop="高度"
              labelBottom="轉向"
              accent="cyan"
              onChange={(x, y) => engineRef.current?.setJoystickInput({ yaw: x, throttle: y })}
            />
          </div>
          <div className="fixed right-6 bottom-[210px] z-30">
            <VirtualJoystick
              labelTop="前後"
              labelBottom="平移"
              accent="amber"
              onChange={(x, y) => engineRef.current?.setJoystickInput({ roll: x, pitch: y })}
            />
          </div>
        </>
      )}

      {/* 8. Bottom Telemetry Ribbon & Mission Control Deck */}
      <BottomTelemetryDeck
        sidebarOpen={sidebarOpen}
        telemetry={telemetry}
        subject={activeSubject}
        isRunning={isSubjectRunning}
        paused={paused}
        subjectElapsedSec={subjectElapsedSec}
        checklistStepIndex={checklistStepIndex}
        missionState={missionState}
        showTrajectory={showTrajectory}
        showRadar={showRadar}
        showJoystick={showJoystick}
        onTogglePause={() => setPaused((p) => !p)}
        onStartOrConfirm={handleStartOrConfirm}
        onSkipSubject={handleSkipSubject}
        onAbortSubject={handleAbortSubject}
        onAcknowledgeEmergency={handleAcknowledgeEmergency}
        onToggleTrajectory={() => setShowTrajectory((p) => !p)}
        onToggleRadar={() => setShowRadar((p) => !p)}
        onToggleJoystick={() => setShowJoystick((p) => !p)}
        onToggleMotors={() => {
          const armed = engineRef.current?.toggleMotors();
          showToast(armed ? '馬達已啟動，可推動 W 鍵或左搖桿起飛。' : '馬達已關閉。');
        }}
      />

      {/* 9. Modals */}
      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
      <RecordsModal
        open={recordsOpen}
        onClose={() => setRecordsOpen(false)}
        records={records}
        activeSubjectId={activeSubjectId}
        isSubjectRunning={isSubjectRunning}
        subjectElapsedSec={subjectElapsedSec}
        practiceMode={practiceMode}
        fieldClass={fieldClass}
        flightMode={flightMode}
        windDir={windDir}
        totalFlightUsedSec={TOTAL_EXAM_LIMIT_SECONDS - remainingFlightSec}
        onExportJson={handleExportJson}
      />
    </div>
  );
}

export default App;
