"use client";

import { useMemo, useState } from "react";
import {
  GRADE_ORDER,
  Unit,
  getGradeMeta,
  tCamp,
  tRange,
  tRole,
  tTendency,
} from "@/types/db";

interface Props {
  units: Unit[];
}

function UnitIcon({
  icon,
  alt,
  size = "md",
}: {
  icon: string;
  alt: string;
  size?: "sm" | "md" | "lg";
}) {
  const [failed, setFailed] = useState(false);
  const dim =
    size === "lg" ? "h-20 w-20" : size === "sm" ? "h-10 w-10" : "h-14 w-14";

  if (!icon || failed) {
    return (
      <div
        className={`${dim} flex shrink-0 items-center justify-center rounded-xl border border-slate-700/70 bg-slate-800/80 text-xs font-semibold text-slate-400`}
      >
        {alt.slice(0, 2)}
      </div>
    );
  }

  return (
    <img
      src={`/icons/${icon}.png`}
      alt={alt}
      onError={() => setFailed(true)}
      className={`${dim} shrink-0 rounded-xl border border-slate-700/70 bg-slate-900/90 object-cover`}
    />
  );
}

export default function UnitEncyclopedia({ units }: Props) {
  const [query, setQuery] = useState("");
  const [gradeFilter, setGradeFilter] = useState<string>("ALL");
  const [campFilter, setCampFilter] = useState<string>("ALL");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [tendencyFilter, setTendencyFilter] = useState<string>("ALL");
  const [onlyWithUnique, setOnlyWithUnique] = useState(false);
  const [sortBy, setSortBy] = useState<"grade" | "cost" | "name">("grade");
  const [selected, setSelected] = useState<Unit | null>(null);

  const filterOptions = useMemo(() => {
    const grades = Array.from(new Set(units.map((u) => u.grade))).sort(
      (a, b) => (GRADE_ORDER[b] ?? 0) - (GRADE_ORDER[a] ?? 0)
    );
    const camps = Array.from(new Set(units.map((u) => u.camp).filter(Boolean)));
    const roles = Array.from(new Set(units.map((u) => u.role).filter(Boolean)));
    const tendencies = Array.from(
      new Set(units.flatMap((u) => u.tendency).filter(Boolean))
    );
    return { grades, camps, roles, tendencies };
  }, [units]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return units
      .filter((u) => {
        if (u.skillNames.length === 0) return false;
        if (gradeFilter !== "ALL" && u.grade !== gradeFilter) return false;
        if (campFilter !== "ALL" && u.camp !== campFilter) return false;
        if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
        if (tendencyFilter !== "ALL" && !u.tendency.includes(tendencyFilter)) {
          return false;
        }
        if (onlyWithUnique && !u.uniqueEquipment) return false;
        if (q) {
          const hay = [
            u.name,
            ...u.skillNames,
            ...u.skillDescs,
            u.uniqueEquipment?.name ?? "",
            ...(u.uniqueEquipment?.skillDescs ?? []),
          ]
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "grade") {
          const diff = (GRADE_ORDER[b.grade] ?? 0) - (GRADE_ORDER[a.grade] ?? 0);
          if (diff !== 0) return diff;
          return b.cost - a.cost || a.name.localeCompare(b.name, "ko");
        }
        if (sortBy === "cost") {
          return b.cost - a.cost || a.name.localeCompare(b.name, "ko");
        }
        return a.name.localeCompare(b.name, "ko");
      });
  }, [
    units,
    query,
    gradeFilter,
    campFilter,
    roleFilter,
    tendencyFilter,
    onlyWithUnique,
    sortBy,
  ]);

  const resetFilters = () => {
    setQuery("");
    setGradeFilter("ALL");
    setCampFilter("ALL");
    setRoleFilter("ALL");
    setTendencyFilter("ALL");
    setOnlyWithUnique(false);
  };

  return (
    <div className="space-y-5">
      {/* 상단 헤더 */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-100">
            장수 도감
          </h1>
          <p className="text-sm text-slate-400">
            전체 {units.length}명 중{" "}
            <span className="font-semibold text-amber-300">
              {filtered.length}명
            </span>{" "}
            표시
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as "grade" | "cost" | "name")
            }
            className="rounded-lg border border-slate-700/80 bg-[#111827] px-3 py-2 text-xs text-slate-200 focus:border-amber-400 focus:outline-none"
          >
            <option value="grade">등급 높은 순</option>
            <option value="cost">기(Cost) 높은 순</option>
            <option value="name">이름순</option>
          </select>
          <button
            onClick={resetFilters}
            className="rounded-lg border border-slate-700/80 bg-[#111827] px-3 py-2 text-xs text-slate-300 hover:border-slate-500 hover:text-white"
          >
            초기화
          </button>
        </div>
      </div>

      {/* 검색 및 필터 바 */}
      <div className="space-y-3 rounded-2xl border border-slate-800/80 bg-[#0f1624] p-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="장수 이름, 스킬 효과(예: 출조, 넉백, 취약), 전용장비 검색..."
            className="w-full rounded-xl border border-slate-700/80 bg-[#090d16] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
          />
          <label className="flex shrink-0 cursor-pointer select-none items-center gap-2 rounded-xl border border-slate-700/80 bg-[#090d16] px-3.5 py-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={onlyWithUnique}
              onChange={(e) => setOnlyWithUnique(e.target.checked)}
              className="accent-amber-400"
            />
            전용장비 보유 장수만
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <select
            value={gradeFilter}
            onChange={(e) => setGradeFilter(e.target.value)}
            className="rounded-xl border border-slate-700/80 bg-[#090d16] px-3 py-2 text-xs text-slate-200 focus:border-amber-400 focus:outline-none"
          >
            <option value="ALL">등급: 전체</option>
            {filterOptions.grades.map((g) => (
              <option key={g} value={g}>
                {getGradeMeta(g).label} ({g})
              </option>
            ))}
          </select>

          <select
            value={campFilter}
            onChange={(e) => setCampFilter(e.target.value)}
            className="rounded-xl border border-slate-700/80 bg-[#090d16] px-3 py-2 text-xs text-slate-200 focus:border-amber-400 focus:outline-none"
          >
            <option value="ALL">진영: 전체</option>
            {filterOptions.camps.map((c) => (
              <option key={c} value={c}>
                {tCamp(c)}
              </option>
            ))}
          </select>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-xl border border-slate-700/80 bg-[#090d16] px-3 py-2 text-xs text-slate-200 focus:border-amber-400 focus:outline-none"
          >
            <option value="ALL">역할: 전체</option>
            {filterOptions.roles.map((r) => (
              <option key={r} value={r}>
                {tRole(r)}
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
      </div>

      {/* 장수 카드 그리드 */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-800/80 bg-[#0f1624] py-16 text-center text-sm text-slate-400">
          조건에 맞는 장수가 없습니다.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((unit) => {
            const gm = getGradeMeta(unit.grade);
            return (
              <button
                key={unit.id}
                onClick={() => setSelected(unit)}
                className={`group flex flex-col gap-3 rounded-2xl border bg-[#0f1624] p-4 text-left transition-all hover:-translate-y-0.5 hover:bg-[#131c2e] active:scale-[0.99] ${gm.border}`}
              >
                <div className="flex items-start gap-3">
                  <UnitIcon icon={unit.icon} alt={unit.name} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${gm.badge}`}
                      >
                        {gm.label}
                      </span>
                      <span className="truncate text-base font-bold text-slate-100 group-hover:text-amber-300">
                        {unit.name}
                      </span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                      <span>{tCamp(unit.camp)}</span>
                      <span>·</span>
                      <span>{tRole(unit.role)}</span>
                      <span>·</span>
                      <span>{tRange(unit.range)}</span>
                      <span>·</span>
                      <span className="font-medium text-amber-300">
                        기 {unit.cost}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-1">
                      {unit.tendency.map((t) => (
                        <span
                          key={t}
                          className="rounded-md bg-slate-800/90 px-2 py-0.5 text-[11px] text-slate-300"
                        >
                          #{tTendency(t)}
                        </span>
                      ))}
                      {unit.uniqueEquipment && (
                        <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                          전무: {unit.uniqueEquipment.name}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {unit.skillNames[0] && (
                  <p className="line-clamp-2 border-t border-slate-800/80 pt-2.5 text-xs leading-relaxed text-slate-400">
                    <span className="font-semibold text-slate-200">
                      [{unit.skillNames[0]}]
                    </span>{" "}
                    {unit.skillDescs[0] ?? ""}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* 장수 상세 모달 (모바일: 바텀시트 / PC: 중앙 모달) */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border-t border-slate-700/80 bg-[#0f1624] p-5 pb-10 shadow-2xl sm:rounded-2xl sm:border sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 모바일 상단 드래그 핸들 바 */}
            <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-slate-700 sm:hidden" />

            {/* 모달 헤더 */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div className="flex items-center gap-4">
                <UnitIcon icon={selected.icon} alt={selected.name} size="lg" />
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded border px-2 py-0.5 text-xs font-semibold ${
                        getGradeMeta(selected.grade).badge
                      }`}
                    >
                      {getGradeMeta(selected.grade).label}
                    </span>
                    <h2 className="text-xl font-bold text-white">
                      {selected.name}
                    </h2>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span>진영: {tCamp(selected.camp)}</span>
                    <span>·</span>
                    <span>역할: {tRole(selected.role)}</span>
                    <span>·</span>
                    <span>사거리: {tRange(selected.range)}</span>
                    <span>·</span>
                    <span className="font-semibold text-amber-300">
                      기 {selected.cost}
                    </span>
                    <span>·</span>
                    <span>쿨타임 {selected.cooltime}초</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {selected.tendency.map((t) => (
                      <span
                        key={t}
                        className="rounded-md bg-slate-800 px-2 py-0.5 text-xs text-slate-200"
                      >
                        #{tTendency(t)}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <button
                onClick={() => setSelected(null)}
                className="rounded-lg px-2.5 py-1 text-sm text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                ✕
              </button>
            </div>

            {/* 스킬 목록 */}
            <div className="mt-5 space-y-3">
              <h3 className="text-sm font-bold text-amber-300">보유 스킬</h3>
              {selected.skillNames.map((name, idx) => (
                <div
                  key={`${name}-${idx}`}
                  className="rounded-xl border border-slate-800 bg-[#090d16] p-3.5"
                >
                  <div className="text-sm font-semibold text-slate-100">
                    {name}
                  </div>
                  <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-300">
                    {selected.skillDescs[idx] ?? ""}
                  </p>
                </div>
              ))}
            </div>

            {/* 액티브 스킬 레벨별 계수 */}
            {selected.activeSkills.some((s) => s.levelPoints.length > 0) && (
              <div className="mt-5 space-y-2">
                <h3 className="text-sm font-bold text-amber-300">
                  레벨별 계수 변화
                </h3>
                {selected.activeSkills
                  .filter((s) => s.levelPoints.length > 0)
                  .map((sk) => (
                    <div
                      key={sk.skillId}
                      className="overflow-x-auto rounded-xl border border-slate-800 bg-[#090d16] p-3"
                    >
                      <div className="mb-2 text-xs text-slate-400">
                        항목:{" "}
                        <span className="font-semibold text-slate-200">
                          {sk.levelStat}
                        </span>
                        {sk.buffPerEffect && (
                          <span className="ml-2 text-amber-300">
                            · 조건부: {sk.buffPerEffect}
                          </span>
                        )}
                      </div>
                      <table className="w-full text-center text-xs">
                        <thead>
                          <tr className="border-b border-slate-800 text-slate-400">
                            <th className="py-1.5 pr-2 text-left">레벨</th>
                            {sk.levelPoints.map((lv) => (
                              <th key={lv} className="px-2 py-1.5">
                                Lv.{lv}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          <tr className="text-slate-200">
                            <td className="py-1.5 pr-2 text-left text-slate-400">
                              수치
                            </td>
                            {sk.levelValues.map((val, i) => (
                              <td key={i} className="px-2 py-1.5 font-medium">
                                {val}
                              </td>
                            ))}
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  ))}
              </div>
            )}

            {/* 전용 장비 */}
            {selected.uniqueEquipment && (
              <div className="mt-5 space-y-3 border-t border-slate-800 pt-5">
                <div className="flex items-center gap-3">
                  <UnitIcon
                    icon={selected.uniqueEquipment.icon}
                    alt={selected.uniqueEquipment.name}
                    size="sm"
                  />
                  <div>
                    <div className="text-xs font-semibold text-amber-400">
                      전용 장비
                    </div>
                    <div className="text-base font-bold text-white">
                      {selected.uniqueEquipment.name}
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  {selected.uniqueEquipment.skillNames.map((sname, idx) => (
                    <div
                      key={`${sname}-${idx}`}
                      className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3"
                    >
                      <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                        <span>
                          {selected.uniqueEquipment?.levelPoints[idx]
                            ? `${selected.uniqueEquipment.levelPoints[idx]}성 해금`
                            : `효과 ${idx + 1}`}
                        </span>
                        <span className="text-slate-100">{sname}</span>
                      </div>
                      <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-300">
                        {selected.uniqueEquipment?.skillDescs[idx] ?? ""}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
