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
        message: '請依步驟口述與逆時針繞機檢查，完成後按 [Enter] 確認。',
      };
    case 'B':
      return {
        stageIndex: 0,
        stageLabel: 'H 點 1–2m 朝外停懸 (1/5)',
        stageProgress: 0,
        holdTimer: 0,
        requiredHold: 5,
        emergencyTriggered: false,
        emergencyAcknowledged: false,
        message: '機頭朝外 (0°) 自 H 點起飛至 1.0–2.2m 並穩定停懸 ≥5 秒。',
      };
    case 'C':
      return {
        stageIndex: 0,
        stageLabel: '1/7 · H 點朝外 1–2m 停懸 ≥5 秒',
        stageProgress: 0,
        holdTimer: 0,
        requiredHold: 5,
        emergencyTriggered: false,
        emergencyAcknowledged: false,
        message: '機頭朝外 (0°) 自 H 點起飛至 1–2m 停懸 ≥5 秒，再前飛進入 P4。',
      };
    case 'D':
      return {
        stageIndex: 0,
        stageLabel: '1/8 · H 點機頭朝左 (270°) 停懸 ≥5 秒',
        stageProgress: 0,
        holdTimer: 0,
        requiredHold: 5,
        emergencyTriggered: false,
        emergencyAcknowledged: false,
        message: '起飛至 1–2m，將機頭左轉至 270° 並於 H 點側面停懸 ≥5 秒。',
      };
    case 'E':
      return {
        stageIndex: 0,
        stageLabel: '1/5 · H 點朝外 1–2m 停懸 ≥5 秒',
        stageProgress: 0,
        holdTimer: 0,
        requiredHold: 5,
        emergencyTriggered: false,
        emergencyAcknowledged: false,
        message: '於 H 點機頭朝外 (0°) 1–2m 高度穩定停懸 ≥5 秒。',
      };
    case 'F':
      return {
        stageIndex: 0,
        stageLabel: '1/3 · 自 H 進入五邊航線待命',
        stageProgress: 0,
        holdTimer: 0,
        requiredHold: 0,
        emergencyTriggered: false,
        emergencyAcknowledged: false,
        message: '起飛爬升進入五邊航線，待接獲緊急返航口令（或按 [R] 觸發）。',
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
        message: '停機斷電並依自備表逆時針繞機 360° 完成 7 項飛行後檢查（按 [Enter]）。',
      };
  }
}

/**
 * 依民航局 AC 107-005D（勘誤 2026.1.21）基本級術科標準座標評測：
 * - H 起降點 = (0, 0)（P3 與 P7 連線正中點）
 * - 左圓心 = (-R, -R)、右圓心 = (+R, -R)，R = 6 / 9 / 12m
 * - P1 = (-R, -2R), P2 = (-2R, -R), P3 = (-R, 0), P4 = (0, -R),
 *   P5 = (+R, -2R), P6 = (+2R, -R), P7 = (+R, 0)
 */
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
    // 五段順時針停懸 (0° -> 90° -> 180° -> 270° -> 0°)，各 ≥5s，最後降落 H 點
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
            next.stageLabel = '機頭朝外垂直降落 H 點';
            next.message = '五段停懸完成！請保持機頭朝外平穩降落於 H 點標示範圍內。';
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
      if (telemetry.y <= 0.12 && distH <= 1.6 && telemetry.groundSpeed < 0.4) {
        completed = true;
        next.stageProgress = 1;
        next.message = '定點起降及四面停懸已完成！';
      }
    }
  } else if (subjectId === 'C') {
    // 雙 8 字標準路徑：
    // 圓心 (-R, -R) 與 (+R, -R)，半徑 R
    const dLeft = Math.abs(Math.hypot(telemetry.x + r, telemetry.z + r) - r);
    const dRight = Math.abs(Math.hypot(telemetry.x - r, telemetry.z + r) - r);
    pathDrift = next.stageIndex === 0 || next.stageIndex === 6 ? distH : Math.min(dLeft, dRight);
    altError = telemetry.y - 1.5;

    if (next.stageIndex === 0) {
      // H 點朝外起飛停懸 ≥5s
      next.stageLabel = '1/7 · H 點朝外 1–2m 停懸 ≥5 秒';
      next.requiredHold = 5;
      if (distH <= 1.8 && inHoverAlt && angleDiffDeg(telemetry.headingDeg, 0) <= 28 && telemetry.groundSpeed <= 1.2) {
        next.holdTimer += dt;
        next.message = `H 點起飛停懸 ${next.holdTimer.toFixed(1)} / 5.0 秒`;
        if (next.holdTimer >= 5) {
          next.stageIndex = 1;
          next.holdTimer = 0;
        }
      } else {
        next.holdTimer = Math.max(0, next.holdTimer - dt * 0.4);
        next.message = '機頭朝外 (0°) 於 H 點 1–2m 穩定停懸 5 秒以上。';
      }
      next.stageProgress = (next.holdTimer / 5) * (1 / 7);
    } else if (next.stageIndex >= 1 && next.stageIndex <= 5) {
      // 檢查點序列：
      // 1: P1 (-R, -2R) 左圓遠頂 (逆時針)
      // 2: P2 (-2R, -R) 左圓最左 -> P3 (-R, 0)
      // 3: P4 (0, -R) 回到中心交會點切換右圓
      // 4: P5 (+R, -2R) 右圓遠頂 (順時針)
      // 5: P6 (+2R, -R) 右圓最右 -> 經 P7 回 P4 (0, -R)
      const waypoints = [
        { x: -r, z: -2 * r, label: '左圓逆時針 · 經 P4 → P1（左遠頂）' },
        { x: -2 * r, z: -r, label: '左圓逆時針 · 繞行 P2（最左側）→ P3' },
        { x: 0, z: -r, label: '返回中心交會點 P4，切入右圓' },
        { x: r, z: -2 * r, label: '右圓順時針 · 經 P4 → P5（右遠頂）' },
        { x: 2 * r, z: -r, label: '右圓順時針 · 繞行 P6（最右側）→ P7 → P4' },
      ];
      const wp = waypoints[next.stageIndex - 1];
      const dWp = Math.hypot(telemetry.x - wp.x, telemetry.z - wp.z);
      next.stageLabel = `${next.stageIndex + 1}/7 · ${wp.label}`;
      next.message = inHoverAlt
        ? `維持 1–2m 等高沿 8 字環道飛行，距下一檢查點 ${dWp.toFixed(1)}m（環道偏移 ${pathDrift.toFixed(1)}m）。`
        : `調整高度至 1.0–2.2m（目前 ${telemetry.y.toFixed(1)}m），機頭朝飛行方向繞圓。`;

      if (dWp <= Math.max(2.6, r * 0.48) && telemetry.y >= 0.7 && telemetry.y <= 3.0) {
        next.stageIndex += 1;
      }
      next.stageProgress = next.stageIndex / 7;
    } else {
      // 6: 經過 P4 後退返航回 H (0, 0) 機頭朝外 1-2m 懸停
      next.stageLabel = '7/7 · 機頭朝外後退返 H 點等高懸停';
      next.requiredHold = 2;
      const okReturn = distH <= 1.8 && inHoverAlt && angleDiffDeg(telemetry.headingDeg, 0) <= 30 && telemetry.groundSpeed <= 1.0;
      if (okReturn) {
        next.holdTimer += dt;
        next.message = `已後退返回 H 點！保持等高懸停 ${next.holdTimer.toFixed(1)} / 2.0 秒`;
        if (next.holdTimer >= 2) {
          completed = true;
          next.stageProgress = 1;
          next.message = '8 字水平圓科目完成！';
        }
      } else {
        next.message = `由 P4 保持機頭朝外 (0°) 後退返航回 H 點（距 ${distH.toFixed(1)}m）維持 1–2m 懸停。`;
      }
      next.stageProgress = 6 / 7 + (next.holdTimer / 2) * (1 / 7);
    }
  } else if (subjectId === 'D') {
    // 8 次側面定點懸停 (各 ≥5s)，全程在 P3(-R,0) - H(0,0) - P7(+R,0) 線上
    const stages = [
      { x: 0, z: 0, hdg: 270, label: 'H 點機頭朝左 (270°) 停懸' },
      { x: -r, z: 0, hdg: 270, label: '前進至 P3 機頭朝左 (270°) 停懸' },
      { x: r, z: 0, hdg: 270, label: `後退 ${dims.centerDistance}m 至 P7 朝左停懸` },
      { x: 0, z: 0, hdg: 270, label: '前進回 H 點朝左停懸' },
      { x: 0, z: 0, hdg: 90, label: '定點轉向機頭朝右 (90°) 於 H 停懸' },
      { x: r, z: 0, hdg: 90, label: '前進至 P7 機頭朝右 (90°) 停懸' },
      { x: -r, z: 0, hdg: 90, label: `後退 ${dims.centerDistance}m 至 P3 朝右停懸` },
      { x: 0, z: 0, hdg: 90, label: '前進回 H 點朝右停懸' },
    ];
    altError = telemetry.y - 1.5;
    pathDrift = Math.abs(telemetry.z);

    if (next.stageIndex < stages.length) {
      const st = stages[next.stageIndex];
      const d = Math.hypot(telemetry.x - st.x, telemetry.z - st.z);
      const hDiff = angleDiffDeg(telemetry.headingDeg, st.hdg);
      next.stageLabel = `側面懸停 ${next.stageIndex + 1}/8 · ${st.label}`;
      next.requiredHold = 5;

      if (d <= 2.0 && hDiff <= 25 && inHoverAlt && telemetry.groundSpeed <= 1.2) {
        next.holdTimer += dt;
        next.message = `定點側面懸停 ${next.holdTimer.toFixed(1)} / 5.0 秒`;
        if (next.holdTimer >= 5) {
          next.stageIndex += 1;
          next.holdTimer = 0;
        }
      } else {
        next.holdTimer = Math.max(0, next.holdTimer - dt * 0.4);
        next.message = `前往目標點（距 ${d.toFixed(1)}m），機頭朝 ${st.hdg}°、維持 1–2m 等高。`;
      }
      next.stageProgress = (next.stageIndex + next.holdTimer / 5) / 9;
    } else {
      next.stageLabel = '轉機頭朝外 (0°) 於 H 點等高懸停結束';
      next.stageProgress = 0.94;
      if (distH <= 1.8 && inHoverAlt && angleDiffDeg(telemetry.headingDeg, 0) <= 25 && telemetry.groundSpeed <= 1.0) {
        completed = true;
        next.stageProgress = 1;
        next.message = '側面懸停及前進後退（8 段）已完成！';
      } else {
        next.message = '請於 H 點將機頭轉回朝外 (0°) 並保持 1–2m 等高懸停結束。';
      }
    }
  } else if (subjectId === 'E') {
    // 第一邊與第五邊通過 P3–H–P7 延伸線 (z = 0)，遠側順風邊沿 farBoundaryZ * 0.85，巡航高度約 20m
    const windSign = windDir === 270 ? -1 : 1; // 頂風方向
    const halfX = dims.length * 0.36;
    const farZ = dims.farBoundaryZ * 0.86;
    const cruiseAlt = dims.circuitAltitude;

    if (next.stageIndex === 0) {
      pathDrift = distH;
      altError = telemetry.y - 1.5;
      next.stageLabel = '1/5 · H 點朝外 1–2m 停懸 ≥5 秒';
      next.requiredHold = 5;
      if (distH <= 1.8 && inHoverAlt && angleDiffDeg(telemetry.headingDeg, 0) <= 28) {
        next.holdTimer += dt;
        next.message = `H 點起飛停懸檢核 ${next.holdTimer.toFixed(1)} / 5.0 秒`;
        if (next.holdTimer >= 5) {
          next.stageIndex = 1;
          next.holdTimer = 0;
        }
      } else {
        next.message = '於 H 點機頭朝外 (0°) 保持 1–2m 停懸 ≥5 秒。';
      }
      next.stageProgress = (next.holdTimer / 5) * 0.2;
    } else if (next.stageIndex === 1) {
      const wpX = windSign * halfX;
      const d = Math.hypot(telemetry.x - wpX, telemetry.z);
      pathDrift = Math.abs(telemetry.z);
      altError = telemetry.y - cruiseAlt;
      next.stageLabel = `2/5 · 第一邊沿 P3–P7 延伸線頂風爬升至 ~${cruiseAlt}m`;
      next.message = `沿 P3–P7 延伸線朝頂風側爬升至 18–22m（距端點 ${d.toFixed(1)}m，目前 ${telemetry.y.toFixed(1)}m）。`;
      if (d <= 6.5 && telemetry.y >= 16) {
        next.stageIndex = 2;
      }
      next.stageProgress = 0.2 + Math.min(0.2, (telemetry.y / cruiseAlt) * 0.2);
    } else if (next.stageIndex === 2) {
      const wpX = windSign * halfX;
      const d = Math.hypot(telemetry.x - wpX, telemetry.z - farZ);
      pathDrift = Math.abs(telemetry.x - wpX);
      altError = telemetry.y - cruiseAlt;
      next.stageLabel = '3/5 · 第二邊轉入遠側第三邊（維持 20m）';
      next.message = `保持高度 ~20m 飛向遠側轉彎點（距 ${d.toFixed(1)}m）。`;
      if (d <= 6.5 && telemetry.y >= 16) {
        next.stageIndex = 3;
      }
      next.stageProgress = 0.5;
    } else if (next.stageIndex === 3) {
      const wpX = -windSign * halfX;
      const d = Math.hypot(telemetry.x - wpX, telemetry.z - farZ);
      pathDrift = Math.abs(telemetry.z - farZ);
      altError = telemetry.y - cruiseAlt;
      next.stageLabel = '4/5 · 第三邊遠側等高順風飛行（維持 20m）';
      next.message = `維持 20m 等高飛向對側遠端點（距 ${d.toFixed(1)}m）。`;
      if (d <= 6.5 && telemetry.y >= 16) {
        next.stageIndex = 4;
      }
      next.stageProgress = 0.72;
    } else {
      pathDrift = Math.abs(telemetry.z);
      altError = telemetry.y - 1.5;
      next.stageLabel = '5/5 · 第五邊沿 P3–P7 延伸線下降返 H 懸停';
      next.message = `經第四邊轉入 P3–P7 延伸線，穩定下降回 H 點 1–2m 懸停（距 ${distH.toFixed(1)}m，高度 ${telemetry.y.toFixed(1)}m）。`;
      next.stageProgress = 0.88;
      if (distH <= 2.4 && telemetry.y >= 0.8 && telemetry.y <= 2.6 && telemetry.groundSpeed <= 1.2) {
        completed = true;
        next.stageProgress = 1;
        next.message = '高度保持五邊飛行已完成，待命執行緊急處置程序！';
      }
    }
  } else if (subjectId === 'F') {
    // 較近一側八字內圈圓心：左內圈 (-R, -R) 或 右內圈 (+R, -R)，半徑 innerRadius = 0.6R
    const targetSideLeft = telemetry.x <= 0;
    const cx = targetSideLeft ? -r : r;
    const cz = -r;
    const dInnerCenter = Math.hypot(telemetry.x - cx, telemetry.z - cz);
    pathDrift = dInnerCenter;
    altError = telemetry.y - 15;

    if (!next.emergencyTriggered) {
      next.stageLabel = '1/3 · 五邊航線飛行待命（>10m 觸發緊急返航）';
      next.message = '自 H 點進入五邊爬升飛行（高度 >10m 自動發布口令，或按 [R] 立即觸發）。';
      next.stageProgress = Math.min(0.3, telemetry.y / 35);
      if (telemetry.y >= 10 && distH >= 6) {
        next.emergencyTriggered = true;
        justTriggeredEmergency = true;
        next.stageIndex = 1;
        next.stageLabel = '2/3 · 接獲緊急返航口令！立即原處懸停並按 [R] 確認';
        next.message = '⚠ 緊急返航！請立即原處懸停並按 [R] 口誦確認後開始進場降落。';
      }
    } else if (!next.emergencyAcknowledged) {
      next.stageIndex = 1;
      next.stageLabel = '2/3 · 立即原處懸停並按 [R] 口誦確認';
      next.message = '⚠ 緊急返航指令已發布！請穩定懸停並按下 [R] 鍵確認。';
      next.stageProgress = 0.48;
    } else {
      next.stageIndex = 2;
      next.stageLabel = `3/3 · 穩定進場降落${targetSideLeft ? '左側' : '右側'}八字內圈（免 5 秒停懸）`;
      next.message = `以合理下滑角飛至${targetSideLeft ? '左' : '右'}側內圈上方 1–2m 並直接平穩降落（距內圈中心 ${dInnerCenter.toFixed(1)}m / 內圈半徑 ${dims.innerRadius.toFixed(1)}m）。`;
      next.stageProgress = Math.min(0.95, 0.55 + Math.max(0, 1 - telemetry.y / 16) * 0.4);
      if (telemetry.y <= 0.14 && dInnerCenter <= dims.innerRadius - 0.35 && telemetry.groundSpeed <= 0.7) {
        completed = true;
        next.stageProgress = 1;
        next.message = '緊急處置程序已完成，精準降落於較近側八字內圈（無壓線）！';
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
