import { describe, expect, it } from "vitest";
import {
  buildEmbeddingText,
  generateEmbedding,
  toPgVectorLiteral,
} from "../embeddings";

describe("embeddings", () => {
  it("제목·요약·아이디어 훅·태그를 하나의 임베딩 텍스트로 조합한다", () => {
    const text = buildEmbeddingText({
      title: "Next.js 캐싱 패턴",
      summary: "revalidateTag 활용법",
      appIdeaHook: "폴더 목록 캐싱 적용",
      tags: ["NextJS", "캐싱"],
    });
    expect(text).toContain("Next.js 캐싱 패턴");
    expect(text).toContain("revalidateTag 활용법");
    expect(text).toContain("태그: NextJS, 캐싱");
  });

  it("숫자 배열을 pgvector 리터럴 문자열로 변환한다", () => {
    expect(toPgVectorLiteral([0.12345678, -0.5, 1])).toBe("[0.123457,-0.5,1]");
  });

  it("API 키가 없으면 예외 대신 null을 반환한다", async () => {
    const vec = await generateEmbedding("로그인 애니메이션 릴스", { apiKey: "" });
    expect(vec).toBeNull();
  });
});
