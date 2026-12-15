# Deployment checklist
1. `npm test && npm run build` pass.
2. Migrations reviewed, applied in order to project `lkbvknfpaniyivmpiqhl` only; run tests/rls.sql.
3. Vercel project `academy` (team chaitravarna): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` set; server secrets only when the provider is verified.
4. Supabase Auth → URL configuration: add the deployment domain to Site URL and Redirect URLs.
5. Push to `main` → Vercel builds; inspect deployment state and runtime logs.
6. Checkout is on; whether a course can actually be bought is decided by the sale guard (`min_published_lessons_for_sale`, status, `sale_enabled`). Check Admin → course → Pricing & access for the verdict.
7. Staff need MFA (TOTP) — keep it enabled in Supabase Auth.

## Domain
The only public address is **https://academy.thechantingstudio.in** (production domain on Vercel project `academy`).
Every push to `main` deploys to production and Vercel attaches this domain automatically.
All `*.vercel.app` addresses permanently redirect to it (vercel.json `redirects`).
