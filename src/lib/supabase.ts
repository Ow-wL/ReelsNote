import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cachedClient: SupabaseClient | null | undefined;

function normalizeSupabaseUrl(url: string): string {
  return url.trim().replace(/\/rest\/v1\/?$/i, "").replace(/\/+$/, "");
}

export function getServerSupabase(): SupabaseClient | null {
  if (cachedClient !== undefined) {
    return cachedClient;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key || url.includes("your-project-id")) {
    cachedClient = null;
    return null;
  }

  cachedClient = createClient(normalizeSupabaseUrl(url), key.trim());
  return cachedClient;
}

export interface RequestSupabaseContext {
  supabase: SupabaseClient | null;
  userId: string | null;
}

/**
 * API 라우트 요청의 `Authorization: Bearer <jwt>` 헤더를 확인해
 * 로그인 사용자의 RLS 컨텍스트(`auth.uid()`)로 동작하는 Supabase 클라이언트를 반환합니다.
 * 토큰이 없거나 검증되지 않으면 기존 `getServerSupabase()`로 안전하게 폴백합니다.
 */
export async function getRequestSupabase(
  request: Request
): Promise<RequestSupabaseContext> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !anonKey || url.includes("your-project-id")) {
    return { supabase: null, userId: null };
  }

  const authHeader = request.headers.get("authorization") || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();

  if (token) {
    const userClient = createClient(normalizeSupabaseUrl(url), anonKey.trim(), {
      global: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    try {
      const { data, error } = await userClient.auth.getUser(token);
      if (!error && data.user) {
        return { supabase: userClient, userId: data.user.id };
      }
    } catch {
      // 유효하지 않은 토큰이면 서버 기본 클라이언트로 폴백
    }
  }

  return { supabase: getServerSupabase(), userId: null };
}
