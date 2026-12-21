import { NextResponse } from "next/server";
import { CreateFolderInputSchema, type FolderRecord } from "@/core/types";
import { getRequestSupabase } from "@/lib/supabase";

const DEFAULT_FOLDERS: FolderRecord[] = [
  { id: "capstone", name: "캡스톤 기획", color: "#1F4A3F", sortOrder: 1 },
  { id: "nextjs", name: "Next.js 공부", color: "#356684", sortOrder: 2 },
  { id: "ui", name: "UI 레퍼런스", color: "#B35A1B", sortOrder: 3 },
  { id: "ai", name: "AI 에이전트", color: "#6E4E82", sortOrder: 4 },
];

const globalForFolders = globalThis as unknown as {
  __reelsnote_memory_folders__?: FolderRecord[];
};

function getMemoryFolders(): FolderRecord[] {
  if (!globalForFolders.__reelsnote_memory_folders__) {
    globalForFolders.__reelsnote_memory_folders__ = [...DEFAULT_FOLDERS];
  }
  return globalForFolders.__reelsnote_memory_folders__;
}

interface SupabaseFolderRow {
  id: string;
  name: string;
  color: string;
  sort_order: number;
  created_at: string;
}

export async function GET(request: Request) {
  const { supabase } = await getRequestSupabase(request);
  if (!supabase) {
    return NextResponse.json({ folders: getMemoryFolders(), storage: "memory" });
  }

  const { data, error } = await supabase
    .from("folders")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    // 0002 마이그레이션 전에도 기본 폴더가 깔끔하게 보이도록 폴백
    return NextResponse.json({
      folders: getMemoryFolders(),
      storage: "fallback",
      migrationNeeded: true,
    });
  }

  const folders: FolderRecord[] = (data as SupabaseFolderRow[]).map((row) => ({
    id: row.id,
    name: row.name,
    color: row.color,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
  }));

  return NextResponse.json({
    folders: folders.length > 0 ? folders : getMemoryFolders(),
    storage: "supabase",
  });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "유효한 JSON 요청이 아닙니다." }, { status: 400 });
  }

  const parsed = CreateFolderInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "폴더 이름을 확인해 주세요." },
      { status: 400 }
    );
  }

  const { supabase, userId } = await getRequestSupabase(request);
  if (!supabase) {
    const created: FolderRecord = {
      id: crypto.randomUUID(),
      name: parsed.data.name,
      color: parsed.data.color,
      sortOrder: getMemoryFolders().length + 1,
      createdAt: new Date().toISOString(),
    };
    getMemoryFolders().push(created);
    return NextResponse.json({ folder: created, storage: "memory" }, { status: 201 });
  }

  const insertPayload: Record<string, unknown> = {
    name: parsed.data.name,
    color: parsed.data.color,
    sort_order: 10,
  };
  if (userId) {
    insertPayload.user_id = userId;
  }

  const { data, error } = await supabase
    .from("folders")
    .insert(insertPayload)
    .select("*")
    .single();

  if (error) {
    const fallbackFolder: FolderRecord = {
      id: crypto.randomUUID(),
      name: parsed.data.name,
      color: parsed.data.color,
      sortOrder: getMemoryFolders().length + 1,
      createdAt: new Date().toISOString(),
    };
    getMemoryFolders().push(fallbackFolder);
    return NextResponse.json(
      { folder: fallbackFolder, storage: "fallback" },
      { status: 201 }
    );
  }

  const row = data as SupabaseFolderRow;
  return NextResponse.json(
    {
      folder: {
        id: row.id,
        name: row.name,
        color: row.color,
        sortOrder: row.sort_order,
        createdAt: row.created_at,
      },
      storage: "supabase",
    },
    { status: 201 }
  );
}
