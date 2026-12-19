export interface ActiveSkillDetail {
  skillId: string;
  spellId: string;
  type: string;
  trigger: string;
  statType: string;
  statValue: string;
  buffPerEffect: string;
  levelPoints: string[];
  levelStat: string;
  levelValues: string[];
}

export interface UniqueEquipment {
  id: string;
  name: string;
  grade: string;
  icon: string;
  levelPoints: string[];
  starUpCosts: string[];
  skillIds: string[];
  skillNames: string[];
  skillDescs: string[];
}

export interface Unit {
  id: string;
  name: string;
  grade: string;
  cost: number;
  range: string;
  camp: string;
  tendency: string[];
  role: string;
  icon: string;
  cooltime: number;
  skillNames: string[];
  skillDescs: string[];
  activeSkills: ActiveSkillDetail[];
  passiveSkillIds: string[];
  uniqueEquipment: UniqueEquipment | null;
}

export interface ScaleCurve {
  a: number;
  b: number;
  c: number;
}

export interface BattleScaleEntry {
  id: string;
  name: string;
  hp: ScaleCurve;
  atk: ScaleCurve;
  def: ScaleCurve;
  enemyKa: number;
  kb: number;
  kc: number;
  allyKa: number;
}

export interface GrandGeneralLevel {
  level: number;
  atkB: number;
  hpMaxB: number;
  defB: number;
  energyCostReduce: number;
  bannerSlotCount: number;
  bannerMaxGrade: string;
}

export interface UnitStarStat {
  star: number;
  Normal: number;
  Advanced: number;
  Rare: number;
  Hero: number;
  Legendary: number;
  Mythic: number;
}

export interface StageOverride {
  hpMul: number;
  atkMul: number;
  defMul: number;
  isGate: boolean;
  memo: string;
}

export interface GateBoss {
  stage: number;
  hpMul: number;
  atkMul: number;
  memo: string;
}

export interface StageData {
  maxStage: number;
  enemyGrowth?: Array<{ stageFrom: number; c: number; defC: number }>;
  bossGrowth: Array<{ stageFrom: number; hpC: number }>;
  overrides: Record<string, StageOverride>;
  gateBosses: GateBoss[];
}

export interface ClashWave {
  wave: number;
  statMul: number;
  topCount: number;
  midCount: number;
  botCount: number;
  totalMonsters: number;
}

export interface TrialStage {
  floor: number;
  monsterUnitId: string;
}

export interface HegemonPhase {
  phase: number;
  hpPercent: number;
  amount: number;
}

export interface SiteDB {
  units: Unit[];
  buffs: Array<{
    id: string;
    type: string;
    polarity: string;
    category: string;
    groggyCut: number;
    sprite: string;
    name: string;
    desc: string;
  }>;
  emblems: Array<{
    id: string;
    name: string;
    desc: string;
    icon: string;
    tagAxis: string;
    tagValue: string;
    effectKey: string;
    baseValues: Record<string, string>;
  }>;
  banners: Array<{
    id: string;
    name: string;
    grade: string;
    icon: string;
    tagAxis: string;
    tagValue: string;
    partyCountMin: number;
    stats: string[];
    values: number[];
  }>;
  aptitudeSets: Array<{
    id: string;
    element: string;
    name: string;
    stat: string;
    bonus: Record<string, number>;
  }>;
  battleScales?: Record<string, BattleScaleEntry>;
  grandGeneralLevels?: GrandGeneralLevel[];
  unitStarStats?: UnitStarStat[];
  stageData?: StageData;
  clashWaves?: ClashWave[];
  trialStages?: TrialStage[];
  hegemonPhases?: HegemonPhase[];
}

export const GRADE_ORDER: Record<string, number> = {
  Transcend: 8,
  Immortal: 7,
  Mythic: 6,
  Legendary: 5,
  Hero: 4,
  Rare: 3,
  Advanced: 2,
  Normal: 1,
};

export const GRADE_META: Record<
  string,
  { label: string; badge: string; border: string; text: string }
> = {
  Transcend: { label: "초월", badge: "bg-cyan-500/15 text-cyan-300 border-cyan-500/40", border: "border-cyan-500/40 hover:border-cyan-400", text: "text-cyan-300" },
  Immortal: { label: "불멸", badge: "bg-rose-500/15 text-rose-300 border-rose-500/40", border: "border-rose-500/40 hover:border-rose-400", text: "text-rose-300" },
  Mythic: { label: "신화", badge: "bg-red-500/15 text-red-300 border-red-500/40", border: "border-red-500/40 hover:border-red-400", text: "text-red-300" },
  Legendary: { label: "전설", badge: "bg-amber-500/15 text-amber-300 border-amber-500/40", border: "border-amber-500/40 hover:border-amber-400", text: "text-amber-300" },
  Hero: { label: "영웅", badge: "bg-purple-500/15 text-purple-300 border-purple-500/40", border: "border-purple-500/40 hover:border-purple-400", text: "text-purple-300" },
  Rare: { label: "희귀", badge: "bg-blue-500/15 text-blue-300 border-blue-500/40", border: "border-blue-500/40 hover:border-blue-400", text: "text-blue-300" },
  Advanced: { label: "고급", badge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40", border: "border-emerald-500/40 hover:border-emerald-400", text: "text-emerald-300" },
  Normal: { label: "일반", badge: "bg-slate-500/15 text-slate-300 border-slate-500/40", border: "border-slate-700 hover:border-slate-500", text: "text-slate-300" },
};

export const CAMP_LABEL: Record<string, string> = { Wei: "위", Shu: "촉", Wu: "오", Warlords: "군웅" };
export const ROLE_LABEL: Record<string, string> = { Attack: "공격형", Defense: "방어형", Support: "지원형" };
export const RANGE_LABEL: Record<string, string> = { Short: "근거리", Medium: "중거리", Long: "원거리" };
export const TENDENCY_LABEL: Record<string, string> = {
  Spirit: "패기", Valor: "용맹", Stratagem: "지략", Loyalty: "충의", Integrity: "강직",
  Intrigue: "책략", Composure: "냉정", Patience: "인내", Benevolence: "인의",
  Boldness: "과감", Wrath: "분노", Decisiveness: "결단", Unique: "고유",
};

export const tCamp = (v: string) => CAMP_LABEL[v] ?? v;
export const tRole = (v: string) => ROLE_LABEL[v] ?? v;
export const tRange = (v: string) => RANGE_LABEL[v] ?? v;
export const tTendency = (v: string) => TENDENCY_LABEL[v] ?? v;
export const getGradeMeta = (grade: string) => GRADE_META[grade] ?? GRADE_META.Normal;
