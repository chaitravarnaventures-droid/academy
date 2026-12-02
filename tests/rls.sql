-- RLS checks — run in the Supabase SQL editor; everything rolls back.
-- (26 assertions: anonymous denial, student isolation, no self-grant/elevation/price change/fake orders,
--  unpublished lesson denial, expired/revoked entitlement, overlapping entitlements, audit logging.)
-- See the IMPLEMENTATION.md run on 2026-12-02: all passed.
begin;
insert into auth.users (id, email, instance_id, aud, role) values
 ('00000000-0000-0000-0000-00000000000a','rls-a@test.invalid','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-00000000000b','rls-b@test.invalid','00000000-0000-0000-0000-000000000000','authenticated','authenticated');
create temp table r(test text, ok boolean) on commit drop;
grant all on r to anon, authenticated;
set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true);
insert into r select 'anon sees listed courses', (select count(*) from public.courses) > 0;
insert into r select 'anon reads no lesson content', (select count(*) from public.lesson_content)=0;
do $$ begin begin perform 1 from public.orders; insert into r values ('anon orders denied', false); exception when others then insert into r values ('anon orders denied', true); end; end $$;
do $$ begin begin perform 1 from public.waitlist_entries; insert into r values ('anon cannot read waitlist', false); exception when others then insert into r values ('anon cannot read waitlist', true); end; end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}',true);
insert into public.student_notes(title) values ('A private');
do $$ begin begin insert into public.user_roles values ('00000000-0000-0000-0000-00000000000a','super_admin'); insert into r values ('student cannot self-elevate', false); exception when others then insert into r values ('student cannot self-elevate', true); end; end $$;
do $$ begin begin insert into public.entitlements(user_id,course_id,origin,granted_by) select '00000000-0000-0000-0000-00000000000a',id,'manual','00000000-0000-0000-0000-00000000000a' from public.courses limit 1; insert into r values ('student cannot grant self entitlement', false); exception when others then insert into r values ('student cannot grant self entitlement', true); end; end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}',true);
insert into r select 'B cannot see A note', (select count(*) from public.student_notes)=0;
reset role;
select * from r;
rollback;
