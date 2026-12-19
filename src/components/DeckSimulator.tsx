"use client";

import { useMemo, useState } from "react";
import {
  DeckSlot,
  analyzeDeck,
  getBaseCost,
  getEffectiveCost,
} from "@/lib/synergy";
import { formatAlphaNumber, parseAlphaNumber } from "@/lib/alphaNumber";
import { BattleModeKey, simulateClear } from "@/types/modes";
import {
  BattleScaleEntry,
  ClashWave,
  GRADE_ORDER,
  GrandGeneralLevel,
  HegemonPhase,
  ScaleCurve,
  SiteDB,
  StageData,
  TrialStage,
  Unit,
  UnitStarStat,
  getGradeMeta,
  tCamp,
  tRole,
  tTendency,
} from "@/types/db";

interface Props {
  units: Unit[];
  banners: SiteDB["banners"];
  aptitudeSets: SiteDB["aptitudeSets"];
  battleScales?: Record<string, BattleScaleEntry>;
  grandGeneralLevels?: GrandGeneralLevel[];
  unitStarStats?: UnitStarStat[];
  stageData?: StageData;
  clashWaves?: ClashWave[];
  trialStages?: TrialStage[];
  hegemonPhases?: HegemonPhase[];
}

const MAX_SLOTS = 7;

// content_battle_scaleTable.json 실제 수치 기본 내장
const FALLBACK_BATTLE_SCALES: Record<BattleModeKey, BattleScaleEntry> = {
  stage: {
    id: "1",
    name: "메인스테이지",
    hp: { a: 100, b: 10, c: 1.0125 },
    atk: { a: 15, b: 1.5, c: 1.0125 },
    def: { a: 1, b: 1, c: 1.002 },
    enemyKa: 50,
    kb: 7.369,
    kc: 1.002,
    allyKa: 73.69,
  },
  skirmish: {
    id: "10",
    name: "격전",
    hp: { a: 3330, b: 3330, c: 2.72 },
    atk: { a: 6.3, b: 6.3, c: 2.72 },
    def: { a: 4.6667, b: 0.26, c: 1.064 },
    enemyKa: 50,
    kb: 111.54,
    kc: 1.8,
    allyKa: 111.54,
  },
  trial: {
    id: "11",
    name: "시련",
    hp: { a: 4356000, b: 1089000, c: 3.3 },
    atk: { a: 32670, b: 10890, c: 3.3 },
    def: { a: 784, b: 196, c: 2.8 },
    enemyKa: 940.8,
    kb: 1126.8519,
    kc: 2.0164,
    allyKa: 3380.4622,
  },
  overlord: {
    id: "8",
    name: "패왕 결전",
    hp: { a: 1000000, b: 1000000, c: 2.72 },
    atk: { a: 9000, b: 9000, c: 2.72 },
    def: { a: 50, b: 10, c: 2.5 },
    enemyKa: 50,
    kb: 111.54,
    kc: 1.8,
    allyKa: 111.54,
  },
};

const FALLBACK_GG_LEVELS: GrandGeneralLevel[] = [
  { level: 0, atkB: 3, hpMaxB: 3, defB: 3, energyCostReduce: 1, bannerSlotCount: 0, bannerMaxGrade: "None" },
  { level: 1, atkB: 8, hpMaxB: 8, defB: 8, energyCostReduce: 1, bannerSlotCount: 1, bannerMaxGrade: "Rare" },
  { level: 2, atkB: 15, hpMaxB: 15, defB: 15, energyCostReduce: 1, bannerSlotCount: 1, bannerMaxGrade: "Hero" },
  { level: 3, atkB: 25, hpMaxB: 25, defB: 25, energyCostReduce: 2, bannerSlotCount: 1, bannerMaxGrade: "Legendary" },
  { level: 4, atkB: 40, hpMaxB: 40, defB: 40, energyCostReduce: 2, bannerSlotCount: 2, bannerMaxGrade: "Legendary" },
  { level: 5, atkB: 60, hpMaxB: 60, defB: 60, energyCostReduce: 3, bannerSlotCount: 2, bannerMaxGrade: "Mythic" },
];

const FALLBACK_STAGE_DATA: StageData = {
  maxStage: 5000,
  bossGrowth: [
    { stageFrom: 1, hpC: 1.082505 },
    { stageFrom: 43, hpC: 1.037095 },
    { stageFrom: 45, hpC: 0.995704 },
    { stageFrom: 64, hpC: 0.999434 },
    { stageFrom: 87, hpC: 1.001189 },
    { stageFrom: 92, hpC: 1.029116 },
    { stageFrom: 94, hpC: 1.056375 },
    { stageFrom: 100, hpC: 1.028486 },
  ],
  overrides: {
    "43": { hpMul: 2.6389, atkMul: 0.4262, defMul: 1, isGate: true, memo: "턱-살짝" },
    "50": { hpMul: 2.9195, atkMul: 0.4426, defMul: 1, isGate: true, memo: "챕터 보스(맵 변경) - 턱-살짝" },
    "100": { hpMul: 3.0855, atkMul: 1.1245, defMul: 1, isGate: true, memo: "챕터 보스 - 강 벽 (전설 1개)" },
    "128": { hpMul: 3.6589, atkMul: 1.3075, defMul: 1, isGate: true, memo: "강 벽" },
    "150": { hpMul: 3.1193, atkMul: 0.7582, defMul: 1, isGate: true, memo: "챕터 보스 - 턱-강화" },
  },
  gateBosses: [
    { stage: 43, hpMul: 2.6389, atkMul: 0.4262, memo: "턱-살짝" },
    { stage: 50, hpMul: 2.9195, atkMul: 0.4426, memo: "챕터 보스(맵 변경) - 턱-살짝" },
    { stage: 100, hpMul: 3.0855, atkMul: 1.1245, memo: "챕터 보스 - 강 벽 (전설 1개)" },
    { stage: 128, hpMul: 3.6589, atkMul: 1.3075, memo: "강 벽" },
    { stage: 150, hpMul: 3.1193, atkMul: 0.7582, memo: "챕터 보스 - 턱-강화" },
  ],
};

/** content_battle_scaleTable 공식: (a + b * (n - 1)) * c^(n - 1) */
function evalScaleCurve(curve: ScaleCurve, tier: number): number {
  const n = Math.max(1, tier);
  const linear = curve.a + curve.b * (n - 1);
  const exp = Math.pow(Math.max(0.01, curve.c), n - 1);
  return linear * exp;
}

function evalDefenseK(scale: BattleScaleEntry, tier: number): number {
  const n = Math.max(1, tier);
  if (scale.kc <= 0) return Math.max(1, scale.enemyKa);
  return Math.max(1, (scale.enemyKa + scale.kb * (n - 1)) * Math.pow(scale.kc, n - 1));
}

function SmallIcon({ icon, alt }: { icon: string; alt: string }) {
  const [err, setErr] = useState(false);
  if (!icon || err) {
    return (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-[11px] font-bold text-slate-400 sm:h-11 sm:w-11">
        {alt.slice(0, 2)}
      </div>
    );
  }
  return (
    <img
      src={`/icons/${icon}.png`}
      alt={alt}
      onError={() => setErr(true)}
      className="h-10 w-10 shrink-0 rounded-xl border border-slate-700 bg-slate-900 object-cover sm:h-11 sm:w-11"
    />
  );
}

const MODE_LABELS: Array<{ key: BattleModeKey; label: string }> = [
  { key: "stage", label: "스테이지" },
  { key: "skirmish", label: "격전" },
  { key: "trial", label: "시련" },
  { key: "overlord", label: "패왕결전" },
];

export default function DeckSimulator({
  units,
  banners,
  aptitudeSets,
  battleScales,
  grandGeneralLevels,
  unitStarStats,
  stageData,
  clashWaves,
  trialStages,
  hegemonPhases,
}: Props) {
  const scales: Record<BattleModeKey, BattleScaleEntry> = {
    stage: battleScales?.stage ?? FALLBACK_BATTLE_SCALES.stage,
    skirmish: battleScales?.skirmish ?? FALLBACK_BATTLE_SCALES.skirmish,
    trial: battleScales?.trial ?? FALLBACK_BATTLE_SCALES.trial,
    overlord: battleScales?.overlord ?? FALLBACK_BATTLE_SCALES.overlord,
  };
  const ggLevels = grandGeneralLevels?.length ? grandGeneralLevels : FALLBACK_GG_LEVELS;
  const activeStageData = stageData ?? FALLBACK_STAGE_DATA;
  const activeClashWaves = clashWaves?.length
    ? clashWaves
    : Array.from({ length: 10 }, (_, i) => ({
        wave: i + 1,
        statMul: +(1 + i * 0.1).toFixed(2),
        topCount: 17,
        midCount: 16,
        botCount: 17,
        totalMonsters: 50,
      }));
  const activeTrialStages = trialStages?.length
    ? trialStages
    : Array.from({ length: 34 }, (_, i) => ({ floor: i + 1, monsterUnitId: "992001" }));
  const activeHegemonPhases = hegemonPhases?.length
    ? hegemonPhases
    : Array.from({ length: 10 }, (_, i) => ({ phase: i + 1, hpPercent: (i + 1) * 10, amount: (i + 1) * 10 }));

  // === 기존 덱 상태 ===
  const [slots, setSlots] = useState<(DeckSlot | null)[]>(Array(MAX_SLOTS).fill(null));
  const [maxCost, setMaxCost] = useState<number>(45);
  const [defaultFiveStar, setDefaultFiveStar] = useState<boolean>(false);
  const [query, setQuery] = useState("");
  const [tendencyFilter, setTendencyFilter] = useState("ALL");
  const [gradeFilter, setGradeFilter] = useState("ALL");

  // === 통합 시뮬레이터 상태 ===
  const [unitBase, setUnitBase] = useState<1000 | 10000>(1000);
  const [ggLevel, setGgLevel] = useState<number>(4);
  const [selectedBannerIds, setSelectedBannerIds] = useState<string[]>([
    banners[0]?.id ?? "",
    banners[1]?.id ?? "",
  ]);
  const [aptElement, setAptElement] = useState<string>(aptitudeSets[0]?.element ?? "Fire");
  const [aptSetCount, setAptSetCount] = useState<number>(5);
  const [extraAtkBPct, setExtraAtkBPct] = useState<number>(0);

  // 4개 모드 (단계 + 내부 웨이브/페이즈 2중 구조)
  const [mode, setMode] = useState<BattleModeKey>("stage");
  const [stageNum, setStageNum] = useState<number>(100);
  const [calibStage, setCalibStage] = useState<number>(100);
  const [calibHpStr, setCalibHpStr] = useState<string>("5C");

  // 격전: 단계(1~50) + 내부 1~10웨이브
  const [clashTier, setClashTier] = useState<number>(1);
  const [clashWave, setClashWave] = useState<number>(10);

  // 시련: 1~34단계
  const [trialFloor, setTrialFloor] = useState<number>(1);

  // 패왕결전: 단계(1~50) + 내부 10%~100% 10페이즈
  const [overlordTier, setOverlordTier] = useState<number>(1);

  // 전투 공통 파라미터
  const [timeLimitSec, setTimeLimitSec] = useState<number>(60);
  const [arpenPct, setArpenPct] = useState<number>(0);
  const [recvRedPct, setRecvRedPct] = useState<number>(0);

  const validUnits = useMemo(() => units.filter((u) => u.skillNames.length > 0), [units]);
  const analysis = useMemo(() => analyzeDeck(slots, maxCost, banners), [slots, maxCost, banners]);
  const selectedIds = useMemo(
    () => new Set(slots.filter((s): s is DeckSlot => s !== null).map((s) => s.unit.id)),
    [slots]
  );

  const currentGg = useMemo(
    () => ggLevels.find((g) => g.level === ggLevel) ?? ggLevels[0],
    [ggLevels, ggLevel]
  );

  // 5,000스테이지 로그 누적 성장 곡선
  const stageLogHp = useMemo(() => {
    const maxSt = activeStageData.maxStage || 5000;
    const bg = [...activeStageData.bossGrowth].sort((a, b) => a.stageFrom - b.stageFrom);
    const arr = new Float64Array(maxSt + 1);
    let idx = 0;
    let curC = bg.length ? bg[0].hpC : 1.05;
    arr[1] = 0;
    for (let s = 2; s <= maxSt; s++) {
      while (idx + 1 < bg.length && bg[idx + 1].stageFrom <= s) {
        idx++;
        curC = bg[idx].hpC;
      }
      arr[s] = arr[s - 1] + Math.log(Math.max(0.01, curC));
    }
    return arr;
  }, [activeStageData]);

  const getStarMult = (grade: string, star: number): number => {
    if (star <= 0) return 1;
    if (!unitStarStats?.length) return 1 + star * 0.15;
    const row = unitStarStats.find((r) => r.star === star);
    const base = unitStarStats.find((r) => r.star === 1);
    const key = grade as keyof UnitStarStat;
    const v = Number(row?.[key] ?? 100);
    const b = Number(base?.[key] ?? 100);
    return b > 0 ? v / b : 1;
  };

  // 최종 7인 덱 DPS 계산 (A × B × C × D)
  const dpsMetrics = useMemo(() => {
    const baseDpsSum = slots.reduce((sum, s) => {
      if (!s) return sum;
      return sum + parseAlphaNumber(s.dpsStr, unitBase) * getStarMult(s.unit.grade, s.star);
    }, 0);

    const bucketBMul = 1 + ((currentGg?.atkB ?? 0) + extraAtkBPct) / 100;

    const aptObj = aptitudeSets.find((a) => a.element === aptElement);
    const aptSetBonus = aptObj && aptSetCount >= 2 ? Number(aptObj.bonus[String(aptSetCount)] ?? 0) : 0;
    const bucketCMul = 1 + aptSetBonus / 100;

    let bannerAtkPct = 0;
    const slotCount = currentGg?.bannerSlotCount ?? 0;
    for (let i = 0; i < slotCount; i++) {
      const b = banners.find((x) => x.id === selectedBannerIds[i]);
      if (!b) continue;
      b.stats.forEach((st, idx) => {
        if (st.toLowerCase().includes("atk")) bannerAtkPct += b.values[idx] ?? 0;
      });
    }
    const bucketDMul = 1 + bannerAtkPct / 100;

    const finalDeckDps = baseDpsSum * bucketBMul * bucketCMul * bucketDMul;
    return { baseDpsSum, bucketBMul, bucketCMul, bucketDMul, aptSetBonus, bannerAtkPct, finalDeckDps };
  }, [slots, unitBase, unitStarStats, currentGg, extraAtkBPct, aptitudeSets, aptElement, aptSetCount, banners, selectedBannerIds]);

  // 4개 모드 목표 HP · 방어력 · 방어상수 K · 클리어 판정
  const clearSim = useMemo(() => {
    const sc = scales[mode];
    let hp = 0;
    let enemyDef = 0;
    let defK = 1000;
    let label = "";
    let isGateBoss = false;
    let memo = "";
    let clashWaveBreakdown: Array<{ wave: number; cumHp: number; cleared: boolean }> = [];

    const clampedArpen = Math.min(100, Math.max(0, arpenPct));
    const recvMult = Math.max(0.05, 1 - Math.min(95, recvRedPct) / 100);

    if (mode === "stage") {
      const maxSt = activeStageData.maxStage || 5000;
      const st = Math.max(1, Math.min(maxSt, stageNum));
      const calSt = Math.max(1, Math.min(maxSt, calibStage));
      const calHp = Math.max(1, parseAlphaNumber(calibHpStr, unitBase));
      const calOv = activeStageData.overrides[String(calSt)];
      const curOv = activeStageData.overrides[String(st)];
      const calMul = calOv?.hpMul || 1;
      const curMul = curOv?.hpMul || 1;
      const logDiff = (stageLogHp[st] - stageLogHp[calSt]) + Math.log(curMul / calMul);
      hp = calHp * Math.exp(Math.max(-300, Math.min(300, logDiff)));
      enemyDef = evalScaleCurve(sc.def, st) * (curOv?.defMul || 1);
      defK = evalDefenseK(sc, st);
      isGateBoss = !!curOv?.isGate;
      memo = curOv?.memo ? `${curOv.memo} (HP ×${curMul})` : (isGateBoss ? `벽 보스 (HP ×${curMul})` : "");
      label = `${st}스테이지${isGateBoss ? ` (×${curMul})` : ""}`;
    } else if (mode === "skirmish") {
      // 격전: 단계(clashTier) 기본 HP × 내부 웨이브(1~clashWave) 누적
      const unitBaseHp = evalScaleCurve(sc.hp, clashTier);
      enemyDef = evalScaleCurve(sc.def, clashTier);
      defK = evalDefenseK(sc, clashTier);

      const effDefTmp = Math.max(0, enemyDef * (1 - clampedArpen / 100));
      const dmgInWinTmp = dpsMetrics.finalDeckDps * (defK / (defK + effDefTmp)) * recvMult * Math.max(1, timeLimitSec);

      let cumHp = 0;
      clashWaveBreakdown = activeClashWaves.map((w) => {
        const waveHp = unitBaseHp * w.statMul * w.totalMonsters;
        cumHp += waveHp;
        return { wave: w.wave, cumHp, cleared: dmgInWinTmp >= cumHp };
      });
      const targetW = clashWaveBreakdown.find((x) => x.wave === clashWave) ?? clashWaveBreakdown[clashWaveBreakdown.length - 1];
      hp = targetW?.cumHp ?? unitBaseHp * 50;
      const clearedCount = clashWaveBreakdown.filter((x) => x.cleared).length;
      label = `격전 ${clashTier}단계 · 1~${clashWave}웨이브 누적`;
      memo = `제한시간 내 ${clearedCount} / ${activeClashWaves.length} 웨이브 돌파 가능`;
    } else if (mode === "trial") {
      hp = evalScaleCurve(sc.hp, trialFloor);
      enemyDef = evalScaleCurve(sc.def, trialFloor);
      defK = evalDefenseK(sc, trialFloor);
      label = `시련 ${trialFloor}단계`;
    } else {
      // 패왕결전: 단계(overlordTier) 총 HP + 내부 10%~100% 페이즈
      hp = evalScaleCurve(sc.hp, overlordTier);
      enemyDef = evalScaleCurve(sc.def, overlordTier);
      defK = evalDefenseK(sc, overlordTier);
      label = `패왕결전 ${overlordTier}단계 (10~100% 페이즈)`;
    }

    const effDef = Math.max(0, enemyDef * (1 - clampedArpen / 100));
    const defMitigationMult = (defK / (defK + effDef)) * recvMult;
    const defRedPct = (1 - defK / (defK + effDef)) * 100;

    const res = simulateClear(
      { mode, id: label, label, hp, def: enemyDef, recvRedPct, timeLimitSec, isGateBoss },
      dpsMetrics.finalDeckDps,
      defMitigationMult
    );

    if (mode === "overlord") {
      const hitPhases = activeHegemonPhases.filter((p) => res.hpRatioPct >= p.hpPercent).length;
      memo = `${overlordTier}단계 도달 페이즈: ${hitPhases} / ${activeHegemonPhases.length} (${Math.min(100, res.hpRatioPct).toFixed(1)}%)`;
    }

    return { ...res, label, hp, enemyDef, defK, defRedPct, memo, isGateBoss, clashWaveBreakdown };
  }, [
    mode, scales, stageNum, calibStage, calibHpStr, clashTier, clashWave, trialFloor, overlordTier,
    timeLimitSec, arpenPct, recvRedPct, unitBase, activeStageData, activeClashWaves,
    activeHegemonPhases, stageLogHp, dpsMetrics.finalDeckDps,
  ]);

  const filterOptions = useMemo(() => {
    const grades = Array.from(new Set(validUnits.map((u) => u.grade))).sort(
      (a, b) => (GRADE_ORDER[b] ?? 0) - (GRADE_ORDER[a] ?? 0)
    );
    const tendencies = Array.from(new Set(validUnits.flatMap((u) => u.tendency).filter(Boolean)));
    return { grades, tendencies };
  }, [validUnits]);

  const pool = useMemo(() => {
    const q = query.trim().toLowerCase();
    return validUnits
      .filter((u) => {
        if (gradeFilter !== "ALL" && u.grade !== gradeFilter) return false;
        if (tendencyFilter !== "ALL" && !u.tendency.includes(tendencyFilter)) return false;
        if (q) {
          const hay = [u.name, ...u.tendency.map(tTendency), ...u.skillDescs, ...(u.uniqueEquipment?.skillDescs ?? [])].join(" ").toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (GRADE_ORDER[b.grade] ?? 0) - (GRADE_ORDER[a.grade] ?? 0) || getBaseCost(b) - getBaseCost(a) || a.name.localeCompare(b.name, "ko"));
  }, [validUnits, query, gradeFilter, tendencyFilter]);

  const toggleUnit = (unit: Unit) => {
    const existIdx = slots.findIndex((s) => s?.unit.id === unit.id);
    if (existIdx !== -1) {
      const next = [...slots];
      next[existIdx] = null;
      setSlots(next);
      return;
    }
    const emptyIdx = slots.findIndex((s) => s === null);
    if (emptyIdx === -1) return;
    const next = [...slots];
    const startStar = unit.grade === "Legendary" && defaultFiveStar ? 5 : 0;
    next[emptyIdx] = { unit, isFiveStar: startStar >= 5, star: startStar, dpsStr: "10B" };
    setSlots(next);
  };

  const removeSlot = (idx: number) => {
    const next = [...slots];
    next[idx] = null;
    setSlots(next);
  };

  const updateSlotStar = (idx: number, rawStar: number) => {
    const target = slots[idx];
    if (!target) return;
    const star = Math.max(0, Math.min(20, rawStar));
    const next = [...slots];
    next[idx] = { ...target, star, isFiveStar: target.unit.grade === "Legendary" && star >= 5 };
    setSlots(next);
  };

  const updateSlotDps = (idx: number, dpsStr: string) => {
    const target = slots[idx];
    if (!target) return;
    const next = [...slots];
    next[idx] = { ...target, dpsStr };
    setSlots(next);
  };

  const toggleAllLegendaryFiveStar = () => {
    const nextState = !defaultFiveStar;
    setDefaultFiveStar(nextState);
    setSlots((prev) =>
      prev.map((s) => {
        if (!s || s.unit.grade !== "Legendary") return s;
        const star = nextState ? Math.max(5, s.star) : Math.min(4, s.star);
        return { ...s, isFiveStar: nextState, star };
      })
    );
  };

  const clearDeck = () => setSlots(Array(MAX_SLOTS).fill(null));
  const costRatio = Math.min(100, Math.round((analysis.totalCost / Math.max(1, maxCost)) * 100));

  return (
    <div className="space-y-6">
      {/* 상단 헤더 */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-100">
            덱 + 데미지 + 4모드 클리어 시뮬레이터
          </h1>
          <p className="text-sm text-slate-400">
            관우(기 6) · 전설 5성+(기 -1) · 0~20성(200레벨) · content_battle_scaleTable 실공식 연동
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-slate-700/80 bg-[#0f1624] p-0.5 text-xs">
            <button
              onClick={() => setUnitBase(1000)}
              className={`rounded-lg px-2.5 py-1.5 font-semibold transition ${unitBase === 1000 ? "bg-amber-400 text-slate-950" : "text-slate-400 hover:text-white"}`}
            >
              1A=1,000
            </button>
            <button
              onClick={() => setUnitBase(10000)}
              className={`rounded-lg px-2.5 py-1.5 font-semibold transition ${unitBase === 10000 ? "bg-amber-400 text-slate-950" : "text-slate-400 hover:text-white"}`}
            >
              1A=10,000
            </button>
          </div>

          <button
            onClick={toggleAllLegendaryFiveStar}
            className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              defaultFiveStar
                ? "border-amber-400 bg-amber-500/20 text-amber-200"
                : "border-slate-700/80 bg-[#0f1624] text-slate-300 hover:border-slate-500"
            }`}
          >
            ★ 전설 일괄 5성 ({defaultFiveStar ? "ON" : "OFF"})
          </button>

          <div className="flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#0f1624] px-3 py-1.5 text-xs">
            <span className="text-slate-400">기 상한</span>
            <input
              type="number"
              min={10}
              max={80}
              value={maxCost}
              onChange={(e) => setMaxCost(Number(e.target.value) || 45)}
              className="w-12 rounded bg-[#090d16] px-1.5 py-0.5 text-center font-bold text-amber-300 focus:outline-none"
            />
            {[40, 45, 50].map((preset) => (
              <button
                key={preset}
                onClick={() => setMaxCost(preset)}
                className={`rounded px-1.5 py-0.5 text-[11px] ${maxCost === preset ? "bg-amber-500/20 text-amber-300" : "text-slate-400 hover:text-white"}`}
              >
                {preset}
              </button>
            ))}
          </div>

          <button
            onClick={clearDeck}
            className="rounded-xl border border-slate-700/80 bg-[#0f1624] px-3 py-2 text-xs text-slate-300 hover:border-slate-500 hover:text-white"
          >
            비우기
          </button>
        </div>
      </div>

      {/* 7인 덱 슬롯 */}
      <div className="space-y-4 rounded-2xl border border-slate-800/80 bg-[#0f1624] p-3.5 sm:p-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-300">
              편성 기(Cost) · {slots.filter(Boolean).length} / {MAX_SLOTS}명
            </span>
            <span className={`font-bold ${analysis.isOverCost ? "text-rose-400" : "text-amber-300"}`}>
              {analysis.totalCost} / {maxCost}
              {analysis.isOverCost && " (상한 초과!)"}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full transition-all ${analysis.isOverCost ? "bg-rose-500" : "bg-amber-400"}`}
              style={{ width: `${costRatio}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {slots.map((slot, idx) => {
            if (!slot) {
              return (
                <div
                  key={idx}
                  className="flex h-40 flex-col items-center justify-center rounded-xl border border-dashed border-slate-700/80 bg-[#090d16]/60 text-xs text-slate-500"
                >
                  <span>슬롯 {idx + 1}</span>
                </div>
              );
            }
            const { unit, isFiveStar, star, dpsStr } = slot;
            const gm = getGradeMeta(unit.grade);
            const effCost = getEffectiveCost(unit, isFiveStar || star >= 5);

            return (
              <div
                key={unit.id}
                className={`relative flex flex-col justify-between gap-1.5 rounded-xl border bg-[#090d16] p-2 ${gm.border}`}
              >
                <div className="flex items-start justify-between">
                  <SmallIcon icon={unit.icon} alt={unit.name} />
                  <div className="flex flex-col items-end gap-1">
                    <button
                      onClick={() => removeSlot(idx)}
                      className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                    >
                      ✕
                    </button>
                    <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                      기 {effCost}
                    </span>
                  </div>
                </div>

                <div className="truncate text-center text-xs font-bold text-slate-100">{unit.name}</div>

                <div className="flex items-center gap-1 text-[10px]">
                  <span className="text-slate-400">성</span>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={star}
                    onChange={(e) => updateSlotStar(idx, Number(e.target.value) || 0)}
                    className="w-10 rounded border border-slate-700 bg-slate-900 px-1 py-0.5 text-center font-bold text-amber-300"
                  />
                  <span className="text-slate-500">({star * 10}렙)</span>
                </div>

                <input
                  type="text"
                  value={dpsStr}
                  onChange={(e) => updateSlotDps(idx, e.target.value)}
                  placeholder="예: 12.5B"
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-right font-mono text-[11px] text-white focus:border-amber-400 focus:outline-none"
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* 대장군/대군기/6속성 자질 + 4모드 클리어 판정 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* 좌: 스탯 버킷 */}
        <div className="space-y-4 rounded-2xl border border-slate-800/80 bg-[#0f1624] p-4 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-amber-300">대장군 · 대군기 · 6속성 자질</h2>
            <span className="text-[11px] text-slate-400">슬롯 {currentGg?.bannerSlotCount ?? 0}개 해금</span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs">
              <span className="text-slate-400">대장군 레벨 (4레벨 시 대군기 2개)</span>
              <select
                value={ggLevel}
                onChange={(e) => setGgLevel(Number(e.target.value) || 0)}
                className="rounded-xl border border-slate-700 bg-[#090d16] px-3 py-2 text-slate-100"
              >
                {ggLevels.map((g) => (
                  <option key={g.level} value={g.level}>
                    Lv.{g.level} (공/체/방 +{g.atkB}% · 군기 {g.bannerSlotCount}개)
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs">
              <span className="text-slate-400">추가 개별 자질 / 보유효과 (AtkB %)</span>
              <input
                type="number"
                value={extraAtkBPct}
                onChange={(e) => setExtraAtkBPct(Number(e.target.value) || 0)}
                className="rounded-xl border border-slate-700 bg-[#090d16] px-3 py-2 text-slate-100"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {Array.from({ length: currentGg?.bannerSlotCount ?? 0 }).map((_, i) => (
              <label key={i} className="flex flex-col gap-1 text-xs">
                <span className="text-slate-400">대군기 슬롯 #{i + 1}</span>
                <select
                  value={selectedBannerIds[i] ?? ""}
                  onChange={(e) => {
                    const next = [...selectedBannerIds];
                    next[i] = e.target.value;
                    setSelectedBannerIds(next);
                  }}
                  className="rounded-xl border border-slate-700 bg-[#090d16] px-2.5 py-2 text-xs text-slate-100"
                >
                  <option value="">미장착</option>
                  {banners.map((b) => (
                    <option key={b.id} value={b.id}>
                      [{b.grade}] {b.name}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 border-t border-slate-800/80 pt-3 text-xs">
            <label className="flex flex-col gap-1">
              <span className="text-slate-400">6속성 자질</span>
              <select
                value={aptElement}
                onChange={(e) => setAptElement(e.target.value)}
                className="rounded-xl border border-slate-700 bg-[#090d16] px-2.5 py-2 text-slate-100"
              >
                {aptitudeSets.map((a) => (
                  <option key={a.id} value={a.element}>
                    {a.name} ({a.stat})
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-slate-400">세트 수</span>
              <select
                value={aptSetCount}
                onChange={(e) => setAptSetCount(Number(e.target.value) || 0)}
                className="rounded-xl border border-slate-700 bg-[#090d16] px-2.5 py-2 text-slate-100"
              >
                <option value={0}>미적용</option>
                <option value={2}>2세트</option>
                <option value={3}>3세트</option>
                <option value={4}>4세트</option>
                <option value={5}>5세트</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
            <div className="rounded-xl border border-slate-800 bg-[#090d16] p-2">
              <div className="text-slate-500">기본 합</div>
              <div className="font-bold text-white">{formatAlphaNumber(dpsMetrics.baseDpsSum, unitBase)}</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#090d16] p-2">
              <div className="text-slate-500">B (대장군/자질)</div>
              <div className="font-bold text-sky-400">×{dpsMetrics.bucketBMul.toFixed(2)}</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#090d16] p-2">
              <div className="text-slate-500">C×D (세트/군기)</div>
              <div className="font-bold text-emerald-400">×{(dpsMetrics.bucketCMul * dpsMetrics.bucketDMul).toFixed(2)}</div>
            </div>
            <div className="rounded-xl border border-amber-500/30 bg-[#090d16] p-2">
              <div className="text-amber-300">최종 DPS</div>
              <div className="font-bold text-amber-400">{formatAlphaNumber(dpsMetrics.finalDeckDps, unitBase)}</div>
            </div>
          </div>
        </div>

        {/* 우: 4모드 클리어 판정 */}
        <div className="space-y-3 rounded-2xl border border-slate-800/80 bg-[#0f1624] p-4 lg:col-span-6">
          <div className="grid grid-cols-4 gap-1 rounded-xl border border-slate-800 bg-[#090d16] p-1 text-xs font-semibold">
            {MODE_LABELS.map((m) => (
              <button
                key={m.key}
                onClick={() => setMode(m.key)}
                className={`rounded-lg py-1.5 transition ${mode === m.key ? "bg-amber-400 text-slate-950 font-bold" : "text-slate-400 hover:text-white"}`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {mode === "stage" && (
            <div className="space-y-2 text-xs">
              <div className="flex items-end gap-2">
                <label className="flex-1">
                  <span className="text-slate-400">스테이지 번호 (1 ~ {activeStageData.maxStage})</span>
                  <input
                    type="number"
                    min={1}
                    max={activeStageData.maxStage}
                    value={stageNum}
                    onChange={(e) => setStageNum(Math.max(1, Number(e.target.value) || 1))}
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-[#090d16] px-3 py-1.5 font-bold text-white"
                  />
                </label>
                {[-100, -10, 10, 100].map((d) => (
                  <button
                    key={d}
                    onClick={() => setStageNum((prev) => Math.max(1, Math.min(activeStageData.maxStage, prev + d)))}
                    className="rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-[11px] hover:bg-slate-700"
                  >
                    {d > 0 ? `+${d}` : d}
                  </button>
                ))}
              </div>

              <select
                value=""
                onChange={(e) => e.target.value && setStageNum(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-[#090d16] px-3 py-1.5 text-amber-300"
              >
                <option value="">-- 톱니 벽 보스 바로가기 ({activeStageData.gateBosses.length}개) --</option>
                {activeStageData.gateBosses.slice(0, 120).map((g) => (
                  <option key={g.stage} value={g.stage}>
                    {g.stage}스테이지 [HP ×{g.hpMul}] {g.memo}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-2">
                <label>
                  <span className="text-slate-400">기준 스테이지</span>
                  <input
                    type="number"
                    value={calibStage}
                    onChange={(e) => setCalibStage(Math.max(1, Number(e.target.value) || 1))}
                    className="mt-0.5 w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-1 text-white"
                  />
                </label>
                <label>
                  <span className="text-slate-400">기준 보스 HP</span>
                  <input
                    type="text"
                    value={calibHpStr}
                    onChange={(e) => setCalibHpStr(e.target.value)}
                    className="mt-0.5 w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-1 text-white"
                  />
                </label>
              </div>
            </div>
          )}

          {mode === "skirmish" && (
            <div className="space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <label>
                  <span className="text-slate-400">격전 단계 (1 ~ 50단계)</span>
                  <div className="mt-1 flex items-center gap-1">
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={clashTier}
                      onChange={(e) => setClashTier(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                      className="w-full rounded-xl border border-slate-700 bg-[#090d16] px-3 py-1.5 font-bold text-white"
                    />
                    <button onClick={() => setClashTier((v) => Math.max(1, v - 1))} className="rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5">-1</button>
                    <button onClick={() => setClashTier((v) => Math.min(50, v + 1))} className="rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5">+1</button>
                  </div>
                </label>
                <label>
                  <span className="text-slate-400">목표 웨이브 (단계 내 1~10웨이브)</span>
                  <select
                    value={clashWave}
                    onChange={(e) => setClashWave(Number(e.target.value) || 10)}
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-[#090d16] px-2.5 py-1.5 text-white"
                  >
                    {activeClashWaves.map((w) => (
                      <option key={w.wave} value={w.wave}>
                        {w.wave}웨이브까지 (×{w.statMul} · {w.totalMonsters}마리)
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-5 gap-1">
                {clearSim.clashWaveBreakdown.map((wb) => (
                  <button
                    key={wb.wave}
                    onClick={() => setClashWave(wb.wave)}
                    className={`rounded border py-1 text-center text-[11px] font-bold transition ${
                      wb.cleared
                        ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-300"
                        : "border-slate-800 bg-[#090d16] text-slate-500"
                    } ${wb.wave === clashWave ? "ring-1 ring-amber-400" : ""}`}
                  >
                    {wb.wave}W
                  </button>
                ))}
              </div>
            </div>
          )}

          {mode === "trial" && (
            <div className="space-y-2 text-xs">
              <label className="block">
                <span className="text-slate-400">시련 단계 (1 ~ {activeTrialStages.length}단계 · 실공식 자동 계산)</span>
                <select
                  value={trialFloor}
                  onChange={(e) => setTrialFloor(Number(e.target.value) || 1)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-[#090d16] px-3 py-2 text-white"
                >
                  {activeTrialStages.map((t) => (
                    <option key={t.floor} value={t.floor}>
                      시련 {t.floor}단계 (보스 ID: {t.monsterUnitId})
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          {mode === "overlord" && (
            <div className="space-y-2.5 text-xs">
              <div className="flex items-end gap-2">
                <label className="flex-1">
                  <span className="text-slate-400">패왕결전 단계 (1 ~ 50단계 · 실공식 자동 계산)</span>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={overlordTier}
                    onChange={(e) => setOverlordTier(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-[#090d16] px-3 py-1.5 font-bold text-white"
                  />
                </label>
                {[-5, -1, 1, 5].map((d) => (
                  <button
                    key={d}
                    onClick={() => setOverlordTier((v) => Math.max(1, Math.min(50, v + d)))}
                    className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] hover:bg-slate-700"
                  >
                    {d > 0 ? `+${d}` : d}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-5 gap-1">
                {activeHegemonPhases.map((p) => {
                  const hit = clearSim.hpRatioPct >= p.hpPercent;
                  return (
                    <div
                      key={p.phase}
                      className={`rounded border py-1 text-center text-[11px] font-bold ${
                        hit ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-300" : "border-slate-800 bg-[#090d16] text-slate-500"
                      }`}
                    >
                      {p.hpPercent}%
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2 text-xs">
            <label>
              <span className="text-slate-400">제한시간(초)</span>
              <input type="number" value={timeLimitSec} onChange={(e) => setTimeLimitSec(Number(e.target.value) || 60)} className="mt-0.5 w-full rounded-lg border border-slate-700 bg-[#090d16] px-2 py-1 text-white" />
            </label>
            <label>
              <span className="text-slate-400">방어력 관통(%)</span>
              <input type="number" value={arpenPct} onChange={(e) => setArpenPct(Number(e.target.value) || 0)} className="mt-0.5 w-full rounded-lg border border-slate-700 bg-[#090d16] px-2 py-1 text-white" />
            </label>
            <label>
              <span className="text-slate-400">적 받피감(%)</span>
              <input type="number" value={recvRedPct} onChange={(e) => setRecvRedPct(Number(e.target.value) || 0)} className="mt-0.5 w-full rounded-lg border border-slate-700 bg-[#090d16] px-2 py-1 text-white" />
            </label>
          </div>

          {/* 클리어 판정 박스 */}
          <div className="space-y-2 rounded-xl border border-slate-800 bg-[#090d16] p-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] text-slate-400">{clearSim.label}</div>
                <div className={`text-lg font-extrabold ${clearSim.canClear ? "text-emerald-400" : "text-rose-400"}`}>
                  {clearSim.canClear ? "클리어 가능" : "클리어 불가"}
                </div>
              </div>
              <span
                className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                  clearSim.canClear
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                    : "border-rose-500/40 bg-rose-500/15 text-rose-300"
                }`}
              >
                {clearSim.bottleneck}
              </span>
            </div>

            {clearSim.memo && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-300">
                {clearSim.memo}
              </div>
            )}

            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full transition-all ${clearSim.canClear ? "bg-emerald-500" : "bg-rose-500"}`}
                style={{ width: `${Math.min(100, clearSim.hpRatioPct)}%` }}
              />
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
              <div><span className="text-slate-500">목표 HP:</span> <span className="font-bold text-rose-400">{formatAlphaNumber(clearSim.hp, unitBase)}</span></div>
              <div><span className="text-slate-500">누적 딜:</span> <span className="font-bold text-amber-400">{formatAlphaNumber(clearSim.totalDamageInWindow, unitBase)}</span></div>
              <div><span className="text-slate-500">적 방어/K:</span> <span className="font-bold text-sky-300">{formatAlphaNumber(clearSim.enemyDef, unitBase)} ({clearSim.defRedPct.toFixed(0)}%↓)</span></div>
              <div><span className="text-slate-500">예상:</span> <span className="font-bold text-white">{clearSim.estimatedClearSec ? `${clearSim.estimatedClearSec.toFixed(1)}초` : "-"}</span></div>
            </div>
          </div>
        </div>
      </div>

      {/* 기존 실시간 시너지 분석 대시보드 유지 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-4 rounded-2xl border border-slate-800/80 bg-[#0f1624] p-4">
          <h2 className="text-sm font-bold text-amber-300">특성 통일 & 대군기 시너지</h2>
          {analysis.tendencyCounts.length === 0 ? (
            <p className="text-xs text-slate-500">장수를 배치하면 특성 시너지가 표시됩니다.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {analysis.tendencyCounts.map((t) => {
                const isFive = t.count >= 5;
                return (
                  <div
                    key={t.key}
                    className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs ${
                      isFive ? "border-amber-400/60 bg-amber-500/15 font-bold text-amber-200" : "border-slate-700/80 bg-[#090d16] text-slate-300"
                    }`}
                  >
                    <span>#{t.label}</span>
                    <span className={isFive ? "text-amber-300" : "text-slate-400"}>{t.count}명</span>
                    {isFive && (
                      <span className="ml-1 rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-950">
                        5인 대군기 활성
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap gap-2 border-t border-slate-800/80 pt-3 text-xs">
            <span className="rounded-md bg-slate-800/80 px-2.5 py-1 text-slate-300">
              공격 {analysis.roleCounts.Attack} · 방어 {analysis.roleCounts.Defense} · 지원 {analysis.roleCounts.Support}
            </span>
            <span className={`rounded-md px-2.5 py-1 ${analysis.hasTank ? "bg-emerald-500/15 text-emerald-300" : "bg-slate-800 text-slate-500"}`}>
              {analysis.hasTank ? "✓ 탱커 확보" : "탱커 없음"}
            </span>
            <span className={`rounded-md px-2.5 py-1 ${analysis.hasHealer ? "bg-emerald-500/15 text-emerald-300" : "bg-rose-500/15 text-rose-300"}`}>
              {analysis.hasHealer ? "✓ 치유/보호막 확보" : "! 유지력(힐) 부족"}
            </span>
            <span className={`rounded-md px-2.5 py-1 ${analysis.hasKnockback ? "bg-amber-500/15 text-amber-300" : "bg-slate-800 text-slate-500"}`}>
              {analysis.hasKnockback ? "✓ 보스 넉백 브레이크" : "넉백 없음"}
            </span>
          </div>

          {analysis.activeBanners.filter((b) => b.partyCountMin > 0).length > 0 && (
            <div className="space-y-1.5 border-t border-slate-800/80 pt-3">
              <div className="text-xs font-semibold text-slate-300">발동 가능한 조건부 대군기</div>
              <div className="flex flex-wrap gap-1.5">
                {analysis.activeBanners
                  .filter((b) => b.partyCountMin > 0)
                  .slice(0, 6)
                  .map((b) => (
                    <span key={b.id} className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-200">
                      {b.name} ({b.stats.map((s, i) => `${s} +${b.values[i]}%`).join(", ")})
                    </span>
                  ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-3 rounded-2xl border border-slate-800/80 bg-[#0f1624] p-4">
          <h2 className="text-sm font-bold text-amber-300">상태이상 & 유틸 연계 매트릭스</h2>
          <div className="grid grid-cols-2 gap-2">
            {analysis.statusMatrix.map((item) => {
              const active = item.providers.length > 0;
              return (
                <div
                  key={item.key}
                  className={`rounded-xl border px-3 py-2 text-xs ${
                    active ? item.color : "border-slate-800 bg-[#090d16]/50 text-slate-600"
                  }`}
                >
                  <div className="flex items-center justify-between font-semibold">
                    <span>{item.label}</span>
                    <span>{item.providers.length}명</span>
                  </div>
                  <div className="mt-1 truncate text-[11px] opacity-90">{active ? item.providers.join(", ") : "-"}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 하단: 장수 선택 풀 */}
      <div className="space-y-4 rounded-2xl border border-slate-800/80 bg-[#0f1624] p-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="장수 이름, 특성(패기/용맹), 상태이상(출조/넉백) 검색..."
            className="w-full rounded-xl border border-slate-700/80 bg-[#090d16] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
          />
          <select
            value={gradeFilter}
            onChange={(e) => setGradeFilter(e.target.value)}
            className="rounded-xl border border-slate-700/80 bg-[#090d16] px-3 py-2 text-xs text-slate-200 focus:border-amber-400 focus:outline-none"
          >
            <option value="ALL">등급: 전체</option>
            {filterOptions.grades.map((g) => (
              <option key={g} value={g}>
                {getGradeMeta(g).label}
              </option>
            ))}
          </select>
          <select
            value={tendencyFilter}
            onChange={(e) => setTendencyFilter(e.target.value)}
            className="rounded-xl border border-slate-700/80 bg-[#090d16] px-3 py-2 text-xs text-slate-200 focus:border-amber-400 focus:outline-none"
          >
            <option value="ALL">특성: 전체</option>
            {filterOptions.tendencies.map((t) => (
              <option key={t} value={t}>
                {tTendency(t)}
              </option>
            ))}
          </select>
        </div>

        <div className="grid max-h-[420px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {pool.map((unit) => {
            const picked = selectedIds.has(unit.id);
            const gm = getGradeMeta(unit.grade);
            const baseCost = getBaseCost(unit);
            const displayCost = unit.grade === "Legendary" && defaultFiveStar ? Math.max(1, baseCost - 1) : baseCost;

            return (
              <button
                key={unit.id}
                onClick={() => toggleUnit(unit)}
                className={`flex items-center gap-2 rounded-xl border p-2 text-left transition active:scale-[0.98] sm:gap-2.5 sm:p-2.5 ${
                  picked ? "border-amber-400 bg-amber-500/15" : "border-slate-800 bg-[#090d16] hover:border-slate-600"
                }`}
              >
                <SmallIcon icon={unit.icon} alt={unit.name} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <span className={`text-[10px] font-bold ${gm.text}`}>{gm.label}</span>
                    <span className="truncate text-xs font-bold text-slate-100">{unit.name}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    {tCamp(unit.camp)} · <span className="text-amber-300">기 {displayCost}</span>
                  </div>
                  <div className="mt-0.5 truncate text-[10px] text-slate-500">
                    {unit.tendency.map((t) => `#${tTendency(t)}`).join(" ")}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
