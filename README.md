# The Chanting Academy

Filmmaking education for the AI era — the education vertical of The Chanting Studio.
Independent application: its own GitHub repo (chaitravarnaventures-droid/academy), Supabase project
(`lkbvknfpaniyivmpiqhl`) and Vercel project (`academy`, team `chaitravarna`). No runtime dependency on the studio.

## Architecture
- **Frontend:** React 19 + Vite 6 + TypeScript (strict) + Tailwind 4 + Motion 12 + Lucide — the same stack as Studio OS, so its design system is reused faithfully (see docs/ADR-001.md).
- **Routing:** React Router 7 — public site (`/`), Student Learning OS (`/learn`), Academy Admin OS (`/admin`, lazy-loaded).
- **Backend:** Supabase (Postgres + Auth + RLS). Every rule is enforced in the database; the UI only reflects it.
- **Server functions:** `api/` on Vercel (checkout, payment webhooks, protected playback) — fail closed until providers are verified.
- **Design system:** `src/design-system/` (tokens, theme, Aura, motion, dialogs, select, shell, components). Reference: docs/DESIGN-SYSTEM.md.

## Commands
```
npm install
npm run dev         # local dev (needs .env.local — see .env.example)
npm test            # unit tests (entitlements, pricing, completion, signatures)
npm run build       # typecheck + production build
npm run seed:sql    # regenerate the curriculum seed migration from src/content/curriculum.ts
npm run grant-admin -- <email> [--role …] [--dry-run]   # grant a staff role (local only, service role)
```

## Admin access
Staff roles live in `user_roles`. Grant one from your own machine with the service-role key (never commit it, never deploy it):
```
# .env.local (git-ignored) or the shell:
#   VITE_SUPABASE_URL=https://lkbvknfpaniyivmpiqhl.supabase.co
#   SUPABASE_SERVICE_ROLE_KEY=<Supabase → Project settings → API → service_role>
npm run grant-admin -- you@example.com              # super_admin (default)
npm run grant-admin -- editor@example.com --role content_editor
npm run grant-admin -- you@example.com --dry-run    # show what would change
```
The account must exist first (sign up and confirm the email). The script refuses any other Supabase project, prints only a masked email,
and the grant is recorded in the audit log.

**MFA is required for staff.** Every staff check in the database (`private.has_role`, `private.is_staff`) also requires an `aal2` session
(migration `20261215000200_staff_require_mfa`). A staff account signed in with only a password has student powers; Admin OS shows an
"authenticator app" enrolment/verification screen until the session is upgraded. TOTP must be enabled in Supabase → Authentication → Multi-factor.
Lost authenticator: remove the factor in Supabase → Authentication → Users → (user) → MFA factors, then enrol again.

## Environment
Browser (public): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (Academy project only — the client refuses any other project).
Server only (Vercel settings, never `VITE_`): `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `VDOCIPHER_API_SECRET`, `EMAIL_PROVIDER_API_KEY`.

## Database
Migrations in `supabase/migrations`, applied in filename order:
1. `20261203000100_catalog` — original placeholder (superseded)
2. `20261203000150_retire_placeholder_catalog` — drops it (guarded: refuses if it holds student data)
3. `20261203000200_academy_core` — schema, roles, RLS, audit triggers
4. `20261203000300_seed_curriculum` — 4 programs, 21 modules, 146 **planned** lessons, 30-day Instagram plan, feature flags
5. `20261203000400`–`000600` — Director's Room & playback, public business settings, live checkout
6. `20261215000100_checkout_sale_guard` — sale guard, `course_sale_status()`, Program 01 off sale
7. `20261215000200_staff_require_mfa` — staff powers need an aal2 session
RLS tests: `tests/rls.sql` (run in a transaction; it rolls back).

## Security notes
Roles live in `user_roles` (never user metadata). Notebooks are private even from staff. Audit log is append-only via triggers.
Checkout and protected playback are live (`feature_flags`). Checkout only accepts a course the database sale guard allows (published, on sale, enough published lessons with ready video — `course_sale_status()`); endpoints still return 503 if their server secrets are missing.
`verify_certificate()` is intentionally callable without sign-in: exact code → name, course, date, valid.

## Visual provenance
Design source: trdmsc-pixel/newbhakty @ `5036129b1fc27e81c1df6ebc5bb771109e354516` (read-only). Copied presentation-only files: studio-os.css, motion.tsx, aura.tsx (AuraBackdrop), ConfirmDialog.tsx, ThemedSelect.tsx, dialog CSS. No studio business logic, data, keys or endpoints.

## Known limitations
See IMPLEMENTATION.md.
