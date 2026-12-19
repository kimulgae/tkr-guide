export interface CalcInput {
  // 1. 공격력 곱연산 체인 (A × B × C × D × AD)
  baseAtkA: number;         // 기본 공격력 (A)
  atkB: number;             // 자질/대장군 등 B구간 합 (%)
  atkC: number;             // 화염 5세트(+20%) 등 C구간 합 (%)
  atkD: number;             // 대군기/스킨/전무(+50%) 등 D구간 합 (%)
  atkAD: number;            // 추가 곱연산 AD구간 (%)
  hasUniqueEquip: boolean;  // 전용장비 장착 시 최종 공/체/방 +50%

  // 2. 스킬 & 피해 배율
  skillCoefPct: number;     // 스킬 계수 (예: 450%)
  skDmgPct: number;         // 스킬 피해 증가 (%)
  dmgIncTargetPct: number;  // 적장(보스) 또는 적병 피해 증가 (%)
  dmgFinalIncPct: number;   // 최종 피해 증가 / 출조·허약 조건부 증뎀 (%)

  // 3. 치명타 & 쿨타임
  critRatePct: number;      // 치명타 확률 (%)
  critDmgPct: number;       // 치명타 피해 (%, 기본 150)
  isMarked: boolean;        // 표식(Marked) 디버프 여부
  markedCritBonusPct: number;
  baseCooltimeSec: number;  // 기본 스킬 쿨타임 (초)
  cdRedPct: number;         // 쿨타임 감소 (%)

  // 4. 타겟(적) 방어 & 디버프
  enemyDef: number;         // 적 방어력
  defArpenPct: number;      // 방어력 관통 (%)
  defenseK: number;         // 스테이지 방어 상수 K (기본 1000)
  vulnPct: number;          // 받는 피해 증가 / 취약 (예: 초선 전무 30%)
  enemyRecvRedPct: number;  // 적 받는 피해 감소 (%)
  isGroggy: boolean;        // 보스 그로기 상태 여부
  groggyMult: number;       // 그로기 받피증 배율 (기본 1.5)
}

export interface CalcResult {
  effectiveAtk: number;
  defMitigationMult: number;
  defReductionPct: number;
  normalHit: number;
  critHit: number;
  expectedHit: number;
  effectiveCooltime: number;
  skillDps: number;
}

export function calculateDamage(input: CalcInput): CalcResult {
  // 1. 공격력 체인: A × (1 + B) × (1 + C) × (1 + D) × (1 + AD) × (전무 1.5)
  const uniqueMult = input.hasUniqueEquip ? 1.5 : 1.0;
  const effectiveAtk =
    input.baseAtkA *
    (1 + input.atkB / 100) *
    (1 + input.atkC / 100) *
    (1 + input.atkD / 100) *
    (1 + input.atkAD / 100) *
    uniqueMult;

  // 2. 스킬 계수 & 피해 증가 배율
  const rawSkillDmg =
    effectiveAtk *
    (input.skillCoefPct / 100) *
    (1 + input.skDmgPct / 100) *
    (1 + input.dmgIncTargetPct / 100) *
    (1 + input.dmgFinalIncPct / 100);

  // 3. 방어력 감쇄: 유효방어 = enemyDef × (1 - DefArpen), 배율 = K / (K + 유효방어)
  const clampedArpen = Math.min(100, Math.max(0, input.defArpenPct));
  const effDef = Math.max(0, input.enemyDef * (1 - clampedArpen / 100));
  const k = Math.max(1, input.defenseK);
  const defMitigationMult = k / (k + effDef);
  const defReductionPct = (1 - defMitigationMult) * 100;

  // 4. 받피증(취약) · 받피감 · 그로기
  const recvMult =
    (1 + input.vulnPct / 100) *
    Math.max(0.05, 1 - Math.min(95, input.enemyRecvRedPct) / 100) *
    (input.isGroggy ? input.groggyMult : 1.0);

  const normalHit = rawSkillDmg * defMitigationMult * recvMult;

  // 5. 치명타 & 기대 딜량
  const critRate = Math.min(1, Math.max(0, input.critRatePct / 100));
  const critMult =
    (input.critDmgPct + (input.isMarked ? input.markedCritBonusPct : 0)) / 100;
  const critHit = normalHit * Math.max(1, critMult);
  const expectedHit = normalHit * (1 - critRate) + critHit * critRate;

  // 6. 쿨타임 & 스킬 DPS
  const cdRed = Math.min(70, Math.max(0, input.cdRedPct)); // 과도한 쿨감 방지 상한
  const effectiveCooltime = Math.max(
    0.5,
    input.baseCooltimeSec * (1 - cdRed / 100)
  );
  const skillDps = expectedHit / effectiveCooltime;

  return {
    effectiveAtk,
    defMitigationMult,
    defReductionPct,
    normalHit,
    critHit,
    expectedHit,
    effectiveCooltime,
    skillDps,
  };
}

export function formatBigNumber(n: number): string {
  if (!Number.isFinite(n)) return "0";
  if (n >= 1e12) return `${(n / 1e12).toFixed(2)}조`;
  if (n >= 1e8) return `${(n / 1e8).toFixed(2)}억`;
  if (n >= 1e4) return `${(n / 1e4).toFixed(1)}만`;
  return Math.round(n).toLocaleString("ko-KR");
}