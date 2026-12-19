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
  baseAtkA: 10000,
  atkB: 50,
  atkC: 20,
  atkD: 10,
  atkAD: 0,
  hasUniqueEquip: false,
  skillCoefPct: 450,
  skDmgPct: 30,
  dmgIncTargetPct: 20,
  dmgFinalIncPct: 0,
  critRatePct: 50,
  critDmgPct: 180,
  isMarked: false,
  markedCritBonusPct: 30,
  baseCooltimeSec: 7,
  cdRedPct: 0,
  enemyDef: 1500,
  defArpenPct: 0,
  defenseK: 1000,
  vulnPct: 0,
  enemyRecvRedPct: 0,
  isGroggy: false,
  groggyMult: 1.5,
};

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
      [...units].sort(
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
      hasUniqueEquip: Boolean(u.uniqueEquipment),
    });
  };

  const dpsDiffPct =
    baselineDps && baselineDps > 0
      ? ((result.skillDps - baselineDps) / baselineDps) * 100
      : null;

  return (
    <div className="space-y-6">
      {/* 상단 헤더 */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-100">
            데미지 계산기
          </h1>
          <p className="text-sm text-slate-400">
            A×B×C×D×AD 공격력 곱연산과 방어력 감쇄·치명타·취약·그로기 기대 DPS를 시뮬레이션합니다.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setBaselineDps(result.skillDps)}
            className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
          >
            현재 세팅 비교 기준 저장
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

      {/* 모바일 전용 상단 sticky 미니 결과 바 */}
      <div className="sticky top-13 z-30 -mx-3.5 flex items-center justify-between border-y border-amber-500/30 bg-[#0d1424]/95 px-4 py-2.5 backdrop-blur-md md:hidden">
        <div>
          <div className="text-[10px] text-slate-400">스킬 기대 DPS</div>
          <div className="text-base font-extrabold text-amber-300">
            {formatBigNumber(result.skillDps)}
            <span className="ml-0.5 text-[11px] font-normal text-amber-200/70">
              /초
            </span>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] text-slate-400">1회 기대 피해</div>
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

      {/* 상단 결과 대시보드 */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-[#0f1624] p-4">
          <div className="text-xs text-slate-400">최종 유효 공격력</div>
          <div className="mt-1 text-xl font-bold text-slate-100">
            {formatBigNumber(result.effectiveAtk)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            전무 +50% {input.hasUniqueEquip ? "적용" : "미적용"}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0f1624] p-4">
          <div className="text-xs text-slate-400">스킬 기대 피해 (1회)</div>
          <div className="mt-1 text-xl font-bold text-amber-300">
            {formatBigNumber(result.expectedHit)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            비치명 {formatBigNumber(result.normalHit)} / 치명{" "}
            {formatBigNumber(result.critHit)}
          </div>
        </div>

        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4">
          <div className="flex items-center justify-between text-xs text-amber-200">
            <span>스킬 기대 DPS</span>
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
            <span className="ml-1 text-xs font-normal text-amber-200/70">
              /초
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            실제 쿨타임 {result.effectiveCooltime.toFixed(2)}초
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0f1624] p-4">
          <div className="text-xs text-slate-400">적 방어력 감쇄율</div>
          <div className="mt-1 text-xl font-bold text-slate-100">
            -{result.defReductionPct.toFixed(1)}%
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            최종 피해 통과율 {(result.defMitigationMult * 100).toFixed(1)}%
          </div>
        </div>
      </div>

      {/* 입력 패널 2열 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* 좌측: 장수 & 공격력 체인 */}
        <div className="space-y-4 rounded-2xl border border-slate-800/80 bg-[#0f1624] p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-amber-300">
              1. 장수 & 공격력 곱연산 (A×B×C×D×AD)
            </h2>
          </div>

          <select
            value={selectedUnitId}
            onChange={(e) => handleSelectUnit(e.target.value)}
            className="w-full rounded-xl border border-slate-700/80 bg-[#090d16] px-3 py-2.5 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
          >
            <option value="">장수 프리셋 불러오기 (선택 사항)</option>
            {sortedUnits.map((u) => (
              <option key={u.id} value={u.id}>
                [{getGradeMeta(u.grade).label}] {u.name} (쿨타임 {u.cooltime}초)
              </option>
            ))}
          </select>

          <div className="flex flex-wrap gap-2 text-xs">
            <button
              onClick={() => patch({ hasUniqueEquip: !input.hasUniqueEquip })}
              className={`rounded-lg border px-2.5 py-1.5 font-medium transition ${
                input.hasUniqueEquip
                  ? "border-amber-400 bg-amber-500/20 text-amber-200"
                  : "border-slate-700 bg-[#090d16] text-slate-400"
              }`}
            >
              전용장비 (+50%)
            </button>
            <button
              onClick={() => patch({ atkC: input.atkC === 20 ? 0 : 20 })}
              className={`rounded-lg border px-2.5 py-1.5 font-medium transition ${
                input.atkC >= 20
                  ? "border-orange-400 bg-orange-500/20 text-orange-200"
                  : "border-slate-700 bg-[#090d16] text-slate-400"
              }`}
            >
              화염 5세트 (C +20%)
            </button>
            <button
              onClick={() => patch({ atkD: input.atkD === 10 ? 0 : 10 })}
              className={`rounded-lg border px-2.5 py-1.5 font-medium transition ${
                input.atkD >= 10
                  ? "border-sky-400 bg-sky-500/20 text-sky-200"
                  : "border-slate-700 bg-[#090d16] text-slate-400"
              }`}
            >
              전설 대군기 (D +10%)
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <NumField
              label="기본 공격력 (A)"
              value={input.baseAtkA}
              onChange={(v) => patch({ baseAtkA: v })}
              suffix=""
              step={100}
            />
            <NumField
              label="공격력 B (자질/대장군)"
              value={input.atkB}
              onChange={(v) => patch({ atkB: v })}
            />
            <NumField
              label="공격력 C (화염세트)"
              value={input.atkC}
              onChange={(v) => patch({ atkC: v })}
            />
            <NumField
              label="공격력 D (대군기/스킨)"
              value={input.atkD}
              onChange={(v) => patch({ atkD: v })}
            />
            <NumField
              label="공격력 AD (추가 곱연산)"
              value={input.atkAD}
              onChange={(v) => patch({ atkAD: v })}
            />
          </div>
        </div>

        {/* 우측: 스킬 · 치명타 · 타겟 방어 */}
        <div className="space-y-4 rounded-2xl border border-slate-800/80 bg-[#0f1624] p-5">
          <h2 className="text-sm font-bold text-amber-300">
            2. 스킬 계수 · 치명타 · 적 방어력
          </h2>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <NumField
              label="스킬 계수"
              value={input.skillCoefPct}
              onChange={(v) => patch({ skillCoefPct: v })}
              step={10}
            />
            <NumField
              label="스킬 피해 증가"
              value={input.skDmgPct}
              onChange={(v) => patch({ skDmgPct: v })}
            />
            <NumField
              label="적장/적병 피해 증가"
              value={input.dmgIncTargetPct}
              onChange={(v) => patch({ dmgIncTargetPct: v })}
            />
            <NumField
              label="최종/상태이상 증뎀"
              value={input.dmgFinalIncPct}
              onChange={(v) => patch({ dmgFinalIncPct: v })}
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
              label="기본 쿨타임"
              value={input.baseCooltimeSec}
              onChange={(v) => patch({ baseCooltimeSec: v })}
              suffix="초"
              step={0.5}
            />
            <NumField
              label="쿨타임 감소"
              value={input.cdRedPct}
              onChange={(v) => patch({ cdRedPct: v })}
            />
            <NumField
              label="방어력 관통"
              value={input.defArpenPct}
              onChange={(v) => patch({ defArpenPct: v })}
            />
          </div>

          <div className="space-y-3 border-t border-slate-800 pt-4">
            <div className="flex flex-wrap gap-2 text-xs">
              <button
                onClick={() => patch({ vulnPct: input.vulnPct === 30 ? 0 : 30 })}
                className={`rounded-lg border px-2.5 py-1.5 font-medium transition ${
                  input.vulnPct >= 30
                    ? "border-rose-400 bg-rose-500/20 text-rose-200"
                    : "border-slate-700 bg-[#090d16] text-slate-400"
                }`}
              >
                초선 전무 취약 (+30%)
              </button>
              <button
                onClick={() => patch({ isGroggy: !input.isGroggy })}
                className={`rounded-lg border px-2.5 py-1.5 font-medium transition ${
                  input.isGroggy
                    ? "border-amber-400 bg-amber-500/20 text-amber-200"
                    : "border-slate-700 bg-[#090d16] text-slate-400"
                }`}
              >
                보스 그로기 (×{input.groggyMult})
              </button>
              <button
                onClick={() => patch({ isMarked: !input.isMarked })}
                className={`rounded-lg border px-2.5 py-1.5 font-medium transition ${
                  input.isMarked
                    ? "border-purple-400 bg-purple-500/20 text-purple-200"
                    : "border-slate-700 bg-[#090d16] text-slate-400"
                }`}
              >
                표식 치피 (+{input.markedCritBonusPct}%)
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <NumField
                label="적 방어력"
                value={input.enemyDef}
                onChange={(v) => patch({ enemyDef: v })}
                suffix=""
                step={100}
              />
              <NumField
                label="방어 상수 K"
                value={input.defenseK}
                onChange={(v) => patch({ defenseK: v })}
                suffix=""
                step={100}
              />
              <NumField
                label="취약 (받피증)"
                value={input.vulnPct}
                onChange={(v) => patch({ vulnPct: v })}
              />
              <NumField
                label="적 받피감"
                value={input.enemyRecvRedPct}
                onChange={(v) => patch({ enemyRecvRedPct: v })}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}