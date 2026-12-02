# Implementation status

Legend: ✅ done & verified · 🟡 built, needs a provider/credentials · ⬜ not started

## Foundation
- ✅ Independent repo, Supabase project and Vercel project verified before writes
- ✅ Design system inherited from Studio OS (tokens, rail, active pill, jelly buttons, sheen, glass, dialogs, themed select)
- ✅ Light / Dark / System + independent Aura, no flash on load, `academy:` storage keys, portals inherit theme
- ✅ Screenshot QA: public, Learning OS and Admin OS in light, dark and Aura at 1440 / 1280 / 390 px (backend mocked in the sandbox)

## Database & security
- ✅ Schema (35 tables), RLS on every table, role table, audit triggers, guards on submissions/profiles
- ✅ 26 RLS checks passed in real role contexts (anon, two students) — tests/rls.sql
- ✅ Security advisor: one intentional warning (public certificate verification)
- ✅ 4 programs / 146 planned lessons seeded; nothing published

## Public site
- ✅ Home, programs, program detail (curriculum, structured data without ratings), instructor, membership, pricing, waitlist (UTM capture, consent), verify certificate, contact
- ✅ Terms of Use, Privacy Policy (DPDP Act 2023), Refund & Cancellation (7 days, <20% watched), Delivery, Contact — business details editable in Admin → Settings (drafts: have them reviewed by a professional)
- ⬜ Real trailer, portrait and approved stills (editable slots in place)
- ✅ Sitemap and robots on academy.thechantingstudio.in

## Accounts
- ✅ Sign up (generic responses, no enumeration), sign in, forgot/reset password, safe redirects, sign out
- ✅ Demo student + demo admin accounts
- ⬜ Social sign-in, MFA enforcement for admins (enable in Supabase Auth settings)

## Learning OS
- ✅ Overview with onboarding, my/explore courses, course view with progress, lesson page, private notebook (autosave, search, delete with confirm), assignments, certificates, notifications, billing, devices, account & appearance, deletion request, support
- ✅ VdoCipher DRM playback: server-issued OTP, moving watermark, 2 devices / 1 stream lease, observed-progress completion
- ✅ Director's Room: Instagram subscribers verified by hand (30-day access), separate from programs
- ⬜ Assignment submission form & file uploads (tables + RLS ready)

## Admin OS
- ✅ Overview (live counts only), course builder (details, pricing/access with sale guard, modules & lessons add/rename/reorder/publish/unpublish/delete with confirms, lesson notes & exercise, unsaved-change warning), media list, publishing calendar, students (search, pagination), student detail (grant/revoke access, roles, suspend), enrollments, assignment review list, certificates (revoke), memberships, orders (CSV), refunds, coupons, waitlist (CSV), analytics (defined denominators), security, audit log (filters, pagination), integrations status, feature flags
- ⬜ Grading UI, certificate issuance automation, notification sending

## Commerce & playback (fail closed)
- 🟡 Razorpay abstraction: order creation, payment & webhook signature verification (unit-tested); endpoints return 503
- ✅ VdoCipher connected (key confirmed working by the owner); Media Vault uploads direct to VdoCipher
- ⬜ Order → payment → entitlement transaction, refunds, subscriptions lifecycle, device/lease enforcement — after provider accounts are verified

## Not production-ready until
Business address/phone/GSTIN filled in · legal review · Razorpay verified & webhooks tested · real lessons published · admin MFA on.
