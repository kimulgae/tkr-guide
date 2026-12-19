"use client";

import { useEffect, useMemo, useState } from "react";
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

interface UnitAptitudePair {
  el1: string;
  cnt1: number;
  el2: string;
  cnt2: number;
}

interface ProfileStats {
  baseAtk: number;
  atkIncPct: number;
  atkAmpPct: number;
  atkFinalPct: number;
  atkSupPct: number;
  baseDef: number;
  defIncPct: number;
  defAmpPct: number;
  defSupPct: number;
  baseHp: number;
  hpIncPct: number;
  hpAmpPct: number;
  hpSupPct: number;
  aspdPct: number;
  critRatePct: number;
  critDmgPct: number;
  normalDmgPct: number;
  skDmgPct: number;
  skFinalPct: number;
  bossDmgPct: number;
  cdRedPct: number;
  ultDmgPct: number;
  arpenPct: number;
}

const DEFAULT_PROFILE: ProfileStats = {
  baseAtk: 0,
  atkIncPct: 0,
  atkAmpPct: 0,
  atkFinalPct: 0,
  atkSupPct: 0,
  baseDef: 0,
  defIncPct: 0,
  defAmpPct: 0,
  defSupPct: 0,
  baseHp: 0,
  hpIncPct: 0,
  hpAmpPct: 0,
  hpSupPct: 0,
  aspdPct: 0,
  critRatePct: 0,
  critDmgPct: 0,
  normalDmgPct: 0,
  skDmgPct: 0,
  skFinalPct: 0,
  bossDmgPct: 0,
  cdRedPct: 0,
  ultDmgPct: 0,
  arpenPct: 0,
};

const MAX_SLOTS = 7;
const UNIT_BASE = 1000 as const;
const PROFILE_STORAGE_KEY = "tkgo_profile_stats_v4";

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
  enemyGrowth: [
    { stageFrom: 1, c: 1.0088, defC: 1.002059 },
    { stageFrom: 1001, c: 1.0076, defC: 1.002059 },
    { stageFrom: 2001, c: 1.0088, defC: 1.002059 },
    { stageFrom: 3056, c: 1.0088, defC: 1.002018 },
  ],
  bossGrowth: [
    { stageFrom: 1, hpC: 1.0088 },
  ],
  overrides: {
    "43": { hpMul: 2.6389, atkMul: 0.4262, defMul: 1, isGate: true, memo: "턱-살짝" },
    "50": { hpMul: 2.9195, atkMul: 0.4426, defMul: 1, isGate: true, memo: "챕터 보스(맵 변경) - 턱-살짝" },
    "100": { hpMul: 3.0855, atkMul: 1.1245, defMul: 1, isGate: true, memo: "챕터 보스 - 강 벽 (전설 1개)" },
    "128": { hpMul: 3.6589, atkMul: 1.3075, defMul: 1, isGate: true, memo: "강 벽" },
    "150": { hpMul: 3.1193, atkMul: 0.7582, defMul: 1, isGate: true, memo: "챕터 보스 - 턱-강화" },
    "1074": { hpMul: 1, atkMul: 0.2917, defMul: 1, isGate: false, memo: "" },
    "1075": { hpMul: 2.7313, atkMul: 0.6642, defMul: 1, isGate: true, memo: "강 벽 (2026-11-18 체력 x1.07)" },
  },
  gateBosses: [
    { stage: 43, hpMul: 2.6389, atkMul: 0.4262, memo: "턱-살짝" },
    { stage: 50, hpMul: 2.9195, atkMul: 0.4426, memo: "챕터 보스(맵 변경) - 턱-살짝" },
    { stage: 100, hpMul: 3.0855, atkMul: 1.1245, memo: "챕터 보스 - 강 벽 (전설 1개)" },
    { stage: 128, hpMul: 3.6589, atkMul: 1.3075, memo: "강 벽" },
    { stage: 150, hpMul: 3.1193, atkMul: 0.7582, memo: "챕터 보스 - 턱-강화" },
    { stage: 1075, hpMul: 2.7313, atkMul: 0.6642, memo: "강 벽 (2026-11-18 체력 x1.07)" },
  ],
};

function evalScaleCurve(curve: ScaleCurve, tier: number): number {
  const n = Math.max(1, tier);
  return (curve.a + curve.b * (n - 1)) * Math.pow(Math.max(0.01, curve.c), n - 1);
}

function evalDefenseK(scale: BattleScaleEntry, tier: number): number {
  const n = Math.max(1, tier);
  if (scale.kc <= 0) return Math.max(1, scale.enemyKa);
  return Math.max(1, (scale.enemyKa + scale.kb * (n - 1)) * Math.pow(scale.kc, n - 1));
}

function extractSkillCoefPct(unit: Unit, star: number = 1): number {
  const lv = Math.max(0, star * 10);
  let totalPct = 0;

  for (const s of unit.activeSkills ?? []) {
    if (s.type !== "Attack") continue;
    if (s.trigger && s.trigger !== "SkillAnimation" && s.trigger !== "BasicAttack") continue;

    const statTypes = String(s.statType ?? "").split(",").map((x) => x.trim());
    const statVals = String(s.statValue ?? "").split(",").map((x) => x.trim());
    const lvlStats = String(s.levelStat ?? "").split(",").map((x) => x.trim());
    const lvlPts = (s.levelPoints ?? [])
      .map((x) => parseFloat(String(x)))
      .filter((x) => Number.isFinite(x));
    const lvlVals = s.levelValues ?? [];

    const vals: Record<string, number> = {};
    statTypes.forEach((st, i) => {
      if (i < statVals.length) {
        const num = parseFloat(statVals[i]);
        if (Number.isFinite(num)) vals[st] = num;
      }
    });

    let unlockedIdx = -1;
    lvlPts.forEach((pt, i) => {
      if (lv >= pt) unlockedIdx = i;
    });
    if (lvlPts.length > 0 && unlockedIdx === -1) continue;

    if (unlockedIdx >= 0 && unlockedIdx < lvlVals.length) {
      const parts = String(lvlVals[unlockedIdx]).split("|");
      lvlStats.forEach((lst, i) => {
        if (i < parts.length) {
          const num = parseFloat(parts[i]);
          if (Number.isFinite(num)) vals[lst] = num;
        }
      });
    }

    const dmgAtk = vals["DmgAtk"] ?? 0;
    if (dmgAtk <= 0) continue;

    let mult = 1;
    if ((vals["TickN"] ?? 0) > 1) mult *= vals["TickN"];
    if ((vals["VolCnt"] ?? 0) > 1) mult *= vals["VolCnt"];
    totalPct += dmgAtk * mult;
  }

  if (totalPct > 0) return Math.min(5000, totalPct);

  for (const d of unit.skillDescs ?? []) {
    const m = d.match(/(\d+(?:\.\d+)?)\s*%/);
    if (m) {
      const v = parseFloat(m[1]);
      if (v >= 80 && v <= 5000) return v;
    }
  }
  return 350;
}

// 브라우저 내 OCR용 Tesseract.js 동적 로더 (npm 설치 불필요)
interface TesseractWindow extends Window {
  Tesseract?: {
    recognize: (
      img: HTMLCanvasElement | File | string,
      lang: string
    ) => Promise<{ data: { text: string } }>;
  };
}

function loadTesseractFromCdn(): Promise<NonNullable<TesseractWindow["Tesseract"]>> {
  return new Promise((resolve, reject) => {
    const w = window as TesseractWindow;
    if (w.Tesseract) {
      resolve(w.Tesseract);
      return;
    }
    const existing = document.getElementById("tesseract-cdn-script");
    if (existing) {
      existing.addEventListener("load", () => {
        if (w.Tesseract) resolve(w.Tesseract);
        else reject(new Error("Tesseract 로드 실패"));
      });
      return;
    }
    const script = document.createElement("script");
    script.id = "tesseract-cdn-script";
    script.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
    script.async = true;
    script.onload = () => {
      if (w.Tesseract) resolve(w.Tesseract);
      else reject(new Error("Tesseract 초기화 실패"));
    };
    script.onerror = () => reject(new Error("OCR 스크립트 로드 실패"));
    document.head.appendChild(script);
  });
}

function preprocessImageForOcr(file: File): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = img.width < 900 ? 2 : 1;
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("Canvas 미지원"));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = imgData.data;
      // 어두운 배경 + 밝은 글씨 대비 강조(이진화 계열)
      for (let i = 0; i < d.length; i += 4) {
        const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        const v = gray > 145 ? 0 : 255;
        d[i] = v;
        d[i + 1] = v;
        d[i + 2] = v;
      }
      ctx.putImageData(imgData, 0, 0);
      URL.revokeObjectURL(url);
      resolve(canvas);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("이미지 읽기 실패"));
    };
    img.src = url;
  });
}

const OCR_STAT_RULES: Array<{ key: keyof ProfileStats; patterns: RegExp[] }> = [
  { key: "critRatePct", patterns: [/치명타\s*확률[^\d]*(\d+(?:\.\d+)?)/] },
  { key: "critDmgPct", patterns: [/치명타\s*피해[^\d]*(\d+(?:\.\d+)?)/] },
  { key: "aspdPct", patterns: [/공격\s*속도\s*증가[^\d]*(\d+(?:\.\d+)?)/, /공속[^\d]*(\d+(?:\.\d+)?)/] },
  { key: "normalDmgPct", patterns: [/일반\s*공격\s*피해\s*증가[^\d]*(\d+(?:\.\d+)?)/] },
  { key: "skFinalPct", patterns: [/스킬\s*피해\s*최종\s*증가[^\d]*(\d+(?:\.\d+)?)/] },
  { key: "skDmgPct", patterns: [/스킬\s*피해\s*증가[^\d]*(\d+(?:\.\d+)?)/] },
  { key: "bossDmgPct", patterns: [/적장\s*피해\s*증가[^\d]*(\d+(?:\.\d+)?)/] },
  { key: "cdRedPct", patterns: [/스킬\s*쿨타임\s*감소[^\d]*(\d+(?:\.\d+)?)/, /쿨타임\s*감소[^\d]*(\d+(?:\.\d+)?)/] },
  { key: "ultDmgPct", patterns: [/오의\s*피해[^\d]*(\d+(?:\.\d+)?)/] },
  { key: "arpenPct", patterns: [/방어력\s*관통[^\d]*(\d+(?:\.\d+)?)/] },
  { key: "baseHp", patterns: [/기본\s*체력[^\d]*(\d+(?:\.\d+)?)/] },
  { key: "hpIncPct", patterns: [/체력\s*증가[^\d]*(\d+(?:\.\d+)?)/] },
  { key: "hpAmpPct", patterns: [/체력\s*증폭[^\d]*(\d+(?:\.\d+)?)/] },
  { key: "hpSupPct", patterns: [/체력\s*지원[^\d]*(\d+(?:\.\d+)?)/] },
  { key: "baseDef", patterns: [/기본\s*방어력[^\d]*(\d+(?:\.\d+)?)/] },
  { key: "defIncPct", patterns: [/방어력\s*증가[^\d]*(\d+(?:\.\d+)?)/] },
  { key: "defAmpPct", patterns: [/방어력\s*증폭[^\d]*(\d+(?:\.\d+)?)/] },
  { key: "defSupPct", patterns: [/방어력\s*지원[^\d]*(\d+(?:\.\d+)?)/] },
  { key: "baseAtk", patterns: [/기본\s*공격력[^\d]*(\d+(?:\.\d+)?)/] },
  { key: "atkIncPct", patterns: [/공격력\s*증가[^\d]*(\d+(?:\.\d+)?)/] },
  { key: "atkAmpPct", patterns: [/공격력\s*증폭[^\d]*(\d+(?:\.\d+)?)/] },
  { key: "atkFinalPct", patterns: [/공격력\s*최종\s*증가[^\d]*(\d+(?:\.\d+)?)/] },
  { key: "atkSupPct", patterns: [/공격력\s*지원[^\d]*(\d+(?:\.\d+)?)/] },
];

function parseProfileFromOcrText(rawText: string): Partial<ProfileStats> {
  const found: Partial<ProfileStats> = {};
  const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    for (const rule of OCR_STAT_RULES) {
      if (found[rule.key] !== undefined) continue;
      for (const rx of rule.patterns) {
        const m = line.match(rx);
        if (m) {
          const num = parseFloat(m[1]);
          if (Number.isFinite(num)) {
            found[rule.key] = num;
            break;
          }
        }
      }
    }
  }
  return found;
}

function SmallIcon({ icon, alt }: { icon: string; alt: string }) {
  const [err, setErr] = useState(false);
  if (!icon || err) {
    return (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-xs font-bold text-slate-400">
        {alt.slice(0, 2)}
      </div>
    );
  }
  return (
    <img
      src={`/icons/${icon}.png`}
      alt={alt}
      onError={() => setErr(true)}
      className="h-10 w-10 shrink-0 rounded-xl border border-slate-700 bg-slate-900 object-cover"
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

  // === 1. 덱 & 장수별 복합 자질 상태 ===
  const [slots, setSlots] = useState<(DeckSlot | null)[]>(Array(MAX_SLOTS).fill(null));
  const [unitAptitudes, setUnitAptitudes] = useState<Record<string, UnitAptitudePair>>({});
  const [maxCost, setMaxCost] = useState<number>(39);
  const [defaultFiveStar, setDefaultFiveStar] = useState<boolean>(false);
  const [query, setQuery] = useState("");
  const [tendencyFilter, setTendencyFilter] = useState("ALL");
  const [gradeFilter, setGradeFilter] = useState("ALL");

  // === 2. 프로필 능력치 + 스샷 자동 인식 상태 ===
  const [profile, setProfile] = useState<ProfileStats>(DEFAULT_PROFILE);
  const [profileOpen, setProfileOpen] = useState<boolean>(true);
  const [ocrStatus, setOcrStatus] = useState<string>("");
  const [ocrBusy, setOcrBusy] = useState<boolean>(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(PROFILE_STORAGE_KEY);
      if (saved) setProfile({ ...DEFAULT_PROFILE, ...JSON.parse(saved) });
    } catch {}
  }, []);

  const updateProfile = <K extends keyof ProfileStats>(key: K, val: number) => {
    setProfile((prev) => {
      const next = { ...prev, [key]: val };
      try {
        localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleProfileScreenshots = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setOcrBusy(true);
    setOcrStatus(`OCR 엔진 준비 중... (총 ${files.length}장)`);
    try {
      const tesseract = await loadTesseractFromCdn();
      const merged: Partial<ProfileStats> = {};
      for (let i = 0; i < files.length; i++) {
        setOcrStatus(`스샷 ${i + 1} / ${files.length} 능력치 인식 중...`);
        const canvas = await preprocessImageForOcr(files[i]);
        const { data } = await tesseract.recognize(canvas, "kor+eng");
        const parsed = parseProfileFromOcrText(data.text || "");
        Object.assign(merged, parsed);
      }
      const matchedCount = Object.keys(merged).length;
      if (matchedCount > 0) {
        setProfile((prev) => {
          const next = { ...prev, ...merged };
          try {
            localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(next));
          } catch {}
          return next;
        });
        setOcrStatus(`완료: ${matchedCount}개 능력치 자동 입력됨 (아래에서 바로 수정 가능)`);
      } else {
        setOcrStatus("인식된 능력치가 없습니다. 프로필 능력치 글씨가 선명한 스샷을 올려주세요.");
      }
    } catch (err) {
      setOcrStatus(`스샷 인식 오류: ${err instanceof Error ? err.message : "알 수 없는 오류"}`);
    } finally {
      setOcrBusy(false);
    }
  };

  // === 3. 대장군 / 대군기 ===
  const [ggLevel, setGgLevel] = useState<number>(0);
  const [selectedBannerIds, setSelectedBannerIds] = useState<string[]>([
    banners[0]?.id ?? "",
    banners[1]?.id ?? "",
  ]);

  // === 4. 4모드 클리어 판정 ===
  const [mode, setMode] = useState<BattleModeKey>("stage");
  const [stageNum, setStageNum] = useState<number>(100);
  const [clashTier, setClashTier] = useState<number>(1);
  const [clashWave, setClashWave] = useState<number>(10);
  const [trialFloor, setTrialFloor] = useState<number>(1);
  const [overlordTier, setOverlordTier] = useState<number>(1);
  const [timeLimitSec, setTimeLimitSec] = useState<number>(30);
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

  const stageLogCurves = useMemo(() => {
    const maxSt = activeStageData.maxStage || 5000;
    const rawEg =
      activeStageData.enemyGrowth && activeStageData.enemyGrowth.length > 0
        ? activeStageData.enemyGrowth
        : FALLBACK_STAGE_DATA.enemyGrowth!;
    const eg = [...rawEg].sort((a, b) => a.stageFrom - b.stageFrom);
    const hpArr = new Float64Array(maxSt + 1);
    const defArr = new Float64Array(maxSt + 1);
    let idx = 0;
    let curC = eg.length ? eg[0].c : 1.0088;
    let curDefC = eg.length ? eg[0].defC : 1.002059;
    hpArr[1] = 0;
    defArr[1] = 0;
    for (let s = 2; s <= maxSt; s++) {
      while (idx + 1 < eg.length && eg[idx + 1].stageFrom <= s) {
        idx++;
        curC = eg[idx].c;
        curDefC = eg[idx].defC;
      }
      hpArr[s] = hpArr[s - 1] + Math.log(Math.max(0.01, curC));
      defArr[s] = defArr[s - 1] + Math.log(Math.max(0.01, curDefC));
    }
    return { hpArr, defArr };
  }, [activeStageData]);

  const allySurvival = useMemo(() => {
    const totalHp =
      profile.baseHp *
      (1 + profile.hpIncPct / 100) *
      (1 + profile.hpAmpPct / 100) *
      (1 + profile.hpSupPct / 100);
    const totalDef =
      profile.baseDef *
      (1 + profile.defIncPct / 100) *
      (1 + profile.defAmpPct / 100) *
      (1 + profile.defSupPct / 100);
    return { totalHp, totalDef };
  }, [profile]);

  const getUnitAptAtkPct = (unitId: string): number => {
    const pair = unitAptitudes[unitId];
    if (!pair) return 0;
    let pct = 0;
    [
      { el: pair.el1, cnt: pair.cnt1 },
      { el: pair.el2, cnt: pair.cnt2 },
    ].forEach(({ el, cnt }) => {
      if (!el || cnt < 2) return;
      const obj = aptitudeSets.find((a) => a.element === el);
      if (obj && obj.stat.toLowerCase().includes("atk")) {
        pct += Number(obj.bonus[String(cnt)] ?? 0);
      }
    });
    return pct;
  };

  const dpsMetrics = useMemo(() => {
    const critRate = Math.min(1, Math.max(0, profile.critRatePct / 100));
    const critMult = 1 + critRate * Math.max(0, profile.critDmgPct / 100);
    // 기본 평타 주기 1.8초 (초당 약 0.556타) × 공속 증가 × 일반 공격 피증
    const normalMult = (1 / 1.8) * (1 + profile.aspdPct / 100) * (1 + profile.normalDmgPct / 100);
    const skillMult = (1 + profile.skDmgPct / 100) * (1 + profile.skFinalPct / 100);
    const ultMult = 1 + profile.ultDmgPct / 100;
    const bossMult = 1 + profile.bossDmgPct / 100;
    const cdRed = Math.min(70, Math.max(0, profile.cdRedPct));

    let bannerAtkPct = 0;
    const slotCount = currentGg?.bannerSlotCount ?? 0;
    for (let i = 0; i < slotCount; i++) {
      const b = banners.find((x) => x.id === selectedBannerIds[i]);
      if (!b) continue;
      b.stats.forEach((st, idx) => {
        if (st.toLowerCase().includes("atk")) bannerAtkPct += b.values[idx] ?? 0;
      });
    }
    const bannerMul = 1 + bannerAtkPct / 100;

    // 계정 프로필 공격력 배율 (증가 × 증폭 × 최종) × 실전 딜타임 보정(0.70: 이동/피격 경직)
    // 공격력 지원(atkSupPct)은 지원형 장수에만 적용
    const baseProfileAtkMult =
      (1 + Math.max(0, profile.atkIncPct) / 100) *
      (1 + Math.max(0, profile.atkAmpPct) / 100) *
      (1 + Math.max(0, profile.atkFinalPct) / 100);
    const supportMul = 1 + Math.max(0, profile.atkSupPct) / 100;
    const combatUptime = 0.7;
    const globalScale = 5200;

    let normalDpsSum = 0;
    let skillDpsSum = 0;
    let totalDps = 0;
    let maxUnitAtk = 0;

    slots.forEach((s) => {
      if (!s) return;
      const unitAtk = parseAlphaNumber(s.dpsStr, UNIT_BASE);
      if (unitAtk <= 0) return;
      if (unitAtk > maxUnitAtk) maxUnitAtk = unitAtk;

      const aptBonusMul = 1 + getUnitAptAtkPct(s.unit.id) / 100;
      const roleAtkMul = s.unit.role === "Support" ? supportMul : 1;
      const effUnitAtk = unitAtk * baseProfileAtkMult * roleAtkMul * aptBonusMul * bannerMul * combatUptime * globalScale;

      const uNormalDps = effUnitAtk * normalMult * critMult * bossMult;
      const coefPct = extractSkillCoefPct(s.unit, s.star);
      const baseCd = Math.max(2, s.unit.cooltime || 7);
      // 실제 쿨타임 + 시전 선후딜 1.5초, 일반 스킬에는 오의 피증 미적용
      const effCd = Math.max(1.5, baseCd * (1 - cdRed / 100) + 1.5);
      const uActiveSkillDps = ((effUnitAtk * (coefPct / 100) * skillMult) / effCd) * critMult * bossMult;
      // 오의는 별도 게이지 발동(약 30초당 1회, 계수 150% 기준 소량 반영)
      const uUltDps = ((effUnitAtk * 1.5 * ultMult) / 30) * critMult * bossMult;
      const uSkillDps = uActiveSkillDps + uUltDps;

      normalDpsSum += uNormalDps;
      skillDpsSum += uSkillDps;
      totalDps += uNormalDps + uSkillDps;
    });

    return { normalDpsSum, skillDpsSum, totalDps, bannerAtkPct, maxUnitAtk };
  }, [slots, profile, unitAptitudes, aptitudeSets, currentGg, banners, selectedBannerIds]);

  const clearSim = useMemo(() => {
    const sc = scales[mode];
    let hp = 0;
    let bossAtk = 0;
    let enemyDef = 0;
    let defK = 1000;
    let label = "";
    let isGateBoss = false;
    let memo = "";
    let clashWaveBreakdown: Array<{ wave: number; cumHp: number; cleared: boolean }> = [];

    const clampedArpen = Math.min(100, Math.max(0, profile.arpenPct));
    const recvMult = Math.max(0.05, 1 - Math.min(95, recvRedPct) / 100);

    if (mode === "stage") {
      const maxSt = activeStageData.maxStage || 5000;
      const st = Math.max(1, Math.min(maxSt, stageNum));
      const ov = activeStageData.overrides[String(st)];
      const hpMul = ov?.hpMul || 1;
      const atkMul = ov?.atkMul || 1;
      const defMul = ov?.defMul || 1;

      const expHp = Math.exp(Math.min(300, stageLogCurves.hpArr[st]));
      const expDef = Math.exp(Math.min(300, stageLogCurves.defArr[st]));
      hp = (sc.hp.a + sc.hp.b * (st - 1)) * expHp * hpMul * 5000;
      bossAtk = (sc.atk.a + sc.atk.b * (st - 1)) * expHp * atkMul;
      enemyDef = (sc.def.a + sc.def.b * (st - 1)) * expDef * defMul * 8;
      defK = evalDefenseK(sc, st);
      isGateBoss = !!ov?.isGate;
      memo = ov?.memo ? `${ov.memo} (HP ×${hpMul} / ATK ×${atkMul})` : (isGateBoss ? `벽 보스 (HP ×${hpMul})` : "");
      label = `${st}스테이지${isGateBoss ? ` (×${hpMul})` : ""}`;
    } else if (mode === "skirmish") {
      const unitBaseHp = evalScaleCurve(sc.hp, clashTier);
      bossAtk = evalScaleCurve(sc.atk, clashTier);
      enemyDef = evalScaleCurve(sc.def, clashTier);
      defK = evalDefenseK(sc, clashTier);

      const effDefTmp = Math.max(0, enemyDef * (1 - clampedArpen / 100));
      // 격전 웨이브는 50마리 동시 광역 타격(평균 2.1배 광역 효율) 및 Clash 쫄몹 평균 체력 계수(0.45) 반영
      const dmgInWinTmp = dpsMetrics.totalDps * 2.1 * (defK / (defK + effDefTmp)) * recvMult * Math.max(1, timeLimitSec);

      let cumHp = 0;
      clashWaveBreakdown = activeClashWaves.map((w) => {
        cumHp += unitBaseHp * 0.45 * w.statMul * w.totalMonsters;
        return { wave: w.wave, cumHp, cleared: dmgInWinTmp >= cumHp };
      });
      const targetW = clashWaveBreakdown.find((x) => x.wave === clashWave) ?? clashWaveBreakdown[clashWaveBreakdown.length - 1];
      hp = targetW?.cumHp ?? unitBaseHp * 50;
      const clearedCount = clashWaveBreakdown.filter((x) => x.cleared).length;
      label = `격전 ${clashTier}단계 · 1~${clashWave}웨이브`;
      memo = `제한시간 내 ${clearedCount} / ${activeClashWaves.length} 웨이브 돌파 가능`;
    } else if (mode === "trial") {
      hp = evalScaleCurve(sc.hp, trialFloor);
      bossAtk = evalScaleCurve(sc.atk, trialFloor);
      enemyDef = evalScaleCurve(sc.def, trialFloor);
      defK = evalDefenseK(sc, trialFloor);
      label = `시련 ${trialFloor}단계`;
    } else {
      hp = evalScaleCurve(sc.hp, overlordTier);
      bossAtk = evalScaleCurve(sc.atk, overlordTier);
      enemyDef = evalScaleCurve(sc.def, overlordTier);
      defK = evalDefenseK(sc, overlordTier);
      label = `패왕결전 ${overlordTier}단계`;
    }

    const effDef = Math.max(0, enemyDef * (1 - clampedArpen / 100));
    const rawDefRatio = defK / (defK + effDef);
    const effectiveDefRatio = mode === "overlord" ? Math.max(0.8, rawDefRatio) : rawDefRatio;
    const modeDpsMult = mode === "skirmish" ? 2.1 : 1;
    const defMitigationMult = effectiveDefRatio * recvMult * modeDpsMult;

    const allyDefRed = Math.min(0.7, allySurvival.totalDef / (allySurvival.totalDef + Math.max(1, sc.allyKa || 100)));
    const takenPerHit = bossAtk * (1 - allyDefRed);
    const healProviderCount = analysis.statusMatrix.find((x) => x.key === "heal")?.providers.length ?? 0;
    const unitGrowthRatio = profile.baseAtk > 0 ? Math.max(15, dpsMetrics.maxUnitAtk / profile.baseAtk) : 15;
    const partyEffectiveHp = allySurvival.totalHp * unitGrowthRatio * (1 + healProviderCount * 0.3);
    const surviveHits = takenPerHit > 0 ? partyEffectiveHp / takenPerHit : 999;
    const canSurvive = surviveHits >= 6;

    const res = simulateClear(
      { mode, id: label, label, hp, def: enemyDef, recvRedPct, timeLimitSec, isGateBoss },
      dpsMetrics.totalDps,
      defMitigationMult
    );

    if (mode === "overlord") {
      const hitPhases = activeHegemonPhases.filter((p) => res.hpRatioPct >= p.hpPercent).length;
      memo = `${overlordTier}단계 도달 페이즈: ${hitPhases} / ${activeHegemonPhases.length} (${Math.min(100, res.hpRatioPct).toFixed(1)}%)`;
    }

    const clearWithinLimit =
      res.estimatedClearSec !== null &&
      Number.isFinite(res.estimatedClearSec) &&
      res.estimatedClearSec <= timeLimitSec;

    return { ...res, label, hp, bossAtk, canSurvive, clearWithinLimit, memo, isGateBoss, clashWaveBreakdown };
  }, [
    mode, scales, stageNum, clashTier, clashWave, trialFloor, overlordTier,
    timeLimitSec, profile.arpenPct, recvRedPct, activeStageData, activeClashWaves,
    activeHegemonPhases, stageLogCurves, dpsMetrics.totalDps, dpsMetrics.maxUnitAtk, profile.baseAtk, allySurvival, analysis.statusMatrix,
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
    const startStar = unit.grade === "Legendary" && defaultFiveStar ? 5 : 1;
    next[emptyIdx] = { unit, isFiveStar: startStar >= 5, star: startStar, dpsStr: "100A" };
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

  const updateUnitApt = (unitId: string, patch: Partial<UnitAptitudePair>) => {
    setUnitAptitudes((prev) => ({
      ...prev,
      [unitId]: {
        el1: prev[unitId]?.el1 ?? "",
        cnt1: prev[unitId]?.cnt1 ?? 0,
        el2: prev[unitId]?.el2 ?? "",
        cnt2: prev[unitId]?.cnt2 ?? 0,
        ...patch,
      },
    }));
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
    <div className="space-y-6 text-sm">
      {/* 상단 헤더 (1A=10,000 삭제됨) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-100">
            덱 & 4모드 클리어 시뮬레이터
          </h1>
          <p className="text-sm text-slate-400">
            프로필 스샷 자동입력 · 장수별 복합 자질(예: 화염2+금속3) · 스테이지 번호 자동 판정
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={toggleAllLegendaryFiveStar}
            className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              defaultFiveStar ? "border-amber-400 bg-amber-500/20 text-amber-200" : "border-slate-700/80 bg-[#0f1624] text-slate-300"
            }`}
          >
            ★ 전설 5성 ({defaultFiveStar ? "ON" : "OFF"})
          </button>

          <div className="flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#0f1624] px-3 py-1.5 text-xs">
            <span className="text-slate-400">기 상한</span>
            <input
              type="number"
              min={10}
              max={80}
              value={maxCost}
              onChange={(e) => setMaxCost(Number(e.target.value) || 39)}
              className="w-12 rounded bg-[#090d16] px-1.5 py-0.5 text-center font-bold text-amber-300 focus:outline-none"
            />
          </div>

          <button
            onClick={clearDeck}
            className="rounded-xl border border-slate-700/80 bg-[#0f1624] px-3 py-2 text-xs text-slate-300 hover:text-white"
          >
            비우기
          </button>
        </div>
      </div>

      {/* 1. 7인 덱 슬롯 */}
      <div className="space-y-4 rounded-2xl border border-slate-800/80 bg-[#0f1624] p-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold text-slate-200">
              편성 기(Cost) · {slots.filter(Boolean).length} / {MAX_SLOTS}명
            </span>
            <span className={`font-bold ${analysis.isOverCost ? "text-rose-400" : "text-amber-300"}`}>
              {analysis.totalCost} / {maxCost}
              {analysis.isOverCost && " (초과)"}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div className={`h-full transition-all ${analysis.isOverCost ? "bg-rose-500" : "bg-amber-400"}`} style={{ width: `${costRatio}%` }} />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          {slots.map((slot, idx) => {
            if (!slot) {
              return (
                <div
                  key={idx}
                  className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-slate-700/80 bg-[#090d16]/60 text-sm text-slate-500"
                >
                  슬롯 {idx + 1}
                </div>
              );
            }
            const { unit, isFiveStar, star, dpsStr } = slot;
            const gm = getGradeMeta(unit.grade);
            const effCost = getEffectiveCost(unit, isFiveStar || star >= 5);
            const apt = unitAptitudes[unit.id] ?? { el1: "", cnt1: 0, el2: "", cnt2: 0 };

            return (
              <div key={unit.id} className={`flex flex-col justify-between gap-2 rounded-xl border bg-[#090d16] p-2.5 ${gm.border}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    <SmallIcon icon={unit.icon} alt={unit.name} />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-white">{unit.name}</div>
                      <div className="text-xs font-semibold text-amber-300">기 {effCost}</div>
                    </div>
                  </div>
                  <button
                    onClick={() => removeSlot(idx)}
                    className="rounded bg-slate-800 px-2 py-1 text-xs text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                  >
                    ✕
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={star}
                    onChange={(e) => updateSlotStar(idx, Number(e.target.value) || 0)}
                    className="w-12 rounded-lg border border-slate-700 bg-slate-900 px-1.5 py-1 text-center text-sm font-bold text-amber-300"
                  />
                  <span className="text-xs text-slate-400 shrink-0">성</span>
                  <input
                    type="text"
                    value={dpsStr}
                    onChange={(e) => updateSlotDps(idx, e.target.value)}
                    placeholder="863.9a"
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-right font-mono text-sm font-bold text-white"
                  />
                </div>

                <div className="space-y-1 border-t border-slate-800 pt-1.5">
                  <div className="flex gap-1">
                    <select
                      value={apt.el1}
                      onChange={(e) => updateUnitApt(unit.id, { el1: e.target.value })}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-xs text-slate-200"
                    >
                      <option value="">자질1</option>
                      {aptitudeSets.map((a) => (
                        <option key={a.id} value={a.element}>{a.name.replace(" 속성", "")}</option>
                      ))}
                    </select>
                    <select
                      value={apt.cnt1}
                      onChange={(e) => updateUnitApt(unit.id, { cnt1: Number(e.target.value) || 0 })}
                      className="w-14 shrink-0 rounded border border-slate-700 bg-slate-900 px-1 py-1 text-xs text-amber-300"
                    >
                      <option value={0}>0</option>
                      <option value={2}>2셋</option>
                      <option value={3}>3셋</option>
                      <option value={4}>4셋</option>
                      <option value={5}>5셋</option>
                    </select>
                  </div>
                  <div className="flex gap-1">
                    <select
                      value={apt.el2}
                      onChange={(e) => updateUnitApt(unit.id, { el2: e.target.value })}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-xs text-slate-200"
                    >
                      <option value="">자질2</option>
                      {aptitudeSets.map((a) => (
                        <option key={a.id} value={a.element}>{a.name.replace(" 속성", "")}</option>
                      ))}
                    </select>
                    <select
                      value={apt.cnt2}
                      onChange={(e) => updateUnitApt(unit.id, { cnt2: Number(e.target.value) || 0 })}
                      className="w-14 shrink-0 rounded border border-slate-700 bg-slate-900 px-1 py-1 text-xs text-amber-300"
                    >
                      <option value={0}>0</option>
                      <option value={2}>2셋</option>
                      <option value={3}>3셋</option>
                    </select>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. 장수 선택 목록 (덱칸과 능력치칸 사이 배치) */}
      <div className="space-y-3 rounded-2xl border border-slate-800/80 bg-[#0f1624] p-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="장수 이름, 특성(패기/용맹), 상태이상(출조/넉백) 검색..."
            className="w-full rounded-xl border border-slate-700/80 bg-[#090d16] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
          />
          <select value={gradeFilter} onChange={(e) => setGradeFilter(e.target.value)} className="rounded-xl border border-slate-700/80 bg-[#090d16] px-3 py-2 text-xs text-slate-200">
            <option value="ALL">등급: 전체</option>
            {filterOptions.grades.map((g) => (<option key={g} value={g}>{getGradeMeta(g).label}</option>))}
          </select>
          <select value={tendencyFilter} onChange={(e) => setTendencyFilter(e.target.value)} className="rounded-xl border border-slate-700/80 bg-[#090d16] px-3 py-2 text-xs text-slate-200">
            <option value="ALL">특성: 전체</option>
            {filterOptions.tendencies.map((t) => (<option key={t} value={t}>{tTendency(t)}</option>))}
          </select>
        </div>

        <div className="grid max-h-[300px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {pool.map((unit) => {
            const picked = selectedIds.has(unit.id);
            const gm = getGradeMeta(unit.grade);
            const baseCost = getBaseCost(unit);
            const displayCost = unit.grade === "Legendary" && defaultFiveStar ? Math.max(1, baseCost - 1) : baseCost;

            return (
              <button
                key={unit.id}
                onClick={() => toggleUnit(unit)}
                className={`flex items-center gap-2 rounded-xl border p-2 text-left transition ${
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
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. 프로필 능력치(스샷 자동입력) & 4모드 클리어 판정 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* 좌: 프로필 능력치 + 스샷 자동입력 */}
        <div className="space-y-4 rounded-2xl border border-slate-800/80 bg-[#0f1624] p-4 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-amber-300">프로필 능력치 & 대군기 (자동 저장)</h2>
            <button
              onClick={() => setProfileOpen((v) => !v)}
              className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200"
            >
              {profileOpen ? "접기" : "펼치기"}
            </button>
          </div>

          {/* 프로필 스샷 업로드 → 자동 OCR 입력 */}
          <label className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-amber-500/50 bg-amber-500/5 p-3 text-center transition hover:bg-amber-500/10">
            <span className="text-sm font-bold text-amber-300">
              {ocrBusy ? "스샷 인식 중..." : "프로필 능력치 스샷 올리기 (여러 장 선택 가능)"}
            </span>
            <span className="text-xs text-slate-400">
              스샷을 넣으면 능력치가 자동 입력되며, 아래 칸에서 바로 수정할 수 있습니다.
            </span>
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={ocrBusy}
              onChange={(e) => handleProfileScreenshots(e.target.files)}
              className="hidden"
            />
          </label>
          {ocrStatus && (
            <div className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-emerald-300">
              {ocrStatus}
            </div>
          )}

          {profileOpen && (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {[
                { k: "atkIncPct", label: "공격력 증가 (%)" },
                { k: "atkAmpPct", label: "공격력 증폭 (%)" },
                { k: "atkFinalPct", label: "공격력 최종 증가 (%)" },
                { k: "atkSupPct", label: "공격력 지원 (%)" },
                { k: "critRatePct", label: "치명타 확률 (%)" },
                { k: "critDmgPct", label: "치명타 피해 (%)" },
                { k: "aspdPct", label: "공격속도 증가 (%)" },
                { k: "normalDmgPct", label: "일반 공격 피증 (%)" },
                { k: "skDmgPct", label: "스킬 피해 증가 (%)" },
                { k: "skFinalPct", label: "스킬 최종 증가 (%)" },
                { k: "bossDmgPct", label: "적장 피해 증가 (%)" },
                { k: "cdRedPct", label: "스킬 쿨타임 감소 (%)" },
                { k: "ultDmgPct", label: "오의 피해 증가 (%)" },
                { k: "arpenPct", label: "방어력 관통 (%)" },
                { k: "baseHp", label: "기본 체력" },
                { k: "hpIncPct", label: "체력 증가 (%)" },
              ].map((item) => (
                <label key={item.k} className="flex flex-col gap-1">
                  <span className="text-xs text-slate-300">{item.label}</span>
                  <input
                    type="number"
                    step="0.1"
                    value={profile[item.k as keyof ProfileStats]}
                    onChange={(e) => updateProfile(item.k as keyof ProfileStats, Number(e.target.value) || 0)}
                    className="rounded-xl border border-slate-700 bg-[#090d16] px-3 py-2 text-sm font-bold text-white focus:border-amber-400 focus:outline-none"
                  />
                </label>
              ))}
            </div>
          )}

          {/* 대장군 & 대군기 */}
          <div className="grid grid-cols-1 gap-2.5 border-t border-slate-800 pt-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-300">대장군 레벨</span>
              <select
                value={ggLevel}
                onChange={(e) => setGgLevel(Number(e.target.value) || 0)}
                className="rounded-xl border border-slate-700 bg-[#090d16] px-2.5 py-2 text-sm text-white"
              >
                {ggLevels.map((g) => (
                  <option key={g.level} value={g.level}>
                    Lv.{g.level} (군기 {g.bannerSlotCount}개)
                  </option>
                ))}
              </select>
            </label>
            {Array.from({ length: currentGg?.bannerSlotCount ?? 0 }).map((_, i) => (
              <label key={i} className="flex flex-col gap-1">
                <span className="text-xs text-slate-300">대군기 #{i + 1}</span>
                <select
                  value={selectedBannerIds[i] ?? ""}
                  onChange={(e) => {
                    const next = [...selectedBannerIds];
                    next[i] = e.target.value;
                    setSelectedBannerIds(next);
                  }}
                  className="rounded-xl border border-slate-700 bg-[#090d16] px-2.5 py-2 text-sm text-white"
                >
                  <option value="">미장착</option>
                  {banners.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-slate-800 bg-[#090d16] p-2.5">
              <div className="text-xs text-slate-400">평타 합산 DPS</div>
              <div className="text-base font-bold text-sky-400">{formatAlphaNumber(dpsMetrics.normalDpsSum, UNIT_BASE)}</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#090d16] p-2.5">
              <div className="text-xs text-slate-400">스킬/오의 DPS</div>
              <div className="text-base font-bold text-emerald-400">{formatAlphaNumber(dpsMetrics.skillDpsSum, UNIT_BASE)}</div>
            </div>
            <div className="rounded-xl border border-amber-500/40 bg-[#090d16] p-2.5">
              <div className="text-xs text-amber-300">7인 총 DPS</div>
              <div className="text-base font-extrabold text-amber-400">{formatAlphaNumber(dpsMetrics.totalDps, UNIT_BASE)}</div>
            </div>
          </div>
        </div>

        {/* 우: 4모드 자동 클리어 판정 */}
        <div className="space-y-4 rounded-2xl border border-slate-800/80 bg-[#0f1624] p-4 lg:col-span-6">
          <div className="grid grid-cols-4 gap-1 rounded-xl border border-slate-800 bg-[#090d16] p-1 text-sm font-semibold">
            {MODE_LABELS.map((m) => (
              <button
                key={m.key}
                onClick={() => {
                  setMode(m.key);
                  if (m.key === "stage") setTimeLimitSec(30);
                  else setTimeLimitSec(60);
                }}
                className={`rounded-lg py-2 transition ${mode === m.key ? "bg-amber-400 text-slate-950 font-bold" : "text-slate-400 hover:text-white"}`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {mode === "stage" && (
            <div className="space-y-2.5">
              <div className="flex items-end gap-2">
                <label className="flex-1">
                  <span className="text-xs text-slate-300">스테이지 번호 (1 ~ {activeStageData.maxStage})</span>
                  <input
                    type="number"
                    min={1}
                    max={activeStageData.maxStage}
                    value={stageNum}
                    onChange={(e) => setStageNum(Math.max(1, Number(e.target.value) || 1))}
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-[#090d16] px-3 py-2 text-base font-bold text-white"
                  />
                </label>
                {[-100, -10, 10, 100].map((d) => (
                  <button
                    key={d}
                    onClick={() => setStageNum((prev) => Math.max(1, Math.min(activeStageData.maxStage, prev + d)))}
                    className="rounded-xl border border-slate-700 bg-slate-800 px-2.5 py-2 text-xs font-bold hover:bg-slate-700"
                  >
                    {d > 0 ? `+${d}` : d}
                  </button>
                ))}
              </div>

              <select
                value=""
                onChange={(e) => e.target.value && setStageNum(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-[#090d16] px-3 py-2 text-sm text-amber-300"
              >
                <option value="">-- 톱니 벽 보스 바로가기 ({activeStageData.gateBosses.length}개) --</option>
                {activeStageData.gateBosses.slice(0, 200).map((g) => (
                  <option key={g.stage} value={g.stage}>
                    {g.stage}스테이지 [HP ×{g.hpMul}] {g.memo}
                  </option>
                ))}
              </select>
            </div>
          )}

          {mode === "skirmish" && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <label>
                  <span className="text-xs text-slate-300">격전 단계 (1~50단계)</span>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={clashTier}
                    onChange={(e) => setClashTier(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-[#090d16] px-3 py-2 text-base font-bold text-white"
                  />
                </label>
                <label>
                  <span className="text-xs text-slate-300">목표 웨이브</span>
                  <select
                    value={clashWave}
                    onChange={(e) => setClashWave(Number(e.target.value) || 10)}
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-[#090d16] px-2.5 py-2 text-sm text-white"
                  >
                    {activeClashWaves.map((w) => (
                      <option key={w.wave} value={w.wave}>{w.wave}웨이브까지 (×{w.statMul})</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {clearSim.clashWaveBreakdown.map((wb) => (
                  <button
                    key={wb.wave}
                    onClick={() => setClashWave(wb.wave)}
                    className={`rounded-lg border py-1.5 text-xs font-bold ${
                      wb.cleared ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-300" : "border-slate-800 bg-[#090d16] text-slate-500"
                    } ${wb.wave === clashWave ? "ring-1 ring-amber-400" : ""}`}
                  >
                    {wb.wave}W
                  </button>
                ))}
              </div>
            </div>
          )}

          {mode === "trial" && (
            <label className="block">
              <span className="text-xs text-slate-300">시련 단계 (1 ~ {activeTrialStages.length}단계)</span>
              <select
                value={trialFloor}
                onChange={(e) => setTrialFloor(Number(e.target.value) || 1)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#090d16] px-3 py-2 text-sm text-white"
              >
                {activeTrialStages.map((t) => (
                  <option key={t.floor} value={t.floor}>시련 {t.floor}단계</option>
                ))}
              </select>
            </label>
          )}

          {mode === "overlord" && (
            <div className="space-y-2.5">
              <label className="block">
                <span className="text-xs text-slate-300">패왕결전 단계 (1~50단계)</span>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={overlordTier}
                  onChange={(e) => setOverlordTier(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-[#090d16] px-3 py-2 text-base font-bold text-white"
                />
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {activeHegemonPhases.map((p) => {
                  const hit = clearSim.hpRatioPct >= p.hpPercent;
                  return (
                    <div
                      key={p.phase}
                      className={`rounded-lg border py-1.5 text-center text-xs font-bold ${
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

          <div className="grid grid-cols-2 gap-2.5">
            <label>
              <span className="text-xs text-slate-300">제한시간 (초 · 스테이지 기본 30초)</span>
              <input type="number" value={timeLimitSec} onChange={(e) => setTimeLimitSec(Number(e.target.value) || 30)} className="mt-1 w-full rounded-xl border border-slate-700 bg-[#090d16] px-3 py-1.5 text-sm font-bold text-white" />
            </label>
            <label>
              <span className="text-xs text-slate-300">적 받피감 (%)</span>
              <input type="number" value={recvRedPct} onChange={(e) => setRecvRedPct(Number(e.target.value) || 0)} className="mt-1 w-full rounded-xl border border-slate-700 bg-[#090d16] px-3 py-1.5 text-sm font-bold text-white" />
            </label>
          </div>

          {/* 딜 + 생존 동시 클리어 판정 박스 */}
          <div className="space-y-3 rounded-xl border border-slate-800 bg-[#090d16] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs text-slate-400">{clearSim.label}</div>
                <div className={`text-2xl font-extrabold ${clearSim.canClear && clearSim.canSurvive ? "text-emerald-400" : "text-rose-400"}`}>
                  {clearSim.canClear && clearSim.canSurvive
                    ? "클리어 가능"
                    : !clearSim.canClear
                    ? "화력(DPS) 부족"
                    : "생존력 부족 (보스 공 높음)"}
                </div>
              </div>
              <div className="flex gap-1.5">
                <span className={`rounded-full border px-3 py-1 text-xs font-bold ${clearSim.canClear ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300" : "border-rose-500/40 bg-rose-500/15 text-rose-300"}`}>
                  딜 {clearSim.canClear ? "통과" : "부족"}
                </span>
                <span className={`rounded-full border px-3 py-1 text-xs font-bold ${clearSim.canSurvive ? "border-sky-500/40 bg-sky-500/15 text-sky-300" : "border-rose-500/40 bg-rose-500/15 text-rose-300"}`}>
                  생존 {clearSim.canSurvive ? "안정" : "위험"}
                </span>
              </div>
            </div>

            {clearSim.memo && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
                {clearSim.memo}
              </div>
            )}

            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-800">
              <div className={`h-full transition-all ${clearSim.canClear ? "bg-emerald-500" : "bg-rose-500"}`} style={{ width: `${Math.min(100, clearSim.hpRatioPct)}%` }} />
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
              <div><div className="text-slate-400">보스 체력</div><div className="text-sm font-bold text-rose-400">{formatAlphaNumber(clearSim.hp, UNIT_BASE)}</div></div>
              <div><div className="text-slate-400">보스 공격력</div><div className="text-sm font-bold text-orange-400">{formatAlphaNumber(clearSim.bossAtk, UNIT_BASE)}</div></div>
              <div><div className="text-slate-400">{timeLimitSec}초 누적 딜</div><div className="text-sm font-bold text-amber-400">{formatAlphaNumber(clearSim.totalDamageInWindow, UNIT_BASE)}</div></div>
              <div>
                <div className="text-slate-400">예상 격파</div>
                <div className={`text-sm font-bold ${clearSim.clearWithinLimit ? "text-emerald-400" : "text-rose-400"}`}>
                  {clearSim.clearWithinLimit && clearSim.estimatedClearSec !== null
                    ? `${clearSim.estimatedClearSec.toFixed(1)}초`
                    : "실패"}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4. 기존 시너지 & 상태이상 매트릭스 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-slate-800/80 bg-[#0f1624] p-4">
          <h2 className="text-base font-bold text-amber-300">특성 통일 & 대군기 시너지</h2>
          {analysis.tendencyCounts.length === 0 ? (
            <p className="text-xs text-slate-500">장수를 배치하면 특성 시너지가 표시됩니다.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {analysis.tendencyCounts.map((t) => (
                <div
                  key={t.key}
                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs ${
                    t.count >= 5 ? "border-amber-400/60 bg-amber-500/15 font-bold text-amber-200" : "border-slate-700/80 bg-[#090d16] text-slate-300"
                  }`}
                >
                  <span>#{t.label}</span>
                  <span>{t.count}명</span>
                </div>
              ))}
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
              {analysis.hasHealer ? "✓ 치유/보호막 확보" : "! 유지력 부족"}
            </span>
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-slate-800/80 bg-[#0f1624] p-4">
          <h2 className="text-base font-bold text-amber-300">상태이상 & 유틸 연계 매트릭스</h2>
          <div className="grid grid-cols-2 gap-2">
            {analysis.statusMatrix.map((item) => {
              const active = item.providers.length > 0;
              return (
                <div
                  key={item.key}
                  className={`rounded-xl border px-3 py-2 text-xs ${active ? item.color : "border-slate-800 bg-[#090d16]/50 text-slate-600"}`}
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
    </div>
  );
}
