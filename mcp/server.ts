import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { generateEmbedding, toPgVectorLiteral } from "../src/core/embeddings";
import { NOTE_CATEGORIES } from "../src/core/types";

function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    return null;
  }
  const normalizedUrl = url
    .trim()
    .replace(/\/rest\/v1\/?$/i, "")
    .replace(/\/+$/, "");
  return createClient(normalizedUrl, key.trim());
}

const server = new McpServer({
  name: "reelsnote-mcp",
  version: "0.2.0",
});

server.tool(
  "search_notes",
  "저장된 릴스·쇼츠 필기 노트를 키워드와 pgvector 시맨틱 유사도로 하이브리드 검색합니다.",
  {
    query: z.string().optional().describe("찾고 싶은 주제나 자연어 질문 (예: '로그인 애니메이션 릴스')"),
    category: z.enum(NOTE_CATEGORIES).optional().describe("필터링할 장르 카테고리"),
    limit: z.number().int().min(1).max(20).default(10),
  },
  async ({ query, category, limit }) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return {
        content: [
          {
            type: "text",
            text: "Supabase 환경 변수(NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY)가 설정되지 않았습니다.",
          },
        ],
      };
    }

    const q = query?.trim() ?? "";
    const merged = new Map<string, Record<string, unknown>>();

    if (q) {
      const vec = await generateEmbedding(q);
      if (vec) {
        const { data: semData, error: semErr } = await supabase.rpc("match_notes", {
          query_embedding: toPgVectorLiteral(vec),
          match_threshold: 0.45,
          match_count: limit,
        });
        if (!semErr && Array.isArray(semData)) {
          for (const row of semData as Array<Record<string, unknown>>) {
            if (category && row.category !== category) continue;
            merged.set(String(row.id), { ...row, match_type: "semantic" });
          }
        }
      }
    }

    let req = supabase
      .from("notes")
      .select("id, title, category, summary, app_idea_hook, tags, source_url, folder_id, created_at")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (category) {
      req = req.eq("category", category);
    }
    if (q) {
      req = req.or(`title.ilike.%${q}%,summary.ilike.%${q}%,markdown_content.ilike.%${q}%`);
    }

    const { data, error } = await req;
    if (error) {
      return {
        content: [{ type: "text", text: `조회 오류: ${error.message}` }],
      };
    }

    for (const row of (data ?? []) as Array<Record<string, unknown>>) {
      const id = String(row.id);
      if (!merged.has(id)) {
        merged.set(id, { ...row, match_type: "keyword" });
      }
    }

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(Array.from(merged.values()).slice(0, limit), null, 2),
        },
      ],
    };
  }
);

server.tool(
  "list_folders",
  "사용자가 만든 커스텀 폴더 목록과 각 폴더에 담긴 노트 수를 조회합니다.",
  {},
  async () => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return {
        content: [{ type: "text", text: "Supabase 환경 변수가 설정되지 않았습니다." }],
      };
    }

    const { data: folders, error } = await supabase
      .from("folders")
      .select("id, name, color, sort_order")
      .order("sort_order", { ascending: true });

    if (error) {
      return {
        content: [
          {
            type: "text",
            text: `폴더 조회 오류 (0002 마이그레이션 적용 여부 확인 필요): ${error.message}`,
          },
        ],
      };
    }

    return {
      content: [{ type: "text", text: JSON.stringify(folders ?? [], null, 2) }],
    };
  }
);

server.tool(
  "get_folder_notes",
  "특정 폴더 이름 또는 폴더 ID에 속한 릴스 필기 노트들을 가져옵니다.",
  {
    folderName: z.string().optional().describe("폴더 이름 (예: '캡스톤 기획')"),
    folderId: z.string().uuid().optional().describe("폴더 UUID"),
    limit: z.number().int().min(1).max(30).default(15),
  },
  async ({ folderName, folderId, limit }) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return {
        content: [{ type: "text", text: "Supabase 환경 변수가 설정되지 않았습니다." }],
      };
    }

    let resolvedFolderId = folderId;
    if (!resolvedFolderId && folderName) {
      const { data: matched } = await supabase
        .from("folders")
        .select("id")
        .ilike("name", `%${folderName.trim()}%`)
        .limit(1)
        .single();
      resolvedFolderId = matched?.id;
    }

    if (!resolvedFolderId) {
      return {
        content: [{ type: "text", text: "해당 폴더를 찾을 수 없습니다." }],
      };
    }

    const { data, error } = await supabase
      .from("notes")
      .select("id, title, category, summary, app_idea_hook, tags, source_url, created_at")
      .eq("folder_id", resolvedFolderId)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      return {
        content: [{ type: "text", text: `폴더 노트 조회 오류: ${error.message}` }],
      };
    }

    return {
      content: [{ type: "text", text: JSON.stringify(data ?? [], null, 2) }],
    };
  }
);

server.tool(
  "list_app_ideas",
  "추후 앱 개발에 활용할 아이디어 훅(app_idea_hook)이 담긴 노트 목록을 조회합니다.",
  {
    limit: z.number().int().min(1).max(30).default(15),
  },
  async ({ limit }) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return {
        content: [{ type: "text", text: "Supabase 환경 변수가 설정되지 않았습니다." }],
      };
    }

    const { data, error } = await supabase
      .from("notes")
      .select("id, title, category, app_idea_hook, tags, source_url")
      .neq("app_idea_hook", "")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      return {
        content: [{ type: "text", text: `조회 오류: ${error.message}` }],
      };
    }

    return {
      content: [{ type: "text", text: JSON.stringify(data ?? [], null, 2) }],
    };
  }
);

server.tool(
  "list_synthesized_ideas",
  "여러 릴스를 엮어 생성·저장한 통합 앱 기획서(PRD 초안) 목록을 조회합니다.",
  {
    limit: z.number().int().min(1).max(20).default(10),
  },
  async ({ limit }) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return {
        content: [{ type: "text", text: "Supabase 환경 변수가 설정되지 않았습니다." }],
      };
    }

    const { data, error } = await supabase
      .from("idea_syntheses")
      .select("id, title, source_note_ids, bridge_summary, mvp_pitch, prd_markdown, created_at")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      return {
        content: [
          {
            type: "text",
            text: `조합 기획서 조회 오류 (0002 마이그레이션 적용 여부 확인 필요): ${error.message}`,
          },
        ],
      };
    }

    return {
      content: [{ type: "text", text: JSON.stringify(data ?? [], null, 2) }],
    };
  }
);

server.tool(
  "get_note",
  "특정 ID의 릴스 필기 노트 전문을 가져옵니다.",
  {
    id: z.string().uuid().describe("조회할 노트의 UUID"),
  },
  async ({ id }) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return {
        content: [{ type: "text", text: "Supabase 환경 변수가 설정되지 않았습니다." }],
      };
    }

    const { data, error } = await supabase
      .from("notes")
      .select("*")
      .eq("id", id)
      .single();

    if (error) {
      return {
        content: [{ type: "text", text: `조회 오류: ${error.message}` }],
      };
    }

    return {
      content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
    };
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("Failed to start reelsnote-mcp:", err);
  process.exit(1);
});
