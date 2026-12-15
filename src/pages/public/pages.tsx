import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { motion } from "motion/react";
import { ArrowRight, BookOpen, Check, ChevronDown, Clapperboard, Clock, Film, GraduationCap, Layers, Lock, PenTool, Sparkles, Target, Users } from "lucide-react";
import { Container, useSeo } from "./PublicLayout";
import { Button, ButtonLink, Card, EmptyState, ErrorState, Field, Input, Loading, StatusChip, Unavailable } from "../../design-system/ui";
import { getCourse, joinWaitlist, listCourses, type CourseWithCurriculum } from "../../lib/api";
import { backendConfigured, supabase } from "../../lib/supabase";
import { formatMoney, plural } from "../../lib/format";
import { track } from "../../lib/analytics";
import { useAuth } from "../../lib/auth";
import { academyApi } from "../../design-system/ProtectedPlayer";

const EASE = [0.22, 1, 0.36, 1] as const;
const reveal = { initial: { opacity: 0, y: 16 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-60px" }, transition: { duration: 0.5, ease: EASE } };

const lessonTotal = (c: CourseWithCurriculum) => c.modules.reduce((n, m) => n + m.lessons.length, 0);
const courseState = (c: CourseWithCurriculum) =>
  c.purchasable ? { tone: "ok" as const, label: "Enrolling" } : c.status === "published" ? { tone: "info" as const, label: "Available" } : { tone: "warn" as const, label: "Coming soon" };

function useCourses() {
  const [state, set] = useState<{ courses: CourseWithCurriculum[]; source: string; error?: string; loading: boolean }>({ courses: [], source: "", loading: true });
  const load = () => {
    set((s) => ({ ...s, loading: true, error: undefined }));
    listCourses().then((r) => set({ ...r, loading: false })).catch((e) => set({ courses: [], source: "", loading: false, error: e.message }));
  };
  useEffect(load, []);
  return { ...state, reload: load };
}

const PlannedNote: React.FC<{ source: string }> = ({ source }) =>
  source === "planned" ? <p role="status" className="text-[13px] mb-4" style={{ color: "var(--sos-text-3)" }}>Showing the planned curriculum — live program details couldn't be loaded right now.</p> : null;

const CourseCard: React.FC<{ c: CourseWithCurriculum }> = ({ c }) => {
  const st = courseState(c);
  return (
    <motion.div {...reveal}>
      <Link to={`/courses/${c.slug}`} className="sos-card p-6 h-full flex flex-col gap-4 group transition-transform hover:-translate-y-1">
        <div className="flex items-center justify-between">
          <span className="sos-num text-[13px] font-semibold tracking-[0.12em]" style={{ color: "var(--sos-primary)" }}>PROGRAM {c.code}</span>
          <StatusChip tone={st.tone}>{st.label}</StatusChip>
        </div>
        <div>
          <h3 className="sos-display text-[22px] font-semibold leading-tight" style={{ color: "var(--sos-text-1)" }}>{c.title}</h3>
          <p className="text-[13px] mt-1" style={{ color: "var(--sos-text-3)" }}>{c.audience}</p>
        </div>
        <p className="text-[14px] flex-1" style={{ color: "var(--sos-text-2)" }}>{c.summary}</p>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]" style={{ color: "var(--sos-text-2)" }}>
          <span className="inline-flex items-center gap-1.5"><BookOpen className="w-4 h-4" /> {plural(lessonTotal(c), "lesson")} planned</span>
          <span className="inline-flex items-center gap-1.5"><Clock className="w-4 h-4" /> {c.duration_label}</span>
        </div>
        <div className="flex items-center justify-between pt-3 border-t" style={{ borderColor: "var(--sos-border)" }}>
          <span className="text-[15px] font-semibold sos-tabular" style={{ color: "var(--sos-text-1)" }}>
            {formatMoney(c.price_paise, c.currency)} <span className="text-[12px] font-normal" style={{ color: "var(--sos-text-3)" }}>{c.sale_enabled ? "" : "proposed"}</span>
          </span>
          <span className="inline-flex items-center gap-1 text-[13px] font-semibold" style={{ color: "var(--sos-primary)" }}>View program <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" /></span>
        </div>
      </Link>
    </motion.div>
  );
};

/** Enroll only when the database sale guard says the course can be bought; otherwise the waitlist. */
const EnrollButton: React.FC<{ c: CourseWithCurriculum; size?: "sm" | "lg" }> = ({ c, size }) =>
  c.purchasable ? (
    <ButtonLink href={`/checkout?course=${c.slug}`} tone="primary" size={size} className="w-full">Enroll</ButtonLink>
  ) : (
    <ButtonLink href={`/waitlist?program=${c.slug}`} tone="primary" size={size} className="w-full">Join the waitlist</ButtonLink>
  );

// ───────────────────────────────────────────── Home
export const HomePage: React.FC = () => {
  useSeo("The Chanting Academy — Learn to direct films, not just generate videos", "Practical filmmaking education for the AI era: storytelling, cinematography, character consistency, generative workflows and professional editing, taught by a working filmmaker.");
  const { courses, loading, error, reload } = useCourses();
  useEffect(() => track("landing_view"), []);
  const faq = [
    ["Do I need filmmaking experience?", "No. AI Film Foundations starts from zero. The later programs assume you've finished it or have equivalent experience."],
    ["Which tools are taught?", "The thinking — shot language, light, story, continuity and editing — comes first, so it carries across tools. Each program lists the specific tools it uses before you enroll."],
    ["Is this about prompts?", "Prompts are one part. The programs teach direction: what a shot should do, why, and how to get there with any tool, then how to edit it into a film."],
    ["When do the programs open?", "They're in production. Join the waitlist and you'll hear first when each one opens, with the final price and access terms."],
    ["What if it isn't right for me?", "Every program has a 7-day refund: if you ask within 7 days of purchase and have watched less than 20%, you get your money back in full. See the Refund & Cancellation Policy."],
    ["Do I get a certificate?", "Students who complete a program receive an Academy-issued course completion certificate. It is not an external accreditation."],
  ];
  return (
    <>
      <section className="relative overflow-hidden">
        <Container className="pt-16 md:pt-24 pb-16 md:pb-24 grid lg:grid-cols-[1.15fr_0.85fr] gap-12 items-center">
          <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE }}>
            <p className="text-[12.5px] font-semibold uppercase tracking-[0.16em] mb-4" style={{ color: "var(--sos-primary)", fontFamily: "JetBrains Mono, monospace" }}>Beyond the Frame</p>
            <h1 className="text-[40px] sm:text-[52px] lg:text-[64px] font-semibold leading-[1.02] tracking-[-0.03em]" style={{ color: "var(--sos-text-1)", fontFamily: "Archivo, Outfit, sans-serif", fontStretch: "112%" }}>
              Learn to direct films, not just generate videos.
            </h1>
            <p className="text-[17px] md:text-[19px] mt-6 max-w-xl" style={{ color: "var(--sos-text-2)" }}>
              Learn storytelling, cinematography, character consistency, generative workflows and professional editing from a working filmmaker.
            </p>
            <div className="flex flex-wrap gap-3 mt-8">
              <ButtonLink href="/waitlist" tone="primary" size="lg" icon={<Sparkles className="w-4 h-4" />}>Join the waitlist</ButtonLink>
              <ButtonLink href="/courses" size="lg">Explore the programs</ButtonLink>
            </div>
            <p className="text-[13px] mt-5" style={{ color: "var(--sos-text-3)" }}>You have seen the films. Now learn how they are made.</p>
          </motion.div>
          <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7, ease: EASE, delay: 0.1 }}>
            {/* Editable media slot: replace with an approved trailer or still. */}
            <div className="sos-card aspect-[4/5] sm:aspect-[4/3] lg:aspect-[4/5] relative overflow-hidden flex items-end p-6" style={{ background: "linear-gradient(160deg, #1a1530 0%, #2b2050 45%, #0c0d11 100%)", borderColor: "transparent" }}>
              <div className="absolute inset-0 opacity-60" style={{ background: "radial-gradient(600px 300px at 70% 20%, rgba(139,118,255,0.45), transparent 60%)" }} aria-hidden="true" />
              <div className="relative">
                <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-white/70">Trailer</p>
                <p className="text-[20px] font-semibold text-white mt-1">Academy trailer coming with the first program.</p>
              </div>
            </div>
          </motion.div>
        </Container>
      </section>

      <Container className="py-12">
        <motion.div {...reveal} className="grid md:grid-cols-3 gap-4">
          {[
            [Target, "Direction first", "Every lesson starts with what the shot has to do for the story — then how to make it, with any tool."],
            [Clapperboard, "Real production craft", "Shot language, light, continuity, editing and sound: the craft behind films, applied to generative cinema."],
            [PenTool, "You make films", "Each program ends in a finished project you can show — from a 30-second film to a graduation short."],
          ].map(([Icon, t, b]) => (
            <Card key={t as string}>
              <span className="w-10 h-10 rounded-[14px] flex items-center justify-center mb-3" style={{ background: "var(--sos-violet-soft)", color: "var(--sos-primary)" }}>{React.createElement(Icon as any, { className: "w-5 h-5" })}</span>
              <h2 className="text-[17px] font-semibold" style={{ color: "var(--sos-text-1)" }}>{t as string}</h2>
              <p className="text-[14px] mt-1" style={{ color: "var(--sos-text-2)" }}>{b as string}</p>
            </Card>
          ))}
        </motion.div>
      </Container>

      <Container className="py-12" >
        <motion.div {...reveal} className="sos-card p-8 md:p-10 grid md:grid-cols-[auto_1fr] gap-8 items-center">
          <div className="w-28 h-28 md:w-36 md:h-36 rounded-[28px] flex items-center justify-center text-[36px] font-bold text-white" style={{ background: "linear-gradient(135deg,#8B6CFF,#5B3FE4)" }} aria-hidden="true">S</div>
          <div>
            <p className="text-[12.5px] font-semibold uppercase tracking-[0.14em]" style={{ color: "var(--sos-primary)" }}>Your instructor</p>
            <h2 className="sos-display text-[26px] md:text-[30px] font-semibold mt-1" style={{ color: "var(--sos-text-1)" }}>A filmmaker and editor, eleven years in</h2>
            <p className="text-[15px] mt-3 max-w-2xl" style={{ color: "var(--sos-text-2)" }}>
              The founder of The Chanting Studio has spent more than eleven years making narrative films, commercials, devotional films and music videos — as a director and editor — and now leads AI-native cinematic production.
              The Academy teaches the way the studio works.
            </p>
            <div className="flex flex-wrap gap-3 mt-5">
              <ButtonLink href="/instructor" size="sm">About the instructor</ButtonLink>
              <ButtonLink href="https://www.thechantingstudio.in/" size="sm" tone="ghost" target="_blank" rel="noopener">See the studio's work ↗</ButtonLink>
            </div>
          </div>
        </motion.div>
      </Container>

      <Container className="py-12">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
          <div>
            <p className="text-[12.5px] font-semibold uppercase tracking-[0.14em]" style={{ color: "var(--sos-primary)" }}>The programs</p>
            <h2 className="sos-display text-[28px] md:text-[34px] font-semibold" style={{ color: "var(--sos-text-1)" }}>Four programs, one path from first frame to director</h2>
          </div>
          <Link to="/courses" className="text-[14px] font-semibold" style={{ color: "var(--sos-primary)" }}>All programs →</Link>
        </div>
        {loading ? <Loading label="Loading programs…" /> : error ? <ErrorState message={error} onRetry={reload} /> : (
          <div className="grid md:grid-cols-2 gap-4">{courses.map((c) => <CourseCard key={c.id} c={c} />)}</div>
        )}
      </Container>

      <Container className="py-12">
        <motion.div {...reveal} className="grid lg:grid-cols-2 gap-4">
          <Card>
            <h2 className="sos-display text-[22px] font-semibold" style={{ color: "var(--sos-text-1)" }}>How you'll learn</h2>
            <ul className="mt-4 space-y-3 text-[14.5px]" style={{ color: "var(--sos-text-2)" }}>
              {["Short, focused lessons you can resume on any device", "A practical exercise with every lesson", "Assignments with feedback on the bigger milestones", "A private Director's Notebook with timestamped notes", "A finished film project at the end of each program"].map((x) => (
                <li key={x} className="flex gap-2.5"><Check className="w-5 h-5 shrink-0 mt-0.5" style={{ color: "var(--sos-green)" }} />{x}</li>
              ))}
            </ul>
          </Card>
          <Card>
            <h2 className="sos-display text-[22px] font-semibold" style={{ color: "var(--sos-text-1)" }}>The Director's Room</h2>
            <p className="text-[14.5px] mt-3" style={{ color: "var(--sos-text-2)" }}>
              Short-form lessons and behind-the-scenes on Instagram, separate from the Academy's full programs. A website membership — The Director's Vault — is planned.
            </p>
            <div className="flex flex-wrap gap-3 mt-5">
              <ButtonLink href="/membership" size="sm">About memberships</ButtonLink>
              <ButtonLink href="https://www.instagram.com/notshaam/" size="sm" tone="ghost" target="_blank" rel="noopener noreferrer">@notshaam ↗</ButtonLink>
            </div>
          </Card>
        </motion.div>
      </Container>

      <Container className="py-12">
        <motion.div {...reveal} className="sos-card p-8 md:p-10 grid lg:grid-cols-[1.2fr_1fr] gap-8 items-center">
          <div>
            <p className="text-[12.5px] font-semibold uppercase tracking-[0.14em]" style={{ color: "var(--sos-primary)" }}>From student to studio</p>
            <h2 className="sos-display text-[26px] md:text-[32px] font-semibold mt-1" style={{ color: "var(--sos-text-1)" }}>Your graduation film is your audition.</h2>
            <p className="text-[15px] mt-3" style={{ color: "var(--sos-text-2)" }}>
              The Academy is part of The Chanting Studio. Students whose final projects show real craft may be invited to collaborate on studio productions.
              It's an opportunity, not a promise — the work speaks for itself.
            </p>
          </div>
          <ol className="space-y-3">
            {["Learn the craft, program by program", "Finish and submit your final film", "Get feedback from a working filmmaker", "Stand-out work may be considered for studio collaboration"].map((t, i) => (
              <li key={t} className="flex items-center gap-3 text-[14.5px]" style={{ color: "var(--sos-text-1)" }}>
                <span className="w-8 h-8 rounded-full shrink-0 flex items-center justify-center text-[13px] font-bold" style={{ background: "var(--sos-violet-soft)", color: "var(--sos-primary)" }}>{i + 1}</span>{t}
              </li>
            ))}
          </ol>
        </motion.div>
      </Container>

      <Container className="py-12">
        <h2 className="sos-display text-[28px] font-semibold mb-6" style={{ color: "var(--sos-text-1)" }}>Questions</h2>
        <div className="space-y-2">
          {faq.map(([q, a]) => (
            <details key={q} className="sos-card px-5 py-4 group">
              <summary className="cursor-pointer list-none flex items-center justify-between gap-3 text-[15.5px] font-semibold" style={{ color: "var(--sos-text-1)" }}>
                {q} <ChevronDown className="w-4 h-4 transition-transform group-open:rotate-180" style={{ color: "var(--sos-text-3)" }} />
              </summary>
              <p className="text-[14.5px] mt-2" style={{ color: "var(--sos-text-2)" }}>{a}</p>
            </details>
          ))}
        </div>
      </Container>

      <Container className="py-12">
        <div className="sos-card p-8 md:p-12 text-center" style={{ background: "var(--sos-ink)", borderColor: "transparent" }}>
          <h2 className="sos-display text-[28px] md:text-[36px] font-semibold" style={{ color: "var(--sos-ink-text)" }}>Be first through the door.</h2>
          <p className="text-[15px] mt-2 max-w-xl mx-auto" style={{ color: "var(--sos-ink-text)", opacity: 0.75 }}>Join the waitlist to hear when each program opens, with its final price and access terms. No spam; unsubscribe any time.</p>
          <div className="mt-6 flex justify-center"><ButtonLink href="/waitlist" tone="primary" size="lg">Join the waitlist</ButtonLink></div>
        </div>
      </Container>
    </>
  );
};

// ───────────────────────────────────────────── Catalog
export const CoursesPage: React.FC = () => {
  useSeo("Programs", "AI Film Foundations, AI Visual Storytelling, AI Filmmaking Pro and The AI Director Program.");
  const { courses, loading, error, reload, source } = useCourses();
  return (
    <Container className="py-12">
      <p className="text-[12.5px] font-semibold uppercase tracking-[0.14em]" style={{ color: "var(--sos-primary)" }}>Programs</p>
      <h1 className="sos-display text-[34px] md:text-[44px] font-semibold tracking-[-0.02em]" style={{ color: "var(--sos-text-1)" }}>Choose where to start</h1>
      <p className="text-[15.5px] mt-2 max-w-2xl mb-8" style={{ color: "var(--sos-text-2)" }}>Programs are in production. Lesson counts and durations are planned; prices are proposed and confirmed when each program opens.</p>
      {loading ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : courses.length === 0 ? <EmptyState title="No programs listed yet" /> : (
        <><PlannedNote source={source} /><div className="grid md:grid-cols-2 gap-4">{courses.map((c) => <CourseCard key={c.id} c={c} />)}</div></>
      )}
    </Container>
  );
};

export const CourseDetailPage: React.FC = () => {
  const { slug = "" } = useParams();
  const [state, set] = useState<{ course: CourseWithCurriculum | null; loading: boolean; error?: string }>({ course: null, loading: true });
  const [open, setOpen] = useState<number | null>(0);
  useEffect(() => {
    getCourse(slug).then((r) => set({ course: r.course, loading: false })).catch((e) => set({ course: null, loading: false, error: e.message }));
  }, [slug]);
  const c = state.course;
  useSeo(c ? c.title : "Program", c?.summary || undefined);
  useEffect(() => {
    if (c) track("course_view", { course: c.slug });
  }, [c]);

  useEffect(() => {
    if (!c) return;
    // Structured data: course facts only — no ratings or reviews.
    const el = document.createElement("script");
    el.type = "application/ld+json";
    el.text = JSON.stringify({ "@context": "https://schema.org", "@type": "Course", name: c.title, description: c.summary, provider: { "@type": "Organization", name: "The Chanting Academy", sameAs: "https://www.thechantingstudio.in/" } });
    document.head.appendChild(el);
    return () => el.remove();
  }, [c]);

  if (state.loading) return <Container className="py-12"><Loading /></Container>;
  if (state.error) return <Container className="py-12"><ErrorState message={state.error} /></Container>;
  if (!c) return <Container className="py-12"><EmptyState title="This program isn't available" body="It may have been renamed or isn't published yet." action={<ButtonLink href="/courses">All programs</ButtonLink>} /></Container>;

  const st = courseState(c);
  const total = lessonTotal(c);
  return (
    <Container className="py-12">
      <div className="grid lg:grid-cols-[1fr_380px] gap-8 items-start">
        <div className="space-y-8 min-w-0">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="sos-num text-[13px] font-semibold tracking-[0.12em]" style={{ color: "var(--sos-primary)" }}>PROGRAM {c.code}</span>
              <StatusChip tone={st.tone}>{st.label}</StatusChip>
            </div>
            <h1 className="sos-display text-[34px] md:text-[46px] font-semibold tracking-[-0.02em] leading-tight" style={{ color: "var(--sos-text-1)" }}>{c.title}</h1>
            <p className="text-[16.5px] mt-3 max-w-2xl" style={{ color: "var(--sos-text-2)" }}>{c.summary}</p>
          </div>

          <div className="sos-card aspect-video flex items-center justify-center text-center p-6" style={{ background: "linear-gradient(160deg,#1a1530,#0c0d11)", borderColor: "transparent" }}>
            <div className="text-white/80">
              <Film className="w-8 h-8 mx-auto mb-2" />
              <p className="text-[15px] font-semibold">Trailer coming soon</p>
              <p className="text-[13px] text-white/60">Sample lessons will appear here once recorded.</p>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <Card><p className="text-[12px] font-semibold" style={{ color: "var(--sos-text-3)" }}>Who it's for</p><p className="text-[15px] font-semibold mt-1" style={{ color: "var(--sos-text-1)" }}>{c.audience}</p></Card>
            <Card><p className="text-[12px] font-semibold" style={{ color: "var(--sos-text-3)" }}>Planned length</p><p className="text-[15px] font-semibold mt-1" style={{ color: "var(--sos-text-1)" }}>{plural(total, "lesson")} · {c.duration_label}</p></Card>
            <Card><p className="text-[12px] font-semibold" style={{ color: "var(--sos-text-3)" }}>Outcome</p><p className="text-[15px] font-semibold mt-1" style={{ color: "var(--sos-text-1)" }}>{c.outcome}</p></Card>
          </div>

          <section aria-labelledby="curriculum">
            <h2 id="curriculum" className="sos-display text-[24px] font-semibold mb-4" style={{ color: "var(--sos-text-1)" }}>Curriculum</h2>
            <div className="space-y-2">
              {c.modules.map((m, i) => (
                <div key={m.id} className="sos-card overflow-hidden" style={{ padding: 0 }}>
                  <button type="button" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i} className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left">
                    <span>
                      <span className="block text-[12px] font-semibold" style={{ color: "var(--sos-text-3)" }}>Module {m.position}</span>
                      <span className="block text-[16px] font-semibold" style={{ color: "var(--sos-text-1)" }}>{m.title}</span>
                    </span>
                    <span className="flex items-center gap-3 shrink-0 text-[13px]" style={{ color: "var(--sos-text-3)" }}>{plural(m.lessons.length, "lesson")} <ChevronDown className={`w-4 h-4 transition-transform ${open === i ? "rotate-180" : ""}`} /></span>
                  </button>
                  {open === i && (
                    <ol className="border-t" style={{ borderColor: "var(--sos-border)" }}>
                      {m.lessons.map((l) => (
                        <li key={l.id} className="flex items-center gap-3 px-5 py-3 border-b last:border-b-0 text-[14.5px]" style={{ borderColor: "var(--sos-border)", color: "var(--sos-text-1)" }}>
                          <span className="w-8 text-[12px] sos-tabular" style={{ color: "var(--sos-text-3)" }}>{String(l.position).padStart(2, "0")}</span>
                          <span className="flex-1">{l.title}</span>
                          {l.is_free_preview && l.status === "published" ? <StatusChip tone="ok">Free preview</StatusChip> : l.status !== "published" ? <span className="text-[12px]" style={{ color: "var(--sos-text-3)" }}>In production</span> : <Lock className="w-4 h-4" style={{ color: "var(--sos-text-3)" }} aria-label="Enrolled students" />}
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 space-y-3">
          <Card>
            <p className="text-[12px] font-semibold" style={{ color: "var(--sos-text-3)" }}>{c.sale_enabled ? "Price" : "Proposed price"}</p>
            <p className="sos-num text-[34px] font-semibold sos-tabular" style={{ color: "var(--sos-text-1)" }}>{formatMoney(c.price_paise, c.currency)}</p>
            <p className="text-[13px] mt-1" style={{ color: "var(--sos-text-2)" }}>
              {c.sale_enabled ? (c.lifetime_access ? "Lifetime access" : `${c.access_days} days of access`) : "Final price and access terms are confirmed when the program opens."}
            </p>
            <div className="mt-5 space-y-2">
              <EnrollButton c={c} size="lg" />
              <p className="text-[12px] text-center" style={{ color: "var(--sos-text-3)" }}>7-day refund if you've watched under 20% · <Link to="/refunds" className="underline">Refund policy</Link></p>
            </div>
          </Card>
          <Card>
            <ul className="space-y-2.5 text-[14px]" style={{ color: "var(--sos-text-2)" }}>
              <li className="flex gap-2"><Layers className="w-4 h-4 mt-0.5" /> {plural(c.modules.length, "module")}, {plural(total, "lesson")}</li>
              <li className="flex gap-2"><PenTool className="w-4 h-4 mt-0.5" /> Exercise with every lesson</li>
              <li className="flex gap-2"><GraduationCap className="w-4 h-4 mt-0.5" /> Academy completion certificate</li>
              <li className="flex gap-2"><Users className="w-4 h-4 mt-0.5" /> Taught by a working filmmaker</li>
            </ul>
          </Card>
        </aside>
      </div>
    </Container>
  );
};

// ───────────────────────────────────────────── Instructor / membership / pricing
export const InstructorPage: React.FC = () => {
  useSeo("Instructor", "A filmmaker and editor with more than eleven years of experience across narrative, commercial, devotional and AI-native cinema.");
  return (
    <Container className="py-12 max-w-[900px]">
      <p className="text-[12.5px] font-semibold uppercase tracking-[0.14em]" style={{ color: "var(--sos-primary)" }}>Instructor</p>
      <h1 className="sos-display text-[36px] md:text-[46px] font-semibold tracking-[-0.02em]" style={{ color: "var(--sos-text-1)" }}>Taught by a working filmmaker</h1>
      <div className="mt-6 space-y-4 text-[16px]" style={{ color: "var(--sos-text-2)" }}>
        <p>The Academy is led by the founder of The Chanting Studio — a filmmaker and editor with more than eleven years of experience in narrative films, commercial productions, devotional films, music videos and, now, AI-generated cinema.</p>
        <p>The programs teach the same process the studio uses on real productions: story first, a clear visual language, consistent characters and worlds, disciplined generation, and an edit that makes it all a film.</p>
      </div>
      <div className="flex flex-wrap gap-3 mt-8">
        <ButtonLink href="https://www.thechantingstudio.in/" target="_blank" rel="noopener">The Chanting Studio ↗</ButtonLink>
        <ButtonLink href="https://www.instagram.com/notshaam/" target="_blank" rel="noopener noreferrer" tone="ghost">Instagram · @notshaam ↗</ButtonLink>
      </div>
      {/* Editable slot: approved portrait and selected work stills go here. */}
    </Container>
  );
};

export const MembershipPage: React.FC = () => {
  useSeo("Membership", "The Director's Room on Instagram and the planned Director's Vault website membership.");
  return (
    <Container className="py-12 max-w-[1000px]">
      <h1 className="sos-display text-[36px] md:text-[46px] font-semibold tracking-[-0.02em]" style={{ color: "var(--sos-text-1)" }}>Memberships</h1>
      <div className="grid md:grid-cols-2 gap-4 mt-8">
        <Card>
          <StatusChip tone="info">On Instagram</StatusChip>
          <h2 className="sos-display text-[22px] font-semibold mt-3" style={{ color: "var(--sos-text-1)" }}>The Director's Room</h2>
          <p className="text-[14.5px] mt-2" style={{ color: "var(--sos-text-2)" }}>Exclusive short-form lessons and behind-the-scenes, billed through Instagram subscriptions. It is separate from Academy programs and doesn't unlock them.</p>
          <div className="mt-5"><ButtonLink href="https://www.instagram.com/notshaam/" target="_blank" rel="noopener noreferrer" size="sm">Open @notshaam ↗</ButtonLink></div>
        </Card>
        <Card>
          <StatusChip tone="warn">Planned</StatusChip>
          <h2 className="sos-display text-[22px] font-semibold mt-3" style={{ color: "var(--sos-text-1)" }}>The Director's Vault</h2>
          <p className="text-[14.5px] mt-2" style={{ color: "var(--sos-text-2)" }}>A website membership with access to eligible Academy content while it's active. Courses you buy separately stay yours if you cancel.</p>
          <div className="mt-5"><ButtonLink href="/waitlist?interest=vault" size="sm" tone="primary">Notify me</ButtonLink></div>
        </Card>
      </div>
    </Container>
  );
};

export const PricingPage: React.FC = () => {
  useSeo("Pricing", "Proposed program prices. Final prices and access terms are confirmed when each program opens.");
  const { courses, loading, error } = useCourses();
  return (
    <Container className="py-12">
      <h1 className="sos-display text-[36px] md:text-[46px] font-semibold tracking-[-0.02em]" style={{ color: "var(--sos-text-1)" }}>Pricing</h1>
      <p className="text-[15.5px] mt-2 max-w-2xl" style={{ color: "var(--sos-text-2)" }}>One-time program purchases in INR. Prices below are proposed; the final price, taxes and access period are shown at checkout before you pay. Every program has a <Link to="/refunds" className="underline">7-day refund</Link> if you've watched under 20%.</p>
      {loading ? <Loading /> : error ? <ErrorState message={error} /> : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4 mt-8">
          {courses.map((c) => (
            <Card key={c.id} className="flex flex-col">
              <span className="sos-num text-[12px] font-semibold tracking-[0.12em]" style={{ color: "var(--sos-primary)" }}>PROGRAM {c.code}</span>
              <h2 className="text-[18px] font-semibold mt-1" style={{ color: "var(--sos-text-1)" }}>{c.title}</h2>
              <p className="sos-num text-[30px] font-semibold mt-3 sos-tabular" style={{ color: "var(--sos-text-1)" }}>{formatMoney(c.price_paise, c.currency)}</p>
              <p className="text-[12.5px]" style={{ color: "var(--sos-text-3)" }}>{c.sale_enabled ? "One-time" : "Proposed · not yet on sale"}</p>
              <p className="text-[13.5px] mt-3 flex-1" style={{ color: "var(--sos-text-2)" }}>{c.outcome}</p>
              <div className="mt-5 space-y-2">
                <EnrollButton c={c} size="sm" />
                <ButtonLink href={`/courses/${c.slug}`} size="sm" tone="ghost" className="w-full">Details</ButtonLink>
              </div>
            </Card>
          ))}
        </div>
      )}
    </Container>
  );
};

// ───────────────────────────────────────────── Waitlist
export const WaitlistPage: React.FC = () => {
  useSeo("Join the waitlist", "Hear first when each Chanting Academy program opens.");
  const [params] = useSearchParams();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [course, setCourse] = useState(params.get("program") || params.get("course") || "");
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");
  const { courses } = useCourses();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setState("error");
      setMsg("Enter a valid email address.");
      return;
    }
    setState("busy");
    try {
      await joinWaitlist({ email, name: name.trim() || undefined, course_slug: course || undefined, consent_marketing: consent, source: params.get("interest") || "waitlist_page" });
      track("waitlist_submit", { course: course || "any" });
      setState("done");
    } catch (err: any) {
      setState("error");
      setMsg(err.message);
    }
  };

  return (
    <Container className="py-12 max-w-[640px]">
      <h1 className="sos-display text-[36px] md:text-[44px] font-semibold tracking-[-0.02em]" style={{ color: "var(--sos-text-1)" }}>Join the waitlist</h1>
      <p className="text-[15.5px] mt-2" style={{ color: "var(--sos-text-2)" }}>We'll email you when a program opens, with its final price and access terms.</p>
      {!backendConfigured ? (
        <div className="mt-8"><Unavailable title="Sign-ups are offline in this preview" body="The Academy backend isn't connected in this environment." /></div>
      ) : state === "done" ? (
        <Card className="mt-8 text-center">
          <span className="w-12 h-12 rounded-full mx-auto flex items-center justify-center" style={{ background: "var(--sos-ok-bg)", color: "var(--sos-ok-text)" }}><Check className="w-6 h-6" /></span>
          <p className="text-[18px] font-semibold mt-3" style={{ color: "var(--sos-text-1)" }}>You're on the list.</p>
          <p className="text-[14px] mt-1" style={{ color: "var(--sos-text-2)" }}>We'll be in touch when it opens.</p>
        </Card>
      ) : (
        <form onSubmit={submit} className="sos-card p-6 mt-8 space-y-4" noValidate>
          <Field label="Email">{(id) => <Input id={id} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
          <Field label="Name (optional)">{(id) => <Input id={id} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />}</Field>
          <Field label="Interested in">
            {(id) => (
              <select id={id} value={course} onChange={(e) => setCourse(e.target.value)} className="w-full h-11 px-3 rounded-[14px] border text-[14px]" style={{ background: "var(--sos-surface-2)", borderColor: "var(--sos-border)", color: "var(--sos-text-1)" }}>
                <option value="">Any program</option>
                {courses.map((c) => <option key={c.slug} value={c.slug}>{c.title}</option>)}
              </select>
            )}
          </Field>
          <label className="flex items-start gap-2.5 text-[13.5px]" style={{ color: "var(--sos-text-2)" }}>
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 w-4 h-4 accent-[#5B3FE4]" />
            Also send me occasional Academy news (optional). Opening announcements for the program above are sent either way.
          </label>
          {state === "error" && <p role="alert" className="text-[13px]" style={{ color: "var(--sos-danger-text)" }}>{msg}</p>}
          <Button type="submit" tone="primary" size="lg" busy={state === "busy"} className="w-full">Join the waitlist</Button>
          <p className="text-[12px]" style={{ color: "var(--sos-text-3)" }}>See our <Link to="/privacy" className="underline">privacy notice</Link>.</p>
        </form>
      )}
    </Container>
  );
};

export const VerifyPage: React.FC = () => {
  useSeo("Verify a certificate");
  const [code, setCode] = useState("");
  const [res, setRes] = useState<null | { holder_name: string; course_title: string; issued_at: string; valid: boolean } | "none">(null);
  const [busy, setBusy] = useState(false);
  const check = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !code.trim()) return;
    setBusy(true);
    const { data } = await supabase.rpc("verify_certificate", { p_code: code.trim() });
    setRes((data as any[])?.[0] || "none");
    setBusy(false);
  };
  return (
    <Container className="py-12 max-w-[560px]">
      <h1 className="sos-display text-[34px] font-semibold" style={{ color: "var(--sos-text-1)" }}>Verify a certificate</h1>
      <p className="text-[15px] mt-2" style={{ color: "var(--sos-text-2)" }}>Academy-issued course completion certificates carry a 12-character code.</p>
      <form onSubmit={check} className="sos-card p-6 mt-6 space-y-4">
        <Field label="Certificate code">{(id) => <Input id={id} value={code} onChange={(e) => setCode(e.target.value)} maxLength={20} className="uppercase sos-tabular" />}</Field>
        <Button type="submit" tone="primary" busy={busy} disabled={!backendConfigured}>Verify</Button>
      </form>
      {res === "none" && <p className="mt-4 text-[14px]" style={{ color: "var(--sos-danger-text)" }} role="status">No certificate matches that code.</p>}
      {res && res !== "none" && (
        <Card className="mt-4">
          <StatusChip tone={res.valid ? "ok" : "danger"}>{res.valid ? "Valid" : "Revoked"}</StatusChip>
          <p className="text-[17px] font-semibold mt-2" style={{ color: "var(--sos-text-1)" }}>{res.holder_name}</p>
          <p className="text-[14px]" style={{ color: "var(--sos-text-2)" }}>{res.course_title} · issued {new Date(res.issued_at).toLocaleDateString()}</p>
          <p className="text-[12px] mt-2" style={{ color: "var(--sos-text-3)" }}>An Academy-issued course completion certificate. Not an external accreditation.</p>
        </Card>
      )}
    </Container>
  );
};

declare global { interface Window { Razorpay?: any } }
const loadRzp = () => new Promise<boolean>((ok) => {
  if (window.Razorpay) return ok(true);
  const sc = document.createElement("script");
  sc.src = "https://checkout.razorpay.com/v1/checkout.js";
  sc.onload = () => ok(true);
  sc.onerror = () => ok(false);
  document.head.appendChild(sc);
});

export const CheckoutPage: React.FC = () => {
  useSeo("Checkout", undefined, true);
  const [sp] = useSearchParams();
  const slug = sp.get("course") || "";
  const { user } = useAuth();
  const [course, setCourse] = useState<CourseWithCurriculum | null | undefined>(undefined);
  const [coupon, setCoupon] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!slug) return setCourse(null);
    getCourse(slug).then((r) => setCourse(r?.course || null)).catch(() => setCourse(null));
  }, [slug]);

  const pay = async () => {
    setBusy(true);
    setMsg("");
    const o: any = await academyApi("/api/checkout/create-order", { courseSlug: slug, couponCode: coupon.trim() || undefined });
    if (!o.ok) { setBusy(false); return setMsg(o.message || "Couldn't start checkout."); }
    if (!(await loadRzp())) { setBusy(false); return setMsg("Couldn't load the payment window. Check your connection or disable blockers."); }
    const rzp = new window.Razorpay({
      key: o.keyId, order_id: o.providerOrderId, amount: o.amount, currency: o.currency,
      name: "The Chanting Academy", description: o.title, prefill: { email: o.email }, theme: { color: "#5B3FE4" },
      handler: async (r: any) => {
        setMsg("Confirming your payment…");
        const v: any = await academyApi("/api/checkout/verify", r);
        setBusy(false);
        if (v.ok) { setDone(true); } else setMsg(v.message || "We're confirming your payment. Check My learning in a minute.");
      },
      modal: { ondismiss: () => setBusy(false) },
    });
    rzp.on("payment.failed", (e: any) => { setBusy(false); setMsg(e?.error?.description || "Payment failed. You weren't charged — try again."); });
    rzp.open();
  };

  return (
    <Container className="py-12 max-w-[640px]">
      <h1 className="sos-display text-[34px] font-semibold" style={{ color: "var(--sos-text-1)" }}>Checkout</h1>
      <div className="mt-6">
        {course === undefined ? <Loading /> : !course ? <EmptyState title="Choose a program first" body="Pick a program to enrol in." action={<ButtonLink href="/courses">See programs</ButtonLink>} /> : done ? (
          <Card className="space-y-3">
            <StatusChip tone="ok" icon={<Check className="w-3.5 h-3.5" />}>Payment confirmed</StatusChip>
            <p className="text-[18px] font-semibold" style={{ color: "var(--sos-text-1)" }}>You're enrolled in {course.title}.</p>
            <ButtonLink href="/learn" tone="primary">Go to My learning</ButtonLink>
          </Card>
        ) : (
          <Card className="space-y-4">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-[18px] font-semibold" style={{ color: "var(--sos-text-1)" }}>{course.title}</p>
              <p className="sos-num text-[22px] font-semibold sos-tabular" style={{ color: "var(--sos-text-1)" }}>{course.price_paise != null ? formatMoney(course.price_paise, course.currency) : "—"}</p>
            </div>
            {!course.purchasable ? (
              <>
                <p className="text-[14px]" style={{ color: "var(--sos-text-2)" }}>{course.title} isn't open for enrolment yet. Join the waitlist and we'll tell you when it opens.</p>
                <ButtonLink href={`/waitlist?program=${course.slug}`} tone="primary" className="w-full">Join the waitlist</ButtonLink>
              </>
            ) : !user ? (
              <ButtonLink href={`/login?next=${encodeURIComponent(`/checkout?course=${slug}`)}`} tone="primary" className="w-full">Sign in to enrol</ButtonLink>
            ) : (
              <>
                <Field label="Coupon code (optional)">{(id) => <Input id={id} value={coupon} onChange={(e) => setCoupon(e.target.value.toUpperCase())} maxLength={40} />}</Field>
                <Button tone="primary" size="lg" className="w-full" busy={busy} disabled={busy} onClick={pay}>Pay securely with Razorpay</Button>
              </>
            )}
            {msg && <p role="status" className="text-[14px]" style={{ color: "var(--sos-text-2)" }}>{msg}</p>}
            <p className="text-[12.5px]" style={{ color: "var(--sos-text-3)" }}>Final amount is confirmed in the Razorpay window. Access starts the moment payment is confirmed. <Link to="/terms" className="underline">Terms</Link> · <Link to="/refunds" className="underline">7-day refund if under 20% watched</Link> · <Link to="/delivery" className="underline">Delivery</Link></p>
          </Card>
        )}
      </div>
    </Container>
  );
};

export const NotFoundPage: React.FC = () => {
  useSeo("Not found", undefined, true);
  return <Container className="py-20"><EmptyState title="That page doesn't exist" body="Check the address, or start from the programs." action={<ButtonLink href="/courses">See programs</ButtonLink>} /></Container>;
};
