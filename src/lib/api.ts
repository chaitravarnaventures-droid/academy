/** Data access. Every read is still filtered by RLS on the server. */
import { db, supabase } from "./supabase";
import { CURRICULUM } from "../content/curriculum";

export interface CourseRow {
  id: string; slug: string; code: string | null; title: string; subtitle: string | null; summary: string | null; audience: string | null;
  duration_label: string | null; outcome: string | null; status: string; price_paise: number | null; currency: string; access_days: number | null;
  lifetime_access: boolean; sale_enabled: boolean;
  /** From the database sale guard (course_sale_status): true only when checkout would accept it. */
  purchasable: boolean; thumbnail_url: string | null; trailer_url: string | null; position: number; required_tools: string[]; prerequisites: string | null;
}
export interface ModuleRow { id: string; course_id: string; position: number; title: string; summary: string | null }
export interface LessonRow {
  id: string; course_id: string; module_id: string; position: number; slug: string; title: string; description: string | null; objective: string | null;
  est_minutes: number | null; is_free_preview: boolean; status: string; publish_at: string | null;
}
export interface CourseWithCurriculum extends CourseRow { modules: (ModuleRow & { lessons: LessonRow[] })[] }

const COURSE_COLS = "id, slug, code, title, subtitle, summary, audience, duration_label, outcome, status, price_paise, currency, access_days, lifetime_access, sale_enabled, thumbnail_url, trailer_url, position, required_tools, prerequisites";

/** Offline fallback: the planned curriculum, clearly marked as not yet available. */
function fallbackCourses(): CourseWithCurriculum[] {
  return CURRICULUM.map((c, i) => ({
    id: `planned-${c.slug}`, slug: c.slug, code: c.code, title: c.title, subtitle: null, summary: c.summary, audience: c.audience, duration_label: c.hours,
    outcome: c.outcome, status: "coming_soon", price_paise: c.pricePaise, currency: "INR", access_days: null, lifetime_access: false, sale_enabled: false, purchasable: false,
    thumbnail_url: null, trailer_url: null, position: i + 1, required_tools: [], prerequisites: null,
    modules: c.modules.map((m, mi) => ({
      id: `${c.slug}-m${mi}`, course_id: c.slug, position: mi + 1, title: m.title, summary: null,
      lessons: m.lessons.map((t, li) => ({ id: `${c.slug}-${mi}-${li}`, course_id: c.slug, module_id: `${c.slug}-m${mi}`, position: li + 1, slug: "", title: t, description: null, objective: null, est_minutes: null, is_free_preview: false, status: "planned", publish_at: null })),
    })),
  }));
}

const withTimeout = <T,>(p: PromiseLike<T>, ms: number) =>
  Promise.race([Promise.resolve(p), new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);

let cache: { at: number; value: { courses: CourseWithCurriculum[]; source: "live" | "planned" } } | null = null;

/** Public catalog. Falls back to the planned curriculum (clearly labelled) if the backend is unreachable. */
export async function listCourses(): Promise<{ courses: CourseWithCurriculum[]; source: "live" | "planned" }> {
  if (!supabase) return { courses: fallbackCourses(), source: "planned" };
  if (cache && Date.now() - cache.at < 30_000) return cache.value;
  try {
    const value = await withTimeout(loadLive(), 8000);
    cache = { at: Date.now(), value };
    return value;
  } catch {
    return { courses: fallbackCourses(), source: "planned" };
  }
}

async function loadLive(): Promise<{ courses: CourseWithCurriculum[]; source: "live" }> {
  const s = supabase!;
  const [c, m, l, g] = await Promise.all([
    s.from("courses").select(COURSE_COLS).order("position"),
    s.from("course_modules").select("id, course_id, position, title, summary").order("position"),
    s.from("lessons").select("id, course_id, module_id, position, slug, title, description, objective, est_minutes, is_free_preview, status, publish_at").order("position"),
    // The sale guard lives in the database; if it can't be read, nothing is shown as buyable.
    s.rpc("course_sale_status").then((r) => r, () => ({ data: null, error: true })),
  ]);
  const buyable = new Set(((g as any)?.data || []).filter((x: any) => x.purchasable).map((x: any) => x.slug as string));
  if (c.error || m.error || l.error) throw new Error((c.error || m.error || l.error)!.message);
  const lessons = (l.data || []) as LessonRow[];
  const modules = (m.data || []) as ModuleRow[];
  return {
    source: "live",
    courses: ((c.data || []) as Omit<CourseRow, "purchasable">[]).map((course) => ({
      ...course,
      purchasable: buyable.has(course.slug),
      modules: modules.filter((x) => x.course_id === course.id).map((mod) => ({ ...mod, lessons: lessons.filter((x) => x.module_id === mod.id) })),
    })),
  };
}

export async function getCourse(slug: string) {
  const { courses, source } = await listCourses();
  return { course: courses.find((c) => c.slug === slug) || null, source };
}

export async function joinWaitlist(input: { email: string; name?: string; course_slug?: string; consent_marketing: boolean; source?: string }) {
  const utm = Object.fromEntries([...new URLSearchParams(location.search)].filter(([k]) => k.startsWith("utm_")).map(([k, v]) => [k, v.slice(0, 100)]));
  const { error } = await db().from("waitlist_entries").insert({ ...input, email: input.email.trim().toLowerCase(), utm });
  // Duplicate sign-ups are fine — don't reveal whether an email is already on the list.
  if (error && error.code !== "23505") throw new Error("We couldn't add you right now. Please try again.");
}

export async function myLearning(userId: string) {
  const s = db();
  const [ents, progress, subs] = await Promise.all([
    s.from("entitlements").select("id, course_id, plan_id, origin, starts_at, expires_at, revoked_at").eq("user_id", userId),
    s.from("lesson_progress").select("lesson_id, position_sec, watched_sec, duration_sec, completed_at, updated_at").eq("user_id", userId).order("updated_at", { ascending: false }),
    s.from("subscriptions").select("plan_id, status, grace_until, current_period_end").eq("user_id", userId),
  ]);
  return { entitlements: ents.data || [], progress: progress.data || [], subscriptions: subs.data || [] };
}
