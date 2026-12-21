import { NextResponse } from "next/server";
import { z } from "zod";
import { getRequestSupabase } from "@/lib/supabase";
import { getMemoryFolders, getMemoryNotes } from "@/lib/note-store";

const PatchFolderSchema = z.object({
  name: z.string().trim().min(1, "폴더 이름을 입력해 주세요.").max(40).optional(),
  color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional(),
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

  const parsed = PatchFolderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "폴더 수정 입력값을 확인해 주세요." },
      { status: 400 }
    );
  }

  const { supabase } = await getRequestSupabase(request);
  if (!supabase) {
    const target = getMemoryFolders().find((f) => f.id === id);
    if (!target) {
      return NextResponse.json({ error: "폴더를 찾을 수 없습니다." }, { status: 404 });
    }
    if (parsed.data.name !== undefined) target.name = parsed.data.name;
    if (parsed.data.color !== undefined) target.color = parsed.data.color;
    return NextResponse.json({ folder: target, storage: "memory" });
  }

  const updates: Record<string, unknown> = {};
  if (parsed.data.name !== undefined) updates.name = parsed.data.name;
  if (parsed.data.color !== undefined) updates.color = parsed.data.color;

  const { data, error } = await supabase
    .from("folders")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: `폴더 수정 실패: ${error.message}` }, { status: 500 });
  }

  return NextResponse.json({
    folder: {
      id: data.id,
      name: data.name,
      color: data.color,
      sortOrder: data.sort_order,
      createdAt: data.created_at,
    },
    storage: "supabase",
  });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { supabase } = await getRequestSupabase(request);

  if (!supabase) {
    const folders = getMemoryFolders();
    const idx = folders.findIndex((f) => f.id === id);
    if (idx === -1) {
      return NextResponse.json({ error: "폴더를 찾을 수 없습니다." }, { status: 404 });
    }
    folders.splice(idx, 1);
    // 폴더 삭제 시 내부 노트는 삭제하지 않고 미분류(null)로 안전 보존
    for (const note of getMemoryNotes()) {
      if (note.folderId === id) note.folderId = null;
    }
    return NextResponse.json({ deleted: true, id, storage: "memory" });
  }

  const { error } = await supabase.from("folders").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: `폴더 삭제 실패: ${error.message}` }, { status: 500 });
  }

  return NextResponse.json({ deleted: true, id, storage: "supabase" });
}
