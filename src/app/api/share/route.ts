import { NextResponse } from "next/server";
import { z } from "zod";
import { analyzeReelToNote } from "@/core/analyzer";
import { extractUrlContent } from "@/core/extractor";
import { parseSourceUrl } from "@/core/url-parser";
import { buildEmbeddingText, generateEmbedding, toPgVectorLiteral } from "@/core/embeddings";
import type { IngestionJobRecord, NoteRecord } from "@/core/types";
import { getRequestSupabase } from "@/lib/supabase";
import { getMemoryNotes, mapRowToNote } from "@/lib/note-store";

const globalForJobs = globalThis as unknown as {
  __reelsnote_memory_jobs__?: IngestionJobRecord[];
};

function getMemoryJobs(): IngestionJobRecord[] {
  if (!globalForJobs.__reelsnote_memory_jobs__) {
    globalForJobs.__reelsnote_memory_jobs__ = [];
  }
  return globalForJobs.__reelsnote_memory_jobs__;
}

const ShareRequestSchema = z.object({
  url: z.string().trim().optional().default(""),
  rawText: z.string().trim().optional().default(""),
  mediaBase64: z.string().optional(),
  mediaMimeType: z.string().optional(),
  folderId: z.string().optional().nullable(),
});

const ResolveJobSchema = z.object({
  jobId: z.string().min(1),
  rawText: z.string().trim().optional().default(""),
  mediaBase64: z.string().optional(),
  mediaMimeType: z.string().optional(),
  folderId: z.string().optional().nullable(),
});

export async function GET(request: Request) {
  const { supabase } = await getRequestSupabase(request);
  if (!supabase) {
    return NextResponse.json({
      jobs: getMemoryJobs().filter((j) => j.status !== "ready"),
      storage: "memory",
    });
  }

  const { data, error } = await supabase
    .from("ingestion_jobs")
    .select("*")
    .neq("status", "ready")
    .order("created_at", { ascending: false })
    .limit(30);

  if (error) {
    return NextResponse.json({
      jobs: getMemoryJobs().filter((j) => j.status !== "ready"),
      storage: "fallback",
    });
  }

  const jobs: IngestionJobRecord[] = (data ?? []).map((row) => ({
    id: row.id,
    sourceUrl: row.source_url,
    sourcePlatform: row.source_platform,
    rawText: row.raw_text ?? "",
    status: row.status,
    errorReason: row.error_reason ?? "",
    noteId: row.note_id ?? null,
    createdAt: row.created_at,
  }));

  return NextResponse.json({ jobs, storage: "supabase" });
}

/**
 * 모바일 공유 시트 / 1탭 공유 엔드포인트.
 * 추출 가능한 쇼츠·메모는 즉시 노트로 생성하고,
 * 인스타 릴스 차단 등으로 원문이 비어 있으면 환각 없이 needs_input 인박스에 안전 적재합니다.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "유효한 JSON 요청이 아닙니다." }, { status: 400 });
  }

  const parsed = ShareRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "공유 입력값을 확인해 주세요." }, { status: 400 });
  }

  const { url, rawText, mediaBase64, mediaMimeType, folderId } = parsed.data;
  if (!url && !rawText && !mediaBase64) {
    return NextResponse.json(
      { error: "공유할 릴스/쇼츠 URL, 메모, 또는 이미지를 입력해 주세요." },
      { status: 400 }
    );
  }

  const parsedUrl = parseSourceUrl(url);
  const extracted = await extractUrlContent(
    parsedUrl.normalizedUrl,
    parsedUrl.platform,
    parsedUrl.mediaId
  );

  const media =
    mediaBase64 && mediaMimeType
      ? { base64Data: mediaBase64, mimeType: mediaMimeType }
      : undefined;

  try {
    const { note, mode } = await analyzeReelToNote({
      sourceUrl: parsedUrl.normalizedUrl,
      platform: parsedUrl.platform,
      rawText,
      extracted,
      media,
    });

    const { supabase, userId } = await getRequestSupabase(request);
    if (!supabase) {
      const created: NoteRecord = {
        id: crypto.randomUUID(),
        ...note,
        sourceUrl: parsedUrl.normalizedUrl,
        sourcePlatform: parsedUrl.platform,
        rawInput: rawText,
        folderId: folderId ?? null,
        userMemo: "",
        createdAt: new Date().toISOString(),
      };
      getMemoryNotes().unshift(created);
      return NextResponse.json({ status: "ready", note: created, mode }, { status: 201 });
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
    let { data, error } = await supabase.from("notes").insert(insertPayload).select("*").single();
    if (error && folderId && error.message.includes("folder_id")) {
      const retry = await supabase.from("notes").insert(basePayload).select("*").single();
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      return NextResponse.json({ error: `노트 저장 실패: ${error.message}` }, { status: 500 });
    }

    return NextResponse.json(
      { status: "ready", note: mapRowToNote(data), mode },
      { status: 201 }
    );
  } catch (err) {
    // 인스타 차단 등으로 추출 실패 → 환각 대신 needs_input 인박스 항목으로 적재!
    const reason =
      err instanceof Error
        ? err.message
        : "플랫폼 제한으로 자동 수집이 보류되었습니다. 캡션이나 스크린샷 1장을 추가해 주세요.";

    const job: IngestionJobRecord = {
      id: crypto.randomUUID(),
      sourceUrl: parsedUrl.normalizedUrl,
      sourcePlatform: parsedUrl.platform,
      rawText,
      status: "needs_input",
      errorReason: reason,
      noteId: null,
      createdAt: new Date().toISOString(),
    };

    const { supabase, userId } = await getRequestSupabase(request);
    if (supabase) {
      const jobPayload: Record<string, unknown> = {
        source_url: job.sourceUrl,
        source_platform: job.sourcePlatform,
        raw_text: job.rawText,
        status: "needs_input",
        error_reason: job.errorReason,
      };
      if (userId) {
        jobPayload.user_id = userId;
      }
      const { data, error } = await supabase
        .from("ingestion_jobs")
        .insert(jobPayload)
        .select("*")
        .single();

      if (!error && data) {
        job.id = data.id;
        job.createdAt = data.created_at;
        return NextResponse.json({ status: "needs_input", job }, { status: 202 });
      }
    }

    getMemoryJobs().unshift(job);
    return NextResponse.json({ status: "needs_input", job }, { status: 202 });
  }
}

/**
 * 인박스의 needs_input 항목에 캡션/스크린샷을 보완해 실제 노트로 전환합니다.
 */
export async function PATCH(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "유효한 JSON 요청이 아닙니다." }, { status: 400 });
  }

  const parsed = ResolveJobSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "보완할 항목 정보가 올바르지 않습니다." }, { status: 400 });
  }

  const { jobId, rawText, mediaBase64, mediaMimeType, folderId } = parsed.data;
  const { supabase, userId } = await getRequestSupabase(request);

  let sourceUrl: string | null = null;
  let platform: IngestionJobRecord["sourcePlatform"] = "instagram_reels";

  const memJob = getMemoryJobs().find((j) => j.id === jobId);
  if (memJob) {
    sourceUrl = memJob.sourceUrl;
    platform = memJob.sourcePlatform;
  } else if (supabase) {
    const { data } = await supabase
      .from("ingestion_jobs")
      .select("*")
      .eq("id", jobId)
      .single();
    if (data) {
      sourceUrl = data.source_url;
      platform = data.source_platform;
    }
  }

  try {
    const { note, mode } = await analyzeReelToNote({
      sourceUrl,
      platform,
      rawText,
      media:
        mediaBase64 && mediaMimeType
          ? { base64Data: mediaBase64, mimeType: mediaMimeType }
          : undefined,
    });

    let savedNote: NoteRecord;
    if (supabase) {
      const embeddingVec = await generateEmbedding(buildEmbeddingText(note));
      const notePayload: Record<string, unknown> = {
        title: note.title,
        category: note.category,
        summary: note.summary,
        markdown_content: note.markdownContent,
        app_idea_hook: note.appIdeaHook,
        tags: note.tags,
        source_url: sourceUrl,
        source_platform: platform,
        raw_input: rawText,
      };
      if (userId) {
        notePayload.user_id = userId;
      }
      if (embeddingVec) {
        notePayload.embedding = toPgVectorLiteral(embeddingVec);
      }
      const { data, error } = await supabase
        .from("notes")
        .insert(notePayload)
        .select("*")
        .single();

      if (error) {
        return NextResponse.json({ error: `노트 저장 실패: ${error.message}` }, { status: 500 });
      }
      savedNote = mapRowToNote(data);

      await supabase
        .from("ingestion_jobs")
        .update({ status: "ready", note_id: savedNote.id })
        .eq("id", jobId);
    } else {
      savedNote = {
        id: crypto.randomUUID(),
        ...note,
        sourceUrl,
        sourcePlatform: platform,
        rawInput: rawText,
        folderId: folderId ?? null,
        userMemo: "",
        createdAt: new Date().toISOString(),
      };
      getMemoryNotes().unshift(savedNote);
    }

    const memIdx = getMemoryJobs().findIndex((j) => j.id === jobId);
    if (memIdx !== -1) getMemoryJobs().splice(memIdx, 1);

    return NextResponse.json({ status: "ready", note: savedNote, mode });
  } catch (err) {
    const message = err instanceof Error ? err.message : "보완 분석에 실패했습니다.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
