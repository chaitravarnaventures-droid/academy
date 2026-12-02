-- Business details shown on the public legal & contact pages (editable by super admins).
grant select on public.system_settings to anon;
create policy public_business on public.system_settings for select to anon, authenticated using (key = 'business');
insert into public.system_settings (key, value) values ('business', jsonb_build_object(
  'legal_name', 'Chaitravarna Ventures Private Limited',
  'brand', 'The Chanting Academy',
  'support_email', 'studio@thechantingstudio.in',
  'phone', '',
  'address', '',
  'gstin', '',
  'grievance_officer', '',
  'jurisdiction', 'New Delhi, India',
  'policies_effective', '2026-12-03'
)) on conflict (key) do nothing;
