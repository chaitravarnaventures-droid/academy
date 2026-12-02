/**
 * Legal & policy pages: Terms of Use, Privacy Policy, Refund & Cancellation, Delivery, Contact.
 * Business details (legal name, address, phone, GSTIN, grievance officer, jurisdiction) come from
 * system_settings.business, editable in Admin → Settings, so nothing here needs a code change.
 * Drafted for review — have them checked by a qualified professional before relying on them.
 */
import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { FileText, Mail, MapPin, Phone, ShieldCheck } from "lucide-react";
import { Container, useSeo } from "./PublicLayout";
import { Card } from "../../design-system/ui";
import { supabase } from "../../lib/supabase";

export interface Business {
  legal_name: string;
  brand: string;
  support_email: string;
  phone: string;
  address: string;
  gstin: string;
  grievance_officer: string;
  jurisdiction: string;
  policies_effective: string;
}
export const BUSINESS_DEFAULTS: Business = {
  legal_name: "Chaitravarna Ventures Private Limited",
  brand: "The Chanting Academy",
  support_email: "studio@thechantingstudio.in",
  phone: "",
  address: "",
  gstin: "",
  grievance_officer: "",
  jurisdiction: "New Delhi, India",
  policies_effective: "2026-12-03",
};

let cache: Business | null = null;
export function useBusiness(): Business {
  const [b, setB] = useState<Business>(cache || BUSINESS_DEFAULTS);
  useEffect(() => {
    if (cache || !supabase) return;
    supabase.from("system_settings").select("value").eq("key", "business").maybeSingle().then(({ data }) => {
      if (data?.value) {
        cache = { ...BUSINESS_DEFAULTS, ...(data.value as Partial<Business>) };
        setB(cache);
      }
    });
  }, []);
  return b;
}

const fmtDate = (d: string) => {
  try {
    return new Date(`${d}T12:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  } catch {
    return d;
  }
};

// ───────────────────────────────────────────── layout pieces
const POLICIES = [
  { to: "/terms", label: "Terms of Use" },
  { to: "/privacy", label: "Privacy Policy" },
  { to: "/refunds", label: "Refund & Cancellation" },
  { to: "/delivery", label: "Delivery Policy" },
  { to: "/contact", label: "Contact" },
];

const LegalShell: React.FC<{ title: string; intro: React.ReactNode; children: React.ReactNode; toc: [string, string][] }> = ({ title, intro, children, toc }) => {
  const b = useBusiness();
  const { pathname } = useLocation();
  return (
    <Container className="py-12">
      <div className="grid lg:grid-cols-[240px_1fr] gap-10 items-start">
        <aside className="lg:sticky lg:top-24 space-y-5 order-2 lg:order-1">
          <nav aria-label="Policies" className="sos-card p-3 space-y-0.5">
            {POLICIES.map((p) => (
              <Link key={p.to} to={p.to} aria-current={pathname === p.to ? "page" : undefined} className="flex items-center gap-2 h-10 px-3 rounded-full text-[14px] font-medium transition-colors" style={{ background: pathname === p.to ? "var(--sos-ink)" : undefined, color: pathname === p.to ? "var(--sos-ink-text)" : "var(--sos-text-2)" }}>
                <FileText className="w-4 h-4" /> {p.label}
              </Link>
            ))}
          </nav>
          {toc.length > 0 && (
            <nav aria-label="On this page" className="hidden lg:block px-3 space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em]" style={{ color: "var(--sos-text-3)" }}>On this page</p>
              {toc.map(([id, label]) => <a key={id} href={`#${id}`} className="block text-[13px] hover:underline" style={{ color: "var(--sos-text-2)" }}>{label}</a>)}
            </nav>
          )}
        </aside>
        <article className="order-1 lg:order-2 min-w-0 max-w-[820px]">
          <p className="text-[12.5px] font-semibold uppercase tracking-[0.14em]" style={{ color: "var(--sos-primary)" }}>Policies</p>
          <h1 className="sos-display text-[34px] md:text-[44px] font-semibold tracking-[-0.02em]" style={{ color: "var(--sos-text-1)" }}>{title}</h1>
          <p className="text-[13.5px] mt-2" style={{ color: "var(--sos-text-3)" }}>Effective {fmtDate(b.policies_effective)} · {b.brand}, operated by {b.legal_name}</p>
          <div className="text-[16px] mt-6" style={{ color: "var(--sos-text-2)" }}>{intro}</div>
          <div className="legal-body mt-8 space-y-9">{children}</div>
        </article>
      </div>
    </Container>
  );
};

const S: React.FC<{ id: string; title: string; children: React.ReactNode }> = ({ id, title, children }) => (
  <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-24">
    <h2 id={`${id}-h`} className="sos-display text-[21px] md:text-[23px] font-semibold mb-3" style={{ color: "var(--sos-text-1)" }}>{title}</h2>
    <div className="space-y-3 text-[15.5px] leading-[1.7]" style={{ color: "var(--sos-text-2)" }}>{children}</div>
  </section>
);
const UL: React.FC<{ items: React.ReactNode[] }> = ({ items }) => (
  <ul className="list-disc pl-5 space-y-1.5 marker:text-[var(--sos-primary)]">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
);
const B: React.FC<{ children: React.ReactNode }> = ({ children }) => <strong style={{ color: "var(--sos-text-1)" }}>{children}</strong>;
const Email: React.FC = () => {
  const b = useBusiness();
  return <a className="underline" style={{ color: "var(--sos-primary)" }} href={`mailto:${b.support_email}`}>{b.support_email}</a>;
};
const Address: React.FC = () => {
  const b = useBusiness();
  return <>{b.address || "the registered office address shown on our Contact page"}</>;
};

// ───────────────────────────────────────────── Terms of Use
export const TermsPage: React.FC = () => {
  useSeo("Terms of Use", "The terms that govern your use of The Chanting Academy, its programs, memberships and content.");
  const b = useBusiness();
  const toc: [string, string][] = [
    ["about", "About these terms"], ["eligibility", "Eligibility & accounts"], ["programs", "Programs & content"], ["licence", "Your licence"],
    ["conduct", "Acceptable use"], ["protection", "Content protection"], ["payments", "Prices, payments & taxes"], ["access", "Access periods"],
    ["memberships", "Memberships"], ["instagram", "Instagram subscriptions"], ["student-work", "Your work"], ["certificates", "Certificates"],
    ["opportunities", "Studio opportunities"], ["ip", "Our intellectual property"], ["third-party", "Third-party tools"], ["disclaimers", "Disclaimers"],
    ["liability", "Limitation of liability"], ["indemnity", "Indemnity"], ["termination", "Suspension & termination"], ["changes", "Changes"],
    ["law", "Governing law & disputes"], ["contact", "Contact"],
  ];
  return (
    <LegalShell title="Terms of Use" toc={toc} intro={<p>These Terms of Use are a binding agreement between you and {b.legal_name} (“<B>we</B>”, “<B>us</B>”, “<B>the Academy</B>”), which operates {b.brand} at academy.thechantingstudio.in. By creating an account, enrolling in a program, joining the waitlist or otherwise using the Academy, you agree to these Terms, our <Link to="/privacy" className="underline">Privacy Policy</Link> and our <Link to="/refunds" className="underline">Refund &amp; Cancellation Policy</Link>. If you do not agree, please do not use the Academy.</p>}>
      <S id="about" title="1. About these terms">
        <p>{b.brand} is the education vertical of The Chanting Studio. It provides online filmmaking programs, lessons, exercises, assignments, a student workspace (the “<B>Learning OS</B>”) and related services (together, the “<B>Services</B>”).</p>
        <p>These Terms are published in accordance with the Information Technology Act, 2000 and the rules made under it. They are an electronic record and do not require a physical or digital signature.</p>
      </S>
      <S id="eligibility" title="2. Eligibility and your account">
        <UL items={[
          <>You must be at least <B>18 years old</B>, or have the consent and supervision of a parent or legal guardian who agrees to these Terms on your behalf.</>,
          <>You must give accurate information when you register and keep it up to date. One account is for one person; accounts may not be shared, sold or transferred.</>,
          <>You are responsible for keeping your password confidential and for all activity under your account. Tell us immediately at <Email /> if you suspect unauthorised use.</>,
          <>We may refuse registration, or close duplicate or fraudulent accounts.</>,
        ]} />
      </S>
      <S id="programs" title="3. Programs and content">
        <p>Each program page describes what it includes: modules, lessons, planned duration, exercises, assignments, required tools and the access period. Programs are delivered online through the Learning OS; nothing is shipped physically.</p>
        <UL items={[
          <>Programs may be released in stages. Lessons marked “In production” or “Coming soon” are not yet available.</>,
          <>We continuously improve our programs and may update, reorder, re-record or replace lessons. We will not materially reduce the core content of a program you have paid for during your access period.</>,
          <>Durations, lesson counts and outcomes are good-faith estimates. Your results depend on your own effort, practice and tools.</>,
        ]} />
      </S>
      <S id="licence" title="4. Your licence to use the content">
        <p>When you enroll, we grant you a <B>personal, limited, non-exclusive, non-transferable, revocable licence</B> to stream and view the program content for your own non-commercial learning during your access period.</p>
        <p>You may not, and may not help anyone else to:</p>
        <UL items={[
          "download, record, screen-capture, rip, copy, reproduce or redistribute any video, audio, text, template or other material;",
          "share your login, stream for others, or let anyone else use your account;",
          "resell, sublicense, rent, publish, broadcast or upload any content, in whole or part, to any website, group, drive, channel or platform;",
          "use the content to create a competing course, product or training service;",
          "remove or obscure watermarks, copyright notices or other identifiers;",
          "use the content to train, fine-tune or evaluate any machine-learning or AI model.",
        ]} />
        <p>Exercises and templates may be used in your own creative work as described in each lesson, but may not be redistributed as stand-alone materials.</p>
      </S>
      <S id="conduct" title="5. Acceptable use">
        <p>You agree not to:</p>
        <UL items={[
          "break any applicable law, or infringe anyone's intellectual property, privacy or publicity rights;",
          "upload unlawful, defamatory, obscene, hateful or harassing material, or material that sexualises minors;",
          "submit work that uses another person's likeness, voice or copyrighted material without the rights to do so;",
          "attempt to bypass access controls, DRM, device limits or payment, probe for vulnerabilities, or disrupt the Services;",
          "use bots, scrapers or automated means to access the Services;",
          "harass other students, instructors or staff.",
        ]} />
      </S>
      <S id="protection" title="6. Content protection, devices and watermarks">
        <UL items={[
          <>Lesson videos are streamed with digital rights management (DRM) and a <B>personal watermark</B> that may include a short account identifier, a partially masked email address and the time of viewing.</>,
          <>An account may register up to <B>2 playback devices</B> and play <B>one stream at a time</B>. You can remove devices yourself in the Learning OS.</>,
          <>We monitor for signs of account sharing or redistribution (for example, unusual device turnover). We review such signals before acting and you can contact us if you think a limit was applied in error.</>,
          <>Leaked or redistributed content may be traced through its watermark. We may suspend the account involved and pursue our legal remedies.</>,
        ]} />
      </S>
      <S id="payments" title="7. Prices, payments and taxes">
        <UL items={[
          <>Prices are shown in Indian Rupees (INR) unless stated otherwise. The final amount, including any applicable taxes such as GST, is shown at checkout before you pay.</>,
          <>Payments are processed by our payment partner, Razorpay. We do not see or store your full card, UPI or bank credentials.</>,
          <>Access is granted only after the payment is confirmed by the payment partner. A payment that fails, is reversed or is charged back may lead to access being removed.</>,
          <>Coupons and discounts are subject to their stated conditions, cannot be combined unless stated, and have no cash value.</>,
          <>We may change prices for future purchases. Changes do not affect purchases already completed.</>,
          <>Invoices are issued electronically and are available in your Billing page or on request.</>,
        ]} />
      </S>
      <S id="access" title="8. Access periods">
        <p>Each program states its access period at checkout — either a fixed number of days from purchase or lifetime access. “<B>Lifetime</B>” means for as long as the Academy offers the program; if we ever discontinue a program you paid for with lifetime access, we will give at least 90 days' notice and a way to finish it, or a replacement program of similar value.</p>
        <p>Access ends at the end of the stated period, on a successful refund, or if your account is terminated under section 19.</p>
      </S>
      <S id="memberships" title="9. Memberships">
        <p>Where we offer a website membership (for example, The Director's Vault), it gives access to eligible content while it is active. Memberships renew automatically at the end of each billing period until cancelled. You can cancel at any time; cancellation takes effect at the end of the current paid period. Programs you purchase separately stay yours even if a membership ends. See the <Link to="/refunds" className="underline">Refund &amp; Cancellation Policy</Link>.</p>
      </S>
      <S id="instagram" title="10. Instagram subscriptions and the Director's Room">
        <UL items={[
          <>Subscriptions to our Instagram account (@notshaam) are sold, billed and managed by Instagram/Meta under Meta's terms, not by us. We cannot process refunds or cancellations for them.</>,
          <>If you are an active Instagram subscriber, you may add your Instagram username to your Academy profile. We verify it manually against our subscriber list; when verified, the Director's Room in the Learning OS is unlocked for 30 days at a time and re-checked periodically.</>,
          <>Director's Room access is a courtesy linked to your Instagram subscription. It does not include Academy programs, and it ends if your Instagram subscription ends or cannot be verified.</>,
          <>We never ask for your Instagram password and never log in to your account.</>,
        ]} />
      </S>
      <S id="student-work" title="11. Your work and submissions">
        <p>You keep ownership of the films, images, scripts and other work you create and submit (“<B>Student Work</B>”). By submitting it, you grant us a non-exclusive, royalty-free licence to store, review, give feedback on and display it to you and our instructors for the purpose of teaching you.</p>
        <p>We will not publish your Student Work publicly (for example, in a showcase or on social media) without asking for your separate permission. You confirm that you have the rights to everything in your Student Work, including any third-party material, likenesses, voices and music.</p>
      </S>
      <S id="certificates" title="12. Certificates">
        <p>Students who complete every lesson and the required final project of a program receive an <B>Academy-issued course completion certificate</B>. It is not a degree, diploma or external accreditation. Certificates can be verified at academy.thechantingstudio.in/verify and may be revoked if obtained through fraud or misuse.</p>
      </S>
      <S id="opportunities" title="13. Studio opportunities">
        <p>The Chanting Studio may, at its sole discretion, invite students whose work stands out to collaborate on productions. This is an opportunity, not a promise: enrolling does not guarantee employment, work, income, clients or any particular result.</p>
      </S>
      <S id="ip" title="14. Our intellectual property">
        <p>All program content, videos, text, graphics, software, designs, trademarks and logos of the Academy and The Chanting Studio are owned by us or our licensors and protected by intellectual property laws. Except for the licence in section 4, no rights are granted to you.</p>
      </S>
      <S id="third-party" title="15. Third-party tools and services">
        <p>Our lessons refer to third-party AI and creative tools. We are not affiliated with them unless stated, do not control their availability, pricing or terms, and are not responsible for them. You are responsible for your own accounts and subscriptions with those tools and for complying with their terms, including their rules on generated content.</p>
      </S>
      <S id="disclaimers" title="16. Disclaimers">
        <p>The Services are provided on an “as is” and “as available” basis. To the extent permitted by law, we make no warranties that the Services will be uninterrupted, error-free or meet every expectation, or that any particular outcome will be achieved. Educational content reflects the instructor's professional experience and opinion and is not legal, financial or other professional advice.</p>
      </S>
      <S id="liability" title="17. Limitation of liability">
        <p>To the maximum extent permitted by law, we are not liable for indirect, incidental, special, consequential or punitive damages, or for loss of profits, data, goodwill or opportunity. Our total liability for any claim relating to the Services is limited to the amount you paid us for the program or membership giving rise to the claim in the 12 months before the claim. Nothing in these Terms limits liability that cannot be limited under applicable law, including your rights under the Consumer Protection Act, 2019.</p>
      </S>
      <S id="indemnity" title="18. Indemnity">
        <p>You agree to indemnify us against claims, losses and costs (including reasonable legal fees) arising from your breach of these Terms, your Student Work, or your misuse of the Services.</p>
      </S>
      <S id="termination" title="19. Suspension and termination">
        <p>You may stop using the Services and request deletion of your account at any time from your Account page. We may suspend or terminate your access, with notice where reasonable, if you breach these Terms (in particular sections 4–6), if required by law, or to protect students, the Academy or our content. If we terminate without cause, we will refund the unused portion of any fixed-period purchase on a pro-rata basis. No refund is due where access is terminated for breach.</p>
      </S>
      <S id="changes" title="20. Changes to these terms">
        <p>We may update these Terms from time to time. We will post the new version here with a new effective date and, for material changes, notify you by email or in the Learning OS. Continuing to use the Services after the change takes effect means you accept the updated Terms. Changes do not apply retrospectively to purchases already made.</p>
      </S>
      <S id="law" title="21. Governing law and disputes">
        <p>These Terms are governed by the laws of India. Before starting any formal proceeding, please contact us at <Email /> so we can try to resolve the issue; we aim to respond within 7 days. Subject to your statutory rights as a consumer, the courts at {b.jurisdiction} have exclusive jurisdiction.</p>
      </S>
      <S id="contact" title="22. Contact">
        <p>{b.legal_name}{b.address ? `, ${b.address}` : ""}. Email: <Email />{b.phone ? <> · Phone: {b.phone}</> : null}. See also our <Link to="/contact" className="underline">Contact page</Link>.</p>
      </S>
    </LegalShell>
  );
};

// ───────────────────────────────────────────── Privacy Policy
export const PrivacyPage: React.FC = () => {
  useSeo("Privacy Policy", "How The Chanting Academy collects, uses, stores and protects your personal data.");
  const b = useBusiness();
  const toc: [string, string][] = [
    ["scope", "Scope"], ["collect", "What we collect"], ["use", "How we use it"], ["basis", "Consent & lawful use"], ["sharing", "Who we share it with"],
    ["transfers", "Where it's stored"], ["retention", "How long we keep it"], ["security", "Security"], ["rights", "Your rights"], ["cookies", "Cookies & analytics"],
    ["children", "Children"], ["marketing", "Marketing"], ["changes", "Changes"], ["grievance", "Grievance officer"],
  ];
  return (
    <LegalShell title="Privacy Policy" toc={toc} intro={<p>This Privacy Policy explains how {b.legal_name} (“<B>we</B>”), which operates {b.brand}, collects and uses your personal data when you use academy.thechantingstudio.in and the Learning OS. We follow the Digital Personal Data Protection Act, 2023 (“DPDP Act”), the Information Technology Act, 2000 and the related rules. We act as the <B>data fiduciary</B> for the data described here.</p>}>
      <S id="scope" title="1. Scope">
        <p>This policy covers the public website, the waitlist, your account, the Learning OS, the Director's Room, payments and support. It does not cover third-party sites we link to, including Instagram, which have their own policies.</p>
      </S>
      <S id="collect" title="2. What we collect">
        <UL items={[
          <><B>Account data:</B> email address, display name, password (stored only as a secure hash by our authentication provider), and your appearance and email preferences.</>,
          <><B>Waitlist data:</B> email, optional name, the program you're interested in, how you found us (campaign tags such as utm_source) and your marketing choice.</>,
          <><B>Learning data:</B> programs and access you hold, lesson progress and observed watch time, completion, assignments and submissions, feedback, certificates and notifications.</>,
          <><B>Director's Notebook:</B> notes you write. These are private to you — Academy staff cannot read them.</>,
          <><B>Instagram username</B> (optional): only if you add it, to verify your subscription manually. We never ask for your Instagram password.</>,
          <><B>Device & playback data:</B> a random device identifier we generate and store as a one-way hash, a device label (e.g. “Chrome on Mac”), playback session times — used for the 2-device / 1-stream limits and to protect content.</>,
          <><B>Payment data:</B> order details, amounts, status and payment-partner references. Card, UPI and bank details are handled by Razorpay; we never receive full card numbers or credentials.</>,
          <><B>Usage data:</B> pages viewed and learning events tied to a random identifier, plus standard technical logs (IP address, browser, time) kept by our hosting provider for security.</>,
          <><B>Communications:</B> messages you send us for support.</>,
        ]} />
      </S>
      <S id="use" title="3. How we use your data">
        <UL items={[
          "to create and secure your account and sign you in;",
          "to deliver programs, track your progress, review assignments and issue certificates;",
          "to process payments, issue invoices, handle refunds and meet tax and accounting obligations;",
          "to enforce device and streaming limits, apply personal watermarks and prevent piracy and fraud;",
          "to verify Instagram subscriptions for the Director's Room, when you ask us to;",
          "to send service messages (e.g. enrolment confirmations, receipts, security alerts, program-opening notices you signed up for);",
          "to send optional news, only if you opted in;",
          "to understand how the Academy is used and improve it, using aggregated statistics;",
          "to comply with law and respond to lawful requests.",
        ]} />
        <p>We do <B>not</B> sell your personal data, and we do not use your notes, submissions or personal data to train AI models.</p>
      </S>
      <S id="basis" title="4. Consent and lawful use">
        <p>We process your data on the basis of your consent (for example, when you register, join the waitlist or opt in to news) and for the legitimate uses permitted by the DPDP Act, such as performing the service you asked for, meeting legal obligations and preventing fraud. You can withdraw consent at any time (see section 9); this doesn't affect processing already done, but we may be unable to continue providing some Services.</p>
      </S>
      <S id="sharing" title="5. Who we share your data with">
        <p>We share data only with service providers (“data processors”) who process it on our instructions and under contract:</p>
        <UL items={[
          <><B>Supabase</B> — database and authentication.</>,
          <><B>Vercel</B> — website hosting and server functions.</>,
          <><B>Razorpay</B> — payment processing.</>,
          <><B>VdoCipher</B> — encrypted video streaming and watermarking (receives a short account identifier and masked email for the watermark).</>,
          <><B>Google Fonts</B> — font delivery (receives your IP address when fonts load).</>,
          <><B>Email provider</B> — to deliver account and service emails.</>,
        ]} />
        <p>We may also disclose data where required by law, to enforce our Terms, to protect rights and safety, or as part of a business reorganisation, in which case this policy continues to apply.</p>
      </S>
      <S id="transfers" title="6. Where your data is stored">
        <p>Our providers may store and process data on servers outside India (for example, in Australia, Singapore, the United States or the European Union). We transfer data only as permitted by the DPDP Act and to providers bound to protect it.</p>
      </S>
      <S id="retention" title="7. How long we keep it">
        <UL items={[
          "Account, learning and notebook data: while your account is active, and deleted within 90 days of an approved deletion request.",
          "Orders, invoices and payment records: for 8 years, as required by Indian tax and accounting law.",
          "Certificate records: as long as needed to verify them, unless you ask us to remove one.",
          "Waitlist entries: until the program opens and for 12 months after, or until you ask us to remove them.",
          "Security and audit logs: up to 12 months.",
        ]} />
      </S>
      <S id="security" title="8. Security">
        <p>We use encryption in transit (HTTPS), row-level access controls so each student can only reach their own records, private storage for submissions, DRM for video, role-based staff access with audit logging, and least-privilege server credentials. No system is perfectly secure; if a personal data breach affects you, we will notify you and the Data Protection Board of India as required by law.</p>
      </S>
      <S id="rights" title="9. Your rights">
        <p>Under the DPDP Act you have the right to:</p>
        <UL items={[
          "access a summary of your personal data and how it's processed;",
          "correct, complete or update inaccurate data (most of it directly in your Account page);",
          "erase your data — use “Request deletion” in Account, or email us (we'll keep only what the law requires);",
          "withdraw consent, including for marketing emails (use the unsubscribe link or your Account settings);",
          "nominate another person to exercise your rights in case of death or incapacity;",
          "raise a grievance with our Grievance Officer (section 14), and then with the Data Protection Board of India.",
        ]} />
        <p>We respond to requests within 30 days. We may need to verify your identity first.</p>
      </S>
      <S id="cookies" title="10. Cookies, local storage and analytics">
        <p>We don't use advertising cookies. We use your browser's local storage for essentials: keeping you signed in, your theme and Aura preference, a random device key for playback limits, and an anonymous analytics identifier. Our first-party analytics record which pages and lessons are used, not the contents of your notes or submissions. We honour Global Privacy Control and Do Not Track signals by not recording analytics events.</p>
        <p>If you arrive from our Instagram campaigns, we may record campaign tags (such as utm_source) with your waitlist sign-up to understand which campaigns work.</p>
      </S>
      <S id="children" title="11. Children">
        <p>The Academy is meant for adults. We do not knowingly process personal data of anyone under 18 without verifiable consent from a parent or guardian, and we do not track or target advertising at children. If you believe a child has registered without consent, contact us and we will delete the data.</p>
      </S>
      <S id="marketing" title="12. Marketing">
        <p>We send optional news only if you opt in, and only about the Academy and The Chanting Studio. Notices for a program you joined the waitlist for are sent as a service message. You can opt out at any time from your Account page or the unsubscribe link in any email.</p>
      </S>
      <S id="changes" title="13. Changes to this policy">
        <p>We will post any updates here with a new effective date and notify you of material changes by email or in the Learning OS.</p>
      </S>
      <S id="grievance" title="14. Grievance Officer and contact">
        <p>For privacy questions, requests or complaints, contact our Grievance Officer{b.grievance_officer ? <>: <B>{b.grievance_officer}</B></> : null}, {b.legal_name}{b.address ? `, ${b.address}` : ""}, at <Email />. We acknowledge grievances within 48 hours and resolve them within 30 days.</p>
      </S>
    </LegalShell>
  );
};

// ───────────────────────────────────────────── Refund & Cancellation
export const RefundsPage: React.FC = () => {
  useSeo("Refund & Cancellation Policy", "7-day refunds on Academy programs if you've watched under 20%. How to cancel and how refunds are paid.");
  const b = useBusiness();
  const toc: [string, string][] = [
    ["summary", "Summary"], ["programs", "Program refunds"], ["how", "How to request"], ["timeline", "Processing time"], ["not-eligible", "Not eligible"],
    ["memberships", "Memberships"], ["instagram", "Instagram subscriptions"], ["our-side", "Cancellations by us"], ["errors", "Failed & duplicate payments"],
    ["chargebacks", "Chargebacks"], ["access", "Access after refund"], ["contact", "Contact"],
  ];
  return (
    <LegalShell title="Refund & Cancellation Policy" toc={toc} intro={<p>We want you to enrol with confidence. This policy explains when you can get a refund for an Academy program or membership, how to ask for one and how long it takes. It forms part of our <Link to="/terms" className="underline">Terms of Use</Link>.</p>}>
      <S id="summary" title="1. Summary">
        <Card className="space-y-2">
          <p className="flex gap-2"><ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" style={{ color: "var(--sos-green)" }} /><span><B>7-day refund on programs:</B> full refund if you ask within <B>7 days of purchase</B> and have watched <B>less than 20%</B> of the program.</span></p>
          <p className="flex gap-2"><ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" style={{ color: "var(--sos-green)" }} /><span><B>Memberships:</B> cancel any time; access continues to the end of the paid period. No partial refunds.</span></p>
          <p className="flex gap-2"><ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" style={{ color: "var(--sos-green)" }} /><span><B>Refunds go back to your original payment method</B> within 5–7 business days of approval.</span></p>
        </Card>
      </S>
      <S id="programs" title="2. Program refunds (7 days, under 20% watched)">
        <p>You're eligible for a <B>full refund</B> of a program purchase when <B>both</B> of these are true:</p>
        <UL items={[
          <>your request reaches us within <B>7 calendar days</B> of the purchase date shown on your invoice; and</>,
          <>you have watched <B>less than 20%</B> of the program's total published video duration, as recorded by our player (observed watch time, not skipping).</>,
        ]} />
        <p>Downloadable resources, if any, count as used once downloaded. If a program is released in stages, the 20% is measured against the video published at the time of your request.</p>
      </S>
      <S id="how" title="3. How to request a refund">
        <UL items={[
          <>Email <Email /> from your account email with the subject “<B>Refund request</B>”, your order or invoice number, and (optionally) the reason — it helps us improve.</>,
          "We confirm eligibility from your purchase date and watch record and reply within 2 business days.",
          "Once approved, we start the refund through our payment partner and email you the refund reference.",
        ]} />
      </S>
      <S id="timeline" title="4. Processing time">
        <p>Approved refunds are initiated within <B>2 business days</B> and usually reach your account <B>5–7 business days</B> after that, depending on your bank or payment method (UPI and wallets are often faster; some cards take up to 10 business days). Refunds are made only to the original payment method. Any taxes collected are refunded with the amount, as applicable.</p>
      </S>
      <S id="not-eligible" title="5. When refunds aren't available">
        <UL items={[
          "requests made after 7 days from purchase;",
          "where you have watched 20% or more of the program;",
          "where a certificate has been issued for the program;",
          "purchases made with a 100% discount, scholarship or complimentary access;",
          "where access was suspended or terminated for breach of our Terms (for example, account sharing or redistributing content);",
          "a second refund request for the same program after re-purchasing it.",
        ]} />
        <p>Nothing in this policy limits any refund you are entitled to under the Consumer Protection Act, 2019 — for example, if the program was materially not as described.</p>
      </S>
      <S id="memberships" title="6. Memberships (e.g. The Director's Vault)">
        <UL items={[
          "You can cancel a membership any time from your Billing page or by emailing us. Cancellation stops the next renewal; you keep access until the end of the period you've paid for.",
          "We don't give partial refunds for unused time in a billing period.",
          <>If you're charged for a renewal you didn't intend, contact us within <B>48 hours</B> of the charge and, if you haven't used the membership since, we'll refund that renewal.</>,
          "Annual memberships can be refunded in full within 7 days of the first purchase if you've watched under 20% of the included content.",
          "Programs bought separately are not affected by cancelling a membership.",
        ]} />
      </S>
      <S id="instagram" title="7. Instagram subscriptions">
        <p>Subscriptions to @notshaam on Instagram are purchased, billed and refunded by Instagram/Meta (or Apple/Google if bought in their app stores). We can't cancel or refund them. Please use Instagram's subscription settings or Meta's support. Director's Room access in the Learning OS ends when your Instagram subscription can no longer be verified.</p>
      </S>
      <S id="our-side" title="8. If we cancel or change a program">
        <p>If we cancel a program before it is delivered, or materially reduce its content during your access period, you can choose a full refund or a transfer to another program of similar value, regardless of the 7-day and 20% conditions.</p>
      </S>
      <S id="errors" title="9. Failed, duplicate and incorrect payments">
        <p>If money is deducted but your order doesn't complete, the payment is normally reversed automatically by the payment partner within 5–7 business days. If you're charged twice for the same purchase, or charged the wrong amount, email us with the payment reference and we'll refund the extra amount in full.</p>
      </S>
      <S id="chargebacks" title="10. Chargebacks">
        <p>Please contact us before raising a dispute with your bank — we'll usually resolve it faster. Access may be paused while a chargeback is open and removed if it's decided in your favour.</p>
      </S>
      <S id="access" title="11. Access after a refund">
        <p>When a refund is processed, access to the refunded program (or membership) ends. Your notes in the Director's Notebook stay with your account.</p>
      </S>
      <S id="contact" title="12. Contact">
        <p>{b.legal_name} · <Email />{b.phone ? <> · {b.phone}</> : null}. See the <Link to="/contact" className="underline">Contact page</Link> for our full details.</p>
      </S>
    </LegalShell>
  );
};

// ───────────────────────────────────────────── Delivery
export const DeliveryPage: React.FC = () => {
  useSeo("Delivery Policy", "Academy programs are delivered online. How and when you get access after purchase.");
  const b = useBusiness();
  return (
    <LegalShell title="Delivery Policy" toc={[]} intro={<p>{b.brand} sells <B>digital education services only</B>. Nothing is shipped physically, and there are no shipping charges.</p>}>
      <S id="how" title="How you receive your purchase">
        <UL items={[
          <>Access is delivered online through your Academy account at academy.thechantingstudio.in/learn.</>,
          <>Access is normally granted <B>within a few minutes</B> of your payment being confirmed by our payment partner, and at the latest within <B>24 hours</B>.</>,
          "You'll receive a confirmation email and invoice at your account email address.",
          "Programs released in stages make each lesson available on its release date, shown in the curriculum.",
        ]} />
      </S>
      <S id="trouble" title="If you don't get access">
        <p>If your program doesn't appear under <B>My courses</B> within 24 hours of a successful payment, email <Email /> with your payment reference. We'll restore access or refund you in full.</p>
      </S>
      <S id="where" title="Where we deliver">
        <p>The Academy is available worldwide wherever our website and video provider can be reached, subject to local laws. Prices are in INR unless stated; international payments are offered only where our payment partner supports them.</p>
      </S>
    </LegalShell>
  );
};

// ───────────────────────────────────────────── Contact
export const ContactPage: React.FC = () => {
  useSeo("Contact", "Contact The Chanting Academy for program questions, enrolment and support.");
  const b = useBusiness();
  const row = (icon: React.ReactNode, label: string, value: React.ReactNode) => (
    <div className="flex gap-3 py-3 border-b last:border-b-0" style={{ borderColor: "var(--sos-border)" }}>
      <span className="w-10 h-10 rounded-[14px] shrink-0 flex items-center justify-center" style={{ background: "var(--sos-violet-soft)", color: "var(--sos-primary)" }}>{icon}</span>
      <div><p className="text-[12.5px] font-semibold" style={{ color: "var(--sos-text-3)" }}>{label}</p><div className="text-[15.5px]" style={{ color: "var(--sos-text-1)" }}>{value}</div></div>
    </div>
  );
  return (
    <LegalShell title="Contact us" toc={[]} intro={<p>Questions about a program, enrolment, payments, refunds, your account or privacy — we're here to help. We reply within <B>2 business days</B> (Monday–Saturday, 10:00–18:30 IST).</p>}>
      <S id="details" title="Contact details">
        <Card pad={false} className="px-5">
          {row(<Mail className="w-4 h-4" />, "Email (support, refunds, privacy)", <Email />)}
          {b.phone && row(<Phone className="w-4 h-4" />, "Phone", <a href={`tel:${b.phone.replace(/\s/g, "")}`} className="underline">{b.phone}</a>)}
          {row(<MapPin className="w-4 h-4" />, "Registered office", <>{b.legal_name}{b.address ? <><br />{b.address}</> : <><br /><span style={{ color: "var(--sos-text-3)" }}>Address available on request at the email above.</span></>}</>)}
          {b.gstin && row(<FileText className="w-4 h-4" />, "GSTIN", <span className="sos-tabular">{b.gstin}</span>)}
          {row(<ShieldCheck className="w-4 h-4" />, "Grievance Officer", <>{b.grievance_officer || "Grievance Officer"} · <Email /></>)}
        </Card>
      </S>
      <S id="topics" title="What to include">
        <UL items={[
          "your account email and, for payments, the order or invoice number;",
          "for refunds, use the subject “Refund request” (see the Refund & Cancellation Policy);",
          "for device or playback limits, the device you're using.",
        ]} />
        <p>Also find us on Instagram at <a className="underline" href="https://www.instagram.com/notshaam/" target="_blank" rel="noopener noreferrer">@notshaam</a> and at <a className="underline" href="https://www.thechantingstudio.in/" target="_blank" rel="noopener">The Chanting Studio</a>.</p>
      </S>
    </LegalShell>
  );
};
