import { NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/supabase";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "삭제할 노트 ID가 없습니다." }, { status: 400 });
  }

  const supabase = getServerSupabase();
  if (!supabase) {
    return NextResponse.json({ deleted: true, storage: "memory" });
  }

  const { error } = await supabase.from("notes").delete().eq("id", id);
  if (error) {
    return NextResponse.json(
      { error: `Supabase 삭제 실패: ${error.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ deleted: true, storage: "supabase" });
}
