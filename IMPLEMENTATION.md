# Implementation status

_Last updated 15 Dec 2026 (launch-readiness branch). Migrations `checkout_sale_guard` and `staff_require_mfa` are applied to the live database (15 Dec); the matching UI ships when this branch is merged._

Legend: ✅ done & verified · 🟡 built, needs a provider/credentials · ⬜ not started

## Foundation
- ✅ Independent repo, Supabase project and Vercel project verified before writes
- ✅ Design system inherited from Studio OS (tokens, rail, active pill, jelly buttons, sheen, glass, dialogs, themed select)
- ✅ Light / Dark / System + independent Aura, no flash on load, `academy:` storage keys, portals inherit theme
- ✅ Screenshot QA: public, Learning OS and Admin OS in light, dark and Aura at 1440 / 1280 / 390 px (backend mocked in the sandbox)

## Database & security
- ✅ Schema (35 tables), RLS on every table, role table, audit triggers, guards on submissions/profiles
- ✅ RLS checks in real role contexts (anon, two students, admin with and without MFA) — tests/rls.sql; 22 checks incl. the checkout guard and MFA gate passed against live data on 15 Dec (run in a transaction, rolled back)
- ✅ Security advisor: one intentional warning (public certificate verification)
- ✅ 4 programs / 146 planned lessons seeded. Program 01: 24 lessons, only lesson 1 published (free preview; attached video is a 15-second test clip titled “demo”)

## Public site
- ✅ Home, programs, program detail (curriculum, structured data without ratings), instructor, membership, pricing, waitlist (UTM capture, consent), verify certificate, contact
- ✅ Terms of Use, Privacy Policy (DPDP Act 2023), Refund & Cancellation (7 days, <20% watched), Delivery, Contact — business details editable in Admin → Settings (drafts: have them reviewed by a professional)
- ⬜ Real trailer, portrait and approved stills (editable slots in place)
- ✅ Sitemap and robots on academy.thechantingstudio.in

## Accounts
- ✅ Sign up (generic responses, no enumeration), sign in, forgot/reset password, safe redirects, sign out
- ✅ MFA (TOTP) required for every staff power: database (`has_role`/`is_staff` need `aal2`) + Admin OS enrol/verify screen; TOTP must be on in Supabase Auth
- 🟡 `npm run grant-admin -- <email>` to grant staff roles locally (service role) — owner to run for their account
- 🟡 Demo admin + demo student (`@chantingacademy.test`): still active; to be banned (rows kept for audit) once the owner's admin access is confirmed. No demo login or seed exists in app code
- ⬜ Social sign-in

## Learning OS
- ✅ Overview with onboarding, my/explore courses, course view with progress, lesson page, private notebook (autosave, search, delete with confirm), assignments, certificates, notifications, billing, devices, account & appearance, deletion request, support
- ✅ VdoCipher DRM playback: server-issued OTP, moving watermark, 2 devices / 1 stream lease, observed-progress completion
- ✅ Director's Room: Instagram subscribers verified by hand (30-day access), separate from programs
- ⬜ Assignment submission form & file uploads (tables + RLS ready)

## Admin OS
- ✅ Overview (live counts only), course builder (details, pricing/access with sale guard, modules & lessons add/rename/reorder/publish/unpublish/delete with confirms, lesson notes & exercise, unsaved-change warning), media list, publishing calendar, students (search, pagination), student detail (grant/revoke access, roles, suspend), enrollments, assignment review list, certificates (revoke), memberships, orders (CSV), refunds, coupons, waitlist (CSV), analytics (defined denominators), security, audit log (filters, pagination), integrations status, feature flags
- ⬜ Grading UI, certificate issuance automation, notification sending

## Commerce & playback
- ✅ Razorpay checkout is live (feature flag `checkout` = on): DB-priced orders, payment signature + capture verification, webhook (paid / failed / refund), entitlement grant and revoke
- ✅ Sale guard (live): checkout refuses any course that isn’t `published`, isn’t `sale_enabled`, or has fewer than `min_published_lessons_for_sale` (default 8) published lessons with ready video. Public pages show “Join the waitlist” until it passes. Program 01 set to `sale_enabled = false`
- ✅ Fixed: full-price checkout without a coupon raised an error in `checkout_create_order`
- ⚠️ Coupon `RZPTEST1` (₹1,498 off → ₹1 total) is active with no limits; two unpaid ₹1 orders exist from testing
- ✅ VdoCipher connected (key confirmed working by the owner); Media Vault uploads direct to VdoCipher
- ✅ Device limit (2) and one-stream lease enforced in `playback_authorize`
- ⬜ Subscriptions lifecycle, admin-initiated refunds from Admin OS

## Not production-ready until
Business address/phone/GSTIN filled in · legal review · real lessons published (sale guard passes) · admin MFA on in Supabase Auth · demo accounts disabled · `RZPTEST1` deactivated.
