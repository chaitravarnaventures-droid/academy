-- Live checkout. Orders are priced in the database; payment state changes only through
-- server_* functions gated by a server token (sha256 stored here, token lives only in Vercel).
create table if not exists private.server_secrets (name text primary key, token_sha256 text not null);
insert into private.server_secrets values ('academy_server', '3f312dc5ad87555274fcfaaf675393d6b226795d523abb18720c82efe222af88')
  on conflict (name) do update set token_sha256 = excluded.token_sha256;

create or replace function private.server_ok(p_token text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.server_secrets where name = 'academy_server'
    and token_sha256 = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex'));
$$;

create or replace function public.checkout_create_order(p_slug text, p_coupon text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); c record; cp record; v_disc integer := 0; v_total integer; v_order uuid;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'sign_in_required'); end if;
  if not coalesce((select enabled from public.feature_flags where key = 'checkout'), false) then return jsonb_build_object('ok', false, 'error', 'checkout_off'); end if;
  select * into c from public.courses where slug = p_slug and sale_enabled and status in ('published','coming_soon') and price_paise > 0;
  if c.id is null then return jsonb_build_object('ok', false, 'error', 'not_for_sale'); end if;
  if exists (select 1 from public.entitlements e where e.user_id = v_uid and e.course_id = c.id and e.revoked_at is null and (e.expires_at is null or e.expires_at > now())) then
    return jsonb_build_object('ok', false, 'error', 'already_owned'); end if;
  if nullif(trim(p_coupon), '') is not null then
    select * into cp from public.coupons where code = upper(trim(p_coupon));
    if cp.id is null or not cp.active or (cp.valid_from is not null and cp.valid_from > now()) or (cp.valid_until is not null and cp.valid_until <= now())
       or (cp.course_id is not null and cp.course_id <> c.id)
       or (cp.max_redemptions is not null and (select count(*) from public.coupon_redemptions r where r.coupon_id = cp.id) >= cp.max_redemptions) then
      return jsonb_build_object('ok', false, 'error', 'bad_coupon'); end if;
    v_disc := least(c.price_paise, case when cp.kind = 'percent' then (c.price_paise * cp.value) / 100 else cp.value end);
  end if;
  v_total := c.price_paise - v_disc;
  if v_total < 100 then return jsonb_build_object('ok', false, 'error', 'total_too_low'); end if;
  insert into public.orders (user_id, currency, subtotal_paise, discount_paise, total_paise, coupon_id, test_mode)
    values (v_uid, c.currency, c.price_paise, v_disc, v_total, cp.id, false) returning id into v_order;
  insert into public.order_items (order_id, course_id, unit_price_paise) values (v_order, c.id, c.price_paise);
  return jsonb_build_object('ok', true, 'order_id', v_order, 'total', v_total, 'discount', v_disc, 'currency', c.currency, 'title', c.title);
end $$;

create or replace function public.server_attach_order(p_token text, p_order uuid, p_provider_order text, p_test boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not private.server_ok(p_token) then raise exception 'forbidden'; end if;
  update public.orders set provider_order_id = p_provider_order, test_mode = p_test, updated_at = now() where id = p_order and status = 'created' and provider_order_id is null;
  return found;
end $$;

create or replace function public.server_mark_paid(p_token text, p_provider_order text, p_payment text, p_amount integer, p_currency text, p_method text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare o record; v_course uuid; v_days integer;
begin
  if not private.server_ok(p_token) then raise exception 'forbidden'; end if;
  select * into o from public.orders where provider_order_id = p_provider_order for update;
  if o.id is null then return jsonb_build_object('ok', false, 'error', 'order_not_found'); end if;
  if o.status = 'paid' then return jsonb_build_object('ok', true, 'already', true, 'order_id', o.id); end if;
  if p_amount <> o.total_paise or upper(p_currency) <> o.currency then return jsonb_build_object('ok', false, 'error', 'amount_mismatch'); end if;
  insert into public.payments (order_id, provider_payment_id, amount_paise, currency, status, method)
    values (o.id, p_payment, p_amount, upper(p_currency), 'captured', p_method)
    on conflict (provider_payment_id) do update set status = 'captured';
  update public.orders set status = 'paid', updated_at = now() where id = o.id;
  select oi.course_id, c.access_days into v_course, v_days from public.order_items oi join public.courses c on c.id = oi.course_id where oi.order_id = o.id limit 1;
  if v_course is not null and not exists (select 1 from public.entitlements where origin = 'purchase' and origin_ref = o.id::text) then
    insert into public.entitlements (user_id, course_id, origin, origin_ref, expires_at)
      values (o.user_id, v_course, 'purchase', o.id::text, case when v_days is not null then now() + make_interval(days => v_days) end);
  end if;
  if o.coupon_id is not null then insert into public.coupon_redemptions values (o.coupon_id, o.id) on conflict do nothing; end if;
  return jsonb_build_object('ok', true, 'order_id', o.id);
end $$;

create or replace function public.server_mark_failed(p_token text, p_provider_order text, p_payment text, p_amount integer, p_currency text, p_method text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare o record;
begin
  if not private.server_ok(p_token) then raise exception 'forbidden'; end if;
  select * into o from public.orders where provider_order_id = p_provider_order;
  if o.id is null then return false; end if;
  insert into public.payments (order_id, provider_payment_id, amount_paise, currency, status, method)
    values (o.id, p_payment, coalesce(p_amount, 0), upper(coalesce(p_currency, o.currency)), 'failed', p_method) on conflict (provider_payment_id) do nothing;
  return true;
end $$;

create or replace function public.server_record_refund(p_token text, p_payment text, p_refund text, p_amount integer, p_status text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare p record; v_sum integer;
begin
  if not private.server_ok(p_token) then raise exception 'forbidden'; end if;
  select * into p from public.payments where provider_payment_id = p_payment;
  if p.id is null then return jsonb_build_object('ok', false, 'error', 'payment_not_found'); end if;
  insert into public.refunds (payment_id, provider_refund_id, amount_paise, status, reason, processed_at)
    values (p.id, p_refund, p_amount, case when p_status = 'processed' then 'processed' when p_status = 'failed' then 'failed' else 'requested' end, 'Refunded via Razorpay', case when p_status = 'processed' then now() end)
    on conflict (provider_refund_id) do update set status = excluded.status, processed_at = coalesce(public.refunds.processed_at, excluded.processed_at);
  select coalesce(sum(amount_paise), 0) into v_sum from public.refunds where payment_id = p.id and status = 'processed';
  if v_sum >= p.amount_paise then
    update public.payments set status = 'refunded' where id = p.id;
    update public.orders set status = 'refunded', updated_at = now() where id = p.order_id;
    update public.entitlements set revoked_at = now(), revoke_reason = 'Refunded' where origin = 'purchase' and origin_ref = p.order_id::text and revoked_at is null;
  elsif v_sum > 0 then
    update public.orders set status = 'partially_refunded', updated_at = now() where id = p.order_id;
  end if;
  return jsonb_build_object('ok', true, 'refunded_paise', v_sum);
end $$;

create or replace function public.server_log_event(p_token text, p_event text, p_type text, p_payload jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not private.server_ok(p_token) then raise exception 'forbidden'; end if;
  insert into public.payment_events (provider, event_id, event_type, payload, processed_at) values ('razorpay', p_event, p_type, p_payload, now()) on conflict (provider, event_id) do nothing;
  return found;
end $$;

revoke all on function public.checkout_create_order(text, text) from public, anon;
grant execute on function public.checkout_create_order(text, text) to authenticated;
do $$ declare f text; begin
  foreach f in array array['server_attach_order(text,uuid,text,boolean)','server_mark_paid(text,text,text,integer,text,text)','server_mark_failed(text,text,text,integer,text,text)','server_record_refund(text,text,text,integer,text)','server_log_event(text,text,text,jsonb)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop; end $$;
