import { describe, expect, it } from "vitest";
import { analyzeReelToNote } from "../analyzer";
import { StructuredNoteSchema } from "../types";

describe("analyzeReelToNote", () => {
  it("falls back to structured mock note when GEMINI_API_KEY is absent", async () => {
    const result = await analyzeReelToNote({
      sourceUrl: null,
      platform: "instagram_reels",
      rawText: "Next.js와 Supabase로 사이드 프로젝트 앱 아이디어 빠르게 배포하는 팁",
      apiKey: "",
    });

    expect(result.mode).toBe("mock");
    expect(result.note.category).toBe("app_idea");
    expect(() => StructuredNoteSchema.parse(result.note)).not.toThrow();
    expect(result.note.markdownContent).toContain("## 핵심 정리");
  });

  it("refuses to hallucinate when Instagram Reel has no extracted or user content", async () => {
    await expect(
      analyzeReelToNote({
        sourceUrl: null,
        platform: "instagram_reels",
        rawText: "",
        extracted: { blocked: true },
        apiKey: "",
      })
    ).rejects.toThrow("인스타그램 릴스");
  });
});
