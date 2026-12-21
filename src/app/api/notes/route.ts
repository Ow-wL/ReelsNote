import { NextResponse } from "next/server";
import { CreateNoteInputSchema, type NoteRecord } from "@/core/types";
import { analyzeReelToNote } from "@/core/analyzer";
import { extractUrlContent } from "@/core/extractor";
import { parseSourceUrl } from "@/core/url-parser";
import { buildEmbeddingText, generateEmbedding, toPgVectorLiteral } from "@/core/embeddings";
import { getRequestSupabase } from "@/lib/supabase";
import {
  getMemoryNotes,
  mapRowToNote,
  type SupabaseNoteRow,
} from "@/lib/note-store";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category")?.trim() || "";
  const platform = searchParams.get("platform")?.trim() || "";
  const folderId = searchParams.get("folderId")?.trim() || "";
  const query = searchParams.get("q")?.trim().toLowerCase() || "";

  const { supabase } = await getRequestSupabase(request);
  if (!supabase) {
    const filtered = getMemoryNotes().filter((note) => {
      if (category && category !== "all" && note.category !== category) return false;
      if (platform && platform !== "all" && note.sourcePlatform !== platform) return false;
      if (folderId && folderId !== "all" && note.folderId !== folderId) return false;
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
    .limit(60);

  if (category && category !== "all") {
    req = req.eq("category", category);
  }
  if (platform && platform !== "all") {
    req = req.eq("source_platform", platform);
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

  let notes = (data as SupabaseNoteRow[]).map(mapRowToNote);
  if (folderId && folderId !== "all") {
    notes = notes.filter((n) => n.folderId === folderId);
  }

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

  const { url, rawText, mediaBase64, mediaMimeType, folderId } = parsedInput.data;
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

    const { supabase, userId } = await getRequestSupabase(request);
    if (!supabase) {
      const record: NoteRecord = {
        id: crypto.randomUUID(),
        ...note,
        sourceUrl: parsedUrl.normalizedUrl,
        sourcePlatform: parsedUrl.platform,
        rawInput: rawText,
        folderId: folderId ?? null,
        userMemo: "",
        createdAt: new Date().toISOString(),
      };
      getMemoryNotes().unshift(record);
      return NextResponse.json(
        { note: record, mode, storage: "memory" },
        { status: 201 }
      );
    }

    const embeddingVec = await generateEmbedding(buildEmbeddingText(note));

    const basePayload: Record<string, unknown> = {
      title: note.title,
      category: note.category,
      summary: note.summary,
      markdown_content: note.markdownContent,
      app_idea_hook: note.appIdeaHook,
      tags: note.tags,
      source_url: parsedUrl.normalizedUrl,
      source_platform: parsedUrl.platform,
      raw_input: rawText || extracted.description || extracted.title || "",
    };
    if (userId) {
      basePayload.user_id = userId;
    }
    if (embeddingVec) {
      basePayload.embedding = toPgVectorLiteral(embeddingVec);
    }

    const insertPayload = folderId ? { ...basePayload, folder_id: folderId } : basePayload;

    let { data, error } = await supabase
      .from("notes")
      .insert(insertPayload)
      .select("*")
      .single();

    // 0002 마이그레이션 적용 전에도 folder_id 에러 없이 안전하게 저장되도록 폴백
    if (error && folderId && error.message.includes("folder_id")) {
      const retry = await supabase
        .from("notes")
        .insert(basePayload)
        .select("*")
        .single();
      data = retry.data;
      error = retry.error;
    }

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
