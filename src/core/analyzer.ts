import { GoogleGenAI, type Part } from "@google/genai";
import type { ExtractedUrlContent } from "./extractor";
import {
  NOTE_CATEGORIES,
  StructuredNoteSchema,
  type SourcePlatform,
  type StructuredNote,
} from "./types";

export interface MediaAttachment {
  mimeType: string;
  base64Data: string;
}

export interface AnalyzeNoteParams {
  sourceUrl: string | null;
  platform: SourcePlatform;
  rawText: string;
  extracted?: ExtractedUrlContent;
  media?: MediaAttachment;
  apiKey?: string;
  model?: string;
}

export interface AnalyzeNoteResult {
  note: StructuredNote;
  mode: "gemini" | "mock";
}

function buildMockNote(params: AnalyzeNoteParams): StructuredNote {
  const snippet =
    params.rawText.trim() ||
    params.extracted?.description ||
    params.extracted?.title ||
    params.sourceUrl ||
    "릴스 학습 노트";
  const shortTitle = snippet.replace(/\s+/g, " ").slice(0, 42);
  const lower = snippet.toLowerCase();

  let category: StructuredNote["category"] = "study";
  if (lower.includes("ui") || lower.includes("ux") || lower.includes("디자인")) {
    category = "ui_ux";
  } else if (
    lower.includes("앱") ||
    lower.includes("아이디어") ||
    lower.includes("서비스")
  ) {
    category = "app_idea";
  } else if (
    lower.includes("코드") ||
    lower.includes("api") ||
    lower.includes("typescript") ||
    lower.includes("react")
  ) {
    category = "dev_tip";
  }

  return StructuredNoteSchema.parse({
    title: `[초안] ${shortTitle}`,
    category,
    summary:
      "입력된 내용을 기반으로 생성된 테스트 필기 노트입니다. GEMINI_API_KEY를 설정하면 실제 AI 구조화 노트가 생성됩니다.",
    markdownContent: [
      "## 핵심 정리",
      `- 원본 플랫폼: \`${params.platform}\``,
      params.sourceUrl ? `- 원본 링크: ${params.sourceUrl}` : null,
      `- 원문 메모: ${snippet}`,
      "",
      "## 실행 체크리스트",
      "- [ ] 핵심 개념을 내 프로젝트에 적용해 볼 지점 표시하기",
      "- [ ] 관련 태그 보완하기",
    ]
      .filter((line): line is string => line !== null)
      .join("\n"),
    appIdeaHook:
      "이 패턴을 다음 사이드 프로젝트의 온보딩 또는 핵심 인터랙션 실험으로 적용해 볼 수 있습니다.",
    tags: [params.platform === "instagram_reels" ? "릴스" : "쇼츠", "학습노트"],
  });
}

function extractJsonBlock(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) {
    return fenced[1].trim();
  }
  const firstBrace = text.indexOf("{");
  const lastBrace = text.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return text.slice(firstBrace, lastBrace + 1);
  }
  return text.trim();
}

export async function analyzeReelToNote(
  params: AnalyzeNoteParams
): Promise<AnalyzeNoteResult> {
  const hasRealContent =
    params.rawText.trim().length > 0 ||
    Boolean(params.media) ||
    Boolean(params.extracted?.youtubeWatchUrl) ||
    Boolean(params.extracted?.description) ||
    Boolean(params.extracted?.title);

  if (!hasRealContent) {
    if (params.platform === "instagram_reels") {
      throw new Error(
        "인스타그램 릴스는 플랫폼 차단 정책으로 URL만으로는 내용을 읽을 수 없어요. 릴스 캡션을 붙여넣거나 화면 캡처·영상을 함께 첨부해 주세요."
      );
    }
    throw new Error(
      "링크에서 영상 내용을 가져오지 못했어요. 핵심 메모나 스크린샷·영상을 함께 첨부해 주세요."
    );
  }

  const apiKey = params.apiKey ?? process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    return { note: buildMockNote(params), mode: "mock" };
  }

  const ai = new GoogleGenAI({ apiKey });
  const model =
    params.model ?? process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";

  const contextLines = [
    "당신은 짧은 영상(유튜브 쇼츠, 인스타 릴스)의 실제 내용을 개발자·학습자용 필기 노트로 정리하는 AI 아키비스트입니다.",
    "반드시 제공된 영상, 이미지, 메타데이터, 텍스트에 실제로 등장하는 사실과 내용만 바탕으로 정리하세요. 없는 내용을 지어내거나 일반적인 템플릿으로 채우지 마세요.",
    "반드시 아래 JSON 객체 하나만 반환하세요.",
    "",
    `허용된 category 값: ${NOTE_CATEGORIES.join(", ")}`,
    "JSON 스키마:",
    "{",
    '  "title": "영상의 실제 주제가 드러나는 간결한 한국어 제목 (2~60자)",',
    '  "category": "허용된 category 중 하나",',
    '  "summary": "영상의 핵심 내용을 2~3문장으로 정확히 요약",',
    '  "markdownContent": "## 핵심 내용\\n- ...\\n\\n## 상세 필기\\n- ...\\n\\n## 적용 포인트\\n- ... 형식의 구체적인 한국어 마크다운 필기 노트",',
    '  "appIdeaHook": "추후 앱/서비스를 개발할 때 이 영상의 아이디어나 기술을 어떻게 써먹을 수 있는지 1~2문장",',
    '  "tags": ["키워드1", "키워드2", "키워드3"]',
    "}",
    "",
    `[플랫폼]: ${params.platform}`,
    params.sourceUrl ? `[URL]: ${params.sourceUrl}` : null,
    params.extracted?.title ? `[추출된 제목]: ${params.extracted.title}` : null,
    params.extracted?.author ? `[작성자/채널]: ${params.extracted.author}` : null,
    params.extracted?.description
      ? `[추출된 설명/캡션]:\n${params.extracted.description}`
      : null,
    params.rawText.trim()
      ? `[사용자 추가 메모/캡션]:\n${params.rawText.trim()}`
      : null,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");

  const parts: Part[] = [];

  if (params.extracted?.youtubeWatchUrl) {
    parts.push({
      fileData: {
        fileUri: params.extracted.youtubeWatchUrl,
        mimeType: "video/*",
      },
    });
  }

  if (params.media) {
    parts.push({
      inlineData: {
        mimeType: params.media.mimeType,
        data: params.media.base64Data,
      },
    });
  }

  parts.push({ text: contextLines });

  const response = await ai.models.generateContent({
    model,
    contents: [{ role: "user", parts }],
    config: {
      responseMimeType: "application/json",
    },
  });

  const rawOutput = response.text ?? "";
  const parsedJson = JSON.parse(extractJsonBlock(rawOutput));
  const validated = StructuredNoteSchema.parse(parsedJson);

  return { note: validated, mode: "gemini" };
}
