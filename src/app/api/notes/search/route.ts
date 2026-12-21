import { NextResponse } from "next/server";
import { generateEmbedding, toPgVectorLiteral } from "@/core/embeddings";
import type { NoteRecord } from "@/core/types";
import { getRequestSupabase } from "@/lib/supabase";
import {
  getMemoryNotes,
  mapRowToNote,
  type SupabaseNoteRow,
} from "@/lib/note-store";

export interface HybridSearchNote extends NoteRecord {
  similarity?: number;
  matchType: "semantic" | "keyword";
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim() || "";
  const category = searchParams.get("category")?.trim() || "";
  const limitParam = Number(searchParams.get("limit") || "20");
  const limit = Number.isFinite(limitParam)
    ? Math.min(Math.max(limitParam, 1), 50)
    : 20;

  if (!query) {
    return NextResponse.json({
      notes: [],
      mode: "empty",
      semanticEnabled: false,
    });
  }

  const { supabase } = await getRequestSupabase(request);
  if (!supabase) {
    const lower = query.toLowerCase();
    const matched: HybridSearchNote[] = getMemoryNotes()
      .filter((note) => {
        if (category && category !== "all" && note.category !== category) {
          return false;
        }
        const hay =
          `${note.title} ${note.summary} ${note.markdownContent} ${note.appIdeaHook} ${note.tags.join(" ")}`.toLowerCase();
        return hay.includes(lower);
      })
      .slice(0, limit)
      .map((n) => ({ ...n, matchType: "keyword" }));

    return NextResponse.json({
      notes: matched,
      mode: "memory-keyword",
      semanticEnabled: false,
    });
  }

  const resultsById = new Map<string, HybridSearchNote>();
  let semanticEnabled = false;

  // 1. pgvector 시맨틱 검색 (Gemini 임베딩이 있을 때)
  const queryEmbedding = await generateEmbedding(query);
  if (queryEmbedding) {
    const { data: rpcData, error: rpcError } = await supabase.rpc("match_notes", {
      query_embedding: toPgVectorLiteral(queryEmbedding),
      match_threshold: 0.45,
      match_count: limit,
    });

    if (!rpcError && Array.isArray(rpcData) && rpcData.length > 0) {
      semanticEnabled = true;
      const ids = rpcData.map((r: { id: string }) => r.id);
      const simMap = new Map<string, number>(
        rpcData.map((r: { id: string; similarity: number }) => [r.id, r.similarity])
      );

      const { data: fullRows } = await supabase
        .from("notes")
        .select("*")
        .in("id", ids);

      if (Array.isArray(fullRows)) {
        for (const row of fullRows as SupabaseNoteRow[]) {
          if (category && category !== "all" && row.category !== category) continue;
          const mapped = mapRowToNote(row);
          resultsById.set(mapped.id, {
            ...mapped,
            similarity: simMap.get(mapped.id),
            matchType: "semantic",
          });
        }
      }
    }
  }

  // 2. 키워드 검색 보완 (하이브리드 병합)
  let kwReq = supabase
    .from("notes")
    .select("*")
    .or(
      `title.ilike.%${query}%,summary.ilike.%${query}%,markdown_content.ilike.%${query}%,app_idea_hook.ilike.%${query}%`
    )
    .order("created_at", { ascending: false })
    .limit(limit);

  if (category && category !== "all") {
    kwReq = kwReq.eq("category", category);
  }

  const { data: kwRows } = await kwReq;
  if (Array.isArray(kwRows)) {
    for (const row of kwRows as SupabaseNoteRow[]) {
      if (!resultsById.has(row.id)) {
        resultsById.set(row.id, {
          ...mapRowToNote(row),
          matchType: "keyword",
        });
      }
    }
  }

  const merged = Array.from(resultsById.values())
    .sort((a, b) => (b.similarity ?? 0) - (a.similarity ?? 0))
    .slice(0, limit);

  return NextResponse.json({
    notes: merged,
    mode: semanticEnabled ? "hybrid-pgvector" : "supabase-keyword",
    semanticEnabled,
  });
}
