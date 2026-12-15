-- Launch readiness, task 1: never sell a course that has nothing to watch.
--
-- A course is purchasable only when ALL of these hold (checked in the database, so the
-- server checkout function enforces it whatever the UI shows):
--   • feature flag `checkout` is on
--   • courses.sale_enabled, a price > 0 and explicit access terms (existing constraint)
--   • courses.status = 'published'  (coming_soon / draft / archived are refused)
--   • at least `min_published_lessons_for_sale` lessons are published (and past publish_at)
--     with a READY video attached (media_assets.status = 'ready' and a provider asset id)

insert into public.system_settings (key, value) values ('min_published_lessons_for_sale', '8'::jsonb)
  on conflict (key) do nothing;

-- Published lessons with a playable video, per course.
create or replace function private.ready_lesson_count(p_course uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::integer
  from public.lessons l
  join public.lesson_media lm on lm.lesson_id = l.id
  join public.media_assets ma on ma.id = lm.media_id
  where l.course_id = p_course and l.status = 'published' and (l.publish_at is null or l.publish_at <= now())
    and ma.status = 'ready' and ma.provider_asset_id is not null;
$$;

-- Why a course can't be bought right now (null = it can).
create or replace function private.course_sale_block(p_course uuid)
returns text language plpgsql stable security definer set search_path = '' as $$
declare c record; v_min integer;
begin
  select id, status, sale_enabled, price_paise into c from public.courses where id = p_course;
  if c.id is null then return 'not_found'; end if;
  if not coalesce((select enabled from public.feature_flags where key = 'checkout'), false) then return 'checkout_off'; end if;
  if not c.sale_enabled or coalesce(c.price_paise, 0) <= 0 then return 'not_for_sale'; end if;
  if c.status <> 'published' then return 'not_published'; end if;
  -- Missing or malformed setting falls back to the default (fail closed, never to 0).
  select case when jsonb_typeof(value) = 'number' then greatest((value)::text::integer, 1) end into v_min
    from public.system_settings where key = 'min_published_lessons_for_sale';
  if private.ready_lesson_count(c.id) < coalesce(v_min, 8) then return 'too_few_lessons'; end if;
  return null;
end $$;

-- Public, read-only: which listed courses can be bought (drives Enroll vs Join the waitlist).
create or replace function public.course_sale_status()
returns table (slug text, purchasable boolean, reason text, ready_lessons integer, min_lessons integer)
language sql stable security definer set search_path = '' as $$
  select c.slug,
         private.course_sale_block(c.id) is null,
         private.course_sale_block(c.id),
         private.ready_lesson_count(c.id),
         coalesce((select case when jsonb_typeof(value) = 'number' then greatest((value)::text::integer, 1) end
                   from public.system_settings where key = 'min_published_lessons_for_sale'), 8)
  from public.courses c
  where c.status in ('coming_soon','published') or private.has_role('content_editor');
$$;
revoke all on function public.course_sale_status() from public;
grant execute on function public.course_sale_status() to anon, authenticated;

-- Checkout: same as 20261203000600 plus the sale guard, and a fix: without a coupon the old
-- version read cp.id from an unassigned record and raised (every full-price checkout failed).
-- Only courses that pass the guard get an order.
create or replace function public.checkout_create_order(p_slug text, p_coupon text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); c record; cp record; v_disc integer := 0; v_total integer; v_order uuid; v_block text; v_coupon uuid;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'sign_in_required'); end if;
  if not coalesce((select enabled from public.feature_flags where key = 'checkout'), false) then return jsonb_build_object('ok', false, 'error', 'checkout_off'); end if;
  select * into c from public.courses where slug = p_slug;
  if c.id is null then return jsonb_build_object('ok', false, 'error', 'not_for_sale'); end if;
  v_block := private.course_sale_block(c.id);
  if v_block is not null then
    return jsonb_build_object('ok', false, 'error', case when v_block in ('not_published','too_few_lessons') then v_block else 'not_for_sale' end);
  end if;
  if exists (select 1 from public.entitlements e where e.user_id = v_uid and e.course_id = c.id and e.revoked_at is null and (e.expires_at is null or e.expires_at > now())) then
    return jsonb_build_object('ok', false, 'error', 'already_owned'); end if;
  if nullif(trim(p_coupon), '') is not null then
    select * into cp from public.coupons where code = upper(trim(p_coupon));
    if cp.id is null or not cp.active or (cp.valid_from is not null and cp.valid_from > now()) or (cp.valid_until is not null and cp.valid_until <= now())
       or (cp.course_id is not null and cp.course_id <> c.id)
       or (cp.max_redemptions is not null and (select count(*) from public.coupon_redemptions r where r.coupon_id = cp.id) >= cp.max_redemptions) then
      return jsonb_build_object('ok', false, 'error', 'bad_coupon'); end if;
    v_coupon := cp.id;
    v_disc := least(c.price_paise, case when cp.kind = 'percent' then (c.price_paise * cp.value) / 100 else cp.value end);
  end if;
  v_total := c.price_paise - v_disc;
  if v_total < 100 then return jsonb_build_object('ok', false, 'error', 'total_too_low'); end if;
  insert into public.orders (user_id, currency, subtotal_paise, discount_paise, total_paise, coupon_id, test_mode)
    values (v_uid, c.currency, c.price_paise, v_disc, v_total, v_coupon, false) returning id into v_order;
  insert into public.order_items (order_id, course_id, unit_price_paise) values (v_order, c.id, c.price_paise);
  return jsonb_build_object('ok', true, 'order_id', v_order, 'total', v_total, 'discount', v_disc, 'currency', c.currency, 'title', c.title);
end $$;
revoke all on function public.checkout_create_order(text, text) from public, anon;
grant execute on function public.checkout_create_order(text, text) to authenticated;

-- Program 01 is not ready to sell. Re-enable from Admin once Modules 1–3 are live;
-- the guard above still refuses it until it is published with enough ready lessons.
update public.courses set sale_enabled = false where slug = 'ai-film-foundations';
