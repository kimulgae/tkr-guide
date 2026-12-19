export interface CalcInput {
  // 1. 인게임 능력치 칸 표기 스탯 (그대로 입력)
  displayedAtk: number;      // 표기 공격력
  critRatePct: number;       // 치명타 확률 (%)
  critDmgPct: number;        // 치명타 피해 (%)
  skDmgPct: number;          // 스킬 피해 증가 (%)
  dmgIncTargetPct: number;   // 적장/적병 피해 증가 (%)
  defArpenPct: number;       // 방어력 관통 (%)
  cdRedPct: number;          // 쿨타임 감소 (%)

  // 2. 장수 스킬 기본 정보 (장수 선택 시 자동 입력)
  skillCoefPct: number;      // 스킬 계수 (%)
  baseCooltimeSec: number;   // 기본 쿨타임 (초)

  // 3. 전투 버프 / 세팅 변경 시뮬레이션 (비교용)
  extraAtkPct: number;       // 추가 공격력 버프/문양/대군기 (%)
  extraFinalDmgPct: number;  // 추가 최종 피해/상태이상 증뎀 (%)
  vulnPct: number;           // 적 취약 / 받는 피해 증가 (%)
  isGroggy: boolean;         // 보스 그로기 (×1.5)
  isMarked: boolean;         // 표식 (치명타 피해 +30%)

  // 4. 타겟(적) 설정
  enemyDef: number;          // 적 방어력
  enemyRecvRedPct: number;   // 적 받는 피해 감소 (%)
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

const DEFENSE_K = 1000;

export function calculateDamage(input: CalcInput): CalcResult {
  // 1. 표기 공격력 × 전투/세팅 추가 공격력 버프
  const effectiveAtk = input.displayedAtk * (1 + input.extraAtkPct / 100);

  // 2. 스킬 계수 & 피해 증가 배율
  const rawSkillDmg =
    effectiveAtk *
    (input.skillCoefPct / 100) *
    (1 + input.skDmgPct / 100) *
    (1 + input.dmgIncTargetPct / 100) *
    (1 + input.extraFinalDmgPct / 100);

  // 3. 방어력 감쇄: 유효방어 = enemyDef × (1 - DefArpen)
  const clampedArpen = Math.min(100, Math.max(0, input.defArpenPct));
  const effDef = Math.max(0, input.enemyDef * (1 - clampedArpen / 100));
  const defMitigationMult = DEFENSE_K / (DEFENSE_K + effDef);
  const defReductionPct = (1 - defMitigationMult) * 100;

  // 4. 적 취약(받피증) · 받피감 · 그로기
  const recvMult =
    (1 + input.vulnPct / 100) *
    Math.max(0.05, 1 - Math.min(95, input.enemyRecvRedPct) / 100) *
    (input.isGroggy ? 1.5 : 1.0);

  const normalHit = rawSkillDmg * defMitigationMult * recvMult;

  // 5. 치명타 & 기대 피해
  const critRate = Math.min(1, Math.max(0, input.critRatePct / 100));
  const critMult = (input.critDmgPct + (input.isMarked ? 30 : 0)) / 100;
  const critHit = normalHit * Math.max(1, critMult);
  const expectedHit = normalHit * (1 - critRate) + critHit * critRate;

  // 6. 쿨타임 & 기대 DPS
  const cdRed = Math.min(70, Math.max(0, input.cdRedPct));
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