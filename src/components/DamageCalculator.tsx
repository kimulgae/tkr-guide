"use client";

import { useMemo, useState } from "react";
import {
  CalcInput,
  calculateDamage,
  formatBigNumber,
} from "@/lib/damageCalc";
import { GRADE_ORDER, Unit, getGradeMeta } from "@/types/db";

interface Props {
  units: Unit[];
}

const DEFAULT_INPUT: CalcInput = {
  displayedAtk: 50000,
  critRatePct: 50,
  critDmgPct: 180,
  skDmgPct: 30,
  dmgIncTargetPct: 20,
  defArpenPct: 0,
  cdRedPct: 0,
  skillCoefPct: 450,
  baseCooltimeSec: 7,
  extraAtkPct: 0,
  extraFinalDmgPct: 0,
  vulnPct: 0,
  isGroggy: false,
  isMarked: false,
  enemyDef: 1500,
  enemyRecvRedPct: 0,
};

const ENEMY_PRESETS = [
  { label: "일반 쫄몹", def: 500, recvRed: 0 },
  { label: "스테이지 보스", def: 1500, recvRed: 0 },
  { label: "레이드 보스", def: 3000, recvRed: 10 },
];

function NumField({
  label,
  value,
  onChange,
  suffix = "%",
  step = 1,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  suffix?: string;
  step?: number;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs text-slate-400">{label}</span>
      <div className="relative flex items-center">
        <input
          type="number"
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value) || 0)}
          className="w-full rounded-xl border border-slate-700/80 bg-[#090d16] px-3 py-2 pr-8 text-sm font-medium text-slate-100 focus:border-amber-400 focus:outline-none"
        />
        {suffix && (
          <span className="pointer-events-none absolute right-3 text-xs text-slate-500">
            {suffix}
          </span>
        )}
      </div>
    </label>
  );
}

export default function DamageCalculator({ units }: Props) {
  const sortedUnits = useMemo(
    () =>
      units
        .filter((u) => u.skillNames.length > 0)
        .sort(
          (a, b) =>
            (GRADE_ORDER[b.grade] ?? 0) - (GRADE_ORDER[a.grade] ?? 0) ||
            a.name.localeCompare(b.name, "ko")
        ),
    [units]
  );

  const [selectedUnitId, setSelectedUnitId] = useState<string>("");
  const [input, setInput] = useState<CalcInput>(DEFAULT_INPUT);
  const [baselineDps, setBaselineDps] = useState<number | null>(null);

  const result = useMemo(() => calculateDamage(input), [input]);

  const patch = (partial: Partial<CalcInput>) =>
    setInput((prev) => ({ ...prev, ...partial }));

  const handleSelectUnit = (uid: string) => {
    setSelectedUnitId(uid);
    const u = sortedUnits.find((x) => x.id === uid);
    if (!u) return;

    const dmgSkill = u.activeSkills.find(
      (s) => s.levelStat === "DmgAtk" && s.levelValues.length > 0
    );
    const coef = dmgSkill ? Number(dmgSkill.levelValues[0]) || 450 : 450;

    patch({
      baseCooltimeSec: u.cooltime || 7,
      skillCoefPct: coef,
    });
  };

  const dpsDiffPct =
    baselineDps && baselineDps > 0
      ? ((result.skillDps - baselineDps) / baselineDps) * 100
      : null;

  return (
    <div className="space-y-5">
      {/* 상단 헤더 */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-100">
            데미지 계산기
          </h1>
          <p className="text-sm text-slate-400">
            인게임 능력치 칸 숫자를 그대로 넣고, 버프·세팅 변경 시 딜 상승률을 비교합니다.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setBaselineDps(result.skillDps)}
            className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
          >
            현재 세팅 기준 저장
          </button>
          {baselineDps !== null && (
            <button
              onClick={() => setBaselineDps(null)}
              className="rounded-xl border border-slate-700 bg-[#0f1624] px-3 py-2 text-xs text-slate-400 hover:text-white"
            >
              기준 해제
            </button>
          )}
        </div>
      </div>

      {/* 모바일 전용 상단 sticky 결과 바 */}
      <div className="sticky top-13 z-30 -mx-3.5 flex items-center justify-between border-y border-amber-500/30 bg-[#0d1424]/95 px-4 py-2.5 backdrop-blur-md md:hidden">
        <div>
          <div className="text-[10px] text-slate-400">초당 기대 딜 (DPS)</div>
          <div className="text-base font-extrabold text-amber-300">
            {formatBigNumber(result.skillDps)}
            <span className="ml-0.5 text-[11px] font-normal text-amber-200/70">/초</span>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] text-slate-400">스킬 1회 기대 딜</div>
          <div className="text-sm font-bold text-slate-100">
            {formatBigNumber(result.expectedHit)}
            {dpsDiffPct !== null && (
              <span
                className={`ml-1.5 text-xs ${
                  dpsDiffPct >= 0 ? "text-emerald-300" : "text-rose-300"
                }`}
              >
                ({dpsDiffPct >= 0 ? "+" : ""}
                {dpsDiffPct.toFixed(1)}%)
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 결과 요약 카드 */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4">
          <div className="flex items-center justify-between text-xs text-amber-200">
            <span>초당 기대 딜 (DPS)</span>
            {dpsDiffPct !== null && (
              <span
                className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${
                  dpsDiffPct >= 0
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-rose-500/20 text-rose-300"
                }`}
              >
                {dpsDiffPct >= 0 ? "+" : ""}
                {dpsDiffPct.toFixed(1)}%
              </span>
            )}
          </div>
          <div className="mt-1 text-2xl font-extrabold text-amber-300">
            {formatBigNumber(result.skillDps)}
            <span className="ml-1 text-xs font-normal text-amber-200/70">/초</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-300">
            실제 쿨타임 {result.effectiveCooltime.toFixed(1)}초
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0f1624] p-4">
          <div className="text-xs text-slate-400">스킬 1회 기대 피해</div>
          <div className="mt-1 text-xl font-bold text-slate-100">
            {formatBigNumber(result.expectedHit)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            일반 {formatBigNumber(result.normalHit)} · 치명타{" "}
            {formatBigNumber(result.critHit)}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0f1624] p-4">
          <div className="text-xs text-slate-400">전투 적용 공격력</div>
          <div className="mt-1 text-xl font-bold text-slate-100">
            {formatBigNumber(result.effectiveAtk)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            적 방어력 감쇄 -{result.defReductionPct.toFixed(0)}% 적용
          </div>
        </div>
      </div>

      {/* 메인 입력 영역 (2열) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* 좌측: 인게임 능력치 칸 */}
        <div className="space-y-4 rounded-2xl border border-slate-800/80 bg-[#0f1624] p-5">
          <div>
            <h2 className="text-sm font-bold text-amber-300">
              1. 인게임 능력치 칸 입력
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              내공·심법·보물 등이 합산된 게임 내 표기 수치를 그대로 적어주세요.
            </p>
          </div>

          <select
            value={selectedUnitId}
            onChange={(e) => handleSelectUnit(e.target.value)}
            className="w-full rounded-xl border border-slate-700/80 bg-[#090d16] px-3 py-2.5 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
          >
            <option value="">장수 선택 (쿨타임·스킬계수 자동 입력)</option>
            {sortedUnits.map((u) => (
              <option key={u.id} value={u.id}>
                [{getGradeMeta(u.grade).label}] {u.name} (쿨타임 {u.cooltime}초)
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <NumField
              label="표기 공격력"
              value={input.displayedAtk}
              onChange={(v) => patch({ displayedAtk: v })}
              suffix=""
              step={1000}
            />
            <NumField
              label="스킬 계수"
              value={input.skillCoefPct}
              onChange={(v) => patch({ skillCoefPct: v })}
              step={10}
            />
            <NumField
              label="기본 쿨타임"
              value={input.baseCooltimeSec}
              onChange={(v) => patch({ baseCooltimeSec: v })}
              suffix="초"
              step={0.5}
            />
            <NumField
              label="치명타 확률"
              value={input.critRatePct}
              onChange={(v) => patch({ critRatePct: v })}
            />
            <NumField
              label="치명타 피해"
              value={input.critDmgPct}
              onChange={(v) => patch({ critDmgPct: v })}
            />
            <NumField
              label="스킬 피해 증가"
              value={input.skDmgPct}
              onChange={(v) => patch({ skDmgPct: v })}
            />
            <NumField
              label="적장/적병 피해"
              value={input.dmgIncTargetPct}
              onChange={(v) => patch({ dmgIncTargetPct: v })}
            />
            <NumField
              label="방어력 관통"
              value={input.defArpenPct}
              onChange={(v) => patch({ defArpenPct: v })}
            />
            <NumField
              label="쿨타임 감소"
              value={input.cdRedPct}
              onChange={(v) => patch({ cdRedPct: v })}
            />
          </div>
        </div>

        {/* 우측: 전투 버프 & 타겟 시뮬레이션 */}
        <div className="space-y-4 rounded-2xl border border-slate-800/80 bg-[#0f1624] p-5">
          <div>
            <h2 className="text-sm font-bold text-amber-300">
              2. 전투 버프 · 세팅 비교 시뮬레이션
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              상단 ‘기준 저장’을 누른 뒤 아래 버프를 켜고 끄면 딜 상승률(%)이 표시됩니다.
            </p>
          </div>

          {/* 원클릭 토글 */}
          <div className="flex flex-wrap gap-2 text-xs">
            <button
              onClick={() => patch({ vulnPct: input.vulnPct >= 30 ? 0 : 30 })}
              className={`rounded-xl border px-3 py-2 font-medium transition ${
                input.vulnPct >= 30
                  ? "border-rose-400 bg-rose-500/20 text-rose-200"
                  : "border-slate-700 bg-[#090d16] text-slate-400"
              }`}
            >
              초선 전무 취약 (+30%)
            </button>
            <button
              onClick={() => patch({ isGroggy: !input.isGroggy })}
              className={`rounded-xl border px-3 py-2 font-medium transition ${
                input.isGroggy
                  ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                  : "border-slate-700 bg-[#090d16] text-slate-400"
              }`}
            >
              보스 그로기 (×1.5)
            </button>
            <button
              onClick={() => patch({ isMarked: !input.isMarked })}
              className={`rounded-xl border px-3 py-2 font-medium transition ${
                input.isMarked
                  ? "border-purple-400 bg-purple-500/20 text-purple-200"
                  : "border-slate-700 bg-[#090d16] text-slate-400"
              }`}
            >
              표식 치피 (+30%)
            </button>
          </div>

          {/* 추가 버프 직접 입력 */}
          <div className="grid grid-cols-3 gap-3">
            <NumField
              label="전투 추가 공격력"
              value={input.extraAtkPct}
              onChange={(v) => patch({ extraAtkPct: v })}
            />
            <NumField
              label="추가 최종 증뎀"
              value={input.extraFinalDmgPct}
              onChange={(v) => patch({ extraFinalDmgPct: v })}
            />
            <NumField
              label="적 취약 (받피증)"
              value={input.vulnPct}
              onChange={(v) => patch({ vulnPct: v })}
            />
          </div>

          {/* 타겟(적) 프리셋 */}
          <div className="space-y-2 border-t border-slate-800/80 pt-4">
            <div className="text-xs font-semibold text-slate-300">타겟(적) 프리셋</div>
            <div className="flex flex-wrap gap-2">
              {ENEMY_PRESETS.map((ep) => {
                const active = input.enemyDef === ep.def;
                return (
                  <button
                    key={ep.label}
                    onClick={() =>
                      patch({ enemyDef: ep.def, enemyRecvRedPct: ep.recvRed })
                    }
                    className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                      active
                        ? "border-amber-400 bg-amber-500/15 text-amber-200"
                        : "border-slate-700 bg-[#090d16] text-slate-400"
                    }`}
                  >
                    {ep.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}