-- Retire the placeholder catalog from 20261203000100_catalog.sql (no student data in it).
do $$
begin
  if exists (select 1 from public.enrollments) then raise exception 'public.enrollments has rows — refusing to drop'; end if;
  if exists (select 1 from public.notebooks) then raise exception 'public.notebooks has rows — refusing to drop'; end if;
end $$;
drop table public.notebooks;
drop table public.lessons;
drop table public.enrollments;
drop table public.programs;
