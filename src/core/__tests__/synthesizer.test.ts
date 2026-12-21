import { describe, expect, it } from "vitest";
import { buildFallbackSynthesis, synthesizeNotesToIdea } from "../synthesizer";

describe("synthesizeNotesToIdea", () => {
  const sampleNotes = [
    {
      id: "n1",
      title: "Next.js revalidateTag 캐싱 패턴",
      category: "dev_tip" as const,
      summary: "태그 기반 캐싱으로 탭 전환 속도를 높입니다.",
      appIdeaHook: "폴더 카운트 캐싱에 적용 가능",
      tags: ["NextJS", "캐싱"],
    },
    {
      id: "n2",
      title: "500ms 모바일 공유 시트 UX",
      category: "ui_ux" as const,
      summary: "시청 흐름을 끊지 않는 1탭 공유 경험.",
      appIdeaHook: "수집함 토스트와 인박스 배지 적용",
      tags: ["UX", "모바일"],
    },
  ];

  it("API 키가 없으면 fallback 모드로 스키마에 맞는 통합 기획서를 반환한다", async () => {
    const result = await synthesizeNotesToIdea({
      notes: sampleNotes,
      apiKey: "",
    });
    expect(result.mode).toBe("fallback");
    expect(result.idea.title.length).toBeGreaterThan(2);
    expect(result.idea.synthesizedBullets.length).toBeGreaterThanOrEqual(2);
    expect(result.idea.prdMarkdown).toContain("#");
  });

  it("노트가 2개 미만이면 오류를 발생시킨다", async () => {
    await expect(
      synthesizeNotesToIdea({ notes: [sampleNotes[0]], apiKey: "" })
    ).rejects.toThrow(/최소 2개/);
  });

  it("buildFallbackSynthesis가 추천 기술 스택을 포함한다", () => {
    const idea = buildFallbackSynthesis(sampleNotes);
    expect(idea.recommendedStack.length).toBeGreaterThan(0);
  });
});
