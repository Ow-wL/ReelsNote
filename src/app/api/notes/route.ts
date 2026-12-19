import { NextResponse } from "next/server";
import { CreateNoteInputSchema, type NoteRecord } from "@/core/types";
import { analyzeReelToNote } from "@/core/analyzer";
import { extractUrlContent } from "@/core/extractor";
import { parseSourceUrl } from "@/core/url-parser";
import { getServerSupabase } from "@/lib/supabase";

const memoryStore: NoteRecord[] = [];

interface SupabaseNoteRow {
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
  created_at: string;
}

function mapRowToNote(row: SupabaseNoteRow): NoteRecord {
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
    createdAt: row.created_at,
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category")?.trim() || "";
  const query = searchParams.get("q")?.trim().toLowerCase() || "";

  const supabase = getServerSupabase();
  if (!supabase) {
    const filtered = memoryStore.filter((note) => {
      if (category && category !== "all" && note.category !== category) {
        return false;
      }
      if (query) {
        const haystack =
          `${note.title} ${note.summary} ${note.markdownContent} ${note.appIdeaHook} ${note.tags.join(" ")}`.toLowerCase();
        return haystack.includes(query);
      }
      return true;
    });
    return NextResponse.json({ notes: filtered, storage: "memory" });
  }

  let req = supabase
    .from("notes")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);

  if (category && category !== "all") {
    req = req.eq("category", category);
  }
  if (query) {
    req = req.or(
      `title.ilike.%${query}%,summary.ilike.%${query}%,markdown_content.ilike.%${query}%,app_idea_hook.ilike.%${query}%`
    );
  }

  const { data, error } = await req;
  if (error) {
    return NextResponse.json(
      { error: `Supabase 조회 실패: ${error.message}` },
      { status: 500 }
    );
  }

  const notes = (data as SupabaseNoteRow[]).map(mapRowToNote);
  return NextResponse.json({ notes, storage: "supabase" });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "유효한 JSON 요청이 아닙니다." },
      { status: 400 }
    );
  }

  const parsedInput = CreateNoteInputSchema.safeParse(body);
  if (!parsedInput.success) {
    return NextResponse.json(
      { error: parsedInput.error.issues[0]?.message ?? "입력값을 확인해 주세요." },
      { status: 400 }
    );
  }

  const { url, rawText, mediaBase64, mediaMimeType } = parsedInput.data;
  const parsedUrl = parseSourceUrl(url);

  try {
    const extracted = await extractUrlContent(
      parsedUrl.normalizedUrl,
      parsedUrl.platform,
      parsedUrl.mediaId
    );

    const media =
      mediaBase64 && mediaMimeType
        ? { base64Data: mediaBase64, mimeType: mediaMimeType }
        : undefined;

    const { note, mode } = await analyzeReelToNote({
      sourceUrl: parsedUrl.normalizedUrl,
      platform: parsedUrl.platform,
      rawText,
      extracted,
      media,
    });

    const supabase = getServerSupabase();
    if (!supabase) {
      const record: NoteRecord = {
        id: crypto.randomUUID(),
        ...note,
        sourceUrl: parsedUrl.normalizedUrl,
        sourcePlatform: parsedUrl.platform,
        rawInput: rawText,
        createdAt: new Date().toISOString(),
      };
      memoryStore.unshift(record);
      return NextResponse.json(
        { note: record, mode, storage: "memory" },
        { status: 201 }
      );
    }

    const { data, error } = await supabase
      .from("notes")
      .insert({
        title: note.title,
        category: note.category,
        summary: note.summary,
        markdown_content: note.markdownContent,
        app_idea_hook: note.appIdeaHook,
        tags: note.tags,
        source_url: parsedUrl.normalizedUrl,
        source_platform: parsedUrl.platform,
        raw_input: rawText || extracted.description || extracted.title || "",
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json(
        { error: `Supabase 저장 실패: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        note: mapRowToNote(data as SupabaseNoteRow),
        mode,
        storage: "supabase",
      },
      { status: 201 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "노트 분석 중 오류가 발생했습니다.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
