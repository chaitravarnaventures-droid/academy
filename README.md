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
```

## Environment
Browser (public): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (Academy project only — the client refuses any other project).
Server only (Vercel settings, never `VITE_`): `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `VDOCIPHER_API_SECRET`, `EMAIL_PROVIDER_API_KEY`.

## Database
Migrations in `supabase/migrations`, applied in filename order:
1. `20261203000100_catalog` — original placeholder (superseded)
2. `20261203000150_retire_placeholder_catalog` — drops it (guarded: refuses if it holds student data)
3. `20261203000200_academy_core` — schema, roles, RLS, audit triggers
4. `20261203000300_seed_curriculum` — 4 programs, 21 modules, 146 **planned** lessons, 30-day Instagram plan, feature flags
RLS tests: `tests/rls.sql` (run in a transaction; it rolls back).

## Security notes
Roles live in `user_roles` (never user metadata). Notebooks are private even from staff. Audit log is append-only via triggers.
Checkout and protected playback are off (`feature_flags`) and their endpoints return 503 until the providers are verified.
`verify_certificate()` is intentionally callable without sign-in: exact code → name, course, date, valid.

## Visual provenance
Design source: trdmsc-pixel/newbhakty @ `5036129b1fc27e81c1df6ebc5bb771109e354516` (read-only). Copied presentation-only files: studio-os.css, motion.tsx, aura.tsx (AuraBackdrop), ConfirmDialog.tsx, ThemedSelect.tsx, dialog CSS. No studio business logic, data, keys or endpoints.

## Known limitations
See IMPLEMENTATION.md.
