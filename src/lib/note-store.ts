import type { FolderRecord, IdeaSynthesisRecord, NoteRecord } from "@/core/types";

const DEFAULT_FOLDERS: FolderRecord[] = [
  { id: "capstone", name: "캡스톤 기획", color: "#1F4A3F", sortOrder: 1 },
  { id: "nextjs", name: "Next.js 공부", color: "#356684", sortOrder: 2 },
  { id: "ui", name: "UI 레퍼런스", color: "#B35A1B", sortOrder: 3 },
  { id: "ai", name: "AI 에이전트", color: "#6E4E82", sortOrder: 4 },
];

const globalForNotes = globalThis as unknown as {
  __reelsnote_memory_notes__?: NoteRecord[];
  __reelsnote_memory_folders__?: FolderRecord[];
  __reelsnote_memory_syntheses__?: IdeaSynthesisRecord[];
};

export function getMemoryNotes(): NoteRecord[] {
  if (!globalForNotes.__reelsnote_memory_notes__) {
    globalForNotes.__reelsnote_memory_notes__ = [];
  }
  return globalForNotes.__reelsnote_memory_notes__;
}

export function getMemoryFolders(): FolderRecord[] {
  if (!globalForNotes.__reelsnote_memory_folders__) {
    globalForNotes.__reelsnote_memory_folders__ = [...DEFAULT_FOLDERS];
  }
  return globalForNotes.__reelsnote_memory_folders__;
}

export function getMemorySyntheses(): IdeaSynthesisRecord[] {
  if (!globalForNotes.__reelsnote_memory_syntheses__) {
    globalForNotes.__reelsnote_memory_syntheses__ = [];
  }
  return globalForNotes.__reelsnote_memory_syntheses__;
}

export interface SupabaseNoteRow {
  id: string;
  title: string;
  category: NoteRecord["category"];
  summary: string;
  markdown_content: string;
  app_idea_hook: string;
  tags: string[];
  source_url: string | null;
  source_platform: NoteRecord["sourcePlatform"];
  raw_input: string;
  folder_id?: string | null;
  user_memo?: string | null;
  created_at: string;
}

export function mapRowToNote(row: SupabaseNoteRow): NoteRecord {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    summary: row.summary,
    markdownContent: row.markdown_content,
    appIdeaHook: row.app_idea_hook,
    tags: row.tags ?? [],
    sourceUrl: row.source_url,
    sourcePlatform: row.source_platform,
    rawInput: row.raw_input,
    folderId: row.folder_id ?? null,
    userMemo: row.user_memo ?? "",
    createdAt: row.created_at,
  };
}
