import { GoogleGenAI } from "@google/genai";

export const EMBEDDING_DIMENSION = 768;

export interface EmbeddingSource {
  title: string;
  summary: string;
  appIdeaHook?: string;
  tags?: string[];
}

export function buildEmbeddingText(source: EmbeddingSource): string {
  return [
    source.title.trim(),
    source.summary.trim(),
    source.appIdeaHook?.trim() || "",
    source.tags && source.tags.length > 0 ? `태그: ${source.tags.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function toPgVectorLiteral(values: number[]): string {
  return `[${values.map((v) => Number(v.toFixed(6))).join(",")}]`;
}

export async function generateEmbedding(
  text: string,
  options?: { apiKey?: string; model?: string }
): Promise<number[] | null> {
  const cleaned = text.trim();
  if (!cleaned) return null;

  const apiKey = options?.apiKey ?? process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    return null;
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const model =
      options?.model ??
      process.env.GEMINI_EMBEDDING_MODEL ??
      "gemini-embedding-001";

    const response = await ai.models.embedContent({
      model,
      contents: cleaned,
      config: {
        outputDimensionality: EMBEDDING_DIMENSION,
      },
    });

    const values = response.embeddings?.[0]?.values;
    if (!values || values.length !== EMBEDDING_DIMENSION) {
      return null;
    }
    return values;
  } catch {
    // 임베딩 실패가 노트 저장/검색 자체를 막지 않도록 안전 폴백
    return null;
  }
}
