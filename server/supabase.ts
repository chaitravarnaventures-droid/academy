/** A Supabase client acting AS the signed-in user (their JWT), so RLS and RPC checks apply. */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export function userClient(token: string): SupabaseClient {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key || !url.includes("lkbvknfpaniyivmpiqhl")) throw new Error("backend_not_configured");
  return createClient(url, key, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
}

/** No user JWT: only for server_* RPCs, which are gated by ACADEMY_SERVER_TOKEN. */
export function serverClient(): SupabaseClient {
  return userClient(process.env.VITE_SUPABASE_ANON_KEY || "");
}
export const serverToken = () => process.env.ACADEMY_SERVER_TOKEN || "";
