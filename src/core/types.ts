import { z } from "zod";

export const NOTE_CATEGORIES = [
  "dev_tip",
  "app_idea",
  "ui_ux",
  "study",
  "productivity",
  "other",
] as const;

export type NoteCategory = (typeof NOTE_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<NoteCategory, string> = {
  dev_tip: "개발 팁",
  app_idea: "앱 아이디어",
  ui_ux: "UI/UX",
  study: "공부·지식",
  productivity: "생산성",
  other: "기타",
};

export const SOURCE_PLATFORMS = [
  "instagram_reels",
  "youtube_shorts",
  "other",
] as const;

export type SourcePlatform = (typeof SOURCE_PLATFORMS)[number];

export const CreateNoteInputSchema = z
  .object({
    url: z.string().trim().url().optional().or(z.literal("")),
    rawText: z.string().trim().optional().default(""),
    mediaBase64: z.string().optional(),
    mediaMimeType: z.string().optional(),
  })
  .refine(
    (data) =>
      Boolean(data.url) ||
      data.rawText.length >= 5 ||
      (Boolean(data.mediaBase64) && Boolean(data.mediaMimeType)),
    {
      message: "릴스/쇼츠 URL, 5자 이상의 메모, 또는 영상·스크린샷을 입력해 주세요.",
    }
  );

export type CreateNoteInput = z.infer<typeof CreateNoteInputSchema>;

export const StructuredNoteSchema = z.object({
  title: z.string().min(2).max(120),
  category: z.enum(NOTE_CATEGORIES),
  summary: z.string().min(5).max(500),
  markdownContent: z.string().min(10),
  appIdeaHook: z.string().max(400).default(""),
  tags: z.array(z.string().min(1).max(30)).max(5).default([]),
});

export type StructuredNote = z.infer<typeof StructuredNoteSchema>;

export interface NoteRecord extends StructuredNote {
  id: string;
  sourceUrl: string | null;
  sourcePlatform: SourcePlatform;
  rawInput: string;
  createdAt: string;
}
