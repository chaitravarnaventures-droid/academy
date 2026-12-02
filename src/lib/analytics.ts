import { supabase } from "./supabase";

type EventName =
  | "landing_view" | "course_view" | "preview_start" | "preview_complete" | "waitlist_submit" | "register_start" | "register_complete"
  | "checkout_start" | "coupon_applied" | "course_start" | "lesson_start" | "lesson_resume" | "lesson_complete" | "assignment_submit" | "course_complete";

const ANON_KEY = "academy:anon-id";
function anonId() {
  try {
    let id = localStorage.getItem(ANON_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(ANON_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}
/** Respect Do Not Track / Global Privacy Control. */
const optedOut = () => (navigator as any).globalPrivacyControl === true || navigator.doNotTrack === "1";

/** Learning & acquisition events only. Financial events are recorded by the server. No note contents, no PII. */
export function track(name: EventName, props: Record<string, string | number | boolean> = {}) {
  if (!supabase || optedOut()) return;
  void supabase.from("analytics_events").insert({ name, anon_id: anonId(), path: location.pathname.slice(0, 300), props }).then(() => {});
}
