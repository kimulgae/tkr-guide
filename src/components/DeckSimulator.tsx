"use client";

import { useMemo, useState } from "react";
import { analyzeDeck } from "@/lib/synergy";
import {
  GRADE_ORDER,
  SiteDB,
  Unit,
  getGradeMeta,
  tCamp,
  tRole,
  tTendency,
} from "@/types/db";

interface Props {
  units: Unit[];
  banners: SiteDB["banners"];
}

function SmallIcon({ icon, alt }: { icon: string; alt: string }) {
  const [err, setErr] = useState(false);
  if (!icon || err) {
    return (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-[11px] font-bold text-slate-400 sm:h-12 sm:w-12 sm:text-xs">
        {alt.slice(0, 2)}
      </div>
    );
  }
  return (
    <img
      src={`/icons/${icon}.png`}
      alt={alt}
      onError={() => setErr(true)}
      className="h-10 w-10 shrink-0 rounded-xl border border-slate-700 bg-slate-900 object-cover sm:h-12 sm:w-12"
    />
  );
}

export default function DeckSimulator({ units, banners }: Props) {
  const [slots, setSlots] = useState<(Unit | null)[]>([
    null,
    null,
    null,
    null,
    null,
  ]);
  const [maxCost, setMaxCost] = useState<number>(40);
  const [query, setQuery] = useState("");
  const [tendencyFilter, setTendencyFilter] = useState("ALL");
  const [gradeFilter, setGradeFilter] = useState("ALL");

  const analysis = useMemo(
    () => analyzeDeck(slots, maxCost, banners),
    [slots, maxCost, banners]
  );

  const selectedIds = useMemo(
    () => new Set(slots.filter((u): u is Unit => u !== null).map((u) => u.id)),
    [slots]
  );

  const filterOptions = useMemo(() => {
    const grades = Array.from(new Set(units.map((u) => u.grade))).sort(
      (a, b) => (GRADE_ORDER[b] ?? 0) - (GRADE_ORDER[a] ?? 0)
    );
    const tendencies = Array.from(
      new Set(units.flatMap((u) => u.tendency).filter(Boolean))
    );
    return { grades, tendencies };
  }, [units]);

  const pool = useMemo(() => {
    const q = query.trim().toLowerCase();
    return units
      .filter((u) => {
        if (gradeFilter !== "ALL" && u.grade !== gradeFilter) return false;
        if (tendencyFilter !== "ALL" && !u.tendency.includes(tendencyFilter))
          return false;
        if (q) {
          const hay = [
            u.name,
            ...u.tendency.map(tTendency),
            ...u.skillDescs,
            ...(u.uniqueEquipment?.skillDescs ?? []),
          ]
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          (GRADE_ORDER[b.grade] ?? 0) - (GRADE_ORDER[a.grade] ?? 0) ||
          b.cost - a.cost ||
          a.name.localeCompare(b.name, "ko")
      );
  }, [units, query, gradeFilter, tendencyFilter]);

  const toggleUnit = (unit: Unit) => {
    const existIdx = slots.findIndex((s) => s?.id === unit.id);
    if (existIdx !== -1) {
      const next = [...slots];
      next[existIdx] = null;
      setSlots(next);
      return;
    }
    const emptyIdx = slots.findIndex((s) => s === null);
    if (emptyIdx === -1) return;
    const next = [...slots];
    next[emptyIdx] = unit;
    setSlots(next);
  };

  const removeSlot = (idx: number) => {
    const next = [...slots];
    next[idx] = null;
    setSlots(next);
  };

  const clearDeck = () => setSlots([null, null, null, null, null]);

  const costRatio = Math.min(
    100,
    Math.round((analysis.totalCost / Math.max(1, maxCost)) * 100)
  );

  return (
    <div className="space-y-6">
      {/* 상단 헤더 */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-100">
            덱 시뮬레이터
          </h1>
          <p className="text-sm text-slate-400">
            5인 편성 시 기(Cost) 상한, 특성 5인 대군기, 상태이상 연계를 자동으로 계산합니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#0f1624] px-3 py-1.5 text-xs">
            <span className="text-slate-400">기 상한</span>
            <input
              type="number"
              min={10}
              max={60}
              value={maxCost}
              onChange={(e) => setMaxCost(Number(e.target.value) || 40)}
              className="w-12 rounded bg-[#090d16] px-1.5 py-0.5 text-center font-bold text-amber-300 focus:outline-none"
            />
            {[39, 40, 45].map((preset) => (
              <button
                key={preset}
                onClick={() => setMaxCost(preset)}
                className={`rounded px-1.5 py-0.5 text-[11px] ${
                  maxCost === preset
                    ? "bg-amber-500/20 text-amber-300"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <button
            onClick={clearDeck}
            className="rounded-xl border border-slate-700/80 bg-[#0f1624] px-3 py-2 text-xs text-slate-300 hover:border-slate-500 hover:text-white"
          >
            덱 비우기
          </button>
        </div>
      </div>

      {/* 5인 덱 슬롯 */}
      <div className="space-y-4 rounded-2xl border border-slate-800/80 bg-[#0f1624] p-3.5 sm:p-4">
        {/* 기(Cost) 게이지 */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-300">편성 기(Cost)</span>
            <span
              className={`font-bold ${
                analysis.isOverCost ? "text-rose-400" : "text-amber-300"
              }`}
            >
              {analysis.totalCost} / {maxCost}
              {analysis.isOverCost && " (상한 초과!)"}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full transition-all ${
                analysis.isOverCost ? "bg-rose-500" : "bg-amber-400"
              }`}
              style={{ width: `${costRatio}%` }}
            />
          </div>
        </div>

        {/* 슬롯 카드 5칸 (모바일 1줄 압축) */}
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5">
          {slots.map((unit, idx) => {
            if (!unit) {
              return (
                <div
                  key={idx}
                  className="flex h-20 flex-col items-center justify-center rounded-xl border border-dashed border-slate-700/80 bg-[#090d16]/60 text-[11px] text-slate-500 sm:h-28 sm:text-xs"
                >
                  <span>{idx + 1}</span>
                  <span className="mt-0.5 hidden text-[11px] text-slate-600 sm:inline">
                    아래에서 선택
                  </span>
                </div>
              );
            }
            const gm = getGradeMeta(unit.grade);
            return (
              <div
                key={unit.id}
                onClick={() => removeSlot(idx)}
                title="클릭하여 제거"
                className={`relative flex h-20 cursor-pointer flex-col items-center justify-center rounded-xl border bg-[#090d16] p-1.5 text-center transition hover:border-rose-400/70 active:scale-95 sm:h-28 sm:items-start sm:justify-between sm:p-3 sm:text-left ${gm.border}`}
              >
                <div className="flex flex-col items-center gap-1 sm:flex-row sm:gap-2.5">
                  <SmallIcon icon={unit.icon} alt={unit.name} />
                  <div className="min-w-0">
                    <div className="max-w-[56px] truncate text-[11px] font-bold text-slate-100 sm:max-w-none sm:text-sm">
                      {unit.name}
                    </div>
                    <div className="hidden text-[11px] text-slate-400 sm:block">
                      {tRole(unit.role)} ·{" "}
                      <span className="text-amber-300">기 {unit.cost}</span>
                    </div>
                  </div>
                </div>

                {/* 모바일 전용 우상단 코스트 배지 */}
                <span className="absolute right-1 top-1 rounded bg-slate-900/90 px-1 text-[9px] font-bold text-amber-300 sm:hidden">
                  {unit.cost}
                </span>

                <div className="hidden flex-wrap gap-1 sm:flex">
                  {unit.tendency.map((t) => (
                    <span
                      key={t}
                      className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300"
                    >
                      #{tTendency(t)}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 실시간 시너지 분석 대시보드 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* 좌측: 특성 & 대군기 시너지 */}
        <div className="space-y-4 rounded-2xl border border-slate-800/80 bg-[#0f1624] p-4">
          <h2 className="text-sm font-bold text-amber-300">
            특성 통일 & 대군기 시너지
          </h2>

          {analysis.tendencyCounts.length === 0 ? (
            <p className="text-xs text-slate-500">
              장수를 배치하면 특성 시너지가 표시됩니다.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {analysis.tendencyCounts.map((t) => {
                const isFive = t.count >= 5;
                return (
                  <div
                    key={t.key}
                    className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs ${
                      isFive
                        ? "border-amber-400/60 bg-amber-500/15 font-bold text-amber-200"
                        : "border-slate-700/80 bg-[#090d16] text-slate-300"
                    }`}
                  >
                    <span>#{t.label}</span>
                    <span className={isFive ? "text-amber-300" : "text-slate-400"}>
                      {t.count}명
                    </span>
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

          {/* 역할/밸런스 체크 */}
          <div className="flex flex-wrap gap-2 border-t border-slate-800/80 pt-3 text-xs">
            <span className="rounded-md bg-slate-800/80 px-2.5 py-1 text-slate-300">
              공격 {analysis.roleCounts.Attack} · 방어 {analysis.roleCounts.Defense} · 지원 {analysis.roleCounts.Support}
            </span>
            <span
              className={`rounded-md px-2.5 py-1 ${
                analysis.hasTank
                  ? "bg-emerald-500/15 text-emerald-300"
                  : "bg-slate-800 text-slate-500"
              }`}
            >
              {analysis.hasTank ? "✓ 탱커 확보" : "탱커 없음"}
            </span>
            <span
              className={`rounded-md px-2.5 py-1 ${
                analysis.hasHealer
                  ? "bg-emerald-500/15 text-emerald-300"
                  : "bg-rose-500/15 text-rose-300"
              }`}
            >
              {analysis.hasHealer ? "✓ 치유/보호막 확보" : "! 유지력(힐) 부족"}
            </span>
            <span
              className={`rounded-md px-2.5 py-1 ${
                analysis.hasKnockback
                  ? "bg-amber-500/15 text-amber-300"
                  : "bg-slate-800 text-slate-500"
              }`}
            >
              {analysis.hasKnockback ? "✓ 보스 넉백 브레이크" : "넉백 없음"}
            </span>
          </div>

          {/* 조건 충족된 특수 대군기 */}
          {analysis.activeBanners.filter((b) => b.partyCountMin > 0).length > 0 && (
            <div className="space-y-1.5 border-t border-slate-800/80 pt-3">
              <div className="text-xs font-semibold text-slate-300">
                발동 가능한 조건부 대군기
              </div>
              <div className="flex flex-wrap gap-1.5">
                {analysis.activeBanners
                  .filter((b) => b.partyCountMin > 0)
                  .slice(0, 6)
                  .map((b) => (
                    <span
                      key={b.id}
                      className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-200"
                    >
                      {b.name} (
                      {b.stats.map((s, i) => `${s} +${b.values[i]}%`).join(", ")})
                    </span>
                  ))}
              </div>
            </div>
          )}
        </div>

        {/* 우측: 4대 상태이상 & 유틸 매트릭스 */}
        <div className="space-y-3 rounded-2xl border border-slate-800/80 bg-[#0f1624] p-4">
          <h2 className="text-sm font-bold text-amber-300">
            상태이상 & 유틸 연계 매트릭스
          </h2>
          <div className="grid grid-cols-2 gap-2">
            {analysis.statusMatrix.map((item) => {
              const active = item.providers.length > 0;
              return (
                <div
                  key={item.key}
                  className={`rounded-xl border px-3 py-2 text-xs ${
                    active
                      ? item.color
                      : "border-slate-800 bg-[#090d16]/50 text-slate-600"
                  }`}
                >
                  <div className="flex items-center justify-between font-semibold">
                    <span>{item.label}</span>
                    <span>{item.providers.length}명</span>
                  </div>
                  <div className="mt-1 truncate text-[11px] opacity-90">
                    {active ? item.providers.join(", ") : "-"}
                  </div>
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
            return (
              <button
                key={unit.id}
                onClick={() => toggleUnit(unit)}
                className={`flex items-center gap-2 rounded-xl border p-2 text-left transition active:scale-[0.98] sm:gap-2.5 sm:p-2.5 ${
                  picked
                    ? "border-amber-400 bg-amber-500/15"
                    : "border-slate-800 bg-[#090d16] hover:border-slate-600"
                }`}
              >
                <SmallIcon icon={unit.icon} alt={unit.name} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <span className={`text-[10px] font-bold ${gm.text}`}>
                      {gm.label}
                    </span>
                    <span className="truncate text-xs font-bold text-slate-100">
                      {unit.name}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    {tCamp(unit.camp)} · 기 {unit.cost}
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