import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cachedClient: SupabaseClient | null | undefined;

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

  const normalizedUrl = url.trim().replace(/\/rest\/v1\/?$/i, "").replace(/\/+$/, "");
  cachedClient = createClient(normalizedUrl, key.trim());
  return cachedClient;
}
