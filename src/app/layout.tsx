import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ReelsNote — 릴스·쇼츠 AI 지식 아카이브",
  description:
    "인스타 릴스와 유튜브 쇼츠 속 정보를 장르별 필기 노트와 앱 개발 아이디어로 구조화하는 AI 지식 보관함",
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
      <body className="min-h-screen bg-[#070913] font-sans text-slate-100 antialiased selection:bg-fuchsia-500/30 selection:text-fuchsia-100">
        {children}
      </body>
    </html>
  );
}
