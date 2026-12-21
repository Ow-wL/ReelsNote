import { NextResponse } from "next/server";
import { z } from "zod";
import { getRequestSupabase } from "@/lib/supabase";
import { getMemoryNotes, mapRowToNote } from "@/lib/note-store";

const PatchNoteSchema = z.object({
  folderId: z.string().nullable().optional(),
  userMemo: z.string().max(2000).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "유효한 JSON 요청이 아닙니다." }, { status: 400 });
  }

  const parsed = PatchNoteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "수정할 필드 형식이 올바르지 않습니다." }, { status: 400 });
  }

  const { supabase } = await getRequestSupabase(request);
  if (!supabase) {
    const target = getMemoryNotes().find((n) => n.id === id);
    if (!target) {
      return NextResponse.json({ error: "노트를 찾을 수 없습니다." }, { status: 404 });
    }
    if (parsed.data.folderId !== undefined) target.folderId = parsed.data.folderId;
    if (parsed.data.userMemo !== undefined) target.userMemo = parsed.data.userMemo;
    return NextResponse.json({ note: target, storage: "memory" });
  }

  const updates: Record<string, unknown> = {};
  if (parsed.data.folderId !== undefined) updates.folder_id = parsed.data.folderId;
  if (parsed.data.userMemo !== undefined) updates.user_memo = parsed.data.userMemo;

  const { data, error } = await supabase
    .from("notes")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    // 0002 마이그레이션 미적용 시 UI가 깨지지 않도록 클라이언트 상태만 반영할 수 있게 안내
    if (error.message.includes("folder_id") || error.message.includes("user_memo")) {
      return NextResponse.json({
        updatedLocalOnly: true,
        warning: "0002 마이그레이션을 Supabase에 실행하면 폴더와 여백 메모가 DB에 영구 저장됩니다.",
      });
    }
    return NextResponse.json({ error: `수정 실패: ${error.message}` }, { status: 500 });
  }

  return NextResponse.json({ note: mapRowToNote(data), storage: "supabase" });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { supabase } = await getRequestSupabase(request);

  if (!supabase) {
    const notes = getMemoryNotes();
    const idx = notes.findIndex((n) => n.id === id);
    if (idx !== -1) notes.splice(idx, 1);
    return NextResponse.json({ deleted: true, id, storage: "memory" });
  }

  const { error } = await supabase.from("notes").delete().eq("id", id);
  if (error) {
    return NextResponse.json(
      { error: `삭제 실패: ${error.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ deleted: true, id, storage: "supabase" });
}
