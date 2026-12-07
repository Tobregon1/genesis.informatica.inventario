import { createClient, SupabaseClient } from "@supabase/supabase-js";

function getAdminConfig() {
  const url =
    process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const secretKey =
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "";

  const configured =
    Boolean(url) &&
    Boolean(secretKey) &&
    !url.includes("tu-proyecto") &&
    !secretKey.includes("tu-secret-key");

  return { url, secretKey, configured };
}

export function isSupabaseAdminConfigured(): boolean {
  return getAdminConfig().configured;
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  const { url, secretKey, configured } = getAdminConfig();
  if (!configured) {
    return null;
  }

  return createClient(url, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
