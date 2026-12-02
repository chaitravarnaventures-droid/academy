/**
 * Access rules — the TypeScript mirror of private.has_course_access() in the database.
 * The database is the enforcement point; this is used by the server functions and
 * for showing the right state in the UI. Keep both in step (tests/entitlements.test.ts).
 */
export type SubscriptionStatus = "trialing" | "active" | "past_due" | "cancelled" | "expired";
export interface Entitlement {
  course_id: string | null;
  plan_id: string | null;
  starts_at: string;
  expires_at: string | null;
  revoked_at: string | null;
}
export interface Subscription { plan_id: string; status: SubscriptionStatus; grace_until: string | null }
export interface PlanCourse { plan_id: string; course_id: string }

const t = (s: string) => new Date(s).getTime();

export function entitlementLive(e: Entitlement, now = Date.now()) {
  return !e.revoked_at && t(e.starts_at) <= now && (!e.expires_at || t(e.expires_at) > now);
}

export function subscriptionGrantsAccess(s: Subscription | undefined, now = Date.now()) {
  if (!s) return false;
  if (s.status === "trialing" || s.status === "active") return true;
  return s.status === "past_due" && !!s.grace_until && t(s.grace_until) > now;
}

/** True when any live entitlement grants the course, directly or through an active membership. */
export function hasCourseAccess(
  courseId: string,
  ents: Entitlement[],
  subs: Subscription[] = [],
  planCourses: PlanCourse[] = [],
  now = Date.now()
): boolean {
  return ents.some((e) => {
    if (!entitlementLive(e, now)) return false;
    if (e.course_id) return e.course_id === courseId;
    if (!e.plan_id) return false;
    const covers = planCourses.some((pc) => pc.plan_id === e.plan_id && pc.course_id === courseId);
    return covers && subscriptionGrantsAccess(subs.find((s) => s.plan_id === e.plan_id), now);
  });
}

export interface LessonGate { status: string; publish_at: string | null; is_free_preview: boolean; course_id: string }
/** Can this viewer open this lesson's content? */
export function canOpenLesson(l: LessonGate, access: boolean, now = Date.now()) {
  const live = l.status === "published" && (!l.publish_at || t(l.publish_at) <= now);
  return live && (l.is_free_preview || access);
}
