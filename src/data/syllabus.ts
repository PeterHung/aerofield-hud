import { FieldClass, FieldDimensions, SubjectDefinition, ChecklistStep } from '../types/simulator';

export const FIELD_DIMENSIONS: Record<FieldClass, FieldDimensions> = {
  I: {
    fieldClass: 'I',
    label: 'I 級（80×20m）',
    weightDesc: '基本級 I 級場地（圓心距 12m）',
    length: 80,
    width: 20,
    centerDistance: 12,
    circleRadius: 6.0,
    innerRadius: 3.6,
    outerRadius: 8.4,
    pilotSafetyZ: 3.8,
    farBoundaryZ: -16.2,
    circuitAltitude: 20,
  },
  II: {
    fieldClass: 'II',
    label: 'II 級（120×30m）',
    weightDesc: '基本級 II 級場地（圓心距 18m）',
    length: 120,
    width: 30,
    centerDistance: 18,
    circleRadius: 9.0,
    innerRadius: 5.4,
    outerRadius: 12.6,
    pilotSafetyZ: 5.4,
    farBoundaryZ: -24.6,
    circuitAltitude: 20,
  },
  III: {
    fieldClass: 'III',
    label: 'III 級（160×40m）',
    weightDesc: '基本級 III 級場地（圓心距 24m）',
    length: 160,
    width: 40,
    centerDistance: 24,
    circleRadius: 12.0,
    innerRadius: 7.2,
    outerRadius: 16.8,
    pilotSafetyZ: 7.0,
    farBoundaryZ: -33.0,
    circuitAltitude: 20,
  },
};

export const PREFLIGHT_STEPS: ChecklistStep[] = [
  {
    category: '系統知識 1/9',
    title: '載具類型／型式與限制',
    detail: '口述實際使用設備之載具類型、構型、最大起飛重量與操作限制，完成後確認。',
  },
  {
    category: '系統知識 2/9',
    title: '動力與電池系統',
    detail: '說明電池類型（LiPo）、電壓容量、充放電安全規範與低電量返航門檻。',
  },
  {
    category: '系統知識 3/9',
    title: '飛控與感測器系統',
    detail: '說明 IMU、指南針、氣壓計、GNSS 定位模組與姿態／定位模式切換邏輯。',
  },
  {
    category: '系統知識 4/9',
    title: '遙控鏈路與通訊頻段',
    detail: '確認 2.4GHz / 5.8GHz 控制鏈路、天線擺放角度及失控保護（Failsafe）設定。',
  },
  {
    category: '系統知識 5/9',
    title: '酬載與起落架結構',
    detail: '檢視雲台保護罩是否移除、重心配置正確且起落架固定無裂痕。',
  },
  {
    category: '系統知識 6/9',
    title: '氣象與風速評估',
    detail: '觀察風向袋判斷來風方向（270°／90°）與風速，確認符合最大抗風標準。',
  },
  {
    category: '系統知識 7/9',
    title: '空域與考場安全區域',
    detail: '確認飛手安全線、H 起降點、P1–P7 角錐雙 8 字範圍、周邊障礙物與緊急降落內圈。',
  },
  {
    category: '系統知識 8/9',
    title: '緊急處置與失控程序',
    detail: '複誦異常排除、姿態模式接管、緊急返航口令與安全迫降處置流程。',
  },
  {
    category: '系統知識 9/9',
    title: '作業文件與證照查核',
    detail: '確認操作證、載具註冊號碼標示清晰、飛航日誌與自備檢查表完備。',
  },
  {
    category: '遙控器檢查 1/3',
    title: '遙控器電量與天線展開',
    detail: '開啟遙控器電源，確認電量充足、天線朝向正確且警示音正常。',
  },
  {
    category: '遙控器檢查 2/3',
    title: '八方向搖桿功能確認',
    detail: '測試左搖桿（升降／轉向）與右搖桿（前後／左右平移）回中順暢無卡滯。',
  },
  {
    category: '遙控器檢查 3/3',
    title: '飛行模式與緊急開關檢核',
    detail: '確認定位／姿態模式切換撥桿與緊急返航開關位置正確。',
  },
  {
    category: '逆時針繞機 1/5',
    title: '機頭與前側感測器檢查',
    detail: '自機頭起依逆時針方向檢視機身外殼、視覺感測鏡頭與前向航行燈。',
  },
  {
    category: '逆時針繞機 2/5',
    title: '左側機臂、馬達與旋翼',
    detail: '確認左側機臂鎖扣緊固、馬達轉動平順無異音、正反槳葉無缺角裂痕。',
  },
  {
    category: '逆時針繞機 3/5',
    title: '機尾電池艙與電源接頭',
    detail: '確認主電池扣具完全鎖定、接頭無鬆脫氧化、尾燈顯示正常。',
  },
  {
    category: '逆時針繞機 4/5',
    title: '右側機臂、馬達與旋翼',
    detail: '檢查右側機臂結構、螺旋槳鎖緊方向及起落架固定螺絲。',
  },
  {
    category: '逆時針繞機 5/5',
    title: '通電自檢與衛星定位確認',
    detail: '開啟載具電源完成飛控自檢、確認返航點（Home Point）更新且周邊淨空。',
  },
];

export const POSTFLIGHT_STEPS: ChecklistStep[] = [
  {
    category: '飛行後檢查 1/7',
    title: '平穩落地並停止馬達',
    detail: '確認載具完全著陸於 H 點，執行停機怠速並確認四組旋翼完全靜止。',
  },
  {
    category: '飛行後檢查 2/7',
    title: '關閉載具電源並斷開電池',
    detail: '依標準程序先關機身電源、卸除電池，最後再關閉遙控器電源。',
  },
  {
    category: '飛行後檢查 3/7',
    title: '逆時針繞機檢查機體外觀',
    detail: '依自備表逆時針繞機 360°，檢查機殼、起落架及天線有無損傷變形。',
  },
  {
    category: '飛行後檢查 4/7',
    title: '旋翼槳葉與馬達溫度檢查',
    detail: '目視與觸感確認四顆馬達無異常高溫、軸承無鬆動、槳葉無裂傷。',
  },
  {
    category: '飛行後檢查 5/7',
    title: '電池外觀與殘餘電量查核',
    detail: '確認電池無膨脹發熱異味，紀錄剩餘電量與單芯電壓狀態。',
  },
  {
    category: '飛行後檢查 6/7',
    title: '酬載鏡頭與裝備清點收納',
    detail: '裝回雲台固定鎖、清點遙控器與備用配件，將考場安全區域復原。',
  },
  {
    category: '飛行後檢查 7/7',
    title: '填寫飛行紀錄與異常回報',
    detail: '完成飛航日誌與訓練紀錄存檔，確認無待修項目即完成本次術科測驗。',
  },
];

export const SUBJECTS: SubjectDefinition[] = [
  {
    id: 'A',
    name: '飛行前檢查',
    enName: 'PRE-FLIGHT INSPECTION',
    shortDesc: '九類系統知識、八方向搖桿與開關檢核、逆時針繞機檢查（17 步驟）。',
    detailRule: '確認九類系統知識、八方向搖桿與開關功能，依自備表逆時針繞機檢查。本科目不計入 30 分鐘飛行測驗時限。',
    countsTowardFlightTimer: false,
    isChecklist: true,
    steps: PREFLIGHT_STEPS,
  },
  {
    id: 'B',
    name: '定點起降及四面停懸',
    enName: 'FOUR-DIRECTION HOVER',
    shortDesc: 'H 點 1–2m 順時針四面停懸（各 ≥5 秒）並平穩降落 H 點。',
    detailRule: '於 H 點垂直起飛至 1–2 m 高度，順時針依序轉向（0° → 90° → 180° → 270° → 0°）完成五段各至少 5 秒停懸，再平穩降落回 H 點。',
    countsTowardFlightTimer: true,
    isChecklist: false,
    targetAltRange: [1.0, 2.2],
  },
  {
    id: 'C',
    name: '8 字水平圓',
    enName: 'FIGURE-EIGHT FLIGHT',
    shortDesc: 'H 朝外進 P4，左逆時針 P1–P2–P3–P4、右順時針 P5–P6–P7–P4，後退返 H。',
    detailRule: '機頭朝外自 H 點起飛 1–2m 停懸 ≥5 秒，前飛進 P4，機頭沿航線先左圓逆時針（P4→P1→P2→P3→P4）、再右圓順時針（P4→P5→P6→P7→P4），最後機頭朝外後退返 H 點等高懸停。',
    countsTowardFlightTimer: true,
    isChecklist: false,
    targetAltRange: [1.0, 2.2],
  },
  {
    id: 'D',
    name: '側面懸停及前進、後退',
    enName: 'LATERAL MANEUVER',
    shortDesc: '於 P3–H–P7 線上機頭朝左／朝右前進後退，完成 8 段各 ≥5 秒停懸。',
    detailRule: '維持 1–2m 高度，機頭朝左（H→P3→後退至 P7→回 H）及朝右（H→P7→後退至 P3→回 H），完成 8 次各 ≥5 秒側面定點停懸（後退距離 I 級 12m / II 級 18m / III 級 24m）。',
    countsTowardFlightTimer: true,
    isChecklist: false,
    targetAltRange: [1.0, 2.2],
  },
  {
    id: 'E',
    name: '高度保持五邊飛行',
    enName: 'FIVE-LEG CIRCUIT',
    shortDesc: 'H 點 1–2m 停懸 ≥5 秒，第一／五邊通過 P3–P7 延伸線，20m 繞飛五邊返 H。',
    detailRule: '於 H 點機頭朝外 1–2m 停懸 ≥5 秒，轉向頂風沿 P3–P7 延伸線爬升至約 20m，機頭朝飛行方向繞飛矩形五邊，第五邊通過 P3–P7 延伸線下降回 H 點 1–2m 懸停待命。',
    countsTowardFlightTimer: true,
    isChecklist: false,
    targetAltRange: [17, 23],
  },
  {
    id: 'F',
    name: '緊急處置程序',
    enName: 'EMERGENCY RETURN',
    shortDesc: '五邊接獲口令立即懸停確認 [R]，穩定進場精準降落較近側八字內圈。',
    detailRule: '自 H 上方進入五邊航線，接獲緊急返航口令立即原處懸停並按 [R] 確認，合理下滑進場至較近一側八字內圈上方 1–2m 後直接穩定降落於內圈內（不壓線、不撞角錐）。',
    countsTowardFlightTimer: true,
    isChecklist: false,
    targetAltRange: [12, 22],
  },
  {
    id: 'G',
    name: '飛行後檢查',
    enName: 'POST-FLIGHT INSPECTION',
    shortDesc: '停機斷電，依自備表逆時針繞機 360° 完成檢查與紀錄（7 步驟）。',
    detailRule: '停機斷電，依自備表逆時針繞機 360°，檢查機體、馬達、旋翼與電池並完成飛行紀錄。本科目不計入 30 分鐘飛行測驗時限。',
    countsTowardFlightTimer: false,
    isChecklist: true,
    steps: POSTFLIGHT_STEPS,
  },
];

export const TOTAL_EXAM_LIMIT_SECONDS = 30 * 60; // 30 minutes (AC 107-005D)
