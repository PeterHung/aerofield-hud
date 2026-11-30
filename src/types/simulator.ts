export type SubjectId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';

export type PracticeMode = 'guided' | 'independent';
export type FieldClass = 'I' | 'II' | 'III';
export type FlightMode = 'gps' | 'atti';
export type WindDirection = 270 | 90;
export type CameraViewMode = 'visual' | 'chase' | 'fpv' | 'top';
export type SubjectResultStatus = 'pending' | 'active' | 'S' | 'U' | 'N';

export interface FieldDimensions {
  fieldClass: FieldClass;
  label: string;
  weightDesc: string;
  length: number;        // X axis (East-West, meters): 80, 120, 160
  width: number;         // Z axis (North-South, meters): 20, 30, 40
  centerDistance: number;// P3-P7 & dual circle center distance: 12, 18, 24
  circleRadius: number;  // Figure-8 centerline radius R = d/2: 6, 9, 12
  innerRadius: number;   // Inner circle radius (0.6 R): 3.6, 5.4, 7.2
  outerRadius: number;   // Outer circle radius (1.4 R): 8.4, 12.6, 16.8
  pilotSafetyZ: number;  // Safety line Z behind H (+Z south)
  farBoundaryZ: number;  // North far boundary Z (-Z north)
  circuitAltitude: number; // Target cruise altitude for E/F (~20m)
}

export interface ChecklistStep {
  category: string;
  title: string;
  detail: string;
}

export interface SubjectDefinition {
  id: SubjectId;
  name: string;
  enName: string;
  shortDesc: string;
  detailRule: string;
  countsTowardFlightTimer: boolean;
  isChecklist: boolean;
  steps?: ChecklistStep[];
  targetAltRange?: [number, number];
}

export interface SubjectRecord {
  subjectId: SubjectId;
  status: SubjectResultStatus;
  elapsedSec: number;
  correctionSec: number;
  maxAltError: number;
  maxPathDrift: number;
  note: string;
  completedAt?: string;
}

export interface TelemetryData {
  x: number;         // meters (+East, -West), H is (0, 0, 0)
  y: number;         // altitude meters
  z: number;         // meters (+South toward pilot, -North away from pilot)
  vx: number;
  vy: number;
  vz: number;
  groundSpeed: number;
  verticalSpeed: number;
  headingDeg: number; // 0 = North (-Z), 90 = East (+X), 180 = South (+Z), 270 = West (-X)
  pitchDeg: number;
  rollDeg: number;
  batteryPct: number;
  voltage: number;
  motorsArmed: boolean;
  distanceFromH: number;
  pathDrift: number;
  altError: number;
}

export interface ControlInput {
  throttle: number; // -1 to +1 (W/S or Left Stick Y)
  yaw: number;      // -1 to +1 (Q/E or Left Stick X)
  pitch: number;    // -1 to +1 (ArrowUp/ArrowDown or Right Stick Y)
  roll: number;     // -1 to +1 (ArrowLeft/ArrowRight or Right Stick X)
  precision: boolean; // Shift held (35% scale)
}

export interface SubjectMissionState {
  stageIndex: number;
  stageLabel: string;
  stageProgress: number; // 0..1
  holdTimer: number;
  requiredHold: number;
  emergencyTriggered: boolean;
  emergencyAcknowledged: boolean;
  message: string;
}
