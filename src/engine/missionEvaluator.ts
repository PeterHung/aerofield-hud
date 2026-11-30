import {
  FieldDimensions,
  SubjectId,
  SubjectMissionState,
  TelemetryData,
  WindDirection,
} from '../types/simulator';

export interface MissionStepResult {
  missionState: SubjectMissionState;
  completed: boolean;
  pathDrift: number;
  altError: number;
  justTriggeredEmergency?: boolean;
}

function normalizeAngleDeg(deg: number): number {
  let a = deg % 360;
  if (a < 0) a += 360;
  return a;
}

function angleDiffDeg(a: number, b: number): number {
  const d = Math.abs(normalizeAngleDeg(a) - normalizeAngleDeg(b));
  return d > 180 ? 360 - d : d;
}

export function createInitialMissionState(subjectId: SubjectId): SubjectMissionState {
  switch (subjectId) {
    case 'A':
      return {
        stageIndex: 0,
        stageLabel: '飛行前檢查 1/17',
        stageProgress: 0,
        holdTimer: 0,
        requiredHold: 0,
        emergencyTriggered: false,
        emergencyAcknowledged: false,
        message: '請依步驟口述與檢查，完成後按 [Enter] 確認。',
      };
    case 'B':
      return {
        stageIndex: 0,
        stageLabel: '起飛至 H 點 1–2m',
        stageProgress: 0,
        holdTimer: 0,
        requiredHold: 5,
        emergencyTriggered: false,
        emergencyAcknowledged: false,
        message: '按 [Space] 啟動馬達並起飛至 H 點 1.0–2.2m 高度。',
      };
    case 'C':
      return {
        stageIndex: 0,
        stageLabel: '起飛進入左圓（逆時針）',
        stageProgress: 0,
        holdTimer: 0,
        requiredHold: 0,
        emergencyTriggered: false,
        emergencyAcknowledged: false,
        message: '起飛至 1–2m 高度，先向左圓逆時針繞行通過外緣點。',
      };
    case 'D':
      return {
        stageIndex: 0,
        stageLabel: 'H 點 1–2m 機頭朝左 (270°)',
        stageProgress: 0,
        holdTimer: 0,
        requiredHold: 5,
        emergencyTriggered: false,
        emergencyAcknowledged: false,
        message: '起飛至 1–2m，將機頭左轉至 270° 並於 H 點停懸 5 秒。',
      };
    case 'E':
      return {
        stageIndex: 0,
        stageLabel: 'H 點朝外 1–2m 停懸 ≥5 秒',
        stageProgress: 0,
        holdTimer: 0,
        requiredHold: 5,
        emergencyTriggered: false,
        emergencyAcknowledged: false,
        message: '於 H 點機頭朝北（0°）1–2m 高度穩定停懸 5 秒以上。',
      };
    case 'F':
      return {
        stageIndex: 0,
        stageLabel: '起飛進入五邊爬升待命',
        stageProgress: 0,
        holdTimer: 0,
        requiredHold: 3,
        emergencyTriggered: false,
        emergencyAcknowledged: false,
        message: '起飛爬升至 12m 以上進入五邊航線，準備接獲緊急返航口令。',
      };
    case 'G':
      return {
        stageIndex: 0,
        stageLabel: '飛行後檢查 1/7',
        stageProgress: 0,
        holdTimer: 0,
        requiredHold: 0,
        emergencyTriggered: false,
        emergencyAcknowledged: false,
        message: '確認停機斷電並依序完成 7 項飛行後檢查（按 [Enter] 確認）。',
      };
  }
}

export function evaluateFlightMission(
  subjectId: SubjectId,
  state: SubjectMissionState,
  telemetry: TelemetryData,
  dims: FieldDimensions,
  windDir: WindDirection,
  dt: number
): MissionStepResult {
  const next: SubjectMissionState = { ...state };
  let completed = false;
  let pathDrift = telemetry.distanceFromH;
  let altError = telemetry.y - 1.5;
  let justTriggeredEmergency = false;

  const r = dims.circleRadius;
  const distH = Math.hypot(telemetry.x, telemetry.z);
  const inHoverAlt = telemetry.y >= 0.9 && telemetry.y <= 2.4;

  if (subjectId === 'B') {
    // 6 stages:
    // 0: 0° hover 5s, 1: 90° hover 5s, 2: 180° hover 5s, 3: 270° hover 5s, 4: 0° hover 5s, 5: land at H
    const headings = [0, 90, 180, 270, 0];
    pathDrift = distH;
    altError = telemetry.y - 1.5;

    if (next.stageIndex < 5) {
      const targetHdg = headings[next.stageIndex];
      const hdgDiff = angleDiffDeg(telemetry.headingDeg, targetHdg);
      const okPos = distH <= 1.6 && inHoverAlt && hdgDiff <= 22 && telemetry.groundSpeed <= 1.2;
      next.stageLabel = `四面停懸 ${next.stageIndex + 1}/5 · 目標航向 ${String(targetHdg).padStart(3, '0')}°`;
      next.requiredHold = 5;

      if (okPos) {
        next.holdTimer += dt;
        next.message = `姿態穩定！保持停懸 ${next.holdTimer.toFixed(1)} / 5.0 秒`;
        if (next.holdTimer >= 5) {
          next.stageIndex += 1;
          next.holdTimer = 0;
          if (next.stageIndex === 5) {
            next.stageLabel = '垂直降落回 H 點';
            next.message = '五段停懸完成！請垂直平穩降落於 H 點並關閉馬達。';
          }
        }
      } else {
        next.holdTimer = Math.max(0, next.holdTimer - dt * 0.5);
        if (!inHoverAlt) {
          next.message = `調整高度至 1.0–2.2m（目前 ${telemetry.y.toFixed(1)}m），目標航向 ${targetHdg}°。`;
        } else if (distH > 1.6) {
          next.message = `請回到 H 點中心（偏移 ${distH.toFixed(1)}m），對準航向 ${targetHdg}°。`;
        } else {
          next.message = `順時針旋轉機頭至 ${targetHdg}°（目前 ${Math.round(telemetry.headingDeg)}°）。`;
        }
      }
      next.stageProgress = (next.stageIndex + next.holdTimer / 5) / 6;
    } else {
      next.stageLabel = '平穩降落 H 點';
      next.stageProgress = 0.92;
      if (telemetry.y <= 0.12 && distH <= 1.8 && telemetry.groundSpeed < 0.4) {
        completed = true;
        next.stageProgress = 1;
        next.message = '定點起降及四面停懸已完成！';
      }
    }
  } else if (subjectId === 'C') {
    // Figure-8: Left circle center (-r, 0), Right circle center (+r, 0), altitude ~1.5m
    const dLeft = Math.abs(Math.hypot(telemetry.x + r, telemetry.z) - r);
    const dRight = Math.abs(Math.hypot(telemetry.x - r, telemetry.z) - r);
    pathDrift = Math.min(dLeft, dRight);
    altError = telemetry.y - 1.5;

    // 4 waypoints: 0 = left far (-2r, 0), 1 = center P1 (0,0), 2 = right far (+2r, 0), 3 = return & land at H
    const waypoints = [
      { x: -r * 1.9, z: 0, label: '左圓逆時針繞行（經過左側外緣）' },
      { x: 0, z: 0, label: '返回中心交會點 P1 切換右圓' },
      { x: r * 1.9, z: 0, label: '右圓順時針繞行（經過右側外緣）' },
      { x: 0, z: 0, label: '返回 H 點平穩降落' },
    ];

    if (next.stageIndex < 3) {
      const wp = waypoints[next.stageIndex];
      const dWp = Math.hypot(telemetry.x - wp.x, telemetry.z - wp.z);
      next.stageLabel = `8 字水平圓 (${next.stageIndex + 1}/4) · ${wp.label}`;
      next.message = inHoverAlt
        ? `沿全息 8 字軌道飛行，距下一檢查點 ${dWp.toFixed(1)}m（高度維持 1–2m）。`
        : `請調整高度至 1.0–2.2m（目前 ${telemetry.y.toFixed(1)}m）並沿 8 字航線飛行。`;
      if (dWp <= Math.max(2.6, r * 0.45) && telemetry.y >= 0.7 && telemetry.y <= 3.0) {
        next.stageIndex += 1;
      }
      next.stageProgress = next.stageIndex / 4;
    } else {
      next.stageLabel = '8 字完成 · 返回 H 點降落';
      next.stageProgress = 0.85;
      next.message = `請返回 H 點（距 ${distH.toFixed(1)}m）並平穩降落。`;
      if (telemetry.y <= 0.12 && distH <= 2.0 && telemetry.groundSpeed < 0.5) {
        completed = true;
        next.stageProgress = 1;
        next.message = '8 字水平圓科目完成！';
      }
    }
  } else if (subjectId === 'D') {
    // Lateral maneuver: left nose (270°) & right nose (90°) moving to west/east cones (-r,0) & (+r,0)
    const targetStages = [
      { x: 0, z: 0, hdg: 270, label: 'H 點機頭朝左 (270°) 停懸' },
      { x: -r, z: 0, hdg: 270, label: '前進至左側角錐停懸' },
      { x: r, z: 0, hdg: 270, label: '後退至右側角錐停懸' },
      { x: r, z: 0, hdg: 90, label: '轉向機頭朝右 (90°) 停懸' },
      { x: -r, z: 0, hdg: 90, label: '後退至左側角錐停懸' },
      { x: 0, z: 0, hdg: 0, label: '返回 H 點對正並降落' },
    ];
    altError = telemetry.y - 1.5;

    if (next.stageIndex < 5) {
      const st = targetStages[next.stageIndex];
      const d = Math.hypot(telemetry.x - st.x, telemetry.z - st.z);
      const hDiff = angleDiffDeg(telemetry.headingDeg, st.hdg);
      pathDrift = Math.abs(telemetry.z);
      next.stageLabel = `側面懸停 (${next.stageIndex + 1}/6) · ${st.label}`;
      next.requiredHold = 5;

      if (d <= 2.2 && hDiff <= 25 && inHoverAlt && telemetry.groundSpeed <= 1.2) {
        next.holdTimer += dt;
        next.message = `定點懸停中 ${next.holdTimer.toFixed(1)} / 5.0 秒`;
        if (next.holdTimer >= 5) {
          next.stageIndex += 1;
          next.holdTimer = 0;
        }
      } else {
        next.holdTimer = Math.max(0, next.holdTimer - dt * 0.4);
        next.message = `前往目標點（距 ${d.toFixed(1)}m），機頭朝 ${st.hdg}°、高度 1–2m。`;
      }
      next.stageProgress = (next.stageIndex + next.holdTimer / 5) / 6;
    } else {
      pathDrift = distH;
      next.stageLabel = '返回 H 點平穩降落';
      next.stageProgress = 0.9;
      next.message = `請返回 H 點（距 ${distH.toFixed(1)}m）並降落。`;
      if (telemetry.y <= 0.12 && distH <= 2.0 && telemetry.groundSpeed < 0.5) {
        completed = true;
        next.stageProgress = 1;
        next.message = '側面懸停及前進後退已完成！';
      }
    }
  } else if (subjectId === 'E') {
    // Five-leg rectangular circuit at ~20m altitude
    const windSign = windDir === 270 ? -1 : 1; // Upwind direction on X axis
    const halfX = dims.length * 0.34;
    const farZ = -dims.width * 0.72;
    const cruiseAlt = dims.circuitAltitude;

    if (next.stageIndex === 0) {
      pathDrift = distH;
      altError = telemetry.y - 1.5;
      next.stageLabel = '1/5 · H 點朝外 1–2m 停懸 ≥5 秒';
      next.requiredHold = 5;
      if (distH <= 2.0 && inHoverAlt && angleDiffDeg(telemetry.headingDeg, 0) <= 28) {
        next.holdTimer += dt;
        next.message = `起飛停懸檢核 ${next.holdTimer.toFixed(1)} / 5.0 秒`;
        if (next.holdTimer >= 5) {
          next.stageIndex = 1;
          next.holdTimer = 0;
        }
      } else {
        next.message = '於 H 點機頭朝北 (0°) 保持 1–2m 停懸 5 秒以上。';
      }
      next.stageProgress = (next.holdTimer / 5) * 0.2;
    } else if (next.stageIndex === 1) {
      const wpX = windSign * halfX;
      const d = Math.hypot(telemetry.x - wpX, telemetry.z);
      pathDrift = Math.abs(telemetry.z);
      altError = telemetry.y - cruiseAlt;
      next.stageLabel = `2/5 · 頂風邊爬升至約 ${cruiseAlt}m`;
      next.message = `轉向頂風側爬升至 18–22m 並飛向頂風端點（距 ${d.toFixed(1)}m，目前高度 ${telemetry.y.toFixed(1)}m）。`;
      if (d <= 6 && telemetry.y >= 16) {
        next.stageIndex = 2;
      }
      next.stageProgress = 0.2 + Math.min(0.2, (telemetry.y / cruiseAlt) * 0.2);
    } else if (next.stageIndex === 2) {
      const wpX = windSign * halfX;
      const d = Math.hypot(telemetry.x - wpX, telemetry.z - farZ);
      pathDrift = Math.abs(telemetry.x - wpX);
      altError = telemetry.y - cruiseAlt;
      next.stageLabel = '3/5 · 側風邊轉入遠側順風邊（維持 20m）';
      next.message = `保持高度 ~20m，朝遠側航點飛去（距 ${d.toFixed(1)}m）。`;
      if (d <= 6.5 && telemetry.y >= 16) {
        next.stageIndex = 3;
      }
      next.stageProgress = 0.5;
    } else if (next.stageIndex === 3) {
      const wpX = -windSign * halfX;
      const d = Math.hypot(telemetry.x - wpX, telemetry.z - farZ);
      pathDrift = Math.abs(telemetry.z - farZ);
      altError = telemetry.y - cruiseAlt;
      next.stageLabel = '4/5 · 順風邊等高飛越 P3–P7 延伸線';
      next.message = `維持 20m 等高沿順風邊飛向對側端點（距 ${d.toFixed(1)}m）。`;
      if (d <= 6.5 && telemetry.y >= 16) {
        next.stageIndex = 4;
      }
      next.stageProgress = 0.72;
    } else {
      pathDrift = distH;
      altError = telemetry.y - 1.5;
      next.stageLabel = '5/5 · 五邊進場下降回 H 點懸停/降落';
      next.message = `穩定下滑返回 H 點（距 ${distH.toFixed(1)}m，高度 ${telemetry.y.toFixed(1)}m）完成五邊飛行。`;
      next.stageProgress = 0.88;
      if (distH <= 2.6 && telemetry.y <= 2.4 && telemetry.groundSpeed <= 1.2) {
        completed = true;
        next.stageProgress = 1;
        next.message = '高度保持五邊飛行已完成！';
      }
    }
  } else if (subjectId === 'F') {
    const landingX = telemetry.x < 0 ? -r : r;
    const dCircle = Math.hypot(telemetry.x - landingX, telemetry.z);
    pathDrift = dCircle;
    altError = telemetry.y - 15;

    if (!next.emergencyTriggered) {
      next.stageLabel = '1/3 · 執行五邊爬升待命（>10m 觸發口令）';
      next.message = `爬升至 10m 以上並飛出 H 點，系統將自動下達緊急返航口令（或按 [R] 立即觸發）。`;
      next.stageProgress = Math.min(0.3, telemetry.y / 35);
      if (telemetry.y >= 10 && distH >= 6) {
        next.emergencyTriggered = true;
        justTriggeredEmergency = true;
        next.stageIndex = 1;
        next.stageLabel = '2/3 · 接獲緊急返航口令！請立即原處懸停並按 [R] 確認';
        next.message = '⚠ 緊急返航！請立即穩定懸停並按 [R] 口誦確認後開始下滑進場。';
      }
    } else if (!next.emergencyAcknowledged) {
      next.stageIndex = 1;
      next.stageLabel = '2/3 · 請立即原處懸停並按 [R] 口誦確認';
      next.message = '⚠ 緊急返航指令已發布！請穩定懸停並按下 [R] 鍵確認緊急處置。';
      next.stageProgress = 0.48;
    } else {
      next.stageIndex = 2;
      next.stageLabel = `3/3 · 穩定下滑降落較近側八字內圈（${landingX < 0 ? '左側圓' : '右側圓'}）`;
      next.message = `以合理下滑角對準${landingX < 0 ? '左' : '右'}側內圈降落（距目標圓心 ${dCircle.toFixed(1)}m，高度 ${telemetry.y.toFixed(1)}m）。`;
      next.stageProgress = Math.min(0.95, 0.55 + Math.max(0, 1 - telemetry.y / 16) * 0.4);
      if (telemetry.y <= 0.14 && dCircle <= r * 0.85 && telemetry.groundSpeed <= 0.7) {
        completed = true;
        next.stageProgress = 1;
        next.message = '緊急處置程序已完成，精準降落於八字內圈！';
      }
    }
  }

  return {
    missionState: next,
    completed,
    pathDrift,
    altError,
    justTriggeredEmergency,
  };
}
