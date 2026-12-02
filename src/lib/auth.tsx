import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { backendConfigured, supabase } from "./supabase";

export type Role = "super_admin" | "content_editor" | "instructor" | "finance_admin";
export interface Profile { id: string; display_name: string | null; theme_mode: string; aura: boolean; suspended_at: string | null; marketing_opt_in: boolean; deletion_requested_at: string | null; instagram_username?: string | null; instagram_status?: string; instagram_verified_until?: string | null }

interface AuthState {
  ready: boolean;
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  roles: Role[];
  isStaff: boolean;
  can: (r: Role) => boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}
const Ctx = createContext<AuthState>({ ready: false, session: null, user: null, profile: null, roles: [], isStaff: false, can: () => false, refresh: async () => {}, signOut: async () => {} });
export const useAuth = () => useContext(Ctx);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(!backendConfigured);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);

  const load = useCallback(async (s: Session | null) => {
    setSession(s);
    if (!s || !supabase) {
      setProfile(null);
      setRoles([]);
      return;
    }
    // Roles come from the trusted user_roles table (RLS: own rows only), never from metadata.
    const [p, r] = await Promise.all([
      supabase.from("profiles").select("id, display_name, theme_mode, aura, suspended_at, marketing_opt_in, deletion_requested_at, instagram_username, instagram_status, instagram_verified_until").eq("id", s.user.id).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", s.user.id),
    ]);
    setProfile((p.data as Profile) || null);
    setRoles(((r.data as { role: Role }[]) || []).map((x) => x.role));
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return;
      await load(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => {
      // Defer DB reads out of the auth callback (supabase-js guidance).
      setTimeout(() => load(s), 0);
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, [load]);

  const value = useMemo<AuthState>(() => {
    const can = (r: Role) => roles.includes("super_admin") || roles.includes(r);
    return {
      ready,
      session,
      user: session?.user ?? null,
      profile,
      roles,
      isStaff: roles.length > 0,
      can,
      refresh: () => load(session),
      signOut: async () => {
        await supabase?.auth.signOut();
        await load(null);
      },
    };
  }, [ready, session, profile, roles, load]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};

/** Safe post-login redirect: only same-site paths. */
export function safeNext(next: string | null | undefined, fallback = "/learn") {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  return next;
}
