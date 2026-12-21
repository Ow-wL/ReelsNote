import { GoogleGenAI } from "@google/genai";
import {
  CATEGORY_LABELS,
  SynthesizedIdeaSchema,
  type NoteCategory,
  type SynthesizedIdea,
} from "./types";

export interface SynthesisSourceNote {
  id: string;
  title: string;
  category: NoteCategory;
  summary: string;
  appIdeaHook: string;
  tags: string[];
}

export interface SynthesizeParams {
  notes: SynthesisSourceNote[];
  apiKey?: string;
  model?: string;
}

export interface SynthesizeResult {
  idea: SynthesizedIdea;
  mode: "gemini" | "fallback";
}

function extractJsonBlock(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) return fenced[1].trim();
  const first = text.indexOf("{");
  const last = text.lastIndexOf("}");
  if (first !== -1 && last > first) return text.slice(first, last + 1);
  return text.trim();
}

export function buildFallbackSynthesis(notes: SynthesisSourceNote[]): SynthesizedIdea {
  const titles = notes.map((n) => n.title.slice(0, 18)).join(" × ");
  const categories = Array.from(new Set(notes.map((n) => CATEGORY_LABELS[n.category]))).join(" + ");
  const bullets = notes.slice(0, 4).map((n) => {
    const hook = n.appIdeaHook.trim() || n.summary.trim();
    return `[${CATEGORY_LABELS[n.category]}] ${hook}`;
  });

  const prdMarkdown = [
    `# ${titles} 통합 기획서 초안`,
    "",
    "## 1. 결합 배경 및 핵심 인사이트",
    `${notes.length}개의 저장된 릴스(${categories})를 하나의 실행 흐름으로 엮어 도출한 MVP 컨셉입니다.`,
    "",
    "## 2. 출처별 핵심 적용 포인트",
    ...bullets.map((b) => `- ${b}`),
    "",
    "## 3. 다음 액션",
    "- [ ] 핵심 사용자 시나리오 1개로 범위 좁히기",
    "- [ ] 선택한 릴스의 UI·기술 패턴을 프로토타입에 반영하기",
  ].join("\n");

  return SynthesizedIdeaSchema.parse({
    title: `${categories} 기반 통합 실행 컨셉`,
    bridgeSummary: `선택하신 ${notes.length}개의 릴스(${notes.map((n) => `'${n.title.slice(0, 22)}'`).join(", ")})를 교차 연결했습니다. 각 영상의 핵심 요약과 아이디어 훅을 한 흐름으로 묶어 바로 적용할 수 있는 실행 인사이트를 도출했습니다.`,
    synthesizedBullets: bullets.length >= 2 ? bullets : [...bullets, "출처 노트의 체크리스트를 실행 단위로 연결"],
    mvpPitch: `선택된 ${notes.length}개 릴스의 강점을 결합한 1차 프로토타입 범위로 즉시 검증해 볼 수 있습니다.`,
    recommendedStack: ["Next.js 15", "TypeScript", "Supabase", "Gemini API"],
    prdMarkdown,
  });
}

export async function synthesizeNotesToIdea(
  params: SynthesizeParams
): Promise<SynthesizeResult> {
  if (params.notes.length < 2) {
    throw new Error("내용 엮기는 최소 2개 이상의 노트가 필요합니다.");
  }

  const apiKey = params.apiKey ?? process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    return { idea: buildFallbackSynthesis(params.notes), mode: "fallback" };
  }

  const ai = new GoogleGenAI({ apiKey });
  const model = params.model ?? process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";

  const prompt = [
    "당신은 사용자가 저장한 여러 개의 릴스·쇼츠 필기 노트를 하나의 독창적인 통합 요약과 실행 가능한 앱/서비스 기획 초안으로 엮어내는 프로덕트 스트래티지스트입니다.",
    "반드시 제공된 노트들의 실제 내용만 근거로 교차 연결점을 찾으세요.",
    "반드시 아래 JSON 객체 하나만 반환하세요.",
    "",
    "JSON 스키마:",
    "{",
    '  "title": "엮어진 통합 컨셉의 강렬하고 명확한 한국어 제목 (10~60자)",',
    '  "bridgeSummary": "선택된 노트들이 어떻게 서로 맞물려 시너지를 내는지 2~3문장으로 명쾌하게 설명",',
    '  "synthesizedBullets": ["엮어서 바로 실행할 구체적 포인트 1", "포인트 2", "포인트 3"],',
    '  "mvpPitch": "1차 MVP로 가장 먼저 검증할 핵심 가치 1문장",',
    '  "recommendedStack": ["기술1", "기술2", "기술3"],',
    '  "prdMarkdown": "# 제목\\n\\n## 핵심 문제 & 해결\\n... 형식의 간결한 한국어 PRD 초안"',
    "}",
    "",
    "=== 선택된 노트 목록 ===",
    ...params.notes.map(
      (n, i) =>
        `[${i + 1}] 제목: ${n.title}\n장르: ${CATEGORY_LABELS[n.category]}\n요약: ${n.summary}\n아이디어 훅: ${n.appIdeaHook}\n태그: ${n.tags.join(", ")}`
    ),
  ].join("\n");

  const response = await ai.models.generateContent({
    model,
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    config: { responseMimeType: "application/json" },
  });

  const raw = response.text ?? "";
  const parsed = JSON.parse(extractJsonBlock(raw));
  const validated = SynthesizedIdeaSchema.parse(parsed);
  return { idea: validated, mode: "gemini" };
}
