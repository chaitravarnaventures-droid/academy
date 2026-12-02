-- Instagram "Director's Room" (manual verification) and protected-playback authorization.

-- ───────────────────────── Instagram username on the profile (student-editable), verification by staff only
alter table public.profiles
  add column if not exists instagram_username text check (instagram_username ~ '^[a-z0-9._]{1,30}$'),
  add column if not exists instagram_status text not null default 'none' check (instagram_status in ('none','pending','verified','not_found')),
  add column if not exists instagram_checked_at timestamptz,
  add column if not exists instagram_verified_until timestamptz;

-- Students may set their username (which resets status to pending) but never verify themselves.
create or replace function private.guard_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Server/maintenance context (no signed-in user; anon has no UPDATE grant) or super admin.
  if (select auth.uid()) is null or private.has_role('super_admin') then return new; end if;
  if new.suspended_at is distinct from old.suspended_at
     or new.instagram_checked_at is distinct from old.instagram_checked_at
     or new.instagram_verified_until is distinct from old.instagram_verified_until then
    raise exception 'not allowed';
  end if;
  if new.instagram_username is distinct from old.instagram_username then
    new.instagram_status := case when new.instagram_username is null then 'none' else 'pending' end;
    new.instagram_verified_until := null;
  elsif new.instagram_status is distinct from old.instagram_status then
    raise exception 'not allowed';
  end if;
  return new;
end $$;

-- Director's Room access = verified and not past the re-check date.
create or replace function private.has_room_access()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_staff() or exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.instagram_status = 'verified'
      and p.instagram_verified_until is not null and p.instagram_verified_until > now());
$$;
grant execute on function private.has_room_access() to authenticated;

create table public.room_items (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body_md text not null default '',
  media_id uuid references public.media_assets on delete set null,
  kind text not null default 'tip' check (kind in ('tip','breakdown','behind_the_scenes','resource')),
  published boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.room_items enable row level security;
revoke all on public.room_items from public, anon, authenticated;
grant select on public.room_items to authenticated;
grant insert, update, delete on public.room_items to authenticated;
create policy readable on public.room_items for select to authenticated using ((published and private.has_room_access()) or private.has_role('content_editor'));
create policy edit on public.room_items for all to authenticated using (private.has_role('content_editor')) with check (private.has_role('content_editor'));

-- Audit Instagram verifications.
create or replace function private.audit_instagram()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.instagram_status is distinct from old.instagram_status and new.instagram_status in ('verified','not_found') then
    insert into public.audit_logs (actor, action, resource_type, resource_id, meta)
    values ((select auth.uid()), 'instagram_' || new.instagram_status, 'profiles', new.id::text,
            jsonb_build_object('username', new.instagram_username, 'until', new.instagram_verified_until));
  end if;
  return new;
end $$;
create trigger audit_instagram after update on public.profiles for each row execute function private.audit_instagram();

-- ───────────────────────── Lesson ↔ media, and room media, for playback
-- Room items aren't lessons: allow a null lesson on playback sessions.
alter table public.playback_sessions alter column lesson_id drop not null;
-- The authorization function below is the only path to a provider asset id for students.

create or replace function public.playback_authorize(p_lesson uuid, p_device_hash text, p_device_label text default 'Browser')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_lesson record;
  v_asset record;
  v_device uuid;
  v_active int;
  v_other int;
  v_session uuid;
  v_room record;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'sign_in_required'); end if;
  if exists (select 1 from public.profiles where id = v_uid and suspended_at is not null) then
    return jsonb_build_object('ok', false, 'error', 'suspended');
  end if;
  if not exists (select 1 from public.feature_flags where key = 'protected_playback' and enabled) and not private.is_staff() then
    return jsonb_build_object('ok', false, 'error', 'playback_disabled');
  end if;
  if p_device_hash !~ '^[a-f0-9]{64}$' then return jsonb_build_object('ok', false, 'error', 'bad_device'); end if;

  -- Lesson or Director's Room item?
  select l.id, l.course_id, l.status, l.publish_at, l.is_free_preview, lm.media_id into v_lesson
  from public.lessons l left join public.lesson_media lm on lm.lesson_id = l.id where l.id = p_lesson;
  if v_lesson.id is not null then
    if not private.is_staff() then
      if v_lesson.status <> 'published' or (v_lesson.publish_at is not null and v_lesson.publish_at > now()) then
        return jsonb_build_object('ok', false, 'error', 'not_published');
      end if;
      if not v_lesson.is_free_preview and not private.has_course_access(v_lesson.course_id) then
        return jsonb_build_object('ok', false, 'error', 'no_access');
      end if;
    end if;
    select * into v_asset from public.media_assets where id = v_lesson.media_id;
  else
    select r.id, r.published, r.media_id into v_room from public.room_items r where r.id = p_lesson;
    if v_room.id is null then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
    if not private.is_staff() and not (v_room.published and private.has_room_access()) then
      return jsonb_build_object('ok', false, 'error', 'no_access');
    end if;
    select * into v_asset from public.media_assets where id = v_room.media_id;
  end if;
  if v_asset.id is null or v_asset.provider_asset_id is null then return jsonb_build_object('ok', false, 'error', 'no_video'); end if;
  if v_asset.status <> 'ready' then return jsonb_build_object('ok', false, 'error', 'video_processing'); end if;

  -- Serialise this user's playback decisions.
  perform pg_advisory_xact_lock(hashtext(v_uid::text));

  -- Device: reuse, or register if under the limit of 2.
  select id into v_device from public.registered_devices where user_id = v_uid and device_key_hash = p_device_hash and revoked_at is null;
  if v_device is null then
    select count(*) into v_active from public.registered_devices where user_id = v_uid and revoked_at is null;
    if v_active >= 2 and not private.is_staff() then return jsonb_build_object('ok', false, 'error', 'device_limit'); end if;
    insert into public.registered_devices (user_id, device_key_hash, label)
    values (v_uid, p_device_hash, left(coalesce(nullif(trim(p_device_label), ''), 'Browser'), 60))
    on conflict (user_id, device_key_hash) do update set revoked_at = null, last_seen_at = now()
    returning id into v_device;
  else
    update public.registered_devices set last_seen_at = now() where id = v_device;
  end if;

  -- One stream at a time: another device holding a live lease blocks this one.
  select count(*) into v_other from public.playback_sessions
  where user_id = v_uid and ended_at is null and lease_expires_at > now() and device_id is distinct from v_device;
  if v_other > 0 and not private.is_staff() then return jsonb_build_object('ok', false, 'error', 'concurrent_stream'); end if;

  update public.playback_sessions set ended_at = now() where user_id = v_uid and ended_at is null and device_id = v_device;
  insert into public.playback_sessions (user_id, lesson_id, device_id, lease_expires_at)
  values (v_uid, v_lesson.id, v_device, now() + interval '90 seconds')
  returning id into v_session;

  return jsonb_build_object('ok', true, 'session', v_session, 'asset', v_asset.provider_asset_id, 'lease_seconds', 90);
end $$;

create or replace function public.playback_renew(p_session uuid)
returns jsonb language sql security definer set search_path = '' as $$
  with u as (
    update public.playback_sessions set lease_expires_at = now() + interval '90 seconds'
    where id = p_session and user_id = auth.uid() and ended_at is null and lease_expires_at > now() - interval '30 seconds'
    returning id)
  select jsonb_build_object('ok', exists (select 1 from u));
$$;

create or replace function public.playback_release(p_session uuid)
returns void language sql security definer set search_path = '' as $$
  update public.playback_sessions set ended_at = now() where id = p_session and user_id = auth.uid() and ended_at is null;
$$;

revoke all on function public.playback_authorize(uuid, text, text), public.playback_renew(uuid), public.playback_release(uuid) from public, anon;
grant execute on function public.playback_authorize(uuid, text, text), public.playback_renew(uuid), public.playback_release(uuid) to authenticated;

-- Staff helper for the media vault: is the caller a content editor? (used by the upload function)
create or replace function public.i_am_content_editor()
returns boolean language sql stable security definer set search_path = '' as $$ select private.has_role('content_editor'); $$;
revoke all on function public.i_am_content_editor() from public, anon;
grant execute on function public.i_am_content_editor() to authenticated;
