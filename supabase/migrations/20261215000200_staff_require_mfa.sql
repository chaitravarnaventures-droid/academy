-- Launch readiness, task 2: staff powers require a multi-factor session (aal2).
--
-- Every staff check in RLS, triggers and RPCs goes through private.has_role / private.is_staff.
-- They now also require the caller's JWT to carry aal = 'aal2' (TOTP verified this session).
-- A staff account signed in with only a password is treated exactly like a student until it
-- completes MFA — so a stolen password alone can't read student data or change anything.
--
-- Unaffected: students; server_* functions (token-gated, no JWT); the service role (bypasses RLS);
-- reading your OWN user_roles rows (needed so Admin OS can show the MFA screen).
-- Requires MFA (TOTP) to be enabled in Supabase Auth settings.

create or replace function private.session_is_mfa()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt()) ->> 'aal', 'aal1') = 'aal2';
$$;

create or replace function private.has_role(p_role text)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.session_is_mfa() and exists (
    select 1 from public.user_roles r
    where r.user_id = (select auth.uid()) and (r.role = p_role or r.role = 'super_admin')
  );
$$;

create or replace function private.is_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.session_is_mfa() and exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()));
$$;

grant execute on function private.session_is_mfa() to authenticated, anon;
