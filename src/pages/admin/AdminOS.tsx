import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate, Outlet, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  Activity, ArrowDown, Clapperboard, Instagram, Upload, RefreshCw, CheckCircle2, XCircle, ArrowUp, BarChart3, BookOpen, CalendarDays, ClipboardList, CreditCard, Download, FileText, Film, Flag, GraduationCap, KeyRound, Layers, LayoutDashboard,
  Megaphone, Play, Plug, Plus, X, Receipt, RotateCcw, Save, ScrollText, Search, Settings, Shield, Tag, Trash2, Users, Wallet,
} from "lucide-react";
import { WorkspaceShell, type NavGroup } from "../../design-system/shell";
import { Button, ButtonLink, Card, EmptyState, ErrorState, Field, Input, Loading, MetricCard, PageHeader, SectionTitle, Segmented, StatusChip, Switch, Table, Td, Textarea, Unavailable } from "../../design-system/ui";
import { ThemedSelect } from "../../design-system/ThemedSelect";
import { askConfirm, askPrompt } from "../../design-system/ConfirmDialog";
import { useAuth, type Role } from "../../lib/auth";
import { db } from "../../lib/supabase";
import { formatDate, formatDateTime, formatMoney, plural } from "../../lib/format";
import { useSeo } from "../public/PublicLayout";
import { academyApi } from "../../design-system/ProtectedPlayer";
import { MfaGate, useAdminGate } from "./MfaGate";

// ───────────────────────────────────────────── helpers
function useQuery<T>(fn: () => PromiseLike<{ data: T | null; error: any }>, deps: React.DependencyList = []) {
  const [state, set] = useState<{ data: T | null; error: string; loading: boolean }>({ data: null, error: "", loading: true });
  const run = useCallback(async () => {
    set((s) => ({ ...s, loading: true, error: "" }));
    const { data, error } = await fn();
    set({ data: data as T, error: error ? error.message || "Couldn't load." : "", loading: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => {
    void run();
  }, [run]);
  return { ...state, reload: run };
}
const Q: React.FC<{ q: { loading: boolean; error: string; reload: () => void }; children: React.ReactNode }> = ({ q, children }) =>
  q.loading ? <Loading /> : q.error ? <ErrorState message={q.error} onRetry={q.reload} /> : <>{children}</>;

const STATUS_TONE: Record<string, "ok" | "warn" | "danger" | "info" | "muted"> = {
  published: "ok", coming_soon: "warn", draft: "muted", archived: "muted", planned: "muted", scheduled: "info",
  paid: "ok", created: "muted", failed: "danger", refunded: "warn", partially_refunded: "warn", cancelled: "muted",
  submitted: "info", graded: "ok", revision_requested: "warn", ready: "ok", processing: "info", pending: "muted",
};
const Chip: React.FC<{ s: string }> = ({ s }) => <StatusChip tone={STATUS_TONE[s] || "muted"}>{s.replace(/_/g, " ")}</StatusChip>;

function downloadCsv(name: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const cols = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    const s = v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
    // Neutralise spreadsheet formula injection.
    const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

const RoleGate: React.FC<{ role: Role; children: React.ReactNode }> = ({ role, children }) => {
  const { can } = useAuth();
  return can(role) ? <>{children}</> : <EmptyState icon={<Shield className="w-5 h-5" />} title="You don't have access to this area" body={`It needs the ${role.replace("_", " ")} role.`} />;
};

// ───────────────────────────────────────────── layout
export const AdminLayout: React.FC = () => {
  const { ready, user, isStaff, profile, signOut, roles, session } = useAuth();
  const loc = useLocation();
  const nav = useNavigate();
  useSeo("Academy Admin", undefined, true);
  // Staff powers need an MFA (aal2) session — enforced in the database, mirrored here.
  const mfa = useAdminGate({ ready, signedIn: !!user, isStaff, sessionKey: session?.access_token });
  if (!ready) return <Loading />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname)}`} replace />;
  if (isStaff && mfa.error) return <div className="p-8 max-w-xl mx-auto"><ErrorState title="Two-step verification" message={mfa.error} onRetry={mfa.refresh} /></div>;
  if (mfa.gate === "loading" && isStaff) return <Loading />;
  if (mfa.gate === "mfa_enrol" || mfa.gate === "mfa_verify")
    return <MfaGate mode={mfa.gate} email={user.email} onDone={() => void mfa.refresh()} onSignOut={async () => { await signOut(); nav("/"); }} />;
  if (!isStaff) return <div className="p-8 max-w-xl mx-auto"><EmptyState icon={<Shield className="w-5 h-5" />} title="Admin access only" body="This account doesn't have an Academy staff role." action={<ButtonLink href="/learn">Go to my learning</ButtonLink>} /></div>;

  const groups: NavGroup[] = [
    { label: "Workspace", items: [
      { to: "/admin", label: "Overview", icon: <LayoutDashboard />, end: true },
      { to: "/admin/activity", label: "Activity", icon: <Activity /> },
    ] },
    { label: "Content", items: [
      { to: "/admin/courses", label: "Courses", icon: <BookOpen /> },
      { to: "/admin/media", label: "Media Vault", icon: <Film /> },
      { to: "/admin/room", label: "Director's Room", icon: <Clapperboard /> },
      { to: "/admin/calendar", label: "Publishing calendar", icon: <CalendarDays /> },
    ] },
    { label: "Learners", items: [
      { to: "/admin/students", label: "Students", icon: <Users /> },
      { to: "/admin/instagram", label: "Instagram check", icon: <Instagram /> },
      { to: "/admin/enrollments", label: "Enrollments", icon: <Layers /> },
      { to: "/admin/assignments", label: "Assignments", icon: <ClipboardList /> },
      { to: "/admin/certificates", label: "Certificates", icon: <GraduationCap /> },
    ] },
    { label: "Commerce", items: [
      { to: "/admin/memberships", label: "Memberships", icon: <Wallet /> },
      { to: "/admin/orders", label: "Orders", icon: <Receipt /> },
      { to: "/admin/refunds", label: "Refunds", icon: <RotateCcw /> },
      { to: "/admin/coupons", label: "Coupons", icon: <Tag /> },
    ] },
    { label: "Growth", items: [
      { to: "/admin/marketing", label: "Waitlist & campaigns", icon: <Megaphone /> },
      { to: "/admin/analytics", label: "Analytics", icon: <BarChart3 /> },
    ] },
    { label: "System", items: [
      { to: "/admin/security", label: "Security", icon: <Shield /> },
      { to: "/admin/audit", label: "Audit log", icon: <ScrollText /> },
      { to: "/admin/integrations", label: "Integrations", icon: <Plug /> },
      { to: "/admin/settings", label: "Settings", icon: <Settings /> },
    ] },
  ];
  return (
    <WorkspaceShell
      product={`Admin OS · ${roles.map((r) => r.replace("_", " ")).join(", ")}`}
      pillId="admin-nav"
      groups={groups}
      user={{ name: profile?.display_name || user.email?.split("@")[0] || "Admin", email: user.email || undefined }}
      onSignOut={async () => {
        if (await askConfirm("Sign out of the Admin OS?")) {
          await signOut();
          nav("/");
        }
      }}
      topRight={<><ButtonLink href="/learn" size="sm" tone="ghost">Student view</ButtonLink><ButtonLink href="/" size="sm" tone="ghost">Public site</ButtonLink></>}
    >
      <Outlet />
    </WorkspaceShell>
  );
};

// ───────────────────────────────────────────── overview (real counts only)
export const AdminOverview: React.FC = () => {
  const q = useQuery(async () => {
    const s = db();
    const count = (t: string, f?: (b: any) => any) => {
      let b = s.from(t).select("*", { count: "exact", head: true });
      if (f) b = f(b);
      return b.then((r: any) => r.count ?? 0);
    };
    const [students, courses, published, planned, waitlist, pending, orders] = await Promise.all([
      count("profiles"),
      s.from("courses").select("status"),
      count("lessons", (b) => b.eq("status", "published")),
      count("lessons", (b) => b.eq("status", "planned")),
      count("waitlist_entries"),
      count("assignment_submissions", (b) => b.eq("status", "submitted")),
      s.from("orders").select("currency, total_paise, status").eq("status", "paid").eq("test_mode", false),
    ]);
    const byCur: Record<string, number> = {};
    ((orders as any).data || []).forEach((o: any) => (byCur[o.currency] = (byCur[o.currency] || 0) + o.total_paise));
    return { data: { students, courseStatus: ((courses as any).data || []) as { status: string }[], published, planned, waitlist, pending, revenue: byCur }, error: (courses as any).error || (orders as any).error };
  });
  return (
    <>
      <PageHeader title="Overview" sub="Live figures from the Academy database. Nothing here is estimated." />
      <Q q={q}>
        {q.data && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <MetricCard label="Accounts" value={q.data.students} sub="registered profiles" accent />
              <MetricCard label="Waitlist" value={q.data.waitlist} sub="sign-ups" />
              <MetricCard label="Lessons published" value={q.data.published} sub={`${q.data.planned} still planned`} />
              <MetricCard label="Submissions to review" value={q.data.pending} />
            </div>
            <div className="grid lg:grid-cols-2 gap-4 mt-4">
              <Card>
                <SectionTitle title="Verified revenue" sub="Paid, non-test orders. Currencies are never added together." as="h3" />
                {Object.keys(q.data.revenue).length === 0 ? <p className="text-[14px]" style={{ color: "var(--sos-text-3)" }}>No paid orders yet.</p> : Object.entries(q.data.revenue).map(([c, v]) => <p key={c} className="sos-num text-[26px] font-semibold sos-tabular" style={{ color: "var(--sos-text-1)" }}>{formatMoney(v, c)}</p>)}
              </Card>
              <Card>
                <SectionTitle title="Courses" as="h3" right={<ButtonLink href="/admin/courses" size="sm">Open</ButtonLink>} />
                <div className="flex flex-wrap gap-2">
                  {Object.entries(q.data.courseStatus.reduce<Record<string, number>>((m, c) => ((m[c.status] = (m[c.status] || 0) + 1), m), {})).map(([s, n]) => <span key={s} className="inline-flex items-center gap-1.5"><Chip s={s} /> <span className="text-[14px] font-semibold sos-tabular" style={{ color: "var(--sos-text-1)" }}>{n}</span></span>)}
                </div>
              </Card>
            </div>
          </>
        )}
      </Q>
    </>
  );
};

export const AdminActivity: React.FC = () => <AdminAudit compact />;

// ───────────────────────────────────────────── courses
export const AdminCourses: React.FC = () => {
  const nav = useNavigate();
  const { can } = useAuth();
  const q = useQuery(() => db().from("courses").select("id, slug, code, title, status, price_paise, currency, sale_enabled, lessons(count)").order("position"), []);
  const create = async () => {
    const title = await askPrompt("New course title");
    if (!title?.trim()) return;
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || `course-${Date.now()}`;
    const { data, error } = await db().from("courses").insert({ title: title.trim(), slug, status: "draft", position: 99 }).select("id").single();
    if (error) return void askConfirm({ title: "Couldn't create the course", message: error.message, confirmLabel: "OK", tone: "neutral" });
    nav(`/admin/courses/${data.id}`);
  };
  return (
    <>
      <PageHeader title="Courses" sub="Programs, modules and lessons." actions={can("content_editor") && <Button tone="primary" icon={<Plus className="w-4 h-4" />} onClick={create}>New course</Button>} />
      <Q q={q}>
        <Table head={["Program", "Status", "Lessons", "Price", "On sale", ""]}>
          {(q.data as any[] | null)?.map((c) => (
            <tr key={c.id} className="hover:bg-[var(--sos-surface-2)]">
              <Td><span className="font-semibold">{c.code ? `${c.code} · ` : ""}{c.title}</span><span className="block text-[12px]" style={{ color: "var(--sos-text-3)" }}>/{c.slug}</span></Td>
              <Td><Chip s={c.status} /></Td>
              <Td className="sos-tabular">{c.lessons?.[0]?.count ?? 0}</Td>
              <Td className="sos-tabular">{formatMoney(c.price_paise, c.currency)}</Td>
              <Td>{c.sale_enabled ? <StatusChip tone="ok">Yes</StatusChip> : <StatusChip tone="muted">No</StatusChip>}</Td>
              <Td className="text-right"><ButtonLink href={`/admin/courses/${c.id}`} size="sm">Edit</ButtonLink></Td>
            </tr>
          ))}
        </Table>
      </Q>
    </>
  );
};

const GUARD_REASON: Record<string, string> = {
  checkout_off: "Checkout is switched off in Feature flags.",
  not_for_sale: "“On sale” is off (or there's no price).",
  not_published: "The course status isn't “published”.",
};
/** What the database checkout guard says about this course right now (saved values, not unsaved edits). */
const SaleGuardNote: React.FC<{ guard: { purchasable: boolean; reason: string | null; ready_lessons: number; min_lessons: number } | null }> = ({ guard }) => {
  if (!guard) return <p className="text-[12.5px]" style={{ color: "var(--sos-text-3)" }}>Buyable: no — the sale check couldn't be read.</p>;
  const lessons = `${guard.ready_lessons} of ${guard.min_lessons} required lessons are published with ready video.`;
  return (
    <div className="text-[12.5px] space-y-1" role="status" style={{ color: "var(--sos-text-3)" }}>
      <p>{guard.purchasable ? <StatusChip tone="ok">Buyable now</StatusChip> : <StatusChip tone="muted">Not buyable — public page shows “Join the waitlist”</StatusChip>}</p>
      {!guard.purchasable && guard.reason && <p>{guard.reason === "too_few_lessons" ? `Not enough lessons: ${lessons}` : GUARD_REASON[guard.reason] || guard.reason}</p>}
      <p>{lessons} The minimum is the <code>min_published_lessons_for_sale</code> setting.</p>
    </div>
  );
};

const LESSON_STATUSES = ["planned", "draft", "scheduled", "published", "archived"];

export const AdminCourseBuilder: React.FC = () => {
  const { id = "" } = useParams();
  const { can } = useAuth();
  const editable = can("content_editor");
  const [course, setCourse] = useState<any | null>(null);
  const [modules, setModules] = useState<any[]>([]);
  const [lessons, setLessons] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [openLesson, setOpenLesson] = useState<string | null>(null);
  const [guard, setGuard] = useState<{ purchasable: boolean; reason: string | null; ready_lessons: number; min_lessons: number } | null>(null);

  const load = useCallback(async () => {
    const s = db();
    const [c, m, l, g] = await Promise.all([
      s.from("courses").select("*").eq("id", id).maybeSingle(),
      s.from("course_modules").select("*").eq("course_id", id).order("position"),
      s.from("lessons").select("*").eq("course_id", id).order("position"),
      s.rpc("course_sale_status"),
    ]);
    if (c.error || !c.data) return setError(c.error?.message || "Course not found.");
    setCourse(c.data);
    setGuard(((g.data as any[]) || []).find((x) => x.slug === c.data.slug) || null);
    setModules(m.data || []);
    setLessons(l.data || []);
    setDirty(false);
  }, [id]);
  useEffect(() => {
    void load();
  }, [load]);

  // Warn before leaving with unsaved course details.
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  if (error) return <ErrorState message={error} />;
  if (!course) return <Loading />;
  const set = (k: string, v: any) => {
    setCourse((c: any) => ({ ...c, [k]: v }));
    setDirty(true);
  };

  const save = async () => {
    if (course.sale_enabled && (course.price_paise == null || (!course.lifetime_access && !course.access_days))) {
      return void askConfirm({ title: "Set the price and access period first", message: "A course can only go on sale with a price and either lifetime access or a number of access days.", confirmLabel: "OK", tone: "neutral" });
    }
    if (course.sale_enabled && !(await askConfirm(`Put “${course.title}” on sale?\nStudents can only pay once it is published and has enough published lessons with ready video; until then the public page keeps showing “Join the waitlist”.`))) return;
    setBusy(true);
    const { title, slug, code, subtitle, summary, audience, duration_label, outcome, status, price_paise, access_days, lifetime_access, sale_enabled, seo_title, seo_description, prerequisites } = course;
    const { error: e } = await db().from("courses").update({ title, slug, code, subtitle, summary, audience, duration_label, outcome, status, price_paise, access_days: lifetime_access ? null : access_days, lifetime_access, sale_enabled, seo_title, seo_description, prerequisites }).eq("id", id);
    setBusy(false);
    if (e) return void askConfirm({ title: "Couldn't save", message: e.message, confirmLabel: "OK", tone: "neutral" });
    void load();
  };

  // Swap two rows' positions without breaking the unique (course_id, position) constraint.
  const swap = async (table: "course_modules" | "lessons", a: any, b: any) => {
    const s = db();
    await s.from(table).update({ position: -1 }).eq("id", a.id);
    await s.from(table).update({ position: a.position }).eq("id", b.id);
    await s.from(table).update({ position: b.position }).eq("id", a.id);
    void load();
  };

  const addModule = async () => {
    const title = await askPrompt("Module title");
    if (!title?.trim()) return;
    await db().from("course_modules").insert({ course_id: id, title: title.trim(), position: (modules.at(-1)?.position || 0) + 1 });
    void load();
  };
  const addLesson = async (moduleId: string) => {
    const title = await askPrompt("Lesson title");
    if (!title?.trim()) return;
    const slug = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70)}-${Date.now().toString(36).slice(-4)}`;
    const { error: e } = await db().from("lessons").insert({ course_id: id, module_id: moduleId, title: title.trim(), slug, position: (lessons.at(-1)?.position || 0) + 1, status: "draft" });
    if (e) await askConfirm({ title: "Couldn't add the lesson", message: e.message, confirmLabel: "OK", tone: "neutral" });
    void load();
  };
  const patchLesson = async (l: any, patch: any) => {
    if (patch.status === "published" && !(await askConfirm(`Publish “${l.title}”?\nStudents with access will see it. Make sure its video and notes are approved.`))) return;
    if (l.status === "published" && patch.status && patch.status !== "published" && !(await askConfirm(`Unpublish “${l.title}”?\nStudents will lose access to it.`))) return;
    const { error: e } = await db().from("lessons").update(patch).eq("id", l.id);
    if (e) await askConfirm({ title: "Couldn't update the lesson", message: e.message, confirmLabel: "OK", tone: "neutral" });
    void load();
  };
  const deleteLesson = async (l: any) => {
    if (!(await askConfirm(`Delete lesson “${l.title}”?\nIts notes, progress and attached resources are removed. This can't be undone.`))) return;
    await db().from("lessons").delete().eq("id", l.id);
    void load();
  };

  return (
    <>
      <PageHeader eyebrow="Course builder" title={course.title} sub={<span>/{course.slug} · {plural(lessons.length, "lesson")} · {lessons.filter((l) => l.status === "published").length} published</span>} actions={editable && <Button tone="primary" icon={<Save className="w-4 h-4" />} busy={busy} disabled={!dirty} onClick={save}>{dirty ? "Save changes" : "Saved"}</Button>} />
      <fieldset disabled={!editable} className="grid xl:grid-cols-[1fr_380px] gap-4 items-start">
        <div className="space-y-4 min-w-0">
          {modules.map((m, mi) => (
            <Card key={m.id} pad={false}>
              <div className="flex items-center gap-2 px-5 py-3.5 border-b" style={{ borderColor: "var(--sos-border)" }}>
                <span className="text-[12px] font-semibold w-[72px] shrink-0 whitespace-nowrap" style={{ color: "var(--sos-text-3)" }}>Module {m.position}</span>
                <Input aria-label="Module title" defaultValue={m.title} onBlur={(e) => e.target.value.trim() && e.target.value !== m.title && db().from("course_modules").update({ title: e.target.value.trim() }).eq("id", m.id).then(load)} className="h-9 font-semibold" />
                <button type="button" aria-label="Move module up" disabled={mi === 0} onClick={() => swap("course_modules", m, modules[mi - 1])} className="w-8 h-8 rounded-full flex items-center justify-center disabled:opacity-30" style={{ color: "var(--sos-text-2)" }}><ArrowUp className="w-4 h-4" /></button>
                <button type="button" aria-label="Move module down" disabled={mi === modules.length - 1} onClick={() => swap("course_modules", m, modules[mi + 1])} className="w-8 h-8 rounded-full flex items-center justify-center disabled:opacity-30" style={{ color: "var(--sos-text-2)" }}><ArrowDown className="w-4 h-4" /></button>
              </div>
              <ol>
                {lessons.filter((l) => l.module_id === m.id).map((l) => {
                  const idx = lessons.findIndex((x) => x.id === l.id);
                  return (
                    <li key={l.id} className="border-b last:border-b-0" style={{ borderColor: "var(--sos-border)" }}>
                      <div className="flex flex-wrap items-center gap-2 px-5 py-2.5">
                        <span className="w-7 text-[12px] sos-tabular" style={{ color: "var(--sos-text-3)" }}>{l.position}</span>
                        <button type="button" onClick={() => setOpenLesson(openLesson === l.id ? null : l.id)} className="flex-1 min-w-[180px] text-left text-[14px] font-medium hover:underline" style={{ color: "var(--sos-text-1)" }} aria-expanded={openLesson === l.id}>{l.title}</button>
                        {l.is_free_preview && <StatusChip tone="info">Preview</StatusChip>}
                        <ThemedSelect value={l.status} onChange={(e: any) => patchLesson(l, { status: e.target.value })} aria-label={`Status of ${l.title}`} className="h-8 px-3 pr-7 rounded-full text-[12px] font-semibold" style={{ background: "var(--sos-surface-2)", color: "var(--sos-text-1)" }}>
                          {LESSON_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                        </ThemedSelect>
                        <button type="button" aria-label="Move lesson up" disabled={idx === 0} onClick={() => swap("lessons", l, lessons[idx - 1])} className="w-8 h-8 rounded-full flex items-center justify-center disabled:opacity-30" style={{ color: "var(--sos-text-2)" }}><ArrowUp className="w-4 h-4" /></button>
                        <button type="button" aria-label="Move lesson down" disabled={idx === lessons.length - 1} onClick={() => swap("lessons", l, lessons[idx + 1])} className="w-8 h-8 rounded-full flex items-center justify-center disabled:opacity-30" style={{ color: "var(--sos-text-2)" }}><ArrowDown className="w-4 h-4" /></button>
                        <button type="button" aria-label={`Delete ${l.title}`} onClick={() => deleteLesson(l)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[var(--sos-danger-bg)]" style={{ color: "var(--sos-danger-text)" }}><Trash2 className="w-4 h-4" /></button>
                      </div>
                      {openLesson === l.id && <LessonEditor lesson={l} onSaved={load} />}
                    </li>
                  );
                })}
              </ol>
              <div className="px-5 py-3"><Button size="sm" tone="ghost" icon={<Plus className="w-4 h-4" />} onClick={() => addLesson(m.id)}>Add lesson</Button></div>
            </Card>
          ))}
          <Button icon={<Plus className="w-4 h-4" />} onClick={addModule}>Add module</Button>
        </div>
        <div className="space-y-4">
          <Card className="space-y-3">
            <SectionTitle title="Details" as="h3" />
            <Field label="Title">{(fid) => <Input id={fid} value={course.title || ""} onChange={(e) => set("title", e.target.value)} />}</Field>
            <Field label="Slug" hint="Lowercase letters, numbers and dashes.">{(fid) => <Input id={fid} value={course.slug || ""} onChange={(e) => set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} />}</Field>
            <Field label="Summary">{(fid) => <Textarea id={fid} value={course.summary || ""} onChange={(e) => set("summary", e.target.value)} />}</Field>
            <Field label="Audience">{(fid) => <Input id={fid} value={course.audience || ""} onChange={(e) => set("audience", e.target.value)} />}</Field>
            <Field label="Outcome">{(fid) => <Input id={fid} value={course.outcome || ""} onChange={(e) => set("outcome", e.target.value)} />}</Field>
            <Field label="Duration label">{(fid) => <Input id={fid} value={course.duration_label || ""} onChange={(e) => set("duration_label", e.target.value)} />}</Field>
            <Field label="Visibility">
              {(fid) => (
                <ThemedSelect id={fid} value={course.status} onChange={(e: any) => set("status", e.target.value)} className="w-full h-11 px-3 rounded-[14px] border text-[14px]" style={{ background: "var(--sos-surface-2)", borderColor: "var(--sos-border)", color: "var(--sos-text-1)" }}>
                  {["draft", "coming_soon", "published", "archived"].map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
                </ThemedSelect>
              )}
            </Field>
          </Card>
          <Card className="space-y-3">
            <SectionTitle title="Pricing & access" sub="Amounts are stored in paise." as="h3" />
            <Field label="Price (₹)">{(fid) => <Input id={fid} inputMode="decimal" value={course.price_paise == null ? "" : course.price_paise / 100} onChange={(e) => set("price_paise", e.target.value === "" ? null : Math.round(Number(e.target.value) * 100))} />}</Field>
            <div className="flex items-center justify-between"><span className="text-[14px]" style={{ color: "var(--sos-text-2)" }}>Lifetime access</span><Switch checked={!!course.lifetime_access} onChange={(v) => set("lifetime_access", v)} label="Lifetime access" /></div>
            {!course.lifetime_access && <Field label="Access period (days)">{(fid) => <Input id={fid} inputMode="numeric" value={course.access_days ?? ""} onChange={(e) => set("access_days", e.target.value === "" ? null : Math.max(1, Math.floor(Number(e.target.value))))} />}</Field>}
            <div className="flex items-center justify-between"><span className="text-[14px]" style={{ color: "var(--sos-text-2)" }}>On sale</span><Switch checked={!!course.sale_enabled} onChange={(v) => set("sale_enabled", v)} label="On sale" /></div>
            <SaleGuardNote guard={guard} />
          </Card>
          <Card className="space-y-3">
            <SectionTitle title="Search" as="h3" />
            <Field label="SEO title">{(fid) => <Input id={fid} value={course.seo_title || ""} onChange={(e) => set("seo_title", e.target.value)} maxLength={70} />}</Field>
            <Field label="SEO description">{(fid) => <Textarea id={fid} value={course.seo_description || ""} onChange={(e) => set("seo_description", e.target.value)} maxLength={160} className="min-h-[80px]" />}</Field>
          </Card>
        </div>
      </fieldset>
    </>
  );
};

const LessonEditor: React.FC<{ lesson: any; onSaved: () => void }> = ({ lesson, onSaved }) => {
  const [l, setL] = useState(lesson);
  const [content, setContent] = useState<{ body_md: string; exercise_md: string }>({ body_md: "", exercise_md: "" });
  const [busy, setBusy] = useState(false);
  const [media, setMedia] = useState<any[]>([]);
  const [mediaId, setMediaId] = useState("");
  useEffect(() => {
    db().from("lesson_content").select("body_md, exercise_md").eq("lesson_id", lesson.id).maybeSingle().then(({ data }) => data && setContent(data));
    db().from("media_assets").select("id, title, status").neq("status", "archived").order("created_at", { ascending: false }).then(({ data }) => setMedia(data || []));
    db().from("lesson_media").select("media_id").eq("lesson_id", lesson.id).maybeSingle().then(({ data }) => setMediaId(data?.media_id || ""));
  }, [lesson.id]);
  const save = async () => {
    setBusy(true);
    const s = db();
    await s.from("lessons").update({ title: l.title, description: l.description, objective: l.objective, est_minutes: l.est_minutes || null, is_free_preview: l.is_free_preview }).eq("id", l.id);
    await s.from("lesson_content").upsert({ lesson_id: l.id, ...content });
    if (mediaId) await s.from("lesson_media").upsert({ lesson_id: l.id, media_id: mediaId });
    else await s.from("lesson_media").delete().eq("lesson_id", l.id);
    setBusy(false);
    onSaved();
  };
  return (
    <div className="px-5 pb-4 pt-1 grid md:grid-cols-2 gap-3" style={{ background: "var(--sos-surface-2)" }}>
      <Field label="Title">{(id) => <Input id={id} value={l.title} onChange={(e) => setL({ ...l, title: e.target.value })} style={{ background: "var(--sos-surface)" }} />}</Field>
      <Field label="Learning objective">{(id) => <Input id={id} value={l.objective || ""} onChange={(e) => setL({ ...l, objective: e.target.value })} style={{ background: "var(--sos-surface)" }} />}</Field>
      <Field label="Estimated minutes">{(id) => <Input id={id} inputMode="numeric" value={l.est_minutes ?? ""} onChange={(e) => setL({ ...l, est_minutes: e.target.value ? Math.max(1, Math.floor(Number(e.target.value))) : null })} style={{ background: "var(--sos-surface)" }} />}</Field>
      <div className="flex items-center justify-between pt-6"><span className="text-[14px]" style={{ color: "var(--sos-text-2)" }}>Free preview</span><Switch checked={!!l.is_free_preview} onChange={(v) => setL({ ...l, is_free_preview: v })} label="Free preview" /></div>
      <Field label="Video (from the Media Vault)" className="md:col-span-2">{(id) => (
        <ThemedSelect id={id} value={mediaId} onChange={(e: any) => setMediaId(e.target.value)} className="w-full h-11 px-3 rounded-[14px] border text-[14px]" style={{ background: "var(--sos-surface)", borderColor: "var(--sos-border)", color: "var(--sos-text-1)" }}>
          <option value="">No video</option>
          {media.map((m) => <option key={m.id} value={m.id}>{m.title}{m.status !== "ready" ? ` (${m.status})` : ""}</option>)}
        </ThemedSelect>
      )}</Field>
      <Field label="Lesson notes (shown to students with access)" className="md:col-span-2">{(id) => <Textarea id={id} value={content.body_md} onChange={(e) => setContent({ ...content, body_md: e.target.value })} style={{ background: "var(--sos-surface)" }} />}</Field>
      <Field label="Practical exercise" className="md:col-span-2">{(id) => <Textarea id={id} value={content.exercise_md} onChange={(e) => setContent({ ...content, exercise_md: e.target.value })} style={{ background: "var(--sos-surface)" }} />}</Field>
      <div className="md:col-span-2 flex justify-end"><Button tone="primary" size="sm" busy={busy} onClick={save} icon={<Save className="w-4 h-4" />}>Save lesson</Button></div>
    </div>
  );
};

// ───────────────────────────────────────────── media (VdoCipher)
export const AdminMedia: React.FC = () => {
  const q = useQuery(() => db().from("media_assets").select("id, title, provider, provider_asset_id, status, duration_sec, created_at").order("created_at", { ascending: false }), []);
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [msg, setMsg] = useState("");
  const [conn, setConn] = useState<"" | "checking" | "ok" | "fail">("");

  const ping = async () => {
    setConn("checking");
    const r: any = await academyApi("/api/media", { action: "ping" });
    setConn(r.ok ? "ok" : "fail");
  };
  useEffect(() => {
    void ping();
  }, []);

  const upload = async () => {
    if (!file || !title.trim()) return;
    if (!/^video\//.test(file.type)) return setMsg("Choose a video file.");
    setMsg("");
    setProgress(0);
    const r: any = await academyApi("/api/media", { action: "upload", title: title.trim() });
    if (!r.ok) {
      setProgress(null);
      return setMsg(r.message || "Couldn't start the upload.");
    }
    // Direct browser → storage upload (the video never passes through our server).
    const form = new FormData();
    Object.entries(r.fields as Record<string, string>).forEach(([k, v]) => form.append(k, v));
    form.append("file", file);
    await new Promise<void>((resolve) => {
      const x = new XMLHttpRequest();
      x.open("POST", r.uploadLink);
      x.upload.onprogress = (e) => e.lengthComputable && setProgress(Math.round((e.loaded / e.total) * 100));
      x.onload = () => {
        setMsg(x.status < 300 ? "Uploaded — VdoCipher is processing it. The status updates here on its own; Preview works as soon as VdoCipher finishes." : `Upload failed (${x.status}).`);
        resolve();
      };
      x.onerror = () => {
        setMsg("Upload failed — check your connection.");
        resolve();
      };
      x.send(form);
    });
    await academyApi("/api/media", { action: "status", mediaId: r.mediaId });
    setProgress(null);
    setTitle("");
    setFile(null);
    q.reload();
  };
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<{ title: string; src: string } | null>(null);
  const rows = ((q.data as any[]) || []);
  const waiting = rows.some((m) => ["pending", "uploading", "processing"].includes(m.status) && m.provider_asset_id);

  // Pull the real status from VdoCipher when the vault opens, then every 20 s while anything is still processing.
  const sync = useCallback(async () => {
    const r: any = await academyApi("/api/media", { action: "sync" });
    if (r.ok && Array.isArray(r.results) && r.results.length) {
      setNotes((n) => ({ ...n, ...Object.fromEntries(r.results.map((x: any) => [x.id, x.error ? "Couldn't check just now" : x.providerStatus ? `VdoCipher: ${x.providerStatus}` : ""])) }));
      q.reload();
    }
  }, []);
  useEffect(() => {
    void sync();
  }, [sync]);
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => void sync(), 20000);
    return () => clearInterval(t);
  }, [waiting, sync]);

  const refresh = async (m: any) => {
    setBusy(`s:${m.id}`);
    const r: any = await academyApi("/api/media", { action: "status", mediaId: m.id });
    setBusy(null);
    setNotes((n) => ({ ...n, [m.id]: r.ok ? `VdoCipher: ${r.providerStatus}` : r.message || "Couldn't check the status." }));
    q.reload();
  };
  const openPreview = async (m: any) => {
    setBusy(`p:${m.id}`);
    const r: any = await academyApi("/api/media", { action: "preview", mediaId: m.id });
    setBusy(null);
    q.reload();
    if (!r.ok) return setNotes((n) => ({ ...n, [m.id]: r.message || "Preview isn't available yet." }));
    setPreview({ title: m.title, src: `https://player.vdocipher.com/v2/?otp=${encodeURIComponent(r.otp)}&playbackInfo=${encodeURIComponent(r.playbackInfo)}` });
  };
  useEffect(() => {
    if (!preview) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setPreview(null);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [preview]);
  return (
    <RoleGate role="content_editor">
      <PageHeader title="Media Vault" sub="Lesson and Director's Room videos, stored and streamed by VdoCipher with DRM. Never in public storage." actions={
        <span className="inline-flex items-center gap-2">
          {conn === "ok" ? <StatusChip tone="ok" icon={<CheckCircle2 className="w-3.5 h-3.5" />}>VdoCipher connected</StatusChip> : conn === "fail" ? <StatusChip tone="danger" icon={<XCircle className="w-3.5 h-3.5" />}>VdoCipher not reachable</StatusChip> : <StatusChip>Checking…</StatusChip>}
          <Button size="sm" tone="ghost" icon={<RefreshCw className="w-4 h-4" />} onClick={ping}>Test</Button>
        </span>} />
      <Card className="mb-4">
        <SectionTitle title="Upload a video" as="h3" />
        <div className="grid md:grid-cols-[1fr_1fr_auto] gap-3 items-end">
          <Field label="Title">{(id) => <Input id={id} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Lesson 01 — What is generative cinema?" />}</Field>
          <Field label="Video file">{(id) => <Input id={id} type="file" accept="video/*" onChange={(e) => setFile(e.target.files?.[0] || null)} className="pt-2" />}</Field>
          <Button tone="primary" icon={<Upload className="w-4 h-4" />} disabled={!file || !title.trim() || progress !== null} busy={progress !== null} onClick={upload}>{progress !== null ? `${progress}%` : "Upload"}</Button>
        </div>
        {msg && <p role="status" className="text-[13px] mt-3" style={{ color: "var(--sos-text-2)" }}>{msg}</p>}
      </Card>
      <Q q={q}>
        {rows.length ? (
          <Table head={["Title", "Status", "Length", "Added", ""]}>{rows.map((m) => (
            <tr key={m.id}>
              <Td>{m.title}<span className="block text-[11.5px] sos-tabular" style={{ color: "var(--sos-text-3)" }}>{m.provider_asset_id}</span></Td>
              <Td><Chip s={m.status} />{notes[m.id] && m.status !== "ready" && <span className="block text-[11.5px] mt-1" style={{ color: "var(--sos-text-3)" }}>{notes[m.id]}</span>}</Td>
              <Td className="sos-tabular">{m.duration_sec ? `${Math.floor(m.duration_sec / 60)}:${String(m.duration_sec % 60).padStart(2, "0")}` : "—"}</Td>
              <Td>{formatDate(m.created_at)}</Td>
              <Td className="text-right whitespace-nowrap">
                <span className="inline-flex items-center gap-2">
                  {m.status !== "ready" && <Button size="sm" tone="ghost" onClick={() => refresh(m)} busy={busy === `s:${m.id}`} icon={<RefreshCw className="w-4 h-4" />}>Check status</Button>}
                  {m.provider_asset_id && <Button size="sm" tone={m.status === "ready" ? "primary" : "soft"} onClick={() => openPreview(m)} busy={busy === `p:${m.id}`} icon={<Play className="w-4 h-4" />}>Preview</Button>}
                </span>
              </Td>
            </tr>
          ))}</Table>
        ) : <EmptyState icon={<Film className="w-5 h-5" />} title="No videos yet" body="Upload the first lesson video above." />}
      </Q>
      {preview && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={`Preview: ${preview.title}`}>
          <div className="absolute inset-0 bg-black/70" onClick={() => setPreview(null)} />
          <div className="relative w-full max-w-[960px] sos-card p-3 md:p-4" style={{ background: "var(--sos-surface)" }}>
            <div className="flex items-center justify-between gap-3 mb-3">
              <p className="font-semibold truncate" style={{ color: "var(--sos-text-1)" }}>Preview · {preview.title}</p>
              <button type="button" onClick={() => setPreview(null)} className="w-9 h-9 rounded-full flex items-center justify-center shrink-0" style={{ background: "var(--sos-surface-2)", color: "var(--sos-text-1)" }} aria-label="Close preview"><X className="w-4 h-4" /></button>
            </div>
            <div className="relative w-full overflow-hidden rounded-[14px] bg-black" style={{ aspectRatio: "16 / 9" }}>
              <iframe src={preview.src} title={`Preview: ${preview.title}`} className="absolute inset-0 w-full h-full border-0" allow="encrypted-media; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin" />
            </div>
            <p className="text-[12px] mt-2" style={{ color: "var(--sos-text-3)" }}>Streamed through the same DRM player students use, with a PREVIEW watermark. This doesn't count as a student device or stream.</p>
          </div>
        </div>
      )}
    </RoleGate>
  );
};

// ───────────────────────────────────────────── Director's Room (Instagram subscribers)
export const AdminRoom: React.FC = () => {
  const q = useQuery(() => db().from("room_items").select("*").order("position"), []);
  const media = useQuery(() => db().from("media_assets").select("id, title, status").eq("status", "ready").order("created_at", { ascending: false }), []);
  const [draft, setDraft] = useState({ title: "", kind: "tip", body_md: "", media_id: "" });
  const add = async () => {
    if (!draft.title.trim()) return;
    const { error } = await db().from("room_items").insert({ title: draft.title.trim(), kind: draft.kind, body_md: draft.body_md, media_id: draft.media_id || null, position: ((q.data as any[]) || []).length + 1 });
    if (error) return void askConfirm({ title: "Couldn't add it", message: error.message, confirmLabel: "OK", tone: "neutral" });
    setDraft({ title: "", kind: "tip", body_md: "", media_id: "" });
    q.reload();
  };
  const toggle = async (it: any) => {
    if (!(await askConfirm(it.published ? `Unpublish “${it.title}”?` : `Publish “${it.title}” to verified Instagram subscribers?`))) return;
    await db().from("room_items").update({ published: !it.published }).eq("id", it.id);
    q.reload();
  };
  const remove = async (it: any) => {
    if (!(await askConfirm(`Delete “${it.title}”?\nThe video stays in the Media Vault.`))) return;
    await db().from("room_items").delete().eq("id", it.id);
    q.reload();
  };
  const sel = "w-full h-11 px-3 rounded-[14px] border text-[14px]";
  const selStyle = { background: "var(--sos-surface-2)", borderColor: "var(--sos-border)", color: "var(--sos-text-1)" };
  return (
    <RoleGate role="content_editor">
      <PageHeader title="Director's Room" sub="Content for verified Instagram subscribers — separate from the Academy programs." />
      <Card className="mb-4 space-y-3">
        <SectionTitle title="Add an item" as="h3" />
        <div className="grid md:grid-cols-3 gap-3">
          <Field label="Title">{(id) => <Input id={id} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />}</Field>
          <Field label="Type">{(id) => <ThemedSelect id={id} value={draft.kind} onChange={(e: any) => setDraft({ ...draft, kind: e.target.value })} className={sel} style={selStyle}>{["tip", "breakdown", "behind_the_scenes", "resource"].map((k) => <option key={k} value={k}>{k.replace(/_/g, " ")}</option>)}</ThemedSelect>}</Field>
          <Field label="Video (optional)">{(id) => <ThemedSelect id={id} value={draft.media_id} onChange={(e: any) => setDraft({ ...draft, media_id: e.target.value })} className={sel} style={selStyle}><option value="">No video</option>{((media.data as any[]) || []).map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}</ThemedSelect>}</Field>
        </div>
        <Field label="Text">{(id) => <Textarea id={id} value={draft.body_md} onChange={(e) => setDraft({ ...draft, body_md: e.target.value })} />}</Field>
        <Button tone="primary" icon={<Plus className="w-4 h-4" />} onClick={add} disabled={!draft.title.trim()}>Add as draft</Button>
      </Card>
      <Q q={q}>{(q.data as any[])?.length ? (
        <Table head={["Title", "Type", "Video", "Published", ""]}>{(q.data as any[]).map((it) => <tr key={it.id}><Td>{it.title}</Td><Td>{it.kind.replace(/_/g, " ")}</Td><Td>{it.media_id ? "Yes" : "—"}</Td><Td><Switch checked={it.published} onChange={() => toggle(it)} label={`Publish ${it.title}`} /></Td><Td className="text-right"><button type="button" aria-label={`Delete ${it.title}`} onClick={() => remove(it)} className="w-8 h-8 rounded-full inline-flex items-center justify-center hover:bg-[var(--sos-danger-bg)]" style={{ color: "var(--sos-danger-text)" }}><Trash2 className="w-4 h-4" /></button></Td></tr>)}</Table>
      ) : <EmptyState icon={<Clapperboard className="w-5 h-5" />} title="Nothing in the Director's Room yet" />}</Q>
    </RoleGate>
  );
};

// ───────────────────────────────────────────── Instagram subscriber check (manual)
export const AdminInstagram: React.FC = () => {
  const [tab, setTab] = useState<"pending" | "verified" | "expiring" | "not_found">("pending");
  const q = useQuery(() => db().from("profiles").select("id, display_name, instagram_username, instagram_status, instagram_checked_at, instagram_verified_until").not("instagram_username", "is", null).order("updated_at", { ascending: false }).limit(500), []);
  const rows = ((q.data as any[]) || []);
  const soon = Date.now() + 5 * 86400000;
  const isLive = (r: any) => r.instagram_status === "verified" && r.instagram_verified_until && new Date(r.instagram_verified_until).getTime() > Date.now();
  const lists = {
    pending: rows.filter((r) => r.instagram_status === "pending" || (r.instagram_status === "verified" && !isLive(r))),
    verified: rows.filter(isLive),
    expiring: rows.filter((r) => isLive(r) && new Date(r.instagram_verified_until).getTime() < soon),
    not_found: rows.filter((r) => r.instagram_status === "not_found"),
  };
  const mark = async (r: any, verified: boolean) => {
    const ok = await askConfirm(verified ? `Verify @${r.instagram_username}?\nOnly if they're in your Instagram subscriber list. Unlocks the Director's Room for 30 days.` : `Mark @${r.instagram_username} as not found?\nThey'll see a message asking them to check their username.`);
    if (!ok) return;
    const now = new Date();
    const { error } = await db().from("profiles").update(verified
      ? { instagram_status: "verified", instagram_checked_at: now.toISOString(), instagram_verified_until: new Date(now.getTime() + 30 * 86400000).toISOString() }
      : { instagram_status: "not_found", instagram_checked_at: now.toISOString(), instagram_verified_until: null }).eq("id", r.id);
    if (error) await askConfirm({ title: "Couldn't update", message: error.message, confirmLabel: "OK", tone: "neutral" });
    q.reload();
  };
  const list = lists[tab];
  return (
    <RoleGate role="super_admin">
      <PageHeader title="Instagram subscriber check" sub="Match usernames against your Instagram subscriber list by hand. Nothing here logs in to Instagram." actions={
        <Segmented id="ig" label="Filter" value={tab} onChange={setTab} options={[{ id: "pending", label: "To check", count: lists.pending.length }, { id: "expiring", label: "Expiring", count: lists.expiring.length }, { id: "verified", label: "Verified", count: lists.verified.length }, { id: "not_found", label: "Not found", count: lists.not_found.length }]} />} />
      <Card className="mb-4">
        <p className="text-[14px]" style={{ color: "var(--sos-text-2)" }}>
          On your phone: Instagram → your profile → <b>Professional dashboard</b> → <b>Subscriptions</b> → <b>Subscribers</b>. Search each username below; tap <b>Verify</b> only if they appear. Access lasts 30 days, then they return to “To check”.
        </p>
      </Card>
      <Q q={q}>{list.length ? (
        <Table head={["Student", "Instagram", "Status", "Access until", ""]}>{list.map((r) => (
          <tr key={r.id}>
            <Td><Link className="underline" to={`/admin/students/${r.id}`}>{r.display_name || r.id.slice(0, 8)}</Link></Td>
            <Td><a href={`https://www.instagram.com/${r.instagram_username}/`} target="_blank" rel="noopener noreferrer" className="font-semibold underline">@{r.instagram_username}</a></Td>
            <Td>{isLive(r) ? <StatusChip tone="ok">Verified</StatusChip> : r.instagram_status === "not_found" ? <StatusChip tone="danger">Not found</StatusChip> : <StatusChip tone="warn">To check</StatusChip>}</Td>
            <Td>{r.instagram_verified_until ? formatDate(r.instagram_verified_until) : "—"}</Td>
            <Td className="text-right whitespace-nowrap"><Button size="sm" tone="primary" onClick={() => mark(r, true)}>{isLive(r) ? "Re-verify" : "Verify"}</Button> <Button size="sm" tone="danger" onClick={() => mark(r, false)}>Not found</Button></Td>
          </tr>
        ))}</Table>
      ) : <EmptyState icon={<Instagram className="w-5 h-5" />} title="Nothing to check" body="Students add their Instagram username in Account." />}</Q>
    </RoleGate>
  );
};

export const AdminCalendar: React.FC = () => {
  const q = useQuery(() => db().from("content_calendar").select("*").order("day"), []);
  const setStatus = async (r: any, status: string) => {
    await db().from("content_calendar").update({ status }).eq("id", r.id);
    q.reload();
  };
  return (
    <>
      <PageHeader title="Publishing calendar" sub="Editorial plan. Nothing here is posted to Instagram automatically." />
      <Q q={q}>
        <Table head={["Day", "Series", "Topic", "Status"]}>
          {(q.data as any[])?.map((r) => (
            <tr key={r.id}><Td className="sos-tabular">{r.day ?? "—"}</Td><Td>{r.series}</Td><Td>{r.title}</Td>
              <Td><ThemedSelect value={r.status} onChange={(e: any) => setStatus(r, e.target.value)} aria-label={`Status of day ${r.day}`} className="h-8 px-3 pr-7 rounded-full text-[12px] font-semibold" style={{ background: "var(--sos-surface-2)", color: "var(--sos-text-1)" }}>{["draft", "scheduled", "published", "archived"].map((s) => <option key={s}>{s}</option>)}</ThemedSelect></Td></tr>
          ))}
        </Table>
      </Q>
    </>
  );
};

// ───────────────────────────────────────────── learners
export const AdminStudents: React.FC = () => {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const size = 50;
  const res = useQuery(() => {
    let b = db().from("profiles").select("id, display_name, created_at, suspended_at, deletion_requested_at", { count: "exact" }).order("created_at", { ascending: false }).range(page * size, page * size + size - 1);
    if (q.trim()) b = b.ilike("display_name", `%${q.trim().replace(/[%_]/g, "")}%`);
    return b;
  }, [q, page]);
  return (
    <>
      <PageHeader title="Students" />
      <div className="mb-4 max-w-md"><label className="relative block"><Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--sos-text-3)" }} /><Input aria-label="Search students" placeholder="Search by name" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} className="pl-9" /></label></div>
      <Q q={res}>
        {(res.data as any[])?.length ? (
          <Table head={["Student", "Joined", "Status", ""]}>
            {(res.data as any[]).map((p) => (
              <tr key={p.id}><Td>{p.display_name || "—"}<span className="block text-[11.5px] sos-tabular" style={{ color: "var(--sos-text-3)" }}>{p.id.slice(0, 8)}</span></Td><Td>{formatDate(p.created_at)}</Td>
                <Td>{p.suspended_at ? <StatusChip tone="danger">Suspended</StatusChip> : p.deletion_requested_at ? <StatusChip tone="warn">Deletion requested</StatusChip> : <StatusChip tone="ok">Active</StatusChip>}</Td>
                <Td className="text-right"><ButtonLink href={`/admin/students/${p.id}`} size="sm">Open</ButtonLink></Td></tr>
            ))}
          </Table>
        ) : <EmptyState icon={<Users className="w-5 h-5" />} title={q ? "No students match" : "No students yet"} />}
        <div className="flex justify-end gap-2 mt-3"><Button size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button><Button size="sm" disabled={((res.data as any[]) || []).length < size} onClick={() => setPage(page + 1)}>Next</Button></div>
      </Q>
    </>
  );
};

export const AdminStudent: React.FC = () => {
  const { id = "" } = useParams();
  const { user, can } = useAuth();
  const q = useQuery(async () => {
    const s = db();
    const [p, e, c, r, d, o] = await Promise.all([
      s.from("profiles").select("*").eq("id", id).maybeSingle(),
      s.from("entitlements").select("id, course_id, plan_id, origin, starts_at, expires_at, revoked_at, courses(title)").eq("user_id", id).order("created_at", { ascending: false }),
      s.from("courses").select("id, title").order("position"),
      s.from("user_roles").select("role").eq("user_id", id),
      s.from("registered_devices").select("id, label, last_seen_at, revoked_at").eq("user_id", id),
      s.from("orders").select("id, status, total_paise, currency, created_at").eq("user_id", id),
    ]);
    return { data: { profile: p.data, ents: e.data || [], courses: c.data || [], roles: (r.data || []).map((x: any) => x.role), devices: d.data || [], orders: o.data || [] }, error: p.error };
  }, [id]);
  const [course, setCourse] = useState("");
  const [days, setDays] = useState("");
  if (q.loading) return <Loading />;
  if (q.error || !q.data?.profile) return <ErrorState message={q.error || "Student not found."} />;
  const { profile, ents, courses, roles, devices, orders } = q.data;

  const grant = async () => {
    if (!course) return;
    const title = courses.find((c: any) => c.id === course)?.title;
    if (!(await askConfirm(`Grant access to “${title}”?\n${days ? `For ${days} days.` : "No expiry."} This is recorded in the audit log.`))) return;
    const { error } = await db().from("entitlements").insert({ user_id: id, course_id: course, origin: "manual", granted_by: user!.id, expires_at: days ? new Date(Date.now() + Number(days) * 86400000).toISOString() : null });
    if (error) await askConfirm({ title: "Couldn't grant access", message: error.message, confirmLabel: "OK", tone: "neutral" });
    q.reload();
  };
  const revoke = async (e: any) => {
    const reason = await askPrompt(`Revoke access to “${e.courses?.title || "this resource"}”?\nGive a reason (kept on record).`);
    if (!reason) return;
    await db().from("entitlements").update({ revoked_at: new Date().toISOString(), revoke_reason: reason.slice(0, 300) }).eq("id", e.id);
    q.reload();
  };
  const suspend = async () => {
    const on = !profile.suspended_at;
    if (!(await askConfirm(on ? "Suspend this account?\nThey won't be able to use the Learning OS until reinstated." : "Reinstate this account?"))) return;
    await db().from("profiles").update({ suspended_at: on ? new Date().toISOString() : null }).eq("id", id);
    q.reload();
  };
  const toggleRole = async (role: Role) => {
    const has = roles.includes(role);
    if (!(await askConfirm(`${has ? "Remove" : "Grant"} the ${role.replace("_", " ")} role?\nThis is recorded in the audit log.`))) return;
    if (has) await db().from("user_roles").delete().eq("user_id", id).eq("role", role);
    else await db().from("user_roles").insert({ user_id: id, role, granted_by: user!.id });
    q.reload();
  };

  return (
    <>
      <PageHeader title={profile.display_name || "Student"} sub={<span className="sos-tabular">{id}</span>} actions={can("super_admin") && <Button tone={profile.suspended_at ? "soft" : "danger"} onClick={suspend}>{profile.suspended_at ? "Reinstate" : "Suspend"}</Button>} />
      <div className="grid xl:grid-cols-2 gap-4">
        <Card>
          <SectionTitle title="Access" sub="Grants and revocations are audited." as="h3" />
          {ents.length === 0 ? <p className="text-[14px] mb-3" style={{ color: "var(--sos-text-3)" }}>No access records.</p> : (
            <div className="space-y-2 mb-4">{ents.map((e: any) => (
              <div key={e.id} className="flex items-center gap-3 px-3 py-2.5 rounded-[14px]" style={{ background: "var(--sos-surface-2)" }}>
                <span className="flex-1 text-[14px]" style={{ color: "var(--sos-text-1)" }}>{e.courses?.title || "Membership"} <span className="text-[12px]" style={{ color: "var(--sos-text-3)" }}>· {e.origin} · {e.expires_at ? `until ${formatDate(e.expires_at)}` : "no expiry"}</span></span>
                {e.revoked_at ? <StatusChip tone="muted">Revoked</StatusChip> : can("super_admin") && <Button size="sm" tone="danger" onClick={() => revoke(e)}>Revoke</Button>}
              </div>
            ))}</div>
          )}
          {can("super_admin") && (
            <div className="grid sm:grid-cols-[1fr_120px_auto] gap-2 items-end">
              <Field label="Course">{(fid) => <ThemedSelect id={fid} value={course} onChange={(e: any) => setCourse(e.target.value)} className="w-full h-11 px-3 rounded-[14px] border text-[14px]" style={{ background: "var(--sos-surface-2)", borderColor: "var(--sos-border)", color: "var(--sos-text-1)" }}><option value="">Choose…</option>{courses.map((c: any) => <option key={c.id} value={c.id}>{c.title}</option>)}</ThemedSelect>}</Field>
              <Field label="Days (optional)">{(fid) => <Input id={fid} inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, ""))} />}</Field>
              <Button tone="primary" onClick={grant} disabled={!course} icon={<KeyRound className="w-4 h-4" />}>Grant</Button>
            </div>
          )}
        </Card>
        <Card>
          <SectionTitle title="Staff roles" as="h3" />
          <div className="flex flex-wrap gap-2">{(["super_admin", "content_editor", "instructor", "finance_admin"] as Role[]).map((r) => (
            <button key={r} type="button" disabled={!can("super_admin")} onClick={() => toggleRole(r)} aria-pressed={roles.includes(r)} className="h-9 px-3.5 rounded-full text-[13px] font-semibold border disabled:opacity-60" style={{ borderColor: "var(--sos-border)", background: roles.includes(r) ? "var(--sos-ink)" : "var(--sos-surface)", color: roles.includes(r) ? "var(--sos-ink-text)" : "var(--sos-text-2)" }}>{r.replace("_", " ")}</button>
          ))}</div>
          <SectionTitle title="Devices" as="h3" />
          {devices.length ? devices.map((d: any) => <p key={d.id} className="text-[14px]" style={{ color: "var(--sos-text-2)" }}>{d.label} · {formatDateTime(d.last_seen_at)} {d.revoked_at && "(removed)"}</p>) : <p className="text-[14px]" style={{ color: "var(--sos-text-3)" }}>None registered.</p>}
          <div className="mt-4"><SectionTitle title="Orders" as="h3" />{orders.length ? orders.map((o: any) => <p key={o.id} className="text-[14px] sos-tabular" style={{ color: "var(--sos-text-2)" }}>{formatDate(o.created_at)} · {formatMoney(o.total_paise, o.currency)} · {o.status}</p>) : <p className="text-[14px]" style={{ color: "var(--sos-text-3)" }}>None.</p>}</div>
          <p className="text-[12px] mt-4" style={{ color: "var(--sos-text-3)" }}>Students' notebooks are private and not visible to staff.</p>
        </Card>
      </div>
    </>
  );
};

export const AdminEnrollments: React.FC = () => {
  const q = useQuery(() => db().from("entitlements").select("id, user_id, origin, starts_at, expires_at, revoked_at, courses(title)").order("created_at", { ascending: false }).limit(200), []);
  return (
    <>
      <PageHeader title="Enrollments" sub="Every access record, from purchases, memberships and manual grants." />
      <Q q={q}>{(q.data as any[])?.length ? (
        <Table head={["Student", "Course", "Origin", "Expires", "Status"]}>{(q.data as any[]).map((e) => <tr key={e.id}><Td><Link className="underline" to={`/admin/students/${e.user_id}`}>{e.user_id.slice(0, 8)}</Link></Td><Td>{e.courses?.title || "Membership"}</Td><Td>{e.origin}</Td><Td>{e.expires_at ? formatDate(e.expires_at) : "Never"}</Td><Td>{e.revoked_at ? <StatusChip tone="muted">Revoked</StatusChip> : <StatusChip tone="ok">Active</StatusChip>}</Td></tr>)}</Table>
      ) : <EmptyState icon={<Layers className="w-5 h-5" />} title="No enrollments yet" />}</Q>
    </>
  );
};

export const AdminAssignments: React.FC = () => {
  const [tab, setTab] = useState<"submitted" | "all">("submitted");
  const q = useQuery(() => {
    let b = db().from("assignment_submissions").select("id, status, submitted_at, assignment_id, user_id, assignments(title)").order("submitted_at", { ascending: false }).limit(200);
    if (tab === "submitted") b = b.eq("status", "submitted");
    return b;
  }, [tab]);
  return (
    <RoleGate role="instructor">
      <PageHeader title="Assignments & feedback" actions={<Segmented id="asg" label="Filter" value={tab} onChange={setTab} options={[{ id: "submitted", label: "To review" }, { id: "all", label: "All" }]} />} />
      <Q q={q}>{(q.data as any[])?.length ? (
        <Table head={["Assignment", "Student", "Submitted", "Status"]}>{(q.data as any[]).map((s) => <tr key={s.id}><Td>{s.assignments?.title}</Td><Td className="sos-tabular">{s.user_id.slice(0, 8)}</Td><Td>{formatDateTime(s.submitted_at)}</Td><Td><Chip s={s.status} /></Td></tr>)}</Table>
      ) : <EmptyState icon={<ClipboardList className="w-5 h-5" />} title="Nothing to review" />}</Q>
    </RoleGate>
  );
};

export const AdminCertificates: React.FC = () => {
  const q = useQuery(() => db().from("certificates").select("id, code, holder_name, issued_at, revoked_at, courses(title)").order("issued_at", { ascending: false }), []);
  const revoke = async (c: any) => {
    const reason = await askPrompt(`Revoke certificate ${c.code}?\nGive a reason (kept on record).`);
    if (!reason) return;
    await db().from("certificates").update({ revoked_at: new Date().toISOString(), revoke_reason: reason.slice(0, 300) }).eq("id", c.id);
    q.reload();
  };
  return (
    <>
      <PageHeader title="Certificates" sub="Issued only after genuine completion." />
      <Q q={q}>{(q.data as any[])?.length ? (
        <Table head={["Code", "Holder", "Course", "Issued", ""]}>{(q.data as any[]).map((c) => <tr key={c.id}><Td className="sos-tabular">{c.code}</Td><Td>{c.holder_name}</Td><Td>{c.courses?.title}</Td><Td>{formatDate(c.issued_at)}</Td><Td className="text-right">{c.revoked_at ? <StatusChip tone="muted">Revoked</StatusChip> : <Button size="sm" tone="danger" onClick={() => revoke(c)}>Revoke</Button>}</Td></tr>)}</Table>
      ) : <EmptyState icon={<GraduationCap className="w-5 h-5" />} title="No certificates issued yet" />}</Q>
    </>
  );
};

// ───────────────────────────────────────────── commerce
export const AdminMemberships: React.FC = () => {
  const q = useQuery(() => db().from("membership_plans").select("*").order("created_at"), []);
  const create = async () => {
    const title = await askPrompt("Plan name", "The Director's Vault — Monthly");
    if (!title?.trim()) return;
    const price = await askPrompt("Price per period in ₹", "");
    if (!price || !Number(price)) return;
    const { error } = await db().from("membership_plans").insert({ title: title.trim(), slug: title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), billing_interval: /year|annual/i.test(title) ? "year" : "month", price_paise: Math.round(Number(price) * 100), available: false });
    if (error) await askConfirm({ title: "Couldn't create the plan", message: error.message, confirmLabel: "OK", tone: "neutral" });
    q.reload();
  };
  return (
    <>
      <PageHeader title="Memberships" sub="Plans stay unavailable until recurring billing is verified." actions={<Button tone="primary" icon={<Plus className="w-4 h-4" />} onClick={create}>New plan</Button>} />
      <Q q={q}>{(q.data as any[])?.length ? (
        <Table head={["Plan", "Interval", "Price", "Available"]}>{(q.data as any[]).map((p) => <tr key={p.id}><Td>{p.title}</Td><Td>{p.billing_interval}</Td><Td className="sos-tabular">{formatMoney(p.price_paise, p.currency)}</Td><Td>{p.available ? <StatusChip tone="ok">Yes</StatusChip> : <StatusChip tone="muted">No</StatusChip>}</Td></tr>)}</Table>
      ) : <EmptyState icon={<Wallet className="w-5 h-5" />} title="No plans yet" body="The Director's Vault is planned." />}</Q>
    </>
  );
};

export const AdminOrders: React.FC = () => {
  const q = useQuery(() => db().from("orders").select("id, user_id, status, currency, subtotal_paise, discount_paise, tax_paise, total_paise, test_mode, created_at").order("created_at", { ascending: false }).limit(500), []);
  return (
    <RoleGate role="finance_admin">
      <PageHeader title="Orders" sub="Gross, discount, tax and total are shown separately. Test orders are labelled." actions={<Button size="sm" icon={<Download className="w-4 h-4" />} onClick={() => downloadCsv("academy-orders.csv", (q.data as any[]) || [])} disabled={!(q.data as any[])?.length}>Export CSV</Button>} />
      <p className="text-[13px]" style={{ color: "var(--sos-text-3)" }}>Live Razorpay payments. Refunds: issue them in the Razorpay dashboard — the webhook records them here and removes access on a full refund.</p>
      <div className="mt-4"><Q q={q}>{(q.data as any[])?.length ? (
        <Table head={["Date", "Subtotal", "Discount", "Tax", "Total", "Status"]}>{(q.data as any[]).map((o) => <tr key={o.id}><Td>{formatDate(o.created_at)}</Td><Td className="sos-tabular">{formatMoney(o.subtotal_paise, o.currency)}</Td><Td className="sos-tabular">{formatMoney(o.discount_paise, o.currency)}</Td><Td className="sos-tabular">{formatMoney(o.tax_paise, o.currency)}</Td><Td className="sos-tabular font-semibold">{formatMoney(o.total_paise, o.currency)}{o.test_mode && " · test"}</Td><Td><Chip s={o.status} /></Td></tr>)}</Table>
      ) : <EmptyState icon={<Receipt className="w-5 h-5" />} title="No orders yet" />}</Q></div>
    </RoleGate>
  );
};

export const AdminRefunds: React.FC = () => {
  const q = useQuery(() => db().from("refunds").select("id, amount_paise, status, reason, created_at, processed_at").order("created_at", { ascending: false }), []);
  return (
    <RoleGate role="finance_admin">
      <PageHeader title="Refunds" sub="Refunds are finalised only after the payment provider confirms them." />
      <Q q={q}>{(q.data as any[])?.length ? (
        <Table head={["Requested", "Amount", "Status", "Reason"]}>{(q.data as any[]).map((r) => <tr key={r.id}><Td>{formatDate(r.created_at)}</Td><Td className="sos-tabular">{formatMoney(r.amount_paise)}</Td><Td><Chip s={r.status} /></Td><Td>{r.reason}</Td></tr>)}</Table>
      ) : <EmptyState icon={<RotateCcw className="w-5 h-5" />} title="No refunds" />}</Q>
    </RoleGate>
  );
};

export const AdminCoupons: React.FC = () => {
  const q = useQuery(() => db().from("coupons").select("*").order("created_at", { ascending: false }), []);
  const create = async () => {
    const code = (await askPrompt("Coupon code", ""))?.trim().toUpperCase();
    if (!code) return;
    const pct = await askPrompt("Percent off (1–100)", "10");
    const v = Math.floor(Number(pct));
    if (!v || v < 1 || v > 100) return;
    const { error } = await db().from("coupons").insert({ code, kind: "percent", value: v });
    if (error) await askConfirm({ title: "Couldn't create the coupon", message: error.message, confirmLabel: "OK", tone: "neutral" });
    q.reload();
  };
  const toggle = async (c: any) => {
    await db().from("coupons").update({ active: !c.active }).eq("id", c.id);
    q.reload();
  };
  return (
    <RoleGate role="finance_admin">
      <PageHeader title="Coupons" actions={<Button tone="primary" icon={<Plus className="w-4 h-4" />} onClick={create}>New coupon</Button>} />
      <Q q={q}>{(q.data as any[])?.length ? (
        <Table head={["Code", "Discount", "Valid until", "Active"]}>{(q.data as any[]).map((c) => <tr key={c.id}><Td className="sos-tabular font-semibold">{c.code}</Td><Td>{c.kind === "percent" ? `${c.value}%` : formatMoney(c.value)}</Td><Td>{c.valid_until ? formatDate(c.valid_until) : "—"}</Td><Td><Switch checked={c.active} onChange={() => toggle(c)} label={`${c.code} active`} /></Td></tr>)}</Table>
      ) : <EmptyState icon={<Tag className="w-5 h-5" />} title="No coupons" />}</Q>
    </RoleGate>
  );
};

// ───────────────────────────────────────────── growth
export const AdminMarketing: React.FC = () => {
  const q = useQuery(() => db().from("waitlist_entries").select("email, name, course_slug, source, consent_marketing, utm, created_at").order("created_at", { ascending: false }).limit(2000), []);
  const rows = (q.data as any[]) || [];
  const byCourse = useMemo(() => rows.reduce<Record<string, number>>((m, r) => ((m[r.course_slug || "any"] = (m[r.course_slug || "any"] || 0) + 1), m), {}), [rows]);
  return (
    <RoleGate role="content_editor">
      <PageHeader title="Waitlist & campaigns" sub="Only people who opted in may receive promotional email. No bulk sending from here." actions={<Button size="sm" icon={<Download className="w-4 h-4" />} disabled={!rows.length} onClick={() => downloadCsv("academy-waitlist.csv", rows)}>Export CSV</Button>} />
      <Q q={q}>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
          <MetricCard label="Sign-ups" value={rows.length} accent />
          <MetricCard label="Opted in to news" value={rows.filter((r) => r.consent_marketing).length} />
          {Object.entries(byCourse).slice(0, 2).map(([k, v]) => <MetricCard key={k} label={k === "any" ? "Any program" : k} value={v} />)}
        </div>
        {rows.length ? (
          <Table head={["Email", "Program", "Source", "News", "Joined"]}>{rows.slice(0, 200).map((r, i) => <tr key={i}><Td>{r.email}</Td><Td>{r.course_slug || "Any"}</Td><Td>{r.utm?.utm_source || r.source || "—"}</Td><Td>{r.consent_marketing ? "Yes" : "No"}</Td><Td>{formatDate(r.created_at)}</Td></tr>)}</Table>
        ) : <EmptyState icon={<Megaphone className="w-5 h-5" />} title="No sign-ups yet" />}
      </Q>
    </RoleGate>
  );
};

export const AdminAnalytics: React.FC = () => {
  const [days, setDays] = useState<"7" | "30" | "90">("30");
  const q = useQuery(() => db().from("analytics_events").select("name, anon_id, created_at").gte("created_at", new Date(Date.now() - Number(days) * 86400000).toISOString()).limit(20000), [days]);
  const rows = (q.data as any[]) || [];
  const count = (n: string) => rows.filter((r) => r.name === n).length;
  const visitors = new Set(rows.filter((r) => r.name === "landing_view").map((r) => r.anon_id)).size;
  const rate = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—");
  return (
    <>
      <PageHeader title="Analytics" sub="From first-party events only. Financial figures come from verified orders, not page events." actions={<Segmented id="range" label="Range" value={days} onChange={setDays} options={[{ id: "7", label: "7 days" }, { id: "30", label: "30 days" }, { id: "90", label: "90 days" }]} />} />
      <Q q={q}>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <MetricCard label="Unique visitors" value={visitors} sub="distinct browsers on the home page" accent />
          <MetricCard label="Course page views" value={count("course_view")} />
          <MetricCard label="Waitlist conversion" value={rate(count("waitlist_submit"), visitors)} sub="waitlist sign-ups ÷ unique visitors" />
          <MetricCard label="Registration completion" value={rate(count("register_complete"), count("register_start"))} sub="completed ÷ started" />
          <MetricCard label="Lessons started" value={count("lesson_start")} />
          <MetricCard label="Lessons completed" value={count("lesson_complete")} />
          <MetricCard label="Assignments submitted" value={count("assignment_submit")} />
          <MetricCard label="Courses completed" value={count("course_complete")} />
        </div>
      </Q>
    </>
  );
};

// ───────────────────────────────────────────── system
export const AdminSecurity: React.FC = () => {
  const q = useQuery(() => db().from("playback_sessions").select("id, user_id, lesson_id, lease_expires_at, ended_at, created_at").order("created_at", { ascending: false }).limit(100), []);
  return (
    <RoleGate role="super_admin">
      <PageHeader title="Security" sub="Playback sessions, device limits and signals for review. No automatic penalties." />
      <div className="grid md:grid-cols-3 gap-3 mb-4">
        <MetricCard label="Device limit" value="2" sub="registered devices per student" />
        <MetricCard label="Concurrent streams" value="1" sub="per student, enforced server-side" />
        <MetricCard label="Active leases" value={((q.data as any[]) || []).filter((s) => !s.ended_at && new Date(s.lease_expires_at) > new Date()).length} />
      </div>
      <Q q={q}>{(q.data as any[])?.length ? (
        <Table head={["Student", "Started", "Lease until", "Ended"]}>{(q.data as any[]).map((s) => <tr key={s.id}><Td className="sos-tabular">{s.user_id.slice(0, 8)}</Td><Td>{formatDateTime(s.created_at)}</Td><Td>{formatDateTime(s.lease_expires_at)}</Td><Td>{s.ended_at ? formatDateTime(s.ended_at) : "—"}</Td></tr>)}</Table>
      ) : <EmptyState icon={<Shield className="w-5 h-5" />} title="No playback sessions yet" body="Sessions appear once protected playback is switched on." />}</Q>
    </RoleGate>
  );
};

export const AdminAudit: React.FC<{ compact?: boolean }> = ({ compact }) => {
  const [type, setType] = useState("");
  const [page, setPage] = useState(0);
  const q = useQuery(() => {
    let b = db().from("audit_logs").select("id, actor, action, resource_type, resource_id, meta, outcome, created_at").order("created_at", { ascending: false }).range(page * 50, page * 50 + 49);
    if (type) b = b.eq("resource_type", type);
    return b;
  }, [type, page]);
  return (
    <RoleGate role="super_admin">
      <PageHeader title={compact ? "Activity" : "Audit log"} sub="Append-only record of sensitive changes." actions={
        <ThemedSelect value={type} onChange={(e: any) => { setType(e.target.value); setPage(0); }} aria-label="Filter by resource" className="h-10 px-4 pr-8 rounded-full text-[13px] font-semibold" style={{ background: "var(--sos-surface-2)", color: "var(--sos-text-1)" }}>
          <option value="">All resources</option>{["courses", "lessons", "entitlements", "user_roles", "certificates"].map((t) => <option key={t} value={t}>{t}</option>)}
        </ThemedSelect>} />
      <Q q={q}>{(q.data as any[])?.length ? (
        <>
          <Table head={["When", "Action", "Resource", "Actor", "Details"]}>{(q.data as any[]).map((a) => <tr key={a.id}><Td className="whitespace-nowrap">{formatDateTime(a.created_at)}</Td><Td>{a.action}</Td><Td>{a.resource_type}</Td><Td className="sos-tabular">{a.actor?.slice(0, 8) || "system"}</Td><Td className="text-[12px] max-w-[360px] truncate" title={JSON.stringify(a.meta)}>{JSON.stringify(a.meta)}</Td></tr>)}</Table>
          <div className="flex justify-end gap-2 mt-3"><Button size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button><Button size="sm" disabled={(q.data as any[]).length < 50} onClick={() => setPage(page + 1)}>Next</Button></div>
        </>
      ) : <EmptyState icon={<ScrollText className="w-5 h-5" />} title="No audit entries yet" />}</Q>
    </RoleGate>
  );
};

export const AdminIntegrations: React.FC = () => {
  const rows: [string, string, string][] = [
    ["Supabase (Academy project)", "Connected", "lkbvkn…iqhl"],
    ["Payments — Razorpay", "Not configured", "Add keys in Vercel → Settings → Environment Variables (server only)"],
    ["Protected video — VdoCipher", "Connected", "Secret stored in Vercel (server only). Test it in Media Vault."],
    ["Transactional email", "Not configured", "Supabase Auth emails only for now"],
    ["Instagram", "Manual only", "Subscribers verified by hand in Instagram check — no login automation or scraping"],
  ];
  return (
    <>
      <PageHeader title="Integrations" sub="Status only. Secret values are never shown here." />
      <Table head={["Integration", "Status", "Notes"]}>{rows.map(([n, s, d]) => <tr key={n}><Td className="font-semibold">{n}</Td><Td><StatusChip tone={s === "Connected" ? "ok" : s === "Manual only" ? "info" : "warn"}>{s}</StatusChip></Td><Td className="text-[13px]" style={{ color: "var(--sos-text-2)" }}>{d}</Td></tr>)}</Table>
    </>
  );
};

export const AdminSettings: React.FC = () => {
  const q = useQuery(() => db().from("feature_flags").select("*").order("key"), []);
  const toggle = async (f: any) => {
    if (f.key === "protected_playback" && !f.enabled) {
      const r: any = await academyApi("/api/media", { action: "ping" });
      if (!r.ok) return void askConfirm({ title: "VdoCipher isn't reachable", message: "Check the API secret in Vercel before switching playback on.", confirmLabel: "OK", tone: "neutral" });
    }
    if (!(await askConfirm(`${f.enabled ? "Turn off" : "Turn on"} “${f.key}”?`))) return;
    await db().from("feature_flags").update({ enabled: !f.enabled }).eq("key", f.key);
    q.reload();
  };
  return (
    <RoleGate role="super_admin">
      <PageHeader title="Settings" />
      <Card>
        <SectionTitle title="Feature flags" as="h3" />
        <Q q={q}>{((q.data as any[]) || []).map((f) => (
          <div key={f.key} className="flex items-center justify-between gap-4 py-3 border-b last:border-b-0" style={{ borderColor: "var(--sos-border)" }}>
            <div><p className="text-[14.5px] font-semibold" style={{ color: "var(--sos-text-1)" }}><Flag className="w-4 h-4 inline mr-1.5" />{f.key}</p><p className="text-[13px]" style={{ color: "var(--sos-text-3)" }}>{f.description}</p></div>
            <Switch checked={f.enabled} onChange={() => toggle(f)} label={f.key} />
          </div>
        ))}</Q>
      </Card>
      <BusinessDetails />
      <Card className="mt-4">
        <SectionTitle title="Administrators" sub="Grant and remove staff roles from a student's page." as="h3" />
        <ButtonLink href="/admin/students" size="sm">Open students</ButtonLink>
      </Card>
    </RoleGate>
  );
};

/** Business details printed on the Terms, Privacy, Refund, Delivery and Contact pages. */
const BusinessDetails: React.FC = () => {
  const [b, setB] = useState<Record<string, string> | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    db().from("system_settings").select("value").eq("key", "business").maybeSingle().then(({ data }) => setB((data?.value as any) || {}));
  }, []);
  if (!b) return <Loading />;
  const fields: [string, string, string?][] = [
    ["legal_name", "Legal entity name"], ["brand", "Brand name"], ["support_email", "Support email (public)"], ["phone", "Phone (public)", "+91 …"],
    ["address", "Registered office address (public)"], ["gstin", "GSTIN"], ["grievance_officer", "Grievance Officer name"], ["jurisdiction", "Courts / jurisdiction", "New Delhi, India"],
    ["policies_effective", "Policies effective date", "YYYY-MM-DD"],
  ];
  const save = async () => {
    if (!(await askConfirm("Update the business details?\nThey appear on the public legal and contact pages immediately."))) return;
    setBusy(true);
    const { error } = await db().from("system_settings").update({ value: b, updated_at: new Date().toISOString() }).eq("key", "business");
    setBusy(false);
    setMsg(error ? error.message : "Saved — the legal pages now show these details.");
  };
  return (
    <Card className="mt-4">
      <SectionTitle title="Business details" sub="Shown on Terms, Privacy, Refund & Cancellation, Delivery and Contact. Razorpay checks these pages." as="h3" right={<Button tone="primary" size="sm" icon={<Save className="w-4 h-4" />} busy={busy} onClick={save}>Save</Button>} />
      <div className="grid md:grid-cols-2 gap-3">
        {fields.map(([k, label, ph]) => (
          <Field key={k} label={label} className={k === "address" ? "md:col-span-2" : ""}>{(id) => <Input id={id} value={b[k] || ""} placeholder={ph} onChange={(e) => setB({ ...b, [k]: e.target.value })} />}</Field>
        ))}
      </div>
      {msg && <p role="status" className="text-[13px] mt-3" style={{ color: "var(--sos-text-2)" }}>{msg}</p>}
      <p className="text-[12px] mt-3" style={{ color: "var(--sos-text-3)" }}>Pages: <a className="underline" href="/terms" target="_blank">Terms</a> · <a className="underline" href="/privacy" target="_blank">Privacy</a> · <a className="underline" href="/refunds" target="_blank">Refunds</a> · <a className="underline" href="/delivery" target="_blank">Delivery</a> · <a className="underline" href="/contact" target="_blank">Contact</a></p>
    </Card>
  );
};

export { CreditCard, FileText };
