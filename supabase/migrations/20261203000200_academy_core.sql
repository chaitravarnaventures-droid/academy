-- The Chanting Academy — core schema, roles and row-level security.
-- Runs after 20261203000150 retired the placeholder catalog.
-- Money is stored in integer minor units (paise). Times are UTC.


create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ───────────────────────────────────────────── identity & roles
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text check (char_length(display_name) <= 120),
  avatar_url text,
  theme_mode text not null default 'system' check (theme_mode in ('light','dark','system')),
  aura boolean not null default false,
  timezone text,
  marketing_opt_in boolean not null default false,
  deletion_requested_at timestamptz,
  suspended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  user_id uuid not null references auth.users on delete cascade,
  role text not null check (role in ('super_admin','content_editor','instructor','finance_admin')),
  granted_by uuid references auth.users,
  granted_at timestamptz not null default now(),
  primary key (user_id, role)
);

-- Role check used by RLS. Reads the trusted role table, never user metadata.
create or replace function private.has_role(p_role text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles r
    where r.user_id = (select auth.uid()) and (r.role = p_role or r.role = 'super_admin')
  );
$$;
create or replace function private.is_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()));
$$;

-- Profile row for every new account.
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)), 120))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function private.handle_new_user();

-- ───────────────────────────────────────────── catalog
create table public.courses (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  code text,
  title text not null,
  subtitle text,
  summary text,
  audience text,
  duration_label text,
  outcome text,
  required_tools text[] not null default '{}',
  prerequisites text,
  status text not null default 'draft' check (status in ('draft','coming_soon','published','archived')),
  price_paise integer check (price_paise >= 0),
  currency text not null default 'INR' check (currency in ('INR','USD')),
  access_days integer check (access_days > 0),
  lifetime_access boolean not null default false,
  sale_enabled boolean not null default false,
  thumbnail_url text,
  trailer_url text,
  seo_title text,
  seo_description text,
  position integer not null default 0,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- A course can only be sold once price and access terms are explicit.
  constraint sale_needs_terms check (not sale_enabled or (price_paise is not null and (lifetime_access or access_days is not null)))
);

create table public.course_modules (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses on delete cascade,
  position integer not null,
  title text not null,
  summary text,
  unique (course_id, position)
);
create index on public.course_modules (course_id);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses on delete cascade,
  module_id uuid not null references public.course_modules on delete cascade,
  position integer not null,
  slug text not null check (slug ~ '^[a-z0-9-]+$'),
  title text not null,
  description text,
  objective text,
  prerequisite text,
  est_minutes integer check (est_minutes > 0),
  is_free_preview boolean not null default false,
  status text not null default 'planned' check (status in ('planned','draft','scheduled','published','archived')),
  publish_at timestamptz,
  thumbnail_url text,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (course_id, position),
  unique (course_id, slug)
);
create index on public.lessons (module_id);

-- Lesson body: readable only with access (or for a published free preview).
create table public.lesson_content (
  lesson_id uuid primary key references public.lessons on delete cascade,
  body_md text not null default '',
  exercise_md text not null default '',
  transcript text,
  updated_at timestamptz not null default now()
);

-- Protected media references. Never exposed to students through the Data API:
-- the playback service reads them server-side.
create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'vdocipher' check (provider in ('vdocipher','other')),
  provider_asset_id text,
  title text not null,
  status text not null default 'pending' check (status in ('pending','uploading','processing','ready','failed','archived')),
  duration_sec integer,
  captions jsonb not null default '[]',
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.lesson_media (
  lesson_id uuid primary key references public.lessons on delete cascade,
  media_id uuid not null references public.media_assets on delete restrict
);

create table public.lesson_resources (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons on delete cascade,
  title text not null,
  storage_path text,
  url text,
  created_at timestamptz not null default now()
);

-- ───────────────────────────────────────────── memberships & commerce
create table public.membership_plans (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text,
  billing_interval text not null check (billing_interval in ('month','year')),
  price_paise integer not null check (price_paise >= 0),
  currency text not null default 'INR',
  trial_days integer not null default 0 check (trial_days >= 0),
  grace_days integer not null default 3 check (grace_days >= 0),
  available boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.membership_plan_courses (
  plan_id uuid references public.membership_plans on delete cascade,
  course_id uuid references public.courses on delete cascade,
  primary key (plan_id, course_id)
);
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete restrict,
  plan_id uuid not null references public.membership_plans,
  provider text not null default 'razorpay',
  provider_subscription_id text unique,
  status text not null check (status in ('trialing','active','past_due','cancelled','expired')),
  current_period_end timestamptz,
  grace_until timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(code)),
  kind text not null check (kind in ('percent','amount')),
  value integer not null check (value > 0),
  max_redemptions integer,
  valid_from timestamptz,
  valid_until timestamptz,
  course_id uuid references public.courses,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint percent_range check (kind <> 'percent' or value <= 100)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete restrict,
  status text not null default 'created' check (status in ('created','paid','failed','refunded','partially_refunded','cancelled')),
  currency text not null,
  subtotal_paise integer not null check (subtotal_paise >= 0),
  discount_paise integer not null default 0 check (discount_paise >= 0),
  tax_paise integer not null default 0 check (tax_paise >= 0),
  total_paise integer not null check (total_paise >= 0),
  coupon_id uuid references public.coupons,
  provider text not null default 'razorpay',
  provider_order_id text unique,
  test_mode boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.orders (user_id);
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders on delete cascade,
  course_id uuid references public.courses,
  plan_id uuid references public.membership_plans,
  unit_price_paise integer not null check (unit_price_paise >= 0),
  constraint one_product check ((course_id is null) <> (plan_id is null))
);
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders on delete restrict,
  provider_payment_id text not null unique,
  amount_paise integer not null check (amount_paise >= 0),
  currency text not null,
  status text not null check (status in ('authorized','captured','failed','refunded')),
  method text,
  created_at timestamptz not null default now()
);
create table public.refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments on delete restrict,
  provider_refund_id text unique,
  amount_paise integer not null check (amount_paise > 0),
  status text not null default 'requested' check (status in ('requested','processed','failed')),
  reason text,
  requested_by uuid references auth.users,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);
-- Verified provider webhooks, de-duplicated by event id.
create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_id text not null,
  event_type text not null,
  payload jsonb not null,
  processed_at timestamptz,
  received_at timestamptz not null default now(),
  unique (provider, event_id)
);
create table public.coupon_redemptions (
  coupon_id uuid references public.coupons,
  order_id uuid references public.orders on delete cascade,
  primary key (coupon_id, order_id)
);

-- Access, independent of how it was paid for.
create table public.entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  course_id uuid references public.courses on delete cascade,
  plan_id uuid references public.membership_plans on delete cascade,
  origin text not null check (origin in ('purchase','subscription','promotion','manual','complimentary','bundle','trial')),
  origin_ref text,
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  revoke_reason text,
  granted_by uuid references auth.users,
  created_at timestamptz not null default now(),
  constraint one_resource check ((course_id is null) <> (plan_id is null)),
  constraint expiry_after_start check (expires_at is null or expires_at > starts_at)
);
create index on public.entitlements (user_id);

-- Single access check shared by RLS and the playback service.
create or replace function private.has_course_access(p_course uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.entitlements e
    left join public.membership_plan_courses mpc on mpc.plan_id = e.plan_id
    left join public.subscriptions s on s.user_id = e.user_id and s.plan_id = e.plan_id
    where e.user_id = (select auth.uid())
      and e.revoked_at is null
      and e.starts_at <= now()
      and (e.expires_at is null or e.expires_at > now())
      and (
        e.course_id = p_course
        or (mpc.course_id = p_course and (
              s.status in ('trialing','active')
              or (s.status = 'past_due' and s.grace_until > now())
            ))
      )
  );
$$;

-- ───────────────────────────────────────────── learning
create table public.lesson_progress (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  lesson_id uuid not null references public.lessons on delete cascade,
  position_sec integer not null default 0 check (position_sec >= 0),
  watched_sec integer not null default 0 check (watched_sec >= 0),
  duration_sec integer,
  completed_at timestamptz,
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create table public.student_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  course_id uuid references public.courses on delete set null,
  lesson_id uuid references public.lessons on delete set null,
  timestamp_sec integer check (timestamp_sec >= 0),
  title text not null default '' check (char_length(title) <= 200),
  body_md text not null default '' check (char_length(body_md) <= 50000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.student_notes (user_id);

create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses on delete cascade,
  lesson_id uuid references public.lessons on delete set null,
  title text not null,
  brief_md text not null default '',
  rubric jsonb not null default '[]',
  allowed_types text[] not null default '{pdf,jpg,png,mp4}',
  status text not null default 'draft' check (status in ('draft','published','archived')),
  created_at timestamptz not null default now()
);
create table public.assignment_submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  status text not null default 'draft' check (status in ('draft','submitted','revision_requested','graded')),
  body_md text not null default '' check (char_length(body_md) <= 20000),
  links text[] not null default '{}',
  files text[] not null default '{}',
  feedback_md text,
  grade jsonb,
  reviewed_by uuid references auth.users,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (assignment_id, user_id)
);

create table public.certificates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete restrict,
  course_id uuid not null references public.courses on delete restrict,
  code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
  holder_name text not null,
  issued_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoke_reason text,
  unique (user_id, course_id)
);

-- ───────────────────────────────────────────── devices & playback
create table public.registered_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  device_key_hash text not null,
  label text not null default 'Browser',
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, device_key_hash)
);
create table public.playback_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  lesson_id uuid not null references public.lessons on delete cascade,
  device_id uuid references public.registered_devices on delete set null,
  lease_expires_at timestamptz not null,
  ended_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.playback_sessions (user_id, lease_expires_at);

-- ───────────────────────────────────────────── notifications, growth, ops
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  kind text not null,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.notifications (user_id, created_at desc);

create table public.waitlist_entries (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  name text check (char_length(name) <= 120),
  course_slug text,
  source text check (char_length(source) <= 60),
  utm jsonb not null default '{}',
  consent_marketing boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index waitlist_email_course on public.waitlist_entries (lower(email), coalesce(course_slug, ''));

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  utm_campaign text,
  notes text,
  starts_at date,
  ends_at date,
  created_at timestamptz not null default now()
);
create table public.content_calendar (
  id uuid primary key default gen_random_uuid(),
  channel text not null default 'instagram',
  series text,
  day integer,
  title text not null,
  status text not null default 'draft' check (status in ('draft','scheduled','published','archived')),
  scheduled_for date,
  created_at timestamptz not null default now()
);

create table public.analytics_events (
  id bigint generated always as identity primary key,
  name text not null check (name in (
    'landing_view','course_view','preview_start','preview_complete','waitlist_submit','register_start','register_complete',
    'checkout_start','coupon_applied','course_start','lesson_start','lesson_resume','lesson_complete','assignment_submit','course_complete')),
  anon_id text check (char_length(anon_id) <= 64),
  user_id uuid default auth.uid(),
  path text check (char_length(path) <= 300),
  props jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index on public.analytics_events (name, created_at);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor uuid,
  action text not null,
  resource_type text not null,
  resource_id text,
  meta jsonb not null default '{}',
  outcome text not null default 'success',
  correlation_id uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now()
);

create table public.system_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
create table public.feature_flags (
  key text primary key,
  enabled boolean not null default false,
  description text
);

-- ───────────────────────────────────────────── audit triggers
create or replace function private.audit_row()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_id text := coalesce((case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end)->>'id',
                        (case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end)->>'user_id');
  v_meta jsonb := '{}';
begin
  if tg_table_name = 'courses' and tg_op = 'UPDATE' then
    if new.price_paise is not distinct from old.price_paise and new.status = old.status and new.sale_enabled = old.sale_enabled then return new; end if;
    v_meta := jsonb_build_object('price', jsonb_build_array(old.price_paise, new.price_paise), 'status', jsonb_build_array(old.status, new.status), 'sale_enabled', new.sale_enabled);
  elsif tg_table_name = 'lessons' and tg_op = 'UPDATE' then
    if new.status = old.status then return new; end if;
    v_meta := jsonb_build_object('status', jsonb_build_array(old.status, new.status));
  elsif tg_table_name = 'user_roles' then
    v_meta := jsonb_build_object('role', coalesce(new.role, old.role), 'user', coalesce(new.user_id, old.user_id));
  elsif tg_table_name = 'entitlements' then
    v_meta := jsonb_build_object('user', coalesce(new.user_id, old.user_id), 'course', coalesce(new.course_id, old.course_id), 'origin', coalesce(new.origin, old.origin), 'revoked_at', case when tg_op = 'DELETE' then null else new.revoked_at end);
  elsif tg_table_name = 'certificates' and tg_op = 'UPDATE' then
    if new.revoked_at is not distinct from old.revoked_at then return new; end if;
    v_meta := jsonb_build_object('revoked_at', new.revoked_at, 'reason', new.revoke_reason);
  end if;
  insert into public.audit_logs (actor, action, resource_type, resource_id, meta)
  values ((select auth.uid()), lower(tg_op), tg_table_name, v_id, v_meta);
  return case when tg_op = 'DELETE' then old else new end;
end $$;

create trigger audit_courses after update on public.courses for each row execute function private.audit_row();
create trigger audit_lessons after update or delete on public.lessons for each row execute function private.audit_row();
create trigger audit_roles after insert or delete on public.user_roles for each row execute function private.audit_row();
create trigger audit_entitlements after insert or update or delete on public.entitlements for each row execute function private.audit_row();
create trigger audit_certificates after update on public.certificates for each row execute function private.audit_row();

create or replace function private.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger touch before update on public.profiles for each row execute function private.touch_updated_at();
create trigger touch before update on public.courses for each row execute function private.touch_updated_at();
create trigger touch before update on public.lessons for each row execute function private.touch_updated_at();
create trigger touch before update on public.student_notes for each row execute function private.touch_updated_at();
create trigger touch before update on public.assignment_submissions for each row execute function private.touch_updated_at();
create trigger touch before update on public.lesson_progress for each row execute function private.touch_updated_at();

-- Students may only change their own submission's content, never its review fields.
create or replace function private.guard_submission()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if private.has_role('instructor') then return new; end if;
  if new.feedback_md is distinct from old.feedback_md or new.grade is distinct from old.grade
     or new.reviewed_by is distinct from old.reviewed_by or new.reviewed_at is distinct from old.reviewed_at
     or new.status not in ('draft','submitted') or old.status = 'graded' then
    raise exception 'not allowed';
  end if;
  if new.status = 'submitted' and old.status <> 'submitted' then new.submitted_at := now(); end if;
  return new;
end $$;
create trigger guard before update on public.assignment_submissions for each row execute function private.guard_submission();

-- Profiles: students can't suspend themselves out of a suspension.
create or replace function private.guard_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_role('super_admin') and new.suspended_at is distinct from old.suspended_at then
    raise exception 'not allowed';
  end if;
  return new;
end $$;
create trigger guard before update on public.profiles for each row execute function private.guard_profile();

-- ───────────────────────────────────────────── privileges & RLS
do $$
declare t text;
begin
  foreach t in array array['profiles','user_roles','courses','course_modules','lessons','lesson_content','media_assets','lesson_media','lesson_resources',
    'membership_plans','membership_plan_courses','subscriptions','coupons','orders','order_items','payments','refunds','payment_events','coupon_redemptions',
    'entitlements','lesson_progress','student_notes','assignments','assignment_submissions','certificates','registered_devices','playback_sessions',
    'notifications','waitlist_entries','campaigns','content_calendar','analytics_events','audit_logs','system_settings','feature_flags']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
  end loop;
end $$;

grant usage on schema private to authenticated, anon;
grant execute on function private.has_role(text), private.is_staff(), private.has_course_access(uuid) to authenticated, anon;

-- Public catalog (listed courses only).
grant select on public.courses, public.course_modules, public.lessons, public.membership_plans, public.membership_plan_courses to anon, authenticated;
create policy listed on public.courses for select using (status in ('coming_soon','published') or private.has_role('content_editor'));
create policy listed on public.course_modules for select using (
  exists (select 1 from public.courses c where c.id = course_id and (c.status in ('coming_soon','published') or private.has_role('content_editor'))));
create policy listed on public.lessons for select using (
  status <> 'archived' and exists (select 1 from public.courses c where c.id = course_id and (c.status in ('coming_soon','published') or private.has_role('content_editor'))));
create policy available on public.membership_plans for select using (available or private.has_role('content_editor'));
create policy visible on public.membership_plan_courses for select using (true);

-- Lesson bodies: free published previews for everyone, the rest with access.
grant select on public.lesson_content, public.lesson_resources to anon, authenticated;
create policy readable on public.lesson_content for select using (
  private.has_role('content_editor') or exists (
    select 1 from public.lessons l
    where l.id = lesson_id and l.status = 'published' and (l.publish_at is null or l.publish_at <= now())
      and (l.is_free_preview or private.has_course_access(l.course_id))));
create policy readable on public.lesson_resources for select using (
  private.has_role('content_editor') or exists (
    select 1 from public.lessons l where l.id = lesson_id and l.status = 'published' and private.has_course_access(l.course_id)));

-- Content editing (content editors & super admins).
grant insert, update, delete on public.courses, public.course_modules, public.lessons, public.lesson_content, public.lesson_resources,
  public.media_assets, public.lesson_media, public.assignments, public.membership_plans, public.membership_plan_courses, public.content_calendar, public.campaigns to authenticated;
grant select on public.media_assets, public.lesson_media, public.content_calendar, public.campaigns to authenticated;
create policy edit on public.courses for all to authenticated using (private.has_role('content_editor')) with check (private.has_role('content_editor'));
create policy edit on public.course_modules for all to authenticated using (private.has_role('content_editor')) with check (private.has_role('content_editor'));
create policy edit on public.lessons for all to authenticated using (private.has_role('content_editor')) with check (private.has_role('content_editor'));
create policy edit on public.lesson_content for all to authenticated using (private.has_role('content_editor')) with check (private.has_role('content_editor'));
create policy edit on public.lesson_resources for all to authenticated using (private.has_role('content_editor')) with check (private.has_role('content_editor'));
create policy edit on public.media_assets for all to authenticated using (private.has_role('content_editor')) with check (private.has_role('content_editor'));
create policy edit on public.lesson_media for all to authenticated using (private.has_role('content_editor')) with check (private.has_role('content_editor'));
create policy edit on public.content_calendar for all to authenticated using (private.has_role('content_editor')) with check (private.has_role('content_editor'));
create policy edit on public.campaigns for all to authenticated using (private.has_role('content_editor')) with check (private.has_role('content_editor'));
create policy edit on public.membership_plans for all to authenticated using (private.has_role('super_admin')) with check (private.has_role('super_admin'));
create policy edit on public.membership_plan_courses for all to authenticated using (private.has_role('super_admin')) with check (private.has_role('super_admin'));

-- Assignments: students read published briefs for courses they can access.
grant select on public.assignments to authenticated;
create policy readable on public.assignments for select to authenticated using (
  private.has_role('instructor') or private.has_role('content_editor') or (status = 'published' and private.has_course_access(course_id)));
create policy edit on public.assignments for all to authenticated using (private.has_role('content_editor')) with check (private.has_role('content_editor'));

-- Profiles & roles.
grant select, update on public.profiles to authenticated;
create policy own on public.profiles for select to authenticated using (id = (select auth.uid()) or private.is_staff());
create policy own_update on public.profiles for update to authenticated using (id = (select auth.uid()) or private.has_role('super_admin')) with check (id = (select auth.uid()) or private.has_role('super_admin'));
grant select, insert, delete on public.user_roles to authenticated;
create policy read on public.user_roles for select to authenticated using (user_id = (select auth.uid()) or private.has_role('super_admin'));
create policy manage on public.user_roles for insert to authenticated with check (private.has_role('super_admin'));
create policy remove on public.user_roles for delete to authenticated using (private.has_role('super_admin'));

-- Access records: students read their own; only super admins grant or revoke.
grant select, insert, update on public.entitlements to authenticated;
create policy own on public.entitlements for select to authenticated using (user_id = (select auth.uid()) or private.has_role('super_admin') or private.has_role('finance_admin'));
create policy grant_access on public.entitlements for insert to authenticated with check (private.has_role('super_admin') and origin in ('manual','complimentary','promotion') and granted_by = (select auth.uid()));
create policy revoke_access on public.entitlements for update to authenticated using (private.has_role('super_admin')) with check (private.has_role('super_admin'));

-- Commerce: read own; finance reads all; writes only by the server (service role).
grant select on public.orders, public.order_items, public.payments, public.refunds, public.subscriptions, public.coupons, public.coupon_redemptions, public.payment_events to authenticated;
create policy own on public.orders for select to authenticated using (user_id = (select auth.uid()) or private.has_role('finance_admin'));
create policy own on public.order_items for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id and (o.user_id = (select auth.uid()) or private.has_role('finance_admin'))));
create policy own on public.payments for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id and (o.user_id = (select auth.uid()) or private.has_role('finance_admin'))));
create policy own on public.refunds for select to authenticated using (private.has_role('finance_admin') or exists (select 1 from public.payments p join public.orders o on o.id = p.order_id where p.id = payment_id and o.user_id = (select auth.uid())));
create policy own on public.subscriptions for select to authenticated using (user_id = (select auth.uid()) or private.has_role('finance_admin'));
create policy finance on public.coupons for select to authenticated using (private.has_role('finance_admin'));
create policy finance on public.coupon_redemptions for select to authenticated using (private.has_role('finance_admin'));
create policy finance on public.payment_events for select to authenticated using (private.has_role('finance_admin'));
grant insert, update on public.coupons to authenticated;
create policy manage on public.coupons for insert to authenticated with check (private.has_role('finance_admin'));
create policy manage_update on public.coupons for update to authenticated using (private.has_role('finance_admin')) with check (private.has_role('finance_admin'));

-- Learning data: strictly own rows.
grant select, insert, update on public.lesson_progress to authenticated;
create policy own on public.lesson_progress for select to authenticated using (user_id = (select auth.uid()) or private.is_staff());
create policy own_write on public.lesson_progress for insert to authenticated with check (
  user_id = (select auth.uid()) and exists (select 1 from public.lessons l where l.id = lesson_id and l.status = 'published' and (l.is_free_preview or private.has_course_access(l.course_id))));
create policy own_update on public.lesson_progress for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Notebooks are private: not even staff can read them.
grant select, insert, update, delete on public.student_notes to authenticated;
create policy own on public.student_notes for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update on public.assignment_submissions to authenticated;
create policy own on public.assignment_submissions for select to authenticated using (user_id = (select auth.uid()) or private.has_role('instructor'));
create policy own_insert on public.assignment_submissions for insert to authenticated with check (
  user_id = (select auth.uid()) and status in ('draft','submitted')
  and exists (select 1 from public.assignments a where a.id = assignment_id and a.status = 'published' and private.has_course_access(a.course_id)));
create policy own_update on public.assignment_submissions for update to authenticated using (user_id = (select auth.uid()) or private.has_role('instructor')) with check (user_id = (select auth.uid()) or private.has_role('instructor'));

grant select, update on public.certificates to authenticated;
create policy own on public.certificates for select to authenticated using (user_id = (select auth.uid()) or private.is_staff());
create policy revoke_cert on public.certificates for update to authenticated using (private.has_role('super_admin')) with check (private.has_role('super_admin'));

grant select, insert, update on public.registered_devices to authenticated;
create policy own on public.registered_devices for select to authenticated using (user_id = (select auth.uid()) or private.has_role('super_admin'));
create policy own_insert on public.registered_devices for insert to authenticated with check (user_id = (select auth.uid()));
create policy own_update on public.registered_devices for update to authenticated using (user_id = (select auth.uid()) or private.has_role('super_admin')) with check (user_id = (select auth.uid()) or private.has_role('super_admin'));
grant select on public.playback_sessions to authenticated;
create policy own on public.playback_sessions for select to authenticated using (user_id = (select auth.uid()) or private.has_role('super_admin'));

grant select, update on public.notifications to authenticated;
create policy own on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy own_read on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Growth: anyone may join the waitlist or log an allowed event; only staff read them.
grant insert on public.waitlist_entries, public.analytics_events to anon, authenticated;
grant select on public.waitlist_entries, public.analytics_events to authenticated;
create policy join_waitlist on public.waitlist_entries for insert to anon, authenticated with check (true);
create policy staff_read on public.waitlist_entries for select to authenticated using (private.has_role('content_editor'));
create policy log_event on public.analytics_events for insert to anon, authenticated with check (user_id is null or user_id = (select auth.uid()));
create policy staff_read on public.analytics_events for select to authenticated using (private.is_staff());

-- Audit log: append-only via triggers; only super admins read it.
grant select on public.audit_logs to authenticated;
create policy admin_read on public.audit_logs for select to authenticated using (private.has_role('super_admin'));

grant select, insert, update on public.system_settings, public.feature_flags to authenticated;
create policy staff_read on public.system_settings for select to authenticated using (private.is_staff());
create policy admin_write on public.system_settings for insert to authenticated with check (private.has_role('super_admin'));
create policy admin_update on public.system_settings for update to authenticated using (private.has_role('super_admin')) with check (private.has_role('super_admin'));
create policy staff_read on public.feature_flags for select to authenticated using (private.is_staff());
create policy admin_write on public.feature_flags for insert to authenticated with check (private.has_role('super_admin'));
create policy admin_update on public.feature_flags for update to authenticated using (private.has_role('super_admin')) with check (private.has_role('super_admin'));

-- Public certificate verification: minimal disclosure, by code only.
create or replace function public.verify_certificate(p_code text)
returns table (holder_name text, course_title text, issued_at timestamptz, valid boolean)
language sql stable security definer set search_path = '' as $$
  select c.holder_name, co.title, c.issued_at, c.revoked_at is null
  from public.certificates c join public.courses co on co.id = c.course_id
  where c.code = upper(trim(p_code));
$$;
revoke all on function public.verify_certificate(text) from public;
grant execute on function public.verify_certificate(text) to anon, authenticated;
