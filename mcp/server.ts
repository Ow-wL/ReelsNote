import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createClient } from "@supabase/supabase-js";
import { NOTE_CATEGORIES } from "../src/core/types";
import { z } from "zod";

function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    return null;
  }
  const normalizedUrl = url.trim().replace(/\/rest\/v1\/?$/i, "").replace(/\/+$/, "");
  return createClient(normalizedUrl, key.trim());
}

const server = new McpServer({
  name: "reelsnote-mcp",
  version: "0.1.0",
});

server.tool(
  "search_notes",
  "저장된 릴스·쇼츠 필기 노트를 키워드나 카테고리로 검색합니다.",
  {
    query: z.string().optional().describe("제목, 요약, 본문에서 찾을 검색어"),
    category: z.enum(NOTE_CATEGORIES).optional().describe("필터링할 카테고리"),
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

    let req = supabase
      .from("notes")
      .select("id, title, category, summary, app_idea_hook, tags, source_url, created_at")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (category) {
      req = req.eq("category", category);
    }
    if (query && query.trim()) {
      const q = query.trim();
      req = req.or(`title.ilike.%${q}%,summary.ilike.%${q}%,markdown_content.ilike.%${q}%`);
    }

    const { data, error } = await req;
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
  "list_app_ideas",
  "추후 앱 개발에 활용할 아이디어 훅(app_idea_hook)이 담긴 노트 목록을 조회합니다.",
  {
    limit: z.number().int().min(1).max(30).default(15),
  },
  async ({ limit }) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return {
        content: [
          {
            type: "text",
            text: "Supabase 환경 변수가 설정되지 않았습니다.",
          },
        ],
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
  "get_note",
  "특정 ID의 릴스 필기 노트 전문을 가져옵니다.",
  {
    id: z.string().uuid().describe("조회할 노트의 UUID"),
  },
  async ({ id }) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return {
        content: [
          {
            type: "text",
            text: "Supabase 환경 변수가 설정되지 않았습니다.",
          },
        ],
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
