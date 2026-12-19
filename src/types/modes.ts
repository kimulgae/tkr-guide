export type BattleModeKey = "stage" | "skirmish" | "trial" | "overlord";

export interface BattleStageEntry {
  mode: BattleModeKey;
  id: string;
  label: string;          // 예: "1240스테이지", "격전 12단계", "시련 45층"
  hp: number;             // 보스/목표 체력
  def: number;            // 방어력
  recvRedPct: number;     // 받는 피해 감소(%)
  timeLimitSec: number;   // 제한시간(초)
  isGateBoss?: boolean;   // 전후 대비 급상승 구간 여부
}

export interface ClearSimResult {
  canClear: boolean;
  totalDamageInWindow: number;
  hpRatioPct: number;         // 보스 체력 대비 딜 비율(%)
  estimatedClearSec: number | null;
  bottleneck: "DPS 부족" | "방어/관통 부족" | "시간 초과" | "클리어 가능";
}

export function simulateClear(
  entry: BattleStageEntry,
  deckDps: number,
  defMitigationMult: number
): ClearSimResult {
  const effectiveDps = Math.max(0, deckDps * defMitigationMult);
  const totalDamageInWindow = effectiveDps * Math.max(1, entry.timeLimitSec);
  const hpRatioPct = entry.hp > 0 ? (totalDamageInWindow / entry.hp) * 100 : 0;
  const canClear = totalDamageInWindow >= entry.hp;

  let bottleneck: ClearSimResult["bottleneck"] = "클리어 가능";
  if (!canClear) {
    bottleneck = defMitigationMult < 0.35 ? "방어/관통 부족" : "DPS 부족";
  }

  return {
    canClear,
    totalDamageInWindow,
    hpRatioPct,
    estimatedClearSec:
      effectiveDps > 0 ? entry.hp / effectiveDps : null,
    bottleneck,
  };
}