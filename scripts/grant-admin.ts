/**
 * Grant an Academy staff role (default super_admin) to an existing account, by email.
 * Run LOCALLY with the service-role key — never deploy this, never put the key in a VITE_ variable.
 *
 *   SUPABASE_SERVICE_ROLE_KEY=… npm run grant-admin -- you@example.com
 *   npm run grant-admin -- you@example.com --role content_editor
 *   npm run grant-admin -- you@example.com --dry-run
 *
 * The key is also read from .env.local if present. The account must already exist (sign up first).
 * The grant is written to user_roles, which the audit trigger records in audit_logs.
 * Admin OS still requires the account to finish MFA (TOTP) before any staff power applies.
 */
import { createClient } from "@supabase/supabase-js";

const ACADEMY_REF = "lkbvknfpaniyivmpiqhl";
const ROLES = ["super_admin", "content_editor", "instructor", "finance_admin"] as const;

try {
  (process as any).loadEnvFile?.(".env.local");
} catch {
  /* no .env.local — use the shell environment */
}

const args = process.argv.slice(2);
const email = args.find((a) => !a.startsWith("--"))?.trim().toLowerCase();
const roleIdx = args.indexOf("--role");
const role = (roleIdx >= 0 ? args[roleIdx + 1] : "super_admin") as (typeof ROLES)[number];
const dryRun = args.includes("--dry-run");

const fail = (msg: string): never => {
  console.error(`grant-admin: ${msg}`);
  process.exit(1);
};
const mask = (e: string) => e.replace(/^(.{1,2}).*(@.*)$/, "$1***$2");

if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail("usage: npm run grant-admin -- <email> [--role super_admin|content_editor|instructor|finance_admin] [--dry-run]");
if (!ROLES.includes(role)) fail(`unknown role "${role}"`);

const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim();
const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
if (!url.includes(ACADEMY_REF)) fail(`SUPABASE_URL / VITE_SUPABASE_URL must point at the Academy project (${ACADEMY_REF}).`);
if (!key) fail("SUPABASE_SERVICE_ROLE_KEY is not set (shell or .env.local).");

const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

async function findUser(target: string) {
  for (let page = 1; page < 100; page++) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) fail(`couldn't list users: ${error.message}`);
    const hit = data.users.find((u) => (u.email || "").toLowerCase() === target);
    if (hit) return hit;
    if (data.users.length < 1000) return null;
  }
  return null;
}

const user = await findUser(email!);
if (!user) fail(`no account for ${mask(email!)} — sign up on the site first, confirm the email, then run this again.`);
if (user!.banned_until && new Date(user!.banned_until) > new Date()) fail(`${mask(email!)} is banned; unban it in Supabase Auth first.`);

const { data: existing, error: readErr } = await sb.from("user_roles").select("role").eq("user_id", user!.id);
if (readErr) fail(`couldn't read roles: ${readErr.message}`);
const has = (existing || []).map((r: { role: string }) => r.role);
console.log(`Account ${mask(email!)} (${user!.id}) — current roles: ${has.length ? has.join(", ") : "none"}`);

if (has.includes(role)) {
  console.log(`Already ${role}. Nothing to do.`);
  process.exit(0);
}
if (dryRun) {
  console.log(`Dry run: would grant ${role}.`);
  process.exit(0);
}
const { error } = await sb.from("user_roles").insert({ user_id: user!.id, role });
if (error) fail(`couldn't grant ${role}: ${error.message}`);
console.log(`Granted ${role}. Sign in at /admin — you'll be asked to set up an authenticator app (TOTP) before Admin OS opens.`);
