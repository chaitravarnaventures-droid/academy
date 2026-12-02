import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate, Outlet, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  Award, Bell, Clapperboard, Instagram, BookOpen, Compass, CreditCard, FileText, FolderOpen, Gauge, HelpCircle, LifeBuoy, Lock, MonitorSmartphone, NotebookPen, PlayCircle, Plus, Search, Trash2, User,
} from "lucide-react";
import { WorkspaceShell, type NavGroup } from "../../design-system/shell";
import { Button, ButtonLink, Card, EmptyState, ErrorState, Field, Input, Loading, PageHeader, ProgressBar, SectionTitle, StatusChip, Switch, Table, Td, Textarea, Unavailable } from "../../design-system/ui";
import { ThemeSwitch } from "../../design-system/theme";
import { askConfirm } from "../../design-system/ConfirmDialog";
import { useAuth } from "../../lib/auth";
import { db } from "../../lib/supabase";
import { listCourses, myLearning, type CourseWithCurriculum, type LessonRow } from "../../lib/api";
import { hasCourseAccess, canOpenLesson } from "../../lib/entitlements";
import { autoComplete, canMarkComplete, courseProgress, mergeHeartbeat, watchedRatio } from "../../lib/completion";
import { ProtectedPlayer } from "../../design-system/ProtectedPlayer";
import { formatDate, formatDateTime, formatMoney, plural } from "../../lib/format";
import { useSeo } from "../public/PublicLayout";

// ───────────────────────────────────────────── data hook
interface LearnData {
  courses: CourseWithCurriculum[];
  entitlements: any[];
  progress: any[];
  subscriptions: any[];
}
function useLearnData() {
  const { user } = useAuth();
  const [data, set] = useState<LearnData | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    if (!user) return;
    setError("");
    try {
      const [c, l] = await Promise.all([listCourses(), myLearning(user.id)]);
      set({ courses: c.courses, ...l });
    } catch (e: any) {
      setError(e.message || "Couldn't load your learning.");
    }
  }, [user]);
  useEffect(() => {
    void load();
  }, [load]);
  const access = useCallback((courseId: string) => (data ? hasCourseAccess(courseId, data.entitlements, data.subscriptions as any) : false), [data]);
  return { data, error, reload: load, access };
}

// ───────────────────────────────────────────── layout
export const LearnLayout: React.FC = () => {
  const { ready, user, profile, signOut } = useAuth();
  const loc = useLocation();
  const nav = useNavigate();
  useSeo("My learning", undefined, true);
  if (!ready) return <Loading />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname)}`} replace />;
  if (profile?.suspended_at) return <div className="p-8"><ErrorState title="Account suspended" message="Your access is paused. Contact support if you think this is a mistake." /></div>;

  const groups: NavGroup[] = [
    { label: "Learn", items: [
      { to: "/learn", label: "Overview", icon: <Gauge />, end: true },
      { to: "/learn/courses", label: "My courses", icon: <BookOpen /> },
      { to: "/learn/explore", label: "Explore courses", icon: <Compass /> },
      { to: "/learn/assignments", label: "Assignments", icon: <FileText /> },
    ] },
    { label: "Your studio", items: [
      { to: "/learn/room", label: "Director's Room", icon: <Clapperboard /> },
      { to: "/learn/notebook", label: "Director's Notebook", icon: <NotebookPen /> },
      { to: "/learn/resources", label: "Resource library", icon: <FolderOpen /> },
      { to: "/learn/certificates", label: "Certificates", icon: <Award /> },
      { to: "/learn/notifications", label: "Notifications", icon: <Bell /> },
    ] },
    { label: "Account", items: [
      { to: "/learn/billing", label: "Billing", icon: <CreditCard /> },
      { to: "/learn/devices", label: "Devices", icon: <MonitorSmartphone /> },
      { to: "/learn/account", label: "Account & appearance", icon: <User /> },
      { to: "/learn/support", label: "Support", icon: <LifeBuoy /> },
    ] },
  ];
  return (
    <WorkspaceShell
      product="Learning OS"
      pillId="learn-nav"
      groups={groups}
      user={{ name: profile?.display_name || user.email?.split("@")[0] || "Student", email: user.email || undefined }}
      onSignOut={async () => {
        if (await askConfirm("Sign out of the Academy?")) {
          await signOut();
          nav("/");
        }
      }}
      topRight={<ButtonLink href="/courses" size="sm" tone="ghost">Public site</ButtonLink>}
    >
      <Outlet />
    </WorkspaceShell>
  );
};

const lessonsOf = (c: CourseWithCurriculum) => c.modules.flatMap((m) => m.lessons);

// ───────────────────────────────────────────── overview
export const LearnOverview: React.FC = () => {
  const { profile, user } = useAuth();
  const { data, error, reload, access } = useLearnData();
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const mine = data.courses.filter((c) => access(c.id));
  const done = new Set(data.progress.filter((p) => p.completed_at).map((p) => p.lesson_id));
  const recent = data.progress.slice(0, 1)[0];
  const recentLesson = recent && data.courses.flatMap(lessonsOf).find((l) => l.id === recent.lesson_id);
  const name = profile?.display_name || user?.email?.split("@")[0];
  return (
    <>
      <PageHeader eyebrow={new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })} title={`Welcome${name ? `, ${name}` : ""}`} sub={mine.length ? "Pick up where you left off." : "Your learning space is ready."} />
      {mine.length === 0 ? (
        <div className="grid lg:grid-cols-[1.4fr_1fr] gap-4">
          <Card>
            <SectionTitle title="Getting started" sub="No programs on your account yet." />
            <ol className="space-y-3 text-[14.5px]" style={{ color: "var(--sos-text-2)" }}>
              {[
                ["Choose a program", "Start with AI Film Foundations if you're new to filmmaking."],
                ["Set your appearance", "Light, dark or system — and the Aura background — in Account."],
                ["Open your Director's Notebook", "Keep notes as you learn; they're private to you."],
              ].map(([t, b], i) => (
                <li key={t} className="flex gap-3">
                  <span className="w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-[13px] font-bold" style={{ background: "var(--sos-violet-soft)", color: "var(--sos-primary)" }}>{i + 1}</span>
                  <span><span className="font-semibold" style={{ color: "var(--sos-text-1)" }}>{t}.</span> {b}</span>
                </li>
              ))}
            </ol>
            <div className="mt-5 flex flex-wrap gap-2"><ButtonLink href="/learn/explore" tone="primary">Explore programs</ButtonLink><ButtonLink href="/learn/notebook">Open notebook</ButtonLink></div>
          </Card>
          <Card>
            <SectionTitle title="Programs opening" />
            <div className="space-y-2">
              {data.courses.map((c) => (
                <Link key={c.id} to={`/courses/${c.slug}`} className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-[14px] hover:bg-[var(--sos-surface-2)]">
                  <span className="text-[14px] font-medium" style={{ color: "var(--sos-text-1)" }}>{c.title}</span>
                  <StatusChip tone={c.status === "published" ? "ok" : "warn"}>{c.status === "published" ? "Open" : "Coming soon"}</StatusChip>
                </Link>
              ))}
            </div>
          </Card>
        </div>
      ) : (
        <div className="grid lg:grid-cols-[1.4fr_1fr] gap-4">
          <div className="space-y-4">
            {recentLesson && (
              <Card>
                <p className="text-[12px] font-semibold uppercase tracking-[0.1em]" style={{ color: "var(--sos-primary)" }}>Continue learning</p>
                <p className="text-[18px] font-semibold mt-1" style={{ color: "var(--sos-text-1)" }}>{recentLesson.title}</p>
                <p className="text-[13px]" style={{ color: "var(--sos-text-3)" }}>Last opened {formatDateTime(recent.updated_at)}</p>
                <div className="mt-4"><ButtonLink href={`/learn/course/${data.courses.find((c) => c.id === recentLesson.course_id)?.slug}/lesson/${recentLesson.id}`} tone="primary" icon={<PlayCircle className="w-4 h-4" />}>Resume</ButtonLink></div>
              </Card>
            )}
            {mine.map((c) => {
              const ls = lessonsOf(c);
              const pct = courseProgress(ls.filter((l) => l.status === "published").length, ls.filter((l) => done.has(l.id)).length);
              return (
                <Card key={c.id}>
                  <div className="flex items-center justify-between gap-3">
                    <div><p className="text-[16px] font-semibold" style={{ color: "var(--sos-text-1)" }}>{c.title}</p><p className="text-[13px]" style={{ color: "var(--sos-text-3)" }}>{pct}% complete</p></div>
                    <ButtonLink href={`/learn/course/${c.slug}`} size="sm">Open</ButtonLink>
                  </div>
                  <div className="mt-3"><ProgressBar value={pct} label={`${c.title} progress`} /></div>
                </Card>
              );
            })}
          </div>
          <Card>
            <SectionTitle title="Upcoming assignments" />
            <p className="text-[14px]" style={{ color: "var(--sos-text-3)" }}>Assignments appear here when your programs publish them.</p>
          </Card>
        </div>
      )}
    </>
  );
};

// ───────────────────────────────────────────── courses
export const LearnCourses: React.FC<{ explore?: boolean }> = ({ explore }) => {
  const { data, error, reload, access } = useLearnData();
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const list = explore ? data.courses : data.courses.filter((c) => access(c.id));
  return (
    <>
      <PageHeader title={explore ? "Explore courses" : "My courses"} sub={explore ? "Every Academy program." : "Programs on your account."} />
      {list.length === 0 ? (
        <EmptyState icon={<BookOpen className="w-5 h-5" />} title="No courses yet" body="When you enrol in a program, it appears here." action={<ButtonLink href="/learn/explore" tone="primary">Explore courses</ButtonLink>} />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {list.map((c) => {
            const has = access(c.id);
            return (
              <Card key={c.id} className="flex flex-col gap-3">
                <div className="flex items-center justify-between"><span className="sos-num text-[12px] font-semibold tracking-[0.12em]" style={{ color: "var(--sos-primary)" }}>PROGRAM {c.code}</span>{has ? <StatusChip tone="ok">Enrolled</StatusChip> : <StatusChip tone={c.status === "published" ? "info" : "warn"}>{c.status === "published" ? "Available" : "Coming soon"}</StatusChip>}</div>
                <p className="text-[18px] font-semibold" style={{ color: "var(--sos-text-1)" }}>{c.title}</p>
                <p className="text-[14px] flex-1" style={{ color: "var(--sos-text-2)" }}>{c.summary}</p>
                <div className="flex gap-2">{has ? <ButtonLink href={`/learn/course/${c.slug}`} tone="primary" size="sm">Open</ButtonLink> : <ButtonLink href={`/courses/${c.slug}`} size="sm">Details</ButtonLink>}</div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
};

export const LearnCourse: React.FC = () => {
  const { slug } = useParams();
  const { data, error, reload, access } = useLearnData();
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const c = data.courses.find((x) => x.slug === slug);
  if (!c) return <EmptyState title="Course not found" action={<ButtonLink href="/learn/courses">My courses</ButtonLink>} />;
  const has = access(c.id);
  const done = new Set(data.progress.filter((p) => p.completed_at).map((p) => p.lesson_id));
  const ls = lessonsOf(c);
  const pct = courseProgress(ls.filter((l) => l.status === "published").length, ls.filter((l) => done.has(l.id)).length);
  return (
    <>
      <PageHeader eyebrow={`Program ${c.code}`} title={c.title} sub={has ? `${pct}% complete` : "Preview — enrol to unlock all lessons."} actions={!has ? <ButtonLink href={`/courses/${c.slug}`} tone="primary">Enrolment details</ButtonLink> : undefined} />
      {has && <div className="mb-6"><ProgressBar value={pct} label="Course progress" /></div>}
      <div className="space-y-4">
        {c.modules.map((m) => (
          <Card key={m.id} pad={false}>
            <div className="px-5 py-4 border-b" style={{ borderColor: "var(--sos-border)" }}>
              <p className="text-[12px] font-semibold" style={{ color: "var(--sos-text-3)" }}>Module {m.position}</p>
              <p className="text-[16px] font-semibold" style={{ color: "var(--sos-text-1)" }}>{m.title}</p>
            </div>
            <ol>
              {m.lessons.map((l) => {
                const open = canOpenLesson(l, has);
                return (
                  <li key={l.id} className="border-b last:border-b-0" style={{ borderColor: "var(--sos-border)" }}>
                    {open ? (
                      <Link to={`/learn/course/${c.slug}/lesson/${l.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-[var(--sos-surface-2)]">
                        <PlayCircle className="w-4 h-4 shrink-0" style={{ color: done.has(l.id) ? "var(--sos-green)" : "var(--sos-primary)" }} />
                        <span className="flex-1 text-[14.5px]" style={{ color: "var(--sos-text-1)" }}>{l.title}</span>
                        {done.has(l.id) && <StatusChip tone="ok">Done</StatusChip>}
                        {l.is_free_preview && !has && <StatusChip tone="info">Preview</StatusChip>}
                      </Link>
                    ) : (
                      <div className="flex items-center gap-3 px-5 py-3">
                        <Lock className="w-4 h-4 shrink-0" style={{ color: "var(--sos-text-3)" }} />
                        <span className="flex-1 text-[14.5px]" style={{ color: "var(--sos-text-2)" }}>{l.title}</span>
                        <span className="text-[12px]" style={{ color: "var(--sos-text-3)" }}>{l.status === "published" ? "Enrol to unlock" : "In production"}</span>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          </Card>
        ))}
      </div>
    </>
  );
};

// ───────────────────────────────────────────── lesson + player
export const LearnLesson: React.FC = () => {
  const { slug, lessonId } = useParams();
  const { data, error, reload, access } = useLearnData();
  const [content, setContent] = useState<{ body_md: string; exercise_md: string } | null | "denied">(null);
  useEffect(() => {
    if (!lessonId) return;
    // RLS returns nothing unless the lesson is published and you have access (or it's a free preview).
    db().from("lesson_content").select("body_md, exercise_md").eq("lesson_id", lessonId).maybeSingle().then(({ data: d }) => setContent(d || "denied"));
  }, [lessonId]);
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const c = data.courses.find((x) => x.slug === slug);
  const all = c ? lessonsOf(c) : [];
  const idx = all.findIndex((l) => l.id === lessonId);
  const l = all[idx];
  if (!c || !l) return <EmptyState title="Lesson not found" />;
  const allowed = canOpenLesson(l, access(c.id));
  return (
    <div className="grid xl:grid-cols-[1fr_340px] gap-5 items-start">
      <div className="space-y-4 min-w-0">
        {allowed ? (
          <LessonPlayer lessonId={l.id} />
        ) : (
          <div className="sos-card aspect-video overflow-hidden flex items-center justify-center text-center p-6" style={{ background: "#0B0B0F", borderColor: "transparent" }}>
            <div className="text-white/80 max-w-md">
              <Lock className="w-8 h-8 mx-auto mb-2" />
              <p className="text-[15px] font-semibold">This lesson is locked</p>
              <p className="text-[13px] text-white/60 mt-1">{l.status === "published" ? "Enrol in this program to watch." : "This lesson is still in production."}</p>
            </div>
          </div>
        )}
        <div>
          <p className="text-[12.5px] font-semibold" style={{ color: "var(--sos-text-3)" }}>Lesson {l.position} · {c.title}</p>
          <h1 className="sos-display text-[26px] md:text-[30px] font-semibold" style={{ color: "var(--sos-text-1)" }}>{l.title}</h1>
          {l.objective && <p className="text-[14.5px] mt-1" style={{ color: "var(--sos-text-2)" }}>{l.objective}</p>}
        </div>
        {content && content !== "denied" ? (
          <>
            <Card><SectionTitle title="Lesson notes" /><div className="text-[15px] whitespace-pre-wrap" style={{ color: "var(--sos-text-2)" }}>{content.body_md || "No written notes for this lesson."}</div></Card>
            {content.exercise_md && <Card><SectionTitle title="Practical exercise" /><div className="text-[15px] whitespace-pre-wrap" style={{ color: "var(--sos-text-2)" }}>{content.exercise_md}</div></Card>}
          </>
        ) : null}
        <div className="flex justify-between gap-2">
          {idx > 0 ? <ButtonLink href={`/learn/course/${c.slug}/lesson/${all[idx - 1].id}`} size="sm">← Previous</ButtonLink> : <span />}
          {idx < all.length - 1 && <ButtonLink href={`/learn/course/${c.slug}/lesson/${all[idx + 1].id}`} size="sm">Next →</ButtonLink>}
        </div>
      </div>
      <aside className="space-y-4">
        <LessonNotes courseId={c.id} lessonId={l.id} />
        <Card pad={false}>
          <p className="px-4 py-3 text-[13px] font-semibold border-b" style={{ color: "var(--sos-text-1)", borderColor: "var(--sos-border)" }}>Curriculum</p>
          <ol className="max-h-[420px] overflow-y-auto">
            {all.map((x) => (
              <li key={x.id}>
                <Link to={`/learn/course/${c.slug}/lesson/${x.id}`} aria-current={x.id === l.id ? "page" : undefined} className="block px-4 py-2 text-[13.5px] hover:bg-[var(--sos-surface-2)]" style={{ color: x.id === l.id ? "var(--sos-primary)" : "var(--sos-text-2)", fontWeight: x.id === l.id ? 600 : 400 }}>
                  {x.position}. {x.title}
                </Link>
              </li>
            ))}
          </ol>
        </Card>
      </aside>
    </div>
  );
};

/** Player + progress: observed watch time only; complete once 80% is watched (or there's no video). */
const LessonPlayer: React.FC<{ lessonId: string }> = ({ lessonId }) => {
  const { user } = useAuth();
  const [prog, setProg] = useState<{ position_sec: number; watched_sec: number; duration_sec: number | null; completed_at: string | null } | null>(null);
  const [noVideo, setNoVideo] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    db().from("lesson_progress").select("position_sec, watched_sec, duration_sec, completed_at").eq("lesson_id", lessonId).maybeSingle().then(({ data }) => setProg(data || null));
  }, [lessonId]);
  const onWatch = useCallback(async (beat: { position_sec: number; elapsed_sec: number; duration_sec: number | null }) => {
    setProg((p) => {
      const next = { ...mergeHeartbeat(p || { position_sec: 0, watched_sec: 0 }, beat), duration_sec: beat.duration_sec ?? p?.duration_sec ?? null, completed_at: p?.completed_at ?? null };
      if (autoComplete(next.watched_sec, next.duration_sec) && !next.completed_at) next.completed_at = new Date().toISOString();
      void db().from("lesson_progress").upsert({ user_id: user!.id, lesson_id: lessonId, ...next }, { onConflict: "user_id,lesson_id" });
      return next;
    });
  }, [lessonId, user]);
  const complete = async () => {
    setBusy(true);
    const next = { position_sec: prog?.position_sec || 0, watched_sec: prog?.watched_sec || 0, duration_sec: prog?.duration_sec ?? null, completed_at: new Date().toISOString() };
    const { error } = await db().from("lesson_progress").upsert({ user_id: user!.id, lesson_id: lessonId, ...next }, { onConflict: "user_id,lesson_id" });
    setBusy(false);
    if (!error) setProg(next);
  };
  const ratio = watchedRatio(prog?.watched_sec || 0, prog?.duration_sec);
  const canComplete = noVideo || canMarkComplete(prog?.watched_sec || 0, prog?.duration_sec);
  return (
    <div className="space-y-3">
      <ProtectedPlayer itemId={lessonId} onWatch={onWatch} onUnavailable={(code) => code === "no_video" && setNoVideo(true)} />
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[180px]"><ProgressBar value={prog?.completed_at ? 100 : Math.round(ratio * 100)} label="Watched" /></div>
        {prog?.completed_at ? (
          <StatusChip tone="ok">Completed</StatusChip>
        ) : (
          <Button size="sm" tone={canComplete ? "primary" : "soft"} disabled={!canComplete} busy={busy} onClick={complete} title={canComplete ? undefined : "Watch at least 80% of the video first"}>
            Mark complete
          </Button>
        )}
      </div>
    </div>
  );
};

const LessonNotes: React.FC<{ courseId: string; lessonId: string }> = ({ courseId, lessonId }) => {
  const [notes, setNotes] = useState<any[]>([]);
  const [draft, setDraft] = useState("");
  const load = useCallback(() => db().from("student_notes").select("id, body_md, created_at").eq("lesson_id", lessonId).order("created_at").then(({ data }) => setNotes(data || [])), [lessonId]);
  useEffect(() => {
    void load();
  }, [load]);
  const add = async () => {
    if (!draft.trim()) return;
    await db().from("student_notes").insert({ course_id: courseId, lesson_id: lessonId, body_md: draft.trim().slice(0, 50000), title: "" });
    setDraft("");
    void load();
  };
  return (
    <Card>
      <p className="text-[13px] font-semibold mb-2" style={{ color: "var(--sos-text-1)" }}>My notes for this lesson</p>
      <div className="space-y-2 mb-3">
        {notes.length === 0 && <p className="text-[13px]" style={{ color: "var(--sos-text-3)" }}>Private to you.</p>}
        {notes.map((n) => <p key={n.id} className="text-[13.5px] px-3 py-2 rounded-[12px] whitespace-pre-wrap" style={{ background: "var(--sos-surface-2)", color: "var(--sos-text-1)" }}>{n.body_md}</p>)}
      </div>
      <Textarea aria-label="New note" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Write a note…" className="min-h-[80px]" />
      <Button size="sm" tone="primary" className="mt-2" onClick={add} disabled={!draft.trim()} icon={<Plus className="w-4 h-4" />}>Add note</Button>
    </Card>
  );
};

// ───────────────────────────────────────────── notebook (autosave, search, delete)
export const LearnNotebook: React.FC = () => {
  const [notes, setNotes] = useState<any[] | null>(null);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const [saving, setSaving] = useState<"" | "saving" | "saved">("");
  const load = useCallback(async () => {
    const { data, error } = await db().from("student_notes").select("id, title, body_md, updated_at, lesson_id").order("updated_at", { ascending: false });
    if (error) throw error;
    setNotes(data || []);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const current = notes?.find((n) => n.id === sel) || null;

  // Autosave the open note 700 ms after typing stops.
  useEffect(() => {
    if (!current) return;
    setSaving("saving");
    const t = setTimeout(async () => {
      await db().from("student_notes").update({ title: current.title.slice(0, 200), body_md: current.body_md.slice(0, 50000) }).eq("id", current.id);
      setSaving("saved");
    }, 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.title, current?.body_md]);

  const edit = (patch: any) => setNotes((ns) => (ns || []).map((n) => (n.id === sel ? { ...n, ...patch } : n)));
  const create = async () => {
    const { data } = await db().from("student_notes").insert({ title: "Untitled note", body_md: "" }).select("id, title, body_md, updated_at, lesson_id").single();
    if (data) {
      setNotes((ns) => [data, ...(ns || [])]);
      setSel(data.id);
    }
  };
  const remove = async () => {
    if (!current || !(await askConfirm(`Delete “${current.title || "Untitled"}”?\nThis note will be permanently removed.`))) return;
    await db().from("student_notes").delete().eq("id", current.id);
    setSel(null);
    void load();
  };
  const filtered = useMemo(() => (notes || []).filter((n) => !q || `${n.title} ${n.body_md}`.toLowerCase().includes(q.toLowerCase())), [notes, q]);
  if (!notes) return <Loading />;
  return (
    <>
      <PageHeader title="Director's Notebook" sub="Private notes — nobody else can read them, including Academy staff." actions={<Button tone="primary" icon={<Plus className="w-4 h-4" />} onClick={create}>New note</Button>} />
      <div className="grid lg:grid-cols-[320px_1fr] gap-4">
        <Card pad={false}>
          <div className="p-3 border-b" style={{ borderColor: "var(--sos-border)" }}>
            <label className="relative block"><Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--sos-text-3)" }} /><Input aria-label="Search notes" placeholder="Search notes" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" /></label>
          </div>
          <ul className="max-h-[60vh] overflow-y-auto">
            {filtered.length === 0 && <li className="p-4 text-[13.5px]" style={{ color: "var(--sos-text-3)" }}>{q ? "No notes match." : "No notes yet."}</li>}
            {filtered.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => setSel(n.id)} className="w-full text-left px-4 py-3 border-b hover:bg-[var(--sos-surface-2)]" style={{ borderColor: "var(--sos-border)", background: n.id === sel ? "var(--sos-violet-soft)" : undefined }}>
                  <span className="block text-[14px] font-semibold truncate" style={{ color: "var(--sos-text-1)" }}>{n.title || "Untitled"}</span>
                  <span className="block text-[12px]" style={{ color: "var(--sos-text-3)" }}>{formatDateTime(n.updated_at)}</span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
        {current ? (
          <Card>
            <div className="flex items-center justify-between gap-3 mb-3">
              <span className="text-[12px]" style={{ color: "var(--sos-text-3)" }} role="status">{saving === "saving" ? "Saving…" : saving === "saved" ? "Saved" : ""}</span>
              <Button tone="danger" size="sm" icon={<Trash2 className="w-4 h-4" />} onClick={remove}>Delete</Button>
            </div>
            <Input aria-label="Title" value={current.title} onChange={(e) => edit({ title: e.target.value })} className="text-[17px] font-semibold mb-3" />
            <Textarea aria-label="Note" value={current.body_md} onChange={(e) => edit({ body_md: e.target.value })} className="min-h-[50vh]" placeholder="Write freely. Plain text is stored as-is and never run as code." />
          </Card>
        ) : (
          <EmptyState icon={<NotebookPen className="w-5 h-5" />} title="Pick a note or start a new one" body="Notes you add from a lesson also appear here." />
        )}
      </div>
    </>
  );
};

// ───────────────────────────────────────────── assignments, resources, certificates, notifications
export const LearnAssignments: React.FC = () => {
  const [rows, set] = useState<any[] | null>(null);
  useEffect(() => {
    db().from("assignments").select("id, title, status, course_id").then(({ data }) => set(data || []));
  }, []);
  if (!rows) return <Loading />;
  return (
    <>
      <PageHeader title="Assignments" sub="Briefs, submissions and feedback for your programs." />
      {rows.length === 0 ? <EmptyState icon={<FileText className="w-5 h-5" />} title="No assignments yet" body="Assignments appear when a program you're enrolled in publishes one." /> : (
        <Table head={["Assignment", "Status"]}>{rows.map((r) => <tr key={r.id}><Td>{r.title}</Td><Td><StatusChip tone="info">{r.status}</StatusChip></Td></tr>)}</Table>
      )}
    </>
  );
};

export const LearnResources: React.FC = () => (
  <>
    <PageHeader title="Resource library" sub="Reference sheets, templates and downloads from your lessons." />
    <EmptyState icon={<FolderOpen className="w-5 h-5" />} title="No resources yet" body="Resources attached to published lessons you can access show up here." />
  </>
);

export const LearnCertificates: React.FC = () => {
  const [rows, set] = useState<any[] | null>(null);
  useEffect(() => {
    db().from("certificates").select("id, code, issued_at, revoked_at, course_id").then(({ data }) => set(data || []));
  }, []);
  if (!rows) return <Loading />;
  return (
    <>
      <PageHeader title="Certificates" sub="Academy-issued course completion certificates — not an external accreditation." />
      {rows.length === 0 ? <EmptyState icon={<Award className="w-5 h-5" />} title="No certificates yet" body="Finish every lesson and the final project of a program to earn one." /> : (
        <Table head={["Code", "Issued", "Status"]}>{rows.map((r) => <tr key={r.id}><Td className="sos-tabular">{r.code}</Td><Td>{formatDate(r.issued_at)}</Td><Td><StatusChip tone={r.revoked_at ? "danger" : "ok"}>{r.revoked_at ? "Revoked" : "Valid"}</StatusChip></Td></tr>)}</Table>
      )}
    </>
  );
};

export const LearnNotifications: React.FC = () => {
  const [rows, set] = useState<any[] | null>(null);
  const load = () => db().from("notifications").select("id, title, body, link, read_at, created_at").order("created_at", { ascending: false }).limit(100).then(({ data }) => set(data || []));
  useEffect(() => {
    void load();
  }, []);
  if (!rows) return <Loading />;
  const markAll = async () => {
    await db().from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
    void load();
  };
  return (
    <>
      <PageHeader title="Notifications" actions={rows.some((r) => !r.read_at) ? <Button size="sm" onClick={markAll}>Mark all read</Button> : undefined} />
      {rows.length === 0 ? <EmptyState icon={<Bell className="w-5 h-5" />} title="You're all caught up" /> : (
        <div className="space-y-2">{rows.map((r) => (
          <Card key={r.id} className="flex gap-3">
            <span className="w-2 h-2 rounded-full mt-2 shrink-0" style={{ background: r.read_at ? "transparent" : "var(--sos-primary)" }} aria-label={r.read_at ? undefined : "Unread"} />
            <div><p className="text-[14.5px] font-semibold" style={{ color: "var(--sos-text-1)" }}>{r.title}</p>{r.body && <p className="text-[13.5px]" style={{ color: "var(--sos-text-2)" }}>{r.body}</p>}<p className="text-[12px] mt-1" style={{ color: "var(--sos-text-3)" }}>{formatDateTime(r.created_at)}</p></div>
          </Card>
        ))}</div>
      )}
    </>
  );
};

// ───────────────────────────────────────────── billing, devices, account, support
export const LearnBilling: React.FC = () => {
  const [orders, set] = useState<any[] | null>(null);
  useEffect(() => {
    db().from("orders").select("id, status, currency, total_paise, created_at, test_mode").order("created_at", { ascending: false }).then(({ data }) => set(data || []));
  }, []);
  if (!orders) return <Loading />;
  return (
    <>
      <PageHeader title="Billing" sub="Orders, receipts and memberships." />
      {orders.length === 0 ? <EmptyState icon={<CreditCard className="w-5 h-5" />} title="No orders yet" body="Purchases and receipts will be listed here." /> : (
        <Table head={["Date", "Amount", "Status"]}>{orders.map((o) => <tr key={o.id}><Td>{formatDate(o.created_at)}</Td><Td className="sos-tabular">{formatMoney(o.total_paise, o.currency)}{o.test_mode && " (test)"}</Td><Td><StatusChip tone={o.status === "paid" ? "ok" : o.status === "failed" ? "danger" : "muted"}>{o.status}</StatusChip></Td></tr>)}</Table>
      )}
    </>
  );
};

export const LearnDevices: React.FC = () => {
  const [rows, set] = useState<any[] | null>(null);
  const load = () => db().from("registered_devices").select("id, label, last_seen_at, revoked_at, created_at").order("last_seen_at", { ascending: false }).then(({ data }) => set(data || []));
  useEffect(() => {
    void load();
  }, []);
  if (!rows) return <Loading />;
  const revoke = async (d: any) => {
    if (!(await askConfirm(`Remove “${d.label}”?\nIt will need to be registered again before it can play protected lessons.`))) return;
    await db().from("registered_devices").update({ revoked_at: new Date().toISOString() }).eq("id", d.id);
    void load();
  };
  return (
    <>
      <PageHeader title="Devices" sub="Up to 2 devices can play protected lessons, one stream at a time." />
      {rows.length === 0 ? <EmptyState icon={<MonitorSmartphone className="w-5 h-5" />} title="No registered devices" body="A device is registered the first time it plays a protected lesson." /> : (
        <Table head={["Device", "Last used", ""]}>{rows.map((d) => <tr key={d.id}><Td>{d.label}{d.revoked_at && <span className="ml-2"><StatusChip tone="muted">Removed</StatusChip></span>}</Td><Td>{formatDateTime(d.last_seen_at)}</Td><Td className="text-right">{!d.revoked_at && <Button size="sm" tone="danger" onClick={() => revoke(d)}>Remove</Button>}</Td></tr>)}</Table>
      )}
    </>
  );
};

export const LearnAccount: React.FC = () => {
  const { user, profile, refresh } = useAuth();
  const [name, setName] = useState(profile?.display_name || "");
  const [optIn, setOptIn] = useState(!!profile?.marketing_opt_in);
  const [ig, setIg] = useState((profile as any)?.instagram_username || "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const save = async () => {
    setBusy(true);
    const handle = ig.trim().replace(/^@/, "").toLowerCase();
    if (handle && !/^[a-z0-9._]{1,30}$/.test(handle)) {
      setBusy(false);
      return setMsg("Instagram usernames use letters, numbers, dots and underscores (max 30).");
    }
    const patch: any = { display_name: name.trim().slice(0, 120), marketing_opt_in: optIn };
    if (handle !== ((profile as any)?.instagram_username || "")) patch.instagram_username = handle || null;
    const { error } = await db().from("profiles").update(patch).eq("id", user!.id);
    setBusy(false);
    setMsg(error ? "Couldn't save." : "Saved.");
    void refresh();
  };
  const requestDeletion = async () => {
    if (!(await askConfirm("Request account deletion?\nWe'll review the request and delete your account and personal data, keeping only records the law requires (such as invoices)."))) return;
    await db().from("profiles").update({ deletion_requested_at: new Date().toISOString() }).eq("id", user!.id);
    setMsg("Deletion requested. We'll confirm by email.");
    void refresh();
  };
  return (
    <>
      <PageHeader title="Account & appearance" />
      <div className="grid lg:grid-cols-2 gap-4">
        <Card className="space-y-4">
          <SectionTitle title="Profile" as="h3" />
          <Field label="Display name">{(id) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />}</Field>
          <Field label="Email">{(id) => <Input id={id} value={user?.email || ""} readOnly disabled />}</Field>
          <Field label="Instagram username" hint="Subscribed to @notshaam on Instagram? Add your username and we'll verify it by hand to unlock the Director's Room.">
            {(id) => (
              <div className="flex items-center gap-2">
                <Input id={id} value={ig} onChange={(e) => setIg(e.target.value)} placeholder="yourhandle" autoCapitalize="none" autoCorrect="off" maxLength={31} />
                <InstagramStatus />
              </div>
            )}
          </Field>
          <div className="flex items-center justify-between gap-3">
            <span className="text-[14px]" style={{ color: "var(--sos-text-2)" }}>Occasional Academy news by email</span>
            <Switch checked={optIn} onChange={setOptIn} label="Academy news" />
          </div>
          <div className="flex items-center gap-3"><Button tone="primary" busy={busy} onClick={save}>Save</Button><span role="status" className="text-[13px]" style={{ color: "var(--sos-text-3)" }}>{msg}</span></div>
        </Card>
        <Card className="space-y-4">
          <SectionTitle title="Appearance" sub="Saved on this device. Light, dark or follow your system — plus the Aura background." as="h3" />
          <ThemeSwitch size="md" />
          <div className="pt-4 border-t" style={{ borderColor: "var(--sos-border)" }}>
            <SectionTitle title="Delete account" as="h3" />
            {profile?.deletion_requested_at ? <StatusChip tone="warn">Deletion requested {formatDate(profile.deletion_requested_at)}</StatusChip> : <Button tone="danger" onClick={requestDeletion}>Request deletion</Button>}
          </div>
        </Card>
      </div>
    </>
  );
};

const InstagramStatus: React.FC = () => {
  const { profile } = useAuth();
  const p: any = profile || {};
  if (!p.instagram_username) return null;
  if (p.instagram_status === "verified" && p.instagram_verified_until && new Date(p.instagram_verified_until) > new Date()) return <StatusChip tone="ok">Verified</StatusChip>;
  if (p.instagram_status === "not_found") return <StatusChip tone="danger">Not found</StatusChip>;
  return <StatusChip tone="warn">Pending</StatusChip>;
};

// ───────────────────────────────────────────── Director's Room (Instagram subscribers)
export const LearnRoom: React.FC = () => {
  const { profile } = useAuth();
  const p: any = profile || {};
  const verified = p.instagram_status === "verified" && p.instagram_verified_until && new Date(p.instagram_verified_until) > new Date();
  const [items, setItems] = useState<any[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    db().from("room_items").select("id, title, body_md, kind, media_id, created_at").eq("published", true).order("position").then(({ data }) => setItems(data || []));
  }, []);
  return (
    <>
      <PageHeader eyebrow="For Instagram subscribers" title="The Director's Room" sub="Exclusive tips, breakdowns and behind-the-scenes for subscribers of @notshaam. Separate from the Academy programs." />
      {!verified ? (
        <Card className="flex flex-col md:flex-row gap-5 md:items-center">
          <span className="w-12 h-12 rounded-[16px] shrink-0 flex items-center justify-center" style={{ background: "var(--sos-violet-soft)", color: "var(--sos-primary)" }}><Instagram className="w-5 h-5" /></span>
          <div className="flex-1">
            <p className="text-[16px] font-semibold" style={{ color: "var(--sos-text-1)" }}>{p.instagram_status === "pending" ? "We're checking your subscription" : p.instagram_status === "not_found" ? "We couldn't find your subscription" : "Unlock with your Instagram subscription"}</p>
            <p className="text-[14px] mt-1" style={{ color: "var(--sos-text-2)" }}>
              {p.instagram_status === "pending" ? `We'll confirm @${p.instagram_username} against our subscriber list, usually within a day.` : p.instagram_status === "not_found" ? `@${p.instagram_username} isn't in our subscriber list. Subscribe on Instagram, then check your username in Account.` : "Subscribe to @notshaam on Instagram, then add your Instagram username in Account. Access is re-checked every 30 days."}
            </p>
          </div>
          <div className="flex gap-2 shrink-0">
            <ButtonLink href="https://www.instagram.com/notshaam/" target="_blank" rel="noopener noreferrer" size="sm">Open Instagram ↗</ButtonLink>
            <ButtonLink href="/learn/account" size="sm" tone="primary">Add username</ButtonLink>
          </div>
        </Card>
      ) : items === null ? (
        <Loading />
      ) : items.length === 0 ? (
        <EmptyState icon={<Clapperboard className="w-5 h-5" />} title="New drops are on the way" body={`You're verified until ${formatDate(p.instagram_verified_until)}.`} />
      ) : (
        <div className="space-y-3">
          <p className="text-[13px]" style={{ color: "var(--sos-text-3)" }}>Verified until {formatDate(p.instagram_verified_until)}.</p>
          <div className="grid md:grid-cols-2 gap-4">
            {items.map((it) => (
              <Card key={it.id} className="space-y-3">
                <StatusChip tone="info">{String(it.kind).replace(/_/g, " ")}</StatusChip>
                <p className="text-[17px] font-semibold" style={{ color: "var(--sos-text-1)" }}>{it.title}</p>
                {it.media_id && (open === it.id ? <ProtectedPlayer itemId={it.id} /> : <Button size="sm" tone="primary" icon={<PlayCircle className="w-4 h-4" />} onClick={() => setOpen(it.id)}>Watch</Button>)}
                {it.body_md && <p className="text-[14px] whitespace-pre-wrap" style={{ color: "var(--sos-text-2)" }}>{it.body_md}</p>}
              </Card>
            ))}
          </div>
        </div>
      )}
    </>
  );
};

export const LearnSupport: React.FC = () => (
  <>
    <PageHeader title="Support" />
    <Card className="space-y-3">
      <p className="text-[15px]" style={{ color: "var(--sos-text-2)" }}>For help with your account, access, devices or a payment, contact the studio through <a className="underline" href="https://www.thechantingstudio.in/" target="_blank" rel="noopener">thechantingstudio.in</a>. If a device or access limit is blocking you, say so — limits can be reviewed.</p>
      <p className="text-[13px] inline-flex items-center gap-2" style={{ color: "var(--sos-text-3)" }}><HelpCircle className="w-4 h-4" /> In-app support tickets are planned.</p>
    </Card>
  </>
);

export { Unavailable };
export type { LessonRow };
