import { NextResponse } from "next/server";
import { SynthesizeIdeasInputSchema, type IdeaSynthesisRecord } from "@/core/types";
import { synthesizeNotesToIdea, type SynthesisSourceNote } from "@/core/synthesizer";
import { getRequestSupabase } from "@/lib/supabase";
import { getMemoryNotes, getMemorySyntheses } from "@/lib/note-store";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "유효한 JSON 요청이 아닙니다." }, { status: 400 });
  }

  const parsed = SynthesizeIdeasInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "2개 이상의 노트를 선택해 주세요." },
      { status: 400 }
    );
  }

  let sourceNotes: SynthesisSourceNote[] = parsed.data.notes ?? [];
  const { supabase, userId } = await getRequestSupabase(request);

  if (sourceNotes.length < 2) {
    if (supabase) {
      const { data } = await supabase
        .from("notes")
        .select("id, title, category, summary, app_idea_hook, tags")
        .in("id", parsed.data.noteIds);

      if (data && data.length >= 2) {
        sourceNotes = data.map((row) => ({
          id: row.id,
          title: row.title,
          category: row.category,
          summary: row.summary,
          appIdeaHook: row.app_idea_hook ?? "",
          tags: row.tags ?? [],
        }));
      }
    } else {
      sourceNotes = getMemoryNotes()
        .filter((n) => parsed.data.noteIds.includes(n.id))
        .map((n) => ({
          id: n.id,
          title: n.title,
          category: n.category,
          summary: n.summary,
          appIdeaHook: n.appIdeaHook,
          tags: n.tags,
        }));
    }
  }

  if (sourceNotes.length < 2) {
    return NextResponse.json(
      { error: "선택한 노트를 2개 이상 찾을 수 없습니다." },
      { status: 400 }
    );
  }

  try {
    const { idea, mode } = await synthesizeNotesToIdea({ notes: sourceNotes });

    let savedRecord: IdeaSynthesisRecord = {
      id: crypto.randomUUID(),
      sourceNoteIds: sourceNotes.map((n) => n.id),
      createdAt: new Date().toISOString(),
      ...idea,
    };

    if (supabase) {
      const payload: Record<string, unknown> = {
        title: idea.title,
        source_note_ids: sourceNotes.map((n) => n.id),
        bridge_summary: idea.bridgeSummary,
        synthesized_bullets: idea.synthesizedBullets,
        mvp_pitch: idea.mvpPitch,
        prd_markdown: idea.prdMarkdown,
      };
      if (userId) {
        payload.user_id = userId;
      }
      // 0002 마이그레이션이 적용되어 있으면 DB에도 자동 저장 (미적용 시 무시)
      const { data, error } = await supabase
        .from("idea_syntheses")
        .insert(payload)
        .select("id, created_at")
        .single();
      if (!error && data) {
        savedRecord = {
          ...savedRecord,
          id: data.id,
          createdAt: data.created_at,
        };
      } else {
        getMemorySyntheses().unshift(savedRecord);
      }
    } else {
      getMemorySyntheses().unshift(savedRecord);
    }

    return NextResponse.json({
      synthesis: savedRecord,
      mode,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "아이디어 조합 중 오류가 발생했습니다.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
