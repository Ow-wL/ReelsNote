import type { NoteRecord } from "@/core/types";

const globalForNotes = globalThis as unknown as {
  __reelsnote_memory_notes__?: NoteRecord[];
};

export function getMemoryNotes(): NoteRecord[] {
  if (!globalForNotes.__reelsnote_memory_notes__) {
    globalForNotes.__reelsnote_memory_notes__ = [];
  }
  return globalForNotes.__reelsnote_memory_notes__;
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
