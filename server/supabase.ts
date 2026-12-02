/** A Supabase client acting AS the signed-in user (their JWT), so RLS and RPC checks apply. */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export function userClient(token: string): SupabaseClient {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key || !url.includes("lkbvknfpaniyivmpiqhl")) throw new Error("backend_not_configured");
  return createClient(url, key, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
}
