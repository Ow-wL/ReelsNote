import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ReelsNote — 릴스·쇼츠 AI 지식 서재",
  description:
    "인스타 릴스와 유튜브 쇼츠 속 정보를 장르·폴더별 필기 노트로 정리하고, 서로 엮어 앱 아이디어와 기획서로 발전시키는 개인 지식 아카이브",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#F9F7F3",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <head>
        <link
          rel="stylesheet"
          as="style"
          crossOrigin="anonymous"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body className="min-h-screen bg-[#F9F7F3] font-sans text-[#181614] antialiased selection:bg-[#FBF0C4] selection:text-[#181614]">
        {children}
      </body>
    </html>
  );
}
