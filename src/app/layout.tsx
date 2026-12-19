import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import "./globals.css";

export const metadata: Metadata = {
  title: "삼국지고 공략 DB | 장수 도감 · 덱 시뮬레이터 · 데미지 계산기",
  description: "삼국지고 장수·전용장비 도감, 특성 시너지 덱 시뮬레이터, 스탯/데미지 계산기",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" className="dark">
      <head>
        <link
          rel="stylesheet"
          as="style"
          crossOrigin="anonymous"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col">
        <Navbar />
        <main className="mx-auto w-full max-w-6xl flex-1 px-3.5 py-4 pb-24 sm:px-4 md:py-6 md:pb-8">
          {children}
        </main>
        <footer className="hidden border-t border-slate-800/60 py-6 text-center text-xs text-slate-500 md:block">
          삼국지고 비공식 공략 DB · 게임 내 데이터 기준
        </footer>
      </body>
    </html>
  );
}