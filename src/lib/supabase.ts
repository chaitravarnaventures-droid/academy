import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

// Guard: the Academy must only ever talk to its own Supabase project.
const ACADEMY_REF = "lkbvknfpaniyivmpiqhl";
export const backendConfigured = Boolean(url && key && url.includes(ACADEMY_REF));

export const supabase: SupabaseClient | null = backendConfigured
  ? createClient(url!, key!, { auth: { persistSession: true, autoRefreshToken: true, storageKey: "academy:auth", flowType: "pkce" } })
  : null;

export function db(): SupabaseClient {
  if (!supabase) throw new Error("The Academy backend isn't configured in this environment.");
  return supabase;
}
