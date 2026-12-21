import { describe, expect, it } from "vitest";
import { extractPreviewBullets, findRelatedNotes } from "../relations";
import type { NoteRecord } from "../types";

const mockNotes: NoteRecord[] = [
  {
    id: "1",
    title: "Next.js App Router 캐싱 패턴",
    category: "dev_tip",
    summary: "revalidateTag로 폴더 목록 캐싱을 최적화합니다.",
    markdownContent: "## 핵심 내용\n- `React.cache()`로 중복 제거\n- **revalidateTag** 정밀 갱신",
    appIdeaHook: "모바일 탭 전환 속도 개선",
    tags: ["NextJS", "캐싱"],
    sourceUrl: null,
    sourcePlatform: "youtube_shorts",
    rawInput: "",
    folderId: "f1",
    createdAt: "2026-12-19T00:00:00Z",
  },
  {
    id: "2",
    title: "모바일 공유 시트 캐싱 최적화",
    category: "ui_ux",
    summary: "공유 시트 직후 캐싱을 갱신합니다.",
    markdownContent: "- 500ms 토스트 응답",
    appIdeaHook: "수집 경험 개선",
    tags: ["캐싱", "모바일"],
    sourceUrl: null,
    sourcePlatform: "instagram_reels",
    rawInput: "",
    folderId: "f2",
    createdAt: "2026-12-19T00:00:00Z",
  },
  {
    id: "3",
    title: "요리 레시피 정리",
    category: "other",
    summary: "간단한 파스타 레시피",
    markdownContent: "- 면 삶기",
    appIdeaHook: "",
    tags: ["요리"],
    sourceUrl: null,
    sourcePlatform: "other",
    rawInput: "",
    folderId: "f3",
    createdAt: "2026-12-19T00:00:00Z",
  },
];

describe("relations", () => {
  it("공통 태그와 키워드가 있는 노트를 최우선 연결 노트로 추천한다", () => {
    const related = findRelatedNotes(mockNotes[0], mockNotes, 2);
    expect(related.length).toBe(2);
    expect(related[0].note.id).toBe("2");
    expect(related[0].bridge).toContain("#캐싱");
  });

  it("마크다운 본문에서 카드 미리보기 불릿을 깔끔하게 추출한다", () => {
    const bullets = extractPreviewBullets(mockNotes[0].markdownContent, 2);
    expect(bullets).toEqual([
      "React.cache()로 중복 제거",
      "revalidateTag 정밀 갱신",
    ]);
  });
});
