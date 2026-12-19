"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "도감", fullLabel: "장수 도감", icon: "📖" },
  { href: "/deck", label: "덱 시뮬", fullLabel: "덱 시뮬레이터", icon: "⚔️" },
  { href: "/calc", label: "계산기", fullLabel: "데미지 계산기", icon: "🧮" },
];

export default function Navbar() {
  const pathname = usePathname();

  return (
    <>
      {/* 상단 헤더 */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#090d16]/90 backdrop-blur-md">
        <div className="mx-auto flex h-13 max-w-6xl items-center justify-between px-4 md:h-14">
          <Link href="/" className="flex items-center gap-2 font-bold tracking-tight">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-400" />
            <span className="text-base text-slate-100">삼국지고 DB</span>
          </Link>

          {/* PC 전용 상단 탭 */}
          <nav className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-amber-500/15 text-amber-300"
                      : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-100"
                  }`}
                >
                  {item.fullLabel}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      {/* 모바일 전용 하단 고정 탭바 */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-800/90 bg-[#090d16]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] md:hidden">
        <div className="grid h-15 grid-cols-3">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors active:scale-95 ${
                  active ? "text-amber-300" : "text-slate-400"
                }`}
              >
                <span className="text-base leading-none">{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}