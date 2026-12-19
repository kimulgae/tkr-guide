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
  baseAtkA: 50000,
  atkB: 0,
  atkC: 20, // 화염 5세트
  atkD: 10, // 전설 대군기
  atkAD: 0,
  hasUniqueEquip: true,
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

const ENEMY_PRESETS = [
  { label: "일반 쫄몹", def: 500, recvRed: 0 },
  { label: "스테이지 보스", def: 1500, recvRed: 0 },
  { label: "고난도/레이드 보스", def: 3000, recvRed: 10 },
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
  const [showAdvanced, setShowAdvanced] = useState(false);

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
    <div className="space-y-5">
      {/* 상단 헤더 */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-100">
            간편 데미지 계산기
          </h1>
          <p className="text-sm text-slate-400">
            장수와 공격력을 넣고 버프 버튼만 눌러 예상 딜량과 세팅 효율을 비교해 보세요.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setBaselineDps(result.skillDps)}
            className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
          >
            현재 딜 비교 기준 저장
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

      {/* 핵심 결과 카드 3개 */}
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
          <div className="text-xs text-slate-400">최종 유효 공격력</div>
          <div className="mt-1 text-xl font-bold text-slate-100">
            {formatBigNumber(result.effectiveAtk)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            적 방어력 감쇄 -{result.defReductionPct.toFixed(0)}% 적용
          </div>
        </div>
      </div>

      {/* 간편 입력 패널 */}
      <div className="space-y-5 rounded-2xl border border-slate-800/80 bg-[#0f1624] p-5">
        {/* Step 1: 장수 & 공격력 */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="text-xs font-semibold text-amber-300">
              1. 장수 선택 (쿨타임·스킬계수 자동 입력)
            </span>
            <select
              value={selectedUnitId}
              onChange={(e) => handleSelectUnit(e.target.value)}
              className="w-full rounded-xl border border-slate-700/80 bg-[#090d16] px-3 py-2.5 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
            >
              <option value="">직접 입력 (장수 미선택)</option>
              {sortedUnits.map((u) => (
                <option key={u.id} value={u.id}>
                  [{getGradeMeta(u.grade).label}] {u.name} (쿨타임 {u.cooltime}초)
                </option>
              ))}
            </select>
          </label>

          <NumField
            label="2. 내 장수 공격력"
            value={input.baseAtkA}
            onChange={(v) => patch({ baseAtkA: v })}
            suffix=""
            step={1000}
          />
        </div>

        {/* Step 2: 원클릭 핵심 버프/디버프 토글 */}
        <div className="space-y-2 border-t border-slate-800/80 pt-4">
          <div className="text-xs font-semibold text-amber-300">
            3. 적용 버프 & 보스 상태 (클릭해서 켜고 끄기)
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <button
              onClick={() => patch({ hasUniqueEquip: !input.hasUniqueEquip })}
              className={`rounded-xl border px-3 py-2 font-medium transition ${
                input.hasUniqueEquip
                  ? "border-amber-400 bg-amber-500/20 text-amber-200"
                  : "border-slate-700 bg-[#090d16] text-slate-400"
              }`}
            >
              전용장비 (+50%)
            </button>
            <button
              onClick={() => patch({ atkC: input.atkC >= 20 ? 0 : 20 })}
              className={`rounded-xl border px-3 py-2 font-medium transition ${
                input.atkC >= 20
                  ? "border-orange-400 bg-orange-500/20 text-orange-200"
                  : "border-slate-700 bg-[#090d16] text-slate-400"
              }`}
            >
              화염 5세트 (+20%)
            </button>
            <button
              onClick={() => patch({ atkD: input.atkD >= 10 ? 0 : 10 })}
              className={`rounded-xl border px-3 py-2 font-medium transition ${
                input.atkD >= 10
                  ? "border-sky-400 bg-sky-500/20 text-sky-200"
                  : "border-slate-700 bg-[#090d16] text-slate-400"
              }`}
            >
              전설 대군기 (+10%)
            </button>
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
        </div>

        {/* Step 3: 상대(적) 프리셋 & 핵심 3스탯 */}
        <div className="grid grid-cols-1 gap-4 border-t border-slate-800/80 pt-4 sm:grid-cols-2">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-amber-300">
              4. 타겟(적) 선택
            </div>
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

          <div className="grid grid-cols-3 gap-2.5">
            <NumField
              label="스킬 계수"
              value={input.skillCoefPct}
              onChange={(v) => patch({ skillCoefPct: v })}
              step={10}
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
          </div>
        </div>

        {/* 상세 설정 접기/펼치기 */}
        <div className="border-t border-slate-800/80 pt-3">
          <button
            onClick={() => setShowAdvanced((v) => !v)}
            className="flex w-full items-center justify-between rounded-xl bg-[#090d16] px-4 py-2.5 text-xs font-semibold text-slate-300 hover:text-amber-300"
          >
            <span>상세 스탯 설정 (A×B×C×D×AD 곱연산 · 쿨감 · 방관 · 방어상수)</span>
            <span>{showAdvanced ? "▲ 접기" : "▼ 펼치기"}</span>
          </button>

          {showAdvanced && (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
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
            </div>
          )}
        </div>
      </div>
    </div>
  );
}