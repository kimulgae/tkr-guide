import { SiteDB, Unit, tCamp, tTendency } from "@/types/db";

export interface DeckSlot {
  unit: Unit;
  isFiveStar: boolean;
}

export interface StatusSynergyItem {
  key: string;
  label: string;
  providers: string[];
  color: string;
}

export interface DeckAnalysis {
  totalCost: number;
  isOverCost: boolean;
  tendencyCounts: Array<{ key: string; label: string; count: number }>;
  campCounts: Array<{ key: string; label: string; count: number }>;
  roleCounts: { Attack: number; Defense: number; Support: number };
  activeBanners: SiteDB["banners"];
  statusMatrix: StatusSynergyItem[];
  hasHealer: boolean;
  hasTank: boolean;
  hasKnockback: boolean;
}

/** 관우는 기본 기 6, 전설 장수는 5성 달성 시 요구 기 -1 */
export function getBaseCost(unit: Unit): number {
  if (unit.name.trim() === "관우") return 6;
  return unit.cost || 0;
}

export function getEffectiveCost(unit: Unit, isFiveStar: boolean): number {
  const base = getBaseCost(unit);
  if (unit.grade === "Legendary" && isFiveStar) {
    return Math.max(1, base - 1);
  }
  return base;
}

const STATUS_RULES: Array<{
  key: string;
  label: string;
  keywords: string[];
  color: string;
}> = [
  {
    key: "opening",
    label: "출조",
    keywords: ["출조", "opening"],
    color: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  },
  {
    key: "weaken",
    label: "허약",
    keywords: ["허약", "weaken"],
    color: "bg-violet-500/15 text-violet-300 border-violet-500/30",
  },
  {
    key: "ignite",
    label: "인화",
    keywords: ["인화", "화상", "ignite", "burn"],
    color: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  },
  {
    key: "fear",
    label: "공포",
    keywords: ["공포", "fear"],
    color: "bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30",
  },
  {
    key: "vuln",
    label: "취약",
    keywords: ["취약", "받는 피해 증가", "damagetakenup"],
    color: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  },
  {
    key: "knockback",
    label: "넉백 (그로기)",
    keywords: ["넉백", "밀쳐", "knockback"],
    color: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  },
  {
    key: "cc",
    label: "기절/도발",
    keywords: ["기절", "도발", "속박", "stun", "taunt", "snare"],
    color: "bg-yellow-500/15 text-yellow-300 border-yellow-500/30",
  },
  {
    key: "heal",
    label: "치유/보호막",
    keywords: ["치유", "회복", "보호막", "heal", "shield"],
    color: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
];

function getUnitSearchBlob(unit: Unit): string {
  return [
    ...unit.skillNames,
    ...unit.skillDescs,
    ...unit.activeSkills.map((s) => `${s.type} ${s.statType} ${s.buffPerEffect}`),
    ...(unit.uniqueEquipment?.skillNames ?? []),
    ...(unit.uniqueEquipment?.skillDescs ?? []),
  ]
    .join(" ")
    .toLowerCase();
}

export function analyzeDeck(
  deck: (DeckSlot | null)[],
  maxCost: number,
  allBanners: SiteDB["banners"]
): DeckAnalysis {
  const filled = deck.filter((s): s is DeckSlot => s !== null);
  const units = filled.map((s) => s.unit);

  const totalCost = filled.reduce(
    (sum, s) => sum + getEffectiveCost(s.unit, s.isFiveStar),
    0
  );

  const tMap = new Map<string, number>();
  const cMap = new Map<string, number>();
  const roleCounts = { Attack: 0, Defense: 0, Support: 0 };

  for (const u of units) {
    for (const t of u.tendency) {
      tMap.set(t, (tMap.get(t) ?? 0) + 1);
    }
    if (u.camp) {
      cMap.set(u.camp, (cMap.get(u.camp) ?? 0) + 1);
    }
    if (u.role === "Attack") roleCounts.Attack++;
    else if (u.role === "Defense") roleCounts.Defense++;
    else if (u.role === "Support") roleCounts.Support++;
  }

  const tendencyCounts = Array.from(tMap.entries())
    .map(([key, count]) => ({ key, label: tTendency(key), count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "ko"));

  const campCounts = Array.from(cMap.entries())
    .map(([key, count]) => ({ key, label: tCamp(key), count }))
    .sort((a, b) => b.count - a.count);

  const activeBanners = allBanners.filter((b) => {
    if (units.length === 0) return false;
    if (!b.tagAxis || b.partyCountMin <= 0) return true;
    if (b.tagAxis === "Tendency") {
      return (tMap.get(b.tagValue) ?? 0) >= b.partyCountMin;
    }
    if (b.tagAxis === "Camp") {
      return (cMap.get(b.tagValue) ?? 0) >= b.partyCountMin;
    }
    if (b.tagAxis === "UnitType") {
      const cnt = units.filter((u) => u.role === b.tagValue).length;
      return cnt >= b.partyCountMin;
    }
    return false;
  });

  const blobs = units.map((u) => ({ name: u.name, blob: getUnitSearchBlob(u) }));
  const statusMatrix: StatusSynergyItem[] = STATUS_RULES.map((rule) => {
    const providers = blobs
      .filter(({ blob }) => rule.keywords.some((kw) => blob.includes(kw)))
      .map(({ name }) => name);
    return {
      key: rule.key,
      label: rule.label,
      providers,
      color: rule.color,
    };
  });

  const hasHealer =
    (statusMatrix.find((s) => s.key === "heal")?.providers.length ?? 0) > 0;
  const hasKnockback =
    (statusMatrix.find((s) => s.key === "knockback")?.providers.length ?? 0) > 0;
  const hasTank = roleCounts.Defense > 0;

  return {
    totalCost,
    isOverCost: totalCost > maxCost,
    tendencyCounts,
    campCounts,
    roleCounts,
    activeBanners,
    statusMatrix,
    hasHealer,
    hasTank,
    hasKnockback,
  };
}