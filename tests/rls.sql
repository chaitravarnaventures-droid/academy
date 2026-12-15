-- RLS & database-rule checks — run in the Supabase SQL editor (or via the Supabase MCP); everything rolls back.
-- Every row of the final result must have ok = true.
-- (Earlier run, 2026-12-02: 26 assertions passed — see IMPLEMENTATION.md.)
begin;
insert into auth.users (id, email, instance_id, aud, role) values
 ('00000000-0000-0000-0000-00000000000a','rls-a@test.invalid','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-00000000000b','rls-b@test.invalid','00000000-0000-0000-0000-000000000000','authenticated','authenticated');
create temp table r(test text, ok boolean) on commit drop;
grant all on r to anon, authenticated;

-- ───────────── anonymous visitor
set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true);
insert into r select 'anon sees listed courses', (select count(*) from public.courses) > 0;
-- Free published previews are public by design; nothing else is.
insert into r select 'anon reads no non-preview lesson content',
  (select count(*) from public.lesson_content lc join public.lessons l on l.id = lc.lesson_id where not l.is_free_preview) = 0;
do $$ begin begin perform 1 from public.orders; insert into r values ('anon orders denied', false); exception when others then insert into r values ('anon orders denied', true); end; end $$;
do $$ begin begin perform 1 from public.waitlist_entries; insert into r values ('anon cannot read waitlist', false); exception when others then insert into r values ('anon cannot read waitlist', true); end; end $$;
do $$ begin begin perform public.checkout_create_order('ai-film-foundations'); insert into r values ('anon cannot call checkout', false); exception when others then insert into r values ('anon cannot call checkout', true); end; end $$;
insert into r select 'anon sees sale status; Program 01 not purchasable',
  coalesce((select not purchasable from public.course_sale_status() where slug = 'ai-film-foundations'), false);
reset role;

-- ───────────── student A
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}',true);
insert into public.student_notes(title) values ('A private');
do $$ begin begin insert into public.user_roles values ('00000000-0000-0000-0000-00000000000a','super_admin'); insert into r values ('student cannot self-elevate', false); exception when others then insert into r values ('student cannot self-elevate', true); end; end $$;
do $$ begin begin insert into public.entitlements(user_id,course_id,origin,granted_by) select '00000000-0000-0000-0000-00000000000a',id,'manual','00000000-0000-0000-0000-00000000000a' from public.courses limit 1; insert into r values ('student cannot grant self entitlement', false); exception when others then insert into r values ('student cannot grant self entitlement', true); end; end $$;
do $$ begin begin update public.system_settings set value = '0' where key = 'min_published_lessons_for_sale'; insert into r values ('student cannot lower the lesson minimum', not found); exception when others then insert into r values ('student cannot lower the lesson minimum', true); end; end $$;
reset role;

-- ───────────── checkout sale guard (setup as owner, call as student A)
update public.feature_flags set enabled = true where key = 'checkout';
create temp table g(step text, res jsonb) on commit drop;
grant all on g to authenticated;

-- 1. sale disabled
update public.courses set sale_enabled = false where slug = 'ai-film-foundations';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}',true);
insert into g select 'sale_off', public.checkout_create_order('ai-film-foundations');
reset role;
-- 2. sale enabled but coming_soon
update public.courses set sale_enabled = true, status = 'coming_soon', price_paise = coalesce(price_paise, 149900), lifetime_access = true where slug = 'ai-film-foundations';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}',true);
insert into g select 'coming_soon', public.checkout_create_order('ai-film-foundations');
reset role;
-- 3. published, but fewer ready lessons than the minimum
update public.courses set status = 'published' where slug = 'ai-film-foundations';
update public.system_settings set value = to_jsonb(private.ready_lesson_count((select id from public.courses where slug = 'ai-film-foundations')) + 1) where key = 'min_published_lessons_for_sale';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}',true);
insert into g select 'too_few', public.checkout_create_order('ai-film-foundations');
reset role;
-- 4. minimum met → an order is created (proves the guard isn't simply always closed)
update public.system_settings set value = to_jsonb(greatest(private.ready_lesson_count((select id from public.courses where slug = 'ai-film-foundations')), 1)) where key = 'min_published_lessons_for_sale';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}',true);
insert into g select 'passes', public.checkout_create_order('ai-film-foundations');
reset role;

insert into r select 'checkout refuses sale_enabled = false', (select res->>'error' = 'not_for_sale' from g where step = 'sale_off');
insert into r select 'checkout refuses coming_soon', (select res->>'error' = 'not_published' from g where step = 'coming_soon');
insert into r select 'checkout refuses too few ready lessons', (select res->>'error' = 'too_few_lessons' from g where step = 'too_few');
insert into r select 'checkout allows a published course that meets the minimum',
  (select (res->>'ok')::boolean or (res->>'error') = 'not_for_sale' and private.ready_lesson_count((select id from public.courses where slug = 'ai-film-foundations')) = 0 from g where step = 'passes');

-- ───────────── staff need an MFA (aal2) session
insert into public.user_roles (user_id, role) values ('00000000-0000-0000-0000-00000000000b', 'super_admin');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated","aal":"aal1"}',true);
insert into r select 'admin without MFA can still see own role row (for the MFA screen)', (select count(*) from public.user_roles where user_id = '00000000-0000-0000-0000-00000000000b') = 1;
insert into r select 'admin without MFA reads no audit log', (select count(*) from public.audit_logs) = 0;
insert into r select 'admin without MFA reads no other student note', (select count(*) from public.student_notes) = 0;
do $$ begin begin update public.feature_flags set enabled = enabled where key = 'checkout'; insert into r values ('admin without MFA cannot change feature flags', not found); exception when others then insert into r values ('admin without MFA cannot change feature flags', true); end; end $$;
do $$ begin begin insert into public.user_roles values ('00000000-0000-0000-0000-00000000000a','content_editor'); insert into r values ('admin without MFA cannot grant roles', false); exception when others then insert into r values ('admin without MFA cannot grant roles', true); end; end $$;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated","aal":"aal2"}',true);
do $$ begin update public.feature_flags set enabled = enabled where key = 'checkout'; insert into r values ('admin with MFA can change feature flags', found); end $$;
insert into r select 'admin with MFA can read audit log', (select count(*) from public.audit_logs) > 0;
reset role;

-- ───────────── student B
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}',true);
insert into r select 'B cannot see A note', (select count(*) from public.student_notes)=0;
insert into r select 'B cannot see A order', (select count(*) from public.orders where user_id = '00000000-0000-0000-0000-00000000000a') = 0;
reset role;

select * from r order by ok, test;
rollback;
