import { NextResponse } from "next/server";
import type { IdeaSynthesisRecord } from "@/core/types";
import { getRequestSupabase } from "@/lib/supabase";
import { getMemorySyntheses } from "@/lib/note-store";

interface SupabaseIdeaRow {
  id: string;
  title: string;
  source_note_ids: string[] | null;
  bridge_summary: string;
  synthesized_bullets: string[] | null;
  mvp_pitch: string;
  prd_markdown: string;
  created_at: string;
}

function mapRowToSynthesis(row: SupabaseIdeaRow): IdeaSynthesisRecord {
  return {
    id: row.id,
    title: row.title,
    sourceNoteIds: row.source_note_ids ?? [],
    bridgeSummary: row.bridge_summary ?? "",
    synthesizedBullets: row.synthesized_bullets ?? [],
    mvpPitch: row.mvp_pitch ?? "",
    recommendedStack: [],
    prdMarkdown: row.prd_markdown ?? "",
    createdAt: row.created_at,
  };
}

export async function GET(request: Request) {
  const { supabase } = await getRequestSupabase(request);
  if (!supabase) {
    return NextResponse.json({
      syntheses: getMemorySyntheses(),
      storage: "memory",
    });
  }

  const { data, error } = await supabase
    .from("idea_syntheses")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(30);

  if (error) {
    return NextResponse.json({
      syntheses: getMemorySyntheses(),
      storage: "fallback",
      migrationNeeded: true,
    });
  }

  return NextResponse.json({
    syntheses: (data as SupabaseIdeaRow[]).map(mapRowToSynthesis),
    storage: "supabase",
  });
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json({ error: "삭제할 기획서 id가 필요합니다." }, { status: 400 });
  }

  const { supabase } = await getRequestSupabase(request);
  if (!supabase) {
    const list = getMemorySyntheses();
    const idx = list.findIndex((item) => item.id === id);
    if (idx !== -1) list.splice(idx, 1);
    return NextResponse.json({ deleted: true, id, storage: "memory" });
  }

  const { error } = await supabase.from("idea_syntheses").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: `기획서 삭제 실패: ${error.message}` }, { status: 500 });
  }

  return NextResponse.json({ deleted: true, id, storage: "supabase" });
}
